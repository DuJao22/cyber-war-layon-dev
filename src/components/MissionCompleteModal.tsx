import {ArrowRight, Award, CheckCircle2} from 'lucide-react';
import type {MissionCompletionEvent} from '../types/game';

interface MissionCompleteModalProps {
  event: MissionCompletionEvent | null;
  onClose: () => void;
  onStartNextMission: (missionId: string) => void;
  onGoToMissions: () => void;
}

export function MissionCompleteModal({
  event,
  onClose,
  onStartNextMission,
  onGoToMissions,
}: MissionCompleteModalProps) {
  if (!event) return null;

  const rankedUp = event.newRank.name !== event.previousRank.name;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="mission-complete-title"
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 backdrop-blur-sm p-4"
    >
      <div className="w-full max-w-md cyber-card cyber-glow-green border-[#00FF88]/45 p-6 animate-fade-in">
        <div className="flex items-center gap-3 text-[#00FF88]">
          <CheckCircle2 className="w-6 h-6 shrink-0" aria-hidden="true" />
          <span className="text-xs font-semibold tracking-wider">
            Missão {event.mission.number} concluída
          </span>
        </div>

        <h2
          id="mission-complete-title"
          className="mt-3 text-xl font-bold text-[#E6F4EA]"
        >
          {event.mission.title}
        </h2>

        <p className="mt-2 text-sm text-[#8BA393] leading-relaxed">
          Excelente execução no laboratório simulado. Sua recompensa foi registrada no
          progresso local.
        </p>

        <div className="mt-5 grid grid-cols-2 gap-3">
          <div className="rounded-lg bg-[#141E16] border border-[#00FF88]/20 p-3">
            <div className="text-[11px] text-[#8BA393]">XP ganho</div>
            <div className="mt-1 text-lg font-bold text-[#00FF88] tabular-nums">
              +{event.xpEarned} XP
            </div>
          </div>
          <div className="rounded-lg bg-[#141E16] border border-[#00FF88]/20 p-3">
            <div className="text-[11px] text-[#8BA393]">Patente atual</div>
            <div className="mt-1 text-xs sm:text-sm font-bold text-[#E6F4EA] leading-snug break-words">
              {event.newRank.name}
            </div>
          </div>
        </div>

        {rankedUp && (
          <div className="mt-3 rounded-lg bg-[#00FF88]/10 border border-[#00FF88]/35 p-3 flex items-center gap-2.5 text-xs text-[#00FF88]">
            <Award className="w-4 h-4 shrink-0" aria-hidden="true" />
            <span>
              Promoção de patente: {event.previousRank.name} →{' '}
              <strong>{event.newRank.name}</strong>
            </span>
          </div>
        )}

        {event.unlockedNextMission && (
          <div className="mt-3 rounded-lg bg-[#131A15] border border-[#00FF88]/15 p-3 text-xs text-[#B8D4C2]">
            Nova missão desbloqueada:{' '}
            <strong className="text-[#E6F4EA]">
              {event.unlockedNextMission.number}. {event.unlockedNextMission.title}
            </strong>{' '}
            ({event.unlockedNextMission.xpReward} XP)
          </div>
        )}

        <div className="mt-6 flex flex-col sm:flex-row gap-2.5">
          {event.unlockedNextMission ? (
            <button
              type="button"
              onClick={() => onStartNextMission(event.unlockedNextMission!.id)}
              className="flex-1 min-h-[44px] px-4 py-2.5 rounded-lg bg-[#00FF88] text-[#061009] font-semibold text-sm flex items-center justify-center gap-2 hover:bg-[#33FFA0] transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#00FF88]"
            >
              <span>Iniciar Missão {event.unlockedNextMission.number}</span>
              <ArrowRight className="w-4 h-4" aria-hidden="true" />
            </button>
          ) : (
            <button
              type="button"
              onClick={onGoToMissions}
              className="flex-1 min-h-[44px] px-4 py-2.5 rounded-lg bg-[#00FF88] text-[#061009] font-semibold text-sm flex items-center justify-center gap-2 hover:bg-[#33FFA0] transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#00FF88]"
            >
              <span>Ver todas as missões</span>
            </button>
          )}
          <button
            type="button"
            onClick={onClose}
            className="min-h-[44px] px-4 py-2.5 rounded-lg border border-[#00FF88]/25 text-[#E6F4EA] text-sm font-medium hover:bg-[#00FF88]/10 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#00FF88]/60"
          >
            Continuar
          </button>
        </div>
      </div>
    </div>
  );
}
