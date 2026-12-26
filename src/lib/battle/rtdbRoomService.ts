import {
  get,
  onDisconnect,
  onValue,
  ref,
  remove,
  set,
  update,
} from 'firebase/database';
import {db} from '../firebase';
import {BATTLE_TOTAL_CHALLENGES} from './scoring';
import {
  generateRoomCode,
  isValidRoomCode,
  normalizeCodeInput,
} from './socialStorage';

export type RoomStatus =
  | 'waiting'
  | 'countdown'
  | 'playing'
  | 'finished'
  | 'abandoned';

export interface RoomPlayerData {
  uid: string;
  displayName: string;
  photoURL: string | null;
  operatorCode: string;
  rankName: string;
  xp: number;
  ready: boolean;
  rematchReady: boolean;
  connected: boolean;
  left?: boolean;
  completedCount: number;
  errors: number;
  finishedAtMs: number | null;
  score: number;
}

export interface BattleRoomData {
  code: string;
  status: RoomStatus;
  hostUid: string;
  guestUid: string | null;
  seed: number;
  totalChallenges: number;
  countdownStartAtMs: number | null;
  matchStartAtMs: number | null;
  matchRound: number;
  forfeitByUid: string | null;
  createdAt: number;
  updatedAt: number;
  expiresAt: number;
  players: Record<string, RoomPlayerData>;
}

export interface BattleInvite {
  id: string;
  fromUid: string;
  fromName: string;
  fromPhotoURL: string | null;
  fromRankName: string;
  roomCode: string;
  createdAt: number;
  expiresAt: number;
}

export interface RoomLocalProfile {
  uid: string;
  displayName: string;
  photoURL: string | null;
  operatorCode: string;
  rankName: string;
  xp: number;
}

export class RoomServiceError extends Error {
  public readonly code:
    | 'invalid-code'
    | 'not-found'
    | 'expired'
    | 'full'
    | 'in-battle'
    | 'closed'
    | 'permission'
    | 'network';

  constructor(
    code: RoomServiceError['code'],
    message: string
  ) {
    super(message);
    this.code = code;
  }
}

export const ROOM_TTL_MS = 30 * 60 * 1000;
export const FINISHED_ROOM_TTL_MS = 10 * 60 * 1000;
export const INVITE_TTL_MS = 10 * 60 * 1000;
export const COUNTDOWN_DURATION_MS = 3000;

let cachedServerOffsetMs = 0;

/**
 * Tracks Firebase Realtime Database `.info/serverTimeOffset` so countdown
 * 3-2-1-VAI starts simultaneously on both devices regardless of local clock skew.
 */
export function subscribeServerTimeOffset(
  onOffset?: (offsetMs: number) => void
): () => void {
  const offsetRef = ref(db, '.info/serverTimeOffset');
  return onValue(
    offsetRef,
    (snap) => {
      const val = snap.val();
      if (typeof val === 'number' && Number.isFinite(val)) {
        cachedServerOffsetMs = val;
        onOffset?.(val);
      }
    },
    () => {
      // keep previous offset gracefully
    }
  );
}

export function getSyncedNowMs(): number {
  return Date.now() + cachedServerOffsetMs;
}

export function generateBattleSeed(): number {
  return (Date.now() ^ Math.floor(Math.random() * 1_000_000_000)) >>> 0;
}

function buildInitialPlayer(profile: RoomLocalProfile): RoomPlayerData {
  return {
    uid: profile.uid,
    displayName: profile.displayName || 'Operador',
    photoURL: profile.photoURL ?? null,
    operatorCode: normalizeCodeInput(profile.operatorCode),
    rankName: profile.rankName,
    xp: profile.xp,
    ready: false,
    rematchReady: false,
    connected: true,
    left: false,
    completedCount: 0,
    errors: 0,
    finishedAtMs: null,
    score: 0,
  };
}

function mapRoomError(err: unknown): RoomServiceError {
  if (err instanceof RoomServiceError) return err;
  const raw = String(err ?? '');
  if (raw.includes('PERMISSION_DENIED')) {
    return new RoomServiceError(
      'permission',
      'Permissão negada no Realtime Database. Confirme se você está logado com Google e se as regras permitem acesso autenticado em rooms/.'
    );
  }
  return new RoomServiceError(
    'network',
    'Falha de conexão com o banco online. Verifique sua internet e tente novamente.'
  );
}

/**
 * Best-effort cleanup of expired, abandoned, or old finished rooms.
 */
