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
    version: 1,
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
  };
}

export function loadProgress(): GameProgress {
  if (typeof window === 'undefined') {
    return createInitialProgress();
  }
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return createInitialProgress();
    const parsed = JSON.parse(raw) as Partial<GameProgress>;
    return {
      ...createInitialProgress(),
      ...parsed,
      version: 1,
      completedMissions: Array.isArray(parsed.completedMissions)
        ? parsed.completedMissions
        : [],
      missionStepsDone:
        parsed.missionStepsDone && typeof parsed.missionStepsDone === 'object'
          ? parsed.missionStepsDone
          : {},
      commandHistory: Array.isArray(parsed.commandHistory)
        ? parsed.commandHistory.slice(-50)
        : [],
      blockedIps: Array.isArray(parsed.blockedIps) ? parsed.blockedIps : [],
      redTeamFindings: Array.isArray(parsed.redTeamFindings)
        ? parsed.redTeamFindings
        : [],
      blueTeamFixes: Array.isArray(parsed.blueTeamFixes)
        ? parsed.blueTeamFixes
        : [],
      unlockedAchievements: Array.isArray(parsed.unlockedAchievements)
        ? parsed.unlockedAchievements
        : [],
      warEventsShown: Array.isArray(parsed.warEventsShown)
        ? parsed.warEventsShown
        : [],
      tutorialReadModules: Array.isArray(parsed.tutorialReadModules)
        ? parsed.tutorialReadModules
        : [],
      tutorialInviteDismissed: Boolean(parsed.tutorialInviteDismissed),
    };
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
