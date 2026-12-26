import {useState} from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Cloud,
  Loader2,
  LogOut,
  UserCheck,
  X,
} from 'lucide-react';
import type {AuthAccountController} from '../hooks/useAuthAccount';

interface GoogleAccountCardProps {
  account: AuthAccountController;
  variant?: 'compact' | 'full';
  showGuestButton?: boolean;
  operatorCode?: string;
}

function GoogleIcon() {
  return (
    <svg
      viewBox="0 0 24 24"
      className="w-4 h-4 shrink-0"
      aria-hidden="true"
    >
      <path
        fill="#EA4335"
        d="M12 10.2v3.9h5.5c-.2 1.3-1.5 3.9-5.5 3.9-3.3 0-6-2.7-6-6s2.7-6 6-6c1.9 0 3.1.8 3.9 1.5l2.6-2.5C16.8 3.4 14.6 2.5 12 2.5 6.8 2.5 2.5 6.8 2.5 12s4.3 9.5 9.5 9.5c5.5 0 9.1-3.9 9.1-9.3 0-.6-.1-1.1-.2-1.6H12z"
      />
    </svg>
  );
}

function getInitials(name: string | null | undefined): string {
  const clean = (name ?? 'OP').trim();
  if (!clean) return 'OP';
  const parts = clean.split(/\s+/);
  if (parts.length >= 2) {
    return `${parts[0][0]}${parts[1][0]}`.toUpperCase();
  }
  return clean.slice(0, 2).toUpperCase();
}