export async function cleanupStaleRooms(): Promise<void> {
  try {
    const roomsRef = ref(db, 'rooms');
    const snap = await get(roomsRef);
    if (!snap.exists()) return;
    const now = getSyncedNowMs();
    const rooms = snap.val() as Record<string, Partial<BattleRoomData>>;
    const removals: Array<Promise<void>> = [];

    for (const [code, room] of Object.entries(rooms)) {
      if (!room || typeof room !== 'object') {
        removals.push(remove(ref(db, `rooms/${code}`)));
        continue;
      }
      const isExpired =
        typeof room.expiresAt === 'number' && room.expiresAt < now;
      const isOldFinished =
        room.status === 'finished' &&
        typeof room.updatedAt === 'number' &&
        now - room.updatedAt > FINISHED_ROOM_TTL_MS;
      const isOldAbandoned =
        room.status === 'abandoned' &&
        typeof room.updatedAt === 'number' &&
        now - room.updatedAt > 60_000;

      if (isExpired || isOldFinished || isOldAbandoned) {
        removals.push(remove(ref(db, `rooms/${code}`)));
      }
    }

    if (removals.length > 0) {
      await Promise.allSettled(removals);
    }
  } catch {
    // Cleanup is best-effort and must never block room creation
  }
}

export async function createBattleRoom(
  profile: RoomLocalProfile
): Promise<BattleRoomData> {
  // Clean old rooms in background without blocking UX
  void cleanupStaleRooms();

  try {
    let roomCode = '';
    for (let attempt = 0; attempt < 6; attempt += 1) {
      const candidate = generateRoomCode();
      const existing = await get(ref(db, `rooms/${candidate}`));
      if (!existing.exists()) {
        roomCode = candidate;
        break;
      }
    }
    if (!roomCode) {
      roomCode = generateRoomCode();
    }

    const now = getSyncedNowMs();
    const room: BattleRoomData = {
      code: roomCode,
      status: 'waiting',
      hostUid: profile.uid,
      guestUid: null,
      seed: generateBattleSeed(),
      totalChallenges: BATTLE_TOTAL_CHALLENGES,
      countdownStartAtMs: null,
      matchStartAtMs: null,
      matchRound: 1,
      forfeitByUid: null,
      createdAt: now,
      updatedAt: now,
      expiresAt: now + ROOM_TTL_MS,
      players: {
        [profile.uid]: buildInitialPlayer(profile),
      },
    };

    await set(ref(db, `rooms/${roomCode}`), room);
    return room;
  } catch (err) {
    throw mapRoomError(err);
  }
}

export async function joinBattleRoom(
  rawCode: string,
  profile: RoomLocalProfile
): Promise<BattleRoomData> {
  const code = normalizeCodeInput(rawCode);
  if (!isValidRoomCode(code)) {
    throw new RoomServiceError(
      'invalid-code',
      'Código de sala inválido. Use o formato RM-XXXXXX.'
    );
  }

  try {
    const roomRef = ref(db, `rooms/${code}`);
    const snap = await get(roomRef);
    if (!snap.exists()) {
      throw new RoomServiceError(
        'not-found',
        'Sala não encontrada ou já encerrada. Confira o código RM-XXXXXX e tente novamente.'
      );
    }

    const room = snap.val() as BattleRoomData;
    const now = getSyncedNowMs();

    if (typeof room.expiresAt === 'number' && room.expiresAt < now) {
      void remove(roomRef).catch(() => {});
      throw new RoomServiceError(
        'expired',
        'Esta sala expirou. Peça ao amigo para criar uma nova sala.'
      );
    }

    const players = room.players ?? {};
    const alreadyMember = Boolean(players[profile.uid]);

    if (room.status === 'finished' || room.status === 'abandoned') {
      throw new RoomServiceError(
        'closed',
        'Esta sala já foi encerrada. Crie uma nova sala para jogar.'
      );
    }

    if (!alreadyMember) {
      if (room.status === 'playing' || room.status === 'countdown') {
        throw new RoomServiceError(
          'in-battle',
          'Esta sala já está em partida no momento.'
        );
      }
      const activePlayerUids = Object.keys(players).filter(
        (uid) => !players[uid]?.left
      );
      if (
        (room.guestUid && room.guestUid !== profile.uid && !players[room.guestUid]?.left) ||
        activePlayerUids.length >= 2
      ) {
        throw new RoomServiceError(
          'full',
          'Sala cheia — apenas 2 operadores podem batalhar por sala.'
        );
      }
    }

    const playerEntry = alreadyMember
      ? {
          ...players[profile.uid],
          ...buildInitialPlayer(profile),
          ready: false,
          rematchReady: false,
        }
      : buildInitialPlayer(profile);

    const isHost = room.hostUid === profile.uid;
    await update(roomRef, {
      ...(isHost ? {} : {guestUid: profile.uid}),
      updatedAt: now,
      expiresAt: now + ROOM_TTL_MS,
      [`players/${profile.uid}`]: playerEntry,
    });

    return {
      ...room,
      guestUid: isHost ? room.guestUid : profile.uid,
      updatedAt: now,
      players: {
        ...players,
        [profile.uid]: playerEntry,
      },
    };
  } catch (err) {
    throw mapRoomError(err);
  }
}

