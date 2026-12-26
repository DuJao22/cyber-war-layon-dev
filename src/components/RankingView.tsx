import {Medal, Trophy} from 'lucide-react';
import {INITIAL_RANKING} from '../data/gameData';
import type {GameProgress, RankingEntry} from '../types/game';
import {getRankForXp} from '../lib/storage';

interface RankingViewProps {
  progress: GameProgress;
}

function getOperatorInitials(name: string, isUser?: boolean): string {
  if (isUser) return 'VC';
  const cleaned = name.replace(/[^a-zA-Z0-9._\s]/g, '').split(/[._\s]+/).filter(Boolean);
  if (cleaned.length >= 2) {
    return `${cleaned[0][0]}${cleaned[1][0]}`.toUpperCase();
  }
  return name.slice(0, 2).toUpperCase();
}

function getAvatarTone(pos: number, isUser?: boolean): string {
  if (isUser) {
    return 'bg-[#00FF88]/18 border-[#00FF88]/55 text-[#00FF88]';
  }
  if (pos === 1) return 'bg-[#FBBF24]/18 border-[#FBBF24]/55 text-[#FBBF24]';
  if (pos === 2) return 'bg-[#CBD5E1]/18 border-[#CBD5E1]/50 text-[#E2E8F0]';
  if (pos === 3) return 'bg-[#D97706]/18 border-[#F59E0B]/45 text-[#FDBA74]';
  return 'bg-[#121914] border-[#00FF88]/20 text-[#B8D4C2]';
}

function RankBadge({pos}: {pos: number}) {
  if (pos === 1) {
    return (
      <span
        aria-label="1º lugar — medalha de ouro"
        className="inline-flex items-center justify-center w-8 h-8 rounded-full bg-gradient-to-b from-[#FDE68A] via-[#FBBF24] to-[#B45309] text-[#2A1800] shadow-[0_0_16px_-2px_rgba(251,191,36,0.55)] shrink-0"
      >
        <Medal className="w-4 h-4" aria-hidden="true" />
      </span>
    );
  }
  if (pos === 2) {
    return (
      <span
        aria-label="2º lugar — medalha de prata"
        className="inline-flex items-center justify-center w-8 h-8 rounded-full bg-gradient-to-b from-[#F1F5F9] via-[#CBD5E1] to-[#64748B] text-[#0F172A] shadow-[0_0_14px_-2px_rgba(203,213,225,0.45)] shrink-0"
      >
        <Medal className="w-4 h-4" aria-hidden="true" />
      </span>
    );
  }
  if (pos === 3) {
    return (
      <span
        aria-label="3º lugar — medalha de bronze"
        className="inline-flex items-center justify-center w-8 h-8 rounded-full bg-gradient-to-b from-[#FDBA74] via-[#D97706] to-[#78350F] text-[#271102] shadow-[0_0_14px_-2px_rgba(217,119,6,0.48)] shrink-0"
      >
        <Medal className="w-4 h-4" aria-hidden="true" />
      </span>
    );
  }
  return (
    <span className="inline-flex items-center justify-center w-8 h-8 text-xs font-semibold text-[#8BA393] tabular-nums shrink-0">
      #{pos}
    </span>
  );
}

