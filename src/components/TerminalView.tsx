import {useEffect, useRef, useState} from 'react';
import type {KeyboardEvent} from 'react';
import {
  ArrowRight,
  CheckCircle2,
  Circle,
  CornerDownLeft,
  Flag,
  Play,
  X,
} from 'lucide-react';
import {COMMAND_SUGGESTIONS, MISSIONS} from '../data/gameData';
import type {GameProgress, TerminalEntry} from '../types/game';
import {getAutocompleteMatches} from '../lib/commandEngine';
import {getNextAvailableMission} from '../lib/storage';

interface TerminalViewProps {
  progress: GameProgress;
  entries: TerminalEntry[];
  onRunCommand: (command: string) => void;
  onStartMission: (missionId: string) => void;
  onClearActiveMission: () => void;
}

const BOOT_LINES: Array<{text: string; tone: 'muted' | 'ok' | 'info'}> = [
  {text: 'CYBERWAR OS · Sandbox isolado no navegador', tone: 'muted'},
  {text: '[OK] Firewall simulado e interpretador prontos', tone: 'ok'},
  {text: 'Digite "help" ou toque no próximo passo destacado.', tone: 'info'},
];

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
      return 'text-[#FF3B5C] bg-[#FF3B5C]/10 border border-[#FF3B5C]/30 rounded-lg px-2.5 py-2';
    default:
      return 'text-[#D6E8DC]';
  }
}

