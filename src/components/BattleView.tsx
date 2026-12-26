import {useEffect, useRef, useState} from 'react';
import type {KeyboardEvent} from 'react';
import {
  ArrowLeft,
  Bot,
  CornerDownLeft,
  Globe,
  Play,
  RotateCcw,
  ShieldAlert,
  Swords,
  Timer,
  Trophy,
  Users,
  WifiOff,
  X,
} from 'lucide-react';
import {COMMAND_DOCS} from '../data/gameData';
import type {GameProgress} from '../types/game';
import {getAutocompleteMatches} from '../lib/commandEngine';
import {formatDurationMs} from '../lib/storage';
import {createLocalAITransport} from '../lib/battle/aiOpponent';
import {
  drawBattleChallenges,
  normalizeBattleCommand,
} from '../lib/battle/challenges';
import {
  BATTLE_DIFFICULTIES,
  BATTLE_SCORING,
  BATTLE_TOTAL_CHALLENGES,
  calculateBattleScore,
  determineBattleWinner,
  getBattleXpReward,
  getDifficultyProfile,
} from '../lib/battle/scoring';
import {
  loadSocialState,
  saveSocialState,
} from '../lib/battle/socialStorage';
import type {FriendEntry, SocialState} from '../lib/battle/socialStorage';
import type {
  BattleChallenge,
  BattleDifficulty,
  BattleMatchResult,
  BattlePhase,
  BattlePlayerSnapshot,
  BattleTransport,
} from '../lib/battle/types';
import {FriendsTab} from './FriendsTab';
import {OnlineBattleTab} from './OnlineBattleTab';

type BattleSubTab = 'ai' | 'online' | 'friends';

interface BattleLogItem {
  id: string;
  tone: 'ok' | 'err' | 'info' | 'opp';
  text: string;
}

interface BattleViewProps {
  progress: GameProgress;
  isOnline: boolean;
  onFinishBattle: (result: BattleMatchResult) => void;
  onExitToDashboard: () => void;
}

function createInitialOpponentSnapshot(
  difficulty: BattleDifficulty
): BattlePlayerSnapshot {
  const profile = getDifficultyProfile(difficulty);
  return {
    id: `ai-${difficulty}`,
    name: profile.aiName,
    isLocal: false,
    completedCount: 0,
    errors: 0,
    finishedAtMs: null,
    score: 0,
    lastActionText: 'aguardando largada...',
  };
}

