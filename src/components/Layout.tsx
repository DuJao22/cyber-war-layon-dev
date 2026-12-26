import {useState} from 'react';
import type {ReactNode} from 'react';
import {
  BookOpen,
  Crosshair,
  Flag,
  LayoutDashboard,
  Menu,
  Shield,
  Swords,
  TerminalSquare,
  Trophy,
  User,
  Wifi,
  WifiOff,
  X,
} from 'lucide-react';
import {MISSIONS} from '../data/gameData';
import type {ViewId} from '../types/game';
import {getRankForXp} from '../lib/storage';
import {PWAInstallButton} from './PWAInstallButton';

interface NavItem {
  id: ViewId;
  label: string;
  icon: typeof LayoutDashboard;
  accent?: 'green' | 'red' | 'blue';
}

const DESKTOP_NAV_ITEMS: NavItem[] = [
  {id: 'dashboard', label: 'Dashboard', icon: LayoutDashboard},
  {id: 'terminal', label: 'Terminal', icon: TerminalSquare},
  {id: 'missions', label: 'Missões', icon: Flag},
  {id: 'battle', label: 'Batalha', icon: Swords, accent: 'red'},
  {id: 'tutorial', label: 'Tutorial', icon: BookOpen},
  {id: 'redteam', label: 'Red Team', icon: Crosshair, accent: 'red'},
  {id: 'blueteam', label: 'Blue Team', icon: Shield, accent: 'blue'},
  {id: 'ranking', label: 'Ranking', icon: Trophy},
  {id: 'profile', label: 'Perfil', icon: User},
];

const MOBILE_MORE_ITEMS: NavItem[] = [
  {id: 'battle', label: 'Batalha', icon: Swords, accent: 'red'},
  {id: 'redteam', label: 'Red Team', icon: Crosshair, accent: 'red'},
  {id: 'blueteam', label: 'Blue Team', icon: Shield, accent: 'blue'},
  {id: 'ranking', label: 'Ranking', icon: Trophy},
  {id: 'profile', label: 'Perfil', icon: User},
];

const MORE_VIEW_IDS: ViewId[] = [
  'battle',
  'redteam',
  'blueteam',
  'ranking',
  'profile',
];

interface LayoutProps {
  activeView: ViewId;
  onNavigate: (view: ViewId) => void;
  xp: number;
  completedMissionsCount: number;
  isOnline: boolean;
  children: ReactNode;
}

