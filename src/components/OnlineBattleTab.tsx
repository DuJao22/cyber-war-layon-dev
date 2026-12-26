import {useEffect, useRef, useState} from 'react';
import type {KeyboardEvent} from 'react';
import type {DataConnection} from 'peerjs';
import {
  AlertTriangle,
  ArrowLeft,
  Check,
  CheckCircle2,
  Copy,
  CornerDownLeft,
  Loader2,
  Lock,
  Plus,
  RefreshCw,
  RotateCcw,
  Share2,
  ShieldAlert,
  Swords,
  Timer,
  WifiOff,
  X,
} from 'lucide-react';
import {COMMAND_DOCS} from '../data/gameData';
import type {GameProgress} from '../types/game';
import {getAutocompleteMatches} from '../lib/commandEngine';
import {formatDurationMs, getRankForXp} from '../lib/storage';
import {
  drawBattleChallenges,
  normalizeBattleCommand,
} from '../lib/battle/challenges';
import {
  BATTLE_SCORING,
  BATTLE_TOTAL_CHALLENGES,
  ONLINE_BATTLE_XP,
  calculateBattleScore,
  determineBattleWinner,
  getOnlineBattleXpReward,
} from '../lib/battle/scoring';
import {
  PeerBattleSession,
  formatPeerError,
  isWebRTCSupported,
} from '../lib/battle/peerTransport';
import type {
  PeerErrorInfo,
  PeerIdentityPayload,
  PeerWireMessage,
} from '../lib/battle/peerTransport';
import {
  generateRoomCode,
  isValidConnectableCode,
  normalizeCodeInput,
} from '../lib/battle/socialStorage';
import type {FriendEntry, SocialState} from '../lib/battle/socialStorage';
import type {
  BattleChallenge,
  BattleMatchResult,
  BattlePlayerSnapshot,
} from '../lib/battle/types';

type OnlinePhase =
  | 'menu'
  | 'hosting'
  | 'connecting'
  | 'ready-lobby'
  | 'countdown'
  | 'playing'
  | 'finished';

interface BattleLogItem {
  id: string;
  tone: 'ok' | 'err' | 'info' | 'opp';
  text: string;
}

interface OnlineBattleTabProps {
  progress: GameProgress;
  social: SocialState;
  isOnline: boolean;
  pendingFriendChallenge: FriendEntry | null;
  onClearPendingFriendChallenge: () => void;
  onRegenerateOperatorCode: (newCode: string) => void;
  onFinishBattle: (result: BattleMatchResult) => void;
  onGoToFriends: () => void;
  onGoToAI: () => void;
}

async function copyText(text: string): Promise<boolean> {
  try {
    if (navigator.clipboard && navigator.clipboard.writeText) {
      await navigator.clipboard.writeText(text);
      return true;
    }
  } catch {
    // fallback
  }
  try {
    const el = document.createElement('textarea');
    el.value = text;
    el.style.position = 'fixed';
    el.style.opacity = '0';
    document.body.appendChild(el);
    el.select();
    const ok = document.execCommand('copy');
    document.body.removeChild(el);
    return ok;
  } catch {
    return false;
  }
}

