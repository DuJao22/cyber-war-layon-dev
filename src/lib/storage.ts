import {
  BLUE_TEAM_FIXES,
  MISSIONS,
  RANKS,
  RED_TEAM_VULNERABILITIES,
  STORAGE_KEY,
} from '../data/gameData';
import type {GameProgress, MissionDef, RankInfo} from '../types/game';

export function createInitialProgress(): GameProgress {
  return {
    version: 2,
    xp: 0,
    completedMissions: [],
    activeMissionId: null,
    missionStepsDone: {},
    commandsExecuted: 0,
    commandHistory: [],
    blockedIps: [],
    redTeamScanned: false,
    redTeamFindings: [],
    blueTeamBlockedRewarded: false,
    blueTeamFixes: [],
    blueTeamBonusRewarded: false,
    unlockedAchievements: [],
    warEventsShown: [],
    tutorialReadModules: [],
    tutorialInviteDismissed: false,
    battleWins: 0,
    battleLosses: 0,
    battleDraws: 0,
    battlePlayed: 0,
    battleBestTimeMs: null,
  };
}

/**
 * Safely migrates v1 or partial localStorage saves to v2 without ever losing
 * XP, completed missions, achievements, firewall blocks, or tutorial progress.
 */
export function migrateProgress(raw: unknown): GameProgress {
  const base = createInitialProgress();
  if (!raw || typeof raw !== 'object') {
    return base;
  }
  const parsed = raw as Record<string, unknown>;

  const toNumber = (val: unknown, fallback: number): number => {
    const n = typeof val === 'number' && Number.isFinite(val) ? val : fallback;
    return n >= 0 ? Math.floor(n) : fallback;
  };

  const toStringArray = (val: unknown): string[] =>
    Array.isArray(val) ? val.filter((item): item is string => typeof item === 'string') : [];

  const stepsMap: Record<string, string[]> = {};
  if (parsed.missionStepsDone && typeof parsed.missionStepsDone === 'object') {
    for (const [key, val] of Object.entries(
      parsed.missionStepsDone as Record<string, unknown>
    )) {
      if (Array.isArray(val)) {
        stepsMap[key] = val.filter((item): item is string => typeof item === 'string');
      }
    }
  }

  const bestTimeRaw = parsed.battleBestTimeMs;
  const battleBestTimeMs =
    typeof bestTimeRaw === 'number' && Number.isFinite(bestTimeRaw) && bestTimeRaw > 0
      ? Math.round(bestTimeRaw)
      : null;

  return {
    ...base,
    version: 2,
    xp: toNumber(parsed.xp, 0),
    completedMissions: Array.from(new Set(toStringArray(parsed.completedMissions))),
    activeMissionId:
      typeof parsed.activeMissionId === 'string' ? parsed.activeMissionId : null,
    missionStepsDone: stepsMap,
    commandsExecuted: toNumber(parsed.commandsExecuted, 0),
    commandHistory: toStringArray(parsed.commandHistory).slice(-50),
    blockedIps: Array.from(new Set(toStringArray(parsed.blockedIps))),
    redTeamScanned: Boolean(parsed.redTeamScanned),
    redTeamFindings: Array.from(new Set(toStringArray(parsed.redTeamFindings))),
    blueTeamBlockedRewarded: Boolean(parsed.blueTeamBlockedRewarded),
    blueTeamFixes: Array.from(new Set(toStringArray(parsed.blueTeamFixes))),
    blueTeamBonusRewarded: Boolean(parsed.blueTeamBonusRewarded),
    unlockedAchievements: Array.from(
      new Set(toStringArray(parsed.unlockedAchievements))
    ),
    warEventsShown: Array.from(new Set(toStringArray(parsed.warEventsShown))),
    tutorialReadModules: Array.from(
      new Set(toStringArray(parsed.tutorialReadModules))
    ),
    tutorialInviteDismissed: Boolean(parsed.tutorialInviteDismissed),
    battleWins: toNumber(parsed.battleWins, 0),
    battleLosses: toNumber(parsed.battleLosses, 0),
    battleDraws: toNumber(parsed.battleDraws, 0),
    battlePlayed: toNumber(parsed.battlePlayed, 0),
    battleBestTimeMs,
  };
}

