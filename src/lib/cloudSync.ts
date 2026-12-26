import type {User} from 'firebase/auth';
import {
  equalTo,
  get,
  onDisconnect,
  onValue,
  orderByChild,
  query,
  ref,
  remove,
  serverTimestamp,
  set,
  update,
} from 'firebase/database';
import type {GameProgress} from '../types/game';
import {getRankForXp, migrateProgress} from './storage';
import {normalizeCodeInput} from './battle/socialStorage';
import type {FriendEntry, SocialState} from './battle/socialStorage';
import {db} from './firebase';

export interface CloudUserProfile {
  uid: string;
  displayName: string;
  photoURL: string | null;
  operatorCode: string;
  xp: number;
  rankName: string;
  missionsCompleted: number;
  lastSeen: number | null;
  presence: 'online' | 'offline';
}

export interface SyncLoginResult {
  mergedProgress: GameProgress;
  mergedFriends: FriendEntry[];
  operatorCode: string;
  didDownload: boolean;
  didUpload: boolean;
}

function unionStrings(a: string[], b: string[]): string[] {
  return Array.from(new Set([...a, ...b]));
}

function unionStepsMap(
  a: Record<string, string[]>,
  b: Record<string, string[]>
): Record<string, string[]> {
  const keys = unionStrings(Object.keys(a), Object.keys(b));
  const merged: Record<string, string[]> = {};
  for (const key of keys) {
    merged[key] = unionStrings(a[key] ?? [], b[key] ?? []);
  }
  return merged;
}

/**
 * Non-destructive union merge: NEVER discards higher XP, completed missions,
 * achievements, firewall blocks, tutorial progress, or battle stats.
 */
export function mergeProgress(
  local: GameProgress,
  cloudRaw: unknown
): GameProgress {
  const cloud = migrateProgress(cloudRaw);
  const completedMissions = unionStrings(
    local.completedMissions,
    cloud.completedMissions
  );
  const bestTime =
    local.battleBestTimeMs !== null && cloud.battleBestTimeMs !== null
      ? Math.min(local.battleBestTimeMs, cloud.battleBestTimeMs)
      : (local.battleBestTimeMs ?? cloud.battleBestTimeMs);

  return {
    version: 2,
    xp: Math.max(local.xp, cloud.xp),
    completedMissions,
    activeMissionId:
      local.activeMissionId && !completedMissions.includes(local.activeMissionId)
        ? local.activeMissionId
        : cloud.activeMissionId &&
            !completedMissions.includes(cloud.activeMissionId)
          ? cloud.activeMissionId
          : null,
    missionStepsDone: unionStepsMap(
      local.missionStepsDone,
      cloud.missionStepsDone
    ),
    commandsExecuted: Math.max(local.commandsExecuted, cloud.commandsExecuted),
    commandHistory:
      local.commandHistory.length >= cloud.commandHistory.length
        ? local.commandHistory.slice(-50)
        : cloud.commandHistory.slice(-50),
    blockedIps: unionStrings(local.blockedIps, cloud.blockedIps),
    redTeamScanned: local.redTeamScanned || cloud.redTeamScanned,
    redTeamFindings: unionStrings(local.redTeamFindings, cloud.redTeamFindings),
    blueTeamBlockedRewarded:
      local.blueTeamBlockedRewarded || cloud.blueTeamBlockedRewarded,
    blueTeamFixes: unionStrings(local.blueTeamFixes, cloud.blueTeamFixes),
    blueTeamBonusRewarded:
      local.blueTeamBonusRewarded || cloud.blueTeamBonusRewarded,
    unlockedAchievements: unionStrings(
      local.unlockedAchievements,
      cloud.unlockedAchievements
    ),
    warEventsShown: unionStrings(local.warEventsShown, cloud.warEventsShown),
    tutorialReadModules: unionStrings(
      local.tutorialReadModules,
      cloud.tutorialReadModules
    ),
    tutorialInviteDismissed:
      local.tutorialInviteDismissed || cloud.tutorialInviteDismissed,
    battleWins: Math.max(local.battleWins, cloud.battleWins),
    battleLosses: Math.max(local.battleLosses, cloud.battleLosses),
    battleDraws: Math.max(local.battleDraws, cloud.battleDraws),
    battlePlayed: Math.max(local.battlePlayed, cloud.battlePlayed),
    battleBestTimeMs: bestTime,
  };
}

