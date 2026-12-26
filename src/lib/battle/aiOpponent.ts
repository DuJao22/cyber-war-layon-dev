import {calculateBattleScore, getDifficultyProfile} from './scoring';
import type {
  BattleChallenge,
  BattleDifficulty,
  BattlePlayerSnapshot,
  BattleTransport,
  BattleTransportEvent,
} from './types';

/**
 * Offline simulated AI opponent implementing BattleTransport.
 * Advances challenge-by-challenge in real time with realistic occasional errors.
 */
export function createLocalAITransport(
  difficulty: BattleDifficulty
): BattleTransport {
  const profile = getDifficultyProfile(difficulty);
  const listeners = new Set<(event: BattleTransportEvent) => void>();
  let timers: number[] = [];
  let destroyed = false;

  const emit = (event: BattleTransportEvent) => {
    if (destroyed) return;
    listeners.forEach((fn) => fn(event));
  };

  const clearTimers = () => {
    timers.forEach((id) => window.clearTimeout(id));
    timers = [];
  };

  const schedule = (fn: () => void, delayMs: number) => {
    const id = window.setTimeout(() => {
      if (!destroyed) fn();
    }, delayMs);
    timers.push(id);
  };

  return {
    mode: 'ai',
    opponentName: profile.aiName,

    startMatch(_seed: number, challenges: BattleChallenge[]) {
      clearTimers();
      const total = challenges.length;
      const startTime = Date.now();
      let completed = 0;
      let errors = 0;

      const snapshotBase = (
        finishedAtMs: number | null,
        lastActionText: string
      ): BattlePlayerSnapshot => ({
        id: `ai-${difficulty}`,
        name: profile.aiName,
        isLocal: false,
        completedCount: completed,
        errors,
        finishedAtMs,
        score: calculateBattleScore(completed, errors, total, finishedAtMs),
        lastActionText,
      });

      const runNextStep = () => {
        if (destroyed || completed >= total) return;
        const delay =
          profile.stepDelayMinMs +
          Math.random() * (profile.stepDelayMaxMs - profile.stepDelayMinMs);

        schedule(() => {
          if (destroyed) return;
          const madeMistake = Math.random() < profile.errorChance;
          if (madeMistake) {
            errors += 1;
            emit({
              type: 'opponent_error',
              snapshot: snapshotBase(null, 'errou um comando (-25 pts)'),
            });
            // AI recovers quickly after a mistake
            schedule(() => {
              if (destroyed) return;
              completed += 1;
              if (completed >= total) {
                const elapsed = Date.now() - startTime;
                emit({
                  type: 'opponent_finish',
                  snapshot: snapshotBase(elapsed, 'finalizou a sequência!'),
                });
              } else {
                emit({
                  type: 'opponent_progress',
                  snapshot: snapshotBase(null, `concluiu desafio ${completed}/${total}`),
                });
                runNextStep();
              }
            }, 1400 + Math.random() * 1400);
          } else {
            completed += 1;
            if (completed >= total) {
              const elapsed = Date.now() - startTime;
              emit({
                type: 'opponent_finish',
                snapshot: snapshotBase(elapsed, 'finalizou a sequência!'),
              });
            } else {
              emit({
                type: 'opponent_progress',
                snapshot: snapshotBase(null, `concluiu desafio ${completed}/${total}`),
              });
              runNextStep();
            }
          }
        }, delay);
      };

      runNextStep();
    },

    sendLocalProgress() {
      // No-op for local AI (Round 2 PeerJSTransport will broadcast over DataChannel)
    },

    sendLocalFinish() {
      // No-op for local AI
    },

    subscribe(listener) {
      listeners.add(listener);
      return () => {
        listeners.delete(listener);
      };
    },

    destroy() {
      destroyed = true;
      clearTimers();
      listeners.clear();
    },
  };
}
