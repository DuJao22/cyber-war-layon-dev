import {useState} from 'react';
import {Download, X} from 'lucide-react';
import {usePWAInstall} from '../hooks/usePWAInstall';

interface PWAInstallButtonProps {
  compact?: boolean;
  onInstalled?: () => void;
}

export function PWAInstallButton({compact, onInstalled}: PWAInstallButtonProps) {
  const {isInstallable, isInstalled, isIOS, install} = usePWAInstall();
  const [showIOSGuide, setShowIOSGuide] = useState(false);

  if (isInstalled) return null;

  const handleInstallClick = async () => {
    const ok = await install();
    if (ok && onInstalled) onInstalled();
  };

  if (isInstallable) {
    return (
      <button
        type="button"
        onClick={handleInstallClick}
        className={`flex items-center justify-center gap-2 rounded-lg border border-[#00FF88]/40 bg-[#00FF88]/10 text-[#00FF88] font-semibold transition-colors hover:bg-[#00FF88]/20 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#00FF88] ${
          compact
            ? 'min-h-[38px] px-2.5 py-1.5 text-[11px] whitespace-nowrap'
            : 'w-full min-h-[42px] px-3 py-2 text-xs'
        }`}
      >
        <Download className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
        <span>Instalar app</span>
      </button>
    );
  }

  if (isIOS) {
    return (
      <>
        <button
          type="button"
          onClick={() => setShowIOSGuide(true)}
          className={`flex items-center justify-center gap-2 rounded-lg border border-[#00FF88]/35 bg-[#00FF88]/10 text-[#00FF88] font-semibold transition-colors hover:bg-[#00FF88]/20 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#00FF88] ${
            compact
              ? 'min-h-[38px] px-2.5 py-1.5 text-[11px] whitespace-nowrap'
              : 'w-full min-h-[42px] px-3 py-2 text-xs'
          }`}
        >
          <Download className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
          <span>Instalar no iOS</span>
        </button>

        {showIOSGuide && (
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="ios-install-title"
            className="fixed inset-0 z-[70] flex items-center justify-center bg-black/75 backdrop-blur-sm p-4"
          >
            <div className="w-full max-w-sm cyber-card border-[#00FF88]/40 p-5 animate-fade-in">
              <div className="flex items-start justify-between gap-2">
                <h3
                  id="ios-install-title"
                  className="text-base font-bold text-[#E6F4EA]"
                >
                  Instalar no iPhone / iPad
                </h3>
                <button
                  type="button"
                  onClick={() => setShowIOSGuide(false)}
                  aria-label="Fechar"
                  className="text-[#8BA393] hover:text-[#E6F4EA] p-1 rounded focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#00FF88]"
                >
                  <X className="w-4 h-4" aria-hidden="true" />
                </button>
              </div>
              <ol className="mt-3 space-y-2 text-xs text-[#B8D4C2] leading-relaxed list-decimal list-inside">
                <li>
                  Toque no botão <strong className="text-[#E6F4EA]">Compartilhar</strong>{' '}
                  na barra do Safari.
                </li>
                <li>
                  Role a lista e toque em{' '}
                  <strong className="text-[#E6F4EA]">Adicionar à Tela de Início</strong>.
                </li>
                <li>
                  Confirme tocando em <strong className="text-[#00FF88]">Adicionar</strong>.
                </li>
              </ol>
              <button
                type="button"
                onClick={() => setShowIOSGuide(false)}
                className="mt-4 w-full min-h-[42px] rounded-lg bg-[#00FF88] text-[#061009] text-xs font-semibold hover:bg-[#33FFA0] transition-colors"
              >
                Entendi
              </button>
            </div>
          </div>
        )}
      </>
    );
  }

  return null;
}
