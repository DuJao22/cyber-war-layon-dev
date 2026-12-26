import {useCallback, useEffect, useRef, useState} from 'react';
import type {PointerEvent as ReactPointerEvent} from 'react';
import {
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  Award,
  BookOpen,
  CheckCircle2,
  ChevronDown,
  Circle,
  Crosshair,
  Flag,
  Lock,
  Medal,
  Pause,
  Play,
  Shield,
  ShieldCheck,
  TerminalSquare,
  Unlock,
} from 'lucide-react';

export const ONBOARDING_STORAGE_KEY = 'cyberwar_onboarding_seen';
const TOTAL_SCENES = 7;
const AUTO_ADVANCE_MS = 6500;

interface OnboardingPresentationProps {
  open: boolean;
  hasExistingProgress: boolean;
  onSkip: () => void;
  onStartPlaying: () => void;
  onOpenTutorial: () => void;
}

function usePrefersReducedMotion(): boolean {
  const [reduced, setReduced] = useState(() =>
    typeof window !== 'undefined' &&
    window.matchMedia('(prefers-reduced-motion: reduce)').matches
  );

  useEffect(() => {
    const mq = window.matchMedia('(prefers-reduced-motion: reduce)');
    const onChange = () => setReduced(mq.matches);
    mq.addEventListener('change', onChange);
    return () => mq.removeEventListener('change', onChange);
  }, []);

  return reduced;
}

/* --------------------------------------------------------------------------
 * Minimalist Kinetic Typography (word-by-word blur -> sharp reveal)
 * -------------------------------------------------------------------------- */
interface KineticHeadlineProps {
  text: string;
  as?: 'h1' | 'h2';
  className?: string;
  staggerMs?: number;
  baseDelayMs?: number;
  reducedMotion: boolean;
}

function KineticHeadline({
  text,
  as = 'h2',
  className = '',
  staggerMs = 65,
  baseDelayMs = 40,
  reducedMotion,
}: KineticHeadlineProps) {
  const words = text.split(' ');
  const Tag = as;

  return (
    <Tag className={className} style={{textWrap: 'balance'}}>
      {words.map((word, idx) => (
        <span key={`${word}-${idx}`} className="inline-block mr-[0.28em] last:mr-0">
          <span
            className={reducedMotion ? 'inline-block' : 'ob-kinetic-word'}
            style={
              reducedMotion
                ? undefined
                : {animationDelay: `${baseDelayMs + idx * staggerMs}ms`}
            }
          >
            {word}
          </span>
        </span>
      ))}
    </Tag>
  );
}

/* --------------------------------------------------------------------------
 * Terminal Typewriter (prompt -> comando -> saída -> pausa -> próximo comando)
 * -------------------------------------------------------------------------- */
interface TypewriterCommandItem {
  command: string;
  output: string;
}

const TERMINAL_DEMO_SEQUENCE: TypewriterCommandItem[] = [
  {
    command: 'help',
    output: `help      lista comandos seguros
whoami    patente e XP atual
scan lab  varre portas fictícias`,
  },
  {
    command: 'scan lab',
    output: `+--------+---------+---------+
| PORTA  | STATUS  | SERVIÇO |
+--------+---------+---------+
| 21/tcp | ABERTA  | ftp-sim |
| 80/tcp | ABERTA  | http    |
+--------+---------+---------+`,
  },
];

interface TerminalTypewriterProps {
  sequence: TypewriterCommandItem[];
  prompt?: string;
  typingSpeedMs?: number;
  outputCharSpeedMs?: number;
  pauseBetweenCommandsMs?: number;
  reducedMotion: boolean;
}

interface CompletedEntry {
  command: string;
  output: string;
}

