import {Award, Shield, TerminalSquare, X, Crosshair} from 'lucide-react';
import type {ToastMessage} from '../types/game';

interface ToastStackProps {
  toasts: ToastMessage[];
  onDismiss: (id: string) => void;
}

export function ToastStack({toasts, onDismiss}: ToastStackProps) {
  if (toasts.length === 0) return null;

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
      className="fixed top-14 lg:top-5 right-3 lg:right-5 z-50 flex flex-col gap-2 w-[calc(100vw-1.5rem)] max-w-sm pointer-events-none"
    >
      {toasts.map((toast) => {
        const style = getStyle(toast.variant);
        const Icon = style.icon;
        return (
          <div
            key={toast.id}
            className={`pointer-events-auto animate-fade-in bg-[#0D130E]/96 backdrop-blur-md border ${style.border} rounded-xl p-3.5 shadow-2xl flex items-start gap-3`}
          >
            <Icon className={`w-4 h-4 shrink-0 mt-0.5 ${style.title}`} aria-hidden="true" />
            <div className="min-w-0 flex-1">
              <div className={`text-xs font-semibold ${style.title}`}>{toast.title}</div>
              <div className="text-xs text-[#E6F4EA]/90 mt-0.5 leading-relaxed">
                {toast.description}
              </div>
            </div>
            <button
              type="button"
              onClick={() => onDismiss(toast.id)}
              aria-label="Fechar aviso"
              className="text-[#8BA393] hover:text-[#E6F4EA] p-1 min-w-[28px] min-h-[28px] flex items-center justify-center rounded focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#00FF88]/60"
            >
              <X className="w-3.5 h-3.5" aria-hidden="true" />
            </button>
          </div>
        );
      })}
    </div>
  );
}
