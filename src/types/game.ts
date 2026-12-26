export type ViewId =
  | 'dashboard'
  | 'terminal'
  | 'missions'
  | 'battle'
  | 'tutorial'
  | 'redteam'
  | 'blueteam'
  | 'ranking'
  | 'profile';

export interface RankInfo {
  name: string;
  minXp: number;
  code: string;
}

export interface MissionStep {
  id: string;
  command: string;
  label: string;
}

export interface MissionDef {
  id: string;
  number: number;
  title: string;
  description: string;
  objective: string;
  xpReward: number;
  steps: MissionStep[];
  isFinalWar?: boolean;
  theme?: string;
}

export interface AchievementDef {
  id: string;
  title: string;
  description: string;
  criteria: string;
}

export type SeverityLevel = 'Crítica' | 'Alta' | 'Média' | 'Baixa';

export interface VulnerabilityDef {
  id: string;
  title: string;
  target: string;
  severity: SeverityLevel;
  description: string;
  impact: string;
  xpReward: number;
}

export interface BlueTeamFixDef {
  id: string;
  title: string;
  description: string;
  relatedVulnId: string;
  xpReward: number;
}

export interface LogEntry {
  id: string;
  timestamp: string;
  source: string;
  level: 'INFO' | 'WARN' | 'ALERT' | 'DEFENSE';
  message: string;
  isAnomaly?: boolean;
}

export interface RankingEntry {
  id: string;
  name: string;
  xp: number;
  isUser?: boolean;
}

export type TerminalLineType =
  | 'command'
  | 'output'
  | 'success'
  | 'error'
  | 'warn'
  | 'info'
  | 'ai-attack';

export interface TerminalEntry {
  id: string;
  type: TerminalLineType;
  text: string;
  timestamp: string;
}

export interface ToastMessage {
  id: string;
  title: string;
  description: string;
  variant: 'green' | 'red' | 'blue' | 'amber';
}

export interface GameProgress {
  version: 2;
  xp: number;
  completedMissions: string[];
  activeMissionId: string | null;
  missionStepsDone: Record<string, string[]>;
  commandsExecuted: number;
  commandHistory: string[];
  blockedIps: string[];
  redTeamScanned: boolean;
  redTeamFindings: string[];
  blueTeamBlockedRewarded: boolean;
  blueTeamFixes: string[];
  blueTeamBonusRewarded: boolean;
  unlockedAchievements: string[];
  warEventsShown: string[];
  tutorialReadModules: string[];
  tutorialInviteDismissed: boolean;
  battleWins: number;
  battleLosses: number;
  battleDraws: number;
  battlePlayed: number;
  battleBestTimeMs: number | null;
}

export interface MissionCompletionEvent {
  mission: MissionDef;
  xpEarned: number;
  previousRank: RankInfo;
  newRank: RankInfo;
  unlockedNextMission: MissionDef | null;
}
