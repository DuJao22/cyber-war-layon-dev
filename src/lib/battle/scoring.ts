import type {
  BattleDifficulty,
  BattleDifficultyProfile,
  BattlePlayerSnapshot,
  BattleWinner,
} from './types';

export const BATTLE_TOTAL_CHALLENGES = 8;

export const BATTLE_SCORING = {
  pointsPerChallenge: 100,
  completionBonus: 200,
  maxSpeedBonus: 300,
  speedPenaltyPerSecond: 2,
  errorPenalty: 25,
  drawXp: 80,
  lossXp: 40,
} as const;

export const BATTLE_DIFFICULTIES: BattleDifficultyProfile[] = [
  {
    id: 'recruta',
    label: 'Recruta',
    aiName: 'IA · Recruta',
    summary: 'Ritmo calmo, ideal para fixar os novos comandos.',
    stepDelayMinMs: 7500,
    stepDelayMaxMs: 11500,
    errorChance: 0.36,
    winXp: 120,
  },
  {
    id: 'operador',
    label: 'Operador',
    aiName: 'IA · Operador',
    summary: 'Velocidade equilibrada com poucos erros ocasionais.',
    stepDelayMinMs: 4800,
    stepDelayMaxMs: 7800,
    errorChance: 0.2,
    winXp: 180,
  },
  {
    id: 'elite',
    label: 'Elite',
    aiName: 'IA · Elite',
    summary: 'Ritmo intenso e quase nenhum erro — exige foco total.',
    stepDelayMinMs: 3100,
    stepDelayMaxMs: 5200,
    errorChance: 0.08,
    winXp: 260,
  },
];

export function getDifficultyProfile(
  difficulty: BattleDifficulty
): BattleDifficultyProfile {
  return (
    BATTLE_DIFFICULTIES.find((d) => d.id === difficulty) ?? BATTLE_DIFFICULTIES[0]
  );
}

export function calculateBattleScore(
  completedCount: number,
  errors: number,
  totalChallenges: number,
  finishedAtMs: number | null
): number {
  const base = completedCount * BATTLE_SCORING.pointsPerChallenge;
  const completedAll = completedCount >= totalChallenges && finishedAtMs !== null;
  const completionBonus = completedAll ? BATTLE_SCORING.completionBonus : 0;
  const speedBonus = completedAll
    ? Math.max(
        0,
        BATTLE_SCORING.maxSpeedBonus -
          Math.floor((finishedAtMs / 1000) * BATTLE_SCORING.speedPenaltyPerSecond)
      )
    : 0;
  const penalty = errors * BATTLE_SCORING.errorPenalty;
  return Math.max(0, base + completionBonus + speedBonus - penalty);
}

export function determineBattleWinner(
  local: BattlePlayerSnapshot,
  opponent: BattlePlayerSnapshot
): BattleWinner {
  if (local.score !== opponent.score) {
    return local.score > opponent.score ? 'local' : 'opponent';
  }
  if (local.errors !== opponent.errors) {
    return local.errors < opponent.errors ? 'local' : 'opponent';
  }
  if (local.finishedAtMs !== null && opponent.finishedAtMs !== null) {
    if (local.finishedAtMs !== opponent.finishedAtMs) {
      return local.finishedAtMs < opponent.finishedAtMs ? 'local' : 'opponent';
    }
  } else if (local.finishedAtMs !== null) {
    return 'local';
  } else if (opponent.finishedAtMs !== null) {
    return 'opponent';
  }
  return 'draw';
}

export function getBattleXpReward(
  winner: BattleWinner,
  difficulty: BattleDifficulty
): number {
  if (winner === 'local') return getDifficultyProfile(difficulty).winXp;
  if (winner === 'draw') return BATTLE_SCORING.drawXp;
  return BATTLE_SCORING.lossXp;
}

export const ONLINE_BATTLE_XP = {
  win: 220,
  forfeitWin: 150,
  draw: 100,
  loss: 60,
} as const;

export function getOnlineBattleXpReward(
  winner: BattleWinner,
  forfeit = false
): number {
  if (winner === 'local') {
    return forfeit ? ONLINE_BATTLE_XP.forfeitWin : ONLINE_BATTLE_XP.win;
  }
  if (winner === 'draw') return ONLINE_BATTLE_XP.draw;
  return ONLINE_BATTLE_XP.loss;
}
