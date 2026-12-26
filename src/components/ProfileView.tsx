import {useState} from 'react';
import {Award, CheckCircle2, Lock, RotateCcw} from 'lucide-react';
import {
  ACHIEVEMENTS,
  MISSIONS,
  RANKS,
  RED_TEAM_VULNERABILITIES,
} from '../data/gameData';
import type {GameProgress} from '../types/game';
import type {AuthAccountController} from '../hooks/useAuthAccount';
import {getRankForXp} from '../lib/storage';
import {GoogleAccountCard} from './GoogleAccountCard';

interface ProfileViewProps {
  progress: GameProgress;
  account: AuthAccountController;
  operatorCode: string;
  onResetProgress: () => void;
}

export function ProfileView({
  progress,
  account,
  operatorCode,
  onResetProgress,
}: ProfileViewProps) {
  const [confirmOpen, setConfirmOpen] = useState(false);
  const rankInfo = getRankForXp(progress.xp);

  const handleConfirmReset = () => {
    setConfirmOpen(false);
    onResetProgress();
  };

  return (
    <div className="flex flex-col gap-6 animate-fade-in">
      <div className="flex flex-col sm:flex-row sm:items-end sm:justify-between gap-2">
        <div>
          <h1 className="text-2xl font-bold text-[#E6F4EA]">Perfil</h1>
          <p className="text-sm text-[#8BA393] mt-1">
            Resumo da sua jornada, conquistas desbloqueadas e progresso salvo no
            navegador.
          </p>
        </div>
        <button
          type="button"
          onClick={() => setConfirmOpen(true)}
          className="self-start sm:self-auto min-h-[42px] px-3.5 py-2 rounded-lg border border-[#FF3B5C]/40 text-[#FF3B5C] text-xs font-semibold flex items-center gap-2 hover:bg-[#FF3B5C]/12 transition-colors whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#FF3B5C]"
        >
          <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
          <span>Reiniciar progresso</span>
        </button>
      </div>

      {/* Google Account Card (Login / Logout / Sync Status) */}
      <GoogleAccountCard
        account={account}
        variant="full"
        showGuestButton={false}
        operatorCode={operatorCode}
      />

      {/* Operator Card with Textual Avatar */}
      <section className="cyber-card p-5 sm:p-6 cyber-glow-green flex flex-col sm:flex-row sm:items-center gap-5">
        <div
          aria-hidden="true"
          className="w-20 h-20 rounded-xl border border-[#00FF88]/40 bg-[#0A140D] flex flex-col items-center justify-center shrink-0 text-[#00FF88]"
        >
          <span className="text-2xl font-bold tracking-wider">OP</span>
          <span className="text-[10px] text-[#8BA393] mt-0.5">{rankInfo.current.code}</span>
        </div>

        <div className="min-w-0 flex-1">
          <div className="text-xs text-[#8BA393]">Operador local · cyberwar</div>
          <h2 className="mt-1 text-lg sm:text-2xl font-bold text-[#00FF88] leading-tight break-words">
            {rankInfo.current.name}
          </h2>
          <div className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-[#B8D4C2] tabular-nums">
            <span>{progress.xp} XP total</span>
            <span aria-hidden="true" className="text-[#8BA393]">
              ·
            </span>
            <span>
              {rankInfo.next
                ? `Próxima: ${rankInfo.next.name} (${rankInfo.next.minXp} XP)`
                : 'Nível máximo atingido'}
            </span>
          </div>
          <div className="mt-3 h-2 w-full rounded-full bg-[#172119] overflow-hidden border border-[#00FF88]/15">
            <div
              className="h-full bg-[#00FF88] transition-[width] duration-500 ease-out"
              style={{width: `${rankInfo.progressPercent}%`}}
            />
          </div>
        </div>
      </section>

      {/* Stats Grid */}
      <section className="grid grid-cols-2 lg:grid-cols-5 gap-3">
        <div className="cyber-card p-4">
          <div className="text-[11px] text-[#8BA393]">Missões concluídas</div>
          <div className="mt-1.5 text-2xl font-bold text-[#E6F4EA] tabular-nums">
            {progress.completedMissions.length}/{MISSIONS.length}
          </div>
        </div>
        <div className="cyber-card p-4">
          <div className="text-[11px] text-[#8BA393]">Comandos executados</div>
          <div className="mt-1.5 text-2xl font-bold text-[#E6F4EA] tabular-nums">
            {progress.commandsExecuted}
          </div>
        </div>
        <div className="cyber-card p-4">
          <div className="text-[11px] text-[#8BA393]">Batalhas (V/E/D)</div>
          <div className="mt-1.5 text-lg sm:text-xl font-bold text-[#FBBF24] tabular-nums">
            {progress.battleWins}/{progress.battleDraws}/{progress.battleLosses}
          </div>
        </div>
        <div className="cyber-card p-4">
          <div className="text-[11px] text-[#8BA393]">Descobertas Red Team</div>
          <div className="mt-1.5 text-2xl font-bold text-[#FF3B5C] tabular-nums">
            {progress.redTeamFindings.length}/{RED_TEAM_VULNERABILITIES.length}
          </div>
        </div>
        <div className="cyber-card p-4 col-span-2 lg:col-span-1">
          <div className="text-[11px] text-[#8BA393]">Conquistas</div>
          <div className="mt-1.5 text-2xl font-bold text-[#00FF88] tabular-nums">
            {progress.unlockedAchievements.length}/{ACHIEVEMENTS.length}
          </div>
        </div>
      </section>

      {/* Achievements Grid */}
      <section>
        <div className="flex items-center justify-between mb-3">
          <h2 className="text-base font-bold text-[#E6F4EA]">Conquistas</h2>
          <span className="text-xs text-[#8BA393] tabular-nums">
            {progress.unlockedAchievements.length} de {ACHIEVEMENTS.length} desbloqueadas
          </span>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3.5">
          {ACHIEVEMENTS.map((ach) => {
            const unlocked = progress.unlockedAchievements.includes(ach.id);
            return (
              <article
                key={ach.id}
                className={`cyber-card p-4 transition-colors ${
                  unlocked ? 'border-[#00FF88]/40 bg-[#0F1811]/95' : 'opacity-65'
                }`}
              >
                <div className="flex items-center justify-between gap-2 text-xs">
                  <div className="flex items-center gap-2 font-semibold">
                    {unlocked ? (
                      <>
                        <Award
                          className="w-4 h-4 text-[#00FF88] shrink-0"
                          aria-hidden="true"
                        />
                        <span className="text-[#00FF88]">Desbloqueada</span>
                      </>
                    ) : (
                      <>
                        <Lock
                          className="w-3.5 h-3.5 text-[#8BA393] shrink-0"
                          aria-hidden="true"
                        />
                        <span className="text-[#8BA393]">Bloqueada</span>
                      </>
                    )}
                  </div>
                </div>
                <h3 className="mt-2.5 text-sm font-bold text-[#E6F4EA]">{ach.title}</h3>
                <p className="mt-1 text-xs text-[#8BA393] leading-relaxed">
                  {unlocked ? ach.description : ach.criteria}
                </p>
              </article>
            );
          })}
        </div>
      </section>

      {/* Rank Ladder */}
      <section className="cyber-card p-5">
        <h2 className="text-sm font-bold text-[#E6F4EA] mb-3">
          Progressão de patentes (XP acumulado)
        </h2>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-2.5">
          {RANKS.map((rank) => {
            const reached = progress.xp >= rank.minXp;
            const current = rankInfo.current.name === rank.name;
            return (
              <div
                key={rank.name}
                className={`p-3 rounded-lg border text-xs ${
                  current
                    ? 'border-[#00FF88]/60 bg-[#00FF88]/10 text-[#00FF88]'
                    : reached
                      ? 'border-[#00FF88]/25 bg-[#0F1711] text-[#E6F4EA]'
                      : 'border-[#00FF88]/10 bg-[#0A0E0A] text-[#8BA393]'
                }`}
              >
                <div className="flex items-start justify-between gap-1.5">
                  <span className="font-semibold leading-snug break-words">{rank.name}</span>
                  {reached && (
                    <CheckCircle2 className="w-3.5 h-3.5 shrink-0 mt-0.5" aria-hidden="true" />
                  )}
                </div>
                <div className="mt-1 text-[11px] tabular-nums opacity-85">
                  {rank.minXp} XP
                </div>
              </div>
            );
          })}
        </div>
      </section>

      {/* Reset Confirmation Modal (in-app, no window.confirm) */}
      {confirmOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="reset-dialog-title"
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 backdrop-blur-sm p-4"
        >
          <div className="w-full max-w-sm cyber-card-red border-[#FF3B5C]/45 p-6 animate-fade-in">
            <h2
              id="reset-dialog-title"
              className="text-lg font-bold text-[#E6F4EA]"
            >
              Reiniciar progresso?
            </h2>
            <p className="mt-2 text-xs text-[#8BA393] leading-relaxed">
              Esta ação apaga seu XP, missões concluídas, conquistas, bloqueios de
              firewall e histórico salvos localmente no navegador. Não há como desfazer.
            </p>
            <div className="mt-5 flex gap-2.5">
              <button
                type="button"
                onClick={handleConfirmReset}
                className="flex-1 min-h-[44px] px-4 py-2 rounded-lg bg-[#FF3B5C] text-white text-xs font-semibold hover:bg-[#FF5773] transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#FF3B5C]"
              >
                Sim, reiniciar
              </button>
              <button
                type="button"
                onClick={() => setConfirmOpen(false)}
                className="flex-1 min-h-[44px] px-4 py-2 rounded-lg border border-[#00FF88]/25 text-[#E6F4EA] text-xs font-medium hover:bg-[#00FF88]/10 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#00FF88]/60"
              >
                Cancelar
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
