export type BattleDifficulty = 'recruta' | 'operador' | 'elite';

export type BattleMode = 'ai' | 'pvp';

export type BattlePhase = 'lobby' | 'countdown' | 'playing' | 'finished';

export interface BattleChallenge {
  id: string;
  category:
    | 'Recon'
    | 'Rede'
    | 'Defesa'
    | 'E-mail'
    | 'Acesso'
    | 'Recuperação'
    | 'Cripto'
    | 'Hardening'
    | 'SOC'
    | 'Incidente';
  /** Natural-language objective description — never gives away the exact command string. */
  prompt: string;
  /** Expected normalized command for exact match verification. */
  expectedCommand: string;
}

export interface BattlePlayerSnapshot {
  id: string;
  name: string;
  isLocal: boolean;
  completedCount: number;
  errors: number;
  finishedAtMs: number | null;
  score: number;
  lastActionText?: string;
}

export type BattleTransportEvent =
  | {type: 'opponent_progress'; snapshot: BattlePlayerSnapshot}
  | {type: 'opponent_finish'; snapshot: BattlePlayerSnapshot}
  | {type: 'opponent_error'; snapshot: BattlePlayerSnapshot};

/**
 * Decoupled match transport contract.
 * Round 1 uses LocalAITransport (offline simulated opponent).
 * Round 2 can plug in a PeerJSTransport (human PvP over WebRTC) with zero UI rewrite.
 */
export interface BattleTransport {
  readonly mode: BattleMode;
  readonly opponentName: string;
  startMatch: (seed: number, challenges: BattleChallenge[]) => void;
  sendLocalProgress: (snapshot: BattlePlayerSnapshot) => void;
  sendLocalFinish: (snapshot: BattlePlayerSnapshot) => void;
  subscribe: (listener: (event: BattleTransportEvent) => void) => () => void;
  destroy: () => void;
}

export type BattleWinner = 'local' | 'opponent' | 'draw';

export interface BattleMatchResult {
  winner: BattleWinner;
  mode: BattleMode;
  difficulty: BattleDifficulty;
  totalChallenges: number;
  elapsedMs: number;
  local: BattlePlayerSnapshot;
  opponent: BattlePlayerSnapshot;
  xpEarned: number;
  isNewBestTime: boolean;
  forfeit?: boolean;
}

export interface BattleDifficultyProfile {
  id: BattleDifficulty;
  label: string;
  aiName: string;
  summary: string;
  /** Range of ms the AI takes per challenge step */
  stepDelayMinMs: number;
  stepDelayMaxMs: number;
  /** Probability [0..1] that the AI commits a wrong command before getting it right */
  errorChance: number;
  winXp: number;
}