export function BattleView({
  progress,
  isOnline,
  onFinishBattle,
  onExitToDashboard,
}: BattleViewProps) {
  const [subTab, setSubTab] = useState<BattleSubTab>('ai');
  const [social, setSocial] = useState<SocialState>(() => loadSocialState());
  const [codeRegeneratedNotice, setCodeRegeneratedNotice] = useState<string | null>(
    null
  );
  const [pendingFriendChallenge, setPendingFriendChallenge] =
    useState<FriendEntry | null>(null);

  // Sync social state to localStorage whenever edited
  useEffect(() => {
    saveSocialState(social);
  }, [social]);

  const handleUpdateNickname = (nickname: string) => {
    setSocial((prev) => ({...prev, nickname}));
  };

  const handleAddFriend = (code: string, name: string) => {
    const entry: FriendEntry = {
      id: `fr-${Date.now()}-${Math.floor(Math.random() * 9999)}`,
      code,
      name,
      addedAt: new Date().toISOString(),
    };
    setSocial((prev) => ({...prev, friends: [entry, ...prev.friends]}));
  };

  const handleRemoveFriend = (id: string) => {
    setSocial((prev) => ({
      ...prev,
      friends: prev.friends.filter((f) => f.id !== id),
    }));
  };

  const handleRegenerateOperatorCode = (newCode: string) => {
    setSocial((prev) => ({...prev, operatorCode: newCode}));
    setCodeRegeneratedNotice(
      `Seu código anterior já estava em uso no broker público. Novo código salvo: ${newCode}`
    );
  };

  const handleChallengeFriend = (friend: FriendEntry) => {
    setPendingFriendChallenge(friend);
    setSubTab('online');
  };

  // ================= OFFLINE AI BATTLE STATE =================
  const [phase, setPhase] = useState<BattlePhase>('lobby');
  const [difficulty, setDifficulty] = useState<BattleDifficulty>('operador');
  const [countdown, setCountdown] = useState(3);
  const [challenges, setChallenges] = useState<BattleChallenge[]>([]);
  const [elapsedMs, setElapsedMs] = useState(0);

  const [localIndex, setLocalIndex] = useState(0);
  const [localErrors, setLocalErrors] = useState(0);
  const [localFinishedAtMs, setLocalFinishedAtMs] = useState<number | null>(null);

  const [opponent, setOpponent] = useState<BattlePlayerSnapshot>(() =>
    createInitialOpponentSnapshot('operador')
  );
  const [battleLog, setBattleLog] = useState<BattleLogItem[]>([]);
  const [result, setResult] = useState<BattleMatchResult | null>(null);

  const [input, setInput] = useState('');
  const [cmdHistory, setCmdHistory] = useState<string[]>([]);
  const [historyIndex, setHistoryIndex] = useState(-1);

  const transportRef = useRef<BattleTransport | null>(null);
  const startTimeRef = useRef<number>(0);
  const resultReportedRef = useRef<boolean>(false);
  const oppSnapRef = useRef<BattlePlayerSnapshot>(
    createInitialOpponentSnapshot('operador')
  );
  const inputRef = useRef<HTMLInputElement | null>(null);
  const logEndRef = useRef<HTMLDivElement | null>(null);
  const logCounterRef = useRef(1);

  const pushLog = (tone: BattleLogItem['tone'], text: string) => {
    logCounterRef.current += 1;
    const id = `blog-${Date.now()}-${logCounterRef.current}`;
    setBattleLog((prev) => [...prev.slice(-24), {id, tone, text}]);
  };

  const cleanupTransport = () => {
    if (transportRef.current) {
      transportRef.current.destroy();
      transportRef.current = null;
    }
  };

  useEffect(() => {
    return () => {
      cleanupTransport();
    };
  }, []);

  useEffect(() => {
    logEndRef.current?.scrollIntoView({behavior: 'auto', block: 'end'});
  }, [battleLog.length]);

  const startBattle = (chosenDifficulty: BattleDifficulty = difficulty) => {
    cleanupTransport();
    const seed = Date.now() ^ Math.floor(Math.random() * 1_000_000);
    const drawn = drawBattleChallenges(seed, BATTLE_TOTAL_CHALLENGES);

    setDifficulty(chosenDifficulty);
    setChallenges(drawn);
    setLocalIndex(0);
    setLocalErrors(0);
    setLocalFinishedAtMs(null);
    setElapsedMs(0);
    setResult(null);
    setInput('');
    setCmdHistory([]);
    setHistoryIndex(-1);
    setBattleLog([
      {
        id: `start-${seed}`,
        tone: 'info',
        text: 'Prepare-se! Digite cada comando manualmente (sem atalhos).',
      },
    ]);
    const initialOpp = createInitialOpponentSnapshot(chosenDifficulty);
    setOpponent(initialOpp);
    oppSnapRef.current = initialOpp;
    resultReportedRef.current = false;
    setCountdown(3);
    setPhase('countdown');
  };

  const finalizeMatch = (
    finalLocal: BattlePlayerSnapshot,
    finalOpponent: BattlePlayerSnapshot,
    finalElapsedMs: number
  ) => {
    if (resultReportedRef.current) return;
    resultReportedRef.current = true;
    cleanupTransport();

    const winner = determineBattleWinner(finalLocal, finalOpponent);
    const xpEarned = getBattleXpReward(winner, difficulty);
    const isNewBestTime =
      winner === 'local' &&
      finalLocal.finishedAtMs !== null &&
      (progress.battleBestTimeMs === null ||
        finalLocal.finishedAtMs < progress.battleBestTimeMs);

    const matchResult: BattleMatchResult = {
      winner,
      mode: 'ai',
      difficulty,
      totalChallenges: challenges.length || BATTLE_TOTAL_CHALLENGES,
      elapsedMs: finalElapsedMs,
      local: finalLocal,
      opponent: finalOpponent,
      xpEarned,
      isNewBestTime,
    };
    setResult(matchResult);
    setPhase('finished');
    onFinishBattle(matchResult);
  };

  // Countdown 3 → 2 → 1 → transition cleanly to playing
  useEffect(() => {
    if (phase !== 'countdown') return;
    if (countdown <= 0) {
      startTimeRef.current = Date.now();
      setPhase('playing');
      return;
    }

    const timer = window.setTimeout(() => {
      setCountdown((c) => c - 1);
    }, 800);
    return () => window.clearTimeout(timer);
  }, [phase, countdown]);

  // Playing-phase lifecycle: live elapsed timer + active AI opponent subscription
  useEffect(() => {
    if (phase !== 'playing') return;

    const totalChallenges = challenges.length || BATTLE_TOTAL_CHALLENGES;
    const transport = createLocalAITransport(difficulty);
    transportRef.current = transport;

    const unsubscribe = transport.subscribe((event) => {
      oppSnapRef.current = event.snapshot;
      setOpponent(event.snapshot);
      if (event.type === 'opponent_error') {
        pushLog('opp', `${event.snapshot.name} errou um comando (-25 pts).`);
      } else if (event.type === 'opponent_progress') {
        pushLog(
          'opp',
          `${event.snapshot.name} avançou para ${event.snapshot.completedCount}/${totalChallenges}.`
        );
      } else if (event.type === 'opponent_finish') {
        pushLog(
          'opp',
          `${event.snapshot.name} finalizou em ${formatDurationMs(
            event.snapshot.finishedAtMs ?? 0
          )}! Conclua sua sequência para ver o resultado.`
        );
      }
    });

    transport.startMatch(Date.now(), challenges);
    const focusTimer = window.setTimeout(() => inputRef.current?.focus(), 60);

    const interval = window.setInterval(() => {
      setElapsedMs(Date.now() - startTimeRef.current);
    }, 100);

    return () => {
      window.clearTimeout(focusTimer);
      window.clearInterval(interval);
      unsubscribe();
      transport.destroy();
      if (transportRef.current === transport) {
        transportRef.current = null;
      }
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [phase]);

  const currentChallenge = challenges[localIndex] ?? null;
  const totalCount = challenges.length || BATTLE_TOTAL_CHALLENGES;
  const localScore = calculateBattleScore(
    localIndex,
    localErrors,
    totalCount,
    localFinishedAtMs
  );

  const handleSubmitCommand = () => {
    if (phase !== 'playing' || !currentChallenge) return;
    const raw = input.trim();
    if (!raw) return;

    const normalized = normalizeBattleCommand(raw);
    setCmdHistory((prev) => [...prev.slice(-20), raw]);
    setHistoryIndex(-1);
    setInput('');

    if (normalized === 'help') {
      const cmds = COMMAND_DOCS.map((d) => d.cmd).join(', ');
      pushLog('info', `Comandos: ${cmds}`);
      inputRef.current?.focus();
      return;
    }

    if (normalized === currentChallenge.expectedCommand.toLowerCase()) {
      const nextCount = localIndex + 1;
      const nowElapsed = Date.now() - startTimeRef.current;

      if (nextCount >= totalCount) {
        const finalLocal: BattlePlayerSnapshot = {
          id: 'local',
          name: social.nickname,
          isLocal: true,
          completedCount: nextCount,
          errors: localErrors,
          finishedAtMs: nowElapsed,
          score: calculateBattleScore(nextCount, localErrors, totalCount, nowElapsed),
          lastActionText: 'finalizou!',
        };
        setLocalIndex(nextCount);
        setLocalFinishedAtMs(nowElapsed);
        setElapsedMs(nowElapsed);
        transportRef.current?.sendLocalFinish(finalLocal);
        pushLog('ok', `✔ ${raw} — Desafio ${nextCount}/${totalCount} concluído!`);
        finalizeMatch(finalLocal, oppSnapRef.current, nowElapsed);
      } else {
        const updatedLocal: BattlePlayerSnapshot = {
          id: 'local',
          name: social.nickname,
          isLocal: true,
          completedCount: nextCount,
          errors: localErrors,
          finishedAtMs: null,
          score: calculateBattleScore(nextCount, localErrors, totalCount, null),
        };
        setLocalIndex(nextCount);
        transportRef.current?.sendLocalProgress(updatedLocal);
        pushLog('ok', `✔ ${raw} — Desafio ${nextCount}/${totalCount} concluído!`);
      }
    } else {
      const nextErrors = localErrors + 1;
      setLocalErrors(nextErrors);
      const updatedLocal: BattlePlayerSnapshot = {
        id: 'local',
        name: social.nickname,
        isLocal: true,
        completedCount: localIndex,
        errors: nextErrors,
        finishedAtMs: null,
        score: calculateBattleScore(localIndex, nextErrors, totalCount, null),
      };
      transportRef.current?.sendLocalProgress(updatedLocal);
      pushLog(
        'err',
        `✕ "${raw}" não resolve o desafio atual (-${BATTLE_SCORING.errorPenalty} pts). Digite "help" se precisar lembrar a lista.`
      );
    }

    inputRef.current?.focus();
  };

  const handleKeyDown = (e: KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Enter') {
      e.preventDefault();
      handleSubmitCommand();
      return;
    }
    if (e.key === 'ArrowUp') {
      e.preventDefault();
      if (cmdHistory.length === 0) return;
      const next =
        historyIndex === -1 ? cmdHistory.length - 1 : Math.max(0, historyIndex - 1);
      setHistoryIndex(next);
      setInput(cmdHistory[next]);
      return;
    }
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      if (cmdHistory.length === 0 || historyIndex === -1) return;
      const next = historyIndex + 1;
      if (next >= cmdHistory.length) {
        setHistoryIndex(-1);
        setInput('');
      } else {
        setHistoryIndex(next);
        setInput(cmdHistory[next]);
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
        const idx = matches.findIndex((m) => m.toLowerCase() === lower);
        setInput(matches[(idx + 1) % matches.length]);
      }
    }
  };

  const handleAbandonBattle = () => {
    cleanupTransport();
    setPhase('lobby');
    setResult(null);
  };

  // Sub-tab switcher header
  const tabHeader = (
    <div className="flex flex-col gap-3">
      <div className="flex flex-col sm:flex-row sm:items-end sm:justify-between gap-2">
        <div>
          <div className="flex items-center gap-2 text-xs text-[#FF3B5C] font-semibold">
            <Swords className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Arena de Treino · IA offline &amp; WebRTC P2P</span>
          </div>
          <h1 className="text-2xl font-bold text-[#E6F4EA] mt-1">
            Batalha &amp; Amigos
          </h1>
        </div>
        {!isOnline && (
          <span className="inline-flex items-center gap-1.5 text-[11px] font-semibold text-[#FBBF24] border border-[#FBBF24]/35 bg-[#FBBF24]/10 rounded-lg px-2.5 py-1.5 self-start sm:self-auto whitespace-nowrap">
            <WifiOff className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Modo offline</span>
          </span>
        )}
      </div>

      {/* Segmented Sub-Tabs: Contra IA | Online | Amigos */}
      <div
        role="tablist"
        aria-label="Modos de batalha"
        className="grid grid-cols-3 gap-1.5 p-1 rounded-xl border border-[#00FF88]/20 bg-[#0A100B]"
      >
        {[
          {id: 'ai' as BattleSubTab, label: 'Contra IA', icon: Bot},
          {id: 'online' as BattleSubTab, label: 'Online', icon: Globe},
          {
            id: 'friends' as BattleSubTab,
            label: `Amigos${social.friends.length > 0 ? ` (${social.friends.length})` : ''}`,
            icon: Users,
          },
        ].map((tab) => {
          const Icon = tab.icon;
          const active = subTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              role="tab"
              aria-selected={active}
              onClick={() => {
                if (tab.id !== 'ai' && (phase === 'playing' || phase === 'countdown')) {
                  handleAbandonBattle();
                }
                setSubTab(tab.id);
              }}
              className={`min-h-[42px] px-2 rounded-lg text-xs sm:text-sm font-semibold flex items-center justify-center gap-1.5 transition-colors whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#00FF88] ${
                active
                  ? 'bg-[#00FF88] text-[#061009]'
                  : 'text-[#8BA393] hover:text-[#E6F4EA] hover:bg-[#00FF88]/8'
              }`}
            >
              <Icon className="w-3.5 h-3.5 sm:w-4 sm:h-4 shrink-0" aria-hidden="true" />
              <span className="truncate">{tab.label}</span>
            </button>
          );
        })}
      </div>
    </div>
  );

  // ================= FRIENDS TAB =================
  if (subTab === 'friends') {
    return (
      <div className="flex flex-col gap-5 animate-fade-in">
        {tabHeader}
        <FriendsTab
          social={social}
          isOnline={isOnline}
          codeRegeneratedNotice={codeRegeneratedNotice}
          onUpdateNickname={handleUpdateNickname}
          onAddFriend={handleAddFriend}
          onRemoveFriend={handleRemoveFriend}
          onChallengeFriend={handleChallengeFriend}
        />
      </div>
    );
  }

  // ================= ONLINE TAB =================
  if (subTab === 'online') {
    return (
      <div className="flex flex-col gap-5 animate-fade-in">
        {tabHeader}
        <OnlineBattleTab
          progress={progress}
          social={social}
          isOnline={isOnline}
          pendingFriendChallenge={pendingFriendChallenge}
          onClearPendingFriendChallenge={() => setPendingFriendChallenge(null)}
          onRegenerateOperatorCode={handleRegenerateOperatorCode}
          onFinishBattle={onFinishBattle}
          onGoToFriends={() => setSubTab('friends')}
          onGoToAI={() => setSubTab('ai')}
        />
      </div>
    );
  }

  // ================= CONTRA IA — LOBBY =================
  if (phase === 'lobby') {
    const selectedProfile = getDifficultyProfile(difficulty);
    return (
      <div className="flex flex-col gap-5 animate-fade-in">
        {tabHeader}
        <p className="text-sm text-[#8BA393] -mt-2">
          Mesma sequência de {BATTLE_TOTAL_CHALLENGES} desafios no terminal. Você
          digita cada comando de memória — funciona 100% offline.
        </p>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-stretch">
          <section className="lg:col-span-8 bento-card p-5 flex flex-col justify-between gap-4">
            <div>
              <h2 className="text-sm font-bold text-[#E6F4EA]">
                1. Escolha a dificuldade do oponente
              </h2>
              <div className="mt-3 grid grid-cols-1 sm:grid-cols-3 gap-3">
                {BATTLE_DIFFICULTIES.map((profile) => {
                  const active = difficulty === profile.id;
                  const accentClass =
                    profile.id === 'elite'
                      ? active
                        ? 'border-[#FF3B5C] bg-[#FF3B5C]/12 text-[#FF3B5C]'
                        : 'border-[#FF3B5C]/25 hover:border-[#FF3B5C]/55 text-[#E6F4EA]'
                      : profile.id === 'operador'
                        ? active
                          ? 'border-[#38BDF8] bg-[#38BDF8]/12 text-[#38BDF8]'
                          : 'border-[#38BDF8]/25 hover:border-[#38BDF8]/55 text-[#E6F4EA]'
                        : active
                          ? 'border-[#00FF88] bg-[#00FF88]/12 text-[#00FF88]'
                          : 'border-[#00FF88]/20 hover:border-[#00FF88]/50 text-[#E6F4EA]';
                  return (
                    <button
                      key={profile.id}
                      type="button"
                      onClick={() => setDifficulty(profile.id)}
                      className={`text-left p-4 rounded-xl border transition-all min-h-[112px] flex flex-col justify-between focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#00FF88] ${accentClass}`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-bold text-sm">{profile.label}</span>
                        <Bot className="w-4 h-4 shrink-0 opacity-85" aria-hidden="true" />
                      </div>
                      <p className="text-[11px] text-[#B8D4C2] leading-snug mt-2">
                        {profile.summary}
                      </p>
                      <div className="mt-2.5 text-[11px] font-semibold tabular-nums">
                        Vitória: +{profile.winXp} XP
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="pt-3 border-t border-[#00FF88]/12 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
              <button
                type="button"
                onClick={() => setSubTab('online')}
                className="text-xs text-[#38BDF8] font-semibold inline-flex items-center gap-1.5 hover:underline self-start sm:self-auto"
              >
                <Globe className="w-4 h-4 shrink-0" aria-hidden="true" />
                <span>Prefere jogar contra um amigo online?</span>
              </button>
              <button
                type="button"
                onClick={() => startBattle(difficulty)}
                className="w-full sm:w-auto min-h-[46px] px-5 py-2.5 rounded-lg bg-[#00FF88] text-[#061009] text-sm font-bold flex items-center justify-center gap-2 hover:bg-[#33FFA0] transition-colors whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#00FF88]"
              >
                <Play className="w-4 h-4" aria-hidden="true" />
                <span>Iniciar Batalha ({selectedProfile.label})</span>
              </button>
            </div>
          </section>

          <section className="lg:col-span-4 bento-card p-5 flex flex-col justify-between gap-4">
            <div>
              <h2 className="text-sm font-bold text-[#E6F4EA] flex items-center gap-2">
                <Trophy className="w-4 h-4 text-[#FBBF24]" aria-hidden="true" />
                <span>Seu histórico</span>
              </h2>
              <div className="mt-3 grid grid-cols-3 gap-2 text-center">
                <div className="rounded-lg border border-[#00FF88]/20 bg-[#0A100B] p-2.5">
                  <div className="text-lg font-bold text-[#00FF88] tabular-nums">
                    {progress.battleWins}
                  </div>
                  <div className="text-[10.5px] text-[#8BA393]">Vitórias</div>
                </div>
                <div className="rounded-lg border border-[#FBBF24]/20 bg-[#0A100B] p-2.5">
                  <div className="text-lg font-bold text-[#FBBF24] tabular-nums">
                    {progress.battleDraws}
                  </div>
                  <div className="text-[10.5px] text-[#8BA393]">Empates</div>
                </div>
                <div className="rounded-lg border border-[#FF3B5C]/20 bg-[#0A100B] p-2.5">
                  <div className="text-lg font-bold text-[#FF3B5C] tabular-nums">
                    {progress.battleLosses}
                  </div>
                  <div className="text-[10.5px] text-[#8BA393]">Derrotas</div>
                </div>
              </div>
              <div className="mt-2.5 text-[11px] text-[#8BA393] tabular-nums">
                Melhor tempo (vitória):{' '}
                <span className="text-[#E6F4EA] font-semibold">
                  {progress.battleBestTimeMs !== null
                    ? formatDurationMs(progress.battleBestTimeMs)
                    : '—'}
                </span>
              </div>
            </div>

            <div className="pt-3 border-t border-[#00FF88]/12 space-y-1.5 text-[11px] text-[#B8D4C2] leading-snug">
              <div className="font-bold text-[#E6F4EA]">Pontuação clara:</div>
              <div>• +{BATTLE_SCORING.pointsPerChallenge} pts por desafio resolvido</div>
              <div>• +{BATTLE_SCORING.completionBonus} pts bônus ao concluir os 8</div>
              <div>
                • Até +{BATTLE_SCORING.maxSpeedBonus} pts de bônus de velocidade
              </div>
              <div>• -{BATTLE_SCORING.errorPenalty} pts por erro de comando</div>
              <div className="text-[#8BA393] pt-1">
                Desempate: menos erros, depois menor tempo. Digite &quot;help&quot; se
                precisar lembrar os comandos (sem penalidade).
              </div>
            </div>
          </section>
        </div>
      </div>
    );
  }

  // ================= CONTRA IA — COUNTDOWN =================
  if (phase === 'countdown') {
    const profile = getDifficultyProfile(difficulty);
    return (
      <div className="flex flex-col gap-4 animate-fade-in">
        {tabHeader}
        <div className="cyber-card min-h-[340px] flex flex-col items-center justify-center p-8 text-center">
          <div className="text-xs text-[#8BA393] font-medium">
            {social.nickname} vs {profile.aiName} · {totalCount} desafios
          </div>
          <div
            key={countdown}
            className="mt-4 text-7xl sm:text-8xl font-extrabold text-[#00FF88] tabular-nums animate-fade-in"
          >
            {countdown > 0 ? countdown : 'VAI!'}
          </div>
          <p className="mt-4 text-xs sm:text-sm text-[#B8D4C2] max-w-sm">
            Modo treino ativo: leia o objetivo e digite o comando exato no terminal.
          </p>
        </div>
      </div>
    );
  }

  // ================= CONTRA IA — FINISHED =================
  if (phase === 'finished' && result) {
    const winTitle =
      result.winner === 'local'
        ? 'Vitória!'
        : result.winner === 'draw'
          ? 'Empate!'
          : 'Derrota — tente novamente!';
    const winColor =
      result.winner === 'local'
        ? 'text-[#00FF88]'
        : result.winner === 'draw'
          ? 'text-[#FBBF24]'
          : 'text-[#FF3B5C]';
    const cardClass =
      result.winner === 'local'
        ? 'bento-card-featured'
        : result.winner === 'draw'
          ? 'bento-card-amber'
          : 'bento-card-red';

    return (
      <div className="flex flex-col gap-5 animate-fade-in">
        {tabHeader}
        <section className={`${cardClass} p-6 text-center`}>
          <div className="text-xs text-[#8BA393]">
            Resultado da Batalha · {getDifficultyProfile(result.difficulty).aiName}
          </div>
          <h2 className={`mt-2 text-3xl sm:text-4xl font-extrabold ${winColor}`}>
            {winTitle}
          </h2>
          <div className="mt-2 inline-flex flex-wrap items-center justify-center gap-x-3 gap-y-1 text-sm text-[#E6F4EA] tabular-nums">
            <span className="font-bold text-[#00FF88]">+{result.xpEarned} XP</span>
            {result.isNewBestTime && (
              <span className="text-[#FBBF24] font-semibold">
                Novo melhor tempo!
              </span>
            )}
          </div>
        </section>

        <section className="cyber-card overflow-hidden">
          <div className="grid grid-cols-3 text-center text-[11px] font-semibold text-[#8BA393] border-b border-[#00FF88]/15 bg-[#0C120D] py-2.5 px-2">
            <div>Critério</div>
            <div className="text-[#00FF88] truncate">{social.nickname}</div>
            <div className="text-[#FF3B5C] truncate">{result.opponent.name}</div>
          </div>
          {[
            {
              label: 'Pontuação',
              me: `${result.local.score} pts`,
              opp: `${result.opponent.score} pts`,
            },
            {
              label: 'Desafios',
              me: `${result.local.completedCount}/${result.totalChallenges}`,
              opp: `${result.opponent.completedCount}/${result.totalChallenges}`,
            },
            {
              label: 'Erros',
              me: String(result.local.errors),
              opp: String(result.opponent.errors),
            },
            {
              label: 'Tempo',
              me:
                result.local.finishedAtMs !== null
                  ? formatDurationMs(result.local.finishedAtMs)
                  : '—',
              opp:
                result.opponent.finishedAtMs !== null
                  ? formatDurationMs(result.opponent.finishedAtMs)
                  : 'Em progresso',
            },
          ].map((row) => (
            <div
              key={row.label}
              className="grid grid-cols-3 text-center text-xs sm:text-sm py-3 px-2 border-b last:border-b-0 border-[#00FF88]/10 tabular-nums"
            >
              <div className="text-[#8BA393]">{row.label}</div>
              <div className="font-bold text-[#E6F4EA]">{row.me}</div>
              <div className="font-bold text-[#E6F4EA]">{row.opp}</div>
            </div>
          ))}
        </section>

        <div className="flex flex-col sm:flex-row gap-3">
          <button
            type="button"
            onClick={() => startBattle(result.difficulty)}
            className="flex-1 min-h-[46px] px-5 py-2.5 rounded-lg bg-[#00FF88] text-[#061009] text-sm font-bold flex items-center justify-center gap-2 hover:bg-[#33FFA0] transition-colors"
          >
            <RotateCcw className="w-4 h-4" aria-hidden="true" />
            <span>Revanche</span>
          </button>
          <button
            type="button"
            onClick={() => setPhase('lobby')}
            className="flex-1 min-h-[46px] px-5 py-2.5 rounded-lg border border-[#00FF88]/30 text-[#E6F4EA] text-sm font-semibold flex items-center justify-center gap-2 hover:bg-[#00FF88]/10 transition-colors"
          >
            <ArrowLeft className="w-4 h-4" aria-hidden="true" />
            <span>Escolher dificuldade</span>
          </button>
          <button
            type="button"
            onClick={onExitToDashboard}
            className="sm:w-auto min-h-[46px] px-5 py-2.5 rounded-lg border border-[#8BA393]/25 text-[#8BA393] text-sm font-medium hover:text-[#E6F4EA] hover:bg-[#0F1611] transition-colors"
          >
            Dashboard
          </button>
        </div>
      </div>
    );
  }

  // ================= CONTRA IA — PLAYING =================
  const myPct = Math.round((localIndex / totalCount) * 100);
  const oppPct = Math.round((opponent.completedCount / totalCount) * 100);

  return (
    <div className="flex flex-col gap-3 animate-fade-in">
      {tabHeader}
      <section className="cyber-card p-3 sm:p-4">
        <div className="flex items-center justify-between gap-2 pb-2.5 border-b border-[#00FF88]/12">
          <div className="flex items-center gap-2 text-xs font-bold text-[#E6F4EA] tabular-nums">
            <Timer className="w-4 h-4 text-[#00FF88]" aria-hidden="true" />
            <span>{formatDurationMs(elapsedMs)}</span>
          </div>
          <button
            type="button"
            onClick={handleAbandonBattle}
            aria-label="Sair da batalha"
            className="text-[11px] text-[#8BA393] hover:text-[#FF3B5C] inline-flex items-center gap-1 px-2 py-1 rounded min-h-[30px]"
          >
            <X className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Sair</span>
          </button>
        </div>

        <div className="mt-3 grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div>
            <div className="flex items-center justify-between text-xs mb-1 gap-2">
              <span className="font-bold text-[#00FF88] truncate">
                {social.nickname}
              </span>
              <span className="tabular-nums text-[#E6F4EA] shrink-0">
                {localIndex}/{totalCount} · {localScore} pts ·{' '}
                <span className="text-[#FF3B5C]">{localErrors} err</span>
              </span>
            </div>
            <div className="h-2 rounded-full bg-[#172119] overflow-hidden">
              <div
                className="h-full bg-[#00FF88] transition-[width] duration-300"
                style={{width: `${myPct}%`}}
              />
            </div>
          </div>

          <div>
            <div className="flex items-center justify-between text-xs mb-1 gap-2">
              <span className="font-bold text-[#FF3B5C] truncate">
                {opponent.name}
              </span>
              <span className="tabular-nums text-[#E6F4EA] shrink-0">
                {opponent.completedCount}/{totalCount} · {opponent.score} pts ·{' '}
                <span className="text-[#FF3B5C]">{opponent.errors} err</span>
              </span>
            </div>
            <div className="h-2 rounded-full bg-[#241418] overflow-hidden">
              <div
                className="h-full bg-[#FF3B5C] transition-[width] duration-300"
                style={{width: `${oppPct}%`}}
              />
            </div>
          </div>
        </div>
      </section>

      {currentChallenge && (
        <section className="bento-card-featured p-4 sm:p-5">
          <div className="flex items-center justify-between gap-2 text-[11px] text-[#00FF88] font-semibold">
            <span className="inline-flex items-center gap-1.5">
              <ShieldAlert className="w-3.5 h-3.5" aria-hidden="true" />
              <span>
                Desafio {localIndex + 1}/{totalCount} · {currentChallenge.category}
              </span>
            </span>
            <span className="text-[#8BA393] tabular-nums">
              +{BATTLE_SCORING.pointsPerChallenge} pts
            </span>
          </div>
          <p className="mt-2 text-sm sm:text-base font-bold text-[#E6F4EA] leading-snug">
            {currentChallenge.prompt}
          </p>
        </section>
      )}

      <div className="flex flex-col rounded-xl overflow-hidden border border-[#00FF88]/28 bg-[#060906]/97">
        <div className="min-h-[150px] max-h-[240px] overflow-y-auto px-3 py-2.5 space-y-1.5 text-[11.5px] sm:text-xs font-mono">
          {battleLog.map((item) => (
            <div
              key={item.id}
              className={`break-words whitespace-pre-wrap ${
                item.tone === 'ok'
                  ? 'text-[#00FF88]'
                  : item.tone === 'err'
                    ? 'text-[#FF3B5C]'
                    : item.tone === 'opp'
                      ? 'text-[#FBBF24]'
                      : 'text-[#38BDF8]'
              }`}
            >
              {item.text}
            </div>
          ))}
          <div ref={logEndRef} />
        </div>

        <form
          onSubmit={(e) => {
            e.preventDefault();
            handleSubmitCommand();
          }}
          className="border-t border-[#00FF88]/24 bg-[#090D09] px-2.5 sm:px-3 py-2 flex items-center gap-2"
        >
          <label
            htmlFor="battle-command-input"
            className="text-[12px] sm:text-[13px] font-semibold text-[#00FF88] whitespace-nowrap shrink-0"
          >
            $
          </label>
          <input
            ref={inputRef}
            id="battle-command-input"
            type="text"
            value={input}
            onChange={(e) => {
              setInput(e.target.value);
              setHistoryIndex(-1);
            }}
            onKeyDown={handleKeyDown}
            placeholder="digite um comando..."
            autoComplete="off"
            autoCorrect="off"
            autoCapitalize="none"
            spellCheck={false}
            className="w-full min-w-0 bg-transparent text-[13px] text-[#E6F4EA] placeholder:text-[#8BA393]/60 focus:outline-none min-h-[38px]"
          />
          <button
            type="submit"
            aria-label="Enviar comando na batalha"
            className="shrink-0 min-h-[40px] px-3 rounded-lg bg-[#00FF88] text-[#061009] font-semibold text-xs flex items-center gap-1.5 hover:bg-[#33FFA0] transition-colors"
          >
            <CornerDownLeft className="w-3.5 h-3.5" aria-hidden="true" />
            <span className="hidden sm:inline">Enviar</span>
          </button>
        </form>
      </div>
    </div>
  );
}