export function loadProgress(): GameProgress {
  if (typeof window === 'undefined') {
    return createInitialProgress();
  }
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return createInitialProgress();
    const parsed = JSON.parse(raw) as unknown;
    const migrated = migrateProgress(parsed);
    // Persist migrated v2 format silently without resetting anything
    if (
      !parsed ||
      typeof parsed !== 'object' ||
      (parsed as {version?: unknown}).version !== 2
    ) {
      saveProgress(migrated);
    }
    return migrated;
  } catch {
    return createInitialProgress();
  }
}

export function saveProgress(progress: GameProgress): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(progress));
  } catch {
    // Ignore storage quota or private mode errors gracefully
  }
}

export function clearProgress(): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.removeItem(STORAGE_KEY);
  } catch {
    // Ignore storage errors gracefully
  }
}

export function getRankForXp(xp: number): {
  current: RankInfo;
  next: RankInfo | null;
  progressPercent: number;
  xpIntoRank: number;
  xpNeededForNext: number;
} {
  let currentIndex = 0;
  for (let i = 0; i < RANKS.length; i += 1) {
    if (xp >= RANKS[i].minXp) {
      currentIndex = i;
    } else {
      break;
    }
  }
  const current = RANKS[currentIndex];
  const next = currentIndex < RANKS.length - 1 ? RANKS[currentIndex + 1] : null;
  if (!next) {
    return {
      current,
      next: null,
      progressPercent: 100,
      xpIntoRank: xp - current.minXp,
      xpNeededForNext: 0,
    };
  }
  const span = next.minXp - current.minXp;
  const into = Math.max(0, xp - current.minXp);
  const pct = Math.min(100, Math.round((into / span) * 100));
  return {
    current,
    next,
    progressPercent: pct,
    xpIntoRank: into,
    xpNeededForNext: Math.max(0, next.minXp - xp),
  };
}

export function isMissionUnlocked(
  mission: MissionDef,
  completedMissions: string[]
): boolean {
  if (mission.number === 1) return true;
  const prevMission = MISSIONS.find((m) => m.number === mission.number - 1);
  if (!prevMission) return true;
  return completedMissions.includes(prevMission.id);
}

export function getNextAvailableMission(
  completedMissions: string[],
  activeMissionId: string | null
): MissionDef {
  if (activeMissionId) {
    const active = MISSIONS.find(
      (m) => m.id === activeMissionId && !completedMissions.includes(m.id)
    );
    if (active) return active;
  }
  const next = MISSIONS.find((m) => !completedMissions.includes(m.id));
  return next ?? MISSIONS[MISSIONS.length - 1];
}

export function getOverallProgressPercent(progress: GameProgress): number {
  const totalTasks =
    MISSIONS.length + RED_TEAM_VULNERABILITIES.length + BLUE_TEAM_FIXES.length + 1;
  const doneTasks =
    progress.completedMissions.length +
    progress.redTeamFindings.length +
    progress.blueTeamFixes.length +
    (progress.blockedIps.includes('192.168.1.66') ? 1 : 0);
  return Math.min(100, Math.round((doneTasks / totalTasks) * 100));
}

export function isValidSimulatedIp(ip: string): boolean {
  const match = /^(\d{1,3})\.(\d{1,3})\.(\d{1,3})\.(\d{1,3})$/.exec(ip.trim());
  if (!match) return false;
  return match.slice(1).every((part) => {
    const num = Number(part);
    return Number.isInteger(num) && num >= 0 && num <= 255;
  });
}

export function formatTime(date = new Date()): string {
  return date.toLocaleTimeString('pt-BR', {
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
  });
}

export function formatDurationMs(ms: number): string {
  const clamped = Math.max(0, Math.floor(ms));
  const totalSec = Math.floor(clamped / 1000);
  const mins = Math.floor(totalSec / 60);
  const secs = totalSec % 60;
  const tenths = Math.floor((clamped % 1000) / 100);
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}.${tenths}`;
}
