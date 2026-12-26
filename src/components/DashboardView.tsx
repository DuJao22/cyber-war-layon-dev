import {
  Activity,
  ArrowRight,
  Award,
  BookOpen,
  Crosshair,
  Flag,
  Shield,
  Swords,
  TerminalSquare,
  Trophy,
  WifiOff,
} from 'lucide-react';
import {
  ACHIEVEMENTS,
  INITIAL_RANKING,
  MISSIONS,
  RED_TEAM_VULNERABILITIES,
} from '../data/gameData';
import {TUTORIAL_MODULES} from '../data/tutorialData';
import type {GameProgress, ViewId} from '../types/game';
import type {AuthAccountController} from '../hooks/useAuthAccount';
import {
  getNextAvailableMission,
  getOverallProgressPercent,
  getRankForXp,
} from '../lib/storage';
import {GoogleAccountCard} from './GoogleAccountCard';

interface DashboardViewProps {
  progress: GameProgress;
  account: AuthAccountController;
  operatorCode: string;
  isOnline: boolean;
  onStartMission: (missionId: string) => void;
  onNavigate: (view: ViewId) => void;
  onOpenPresentation: () => void;
}

export function DashboardView({
  progress,
  account,
  operatorCode,
  isOnline,
  onStartMission,
  onNavigate,
  onOpenPresentation,
}: DashboardViewProps) {
  const rankInfo = getRankForXp(progress.xp);
  const overallPercent = getOverallProgressPercent(progress);
  const nextMission = getNextAvailableMission(
    progress.completedMissions,
    progress.activeMissionId
  );
  const allMissionsCompleted = progress.completedMissions.length === MISSIONS.length;
  const isNextActive =
    progress.activeMissionId === nextMission.id && !allMissionsCompleted;

  const rankingEntries = [
    ...INITIAL_RANKING,
    {id: 'user-self', name: 'Você', xp: progress.xp, isUser: true},
  ].sort((a, b) => (b.xp !== a.xp ? b.xp - a.xp : a.isUser ? -1 : 1));
  const userRankPos = rankingEntries.findIndex((e) => e.isUser) + 1;

  return (
    <div className="flex flex-col gap-5 animate-fade-in">
      {/* Greeting & Title */}
      <div className="flex flex-col sm:flex-row sm:items-end sm:justify-between gap-3">
        <div>
          <p className="text-xs text-[#00FF88]">Olá, Operador</p>
          <h1 className="mt-1 text-2xl sm:text-3xl font-bold tracking-tight text-[#E6F4EA]">
            CYBER WAR
          </h1>
          <p className="text-sm text-[#8BA393] mt-0.5">
            Treinamento em cibersegurança
          </p>
          {!isOnline && (
            <div className="mt-2 inline-flex items-center gap-1.5 text-[11px] font-semibold text-[#FBBF24] border border-[#FBBF24]/35 bg-[#FBBF24]/10 rounded-md px-2.5 py-1">
              <WifiOff className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
              <span>Modo offline ativo — tudo funciona localmente</span>
            </div>
          )}
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={onOpenPresentation}
            className="min-h-[40px] px-3 py-2 rounded-lg border border-[#00FF88]/25 bg-[#0F1611] text-[#E6F4EA] text-xs font-medium inline-flex items-center gap-1.5 hover:border-[#00FF88]/50 hover:text-[#00FF88] transition-colors whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#00FF88]"
          >
            <span>Ver apresentação</span>
          </button>
          <button
            type="button"
            onClick={() => onNavigate('tutorial')}
            className="min-h-[40px] px-3.5 py-2 rounded-lg border border-[#00FF88]/40 bg-[#00FF88]/10 text-[#00FF88] text-xs font-semibold inline-flex items-center gap-2 hover:bg-[#00FF88]/20 transition-colors whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#00FF88]"
          >
            <BookOpen className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
            <span>
              Tutorial completo ({progress.tutorialReadModules.length}/
              {TUTORIAL_MODULES.length})
            </span>
          </button>
        </div>
      </div>

      {/* Google Account Banner (optional — guest mode always works offline) */}
      {!account.user && account.guestDismissedPrompt ? (
        <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-[#8BA393] px-1 -mt-2">
          <span>Jogando como convidado (progresso salvo neste aparelho).</span>
          <button
            type="button"
            onClick={() => void account.signInWithGoogle()}
            className="text-[#00FF88] font-semibold hover:underline"
          >
            Entrar com Google
          </button>
        </div>
      ) : (
        <GoogleAccountCard
          account={account}
          variant="compact"
          showGuestButton={!account.user}
          operatorCode={operatorCode}
        />
      )}

      {/* Bento Grid Layout (12 columns on desktop, 1–2 columns on mobile) */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-12 gap-4 items-stretch">
        {/* HERO BENTO: XP & Rank (zero truncation!) */}
        <section className="sm:col-span-2 lg:col-span-8 bento-card p-5 sm:p-6 flex flex-col justify-between">
          <div>
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div className="flex items-start gap-2.5 min-w-0 flex-1">
                <div className="w-9 h-9 rounded-lg border border-[#00FF88]/30 bg-[#00FF88]/10 flex items-center justify-center shrink-0 mt-0.5">
                  <Award className="w-4 h-4 text-[#00FF88]" aria-hidden="true" />
                </div>
                <div className="min-w-0">
                  <div className="text-[11px] text-[#8BA393]">Patente atual</div>
                  <div className="text-lg sm:text-2xl font-bold text-[#00FF88] leading-tight break-words">
                    {rankInfo.current.name}
                  </div>
                </div>
              </div>
              <div className="text-left sm:text-right shrink-0">
                <div className="text-[11px] text-[#8BA393]">XP acumulado</div>
                <div className="text-lg sm:text-2xl font-bold text-[#E6F4EA] tabular-nums">
                  {progress.xp} XP
                </div>
              </div>
            </div>

            <p className="mt-3 text-xs sm:text-sm text-[#8BA393] leading-relaxed max-w-2xl">
              Evolua sua patente completando missões no Terminal, registrando falhas no
              Red Team e fortalecendo a defesa no Blue Team.
            </p>
          </div>

          <div className="mt-5">
            <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-[#8BA393] mb-2 tabular-nums">
              <span className="break-words">
                {rankInfo.next
                  ? `Próxima patente: ${rankInfo.next.name}`
                  : 'Patente máxima alcançada'}
              </span>
              <span className="text-[#00FF88] font-medium shrink-0">
                {rankInfo.next
                  ? `${rankInfo.progressPercent}% · faltam ${rankInfo.xpNeededForNext} XP`
                  : '100%'}
              </span>
            </div>
            <div
              role="progressbar"
              aria-valuenow={rankInfo.progressPercent}
              aria-valuemin={0}
              aria-valuemax={100}
              aria-label="Progresso até a próxima patente"
              className="h-2.5 w-full rounded-full bg-[#172119] overflow-hidden border border-[#00FF88]/18"
            >
              <div
                className="h-full bg-[#00FF88] transition-[width] duration-500 ease-out"
                style={{width: `${rankInfo.progressPercent}%`}}
              />
            </div>

            <div className="mt-4 pt-3 border-t border-[#00FF88]/12 flex flex-wrap items-center justify-between gap-3 text-xs">
              <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-[#8BA393] tabular-nums">
                <span>{rankInfo.current.code}</span>
                <span aria-hidden="true">·</span>
                <span>
                  Conquistas: {progress.unlockedAchievements.length}/{ACHIEVEMENTS.length}
                </span>
                <span aria-hidden="true">·</span>
                <span>Geral: {overallPercent}%</span>
              </div>
              <button
                type="button"
                onClick={() => onNavigate('profile')}
                className="text-[#00FF88] font-semibold inline-flex items-center gap-1.5 hover:underline whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#00FF88]/60 rounded"
              >
                <span>Ver perfil</span>
                <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
              </button>
            </div>
          </div>
        </section>

        {/* BENTO: Next Mission — PERSISTENT HIGHLIGHT */}
        <section className="sm:col-span-2 lg:col-span-4 bento-card-featured p-5 sm:p-6 flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between gap-2 text-xs">
              <span className="inline-flex items-center gap-1.5 text-[#00FF88] font-semibold">
                <Flag className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                <span>
                  {allMissionsCompleted ? 'Campanha concluída' : 'Próxima missão'}
                </span>
              </span>
              <span className="text-[#00FF88] font-semibold tabular-nums">
                {allMissionsCompleted
                  ? `${MISSIONS.length}/${MISSIONS.length}`
                  : `+${nextMission.xpReward} XP`}
              </span>
            </div>

            <h2 className="mt-3 text-lg font-bold text-[#E6F4EA] leading-snug">
              {allMissionsCompleted
                ? 'Todas as missões concluídas'
                : `${nextMission.number}. ${nextMission.title}`}
            </h2>
            <p className="mt-2 text-xs text-[#B8D4C2]/90 leading-relaxed">
              {allMissionsCompleted
                ? 'Continue praticando no Terminal, Red Team e Blue Team para subir no ranking.'
                : nextMission.description}
            </p>
          </div>

          <div className="mt-5 pt-3 border-t border-[#00FF88]/20">
            <div className="text-[11px] text-[#8BA393] mb-3">
              {allMissionsCompleted
                ? 'Status: Mestre do Laboratório'
                : `${nextMission.steps.length} passos · Terminal`}
            </div>
            <button
              type="button"
              onClick={() =>
                allMissionsCompleted
                  ? onNavigate('missions')
                  : onStartMission(nextMission.id)
              }
              className="w-full min-h-[44px] px-4 py-2.5 rounded-lg bg-[#00FF88] text-[#061009] text-sm font-semibold flex items-center justify-center gap-2 hover:bg-[#33FFA0] transition-colors whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#00FF88]"
            >
              <span>
                {allMissionsCompleted
                  ? 'Rever missões'
                  : isNextActive
                    ? 'Continuar missão'
                    : 'Iniciar missão'}
              </span>
              <ArrowRight className="w-4 h-4" aria-hidden="true" />
            </button>
          </div>
        </section>

        {/* BENTO: Terminal Shortcut */}
        <section className="lg:col-span-4 bento-card p-5 flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between gap-2">
              <div className="w-9 h-9 rounded-lg border border-[#00FF88]/25 bg-[#00FF88]/10 flex items-center justify-center">
                <TerminalSquare className="w-4 h-4 text-[#00FF88]" aria-hidden="true" />
              </div>
              <span className="text-[11px] text-[#00FF88] font-medium">Sandbox</span>
            </div>
            <h3 className="mt-3 text-base font-bold text-[#E6F4EA]">Terminal</h3>
            <p className="mt-1.5 text-xs text-[#8BA393] leading-relaxed">
              Respostas instantâneas, histórico, autocomplete e checklist automático de
              missões.
            </p>
          </div>

          <div className="mt-4 pt-3 border-t border-[#00FF88]/10 flex items-center justify-between gap-2 text-xs">
            <span className="text-[#8BA393] tabular-nums">
              {progress.commandsExecuted} comandos
            </span>
            <button
              type="button"
              onClick={() => onNavigate('terminal')}
              className="text-[#00FF88] font-semibold inline-flex items-center gap-1 hover:underline whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#00FF88]/60 rounded"
            >
              <span>Abrir</span>
              <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
            </button>
          </div>
        </section>

        {/* BENTO: Red Team */}
        <section className="lg:col-span-4 bento-card-red p-5 flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between gap-2">
              <div className="w-9 h-9 rounded-lg border border-[#FF3B5C]/35 bg-[#FF3B5C]/12 flex items-center justify-center">
                <Crosshair className="w-4 h-4 text-[#FF3B5C]" aria-hidden="true" />
              </div>
              <span className="text-[11px] text-[#FF3B5C] font-medium">Ofensivo</span>
            </div>
            <h3 className="mt-3 text-base font-bold text-[#FF3B5C]">Red Team</h3>
            <p className="mt-1.5 text-xs text-[#8BA393] leading-relaxed">
              Execute varredura fictícia em lab-web-01 e registre vulnerabilidades para
              ganhar XP.
            </p>
          </div>

          <div className="mt-4 pt-3 border-t border-[#FF3B5C]/16 flex items-center justify-between gap-2 text-xs">
            <span className="text-[#8BA393] tabular-nums">
              {progress.redTeamFindings.length}/{RED_TEAM_VULNERABILITIES.length} falhas
            </span>
            <button
              type="button"
              onClick={() => onNavigate('redteam')}
              className="text-[#FF3B5C] font-semibold inline-flex items-center gap-1 hover:underline whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#FF3B5C]/60 rounded"
            >
              <span>Explorar</span>
              <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
            </button>
          </div>
        </section>

        {/* BENTO: Blue Team */}
        <section className="lg:col-span-4 bento-card-blue p-5 flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between gap-2">
              <div className="w-9 h-9 rounded-lg border border-[#38BDF8]/35 bg-[#38BDF8]/12 flex items-center justify-center">
                <Shield className="w-4 h-4 text-[#38BDF8]" aria-hidden="true" />
              </div>
              <span className="text-[11px] text-[#38BDF8] font-medium">Defensivo</span>
            </div>
            <h3 className="mt-3 text-base font-bold text-[#38BDF8]">Blue Team</h3>
            <p className="mt-1.5 text-xs text-[#8BA393] leading-relaxed">
              Analise alertas, bloqueie 192.168.1.66 no firewall e aplique correções de
              segurança.
            </p>
          </div>

          <div className="mt-4 pt-3 border-t border-[#38BDF8]/16 flex items-center justify-between gap-2 text-xs">
            <span className="text-[#8BA393] tabular-nums">
              {progress.blockedIps.length} bloqueio(s)
            </span>
            <button
              type="button"
              onClick={() => onNavigate('blueteam')}
              className="text-[#38BDF8] font-semibold inline-flex items-center gap-1 hover:underline whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#38BDF8]/60 rounded"
            >
              <span>Defender</span>
              <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
            </button>
          </div>
        </section>

        {/* BENTO: Battle Offline Arena */}
        <section className="sm:col-span-2 lg:col-span-12 bento-card-red p-5 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
          <div className="flex items-start gap-3 min-w-0">
            <div className="w-10 h-10 rounded-lg border border-[#FF3B5C]/40 bg-[#FF3B5C]/12 flex items-center justify-center shrink-0">
              <Swords className="w-5 h-5 text-[#FF3B5C]" aria-hidden="true" />
            </div>
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2 text-[11px] font-semibold text-[#FF3B5C]">
                <span>Arena Offline</span>
                <span aria-hidden="true" className="text-[#8BA393]">
                  ·
                </span>
                <span className="text-[#8BA393] tabular-nums">
                  {progress.battleWins}V / {progress.battleDraws}E /{' '}
                  {progress.battleLosses}D
                </span>
              </div>
              <h3 className="text-base font-bold text-[#E6F4EA] mt-0.5">
                Batalha (IA & Online) e Amigos
              </h3>
              <p className="text-xs text-[#8BA393] mt-1">
                Enfrente Recruta, Operador ou Elite offline, ou desafie amigos em tempo
                real usando código curto via WebRTC.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => onNavigate('battle')}
            className="w-full sm:w-auto shrink-0 min-h-[42px] px-4 py-2 rounded-lg bg-[#FF3B5C] text-white text-xs sm:text-sm font-semibold inline-flex items-center justify-center gap-2 hover:bg-[#FF5773] transition-colors whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#FF3B5C]"
          >
            <span>Entrar na arena</span>
            <ArrowRight className="w-4 h-4" aria-hidden="true" />
          </button>
        </section>

        {/* BENTO: Ranking Preview Card */}
        <section className="lg:col-span-5 bento-card-amber p-5 flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between gap-2">
              <div className="w-9 h-9 rounded-lg border border-[#FBBF24]/35 bg-[#FBBF24]/12 flex items-center justify-center">
                <Trophy className="w-4 h-4 text-[#FBBF24]" aria-hidden="true" />
              </div>
              <span className="text-[11px] text-[#FBBF24] font-medium">
                Top {rankingEntries.length}
              </span>
            </div>
            <h3 className="mt-3 text-base font-bold text-[#E6F4EA]">Ranking local</h3>
            <p className="mt-1.5 text-xs text-[#8BA393] leading-relaxed">
              Sua posição atualiza automaticamente conforme seu XP cresce nas missões e
              nos laboratórios.
            </p>
          </div>

          <div className="mt-4 pt-3 border-t border-[#FBBF24]/16 flex items-center justify-between gap-2 text-xs">
            <span className="text-[#E6F4EA] font-semibold tabular-nums">
              Você está em #{userRankPos}
            </span>
            <button
              type="button"
              onClick={() => onNavigate('ranking')}
              className="text-[#FBBF24] font-semibold inline-flex items-center gap-1 hover:underline whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#FBBF24]/60 rounded"
            >
              <span>Ver tabela</span>
              <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
            </button>
          </div>
        </section>

        {/* BENTO: Compact Stats Trio */}
        <section className="sm:col-span-2 lg:col-span-7 bento-card p-5 flex flex-col justify-between">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2 text-xs font-semibold text-[#E6F4EA]">
              <Activity className="w-4 h-4 text-[#00FF88]" aria-hidden="true" />
              <span>Estatísticas rápidas</span>
            </div>
            <span className="text-[11px] text-[#8BA393]">Tempo real</span>
          </div>

          <div className="mt-4 grid grid-cols-3 gap-2.5 sm:gap-3">
            <div className="rounded-lg bg-[#0A100B] border border-[#00FF88]/12 p-2.5 sm:p-3">
              <div className="text-[10.5px] sm:text-[11px] text-[#8BA393]">Missões</div>
              <div className="mt-1 text-lg sm:text-2xl font-bold text-[#00FF88] tabular-nums">
                {progress.completedMissions.length}/{MISSIONS.length}
              </div>
              <div className="text-[10px] sm:text-[10.5px] text-[#8BA393] mt-0.5">
                concluídas
              </div>
            </div>
            <div className="rounded-lg bg-[#0A100B] border border-[#00FF88]/12 p-2.5 sm:p-3">
              <div className="text-[10.5px] sm:text-[11px] text-[#8BA393]">Comandos</div>
              <div className="mt-1 text-lg sm:text-2xl font-bold text-[#E6F4EA] tabular-nums">
                {progress.commandsExecuted}
              </div>
              <div className="text-[10px] sm:text-[10.5px] text-[#8BA393] mt-0.5">
                executados
              </div>
            </div>
            <div className="rounded-lg bg-[#0A100B] border border-[#FF3B5C]/18 p-2.5 sm:p-3">
              <div className="text-[10.5px] sm:text-[11px] text-[#8BA393]">Falhas</div>
              <div className="mt-1 text-lg sm:text-2xl font-bold text-[#FF3B5C] tabular-nums">
                {progress.redTeamFindings.length}/{RED_TEAM_VULNERABILITIES.length}
              </div>
              <div className="text-[10px] sm:text-[10.5px] text-[#8BA393] mt-0.5">
                registradas
              </div>
            </div>
          </div>

          <div className="mt-4 pt-3 border-t border-[#00FF88]/10 flex items-center justify-between gap-2 text-xs">
            <span className="text-[#8BA393]">Progresso geral da campanha</span>
            <button
              type="button"
              onClick={() => onNavigate('missions')}
              className="text-[#00FF88] font-semibold inline-flex items-center gap-1 hover:underline whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#00FF88]/60 rounded"
            >
              <span>Missões</span>
              <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
            </button>
          </div>
        </section>
      </div>
    </div>
  );
}