/**
 * Merges local legacy friends and cloud friends by normalized CW- code
 * without erasing any friend from either side.
 */
export function mergeFriends(
  localFriends: FriendEntry[],
  cloudFriendsObj: unknown
): FriendEntry[] {
  const byCode = new Map<string, FriendEntry>();

  const upsert = (entry: FriendEntry) => {
    const code = normalizeCodeInput(entry.code);
    if (!code) return;
    const existing = byCode.get(code);
    if (!existing) {
      byCode.set(code, {...entry, code});
      return;
    }
    byCode.set(code, {
      ...existing,
      ...entry,
      code,
      name: existing.name || entry.name,
      uid: entry.uid ?? existing.uid,
      photoURL: entry.photoURL ?? existing.photoURL,
      rankName: entry.rankName ?? existing.rankName,
      xp: entry.xp ?? existing.xp,
    });
  };

  if (cloudFriendsObj && typeof cloudFriendsObj === 'object') {
    for (const [key, value] of Object.entries(
      cloudFriendsObj as Record<string, unknown>
    )) {
      if (!value || typeof value !== 'object') continue;
      const v = value as Record<string, unknown>;
      const code = typeof v.code === 'string' ? v.code : key;
      upsert({
        id: typeof v.id === 'string' ? v.id : `fr-${code}`,
        code,
        name: typeof v.name === 'string' ? v.name : code,
        addedAt:
          typeof v.addedAt === 'string' ? v.addedAt : new Date().toISOString(),
        ...(typeof v.uid === 'string' ? {uid: v.uid} : {}),
        ...(v.photoURL !== undefined
          ? {photoURL: (v.photoURL as string | null) ?? null}
          : {}),
        ...(typeof v.rankName === 'string' ? {rankName: v.rankName} : {}),
        ...(typeof v.xp === 'number' && Number.isFinite(v.xp)
          ? {xp: Math.max(0, Math.floor(v.xp))}
          : {}),
      });
    }
  }

  for (const item of localFriends) {
    upsert(item);
  }

  return Array.from(byCode.values()).sort((a, b) =>
    b.addedAt.localeCompare(a.addedAt)
  );
}

function friendsArrayToRecord(friends: FriendEntry[]): Record<string, FriendEntry> {
  const rec: Record<string, FriendEntry> = {};
  for (const f of friends) {
    const clean: FriendEntry = {
      id: f.id,
      code: normalizeCodeInput(f.code),
      name: f.name,
      addedAt: f.addedAt,
      ...(f.uid ? {uid: f.uid} : {}),
      ...(f.photoURL !== undefined ? {photoURL: f.photoURL} : {}),
      ...(f.rankName ? {rankName: f.rankName} : {}),
      ...(typeof f.xp === 'number' ? {xp: f.xp} : {}),
    };
    rec[clean.code] = clean;
  }
  return rec;
}

function buildProfileFields(
  user: User,
  progress: GameProgress,
  operatorCode: string
) {
  const rankName = getRankForXp(progress.xp).current.name;
  return {
    uid: user.uid,
    displayName: user.displayName || 'Operador',
    photoURL: user.photoURL || null,
    operatorCode: normalizeCodeInput(operatorCode),
    xp: progress.xp,
    rankName,
    missionsCompleted: progress.completedMissions.length,
    lastSeen: serverTimestamp(),
  };
}

/**
 * Syncs Google account profile, progress, and friends on login.
 * Downloads newer/higher progress from cloud, uploads local progress if higher,
 * and always merges completed missions/achievements/friends by union.
 */