export function OnlineBattleTab({
  progress,
  social,
  isOnline,
  pendingFriendChallenge,
  onClearPendingFriendChallenge,
  onRegenerateOperatorCode,
  onFinishBattle,
  onGoToFriends,
  onGoToAI,
}: OnlineBattleTabProps) {
  const rankInfo = getRankForXp(progress.xp);
  const localIdentity: PeerIdentityPayload = {
    nickname: social.nickname,
    rankName: rankInfo.current.name,
    operatorCode: social.operatorCode,
    role: 'guest',
  };

  const webrtcOk = isWebRTCSupported();

  const [phase, setPhase] = useState<OnlinePhase>('menu');
  const [roomCode, setRoomCode] = useState<string>('');
  const [joinCodeInput, setJoinCodeInput] = useState<string>('');
  const [lastTargetCode, setLastTargetCode] = useState<string>('');
  const [copiedRoom, setCopiedRoom] = useState(false);

  const [errorInfo, setErrorInfo] = useState<PeerErrorInfo | null>(null);
  const [statusNote, setStatusNote] = useState<string | null>(null);
  const [listeningOperator, setListeningOperator] = useState(false);

  const [incomingChallenge, setIncomingChallenge] = useState<{
    conn: DataConnection;
    identity: PeerIdentityPayload;
  } | null>(null);

  const [isHost, setIsHost] = useState(false);
  const [opponentIdentity, setOpponentIdentity] =
    useState<PeerIdentityPayload | null>(null);

  const [localReady, setLocalReady] = useState(false);
  const [opponentReady, setOpponentReady] = useState(false);

  const [countdown, setCountdown] = useState(3);
  const [challenges, setChallenges] = useState<BattleChallenge[]>([]);
  const [elapsedMs, setElapsedMs] = useState(0);

  const [localIndex, setLocalIndex] = useState(0);
  const [localErrors, setLocalErrors] = useState(0);
  const [localFinishedAtMs, setLocalFinishedAtMs] = useState<number | null>(null);
  const [opponentSnap, setOpponentSnap] = useState<BattlePlayerSnapshot>({
    id: 'remote',
    name: 'Oponente',
    isLocal: false,
    completedCount: 0,
    errors: 0,
    finishedAtMs: null,
    score: 0,
  });

  const [localRematchReady, setLocalRematchReady] = useState(false);
  const [opponentRematchReady, setOpponentRematchReady] = useState(false);
  const [opponentLeft, setOpponentLeft] = useState(false);

  const [result, setResult] = useState<BattleMatchResult | null>(null);
  const [battleLog, setBattleLog] = useState<BattleLogItem[]>([]);
  const [input, setInput] = useState('');
  const [cmdHistory, setCmdHistory] = useState<string[]>([]);
  const [historyIndex, setHistoryIndex] = useState(-1);

  const sessionRef = useRef<PeerBattleSession | null>(null);
  const phaseRef = useRef<OnlinePhase>('menu');
  const isHostRef = useRef(false);
  const localReadyRef = useRef(false);
  const oppReadyRef = useRef(false);
  const localRematchRef = useRef(false);
  const oppRematchRef = useRef(false);
  const localSnapRef = useRef<BattlePlayerSnapshot | null>(null);
  const oppSnapRef = useRef<BattlePlayerSnapshot>(opponentSnap);
  const oppIdentityRef = useRef<PeerIdentityPayload | null>(null);
  const challengesRef = useRef<BattleChallenge[]>([]);
  const startTimeRef = useRef<number>(0);
  const resultReportedRef = useRef(false);
  const inputRef = useRef<HTMLInputElement | null>(null);
  const logEndRef = useRef<HTMLDivElement | null>(null);
  const logCounterRef = useRef(1);

  phaseRef.current = phase;
  isHostRef.current = isHost;
  localReadyRef.current = localReady;
  oppReadyRef.current = opponentReady;
  localRematchRef.current = localRematchReady;
  oppRematchRef.current = opponentRematchReady;
  oppSnapRef.current = opponentSnap;
  oppIdentityRef.current = opponentIdentity;
  challengesRef.current = challenges;

  const pushLog = (tone: BattleLogItem['tone'], text: string) => {
    logCounterRef.current += 1;
    const id = `olog-${Date.now()}-${logCounterRef.current}`;
    setBattleLog((prev) => [...prev.slice(-24), {id, tone, text}]);
  };

  useEffect(() => {
    logEndRef.current?.scrollIntoView({behavior: 'auto', block: 'end'});
  }, [battleLog.length]);

  const finishMatchNow = (
    finalLocal: BattlePlayerSnapshot,
    finalOpponent: BattlePlayerSnapshot,
    forfeit = false
  ) => {
    if (resultReportedRef.current) return;
    resultReportedRef.current = true;
    sessionRef.current?.setInBattle(false);

    const winner = forfeit ? 'local' : determineBattleWinner(finalLocal, finalOpponent);
    const xpEarned = getOnlineBattleXpReward(winner, forfeit);
    const matchElapsed =
      finalLocal.finishedAtMs ?? Math.max(0, Date.now() - startTimeRef.current);
    const isNewBestTime =
      winner === 'local' &&
      !forfeit &&
      finalLocal.finishedAtMs !== null &&
      (progress.battleBestTimeMs === null ||
        finalLocal.finishedAtMs < progress.battleBestTimeMs);

    const matchResult: BattleMatchResult = {
      winner,
      mode: 'pvp',
      difficulty: 'operador',
      totalChallenges: challengesRef.current.length || BATTLE_TOTAL_CHALLENGES,
      elapsedMs: matchElapsed,
      local: finalLocal,
      opponent: finalOpponent,
      xpEarned,
      isNewBestTime,
      forfeit,
    };

    setLocalRematchReady(false);
    setOpponentRematchReady(false);
    setResult(matchResult);
    setPhase('finished');
    onFinishBattle(matchResult);
  };

  const beginSeededMatch = (seed: number, count: number) => {
    const drawn = drawBattleChallenges(seed, count);
    challengesRef.current = drawn;
    setChallenges(drawn);
    setLocalIndex(0);
    setLocalErrors(0);
    setLocalFinishedAtMs(null);
    setElapsedMs(0);
    setResult(null);
    setOpponentLeft(false);
    setLocalRematchReady(false);
    setOpponentRematchReady(false);
    setInput('');
    setCmdHistory([]);
    setHistoryIndex(-1);

    const freshLocal: BattlePlayerSnapshot = {
      id: social.operatorCode,
      name: social.nickname,
      isLocal: true,
      completedCount: 0,
      errors: 0,
      finishedAtMs: null,
      score: 0,
    };
    const freshOpp: BattlePlayerSnapshot = {
      id: oppIdentityRef.current?.operatorCode ?? 'remote',
      name: oppIdentityRef.current?.nickname ?? 'Oponente',
      isLocal: false,
      completedCount: 0,
      errors: 0,
      finishedAtMs: null,
      score: 0,
    };
    localSnapRef.current = freshLocal;
    oppSnapRef.current = freshOpp;
    setOpponentSnap(freshOpp);
    resultReportedRef.current = false;

    setBattleLog([
      {
        id: `ostart-${seed}`,
        tone: 'info',
        text: 'Batalha online iniciada! Mesma sequência de 8 desafios para os dois.',
      },
    ]);
    sessionRef.current?.setInBattle(true);
    setCountdown(3);
    setPhase('countdown');
  };

  const maybeStartAsHost = (myReady: boolean, theirReady: boolean) => {
    if (!isHostRef.current || !myReady || !theirReady) return;
    if (phaseRef.current !== 'ready-lobby' && phaseRef.current !== 'finished') return;
    const seed = (Date.now() ^ Math.floor(Math.random() * 1_000_000)) >>> 0;
    sessionRef.current?.send({
      type: 'start',
      seed,
      totalChallenges: BATTLE_TOTAL_CHALLENGES,
    });
    beginSeededMatch(seed, BATTLE_TOTAL_CHALLENGES);
  };

  const handleWireMessage = (msg: PeerWireMessage) => {
    if (msg.type === 'ready') {
      setOpponentReady(msg.ready);
      oppReadyRef.current = msg.ready;
      maybeStartAsHost(localReadyRef.current, msg.ready);
      return;
    }

    if (msg.type === 'start') {
      beginSeededMatch(msg.seed, msg.totalChallenges);
      return;
    }

    if (msg.type === 'progress') {
      oppSnapRef.current = msg.snapshot;
      setOpponentSnap(msg.snapshot);
      pushLog(
        'opp',
        `${msg.snapshot.name} avançou para ${msg.snapshot.completedCount}/${challengesRef.current.length}.`
      );
      return;
    }

    if (msg.type === 'error_step') {
      oppSnapRef.current = msg.snapshot;
      setOpponentSnap(msg.snapshot);
      pushLog('opp', `${msg.snapshot.name} errou um comando (-25 pts).`);
      return;
    }

    if (msg.type === 'finish') {
      oppSnapRef.current = msg.snapshot;
      setOpponentSnap(msg.snapshot);
      pushLog(
        'opp',
        `${msg.snapshot.name} finalizou em ${formatDurationMs(
          msg.snapshot.finishedAtMs ?? 0
        )}!`
      );
      if (localSnapRef.current?.finishedAtMs !== null && localSnapRef.current) {
        finishMatchNow(localSnapRef.current, msg.snapshot, false);
      }
      return;
    }

    if (msg.type === 'rematch_ready') {
      setOpponentRematchReady(msg.ready);
      oppRematchRef.current = msg.ready;
      if (isHostRef.current && localRematchRef.current && msg.ready) {
        const seed = (Date.now() ^ Math.floor(Math.random() * 1_000_000)) >>> 0;
        sessionRef.current?.send({
          type: 'start',
          seed,
          totalChallenges: BATTLE_TOTAL_CHALLENGES,
        });
        beginSeededMatch(seed, BATTLE_TOTAL_CHALLENGES);
      }
      return;
    }

    if (msg.type === 'leave') {
      setOpponentLeft(true);
      if (phaseRef.current === 'playing' || phaseRef.current === 'countdown') {
        const fallbackLocal = localSnapRef.current ?? {
          id: social.operatorCode,
          name: social.nickname,
          isLocal: true,
          completedCount: 0,
          errors: 0,
          finishedAtMs: null,
          score: 0,
        };
        finishMatchNow(fallbackLocal, oppSnapRef.current, true);
      } else {
        setStatusNote('O oponente saiu da sala.');
        setPhase('menu');
        setOpponentIdentity(null);
      }
    }
  };

  const handleRemoteDisconnect = () => {
    setOpponentLeft(true);
    if (phaseRef.current === 'playing' || phaseRef.current === 'countdown') {
      const fallbackLocal = localSnapRef.current ?? {
        id: social.operatorCode,
        name: social.nickname,
        isLocal: true,
        completedCount: 0,
        errors: 0,
        finishedAtMs: null,
        score: 0,
      };
      finishMatchNow(fallbackLocal, oppSnapRef.current, true);
    } else if (phaseRef.current === 'ready-lobby') {
      setErrorInfo(formatPeerError('disconnected'));
      setOpponentIdentity(null);
      setLocalReady(false);
      setOpponentReady(false);
      setPhase('menu');
    }
  };

  const ensureSession = () => {
    if (!sessionRef.current) {
      sessionRef.current = new PeerBattleSession({});
    }
    sessionRef.current.setCallbacks({
      onRegistered: (activeCode, _peerId, regenerated) => {
        if (regenerated && activeCode.startsWith('CW-')) {
          onRegenerateOperatorCode(activeCode);
        }
        if (phaseRef.current === 'hosting') {
          setRoomCode(activeCode);
          setStatusNote('Sala pronta! Envie o código abaixo para seu amigo.');
        } else {
          setListeningOperator(true);
        }
      },
      onIncomingConnection: (conn, identity) => {
        setIncomingChallenge({conn, identity});
        setErrorInfo(null);
      },
      onConnected: (identity, hostRole) => {
        setIncomingChallenge(null);
        setErrorInfo(null);
        setStatusNote(null);
        setIsHost(hostRole);
        isHostRef.current = hostRole;
        setOpponentIdentity(identity);
        oppIdentityRef.current = identity;
        setOpponentSnap({
          id: identity.operatorCode,
          name: identity.nickname,
          isLocal: false,
          completedCount: 0,
          errors: 0,
          finishedAtMs: null,
          score: 0,
        });
        setLocalReady(false);
        setOpponentReady(false);
        localReadyRef.current = false;
        oppReadyRef.current = false;
        setOpponentLeft(false);
        setPhase('ready-lobby');
      },
      onMessage: handleWireMessage,
      onDisconnected: () => handleRemoteDisconnect(),
      onError: (err) => {
        setErrorInfo(err);
        if (
          err.kind === 'peer-unavailable' ||
          err.kind === 'timeout' ||
          err.kind === 'busy' ||
          err.kind === 'invalid-code' ||
          err.kind === 'no-webrtc'
        ) {
          if (phaseRef.current === 'connecting') {
            setPhase('menu');
          }
        }
      },
    });
    return sessionRef.current;
  };

  // Start listening on operator code while online in the Online tab menu
  useEffect(() => {
    if (!isOnline || !webrtcOk) return;
    const session = ensureSession();
    if (phase === 'menu' && !session.hasActiveConnection && !listeningOperator) {
      session.register(
        social.operatorCode,
        'operator',
        {...localIdentity, role: 'host'},
        'ask'
      );
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isOnline, webrtcOk, phase]);

  // Clean up PeerJS session on unmount
  useEffect(() => {
    return () => {
      sessionRef.current?.send({type: 'leave'});
      sessionRef.current?.destroy();
      sessionRef.current = null;
    };
  }, []);

  // Trigger direct challenge when user clicks "Desafiar" on a saved Friend
  useEffect(() => {
    if (!pendingFriendChallenge) return;
    const target = pendingFriendChallenge.code;
    onClearPendingFriendChallenge();
    if (!isOnline) {
      setErrorInfo(
        formatPeerError(
          'network',
          'Você está offline. Conecte-se à internet para desafiar amigos.'
        )
      );
      return;
    }
    handleJoinCode(target, pendingFriendChallenge.name);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pendingFriendChallenge]);

  // Synchronized countdown timer
  useEffect(() => {
    if (phase !== 'countdown') return;
    if (countdown <= 0) {
      startTimeRef.current = Date.now();
      setPhase('playing');
      window.setTimeout(() => inputRef.current?.focus(), 60);
      return;
    }
    const timer = window.setTimeout(() => setCountdown((c) => c - 1), 800);
    return () => window.clearTimeout(timer);
  }, [phase, countdown]);

  // Live timer during playing
  useEffect(() => {
    if (phase !== 'playing' || localFinishedAtMs !== null) return;
    const id = window.setInterval(() => {
      setElapsedMs(Date.now() - startTimeRef.current);
    }, 100);
    return () => window.clearInterval(id);
  }, [phase, localFinishedAtMs]);

  const handleCreateRoom = () => {
    setErrorInfo(null);
    if (!isOnline) {
      setErrorInfo(
        formatPeerError('network', 'Você está offline no momento.')
      );
      return;
    }
    if (!webrtcOk) {
      setErrorInfo(formatPeerError('no-webrtc'));
      return;
    }
    const newCode = generateRoomCode();
    setRoomCode(newCode);
    setListeningOperator(false);
    setStatusNote('Registrando sala no servidor público PeerJS...');
    setPhase('hosting');

    const session = ensureSession();
    session.register(
      newCode,
      'room',
      {...localIdentity, role: 'host', roomCode: newCode},
      'auto-accept'
    );
  };

  const handleJoinCode = (rawTarget: string, label?: string) => {
    setErrorInfo(null);
    if (!isOnline) {
      setErrorInfo(
        formatPeerError('network', 'Você está offline no momento.')
      );
      return;
    }
    if (!webrtcOk) {
      setErrorInfo(formatPeerError('no-webrtc'));
      return;
    }
    const normalized = normalizeCodeInput(rawTarget);
    if (!isValidConnectableCode(normalized)) {
      setErrorInfo(formatPeerError('invalid-code'));
      return;
    }
    if (normalized === social.operatorCode) {
      setErrorInfo(
        formatPeerError('invalid-code', 'Você não pode entrar no próprio código.')
      );
      return;
    }
    setLastTargetCode(normalized);
    setStatusNote(
      `Conectando a ${label ? `${label} (${normalized})` : normalized}... aguardando resposta (até 15s).`
    );
    setPhase('connecting');

    const session = ensureSession();
    session.connectToCode(normalized, {...localIdentity, role: 'guest'});
  };

  const handleCancelConnection = () => {
    sessionRef.current?.closeConnection();
    setStatusNote(null);
    setErrorInfo(null);
    setPhase('menu');
    setListeningOperator(false);
  };

  const handleToggleReady = () => {
    const next = !localReady;
    setLocalReady(next);
    localReadyRef.current = next;
    sessionRef.current?.send({type: 'ready', ready: next});
    maybeStartAsHost(next, oppReadyRef.current);
  };

  const handleLeaveRoom = () => {
    sessionRef.current?.send({type: 'leave'});
    sessionRef.current?.closeConnection();
    setOpponentIdentity(null);
    setLocalReady(false);
    setOpponentReady(false);
    setLocalRematchReady(false);
    setOpponentRematchReady(false);
    setResult(null);
    setStatusNote(null);
    setErrorInfo(null);
    setPhase('menu');
    setListeningOperator(false);
  };

  const handleRequestRematch = () => {
    const next = !localRematchReady;
    setLocalRematchReady(next);
    localRematchRef.current = next;
    sessionRef.current?.send({type: 'rematch_ready', ready: next});
    if (isHostRef.current && next && oppRematchRef.current) {
      const seed = (Date.now() ^ Math.floor(Math.random() * 1_000_000)) >>> 0;
      sessionRef.current?.send({
        type: 'start',
        seed,
        totalChallenges: BATTLE_TOTAL_CHALLENGES,
      });
      beginSeededMatch(seed, BATTLE_TOTAL_CHALLENGES);
    }
  };

  const handleAcceptIncoming = () => {
    if (!incomingChallenge) return;
    const session = ensureSession();
    session.acceptIncoming(
      incomingChallenge.conn,
      {...localIdentity, role: 'host'},
      incomingChallenge.identity
    );
  };

  const handleDeclineIncoming = () => {
    if (!incomingChallenge) return;
    sessionRef.current?.declineIncoming(incomingChallenge.conn);
    setIncomingChallenge(null);
  };

  const handleCopyRoom = async () => {
    if (!roomCode) return;
    const ok = await copyText(roomCode);
    if (ok) {
      setCopiedRoom(true);
      window.setTimeout(() => setCopiedRoom(false), 2000);
    }
  };

  const handleShareRoom = async () => {
    if (!roomCode) return;
    const text = `Batalha online no CYBER WAR! Entre com o código da sala: ${roomCode}`;
    if (typeof navigator !== 'undefined' && typeof navigator.share === 'function') {
      try {
        await navigator.share({title: 'CYBER WAR — Sala Online', text});
        return;
      } catch {
        // fallback to copy
      }
    }
    await handleCopyRoom();
  };

  const currentChallenge = challenges[localIndex] ?? null;
  const totalCount = challenges.length || BATTLE_TOTAL_CHALLENGES;
  const localScore = calculateBattleScore(
    localIndex,
    localErrors,
    totalCount,
    localFinishedAtMs
  );

  const handleSubmitCommand = () => {
    if (phase !== 'playing' || !currentChallenge || localFinishedAtMs !== null) {
      return;
    }
    const raw = input.trim();
    if (!raw) return;

    const normalized = normalizeBattleCommand(raw);
    setCmdHistory((prev) => [...prev.slice(-20), raw]);
    setHistoryIndex(-1);
    setInput('');

    if (normalized === 'help') {
      pushLog('info', `Comandos: ${COMMAND_DOCS.map((d) => d.cmd).join(', ')}`);
      inputRef.current?.focus();
      return;
    }

    if (normalized === currentChallenge.expectedCommand.toLowerCase()) {
      const nextCount = localIndex + 1;
      const nowElapsed = Date.now() - startTimeRef.current;

      if (nextCount >= totalCount) {
        const finalLocal: BattlePlayerSnapshot = {
          id: social.operatorCode,
          name: social.nickname,
          isLocal: true,
          completedCount: nextCount,
          errors: localErrors,
          finishedAtMs: nowElapsed,
          score: calculateBattleScore(nextCount, localErrors, totalCount, nowElapsed),
          lastActionText: 'finalizou!',
        };
        localSnapRef.current = finalLocal;
        setLocalIndex(nextCount);
        setLocalFinishedAtMs(nowElapsed);
        setElapsedMs(nowElapsed);
        sessionRef.current?.send({type: 'finish', snapshot: finalLocal});
        pushLog('ok', `✔ ${raw} — Você finalizou em ${formatDurationMs(nowElapsed)}!`);

        if (oppSnapRef.current.finishedAtMs !== null) {
          finishMatchNow(finalLocal, oppSnapRef.current, false);
        }
      } else {
        const updated: BattlePlayerSnapshot = {
          id: social.operatorCode,
          name: social.nickname,
          isLocal: true,
          completedCount: nextCount,
          errors: localErrors,
          finishedAtMs: null,
          score: calculateBattleScore(nextCount, localErrors, totalCount, null),
        };
        localSnapRef.current = updated;
        setLocalIndex(nextCount);
        sessionRef.current?.send({type: 'progress', snapshot: updated});
        pushLog('ok', `✔ ${raw} — Desafio ${nextCount}/${totalCount} concluído!`);
      }
    } else {
      const nextErrors = localErrors + 1;
      setLocalErrors(nextErrors);
      const updated: BattlePlayerSnapshot = {
        id: social.operatorCode,
        name: social.nickname,
        isLocal: true,
        completedCount: localIndex,
        errors: nextErrors,
        finishedAtMs: null,
        score: calculateBattleScore(localIndex, nextErrors, totalCount, null),
      };
      localSnapRef.current = updated;
      sessionRef.current?.send({type: 'error_step', snapshot: updated});
      pushLog(
        'err',
        `✕ "${raw}" incorreto (-${BATTLE_SCORING.errorPenalty} pts). Digite "help" se precisar.`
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
      if (matches.length === 1) setInput(matches[0]);
      else if (matches.length > 1) {
        const idx = matches.findIndex((m) => m.toLowerCase() === input.toLowerCase());
        setInput(matches[(idx + 1) % matches.length]);
      }
    }
  };

  // ================= COMMON PRIVACY & INCOMING CHALLENGE =================
  const privacyBanner = (
    <div className="text-[11px] leading-snug text-[#B8D4C2] border border-[#38BDF8]/25 bg-[#0C141C]/80 rounded-lg px-3 py-2 flex items-start gap-2">
      <Lock className="w-3.5 h-3.5 text-[#38BDF8] shrink-0 mt-0.5" aria-hidden="true" />
      <span>
        Privacidade: nenhum dado pessoal além do apelido digitado é enviado. Conexão
        direta entre os aparelhos (WebRTC/PeerJS), tudo fictício/simulado.
      </span>
    </div>
  );

  const incomingBanner = incomingChallenge && (
    <div className="bento-card-amber p-4 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
      <div className="min-w-0">
        <div className="text-xs font-bold text-[#FBBF24]">
          Desafio recebido!
        </div>
        <div className="text-sm font-bold text-[#E6F4EA] mt-0.5 truncate">
          {incomingChallenge.identity.nickname}{' '}
          <span className="text-xs font-normal text-[#8BA393]">
            ({incomingChallenge.identity.rankName})
          </span>
        </div>
      </div>
      <div className="flex items-center gap-2 shrink-0">
        <button
          type="button"
          onClick={handleAcceptIncoming}
          className="flex-1 sm:flex-initial min-h-[40px] px-4 rounded-lg bg-[#00FF88] text-[#061009] text-xs font-bold hover:bg-[#33FFA0]"
        >
          Aceitar
        </button>
        <button
          type="button"
          onClick={handleDeclineIncoming}
          className="flex-1 sm:flex-initial min-h-[40px] px-4 rounded-lg border border-[#FF3B5C]/40 text-[#FF3B5C] text-xs font-semibold hover:bg-[#FF3B5C]/12"
        >
          Recusar
        </button>
      </div>
    </div>
  );

  // ================= OFFLINE / NO WEBRTC =================
  if (!isOnline) {
    return (
      <div className="flex flex-col gap-4 animate-fade-in">
        {privacyBanner}
        <section className="bento-card-amber p-6 text-center">
          <WifiOff className="w-8 h-8 text-[#FBBF24] mx-auto" aria-hidden="true" />
          <h2 className="mt-3 text-lg font-bold text-[#E6F4EA]">
            Você está sem internet
          </h2>
          <p className="mt-1.5 text-xs sm:text-sm text-[#8BA393] max-w-md mx-auto">
            A Batalha Online precisa de internet para conectar os dois aparelhos. Suas
            15 missões, o Tutorial e a Batalha contra IA continuam funcionando offline!
          </p>
          <button
            type="button"
            onClick={onGoToAI}
            className="mt-4 min-h-[44px] px-5 py-2.5 rounded-lg bg-[#00FF88] text-[#061009] text-xs sm:text-sm font-bold hover:bg-[#33FFA0]"
          >
            Jogar contra IA offline
          </button>
        </section>
      </div>
    );
  }

  if (!webrtcOk) {
    return (
      <div className="flex flex-col gap-4 animate-fade-in">
        {privacyBanner}
        <section className="bento-card-red p-6 text-center">
          <AlertTriangle className="w-8 h-8 text-[#FF3B5C] mx-auto" aria-hidden="true" />
          <h2 className="mt-3 text-lg font-bold text-[#E6F4EA]">
            Navegador sem suporte a WebRTC
          </h2>
          <p className="mt-1.5 text-xs sm:text-sm text-[#8BA393] max-w-md mx-auto">
            {formatPeerError('no-webrtc').message}
          </p>
          <button
            type="button"
            onClick={onGoToAI}
            className="mt-4 min-h-[44px] px-5 py-2.5 rounded-lg bg-[#00FF88] text-[#061009] text-xs sm:text-sm font-bold hover:bg-[#33FFA0]"
          >
            Jogar contra IA
          </button>
        </section>
      </div>
    );
  }

  // ================= MENU =================
  if (phase === 'menu') {
    return (
      <div className="flex flex-col gap-4 animate-fade-in">
        {privacyBanner}
        {incomingBanner}

        {errorInfo && (
          <div className="rounded-xl border border-[#FF3B5C]/40 bg-[#FF3B5C]/10 p-3.5 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2.5 text-xs text-[#E6F4EA]">
            <div className="flex items-start gap-2">
              <AlertTriangle
                className="w-4 h-4 text-[#FF3B5C] shrink-0 mt-0.5"
                aria-hidden="true"
              />
              <span>{errorInfo.message}</span>
            </div>
            {lastTargetCode &&
              (errorInfo.kind === 'timeout' ||
                errorInfo.kind === 'peer-unavailable') && (
                <button
                  type="button"
                  onClick={() => handleJoinCode(lastTargetCode)}
                  className="shrink-0 min-h-[36px] px-3 rounded-lg bg-[#FF3B5C] text-white font-semibold inline-flex items-center justify-center gap-1.5 hover:bg-[#FF5773]"
                >
                  <RefreshCw className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Tentar de novo</span>
                </button>
              )}
          </div>
        )}

        {statusNote && !errorInfo && (
          <div className="text-xs text-[#38BDF8] border border-[#38BDF8]/30 bg-[#38BDF8]/10 rounded-lg px-3 py-2">
            {statusNote}
          </div>
        )}

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-stretch">
          {/* Create Room */}
          <section className="lg:col-span-6 bento-card p-5 flex flex-col justify-between gap-4">
            <div>
              <div className="text-[11px] font-semibold text-[#00FF88]">
                Você hospeda · sem backend
              </div>
              <h2 className="text-base font-bold text-[#E6F4EA] mt-1">
                Criar sala de batalha
              </h2>
              <p className="text-xs text-[#8BA393] mt-1.5 leading-relaxed">
                Gera um código curto <span className="text-[#E6F4EA]">RM-XXXXXX</span>{' '}
                para enviar ao seu amigo. Os dois recebem a mesma sequência de 8
                desafios.
              </p>
              <div className="mt-3 text-[11px] text-[#B8D4C2] space-y-1">
                <div>• Vitória online: +{ONLINE_BATTLE_XP.win} XP</div>
                <div>• Vitória por desistência: +{ONLINE_BATTLE_XP.forfeitWin} XP</div>
                <div>• Empate: +{ONLINE_BATTLE_XP.draw} XP · Derrota: +{ONLINE_BATTLE_XP.loss} XP</div>
              </div>
            </div>
            <button
              type="button"
              onClick={handleCreateRoom}
              className="w-full min-h-[46px] px-4 py-2.5 rounded-lg bg-[#00FF88] text-[#061009] text-sm font-bold flex items-center justify-center gap-2 hover:bg-[#33FFA0] transition-colors"
            >
              <Plus className="w-4 h-4" aria-hidden="true" />
              <span>Criar sala</span>
            </button>
          </section>

          {/* Join with Code */}
          <section className="lg:col-span-6 bento-card p-5 flex flex-col justify-between gap-4">
            <div>
              <div className="text-[11px] font-semibold text-[#38BDF8]">
                Entrar ou desafiar
              </div>
              <h2 className="text-base font-bold text-[#E6F4EA] mt-1">
                Entrar com código
              </h2>
              <p className="text-xs text-[#8BA393] mt-1.5 leading-relaxed">
                Cole o código da sala (<span className="text-[#E6F4EA]">RM-XXXXXX</span>)
                ou o código de operador de um amigo (
                <span className="text-[#E6F4EA]">CW-XXXXXX</span>).
              </p>
              <div className="mt-3 flex flex-col sm:flex-row gap-2">
                <input
                  type="text"
                  value={joinCodeInput}
                  onChange={(e) => {
                    setJoinCodeInput(e.target.value);
                    setErrorInfo(null);
                  }}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') handleJoinCode(joinCodeInput);
                  }}
                  placeholder="RM-XXXXXX ou CW-XXXXXX"
                  autoCapitalize="characters"
                  autoCorrect="off"
                  spellCheck={false}
                  className="flex-1 min-w-0 min-h-[44px] px-3 rounded-lg border border-[#38BDF8]/30 bg-[#060906] text-xs sm:text-sm text-[#E6F4EA] placeholder:text-[#8BA393]/60 uppercase focus:outline-none focus:ring-2 focus:ring-[#38BDF8]/60"
                />
                <button
                  type="button"
                  onClick={() => handleJoinCode(joinCodeInput)}
                  className="shrink-0 min-h-[44px] px-4 rounded-lg bg-[#38BDF8] text-[#061009] text-xs sm:text-sm font-bold inline-flex items-center justify-center gap-1.5 hover:bg-[#5CCAFA] transition-colors"
                >
                  <Swords className="w-4 h-4" aria-hidden="true" />
                  <span>Conectar</span>
                </button>
              </div>
            </div>

            <div className="pt-3 border-t border-[#00FF88]/12 flex items-center justify-between gap-2 text-xs">
              <span className="text-[#8BA393] truncate">
                Seu código:{' '}
                <strong className="text-[#00FF88]">{social.operatorCode}</strong>
              </span>
              <button
                type="button"
                onClick={onGoToFriends}
                className="text-[#00FF88] font-semibold hover:underline whitespace-nowrap"
              >
                Abrir Amigos
              </button>
            </div>
          </section>
        </div>
      </div>
    );
  }

  // ================= HOSTING / CONNECTING =================
  if (phase === 'hosting' || phase === 'connecting') {
    return (
      <div className="flex flex-col gap-4 animate-fade-in">
        {privacyBanner}
        <section className="cyber-card p-6 text-center">
          <Loader2
            className="w-8 h-8 text-[#00FF88] animate-spin mx-auto"
            aria-hidden="true"
          />
          <h2 className="mt-3 text-lg font-bold text-[#E6F4EA]">
            {phase === 'hosting'
              ? 'Aguardando amigo entrar na sala...'
              : 'Conectando ao oponente...'}
          </h2>
          {statusNote && (
            <p className="mt-1.5 text-xs text-[#8BA393] max-w-md mx-auto">
              {statusNote}
            </p>
          )}

          {phase === 'hosting' && roomCode && (
            <div className="mt-5 max-w-xs mx-auto">
              <div className="rounded-xl border border-[#00FF88]/40 bg-[#09120B] p-4">
                <div className="text-[10.5px] text-[#8BA393] mb-1">
                  Código da sala
                </div>
                <div className="text-3xl font-extrabold tracking-widest text-[#00FF88] select-all">
                  {roomCode}
                </div>
              </div>
              <div className="mt-3 grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={handleCopyRoom}
                  className="min-h-[42px] px-3 rounded-lg bg-[#00FF88] text-[#061009] text-xs font-bold flex items-center justify-center gap-1.5 hover:bg-[#33FFA0]"
                >
                  {copiedRoom ? (
                    <>
                      <Check className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>Copiado!</span>
                    </>
                  ) : (
                    <>
                      <Copy className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>Copiar</span>
                    </>
                  )}
                </button>
                <button
                  type="button"
                  onClick={handleShareRoom}
                  className="min-h-[42px] px-3 rounded-lg border border-[#00FF88]/35 text-[#00FF88] text-xs font-semibold flex items-center justify-center gap-1.5 hover:bg-[#00FF88]/10"
                >
                  <Share2 className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Compartilhar</span>
                </button>
              </div>
            </div>
          )}

          <button
            type="button"
            onClick={handleCancelConnection}
            className="mt-5 min-h-[40px] px-4 rounded-lg border border-[#8BA393]/30 text-[#8BA393] text-xs font-medium hover:text-[#E6F4EA]"
          >
            Cancelar
          </button>
        </section>
      </div>
    );
  }

  // ================= READY LOBBY =================
  if (phase === 'ready-lobby') {
    return (
      <div className="flex flex-col gap-4 animate-fade-in">
        {privacyBanner}
        <section className="bento-card p-5 sm:p-6">
          <div className="flex items-center justify-between gap-2 text-xs text-[#00FF88] font-semibold">
            <span>Conectado via WebRTC P2P</span>
            <button
              type="button"
              onClick={handleLeaveRoom}
              className="text-[#8BA393] hover:text-[#FF3B5C] inline-flex items-center gap-1"
            >
              <X className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Sair</span>
            </button>
          </div>

          <div className="mt-4 grid grid-cols-1 sm:grid-cols-2 gap-3">
            {/* Local Player Card */}
            <div className="rounded-xl border border-[#00FF88]/30 bg-[#0A130C] p-4">
              <div className="text-[11px] text-[#8BA393]">Você</div>
              <div className="text-lg font-bold text-[#E6F4EA] mt-0.5 truncate">
                {social.nickname}
              </div>
              <div className="text-xs text-[#00FF88] mt-0.5">
                {rankInfo.current.name}
              </div>
              <div className="mt-3 text-xs font-semibold flex items-center gap-1.5">
                {localReady ? (
                  <>
                    <CheckCircle2
                      className="w-4 h-4 text-[#00FF88]"
                      aria-hidden="true"
                    />
                    <span className="text-[#00FF88]">Pronto!</span>
                  </>
                ) : (
                  <span className="text-[#8BA393]">Aguardando confirmação</span>
                )}
              </div>
            </div>

            {/* Remote Player Card */}
            <div className="rounded-xl border border-[#FF3B5C]/30 bg-[#150D0F] p-4">
              <div className="text-[11px] text-[#8BA393]">Oponente</div>
              <div className="text-lg font-bold text-[#E6F4EA] mt-0.5 truncate">
                {opponentIdentity?.nickname ?? 'Oponente'}
              </div>
              <div className="text-xs text-[#FF3B5C] mt-0.5">
                {opponentIdentity?.rankName ?? '—'}
              </div>
              <div className="mt-3 text-xs font-semibold flex items-center gap-1.5">
                {opponentReady ? (
                  <>
                    <CheckCircle2
                      className="w-4 h-4 text-[#00FF88]"
                      aria-hidden="true"
                    />
                    <span className="text-[#00FF88]">Pronto!</span>
                  </>
                ) : (
                  <span className="text-[#8BA393]">Aguardando confirmação</span>
                )}
              </div>
            </div>
          </div>

          <button
            type="button"
            onClick={handleToggleReady}
            className={`mt-5 w-full min-h-[48px] px-5 py-3 rounded-lg text-sm font-bold flex items-center justify-center gap-2 transition-colors ${
              localReady
                ? 'border border-[#00FF88]/40 bg-[#00FF88]/12 text-[#00FF88]'
                : 'bg-[#00FF88] text-[#061009] hover:bg-[#33FFA0]'
            }`}
          >
            <CheckCircle2 className="w-4 h-4" aria-hidden="true" />
            <span>
              {localReady
                ? 'Estou pronto! (aguardando oponente)'
                : 'Estou pronto'}
            </span>
          </button>
        </section>
      </div>
    );
  }

  // ================= COUNTDOWN =================
  if (phase === 'countdown') {
    return (
      <div className="cyber-card min-h-[340px] flex flex-col items-center justify-center p-8 text-center animate-fade-in">
        <div className="text-xs text-[#8BA393]">
          {social.nickname} vs {opponentIdentity?.nickname ?? 'Oponente'}
        </div>
        <div
          key={countdown}
          className="mt-4 text-7xl sm:text-8xl font-extrabold text-[#00FF88] tabular-nums animate-fade-in"
        >
          {countdown > 0 ? countdown : 'VAI!'}
        </div>
        <p className="mt-4 text-xs sm:text-sm text-[#B8D4C2] max-w-sm">
          Modo treino: mesma sequência de 8 desafios para os dois. Digite os comandos!
        </p>
      </div>
    );
  }

  // ================= FINISHED =================
  if (phase === 'finished' && result) {
    const winTitle = result.forfeit
      ? 'Vitória por desistência!'
      : result.winner === 'local'
        ? 'Vitória!'
        : result.winner === 'draw'
          ? 'Empate!'
          : 'Derrota!';
    const winColor =
      result.winner === 'local'
        ? 'text-[#00FF88]'
        : result.winner === 'draw'
          ? 'text-[#FBBF24]'
          : 'text-[#FF3B5C]';
    const cardStyle =
      result.winner === 'local'
        ? 'bento-card-featured'
        : result.winner === 'draw'
          ? 'bento-card-amber'
          : 'bento-card-red';

    return (
      <div className="flex flex-col gap-4 animate-fade-in">
        <section className={`${cardStyle} p-6 text-center`}>
          <div className="text-xs text-[#8BA393]">
            Resultado Online · {result.opponent.name}
          </div>
          <h2 className={`mt-2 text-3xl sm:text-4xl font-extrabold ${winColor}`}>
            {winTitle}
          </h2>
          {result.forfeit && (
            <p className="mt-1 text-xs text-[#B8D4C2]">
              O oponente desconectou no meio da batalha.
            </p>
          )}
          <div className="mt-2 text-sm font-bold text-[#00FF88] tabular-nums">
            +{result.xpEarned} XP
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
                  : 'Desconectado',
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
          {!opponentLeft && (
            <button
              type="button"
              onClick={handleRequestRematch}
              className={`flex-1 min-h-[46px] px-5 py-2.5 rounded-lg text-sm font-bold flex items-center justify-center gap-2 transition-colors ${
                localRematchReady
                  ? 'border border-[#00FF88]/45 bg-[#00FF88]/12 text-[#00FF88]'
                  : 'bg-[#00FF88] text-[#061009] hover:bg-[#33FFA0]'
              }`}
            >
              <RotateCcw className="w-4 h-4" aria-hidden="true" />
              <span>
                {localRematchReady
                  ? opponentRematchReady
                    ? 'Iniciando revanche...'
                    : 'Revanche pedida (aguardando amigo)'
                  : opponentRematchReady
                    ? 'Aceitar revanche!'
                    : 'Revanche'}
              </span>
            </button>
          )}
          <button
            type="button"
            onClick={handleLeaveRoom}
            className="flex-1 min-h-[46px] px-5 py-2.5 rounded-lg border border-[#00FF88]/30 text-[#E6F4EA] text-sm font-semibold flex items-center justify-center gap-2 hover:bg-[#00FF88]/10"
          >
            <ArrowLeft className="w-4 h-4" aria-hidden="true" />
            <span>Sair da sala</span>
          </button>
        </div>
      </div>
    );
  }

  // ================= PLAYING =================
  const myPct = Math.round((localIndex / totalCount) * 100);
  const oppPct = Math.round((opponentSnap.completedCount / totalCount) * 100);

  return (
    <div className="flex flex-col gap-3 animate-fade-in">
      <section className="cyber-card p-3 sm:p-4">
        <div className="flex items-center justify-between gap-2 pb-2.5 border-b border-[#00FF88]/12">
          <div className="flex items-center gap-2 text-xs font-bold text-[#E6F4EA] tabular-nums">
            <Timer className="w-4 h-4 text-[#00FF88]" aria-hidden="true" />
            <span>{formatDurationMs(elapsedMs)}</span>
          </div>
          <button
            type="button"
            onClick={handleLeaveRoom}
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
                {opponentSnap.name}
              </span>
              <span className="tabular-nums text-[#E6F4EA] shrink-0">
                {opponentSnap.completedCount}/{totalCount} · {opponentSnap.score} pts ·{' '}
                <span className="text-[#FF3B5C]">{opponentSnap.errors} err</span>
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

      {localFinishedAtMs !== null ? (
        <section className="bento-card-featured p-5 text-center">
          <Loader2
            className="w-6 h-6 text-[#00FF88] animate-spin mx-auto"
            aria-hidden="true"
          />
          <div className="mt-2 text-sm font-bold text-[#E6F4EA]">
            Você terminou em {formatDurationMs(localFinishedAtMs)}!
          </div>
          <p className="text-xs text-[#8BA393] mt-1">
            Aguardando {opponentSnap.name} finalizar para revelar o vencedor nos dois
            aparelhos...
          </p>
        </section>
      ) : (
        currentChallenge && (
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
        )
      )}

      <div className="flex flex-col rounded-xl overflow-hidden border border-[#00FF88]/28 bg-[#060906]/97">
        <div className="min-h-[140px] max-h-[220px] overflow-y-auto px-3 py-2.5 space-y-1.5 text-[11.5px] sm:text-xs font-mono">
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
            htmlFor="online-battle-command-input"
            className="text-[12px] sm:text-[13px] font-semibold text-[#00FF88] whitespace-nowrap shrink-0"
          >
            $
          </label>
          <input
            ref={inputRef}
            id="online-battle-command-input"
            type="text"
            value={input}
            disabled={localFinishedAtMs !== null}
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
            className="w-full min-w-0 bg-transparent text-[13px] text-[#E6F4EA] placeholder:text-[#8BA393]/60 focus:outline-none min-h-[38px] disabled:opacity-50"
          />
          <button
            type="submit"
            disabled={localFinishedAtMs !== null}
            aria-label="Enviar comando na batalha online"
            className="shrink-0 min-h-[40px] px-3 rounded-lg bg-[#00FF88] text-[#061009] font-semibold text-xs flex items-center gap-1.5 hover:bg-[#33FFA0] disabled:opacity-50 transition-colors"
          >
            <CornerDownLeft className="w-3.5 h-3.5" aria-hidden="true" />
            <span className="hidden sm:inline">Enviar</span>
          </button>
        </form>
      </div>
    </div>
  );
}
