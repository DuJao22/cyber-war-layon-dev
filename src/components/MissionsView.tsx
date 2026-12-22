import {
  ArrowRight,
  CheckCircle2,
  Cpu,
  Flag,
  Globe,
  Lock,
  Network,
  ShieldAlert,
  TerminalSquare,
} from 'lucide-react';
import {MISSIONS} from '../data/gameData';
import type {GameProgress} from '../types/game';
import {isMissionUnlocked} from '../lib/storage';

interface MissionsViewProps {
  progress: GameProgress;
  onStartMission: (missionId: string) => void;
}

const MISSION_META: Record<
  string,
  {icon: typeof TerminalSquare; tags: string; spanClass: string}
> = {
  'mission-1': {
    icon: TerminalSquare,
    tags: 'Terminal · Reconhecimento',
    spanClass: 'lg:col-span-7',
  },
  'mission-2': {
    icon: Network,
    tags: 'Rede · Topologia',
    spanClass: 'lg:col-span-5',
  },
  'mission-3': {
    icon: Globe,
    tags: 'Web · Auditoria',
    spanClass: 'lg:col-span-5',
  },
  'mission-4': {
    icon: ShieldAlert,
    tags: 'Blue Team · Firewall',
    spanClass: 'lg:col-span-7',
  },
  'mission-5': {
    icon: Cpu,
    tags: 'IA simulada · Defesa final',
    spanClass: 'sm:col-span-2 lg:col-span-12',
  },
};

export function MissionsView({progress, onStartMission}: MissionsViewProps) {
  const nextPendingId = MISSIONS.find(
    (m) =>
      isMissionUnlocked(m, progress.completedMissions) &&
      !progress.completedMissions.includes(m.id)
  )?.id;

  return (
    <div className="flex flex-col gap-5 animate-fade-in">
      <div className="flex flex-col sm:flex-row sm:items-end sm:justify-between gap-2">
        <div>
          <h1 className="text-2xl font-bold text-[#E6F4EA]">Missões</h1>
          <p className="text-sm text-[#8BA393] mt-1">
            Progressão gradual pelo laboratório simulado. Concluir uma missão libera a
            seguinte.
          </p>
        </div>
        <div className="text-xs text-[#8BA393] tabular-nums">
          Concluídas:{' '}
          <span className="text-[#00FF88] font-semibold">
            {progress.completedMissions.length}/{MISSIONS.length}
          </span>
        </div>
      </div>

      {/* Bento Grid for the 5 Missions */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-12 gap-4 items-stretch">
        {MISSIONS.map((mission) => {
          const completed = progress.completedMissions.includes(mission.id);
          const unlocked = isMissionUnlocked(mission, progress.completedMissions);
          const active = progress.activeMissionId === mission.id && !completed;
          const isFeatured =
            unlocked && !completed && (active || mission.id === nextPendingId);
          const doneSteps = progress.missionStepsDone[mission.id] ?? [];
          const stepsCount = mission.steps.length;
          const meta = MISSION_META[mission.id] ?? {
            icon: Flag,
            tags: 'Operação',
            spanClass: 'lg:col-span-6',
          };
          const MissionIcon = meta.icon;

          const statusLabel = completed
            ? 'Concluída'
            : unlocked
              ? active
                ? 'Em andamento'
                : 'Disponível'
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
              className={`${meta.spanClass} ${cardStyle} p-5 flex flex-col justify-between ${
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
                        <span className="text-[#8BA393] truncate">{meta.tags}</span>
                      </div>
                      <h2 className="text-base sm:text-lg font-bold text-[#E6F4EA] mt-0.5 truncate">
                        {mission.number}. {mission.title}
                      </h2>
                    </div>
                  </div>

                  <span className="text-xs sm:text-sm font-bold text-[#00FF88] tabular-nums shrink-0">
                    {mission.xpReward} XP
                  </span>
                </div>

                <p className="mt-3 text-xs sm:text-sm text-[#8BA393] leading-relaxed">
                  {mission.description}
                </p>

                <div className="mt-3 text-[11.5px] text-[#B8D4C2] leading-relaxed">
                  <span className="text-[#8BA393]">Comandos: </span>
                  {mission.steps.map((s) => s.command).join(' · ')}
                </div>
              </div>

              <div className="mt-4 pt-3 border-t border-[#00FF88]/12 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
                <span className="text-[11px] text-[#8BA393] tabular-nums">
                  Passos: {completed ? stepsCount : doneSteps.length}/{stepsCount}
                </span>

                {!unlocked ? (
                  <button
                    type="button"
                    disabled
                    className="w-full sm:w-auto min-h-[42px] px-4 py-2 rounded-lg border border-[#00FF88]/15 text-[#8BA393] text-xs font-medium flex items-center justify-center gap-2 cursor-not-allowed whitespace-nowrap"
                  >
                    <Lock className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>Conclua a anterior</span>
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={() => onStartMission(mission.id)}
                    className={`w-full sm:w-auto min-h-[44px] px-4 py-2 rounded-lg text-xs sm:text-sm font-semibold flex items-center justify-center gap-2 transition-colors whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#00FF88] ${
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