export function RankingView({progress}: RankingViewProps) {
  const entries: RankingEntry[] = [
    ...INITIAL_RANKING,
    {id: 'user-self', name: 'Você', xp: progress.xp, isUser: true},
  ].sort((a, b) => {
    if (b.xp !== a.xp) return b.xp - a.xp;
    return a.isUser ? -1 : 1;
  });

  const userPosition = entries.findIndex((e) => e.isUser) + 1;
  const topThree = entries.slice(0, 3);

  return (
    <div className="flex flex-col gap-5 animate-fade-in">
      <div className="flex flex-col sm:flex-row sm:items-end sm:justify-between gap-2">
        <div>
          <div className="flex items-center gap-2 text-xs text-[#FBBF24] font-semibold">
            <Trophy className="w-4 h-4 shrink-0" aria-hidden="true" />
            <span>Classificação local simulada</span>
          </div>
          <h1 className="mt-1 text-2xl font-bold text-[#E6F4EA]">Ranking</h1>
          <p className="text-sm text-[#8BA393] mt-1">
            Compare seu XP acumulado com operadores fictícios do laboratório. Sua
            posição atualiza em tempo real.
          </p>
        </div>
        <div className="text-xs text-[#8BA393] tabular-nums">
          Sua posição:{' '}
          <span className="text-[#00FF88] font-semibold">
            #{userPosition} de {entries.length}
          </span>
        </div>
      </div>

      {/* Top 3 Podium Bento Strip */}
      <section className="grid grid-cols-1 sm:grid-cols-3 gap-3.5 items-stretch">
        {topThree.map((entry, idx) => {
          const pos = idx + 1;
          const rankName = getRankForXp(entry.xp).current.name;
          const cardStyle =
            entry.isUser
              ? 'bento-card-featured'
              : pos === 1
                ? 'bento-card-amber'
                : 'bento-card';
          return (
            <div key={entry.id} className={`${cardStyle} p-4 flex items-center gap-3`}>
              <RankBadge pos={pos} />
              <div className="min-w-0 flex-1">
                <div className="text-xs font-bold text-[#E6F4EA] truncate">
                  {entry.name}
                  {entry.isUser && (
                    <span className="text-[#00FF88] font-medium ml-1.5">(você)</span>
                  )}
                </div>
                <div className="text-[11px] text-[#8BA393] leading-snug break-words">{rankName}</div>
                <div className="mt-1 text-sm font-bold text-[#00FF88] tabular-nums">
                  {entry.xp} XP
                </div>
              </div>
            </div>
          );
        })}
      </section>

      {/* Full Leaderboard Table */}
      <section className="cyber-card overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs sm:text-sm">
            <thead>
              <tr className="border-b border-[#00FF88]/15 bg-[#0C120D] text-[#8BA393]">
                <th scope="col" className="py-3 px-2.5 sm:px-4 font-medium w-12 sm:w-16">
                  Pos.
                </th>
                <th scope="col" className="py-3 px-2.5 sm:px-4 font-medium">
                  Operador
                </th>
                <th
                  scope="col"
                  className="py-3 px-3 sm:px-4 font-medium hidden sm:table-cell"
                >
                  Patente
                </th>
                <th scope="col" className="py-3 px-2.5 sm:px-4 font-medium text-right">
                  XP
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#00FF88]/10">
              {entries.map((entry, idx) => {
                const pos = idx + 1;
                const entryRank = getRankForXp(entry.xp).current.name;
                const initials = getOperatorInitials(entry.name, entry.isUser);
                return (
                  <tr
                    key={entry.id}
                    className={`transition-colors ${
                      entry.isUser
                        ? 'bg-[#00FF88]/14 text-[#00FF88] font-semibold'
                        : 'hover:bg-[#00FF88]/5 text-[#E6F4EA]'
                    }`}
                  >
                    <td className="py-3 px-2.5 sm:px-4">
                      <RankBadge pos={pos} />
                    </td>
                    <td className="py-3 px-2.5 sm:px-4">
                      <div className="flex items-center gap-2 min-w-0">
                        <span
                          aria-hidden="true"
                          className={`w-7 h-7 sm:w-8 sm:h-8 rounded-lg border text-[10.5px] sm:text-[11px] font-bold flex items-center justify-center shrink-0 ${getAvatarTone(
                            pos,
                            entry.isUser
                          )}`}
                        >
                          {initials}
                        </span>
                        <div className="min-w-0">
                          <span className="block break-words leading-snug">
                            {entry.name}
                            {entry.isUser && (
                              <span className="text-[11px] font-normal text-[#B8D4C2] ml-1.5 hidden sm:inline">
                                (você)
                              </span>
                            )}
                          </span>
                          <span className="text-[10.5px] font-normal text-[#8BA393] sm:hidden block leading-snug break-words">
                            {entryRank}
                          </span>
                        </div>
                      </div>
                    </td>
                    <td
                      className={`py-3 px-3 sm:px-4 text-xs font-normal hidden sm:table-cell leading-snug ${
                        entry.isUser ? 'text-[#B8D4C2]' : 'text-[#8BA393]'
                      }`}
                    >
                      {entryRank}
                    </td>
                    <td
                      className={`py-3 px-2.5 sm:px-4 text-right tabular-nums whitespace-nowrap font-semibold ${
                        entry.isUser ? 'text-[#00FF88]' : 'text-[#E6F4EA]'
                      }`}
                    >
                      {entry.xp} XP
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
