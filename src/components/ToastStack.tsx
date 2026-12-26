import {Award, Crosshair, Shield, TerminalSquare, X} from 'lucide-react';
import type {ToastMessage} from '../types/game';

interface ToastStackProps {
  toasts: ToastMessage[];
  onDismiss: (id: string) => void;
}

export function ToastStack({toasts, onDismiss}: ToastStackProps) {
  const visible = toasts.slice(-2);
  if (visible.length === 0) return null;

  const getStyle = (variant: ToastMessage['variant']) => {
    switch (variant) {
      case 'red':
        return {
          border: 'border-[#FF3B5C]/45',
          title: 'text-[#FF3B5C]',
          icon: Crosshair,
        };
      case 'blue':
        return {
          border: 'border-[#38BDF8]/45',
          title: 'text-[#38BDF8]',
          icon: Shield,
        };
      case 'amber':
        return {
          border: 'border-[#FBBF24]/45',
          title: 'text-[#FBBF24]',
          icon: Award,
        };
      default:
        return {
          border: 'border-[#00FF88]/45',
          title: 'text-[#00FF88]',
          icon: TerminalSquare,
        };
    }
  };

  return (
    <div
      aria-live="polite"
      className="fixed top-14 lg:top-4 right-3 lg:right-4 z-[60] flex flex-col gap-1.5 w-[calc(100vw-1.5rem)] max-w-[300px] pointer-events-none"
    >
      {visible.map((toast) => {
        const style = getStyle(toast.variant);
        const Icon = style.icon;
        return (
          <div
            key={toast.id}
            className={`pointer-events-auto animate-fade-in bg-[#0D130E]/96 backdrop-blur-md border ${style.border} rounded-lg px-2.5 py-2 shadow-xl flex items-start gap-2`}
          >
            <Icon className={`w-3.5 h-3.5 shrink-0 mt-0.5 ${style.title}`} aria-hidden="true" />
            <div className="min-w-0 flex-1">
              <div className={`text-[11px] font-semibold leading-tight ${style.title}`}>
                {toast.title}
              </div>
              <div className="text-[10.5px] text-[#E6F4EA]/90 mt-0.5 leading-snug">
                {toast.description}
              </div>
            </div>
            <button
              type="button"
              onClick={() => onDismiss(toast.id)}
              aria-label="Fechar aviso"
              className="text-[#8BA393] hover:text-[#E6F4EA] p-0.5 min-w-[24px] min-h-[24px] flex items-center justify-center rounded focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#00FF88]/60"
            >
              <X className="w-3 h-3" aria-hidden="true" />
            </button>
          </div>
        );
      })}
    </div>
  );
}