function TerminalTypewriter({
  sequence,
  prompt = 'operator@cyberwar:~$',
  typingSpeedMs = 62,
  outputCharSpeedMs = 10,
  pauseBetweenCommandsMs = 520,
  reducedMotion,
}: TerminalTypewriterProps) {
  const [completed, setCompleted] = useState<CompletedEntry[]>(() =>
    reducedMotion ? sequence : []
  );
  const [cmdIdx, setCmdIdx] = useState<number>(reducedMotion ? sequence.length : 0);
  const [phase, setPhase] = useState<'prompt' | 'typing' | 'output' | 'pause' | 'done'>(
    reducedMotion ? 'done' : 'prompt'
  );
  const [typedCommand, setTypedCommand] = useState<string>('');
  const [typedOutput, setTypedOutput] = useState<string>('');
  const bodyRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (reducedMotion) {
      setCompleted(sequence);
      setCmdIdx(sequence.length);
      setTypedCommand('');
      setTypedOutput('');
      setPhase('done');
      return;
    }

    if (cmdIdx >= sequence.length) {
      setPhase('done');
      return;
    }

    const current = sequence[cmdIdx];
    let timer: number;

    if (phase === 'prompt') {
      timer = window.setTimeout(() => {
        setTypedCommand('');
        setTypedOutput('');
        setPhase('typing');
      }, 240);
    } else if (phase === 'typing') {
      if (typedCommand.length < current.command.length) {
        timer = window.setTimeout(() => {
          setTypedCommand(current.command.slice(0, typedCommand.length + 1));
        }, typingSpeedMs);
      } else {
        timer = window.setTimeout(() => {
          setPhase('output');
        }, 160);
      }
    } else if (phase === 'output') {
      if (typedOutput.length < current.output.length) {
        // Step 2 chars at a time on long ASCII tables to stay crisp & brisk on mobile
        const chunk = current.output.length > 90 ? 2 : 1;
        timer = window.setTimeout(() => {
          setTypedOutput(current.output.slice(0, typedOutput.length + chunk));
        }, outputCharSpeedMs);
      } else {
        timer = window.setTimeout(() => {
          setPhase('pause');
        }, pauseBetweenCommandsMs);
      }
    } else if (phase === 'pause') {
      setCompleted((prev) => [...prev, current]);
      setTypedCommand('');
      setTypedOutput('');
      setCmdIdx((prev) => prev + 1);
      setPhase('prompt');
      return;
    } else {
      return;
    }

    return () => window.clearTimeout(timer);
  }, [
    reducedMotion,
    sequence,
    cmdIdx,
    phase,
    typedCommand,
    typedOutput,
    typingSpeedMs,
    outputCharSpeedMs,
    pauseBetweenCommandsMs,
  ]);

  useEffect(() => {
    if (bodyRef.current) {
      bodyRef.current.scrollTop = bodyRef.current.scrollHeight;
    }
  }, [completed.length, typedCommand, typedOutput]);

  const badgeLabel =
    phase === 'typing'
      ? 'Digitando'
      : phase === 'output'
        ? 'Respondendo'
        : phase === 'done'
          ? 'Pronto'
          : 'Ativo';

  const highlightedChip =
    phase === 'done'
      ? 'Próximo: whoami'
      : cmdIdx === 0
        ? 'Próximo: help'
        : 'Próximo: scan lab';

  return (
    <div className="w-full rounded-xl overflow-hidden border border-[#00FF88]/35 bg-[#060906]/96 text-left shadow-[0_18px_42px_-20px_rgba(0,0,0,0.92),0_0_32px_-12px_rgba(0,255,136,0.28)]">
      {/* Top Window Chrome with macOS dots + badge */}
      <div className="flex items-center justify-between gap-2 px-3 py-2 border-b border-[#00FF88]/18 bg-[#0C120D]">
        <div className="flex items-center gap-2 min-w-0">
          <div className="flex items-center gap-1.5 shrink-0" aria-hidden="true">
            <span className="w-2.5 h-2.5 rounded-full bg-[#FF5F56]" />
            <span className="w-2.5 h-2.5 rounded-full bg-[#FFBD2E]" />
            <span className="w-2.5 h-2.5 rounded-full bg-[#27C93F]" />
          </div>
          <span className="text-[10.5px] sm:text-xs text-[#E6F4EA]/90 font-medium truncate">
            operator@cyberwar — terminal seguro
          </span>
        </div>

        <span className="shrink-0 inline-flex items-center gap-1.5 px-2 py-0.5 rounded-md border border-[#00FF88]/30 bg-[#00FF88]/10 text-[10px] font-semibold text-[#00FF88] whitespace-nowrap">
          <TerminalSquare className="w-3 h-3 shrink-0" aria-hidden="true" />
          <span>{badgeLabel}</span>
        </span>
      </div>

      {/* Typewriter Console Body */}
      <div
        ref={bodyRef}
        className="p-3 space-y-2.5 font-mono text-[10px] leading-[1.45] sm:text-[11.5px] sm:leading-relaxed h-[200px] sm:h-[218px] overflow-y-auto overflow-x-hidden"
      >
        {completed.map((entry, idx) => (
          <div key={idx} className="space-y-1">
            <div className="text-[#00FF88] break-words">
              <span className="text-[#8BA393] mr-1.5 select-none">{prompt}</span>
              <span>{entry.command}</span>
            </div>
            <pre className="text-[#D6E8DC] whitespace-pre overflow-x-auto max-w-full">
              {entry.output}
            </pre>
          </div>
        ))}

        {phase !== 'done' && cmdIdx < sequence.length && (
          <div className="space-y-1">
            <div className="text-[#00FF88] break-words">
              <span className="text-[#8BA393] mr-1.5 select-none">{prompt}</span>
              <span>{typedCommand}</span>
              {(phase === 'prompt' || phase === 'typing') && (
                <span
                  aria-hidden="true"
                  className="inline-block w-1.5 h-3.5 bg-[#00FF88] ml-0.5 align-middle animate-cursor"
                />
              )}
            </div>
            {(phase === 'output' || phase === 'pause') && (
              <pre className="text-[#D6E8DC] whitespace-pre overflow-x-auto max-w-full">
                {typedOutput}
                {phase === 'output' && (
                  <span
                    aria-hidden="true"
                    className="inline-block w-1.5 h-3 bg-[#00FF88] ml-0.5 align-middle animate-cursor"
                  />
                )}
              </pre>
            )}
          </div>
        )}
      </div>

      {/* Bottom Chips Strip highlighting Next Step */}
      <div className="border-t border-[#00FF88]/15 bg-[#090E0A] px-2.5 py-2 flex items-center gap-1.5 overflow-x-auto">
        <span
          className={`shrink-0 px-2.5 py-1 rounded-md text-[10.5px] font-bold transition-all duration-300 whitespace-nowrap ${
            phase === 'done'
              ? 'bg-[#00FF88] text-[#061009] shadow-[0_0_16px_-2px_rgba(0,255,136,0.65)]'
              : 'border border-[#00FF88]/60 bg-[#00FF88]/16 text-[#00FF88]'
          }`}
        >
          {highlightedChip}
        </span>
        <span className="shrink-0 px-2 py-1 rounded-md border border-[#00FF88]/20 text-[#B8D4C2] text-[10.5px] whitespace-nowrap">
          sysinfo
        </span>
        <span className="shrink-0 px-2 py-1 rounded-md border border-[#00FF88]/20 text-[#B8D4C2] text-[10.5px] whitespace-nowrap">
          logs show
        </span>
      </div>
    </div>
  );
}

