import {
  Activity,
  ArrowRight,
  CheckCircle2,
  Cpu,
  DatabaseBackup,
  Flag,
  Globe,
  HardDriveDownload,
  KeyRound,
  Lock,
  MailWarning,
  Network,
  Radar,
  ShieldAlert,
  ShieldCheck,
  TerminalSquare,
  Wifi,
} from 'lucide-react';
import {MISSIONS} from '../data/gameData';
import type {GameProgress} from '../types/game';
import {isMissionUnlocked} from '../lib/storage';

interface MissionsViewProps {
  progress: GameProgress;
  onStartMission: (missionId: string) => void;
}

const MISSION_ICON_MAP: Record<string, typeof TerminalSquare> = {
  'mission-1': TerminalSquare,
  'mission-2': Network,
  'mission-3': Globe,
  'mission-4': ShieldAlert,
  'mission-5': Cpu,
  'mission-6': MailWarning,
  'mission-7': KeyRound,
  'mission-8': DatabaseBackup,
  'mission-9': Wifi,
  'mission-10': Radar,
  'mission-11': Lock,
  'mission-12': HardDriveDownload,
  'mission-13': Activity,
  'mission-14': ShieldCheck,
  'mission-15': Cpu,
};

export function MissionsView({progress, onStartMission}: MissionsViewProps) {
  const nextPendingId = MISSIONS.find(
    (m) =>
      isMissionUnlocked(m, progress.completedMissions) &&
      !progress.completedMissions.includes(m.id)
  )?.id;

  const progressPct = Math.round(
    (progress.completedMissions.length / MISSIONS.length) * 100
  );

  return (
    <div className="flex flex-col gap-5 animate-fade-in">
      <div className="flex flex-col sm:flex-row sm:items-end sm:justify-between gap-2">
        <div>
          <h1 className="text-2xl font-bold text-[#E6F4EA]">Missões</h1>
          <p className="text-sm text-[#8BA393] mt-1">
            15 missões em progressão gradual pelo laboratório simulado. Concluir uma
            missão libera a seguinte.
          </p>
        </div>
        <div className="text-xs text-[#8BA393] tabular-nums shrink-0">
          Concluídas:{' '}
          <span className="text-[#00FF88] font-semibold">
            {progress.completedMissions.length}/{MISSIONS.length}
          </span>
        </div>
      </div>

      {/* Overall progress bar for X/15 */}
      <div className="cyber-card px-4 py-3">
        <div className="flex items-center justify-between text-xs mb-1.5 tabular-nums">
          <span className="text-[#B8D4C2] font-medium">Progresso da campanha</span>
          <span className="text-[#00FF88] font-semibold">
            {progress.completedMissions.length}/{MISSIONS.length} ({progressPct}%)
          </span>
        </div>
        <div className="h-2 w-full rounded-full bg-[#172119] overflow-hidden border border-[#00FF88]/15">
          <div
            className="h-full bg-[#00FF88] transition-[width] duration-500 ease-out"
            style={{width: `${progressPct}%`}}
          />
        </div>
      </div>

      {/* Responsive Bento Grid for all 15 Missions */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-12 gap-4 items-stretch">
        {MISSIONS.map((mission) => {
          const completed = progress.completedMissions.includes(mission.id);
          const unlocked = isMissionUnlocked(mission, progress.completedMissions);
          const active = progress.activeMissionId === mission.id && !completed;
          const isFeatured =
            unlocked && !completed && (active || mission.id === nextPendingId);
          const doneSteps = progress.missionStepsDone[mission.id] ?? [];
          const stepsCount = mission.steps.length;
          const MissionIcon = MISSION_ICON_MAP[mission.id] ?? Flag;
          const isBoss = mission.number === 15;
          const spanClass =
            isBoss || mission.number === 5
              ? 'sm:col-span-2 lg:col-span-12'
              : 'lg:col-span-6';

          const statusLabel = completed
            ? 'Concluída'
            : unlocked
              ? active
                ? 'Em andamento'
                : 'Atual'
              : 'Bloqueada';

          const statusColor = completed
            ? 'text-[#00FF88]'
            : unlocked
              ? mission.isFinalWar
                ? 'text-[#FF3B5C]'
                : 'text-[#38BDF8]'
              : 'text-[#8BA393]';

          const cardStyle = isFeatured
            ? 'bento-card-featured'
            : mission.isFinalWar && unlocked && !completed
              ? 'bento-card-red'
              : 'bento-card';

          return (
            <article
              key={mission.id}
              className={`${spanClass} ${cardStyle} p-4 sm:p-5 flex flex-col justify-between ${
                !unlocked ? 'opacity-65 hover:transform-none hover:shadow-none' : ''
              }`}
            >
              <div>
                <div className="flex items-start justify-between gap-3">
                  <div className="flex items-center gap-2.5 min-w-0">
                    <div
                      className={`w-9 h-9 rounded-lg border flex items-center justify-center shrink-0 ${
                        completed
                          ? 'border-[#00FF88]/35 bg-[#00FF88]/12 text-[#00FF88]'
                          : !unlocked
                            ? 'border-[#8BA393]/25 bg-[#121814] text-[#8BA393]'
                            : mission.isFinalWar
                              ? 'border-[#FF3B5C]/40 bg-[#FF3B5C]/12 text-[#FF3B5C]'
                              : 'border-[#38BDF8]/35 bg-[#38BDF8]/12 text-[#38BDF8]'
                      }`}
                    >
                      {completed ? (
                        <CheckCircle2 className="w-4 h-4" aria-hidden="true" />
                      ) : !unlocked ? (
                        <Lock className="w-4 h-4" aria-hidden="true" />
                      ) : (
                        <MissionIcon className="w-4 h-4" aria-hidden="true" />
                      )}
                    </div>

                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[11px]">
                        <span className={`font-semibold ${statusColor}`}>
                          {statusLabel}
                        </span>
                        <span aria-hidden="true" className="text-[#8BA393]">
                          ·
                        </span>
                        <span className="text-[#8BA393] truncate">
                          {mission.theme ?? 'Operação'}
                        </span>
                      </div>
                      <h2 className="text-base font-bold text-[#E6F4EA] mt-0.5 break-words">
                        {mission.number}. {mission.title}
                      </h2>
                    </div>
                  </div>

                  <span className="text-xs sm:text-sm font-bold text-[#00FF88] tabular-nums shrink-0">
                    {mission.xpReward} XP
                  </span>
                </div>

                <p className="mt-2.5 text-xs sm:text-sm text-[#8BA393] leading-relaxed">
                  {mission.description}
                </p>

                <div className="mt-2.5 text-[11px] text-[#B8D4C2] leading-relaxed">
                  <span className="text-[#8BA393]">Objetivo: </span>
                  {mission.objective}
                </div>
              </div>

              <div className="mt-4 pt-3 border-t border-[#00FF88]/12 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
                <span className="text-[11px] text-[#8BA393] tabular-nums">
                  Objetivos: {completed ? stepsCount : doneSteps.length}/{stepsCount}
                </span>

                {!unlocked ? (
                  <button
                    type="button"
                    disabled
                    className="w-full sm:w-auto min-h-[40px] px-4 py-2 rounded-lg border border-[#00FF88]/15 text-[#8BA393] text-xs font-medium flex items-center justify-center gap-2 cursor-not-allowed whitespace-nowrap"
                  >
                    <Lock className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>Conclua a {mission.number - 1}</span>
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={() => onStartMission(mission.id)}
                    className={`w-full sm:w-auto min-h-[42px] px-4 py-2 rounded-lg text-xs sm:text-sm font-semibold flex items-center justify-center gap-2 transition-colors whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#00FF88] ${
                      completed
                        ? 'border border-[#00FF88]/30 text-[#00FF88] hover:bg-[#00FF88]/10'
                        : 'bg-[#00FF88] text-[#061009] hover:bg-[#33FFA0]'
                    }`}
                  >
                    <span>
                      {completed
                        ? 'Praticar novamente'
                        : active || doneSteps.length > 0
                          ? 'Continuar missão'
                          : 'Iniciar missão'}
                    </span>
                    <ArrowRight className="w-4 h-4" aria-hidden="true" />
                  </button>
                )}
              </div>
            </article>
          );
        })}
      </div>
    </div>
  );
}