export function subscribeBattleRoom(
  code: string,
  onData: (room: BattleRoomData) => void,
  onMissing: () => void,
  onError?: (err: RoomServiceError) => void
): () => void {
  const cleanCode = normalizeCodeInput(code);
  const roomRef = ref(db, `rooms/${cleanCode}`);
  return onValue(
    roomRef,
    (snap) => {
      if (!snap.exists()) {
        onMissing();
        return;
      }
      onData(snap.val() as BattleRoomData);
    },
    (err) => {
      onError?.(mapRoomError(err));
    }
  );
}

/**
 * Registers real room presence and `onDisconnect` forfeit/leave handling.
 * Returns a cleanup that cancels the pending onDisconnect when leaving intentionally.
 */
export function attachRoomPresence(
  code: string,
  uid: string
): () => void {
  const cleanCode = normalizeCodeInput(code);
  const playerRef = ref(db, `rooms/${cleanCode}/players/${uid}`);
  const connectedRef = ref(db, '.info/connected');

  const unsub = onValue(connectedRef, (snap) => {
    if (snap.val() !== true) return;
    const disc = onDisconnect(playerRef);
    disc
      .update({
        connected: false,
        left: true,
      })
      .then(() => {
        update(playerRef, {
          connected: true,
          left: false,
        }).catch(() => {});
      })
      .catch(() => {});
  });

  return () => {
    unsub();
    void onDisconnect(playerRef).cancel().catch(() => {});
  };
}

export async function updatePlayerReady(
  code: string,
  uid: string,
  ready: boolean
): Promise<void> {
  const cleanCode = normalizeCodeInput(code);
  await update(ref(db, `rooms/${cleanCode}`), {
    [`players/${uid}/ready`]: ready,
    updatedAt: getSyncedNowMs(),
  });
}

export async function startRoomCountdown(
  code: string,
  seed: number,
  totalChallenges = BATTLE_TOTAL_CHALLENGES
): Promise<void> {
  const cleanCode = normalizeCodeInput(code);
  const now = getSyncedNowMs();
  await update(ref(db, `rooms/${cleanCode}`), {
    status: 'countdown' satisfies RoomStatus,
    seed,
    totalChallenges,
    countdownStartAtMs: now,
    matchStartAtMs: now + COUNTDOWN_DURATION_MS,
    forfeitByUid: null,
    updatedAt: now,
    expiresAt: now + ROOM_TTL_MS,
  });
}

export async function markRoomPlaying(code: string): Promise<void> {
  const cleanCode = normalizeCodeInput(code);
  await update(ref(db, `rooms/${cleanCode}`), {
    status: 'playing' satisfies RoomStatus,
    updatedAt: getSyncedNowMs(),
  });
}

export async function updatePlayerBattleProgress(
  code: string,
  uid: string,
  data: {
    completedCount: number;
    errors: number;
    score: number;
    finishedAtMs: number | null;
  }
): Promise<void> {
  const cleanCode = normalizeCodeInput(code);
  await update(ref(db, `rooms/${cleanCode}`), {
    [`players/${uid}/completedCount`]: data.completedCount,
    [`players/${uid}/errors`]: data.errors,
    [`players/${uid}/score`]: data.score,
    [`players/${uid}/finishedAtMs`]: data.finishedAtMs,
    updatedAt: getSyncedNowMs(),
  });
}

export async function markRoomFinished(
  code: string,
  forfeitByUid: string | null = null
): Promise<void> {
  const cleanCode = normalizeCodeInput(code);
  const now = getSyncedNowMs();
  await update(ref(db, `rooms/${cleanCode}`), {
    status: (forfeitByUid ? 'abandoned' : 'finished') satisfies RoomStatus,
    forfeitByUid,
    updatedAt: now,
    expiresAt: now + FINISHED_ROOM_TTL_MS,
  });
}