/* ---------------- Scene 1: Minimalist Spotlight Hero ---------------- */
function SceneWelcome({
  reducedMotion,
  onStartQuick,
  onSkip,
}: {
  reducedMotion: boolean;
  onStartQuick: () => void;
  onSkip: () => void;
}) {
  return (
    <div className="flex flex-col items-center text-center max-w-2xl mx-auto">
      <div className="ob-float ob-glow-pulse w-20 h-20 sm:w-24 sm:h-24 rounded-2xl border border-[#00FF88]/55 bg-[#0C1710]/95 flex items-center justify-center">
        <svg
          viewBox="0 0 64 64"
          className="w-12 h-12 sm:w-14 sm:h-14"
          aria-hidden="true"
        >
          <path
            d="M32 7 L52 15 V31 C52 44 43 52 32 57 C21 52 12 44 12 31 V15 Z"
            fill="#0F1F15"
            stroke="#00FF88"
            strokeWidth="3.2"
            strokeLinejoin="round"
          />
          <path
            d="M22 26 L30 33 L22 40"
            fill="none"
            stroke="#00FF88"
            strokeWidth="3.6"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          <line
            x1="34"
            y1="40"
            x2="43"
            y2="40"
            stroke="#00FF88"
            strokeWidth="3.6"
            strokeLinecap="round"
          />
        </svg>
      </div>

      {/* Eyebrow */}
      <p className="ob-pop mt-5 text-[11px] sm:text-xs font-medium tracking-wider text-[#00FF88]/90">
        Simulação educacional · 100% isolada no navegador
      </p>

      {/* Kinetic Headline */}
      <KineticHeadline
        as="h1"
        text="CYBER WAR"
        reducedMotion={reducedMotion}
        staggerMs={110}
        baseDelayMs={100}
        className="mt-2 text-4xl sm:text-6xl font-bold tracking-wider text-[#E6F4EA] leading-none"
      />

      {/* Subheadline */}
      <p
        className="ob-pop mt-3 text-base sm:text-2xl font-semibold text-[#00FF88] leading-snug"
        style={{animationDelay: '280ms'}}
      >
        Aprenda cibersegurança jogando
      </p>
      <p
        className="ob-pop mt-2.5 text-xs sm:text-sm text-[#B8D4C2] leading-relaxed max-w-md"
        style={{animationDelay: '360ms'}}
      >
        Ambiente fictício e seguro para treinar Terminal, Red Team, Blue Team e
        defesa de redes. Nenhum comando executa nada fora do jogo.
      </p>

      {/* Compact Hero CTAs */}
      <div
        className="ob-pop mt-6 flex flex-wrap items-center justify-center gap-2.5"
        style={{animationDelay: '440ms'}}
      >
        <button
          type="button"
          onClick={onStartQuick}
          className="min-h-[42px] px-4 py-2 rounded-lg bg-[#00FF88] text-[#061009] text-xs sm:text-sm font-bold inline-flex items-center gap-1.5 hover:bg-[#33FFA0] transition-colors whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#00FF88]"
        >
          <span>Conhecer em 7 passos</span>
          <ArrowRight className="w-4 h-4" aria-hidden="true" />
        </button>
        <button
          type="button"
          onClick={onSkip}
          className="min-h-[42px] px-4 py-2 rounded-lg border border-[#00FF88]/30 bg-[#0D1610]/85 text-[#E6F4EA] text-xs sm:text-sm font-medium hover:bg-[#00FF88]/12 transition-colors whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#00FF88]"
        >
          Ir direto ao jogo
        </button>
      </div>
    </div>
  );
}

/* ---------------- Scene 2: Dashboard ---------------- */
function SceneDashboard({reducedMotion}: {reducedMotion: boolean}) {
  const [step, setStep] = useState(reducedMotion ? 2 : 0);

  useEffect(() => {
    if (reducedMotion) {
      setStep(2);
      return;
    }
    const t1 = window.setTimeout(() => setStep(1), 650);
    const t2 = window.setTimeout(() => setStep(2), 1450);
    return () => {
      window.clearTimeout(t1);
      window.clearTimeout(t2);
    };
  }, [reducedMotion]);

  const xpValues = [0, 100, 300];
  const rankValues = ['Rookie', 'Script Learner', 'Junior Analyst'];
  const widths = [12, 46, 82];

  return (
    <div className="w-full max-w-xl mx-auto flex flex-col items-center text-center gap-5">
      <div>
        <KineticHeadline
          text="Acompanhe seu progresso"
          reducedMotion={reducedMotion}
          className="text-xl sm:text-3xl font-bold text-[#E6F4EA]"
        />
        <p className="mt-2 text-xs sm:text-sm text-[#8BA393] max-w-md mx-auto">
          No Dashboard você vê seu XP, sua patente atual e a próxima missão em
          destaque.
        </p>
      </div>

      <div className="w-full grid grid-cols-1 sm:grid-cols-12 gap-3 text-left">
        <div className="sm:col-span-7 cyber-card p-4 border-[#00FF88]/30">
          <div className="flex items-start justify-between gap-2">
            <div>
              <div className="text-[10.5px] text-[#8BA393]">Patente atual</div>
              <div className="mt-0.5 text-base sm:text-lg font-bold text-[#00FF88] transition-all duration-300">
                {rankValues[step]}
              </div>
            </div>
            <div className="text-right shrink-0">
              <div className="text-[10.5px] text-[#8BA393]">XP total</div>
              <div className="mt-0.5 text-base sm:text-lg font-bold text-[#E6F4EA] tabular-nums">
                {xpValues[step]} XP
              </div>
            </div>
          </div>
          <div className="mt-3.5 h-2.5 w-full rounded-full bg-[#172119] overflow-hidden border border-[#00FF88]/18">
            <div
              className="h-full bg-[#00FF88] transition-[width] duration-700 ease-out"
              style={{width: `${widths[step]}%`}}
            />
          </div>
          <div className="mt-2.5 flex items-center gap-1.5 text-[11px] text-[#B8D4C2]">
            <Award className="w-3.5 h-3.5 text-[#00FF88] shrink-0" aria-hidden="true" />
            <span>Sobe automaticamente com missões e labs</span>
          </div>
        </div>

        <div className="sm:col-span-5 bento-card-featured p-4 flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between text-[11px] text-[#00FF88] font-semibold">
              <span className="inline-flex items-center gap-1">
                <Flag className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Próxima</span>
              </span>
              <span className="tabular-nums">+100 XP</span>
            </div>
            <div className="mt-2 text-sm font-bold text-[#E6F4EA]">
              1. Primeiro Acesso
            </div>
          </div>
          <div className="mt-3 py-1.5 px-3 rounded-lg bg-[#00FF88] text-[#061009] text-xs font-bold text-center">
            Iniciar missão
          </div>
        </div>
      </div>
    </div>
  );
}