export function TerminalView({
  progress,
  entries,
  onRunCommand,
  onStartMission,
  onClearActiveMission,
}: TerminalViewProps) {
  const [input, setInput] = useState('');
  const [historyIndex, setHistoryIndex] = useState<number>(-1);
  const [isFocused, setIsFocused] = useState(false);

  // Ultra-fast boot reveal (~360ms total), instantly skippable on any interaction
  const [bootStep, setBootStep] = useState(1);
  const outputEndRef = useRef<HTMLDivElement | null>(null);
  const inputRef = useRef<HTMLInputElement | null>(null);

  const activeMission = progress.activeMissionId
    ? MISSIONS.find((m) => m.id === progress.activeMissionId) ?? null
    : null;
  const completedSteps = activeMission
    ? progress.missionStepsDone[activeMission.id] ?? []
    : [];

  const nextAvailableMission =
    !activeMission && progress.completedMissions.length < MISSIONS.length
      ? getNextAvailableMission(progress.completedMissions, null)
      : null;

  // Next pending step command gets prominent visual highlight in chips
  const nextStep = activeMission
    ? activeMission.steps.find((s) => !completedSteps.includes(s.id)) ?? null
    : null;
  const remainingStepCommands = activeMission
    ? activeMission.steps
        .filter((s) => !completedSteps.includes(s.id))
        .map((s) => s.command)
    : [];

  const orderedChips = Array.from(
    new Set([
      ...(nextStep ? [nextStep.command] : []),
      ...remainingStepCommands,
      ...COMMAND_SUGGESTIONS,
    ])
  );

  // Quick non-blocking boot animation
  useEffect(() => {
    if (bootStep >= BOOT_LINES.length) return;
    const timer = window.setTimeout(() => {
      setBootStep((s) => Math.min(BOOT_LINES.length, s + 1));
    }, 120);
    return () => window.clearTimeout(timer);
  }, [bootStep]);

  // Keep latest output scrolled into view immediately
  useEffect(() => {
    outputEndRef.current?.scrollIntoView({behavior: 'auto', block: 'end'});
  }, [entries.length, bootStep]);

  const skipBoot = () => {
    if (bootStep < BOOT_LINES.length) {
      setBootStep(BOOT_LINES.length);
    }
  };

  const handleSubmit = (cmdOverride?: string) => {
    const value = cmdOverride !== undefined ? cmdOverride : input;
    if (!value.trim()) return;
    skipBoot();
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

  const isBooting = bootStep < BOOT_LINES.length;

  return (
    <div className="flex flex-col flex-1 min-h-0 h-full px-3 pb-2 lg:px-0 lg:pb-0 gap-2 overflow-hidden">
      {/* Active Mission Checklist OR Prompt to Start Next Mission */}
      {activeMission ? (
        <section
          aria-label="Checklist da missão ativa"
          className="shrink-0 cyber-card border-[#00FF88]/40 bg-[#0D1610]/95 px-3 py-2"
        >
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-1.5 min-w-0 text-[11px] text-[#00FF88] font-semibold">
              <Flag className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
              <span className="truncate">
                M{activeMission.number}: {activeMission.title}
              </span>
              <span aria-hidden="true" className="text-[#8BA393] shrink-0">
                ·
              </span>
              <span className="tabular-nums shrink-0">{activeMission.xpReward} XP</span>
            </div>
            <button
              type="button"
              onClick={onClearActiveMission}
              aria-label="Fechar missão ativa"
              className="text-[#8BA393] hover:text-[#E6F4EA] p-1 min-w-[28px] min-h-[28px] flex items-center justify-center rounded focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#00FF88]"
            >
              <X className="w-3.5 h-3.5" aria-hidden="true" />
            </button>
          </div>

          <div className="mt-1.5 flex flex-wrap gap-x-2.5 gap-y-1">
            {activeMission.steps.map((step) => {
              const done = completedSteps.includes(step.id);
              const isNext = nextStep?.id === step.id;
              return (
                <button
                  key={step.id}
                  type="button"
                  onClick={() => {
                    if (!done) {
                      skipBoot();
                      setInput(step.command);
                      inputRef.current?.focus();
                    }
                  }}
                  className={`flex items-center gap-1 text-[10.5px] sm:text-[11px] text-left rounded px-1.5 py-0.5 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#00FF88] ${
                    done
                      ? 'text-[#00FF88]/80 line-through'
                      : isNext
                        ? 'text-[#061009] bg-[#00FF88] font-semibold'
                        : 'text-[#E6F4EA] hover:text-[#00FF88]'
                  }`}
                >
                  {done ? (
                    <CheckCircle2 className="w-3 h-3 shrink-0" aria-hidden="true" />
                  ) : (
                    <Circle
                      className={`w-3 h-3 shrink-0 ${isNext ? 'text-[#061009]' : 'text-[#8BA393]'}`}
                      aria-hidden="true"
                    />
                  )}
                  <span className="whitespace-nowrap">{step.command}</span>
                </button>
              );
            })}
          </div>
        </section>
      ) : (
        nextAvailableMission && (
          <section
            aria-label="Próxima missão disponível"
            className="shrink-0 cyber-card border-[#00FF88]/30 bg-[#0D1510]/95 px-3 py-2 flex items-center justify-between gap-2"
          >
            <div className="min-w-0">
              <div className="text-[11px] font-semibold text-[#00FF88] truncate">
                Missão {nextAvailableMission.number}: {nextAvailableMission.title}
              </div>
              <div className="text-[10.5px] text-[#8BA393] truncate">
                Inicie para os comandos contarem ({nextAvailableMission.xpReward} XP)
              </div>
            </div>
            <button
              type="button"
              onClick={() => onStartMission(nextAvailableMission.id)}
              className="shrink-0 min-h-[34px] px-3 py-1.5 rounded-lg bg-[#00FF88] text-[#061009] text-[11px] font-semibold flex items-center gap-1 hover:bg-[#33FFA0] transition-colors whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#00FF88]"
            >
              <Play className="w-3 h-3" aria-hidden="true" />
              <span>Iniciar missão</span>
            </button>
          </section>
        )
      )}

      {/* Professional Terminal Window Frame */}
      <div className="flex-1 min-h-0 flex flex-col rounded-xl overflow-hidden border border-[#00FF88]/28 bg-[#060906]/97 shadow-[0_14px_32px_-18px_rgba(0,0,0,0.9)]">
        {/* Top Chrome */}
        <div className="shrink-0 flex items-center justify-between gap-2 px-3 py-2 border-b border-[#00FF88]/15 bg-[#0C120D]">
          <div className="flex items-center gap-2 min-w-0">
            <div className="flex items-center gap-1.5 shrink-0" aria-hidden="true">
              <span className="w-2.5 h-2.5 rounded-full bg-[#FF5F56]" />
              <span className="w-2.5 h-2.5 rounded-full bg-[#FFBD2E]" />
              <span className="w-2.5 h-2.5 rounded-full bg-[#27C93F]" />
            </div>
            <span className="truncate text-[10.5px] sm:text-xs text-[#E6F4EA]/92 font-medium">
              operator@cyberwar — terminal seguro
            </span>
          </div>

          <div className="flex items-center gap-2 shrink-0 text-[10px] sm:text-[11px]">
            <span className="flex items-center gap-1 text-[#00FF88] whitespace-nowrap">
              <span
                aria-hidden="true"
                className={`w-1.5 h-1.5 rounded-full ${isBooting ? 'bg-[#FBBF24]' : 'bg-[#00FF88]'}`}
              />
              <span>{isBooting ? 'Boot' : 'Online'}</span>
            </span>
            <span aria-hidden="true" className="text-[#8BA393] hidden sm:inline">
              ·
            </span>
            <span className="text-[#8BA393] tabular-nums hidden sm:inline">
              {progress.commandsExecuted} cmd
            </span>
          </div>
        </div>

        {/* Scrollable Output — horizontal scroll stays strictly inside <pre> tables */}
        <div
          onClick={() => {
            skipBoot();
            inputRef.current?.focus();
          }}
          className="flex-1 min-h-0 overflow-y-auto overflow-x-hidden px-2.5 sm:px-3.5 py-2.5 space-y-2.5 cursor-text"
        >
          {/* Fast Boot Lines */}
          <div className="space-y-0.5 pb-2 border-b border-[#00FF88]/10 text-[10.5px] sm:text-[12px]">
            {BOOT_LINES.slice(0, bootStep).map((line, idx) => (
              <div
                key={idx}
                className={`animate-term-line ${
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
          </div>

          {/* Instant Output Entries (zero queue lag!) */}
          {entries.map((entry) => (
            <div
              key={entry.id}
              className={`${getLineColor(entry.type)} animate-term-line min-w-0`}
            >
              {entry.type === 'command' ? (
                <div className="text-[11px] sm:text-[12.5px] break-words whitespace-pre-wrap">
                  <span className="text-[#8BA393] mr-1.5 select-none">
                    operator@cyberwar:~$
                  </span>
                  <span className="text-[#00FF88]">{entry.text}</span>
                </div>
              ) : (
                <pre className="font-mono text-[10px] leading-[1.45] sm:text-[12.5px] sm:leading-relaxed whitespace-pre overflow-x-auto max-w-full pb-1">
                  {entry.text}
                </pre>
              )}
            </div>
          ))}

          {/* Clear inline reminder with button when no mission is active and user just ran a command */}
          {!activeMission &&
            nextAvailableMission &&
            entries.length > 1 &&
            entries[entries.length - 1]?.type === 'warn' &&
            entries[entries.length - 1]?.text.includes('Inicie a missão') && (
              <button
                type="button"
                onClick={() => onStartMission(nextAvailableMission.id)}
                className="inline-flex items-center gap-1.5 min-h-[38px] px-3 py-1.5 rounded-lg bg-[#00FF88] text-[#061009] text-xs font-semibold hover:bg-[#33FFA0] transition-colors"
              >
                <span>Iniciar Missão {nextAvailableMission.number}</span>
                <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
              </button>
            )}

          <div ref={outputEndRef} />
        </div>

        {/* Suggestion Chips — next mission step prominently highlighted */}
        <div className="shrink-0 border-t border-[#00FF88]/12 bg-[#090E0A] px-2 py-1.5 flex items-center gap-1.5 overflow-x-auto">
          {orderedChips.map((chip) => {
            const isNextChip = nextStep?.command === chip;
            const isStepHint = !isNextChip && remainingStepCommands.includes(chip);
            return (
              <button
                key={chip}
                type="button"
                onClick={() => handleSubmit(chip)}
                className={`shrink-0 whitespace-nowrap min-h-[34px] px-2.5 py-1 rounded-md border text-[11px] font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#00FF88] ${
                  isNextChip
                    ? 'border-[#00FF88] bg-[#00FF88] text-[#061009] font-bold shadow-[0_0_14px_-2px_rgba(0,255,136,0.55)]'
                    : isStepHint
                      ? 'border-[#00FF88]/55 bg-[#00FF88]/14 text-[#00FF88] hover:bg-[#00FF88]/22'
                      : 'border-[#00FF88]/18 bg-[#111812] text-[#B8D4C2] hover:border-[#00FF88]/42 hover:text-[#00FF88]'
                }`}
              >
                {isNextChip ? `Próximo: ${chip}` : chip}
              </button>
            );
          })}
        </div>

        {/* Docked Prompt Input — always visible above mobile bottom navigation */}
        <form
          onSubmit={(e) => {
            e.preventDefault();
            handleSubmit();
          }}
          className="shrink-0 border-t border-[#00FF88]/24 bg-[#090D09] px-2.5 sm:px-3 py-2 flex items-center gap-2"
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
                skipBoot();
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
