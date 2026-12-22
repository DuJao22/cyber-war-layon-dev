import type {ReactNode} from 'react';
import {
  Crosshair,
  Flag,
  LayoutDashboard,
  Shield,
  TerminalSquare,
  Trophy,
  User,
} from 'lucide-react';
import type {ViewId} from '../types/game';
import {getRankForXp} from '../lib/storage';

interface NavItem {
  id: ViewId;
  label: string;
  mobileLabel: string;
  icon: typeof LayoutDashboard;
  accent?: 'green' | 'red' | 'blue';
}

const NAV_ITEMS: NavItem[] = [
  {id: 'dashboard', label: 'Dashboard', mobileLabel: 'Início', icon: LayoutDashboard},
  {id: 'terminal', label: 'Terminal', mobileLabel: 'Terminal', icon: TerminalSquare},
  {id: 'missions', label: 'Missões', mobileLabel: 'Missões', icon: Flag},
  {id: 'redteam', label: 'Red Team', mobileLabel: 'Red', icon: Crosshair, accent: 'red'},
  {id: 'blueteam', label: 'Blue Team', mobileLabel: 'Blue', icon: Shield, accent: 'blue'},
  {id: 'ranking', label: 'Ranking', mobileLabel: 'Rank', icon: Trophy},
  {id: 'profile', label: 'Perfil', mobileLabel: 'Perfil', icon: User},
];

interface LayoutProps {
  activeView: ViewId;
  onNavigate: (view: ViewId) => void;
  xp: number;
  completedMissionsCount: number;
  children: ReactNode;
}