export async function syncProfileAndProgressOnLogin(
  user: User,
  localProgress: GameProgress,
  localSocial: SocialState
): Promise<SyncLoginResult> {
  const userRef = ref(db, `users/${user.uid}`);
  const snap = await get(userRef);
  const exists = snap.exists();
  const cloudData = exists ? (snap.val() as Record<string, unknown>) : null;

  const cloudOperatorCode =
    cloudData && typeof cloudData.operatorCode === 'string'
      ? normalizeCodeInput(cloudData.operatorCode)
      : '';
  // Preserve cloud operator code if already registered so cross-device identity stays stable
  const operatorCode = /^CW-[A-Z0-9]{6}$/.test(cloudOperatorCode)
    ? cloudOperatorCode
    : normalizeCodeInput(localSocial.operatorCode);

  const cloudProgressRaw = cloudData?.progress ?? null;
  const mergedProgress = cloudProgressRaw
    ? mergeProgress(localProgress, cloudProgressRaw)
    : localProgress;

  const cloudXp =
    cloudProgressRaw && typeof cloudProgressRaw === 'object'
      ? Number((cloudProgressRaw as {xp?: unknown}).xp ?? 0)
      : Number(cloudData?.xp ?? 0);
  const cloudMissionsCount =
    cloudProgressRaw &&
    typeof cloudProgressRaw === 'object' &&
    Array.isArray((cloudProgressRaw as {completedMissions?: unknown}).completedMissions)
      ? ((cloudProgressRaw as {completedMissions: unknown[]}).completedMissions)
          .length
      : Number(cloudData?.missionsCompleted ?? 0);

  const didDownload =
    cloudXp > localProgress.xp ||
    cloudMissionsCount > localProgress.completedMissions.length ||
    mergedProgress.completedMissions.length >
      localProgress.completedMissions.length ||
    mergedProgress.unlockedAchievements.length >
      localProgress.unlockedAchievements.length;

  const didUpload =
    !exists ||
    localProgress.xp > cloudXp ||
    localProgress.completedMissions.length > cloudMissionsCount ||
    mergedProgress.xp > cloudXp ||
    mergedProgress.completedMissions.length > cloudMissionsCount;

  const mergedFriends = mergeFriends(localSocial.friends, cloudData?.friends);

  await update(userRef, {
    ...buildProfileFields(user, mergedProgress, operatorCode),
    presence: 'online',
    progress: {
      ...mergedProgress,
      updatedAt: serverTimestamp(),
    },
    friends: friendsArrayToRecord(mergedFriends),
  });

  return {
    mergedProgress,
    mergedFriends,
    operatorCode,
    didDownload,
    didUpload,
  };
}

export async function pushProgressToCloud(
  user: User,
  progress: GameProgress,
  operatorCode: string
): Promise<void> {
  const userRef = ref(db, `users/${user.uid}`);
  await update(userRef, {
    ...buildProfileFields(user, progress, operatorCode),
    progress: {
      ...progress,
      updatedAt: serverTimestamp(),
    },
  });
}

export async function saveCloudFriend(
  uid: string,
  friend: FriendEntry
): Promise<void> {
  const cleanCode = normalizeCodeInput(friend.code);
  await set(ref(db, `users/${uid}/friends/${cleanCode}`), {
    id: friend.id,
    code: cleanCode,
    name: friend.name,
    addedAt: friend.addedAt,
    ...(friend.uid ? {uid: friend.uid} : {}),
    ...(friend.photoURL !== undefined ? {photoURL: friend.photoURL} : {}),
    ...(friend.rankName ? {rankName: friend.rankName} : {}),
    ...(typeof friend.xp === 'number' ? {xp: friend.xp} : {}),
  });
}

export async function removeCloudFriend(uid: string, code: string): Promise<void> {
  const cleanCode = normalizeCodeInput(code);
  await remove(ref(db, `users/${uid}/friends/${cleanCode}`));
}

/**
 * Real online/offline presence using Firebase Realtime Database `.info/connected`
 * + `onDisconnect` so crashes/tab closes automatically mark the user offline.
 */