export function GoogleAccountCard({
  account,
  variant = 'compact',
  showGuestButton = true,
  operatorCode,
}: GoogleAccountCardProps) {
  const [imgFailed, setImgFailed] = useState(false);

  const {
    user,
    authLoading,
    authBusy,
    authError,
    syncStatus,
    signInWithGoogle,
    signOutAccount,
    continueAsGuest,
    clearAuthError,
  } = account;

  if (authLoading) {
    return (
      <div className="cyber-card px-4 py-3 flex items-center gap-2 text-xs text-[#8BA393]">
        <Loader2 className="w-4 h-4 animate-spin text-[#00FF88]" aria-hidden="true" />
        <span>Verificando conta local...</span>
      </div>
    );
  }

  // ================= LOGGED IN =================
  if (user) {
    const syncLabel =
      syncStatus === 'syncing'
        ? 'Sincronizando...'
        : syncStatus === 'error'
          ? 'Salvo localmente'
          : 'Sincronizado';

    return (
      <section
        aria-label="Conta conectada"
        className={`cyber-card border-[#00FF88]/35 bg-[#0D1610]/95 ${
          variant === 'full' ? 'p-5' : 'p-3.5 sm:p-4'
        }`}
      >
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <div className="relative shrink-0">
              {user.photoURL && !imgFailed ? (
                <img
                  src={user.photoURL}
                  alt={user.displayName ?? 'Foto do operador'}
                  referrerPolicy="no-referrer"
                  onError={() => setImgFailed(true)}
                  className={`${
                    variant === 'full' ? 'w-12 h-12' : 'w-10 h-10'
                  } rounded-full border border-[#00FF88]/45 object-cover`}
                />
              ) : (
                <div
                  aria-hidden="true"
                  className={`${
                    variant === 'full' ? 'w-12 h-12 text-sm' : 'w-10 h-10 text-xs'
                  } rounded-full border border-[#00FF88]/45 bg-[#0A140D] text-[#00FF88] font-bold flex items-center justify-center`}
                >
                  {getInitials(user.displayName)}
                </div>
              )}
              <span
                title="Online"
                aria-label="Online"
                className="absolute bottom-0 right-0 w-3 h-3 rounded-full bg-[#00FF88] border-2 border-[#0D1610]"
              />
            </div>

            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5">
                <span className="text-sm font-bold text-[#E6F4EA] truncate">
                  {user.displayName || 'Operador'}
                </span>
                <span className="inline-flex items-center gap-1 text-[10.5px] font-semibold text-[#00FF88]">
                  {syncStatus === 'syncing' ? (
                    <Loader2 className="w-3 h-3 animate-spin" aria-hidden="true" />
                  ) : syncStatus === 'error' ? (
                    <Cloud className="w-3 h-3 text-[#FBBF24]" aria-hidden="true" />
                  ) : (
                    <CheckCircle2 className="w-3 h-3" aria-hidden="true" />
                  )}
                  <span
                    className={
                      syncStatus === 'error' ? 'text-[#FBBF24]' : 'text-[#00FF88]'
                    }
                  >
                    {syncLabel}
                  </span>
                </span>
              </div>
              <div className="text-[11px] text-[#8BA393] truncate mt-0.5">
                {operatorCode ? `Código: ${operatorCode} · ` : ''}
                {user.email || 'Conta Google conectada'}
              </div>
            </div>
          </div>

          <button
            type="button"
            disabled={authBusy}
            onClick={signOutAccount}
            className="w-full sm:w-auto shrink-0 min-h-[40px] px-3.5 py-2 rounded-lg border border-[#8BA393]/30 text-[#E6F4EA] text-xs font-semibold inline-flex items-center justify-center gap-1.5 hover:border-[#FF3B5C]/45 hover:text-[#FF3B5C] hover:bg-[#FF3B5C]/10 disabled:opacity-50 transition-colors whitespace-nowrap"
          >
            <LogOut className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Sair</span>
          </button>
        </div>

        {authError && (
          <div className="mt-3 rounded-lg border border-[#FF3B5C]/35 bg-[#FF3B5C]/10 px-3 py-2 text-[11px] text-[#E6F4EA] flex items-start justify-between gap-2">
            <span>{authError}</span>
            <button
              type="button"
              onClick={clearAuthError}
              aria-label="Fechar aviso"
              className="text-[#8BA393] hover:text-[#E6F4EA]"
            >
              <X className="w-3.5 h-3.5" aria-hidden="true" />
            </button>
          </div>
        )}
      </section>
    );
  }

  // ================= LOGGED OUT (GUEST MODE) =================
  return (
    <section
      aria-label="Conta Google opcional"
      className={`cyber-card border-[#00FF88]/28 bg-[#0C140E]/95 ${
        variant === 'full' ? 'p-5' : 'p-3.5 sm:p-4'
      }`}
    >
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div className="min-w-0">
          <div className="flex items-center gap-2 text-xs font-semibold text-[#00FF88]">
            <UserCheck className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
            <span>Modo convidado (offline)</span>
          </div>
          <p className="text-[11.5px] sm:text-xs text-[#B8D4C2] mt-1 leading-snug">
            Conecte sua conta Google para salvar seu progresso na nuvem e ver amigos
            online em tempo real. Totalmente opcional.
          </p>
        </div>

        <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2 shrink-0">
          <button
            type="button"
            disabled={authBusy}
            onClick={signInWithGoogle}
            className="min-h-[42px] px-4 py-2 rounded-lg bg-[#E6F4EA] text-[#0A0D0A] text-xs font-bold inline-flex items-center justify-center gap-2 hover:bg-white disabled:opacity-60 transition-colors whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#00FF88]"
          >
            {authBusy ? (
              <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
            ) : (
              <GoogleIcon />
            )}
            <span>Entrar com Google</span>
          </button>

          {showGuestButton && (
            <button
              type="button"
              onClick={continueAsGuest}
              className="min-h-[42px] px-3.5 py-2 rounded-lg border border-[#00FF88]/25 text-[#B8D4C2] text-xs font-medium inline-flex items-center justify-center hover:bg-[#00FF88]/10 hover:text-[#E6F4EA] transition-colors whitespace-nowrap"
            >
              Continuar como convidado
            </button>
          )}
        </div>
      </div>

      {authError && (
        <div className="mt-3 rounded-lg border border-[#FBBF24]/35 bg-[#FBBF24]/10 px-3 py-2 text-[11px] text-[#E6F4EA] flex items-start justify-between gap-2">
          <div className="flex items-start gap-2">
            <AlertTriangle
              className="w-3.5 h-3.5 text-[#FBBF24] shrink-0 mt-0.5"
              aria-hidden="true"
            />
            <span>{authError}</span>
          </div>
          <button
            type="button"
            onClick={clearAuthError}
            aria-label="Fechar aviso"
            className="text-[#8BA393] hover:text-[#E6F4EA] shrink-0"
          >
            <X className="w-3.5 h-3.5" aria-hidden="true" />
          </button>
        </div>
      )}
    </section>
  );
}