export async function requestRoomRematch(
  code: string,
  uid: string,
  ready: boolean
): Promise<void> {
  const cleanCode = normalizeCodeInput(code);
  await update(ref(db, `rooms/${cleanCode}`), {
    [`players/${uid}/rematchReady`]: ready,
    updatedAt: getSyncedNowMs(),
  });
}

export async function startRoomRematch(
  code: string,
  playerUids: string[],
  nextRound: number,
  seed: number,
  totalChallenges = BATTLE_TOTAL_CHALLENGES
): Promise<void> {
  const cleanCode = normalizeCodeInput(code);
  const now = getSyncedNowMs();
  const updates: Record<string, unknown> = {
    status: 'countdown' satisfies RoomStatus,
    seed,
    totalChallenges,
    matchRound: nextRound,
    countdownStartAtMs: now,
    matchStartAtMs: now + COUNTDOWN_DURATION_MS,
    forfeitByUid: null,
    updatedAt: now,
    expiresAt: now + ROOM_TTL_MS,
  };
  for (const uid of playerUids) {
    updates[`players/${uid}/completedCount`] = 0;
    updates[`players/${uid}/errors`] = 0;
    updates[`players/${uid}/score`] = 0;
    updates[`players/${uid}/finishedAtMs`] = null;
    updates[`players/${uid}/ready`] = true;
    updates[`players/${uid}/rematchReady`] = false;
  }
  await update(ref(db, `rooms/${cleanCode}`), updates);
}

export async function leaveBattleRoom(
  code: string,
  uid: string,
  options: {markAbandoned?: boolean; removeRoom?: boolean} = {}
): Promise<void> {
  const cleanCode = normalizeCodeInput(code);
  try {
    const roomRef = ref(db, `rooms/${cleanCode}`);
    if (options.removeRoom) {
      await remove(roomRef);
      return;
    }
    const now = getSyncedNowMs();
    await update(roomRef, {
      [`players/${uid}/connected`]: false,
      [`players/${uid}/left`]: true,
      ...(options.markAbandoned
        ? {
            status: 'abandoned' satisfies RoomStatus,
            forfeitByUid: uid,
            expiresAt: now + FINISHED_ROOM_TTL_MS,
          }
        : {}),
      updatedAt: now,
    });
  } catch {
    // ignore cleanup errors on leave
  }
}

export async function safeRemoveRoom(code: string): Promise<void> {
  const cleanCode = normalizeCodeInput(code);
  try {
    await remove(ref(db, `rooms/${cleanCode}`));
  } catch {
    // ignore
  }
}

// ================= FRIEND INVITES (users/{uid}/invites) =================

export async function sendBattleInvite(
  targetUid: string,
  fromProfile: RoomLocalProfile,
  roomCode: string
): Promise<void> {
  const cleanCode = normalizeCodeInput(roomCode);
  const now = getSyncedNowMs();
  const inviteId = `inv-${now}-${Math.floor(Math.random() * 10000)}`;
  const invite: BattleInvite = {
    id: inviteId,
    fromUid: fromProfile.uid,
    fromName: fromProfile.displayName || 'Operador',
    fromPhotoURL: fromProfile.photoURL ?? null,
    fromRankName: fromProfile.rankName,
    roomCode: cleanCode,
    createdAt: now,
    expiresAt: now + INVITE_TTL_MS,
  };
  await set(ref(db, `users/${targetUid}/invites/${inviteId}`), invite);
}

export async function deleteBattleInvite(
  uid: string,
  inviteId: string
): Promise<void> {
  try {
    await remove(ref(db, `users/${uid}/invites/${inviteId}`));
  } catch {
    // ignore
  }
}

export function subscribeMyInvites(
  uid: string,
  onInvites: (invites: BattleInvite[]) => void
): () => void {
  const invitesRef = ref(db, `users/${uid}/invites`);
  return onValue(
    invitesRef,
    (snap) => {
      if (!snap.exists()) {
        onInvites([]);
        return;
      }
      const now = getSyncedNowMs();
      const raw = snap.val() as Record<string, BattleInvite>;
      const valid: BattleInvite[] = [];

      for (const [key, item] of Object.entries(raw)) {
        if (!item || typeof item !== 'object') {
          void deleteBattleInvite(uid, key);
          continue;
        }
        if (typeof item.expiresAt === 'number' && item.expiresAt < now) {
          void deleteBattleInvite(uid, key);
          continue;
        }
        valid.push({
          ...item,
          id: item.id || key,
        });
      }

      valid.sort((a, b) => b.createdAt - a.createdAt);
      onInvites(valid);
    },
    () => {
      // ignore offline/permission errors gracefully
    }
  );
}
