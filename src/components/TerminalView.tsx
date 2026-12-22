import {useCallback, useEffect, useMemo, useRef, useState} from 'react';
import type {KeyboardEvent} from 'react';
import {CheckCircle2, Circle, CornerDownLeft, Flag, X} from 'lucide-react';
import {COMMAND_SUGGESTIONS, MISSIONS} from '../data/gameData';
import type {GameProgress, TerminalEntry} from '../types/game';
import {getAutocompleteMatches} from '../lib/commandEngine';

interface TerminalViewProps {
  progress: GameProgress;
  entries: TerminalEntry[];
  onRunCommand: (command: string) => void;
  onClearActiveMission: () => void;
}

const BOOT_SEQUENCE: Array<{text: string; delayMs: number; tone: 'muted' | 'ok' | 'info'}> = [
  {text: 'Inicializando CYBERWAR OS (sandbox local)...', delayMs: 210, tone: 'muted'},
  {text: '[OK] Isolamento de rede verificado (0 conexões externas)', delayMs: 240, tone: 'ok'},
  {text: '[OK] Regras do firewall simulado carregadas', delayMs: 240, tone: 'ok'},
  {text: '[OK] Interpretador seguro pronto para comandos', delayMs: 260, tone: 'ok'},
  {text: 'Sessão iniciada como operator@cyberwar. Digite "help" para começar.', delayMs: 220, tone: 'info'},
];

interface RevealedEntryProps {
  entry: TerminalEntry;
  shouldAnimate: boolean;
  skipSignal: number;
  onComplete: (id: string) => void;
}

function getLineColor(type: TerminalEntry['type']) {
  switch (type) {
    case 'command':
      return 'text-[#00FF88] font-medium';
    case 'success':
      return 'text-[#00FF88]';
    case 'error':
      return 'text-[#FF3B5C]';
    case 'warn':
      return 'text-[#FBBF24]';
    case 'info':
      return 'text-[#38BDF8]';
    case 'ai-attack':
      return 'text-[#FF3B5C] bg-[#FF3B5C]/10 border border-[#FF3B5C]/30 rounded-lg px-3 py-2';
    default:
      return 'text-[#D6E8DC]';
  }
}

/**
 * Renders a single terminal entry. When `shouldAnimate` is true, reveals
 * output lines sequentially (fast cadence) and reports completion via `onComplete`.
 * Interrupting via `skipSignal` immediately shows the full entry without blocking input.
 */
function SequentialTerminalEntry({
  entry,
  shouldAnimate,
  skipSignal,
  onComplete,
}: RevealedEntryProps) {
  const lines = useMemo(() => entry.text.split('\n'), [entry.text]);
  const [visibleCount, setVisibleCount] = useState<number>(() =>
    shouldAnimate && entry.type !== 'command' ? 1 : lines.length
  );
  const completedRef = useRef(false);
  const mountedSkipRef = useRef(skipSignal);

  const finishImmediately = useCallback(() => {
    setVisibleCount(lines.length);
    if (!completedRef.current) {
      completedRef.current = true;
      onComplete(entry.id);
    }
  }, [entry.id, lines.length, onComplete]);

  useEffect(() => {
    if (!shouldAnimate || entry.type === 'command') {
      finishImmediately();
    }
  }, [shouldAnimate, entry.type, finishImmediately]);

  useEffect(() => {
    if (skipSignal > mountedSkipRef.current) {
      finishImmediately();
    }
  }, [skipSignal, finishImmediately]);

  useEffect(() => {
    if (!shouldAnimate || entry.type === 'command' || completedRef.current) return;
    if (visibleCount >= lines.length) {
      completedRef.current = true;
      onComplete(entry.id);
      return;
    }

    // Keep total reveal brisk even for multi-line ASCII tables (~320ms max)
    const stepMs = Math.max(18, Math.min(48, Math.floor(320 / Math.max(1, lines.length))));
    const timer = window.setTimeout(() => {
      setVisibleCount((prev) => Math.min(lines.length, prev + 1));
    }, stepMs);
    return () => window.clearTimeout(timer);
  }, [visibleCount, lines.length, shouldAnimate, entry.type, entry.id, onComplete]);

  if (entry.type === 'command') {
    return (
      <div className={`${getLineColor(entry.type)} animate-term-line break-words whitespace-pre-wrap`}>
        <span className="text-[#8BA393] mr-2 select-none">operator@cyberwar:~$</span>
        <span className="text-[#00FF88]">{entry.text}</span>
      </div>
    );
  }

  return (
    <div className={getLineColor(entry.type)}>
      <pre className="font-mono whitespace-pre-wrap break-words overflow-x-auto max-w-full">
        {lines.slice(0, visibleCount).map((line, idx) => (
          <span
            key={idx}
            className={`block ${shouldAnimate ? 'animate-term-line' : ''}`}
          >
            {line === '' ? '\u00A0' : line}
          </span>
        ))}
      </pre>
    </div>
  );
}