export function startPresence(uid: string): () => void {
  const userRef = ref(db, `users/${uid}`);
  const connectedRef = ref(db, '.info/connected');

  const unsubscribe = onValue(connectedRef, (snap) => {
    if (snap.val() !== true) return;
    const disconnectOp = onDisconnect(userRef);
    disconnectOp
      .update({
        presence: 'offline',
        lastSeen: serverTimestamp(),
      })
      .then(() => {
        update(userRef, {
          presence: 'online',
          lastSeen: serverTimestamp(),
        }).catch(() => {
          // ignore transient errors
        });
      })
      .catch(() => {
        // ignore transient errors
      });
  });

  return () => {
    unsubscribe();
  };
}

export async function markPresenceOffline(uid: string): Promise<void> {
  try {
    await update(ref(db, `users/${uid}`), {
      presence: 'offline',
      lastSeen: serverTimestamp(),
    });
  } catch {
    // ignore if offline or already signed out
  }
}

function parseCloudUserProfile(
  uid: string,
  raw: Record<string, unknown>
): CloudUserProfile {
  return {
    uid,
    displayName:
      typeof raw.displayName === 'string' ? raw.displayName : 'Operador',
    photoURL: typeof raw.photoURL === 'string' ? raw.photoURL : null,
    operatorCode:
      typeof raw.operatorCode === 'string'
        ? normalizeCodeInput(raw.operatorCode)
        : '',
    xp: typeof raw.xp === 'number' && Number.isFinite(raw.xp) ? raw.xp : 0,
    rankName: typeof raw.rankName === 'string' ? raw.rankName : 'Rookie',
    missionsCompleted:
      typeof raw.missionsCompleted === 'number' &&
      Number.isFinite(raw.missionsCompleted)
        ? raw.missionsCompleted
        : 0,
    lastSeen: typeof raw.lastSeen === 'number' ? raw.lastSeen : null,
    presence: raw.presence === 'online' ? 'online' : 'offline',
  };
}

/**
 * Looks up a user profile in Realtime Database by CW- operatorCode.
 * Falls back cleanly if `.indexOn: ["operatorCode"]` isn't configured yet.
 */
export async function findUserByOperatorCode(
  rawCode: string
): Promise<CloudUserProfile | null> {
  const code = normalizeCodeInput(rawCode);
  const usersRef = ref(db, 'users');

  try {
    const q = query(usersRef, orderByChild('operatorCode'), equalTo(code));
    const snap = await get(q);
    if (!snap.exists()) return null;
    const obj = snap.val() as Record<string, Record<string, unknown>>;
    const firstEntry = Object.entries(obj)[0];
    if (!firstEntry) return null;
    return parseCloudUserProfile(firstEntry[0], firstEntry[1]);
  } catch {
    // Fallback scan if RTDB index is missing
    const snap = await get(usersRef);
    if (!snap.exists()) return null;
    const obj = snap.val() as Record<string, Record<string, unknown>>;
    for (const [uid, val] of Object.entries(obj)) {
      if (
        val &&
        typeof val.operatorCode === 'string' &&
        normalizeCodeInput(val.operatorCode) === code
      ) {
        return parseCloudUserProfile(uid, val);
      }
    }
    return null;
  }
}

/**
 * Subscribes to live friend profile updates (name, photo, rank, XP, presence)
 * for every saved friend that has a linked Firebase UID.
 */
export function subscribeToFriendProfiles(
  friends: FriendEntry[],
  onUpdate: (profilesByCode: Record<string, CloudUserProfile>) => void
): () => void {
  const unsubscribers: Array<() => void> = [];
  const latest: Record<string, CloudUserProfile> = {};

  for (const friend of friends) {
    if (!friend.uid) continue;
    const friendRef = ref(db, `users/${friend.uid}`);
    const unsub = onValue(
      friendRef,
      (snap) => {
        if (!snap.exists()) return;
        const val = snap.val() as Record<string, unknown>;
        latest[friend.code] = parseCloudUserProfile(friend.uid!, val);
        onUpdate({...latest});
      },
      () => {
        // ignore permission/offline errors gracefully
      }
    );
    unsubscribers.push(unsub);
  }

  return () => {
    unsubscribers.forEach((fn) => fn());
  };
}
