import {ArrowRight, BookOpen} from 'lucide-react';

interface TutorialInviteModalProps {
  open: boolean;
  onOpenTutorial: () => void;
  onSkip: () => void;
}

export function TutorialInviteModal({
  open,
  onOpenTutorial,
  onSkip,
}: TutorialInviteModalProps) {
  if (!open) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="tutorial-invite-title"
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 backdrop-blur-sm p-4"
    >
      <div className="w-full max-w-md cyber-card cyber-glow-green border-[#00FF88]/45 p-5 sm:p-6 animate-fade-in">
        <div className="flex items-center gap-2 text-xs font-semibold text-[#00FF88]">
          <BookOpen className="w-4 h-4 shrink-0" aria-hidden="true" />
          <span>Primeira visita</span>
        </div>

        <h2
          id="tutorial-invite-title"
          className="mt-2.5 text-lg sm:text-xl font-bold text-[#E6F4EA]"
        >
          Quer fazer um tour rápido?
        </h2>

        <p className="mt-2 text-xs sm:text-sm text-[#B8D4C2] leading-relaxed">
          O <strong>Tutorial completo</strong> explica Terminal, rede, logs, firewall,
          Red Team e Blue Team em linguagem simples para iniciantes — tudo dentro desta
          simulação fictícia. Você também pode acessar quando quiser pelo menu.
        </p>

        <div className="mt-5 flex flex-col sm:flex-row gap-2.5">
          <button
            type="button"
            onClick={onOpenTutorial}
            className="flex-1 min-h-[44px] px-4 py-2.5 rounded-lg bg-[#00FF88] text-[#061009] text-sm font-semibold flex items-center justify-center gap-2 hover:bg-[#33FFA0] transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#00FF88]"
          >
            <span>Abrir tutorial</span>
            <ArrowRight className="w-4 h-4" aria-hidden="true" />
          </button>
          <button
            type="button"
            onClick={onSkip}
            className="min-h-[44px] px-4 py-2.5 rounded-lg border border-[#00FF88]/25 text-[#E6F4EA] text-sm font-medium hover:bg-[#00FF88]/10 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#00FF88]"
          >
            Pular por enquanto
          </button>
        </div>
      </div>
    </div>
  );
}