export function TerminalView({
  progress,
  entries,
  onRunCommand,
  onClearActiveMission,
}: TerminalViewProps) {
  const [input, setInput] = useState('');
  const [historyIndex, setHistoryIndex] = useState<number>(-1);
  const [isFocused, setIsFocused] = useState(false);

  // Fast sequential boot sequence (~1.17s total), interruptible on any user action
  const [bootVisibleCount, setBootVisibleCount] = useState(0);
  const [bootDone, setBootDone] = useState(false);
  const [bootInterrupted, setBootInterrupted] = useState(false);

  // Sequential entry reveal cursor: tracks how many entries have finished animating
  const [revealedCount, setRevealedCount] = useState<number>(() =>
    entries.length > 0 ? Math.max(0, entries.length - 1) : 0
  );
  const [skipSignal, setSkipSignal] = useState(0);
  const doneIdsRef = useRef<Set<string>>(new Set());

  const outputEndRef = useRef<HTMLDivElement | null>(null);
  const inputRef = useRef<HTMLInputElement | null>(null);

  const activeMission = progress.activeMissionId
    ? MISSIONS.find((m) => m.id === progress.activeMissionId) ?? null
    : null;
  const completedSteps = activeMission
    ? progress.missionStepsDone[activeMission.id] ?? []
    : [];

  // Run boot sequence one line after another
  useEffect(() => {
    if (bootDone || bootInterrupted) return;
    if (bootVisibleCount >= BOOT_SEQUENCE.length) {
      setBootDone(true);
      return;
    }
    const timer = window.setTimeout(() => {
      setBootVisibleCount((prev) => prev + 1);
    }, BOOT_SEQUENCE[bootVisibleCount].delayMs);
    return () => window.clearTimeout(timer);
  }, [bootVisibleCount, bootDone, bootInterrupted]);

  // If terminal is cleared (entries shrink), reset reveal cursor safely
  useEffect(() => {
    if (entries.length < revealedCount) {
      setRevealedCount(0);
    }
  }, [entries.length, revealedCount]);

  // Auto-scroll when boot lines or entries advance
  useEffect(() => {
    outputEndRef.current?.scrollIntoView({behavior: 'smooth', block: 'end'});
  }, [bootVisibleCount, entries.length, revealedCount]);

  const interruptBootAndReveal = useCallback(() => {
    if (!bootDone && !bootInterrupted) {
      setBootInterrupted(true);
      setBootVisibleCount(BOOT_SEQUENCE.length);
      setBootDone(true);
    }
  }, [bootDone, bootInterrupted]);

  const handleEntryComplete = useCallback((id: string) => {
    if (doneIdsRef.current.has(id)) return;
    doneIdsRef.current.add(id);
    setRevealedCount((prev) => prev + 1);
  }, []);

  const handleSubmit = (cmdOverride?: string) => {
    const value = cmdOverride !== undefined ? cmdOverride : input;
    if (!value.trim()) return;

    // Immediately interrupt boot & settle any in-flight line animation so UX stays instant
    interruptBootAndReveal();
    setSkipSignal((s) => s + 1);

    // Evaluation, XP and checklist happen synchronously in App.tsx — never blocked!
    onRunCommand(value);
    setInput('');
    setHistoryIndex(-1);
    inputRef.current?.focus();
  };

  const handleKeyDown = (e: KeyboardEvent<HTMLInputElement>) => {
    const history = progress.commandHistory;

    if (e.key === 'Enter') {
      e.preventDefault();
      handleSubmit();
      return;
    }

    if (e.key === 'ArrowUp') {
      e.preventDefault();
      if (history.length === 0) return;
      const nextIndex =
        historyIndex === -1 ? history.length - 1 : Math.max(0, historyIndex - 1);
      setHistoryIndex(nextIndex);
      setInput(history[nextIndex]);
      return;
    }

    if (e.key === 'ArrowDown') {
      e.preventDefault();
      if (history.length === 0 || historyIndex === -1) return;
      const nextIndex = historyIndex + 1;
      if (nextIndex >= history.length) {
        setHistoryIndex(-1);
        setInput('');
      } else {
        setHistoryIndex(nextIndex);
        setInput(history[nextIndex]);
      }
      return;
    }

    if (e.key === 'Tab') {
      e.preventDefault();
      const matches = getAutocompleteMatches(input);
      if (matches.length === 1) {
        setInput(matches[0]);
      } else if (matches.length > 1) {
        const lower = input.toLowerCase();
        const exactIdx = matches.findIndex((m) => m.toLowerCase() === lower);
        const nextMatch = matches[(exactIdx + 1) % matches.length];
        setInput(nextMatch);
      }
    }
  };

  // Prioritize active mission step commands at the front of suggestion chips
  const missionStepCommands = activeMission
    ? activeMission.steps
        .filter((s) => !completedSteps.includes(s.id))
        .map((s) => s.command)
    : [];
  const orderedChips = Array.from(
    new Set([...missionStepCommands, ...COMMAND_SUGGESTIONS])
  );

  // Only show entries up to the current sequence slot so each begins after the previous finishes
  const visibleEntries = entries.slice(
    0,
    bootDone ? Math.max(revealedCount + 1, entries.length - 2) : 0
  );

  const isBooting = !bootDone && !bootInterrupted;

  return (
    <div className="flex flex-col flex-1 min-h-0 px-3 pb-2 lg:px-0 lg:pb-0 gap-2 animate-fade-in">
      {/* Active Mission Sticky Checklist above Terminal */}
      {activeMission && (
        <section
          aria-label="Checklist da missão ativa"
          className="shrink-0 bento-card-featured p-3"
        >
          <div className="flex items-start justify-between gap-2">
            <div className="min-w-0">
              <div className="flex items-center gap-1.5 text-[11px] text-[#00FF88] font-semibold">
                <Flag className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                <span className="truncate">
                  Missão {activeMission.number}: {activeMission.title}
                </span>
                <span aria-hidden="true" className="text-[#8BA393]">
                  ·
                </span>
                <span className="tabular-nums shrink-0">{activeMission.xpReward} XP</span>
              </div>
              <p className="text-[11px] text-[#8BA393] mt-0.5 line-clamp-1">
                {activeMission.objective}
              </p>
            </div>
            <button
              type="button"
              onClick={onClearActiveMission}
              aria-label="Ocultar missão ativa"
              className="text-[#8BA393] hover:text-[#E6F4EA] p-1 min-w-[30px] min-h-[30px] flex items-center justify-center rounded focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#00FF88]/60"
            >
              <X className="w-3.5 h-3.5" aria-hidden="true" />
            </button>
          </div>

          <div className="mt-2 flex flex-wrap gap-x-3 gap-y-1.5">
            {activeMission.steps.map((step) => {
              const done = completedSteps.includes(step.id);
              return (
                <button
                  key={step.id}
                  type="button"
                  onClick={() => {
                    if (!done) {
                      interruptBootAndReveal();
                      setInput(step.command);
                      inputRef.current?.focus();
                    }
                  }}
                  className={`flex items-center gap-1.5 text-[11px] text-left transition-colors rounded px-1 py-0.5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#00FF88]/60 ${
                    done
                      ? 'text-[#00FF88] line-through opacity-80'
                      : 'text-[#E6F4EA] hover:text-[#00FF88]'
                  }`}
                >
                  {done ? (
                    <CheckCircle2 className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                  ) : (
                    <Circle
                      className="w-3.5 h-3.5 shrink-0 text-[#8BA393]"
                      aria-hidden="true"
                    />
                  )}
                  <span className="whitespace-nowrap">{step.command}</span>
                </button>
              );
            })}
          </div>
        </section>
      )}

      {/* Professional Terminal Window Frame */}
      <div className="flex-1 min-h-0 flex flex-col rounded-xl overflow-hidden border border-[#00FF88]/28 bg-[#060906]/97 shadow-[0_18px_40px_-20px_rgba(0,0,0,0.9),0_0_30px_-14px_rgba(0,255,136,0.22)]">
        {/* Top Window Chrome: 3 macOS dots + title + live status */}
        <div className="shrink-0 flex items-center justify-between gap-2 px-3.5 py-2.5 border-b border-[#00FF88]/15 bg-[#0C120D]">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="flex items-center gap-1.5 shrink-0" aria-hidden="true">
              <span className="w-2.5 h-2.5 rounded-full bg-[#FF5F56]" />
              <span className="w-2.5 h-2.5 rounded-full bg-[#FFBD2E]" />
              <span className="w-2.5 h-2.5 rounded-full bg-[#27C93F]" />
            </div>
            <span className="truncate text-[11px] sm:text-xs text-[#E6F4EA]/92 font-medium">
              operator@cyberwar — terminal seguro
            </span>
          </div>

          <div className="flex items-center gap-2 shrink-0 text-[10px] sm:text-[11px]">
            <span className="flex items-center gap-1.5 text-[#00FF88] whitespace-nowrap">
              <span
                aria-hidden="true"
                className={`w-1.5 h-1.5 rounded-full ${
                  isBooting ? 'bg-[#FBBF24]' : 'bg-[#00FF88]'
                }`}
              />
              <span className="hidden sm:inline">
                {isBooting ? 'Inicializando...' : 'Online · Isolado'}
              </span>
              <span className="sm:hidden">{isBooting ? 'Boot' : 'Online'}</span>
            </span>
            <span aria-hidden="true" className="text-[#8BA393] hidden sm:inline">
              ·
            </span>
            <span className="text-[#8BA393] tabular-nums hidden sm:inline">
              {progress.commandsExecuted} cmd
            </span>
          </div>
        </div>

        {/* Scrollable Sequential Output */}
        <div
          onClick={() => inputRef.current?.focus()}
          className="flex-1 min-h-0 overflow-y-auto px-3.5 py-3 space-y-2.5 text-[12px] sm:text-[13px] leading-relaxed cursor-text"
        >
          {/* Boot sequence lines */}
          <div className="space-y-1 pb-2 border-b border-[#00FF88]/10">
            {BOOT_SEQUENCE.slice(0, bootVisibleCount).map((line, idx) => (
              <div
                key={idx}
                className={`animate-term-line text-[11.5px] sm:text-[12px] ${
                  line.tone === 'ok'
                    ? 'text-[#00FF88]/90'
                    : line.tone === 'info'
                      ? 'text-[#38BDF8]'
                      : 'text-[#8BA393]'
                }`}
              >
                {line.text}
              </div>
            ))}
            {isBooting && (
              <span
                aria-hidden="true"
                className="inline-block w-2 h-3.5 bg-[#00FF88] animate-cursor align-middle"
              />
            )}
          </div>

          {/* Command & output entries revealed sequentially */}
          {visibleEntries.map((entry, idx) => {
            const isAlreadyDone = doneIdsRef.current.has(entry.id);
            const isLatestWindow = idx >= visibleEntries.length - 2;
            const shouldAnimate =
              bootDone && !isAlreadyDone && isLatestWindow && entry.type !== 'command';

            return (
              <SequentialTerminalEntry
                key={entry.id}
                entry={entry}
                shouldAnimate={shouldAnimate}
                skipSignal={skipSignal}
                onComplete={handleEntryComplete}
              />
            );
          })}
          <div ref={outputEndRef} />
        </div>

        {/* Suggestion Chips (clickable interactive controls) */}
        <div className="shrink-0 border-t border-[#00FF88]/12 bg-[#090E0A] px-2.5 py-2 flex items-center gap-1.5 overflow-x-auto">
          {orderedChips.map((chip) => {
            const isStepHint = missionStepCommands.includes(chip);
            return (
              <button
                key={chip}
                type="button"
                onClick={() => handleSubmit(chip)}
                className={`shrink-0 whitespace-nowrap min-h-[34px] px-2.5 py-1 rounded-md border text-[11px] font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#00FF88]/60 ${
                  isStepHint
                    ? 'border-[#00FF88]/55 bg-[#00FF88]/14 text-[#00FF88] hover:bg-[#00FF88]/22'
                    : 'border-[#00FF88]/18 bg-[#111812] text-[#B8D4C2] hover:border-[#00FF88]/42 hover:text-[#00FF88]'
                }`}
              >
                {chip}
              </button>
            );
          })}
        </div>

        {/* Docked Prompt Input — never locked by animation */}
        <form
          onSubmit={(e) => {
            e.preventDefault();
            handleSubmit();
          }}
          className="shrink-0 border-t border-[#00FF88]/24 bg-[#090D09] px-3 py-2 flex items-center gap-2"
        >
          <label
            htmlFor="terminal-command-input"
            className="text-[12px] sm:text-[13px] font-semibold text-[#00FF88] whitespace-nowrap shrink-0"
          >
            <span className="hidden sm:inline">operator@cyberwar:~$</span>
            <span className="sm:hidden">$</span>
          </label>
          <div className="relative flex-1 min-w-0 flex items-center">
            <input
              ref={inputRef}
              id="terminal-command-input"
              type="text"
              value={input}
              onChange={(e) => {
                interruptBootAndReveal();
                setInput(e.target.value);
                setHistoryIndex(-1);
              }}
              onKeyDown={handleKeyDown}
              onFocus={() => setIsFocused(true)}
              onBlur={() => setIsFocused(false)}
              placeholder="digite um comando (ex.: help)"
              autoComplete="off"
              autoCorrect="off"
              autoCapitalize="none"
              spellCheck={false}
              className="w-full bg-transparent text-[13px] text-[#E6F4EA] placeholder:text-[#8BA393]/60 focus:outline-none min-h-[38px]"
            />
            {!input && !isFocused && (
              <span
                aria-hidden="true"
                className="pointer-events-none w-2 h-4 bg-[#00FF88] animate-cursor shrink-0"
              />
            )}
          </div>
          <button
            type="submit"
            aria-label="Executar comando"
            className="shrink-0 min-h-[40px] px-3 rounded-lg bg-[#00FF88] text-[#061009] font-semibold text-xs flex items-center gap-1.5 hover:bg-[#33FFA0] transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#00FF88]"
          >
            <CornerDownLeft className="w-3.5 h-3.5" aria-hidden="true" />
            <span className="hidden sm:inline">Executar</span>
          </button>
        </form>
      </div>
    </div>
  );
}