export function Layout({
  activeView,
  onNavigate,
  xp,
  completedMissionsCount,
  children,
}: LayoutProps) {
  const rankInfo = getRankForXp(xp);
  const isTerminal = activeView === 'terminal';

  const getActiveClasses = (item: NavItem, active: boolean) => {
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

  const getMobileActiveColor = (item: NavItem, active: boolean) => {
    if (!active) return 'text-[#8BA393]';
    if (item.accent === 'red') return 'text-[#FF3B5C]';
    if (item.accent === 'blue') return 'text-[#38BDF8]';
    return 'text-[#00FF88]';
  };

  return (
    <div className="relative min-h-[100dvh] w-full cyber-grid-bg text-[#E6F4EA] flex flex-col lg:flex-row">
      {/* Subtle scanlines overlay */}
      <div
        aria-hidden="true"
        className="pointer-events-none fixed inset-0 z-0 cyber-scanlines opacity-55"
      />

      {/* Desktop Sidebar */}
      <aside className="hidden lg:flex lg:flex-col lg:w-64 lg:shrink-0 lg:sticky lg:top-0 lg:h-[100dvh] z-20 bg-[#0B0F0B]/95 border-r border-[#00FF88]/15 px-4 py-5 justify-between">
        <div className="flex flex-col gap-6 min-h-0 overflow-y-auto">
          {/* Brand */}
          <button
            type="button"
            onClick={() => onNavigate('dashboard')}
            className="text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#00FF88]/60 rounded-lg p-1 transition-colors"
          >
            <div className="text-xl font-bold tracking-wider text-[#00FF88] leading-tight">
              CYBER WAR
            </div>
            <div className="text-xs text-[#8BA393] mt-1">
              Treinamento em cibersegurança
            </div>
          </button>

          {/* Compact Rank Summary */}
          <div className="cyber-card p-3">
            <div className="flex items-center justify-between text-xs text-[#8BA393]">
              <span className="truncate">{rankInfo.current.name}</span>
              <span className="text-[#00FF88] font-semibold tabular-nums shrink-0 ml-2">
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
              Missões: {completedMissionsCount}/5
            </div>
          </div>

          {/* Navigation */}
          <nav aria-label="Navegação principal" className="flex flex-col gap-1">
            {NAV_ITEMS.map((item) => {
              const Icon = item.icon;
              const active = activeView === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => onNavigate(item.id)}
                  aria-current={active ? 'page' : undefined}
                  className={`flex items-center gap-3 px-3 py-2.5 min-h-[44px] rounded-lg border border-transparent text-sm font-medium transition-all duration-150 whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#00FF88]/60 ${getActiveClasses(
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

        {/* Footer */}
        <footer className="pt-4 border-t border-[#00FF88]/12 text-[11px] text-[#8BA393]">
          <p>Projeto de estudo @layon.dev</p>
        </footer>
      </aside>

      {/* Main Column */}
      <div className="relative z-10 flex-1 flex flex-col min-w-0">
        {/* Mobile Header (compact single row) */}
        <header className="lg:hidden sticky top-0 z-30 flex items-center justify-between px-4 h-12 bg-[#0B0F0B]/95 backdrop-blur-md border-b border-[#00FF88]/15">
          <button
            type="button"
            onClick={() => onNavigate('dashboard')}
            className="text-base font-bold tracking-wider text-[#00FF88] whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#00FF88]/60 rounded"
          >
            CYBER WAR
          </button>
          <div className="flex items-center gap-2 text-xs tabular-nums min-w-0">
            <span className="text-[#8BA393] truncate hidden sm:inline">
              {rankInfo.current.name}
            </span>
            <span className="text-[#00FF88] font-semibold whitespace-nowrap shrink-0">
              {xp} XP
            </span>
          </div>
        </header>

        {/* Scrollable Content Area */}
        <main
          className={`flex-1 min-w-0 flex flex-col ${
            isTerminal
              ? 'h-[calc(100dvh-3rem-4rem-env(safe-area-inset-bottom,0px))] lg:h-[100dvh] pb-0 lg:pb-6 lg:px-8 lg:pt-5'
              : 'px-4 pt-3 pb-24 lg:px-8 lg:py-6 max-w-6xl w-full mx-auto'
          }`}
        >
          {/* Mandatory Training Simulation Notice */}
          <div
            role="note"
            className={`text-[11px] leading-snug text-[#B8D4C2] border border-[#00FF88]/20 bg-[#0D1610]/90 rounded-lg px-3 py-2 ${
              isTerminal ? 'mx-3 mt-2 mb-2 lg:mx-0 lg:mt-0 lg:mb-3 shrink-0' : 'mb-4 lg:mb-6'
            }`}
          >
            SIMULAÇÃO DE TREINAMENTO — tudo é fictício e isolado dentro do app; nenhum
            comando executa nada fora do jogo.
          </div>

          {children}

          {/* Mobile inline footer for non-terminal views */}
          {!isTerminal && (
            <footer className="lg:hidden mt-8 pt-4 border-t border-[#00FF88]/12 text-center text-[11px] text-[#8BA393]">
              <p className="text-[#E6F4EA]/80">CYBER WAR · Treinamento em cibersegurança</p>
              <p className="mt-1">Projeto de estudo @layon.dev</p>
            </footer>
          )}
        </main>
      </div>

      {/* Mobile Fixed Bottom Navigation Bar (7 items, >=44px touch targets) */}
      <nav
        aria-label="Navegação inferior"
        className="lg:hidden fixed bottom-0 left-0 right-0 z-40 bg-[#0B0F0B]/96 backdrop-blur-md border-t border-[#00FF88]/18 pb-safe"
      >
        <div className="grid grid-cols-7 items-center h-16">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const active = activeView === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => onNavigate(item.id)}
                aria-label={item.label}
                aria-current={active ? 'page' : undefined}
                className={`flex flex-col items-center justify-center min-h-[48px] px-0.5 transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[#00FF88]/60 ${getMobileActiveColor(
                  item,
                  active
                )}`}
              >
                <Icon className="w-[18px] h-[18px] shrink-0" aria-hidden="true" />
                <span className="text-[9.5px] leading-tight mt-1 font-medium tracking-tight whitespace-nowrap truncate max-w-full">
                  {item.mobileLabel}
                </span>
              </button>
            );
          })}
        </div>
      </nav>
    </div>
  );
}