export function Layout({
  activeView,
  onNavigate,
  xp,
  completedMissionsCount,
  isOnline,
  children,
}: LayoutProps) {
  const [moreOpen, setMoreOpen] = useState(false);
  const rankInfo = getRankForXp(xp);
  const isTerminal = activeView === 'terminal';
  const isMoreActive = MORE_VIEW_IDS.includes(activeView);

  const navigateAndClose = (view: ViewId) => {
    setMoreOpen(false);
    onNavigate(view);
  };

  const getDesktopActiveClasses = (item: NavItem, active: boolean) => {
    if (!active) {
      return 'text-[#8BA393] hover:text-[#E6F4EA] hover:bg-[#00FF88]/5';
    }
    if (item.accent === 'red') {
      return 'text-[#FF3B5C] bg-[#FF3B5C]/10 border-[#FF3B5C]/30';
    }
    if (item.accent === 'blue') {
      return 'text-[#38BDF8] bg-[#38BDF8]/10 border-[#38BDF8]/30';
    }
    return 'text-[#00FF88] bg-[#00FF88]/10 border-[#00FF88]/30';
  };

  const getDrawerAccent = (item: NavItem, active: boolean) => {
    if (item.accent === 'red') {
      return active
        ? 'border-[#FF3B5C]/55 bg-[#FF3B5C]/15 text-[#FF3B5C]'
        : 'border-[#FF3B5C]/25 bg-[#160F11] text-[#FF3B5C]';
    }
    if (item.accent === 'blue') {
      return active
        ? 'border-[#38BDF8]/55 bg-[#38BDF8]/15 text-[#38BDF8]'
        : 'border-[#38BDF8]/25 bg-[#0C141C] text-[#38BDF8]';
    }
    return active
      ? 'border-[#00FF88]/55 bg-[#00FF88]/14 text-[#00FF88]'
      : 'border-[#00FF88]/20 bg-[#0F1611] text-[#E6F4EA]';
  };

  const ConnectivityChip = ({compact = false}: {compact?: boolean}) => (
    <span
      role="status"
      aria-live="polite"
      className={`inline-flex items-center gap-1.5 rounded-md border px-2 py-0.5 text-[10px] font-semibold whitespace-nowrap shrink-0 ${
        isOnline
          ? 'border-[#00FF88]/30 bg-[#00FF88]/10 text-[#00FF88]'
          : 'border-[#FBBF24]/40 bg-[#FBBF24]/12 text-[#FBBF24]'
      }`}
    >
      {isOnline ? (
        <Wifi className="w-3 h-3 shrink-0" aria-hidden="true" />
      ) : (
        <WifiOff className="w-3 h-3 shrink-0" aria-hidden="true" />
      )}
      <span>{isOnline ? 'Online' : compact ? 'Offline' : 'Offline · cache local'}</span>
    </span>
  );

  return (
    <div
      className={`relative w-full cyber-grid-bg text-[#E6F4EA] flex flex-col lg:flex-row ${
        isTerminal ? 'h-[100dvh] overflow-hidden' : 'min-h-[100dvh]'
      }`}
    >
      {/* Subtle scanlines overlay */}
      <div
        aria-hidden="true"
        className="pointer-events-none fixed inset-0 z-0 cyber-scanlines opacity-55"
      />

      {/* Desktop Sidebar */}
      <aside className="hidden lg:flex lg:flex-col lg:w-64 lg:shrink-0 lg:sticky lg:top-0 lg:h-[100dvh] z-20 bg-[#0B0F0B]/95 border-r border-[#00FF88]/15 px-4 py-5 justify-between">
        <div className="flex flex-col gap-5 min-h-0 overflow-y-auto">
          {/* Brand */}
          <div className="space-y-2">
            <button
              type="button"
              onClick={() => navigateAndClose('dashboard')}
              className="text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#00FF88]/60 rounded-lg p-1 transition-colors"
            >
              <div className="text-xl font-bold tracking-wider text-[#00FF88] leading-tight">
                CYBER WAR
              </div>
              <div className="text-xs text-[#8BA393] mt-1">
                Treinamento em cibersegurança
              </div>
            </button>
            <div className="px-1">
              <ConnectivityChip />
            </div>
          </div>

          {/* Compact Rank Summary — no truncation */}
          <div className="cyber-card p-3">
            <div className="flex items-start justify-between gap-2 text-xs">
              <span className="text-[#E6F4EA] font-medium leading-tight break-words">
                {rankInfo.current.name}
              </span>
              <span className="text-[#00FF88] font-semibold tabular-nums shrink-0">
                {xp} XP
              </span>
            </div>
            <div className="mt-2 h-1.5 w-full rounded-full bg-[#19231B] overflow-hidden">
              <div
                className="h-full bg-[#00FF88] transition-[width] duration-500 ease-out"
                style={{width: `${rankInfo.progressPercent}%`}}
              />
            </div>
            <div className="mt-2 text-[11px] text-[#8BA393] tabular-nums">
              Missões: {completedMissionsCount}/{MISSIONS.length}
            </div>
          </div>

          {/* Navigation */}
          <nav aria-label="Navegação principal" className="flex flex-col gap-1">
            {DESKTOP_NAV_ITEMS.map((item) => {
              const Icon = item.icon;
              const active = activeView === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => navigateAndClose(item.id)}
                  aria-current={active ? 'page' : undefined}
                  className={`flex items-center gap-3 px-3 py-2.5 min-h-[42px] rounded-lg border border-transparent text-sm font-medium transition-all duration-150 whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#00FF88]/60 ${getDesktopActiveClasses(
                    item,
                    active
                  )}`}
                >
                  <Icon className="w-4 h-4 shrink-0" aria-hidden="true" />
                  <span>{item.label}</span>
                </button>
              );
            })}
          </nav>
        </div>

        {/* Footer & Install Button */}
        <div className="pt-3 border-t border-[#00FF88]/12 space-y-3">
          <PWAInstallButton />
          <footer className="text-[11px] text-[#8BA393]">
            <p>Projeto de estudo @layon.dev</p>
          </footer>
        </div>
      </aside>

      {/* Main Column */}
      <div
        className={`relative z-10 flex-1 flex flex-col min-w-0 ${
          isTerminal ? 'min-h-0 h-full overflow-hidden' : ''
        }`}
      >
        {/* Mobile Header (compact single row with live Online/Offline status) */}
        <header className="lg:hidden sticky top-0 z-30 shrink-0 flex items-center justify-between gap-2 px-4 h-12 bg-[#0B0F0B]/95 backdrop-blur-md border-b border-[#00FF88]/15">
          <div className="flex items-center gap-2 min-w-0">
            <button
              type="button"
              onClick={() => navigateAndClose('dashboard')}
              className="text-base font-bold tracking-wider text-[#00FF88] whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#00FF88]/60 rounded"
            >
              CYBER WAR
            </button>
            <ConnectivityChip compact />
          </div>
          <div className="flex items-center gap-2 text-xs tabular-nums min-w-0">
            <span className="text-[#00FF88] font-semibold whitespace-nowrap shrink-0">
              {xp} XP
            </span>
          </div>
        </header>

        {/* Scrollable Content Area (Terminal locks cleanly above mobile bottom bar!) */}
        <main
          className={`flex-1 min-w-0 flex flex-col ${
            isTerminal
              ? 'min-h-0 overflow-hidden pb-[calc(4rem+env(safe-area-inset-bottom,0px))] lg:pb-5 lg:px-8 lg:pt-4'
              : 'px-4 pt-3 pb-24 lg:px-8 lg:py-6 max-w-6xl w-full mx-auto'
          }`}
        >
          {/* Mandatory Training Simulation Notice */}
          <div
            role="note"
            className={`text-[10.5px] sm:text-[11px] leading-snug text-[#B8D4C2] border border-[#00FF88]/20 bg-[#0D1610]/90 rounded-lg px-3 py-1.5 sm:py-2 ${
              isTerminal
                ? 'mx-3 mt-2 mb-1.5 lg:mx-0 lg:mt-0 lg:mb-2.5 shrink-0'
                : 'mb-4 lg:mb-6'
            }`}
          >
            SIMULAÇÃO DE TREINAMENTO — tudo é fictício e isolado dentro do app; nenhum
            comando executa nada fora do jogo.
          </div>

          {children}

          {/* Mobile inline footer for non-terminal views */}
          {!isTerminal && (
            <footer className="lg:hidden mt-8 pt-4 border-t border-[#00FF88]/12 text-center text-[11px] text-[#8BA393] space-y-1">
              <p className="text-[#E6F4EA]/80">
                CYBER WAR · Treinamento em cibersegurança
              </p>
              <p>Projeto de estudo @layon.dev</p>
            </footer>
          )}
        </main>
      </div>

      {/* Mobile "Mais" Drawer (Batalha, Red Team, Blue Team, Ranking, Perfil, PWA Install) */}
      {moreOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Mais seções"
          className="lg:hidden fixed inset-0 z-50 flex items-end bg-black/70 backdrop-blur-sm"
          onClick={() => setMoreOpen(false)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full rounded-t-2xl border-t border-[#00FF88]/28 bg-[#0B100C] p-4 pb-[calc(1rem+env(safe-area-inset-bottom,0px))] animate-fade-in"
          >
            <div className="flex items-center justify-between mb-3">
              <div className="text-sm font-bold text-[#E6F4EA]">Mais opções</div>
              <button
                type="button"
                onClick={() => setMoreOpen(false)}
                aria-label="Fechar menu"
                className="min-w-[38px] min-h-[38px] flex items-center justify-center rounded-lg text-[#8BA393] hover:text-[#E6F4EA] hover:bg-[#00FF88]/10"
              >
                <X className="w-4 h-4" aria-hidden="true" />
              </button>
            </div>

            <div className="grid grid-cols-2 gap-2.5">
              {MOBILE_MORE_ITEMS.map((item) => {
                const Icon = item.icon;
                const active = activeView === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => navigateAndClose(item.id)}
                    className={`min-h-[54px] px-3 py-3 rounded-xl border flex items-center gap-2.5 text-sm font-semibold transition-colors ${
                      item.id === 'battle' ? 'col-span-2' : ''
                    } ${getDrawerAccent(item, active)}`}
                  >
                    <Icon className="w-4 h-4 shrink-0" aria-hidden="true" />
                    <span>
                      {item.id === 'battle' ? 'Batalha & Amigos' : item.label}
                    </span>
                  </button>
                );
              })}
            </div>

            <div className="mt-3">
              <PWAInstallButton onInstalled={() => setMoreOpen(false)} />
            </div>
          </div>
        </div>
      )}

      {/* Mobile Fixed Bottom Navigation Bar (5 spacious items — zero clipping!) */}
      <nav
        aria-label="Navegação inferior"
        className="lg:hidden fixed bottom-0 left-0 right-0 z-40 bg-[#0B0F0B]/97 backdrop-blur-md border-t border-[#00FF88]/20 pb-safe"
      >
        <div className="grid grid-cols-5 items-center h-16">
          {[
            {id: 'dashboard' as ViewId, label: 'Início', icon: LayoutDashboard},
            {id: 'terminal' as ViewId, label: 'Terminal', icon: TerminalSquare},
            {id: 'missions' as ViewId, label: 'Missões', icon: Flag},
            {id: 'tutorial' as ViewId, label: 'Tutorial', icon: BookOpen},
          ].map((item) => {
            const Icon = item.icon;
            const active = activeView === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => navigateAndClose(item.id)}
                aria-current={active ? 'page' : undefined}
                className={`flex flex-col items-center justify-center min-h-[48px] px-1 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[#00FF88] ${
                  active ? 'text-[#00FF88]' : 'text-[#8BA393]'
                }`}
              >
                <Icon className="w-5 h-5 shrink-0" aria-hidden="true" />
                <span className="text-[11px] leading-tight mt-1 font-medium whitespace-nowrap">
                  {item.label}
                </span>
              </button>
            );
          })}

          <button
            type="button"
            onClick={() => setMoreOpen(true)}
            aria-expanded={moreOpen}
            aria-label="Abrir mais opções"
            className={`flex flex-col items-center justify-center min-h-[48px] px-1 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[#00FF88] ${
              isMoreActive || moreOpen
                ? activeView === 'redteam' || activeView === 'battle'
                  ? 'text-[#FF3B5C]'
                  : activeView === 'blueteam'
                    ? 'text-[#38BDF8]'
                    : 'text-[#00FF88]'
                : 'text-[#8BA393]'
            }`}
          >
            <Menu className="w-5 h-5 shrink-0" aria-hidden="true" />
            <span className="text-[11px] leading-tight mt-1 font-medium whitespace-nowrap">
              Mais
            </span>
          </button>
        </div>
      </nav>
    </div>
  );
}
