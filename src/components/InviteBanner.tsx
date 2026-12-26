import {Swords, X} from 'lucide-react';
import type {BattleInvite} from '../lib/battle/rtdbRoomService';

interface InviteBannerProps {
  invites: BattleInvite[];
  onAccept: (invite: BattleInvite) => void;
  onDecline: (invite: BattleInvite) => void;
}

export function InviteBanner({
  invites,
  onAccept,
  onDecline,
}: InviteBannerProps) {
  if (invites.length === 0) return null;
  const invite = invites[0];

  return (
    <div
      role="alertdialog"
      aria-label="Convite de batalha recebido"
      className="fixed top-14 lg:top-4 right-3 left-3 sm:left-auto sm:w-[360px] z-50 rounded-xl border border-[#FBBF24]/55 bg-[#12160D]/97 backdrop-blur-md p-3.5 shadow-[0_14px_34px_rgba(0,0,0,0.65)] animate-fade-in"
    >
      <div className="flex items-start justify-between gap-2">
        <div className="flex items-center gap-2 min-w-0">
          <div className="w-8 h-8 rounded-lg border border-[#FBBF24]/40 bg-[#FBBF24]/15 flex items-center justify-center shrink-0">
            <Swords className="w-4 h-4 text-[#FBBF24]" aria-hidden="true" />
          </div>
          <div className="min-w-0">
            <div className="text-[11px] font-bold text-[#FBBF24]">
              Convite de batalha online
              {invites.length > 1 ? ` (+${invites.length - 1})` : ''}
            </div>
            <div className="text-xs sm:text-sm font-bold text-[#E6F4EA] truncate">
              {invite.fromName}
            </div>
            <div className="text-[10.5px] text-[#8BA393] tabular-nums">
              {invite.fromRankName} · Sala {invite.roomCode}
            </div>
          </div>
        </div>
        <button
          type="button"
          onClick={() => onDecline(invite)}
          aria-label="Fechar convite"
          className="text-[#8BA393] hover:text-[#E6F4EA] p-1 rounded"
        >
          <X className="w-4 h-4" aria-hidden="true" />
        </button>
      </div>

      <div className="mt-3 grid grid-cols-2 gap-2">
        <button
          type="button"
          onClick={() => onAccept(invite)}
          className="min-h-[38px] px-3 rounded-lg bg-[#00FF88] text-[#061009] text-xs font-bold hover:bg-[#33FFA0] transition-colors"
        >
          Aceitar
        </button>
        <button
          type="button"
          onClick={() => onDecline(invite)}
          className="min-h-[38px] px-3 rounded-lg border border-[#FF3B5C]/40 text-[#FF3B5C] text-xs font-semibold hover:bg-[#FF3B5C]/12 transition-colors"
        >
          Recusar
        </button>
      </div>
    </div>
  );
}