/* ---------------- Scene 3: Terminal Typewriter ---------------- */
function SceneTerminal({reducedMotion}: {reducedMotion: boolean}) {
  return (
    <div className="w-full max-w-xl mx-auto flex flex-col items-center text-center gap-4">
      <div>
        <KineticHeadline
          text="Terminal rápido e guiado"
          reducedMotion={reducedMotion}
          className="text-xl sm:text-3xl font-bold text-[#E6F4EA]"
        />
        <p className="mt-2 text-xs sm:text-sm text-[#8BA393] max-w-md mx-auto">
          Digite comandos ou toque nos chips abaixo. O próximo passo fica sempre
          destacado em verde.
        </p>
      </div>

      <TerminalTypewriter
        sequence={TERMINAL_DEMO_SEQUENCE}
        prompt="operator@cyberwar:~$"
        typingSpeedMs={60}
        outputCharSpeedMs={9}
        pauseBetweenCommandsMs={520}
        reducedMotion={reducedMotion}
      />
    </div>
  );
}

/* ---------------- Scene 4: Missões ---------------- */
function SceneMissions({reducedMotion}: {reducedMotion: boolean}) {
  const [checked, setChecked] = useState(reducedMotion ? 3 : 0);

  useEffect(() => {
    if (reducedMotion) {
      setChecked(3);
      return;
    }
    const t1 = window.setTimeout(() => setChecked(1), 500);
    const t2 = window.setTimeout(() => setChecked(2), 1100);
    const t3 = window.setTimeout(() => setChecked(3), 1700);
    return () => {
      window.clearTimeout(t1);
      window.clearTimeout(t2);
      window.clearTimeout(t3);
    };
  }, [reducedMotion]);

  const items = ['help', 'whoami', 'sysinfo'];
  const mission2Unlocked = checked === 3;

  return (
    <div className="w-full max-w-xl mx-auto flex flex-col items-center text-center gap-5">
      <div>
        <KineticHeadline
          text="5 missões em progressão"
          reducedMotion={reducedMotion}
          className="text-xl sm:text-3xl font-bold text-[#E6F4EA]"
        />
        <p className="mt-2 text-xs sm:text-sm text-[#8BA393] max-w-md mx-auto">
          Cada passo marca sozinho no checklist. Conclua uma missão para ganhar XP
          e liberar a próxima.
        </p>
      </div>

      <div className="w-full grid grid-cols-1 sm:grid-cols-2 gap-3 text-left">
        <div className="cyber-card border-[#00FF88]/35 p-4">
          <div className="flex items-center justify-between text-xs">
            <span className="font-bold text-[#E6F4EA]">1. Primeiro Acesso</span>
            <span className="text-[#00FF88] font-bold tabular-nums">
              {mission2Unlocked ? '+100 XP!' : '100 XP'}
            </span>
          </div>
          <div className="mt-3 space-y-2">
            {items.map((cmd, idx) => {
              const done = checked > idx;
              return (
                <div
                  key={cmd}
                  className={`flex items-center gap-2 text-xs px-2.5 py-1.5 rounded-lg border transition-all duration-300 ${
                    done
                      ? 'border-[#00FF88]/40 bg-[#00FF88]/12 text-[#00FF88]'
                      : 'border-[#00FF88]/12 bg-[#0A100B] text-[#8BA393]'
                  }`}
                >
                  {done ? (
                    <CheckCircle2 className="w-4 h-4 shrink-0" aria-hidden="true" />
                  ) : (
                    <Circle className="w-4 h-4 shrink-0" aria-hidden="true" />
                  )}
                  <span className="font-medium">{cmd}</span>
                </div>
              );
            })}
          </div>
        </div>

        <div
          className={`p-4 rounded-xl border flex flex-col justify-between transition-all duration-500 ${
            mission2Unlocked
              ? 'border-[#38BDF8]/55 bg-[#0C1821] shadow-[0_0_24px_-8px_rgba(56,189,248,0.4)]'
              : 'border-[#8BA393]/20 bg-[#0C100D] opacity-75'
          }`}
        >
          <div>
            <div className="flex items-center gap-1.5 text-[11px] font-semibold">
              {mission2Unlocked ? (
                <>
                  <Unlock className="w-3.5 h-3.5 text-[#38BDF8]" aria-hidden="true" />
                  <span className="text-[#38BDF8]">Desbloqueada!</span>
                </>
              ) : (
                <>
                  <Lock className="w-3.5 h-3.5 text-[#8BA393]" aria-hidden="true" />
                  <span className="text-[#8BA393]">Bloqueada</span>
                </>
              )}
            </div>
            <div className="mt-2 text-sm font-bold text-[#E6F4EA]">
              2. Mapeamento de Rede
            </div>
            <p className="mt-1 text-xs text-[#8BA393]">
              network status · network map · scan lab
            </p>
          </div>
          <div className="mt-4 flex items-center justify-between text-xs">
            <span className="text-[#00FF88] font-bold tabular-nums">+200 XP</span>
            {mission2Unlocked && (
              <span className="ob-pop text-[#38BDF8] font-semibold">Pronta</span>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

/* ---------------- Scene 5: Red Team x Blue Team ---------------- */
function SceneTeams({reducedMotion}: {reducedMotion: boolean}) {
  const [active, setActive] = useState(reducedMotion ? 2 : 0);

  useEffect(() => {
    if (reducedMotion) {
      setActive(2);
      return;
    }
    const t1 = window.setTimeout(() => setActive(1), 650);
    const t2 = window.setTimeout(() => setActive(2), 1450);
    return () => {
      window.clearTimeout(t1);
      window.clearTimeout(t2);
    };
  }, [reducedMotion]);

  return (
    <div className="w-full max-w-xl mx-auto flex flex-col items-center text-center gap-5">
      <div>
        <KineticHeadline
          text="Red Team x Blue Team"
          reducedMotion={reducedMotion}
          className="text-xl sm:text-3xl font-bold text-[#E6F4EA]"
        />
        <p className="mt-2 text-xs sm:text-sm text-[#8BA393] max-w-md mx-auto">
          Pratique os dois lados da segurança: encontrar falhas fictícias e defender o
          laboratório.
        </p>
      </div>

      <div className="w-full grid grid-cols-1 sm:grid-cols-2 gap-3 text-left">
        {/* Red Team */}
        <div className="relative overflow-hidden cyber-card-red p-4 border-[#FF3B5C]/45">
          {!reducedMotion && (
            <div
              aria-hidden="true"
              className="ob-scan-sweep pointer-events-none absolute inset-x-0 h-8 bg-gradient-to-b from-transparent via-[#FF3B5C]/25 to-transparent"
            />
          )}
          <div className="flex items-center gap-2 text-xs font-bold text-[#FF3B5C]">
            <Crosshair className="w-4 h-4 shrink-0" aria-hidden="true" />
            <span>Red Team (Ofensivo)</span>
          </div>
          <div className="mt-3 space-y-2 text-xs">
            <div
              className={`rounded-lg border border-[#FF3B5C]/30 bg-[#1A0D10] p-2.5 flex items-start gap-2 transition-all duration-300 ${
                active >= 1 ? 'opacity-100 translate-y-0' : 'opacity-40 translate-y-1'
              }`}
            >
              <AlertTriangle className="w-3.5 h-3.5 text-[#FF3B5C] shrink-0 mt-0.5" aria-hidden="true" />
              <div>
                <div className="font-semibold text-[#E6F4EA]">Senha fraca detectada</div>
                <div className="text-[11px] text-[#8BA393]">"admin123" · +50 XP</div>
              </div>
            </div>
            <div className="text-[11px] text-[#B8D4C2]">
              Encontra e registra vulnerabilidades fictícias.
            </div>
          </div>
        </div>

        {/* Blue Team */}
        <div className="cyber-card-blue p-4 border-[#38BDF8]/45">
          <div className="flex items-center gap-2 text-xs font-bold text-[#38BDF8]">
            <Shield className="w-4 h-4 shrink-0" aria-hidden="true" />
            <span>Blue Team (Defensivo)</span>
          </div>
          <div className="mt-3 space-y-2 text-xs">
            <div
              className={`rounded-lg border p-2.5 flex items-start gap-2 transition-all duration-300 ${
                active >= 2
                  ? 'border-[#00FF88]/40 bg-[#0D1A12]'
                  : 'border-[#38BDF8]/30 bg-[#0A131C]'
              }`}
            >
              {active >= 2 ? (
                <ShieldCheck className="w-3.5 h-3.5 text-[#00FF88] shrink-0 mt-0.5" aria-hidden="true" />
              ) : (
                <Shield className="w-3.5 h-3.5 text-[#38BDF8] shrink-0 mt-0.5" aria-hidden="true" />
              )}
              <div>
                <div
                  className={`font-semibold ${
                    active >= 2 ? 'text-[#00FF88]' : 'text-[#E6F4EA]'
                  }`}
                >
                  {active >= 2 ? '192.168.1.66 bloqueada!' : 'Analisando logs...'}
                </div>
                <div className="text-[11px] text-[#8BA393]">
                  Firewall + correções · +100 XP
                </div>
              </div>
            </div>
            <div className="text-[11px] text-[#B8D4C2]">
              Monitora alertas, bloqueia IPs e corrige falhas.
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

/* ---------------- Scene 6: Tutorial e Dicas ---------------- */
function SceneTutorial({reducedMotion}: {reducedMotion: boolean}) {
  const [expanded, setExpanded] = useState(reducedMotion);

  useEffect(() => {
    if (reducedMotion) {
      setExpanded(true);
      return;
    }
    const timer = window.setTimeout(() => setExpanded(true), 520);
    return () => window.clearTimeout(timer);
  }, [reducedMotion]);

  return (
    <div className="w-full max-w-xl mx-auto flex flex-col items-center text-center gap-5">
      <div>
        <KineticHeadline
          text="Tutorial completo integrado"
          reducedMotion={reducedMotion}
          className="text-xl sm:text-3xl font-bold text-[#E6F4EA]"
        />
        <p className="mt-2 text-xs sm:text-sm text-[#8BA393] max-w-md mx-auto">
          8 módulos simples para iniciantes, dicas práticas, glossário e guia por
          missão com progresso salvo.
        </p>
      </div>

      <div className="w-full cyber-card border-[#00FF88]/30 p-4 text-left space-y-3">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2 text-sm font-bold text-[#E6F4EA]">
            <BookOpen className="w-4 h-4 text-[#00FF88] shrink-0" aria-hidden="true" />
            <span>Rede: IP, portas e serviços</span>
          </div>
          <ChevronDown
            className={`w-4 h-4 text-[#8BA393] transition-transform duration-300 ${
              expanded ? 'rotate-180 text-[#00FF88]' : ''
            }`}
            aria-hidden="true"
          />
        </div>

        {expanded && (
          <div className="ob-pop space-y-2.5 pt-2 border-t border-[#00FF88]/12 text-xs">
            <p className="text-[#D6E8DC] leading-relaxed">
              Cada dispositivo tem um endereço IP fictício e portas que indicam os
              serviços ativos.
            </p>
            <div className="flex flex-wrap gap-1.5 text-[10.5px]">
              {['XP', 'Firewall', 'Log', 'Porta', 'Red/Blue'].map((term) => (
                <span
                  key={term}
                  className="px-2 py-0.5 rounded bg-[#111A13] border border-[#00FF88]/20 text-[#B8D4C2]"
                >
                  {term}
                </span>
              ))}
            </div>
            <div className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#00FF88] text-[#061009] text-xs font-bold">
              <span>Praticar agora</span>
              <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

/* ---------------- Scene 7: Ranking, Conquistas e Fechamento ---------------- */
function SceneClosing({
  reducedMotion,
  hasExistingProgress,
  onStartPlaying,
  onOpenTutorial,
}: {
  reducedMotion: boolean;
  hasExistingProgress: boolean;
  onStartPlaying: () => void;
  onOpenTutorial: () => void;
}) {
  return (
    <div className="w-full max-w-xl mx-auto flex flex-col items-center text-center gap-5">
      <div>
        <KineticHeadline
          text="Ranking, conquistas e perfil"
          reducedMotion={reducedMotion}
          className="text-xl sm:text-3xl font-bold text-[#E6F4EA]"
        />
        <p className="mt-2 text-xs sm:text-sm text-[#8BA393] max-w-md mx-auto">
          Desbloqueie 6 conquistas, suba de patente e compare seu XP no ranking
          local. Sem backend nem promessa de certificação.
        </p>
      </div>

      {/* Medals showcase */}
      <div className="flex items-center justify-center gap-4 sm:gap-6">
        <div className="ob-pop flex flex-col items-center gap-1" style={{animationDelay: '120ms'}}>
          <span className="w-11 h-11 rounded-full bg-gradient-to-b from-[#F1F5F9] via-[#CBD5E1] to-[#64748B] text-[#0F172A] flex items-center justify-center">
            <Medal className="w-5 h-5" aria-hidden="true" />
          </span>
          <span className="text-[10.5px] text-[#B8D4C2]">Prata</span>
        </div>
        <div className="ob-pop flex flex-col items-center gap-1" style={{animationDelay: '40ms'}}>
          <span className="w-14 h-14 rounded-full bg-gradient-to-b from-[#FDE68A] via-[#FBBF24] to-[#B45309] text-[#2A1800] flex items-center justify-center shadow-[0_0_20px_-2px_rgba(251,191,36,0.55)]">
            <Medal className="w-7 h-7" aria-hidden="true" />
          </span>
          <span className="text-[11px] font-bold text-[#FBBF24]">Ouro</span>
        </div>
        <div className="ob-pop flex flex-col items-center gap-1" style={{animationDelay: '200ms'}}>
          <span className="w-11 h-11 rounded-full bg-gradient-to-b from-[#FDBA74] via-[#D97706] to-[#78350F] text-[#271102] flex items-center justify-center">
            <Medal className="w-5 h-5" aria-hidden="true" />
          </span>
          <span className="text-[10.5px] text-[#FDBA74]">Bronze</span>
        </div>
      </div>

      {/* Animated rank highlight */}
      <div className="w-full max-w-sm cyber-card border-[#00FF88]/40 px-4 py-2.5 flex items-center justify-between text-xs">
        <span className="font-bold text-[#00FF88]">Você · Script Learner</span>
        <span className="font-bold text-[#E6F4EA] tabular-nums">+100 XP</span>
      </div>

      {/* Closing CTAs */}
      <div className="w-full max-w-sm flex flex-col sm:flex-row gap-2.5 pt-1">
        <button
          type="button"
          onClick={onStartPlaying}
          className="flex-1 min-h-[46px] px-4 py-2.5 rounded-lg bg-[#00FF88] text-[#061009] text-sm font-bold flex items-center justify-center gap-2 hover:bg-[#33FFA0] transition-colors whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#00FF88]"
        >
          <span>{hasExistingProgress ? 'Ir para o Dashboard' : 'Começar a jogar'}</span>
          <ArrowRight className="w-4 h-4" aria-hidden="true" />
        </button>
        <button
          type="button"
          onClick={onOpenTutorial}
          className="min-h-[46px] px-4 py-2.5 rounded-lg border border-[#00FF88]/35 bg-[#0E1610] text-[#E6F4EA] text-xs sm:text-sm font-semibold hover:bg-[#00FF88]/12 transition-colors whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#00FF88]"
        >
          Ver tutorial completo
        </button>
      </div>
    </div>
  );
}

/* ---------------- Main Presentation Container ---------------- */
export function OnboardingPresentation({
  open,
  hasExistingProgress,
  onSkip,
  onStartPlaying,
  onOpenTutorial,
}: OnboardingPresentationProps) {
  const reducedMotion = usePrefersReducedMotion();
  const [sceneIndex, setSceneIndex] = useState(0);
  const [autoPlay, setAutoPlay] = useState(!reducedMotion);
  const [spotlight, setSpotlight] = useState({x: 50, y: 38});

  // Reset to scene 1 whenever reopened
  useEffect(() => {
    if (open) {
      setSceneIndex(0);
      setAutoPlay(!reducedMotion);
      setSpotlight({x: 50, y: 38});
    }
  }, [open, reducedMotion]);

  const pauseAuto = useCallback(() => {
    setAutoPlay(false);
  }, []);

  const goNext = useCallback(() => {
    pauseAuto();
    setSceneIndex((prev) => Math.min(TOTAL_SCENES - 1, prev + 1));
  }, [pauseAuto]);

  const goPrev = useCallback(() => {
    pauseAuto();
    setSceneIndex((prev) => Math.max(0, prev - 1));
  }, [pauseAuto]);

  const handlePointerMove = useCallback(
    (e: ReactPointerEvent<HTMLDivElement>) => {
      if (reducedMotion) return;
      const rect = e.currentTarget.getBoundingClientRect();
      if (rect.width === 0 || rect.height === 0) return;
      const x = Math.min(100, Math.max(0, ((e.clientX - rect.left) / rect.width) * 100));
      const y = Math.min(100, Math.max(0, ((e.clientY - rect.top) / rect.height) * 100));
      setSpotlight({x, y});
    },
    [reducedMotion]
  );

  // Optional auto-advance; pauses on interaction or on final scene
  useEffect(() => {
    if (!open || !autoPlay || reducedMotion || sceneIndex >= TOTAL_SCENES - 1) {
      return;
    }
    const timer = window.setTimeout(() => {
      setSceneIndex((prev) => Math.min(TOTAL_SCENES - 1, prev + 1));
    }, AUTO_ADVANCE_MS);
    return () => window.clearTimeout(timer);
  }, [open, autoPlay, reducedMotion, sceneIndex]);

  // Keyboard shortcuts
  useEffect(() => {
    if (!open) return;
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onSkip();
      } else if (e.key === 'ArrowRight') {
        goNext();
      } else if (e.key === 'ArrowLeft') {
        goPrev();
      }
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [open, onSkip, goNext, goPrev]);

  if (!open) return null;

  const progressPercent = ((sceneIndex + 1) / TOTAL_SCENES) * 100;
  const isLastScene = sceneIndex === TOTAL_SCENES - 1;
  const isDuelScene = sceneIndex === 4;

  // Ambient interactive spotlight gradient adapting to scene mood
  const spotlightBackground = isDuelScene
    ? `radial-gradient(420px circle at 24% 48%, rgba(255, 59, 92, 0.16), transparent 62%), radial-gradient(420px circle at 76% 48%, rgba(56, 189, 248, 0.16), transparent 62%), radial-gradient(360px circle at ${spotlight.x}% ${spotlight.y}%, rgba(255, 255, 255, 0.05), transparent 60%)`
    : `radial-gradient(520px circle at ${spotlight.x}% ${spotlight.y}%, rgba(0, 255, 136, 0.14), transparent 64%)`;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Apresentação CYBER WAR"
      onPointerMove={handlePointerMove}
      onPointerDown={(e) => {
        handlePointerMove(e);
        if (autoPlay && sceneIndex < TOTAL_SCENES - 1) pauseAuto();
      }}
      className="fixed inset-0 z-[80] h-[100dvh] w-full overflow-hidden cyber-grid-bg flex flex-col justify-between text-[#E6F4EA]"
    >
      {/* Interactive Ambient Spotlight */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 transition-[background] duration-200 ease-out"
        style={{background: spotlightBackground}}
      />

      {/* Subtle scanlines */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 cyber-scanlines opacity-50"
      />

      {/* Top Progress Bar */}
      <div className="relative z-10 h-1 w-full bg-[#131D15] shrink-0">
        <div
          className="h-full bg-[#00FF88] transition-[width] duration-300 ease-out"
          style={{width: `${progressPercent}%`}}
        />
      </div>

      {/* Top Header with always-visible Pular */}
      <header className="relative z-10 shrink-0 flex items-center justify-between gap-2 px-4 sm:px-6 pt-3 pb-2">
        <div className="flex items-center gap-2.5 min-w-0">
          <span className="text-sm font-bold tracking-wider text-[#00FF88] whitespace-nowrap">
            CYBER WAR
          </span>
          <span className="text-xs text-[#8BA393] tabular-nums whitespace-nowrap">
            {sceneIndex + 1}/{TOTAL_SCENES}
          </span>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          {!reducedMotion && !isLastScene && (
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                setAutoPlay((prev) => !prev);
              }}
              aria-label={
                autoPlay ? 'Pausar avanço automático' : 'Ativar avanço automático'
              }
              className="min-h-[38px] px-2.5 py-1.5 rounded-lg border border-[#00FF88]/25 bg-[#0D1510]/90 text-[#B8D4C2] text-[11px] font-medium inline-flex items-center gap-1 hover:text-[#00FF88] transition-colors whitespace-nowrap"
            >
              {autoPlay ? (
                <>
                  <Pause className="w-3 h-3" aria-hidden="true" />
                  <span className="hidden sm:inline">Auto</span>
                </>
              ) : (
                <>
                  <Play className="w-3 h-3" aria-hidden="true" />
                  <span className="hidden sm:inline">Pausado</span>
                </>
              )}
            </button>
          )}
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              onSkip();
            }}
            className="min-h-[38px] px-3.5 py-1.5 rounded-lg border border-[#00FF88]/35 bg-[#0D1510]/95 text-[#E6F4EA] text-xs font-semibold hover:bg-[#00FF88]/15 transition-colors whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#00FF88]"
          >
            Pular
          </button>
        </div>
      </header>

      {/* Main Animated Stage */}
      <div className="relative z-10 flex-1 min-h-0 flex items-center justify-center overflow-y-auto overflow-x-hidden px-4 sm:px-6 py-4">
        <div key={sceneIndex} className="ob-scene-enter w-full">
          {sceneIndex === 0 && (
            <SceneWelcome
              reducedMotion={reducedMotion}
              onStartQuick={goNext}
              onSkip={onSkip}
            />
          )}
          {sceneIndex === 1 && <SceneDashboard reducedMotion={reducedMotion} />}
          {sceneIndex === 2 && <SceneTerminal reducedMotion={reducedMotion} />}
          {sceneIndex === 3 && <SceneMissions reducedMotion={reducedMotion} />}
          {sceneIndex === 4 && <SceneTeams reducedMotion={reducedMotion} />}
          {sceneIndex === 5 && <SceneTutorial reducedMotion={reducedMotion} />}
          {sceneIndex === 6 && (
            <SceneClosing
              reducedMotion={reducedMotion}
              hasExistingProgress={hasExistingProgress}
              onStartPlaying={onStartPlaying}
              onOpenTutorial={onOpenTutorial}
            />
          )}
        </div>
      </div>

      {/* Bottom Controls: Step Dots + Anterior / Próximo */}
      <footer className="relative z-10 shrink-0 px-4 sm:px-6 pt-2 pb-[calc(1rem+env(safe-area-inset-bottom,0px))] border-t border-[#00FF88]/12 bg-[#090D09]/85 backdrop-blur-sm">
        <div className="max-w-xl mx-auto flex flex-col gap-3">
          {/* Step dots */}
          <div
            className="flex items-center justify-center gap-2"
            role="tablist"
            aria-label="Cenas da apresentação"
          >
            {Array.from({length: TOTAL_SCENES}).map((_, idx) => {
              const active = idx === sceneIndex;
              return (
                <button
                  key={idx}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  aria-label={`Ir para cena ${idx + 1}`}
                  onClick={(e) => {
                    e.stopPropagation();
                    pauseAuto();
                    setSceneIndex(idx);
                  }}
                  className={`h-2 rounded-full transition-all duration-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#00FF88] ${
                    active
                      ? 'w-7 bg-[#00FF88]'
                      : idx < sceneIndex
                        ? 'w-2.5 bg-[#00FF88]/50 hover:bg-[#00FF88]/80'
                        : 'w-2.5 bg-[#2A3A2F] hover:bg-[#496350]'
                  }`}
                />
              );
            })}
          </div>

          {/* Nav buttons */}
          <div className="flex items-center justify-between gap-3">
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                goPrev();
              }}
              disabled={sceneIndex === 0}
              className="min-h-[44px] px-4 py-2 rounded-lg border border-[#00FF88]/25 text-[#E6F4EA] text-xs sm:text-sm font-medium inline-flex items-center gap-1.5 hover:bg-[#00FF88]/10 disabled:opacity-35 disabled:cursor-not-allowed transition-colors whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#00FF88]"
            >
              <ArrowLeft className="w-4 h-4" aria-hidden="true" />
              <span>Anterior</span>
            </button>

            {!isLastScene ? (
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  goNext();
                }}
                className="min-h-[44px] px-5 py-2 rounded-lg bg-[#00FF88] text-[#061009] text-xs sm:text-sm font-bold inline-flex items-center gap-1.5 hover:bg-[#33FFA0] transition-colors whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#00FF88]"
              >
                <span>Próximo</span>
                <ArrowRight className="w-4 h-4" aria-hidden="true" />
              </button>
            ) : (
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  onStartPlaying();
                }}
                className="min-h-[44px] px-5 py-2 rounded-lg bg-[#00FF88] text-[#061009] text-xs sm:text-sm font-bold inline-flex items-center gap-1.5 hover:bg-[#33FFA0] transition-colors whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#00FF88]"
              >
                <span>
                  {hasExistingProgress ? 'Ir para o Dashboard' : 'Começar a jogar'}
                </span>
                <ArrowRight className="w-4 h-4" aria-hidden="true" />
              </button>
            )}
          </div>
        </div>
      </footer>
    </div>
  );
}
