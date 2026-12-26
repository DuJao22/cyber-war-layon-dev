import {useEffect, useRef, useState} from 'react';
import type {KeyboardEvent} from 'react';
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
import type {AuthAccountController} from '../hooks/useAuthAccount';
import type {CloudUserProfile} from '../lib/cloudSync';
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
  RoomServiceError,
  attachRoomPresence,
  createBattleRoom,
  generateBattleSeed,
  getSyncedNowMs,
  joinBattleRoom,
  leaveBattleRoom,
  markRoomFinished,
  markRoomPlaying,
  requestRoomRematch,
  safeRemoveRoom,
  sendBattleInvite,
  startRoomCountdown,
  startRoomRematch,
  subscribeBattleRoom,
  subscribeServerTimeOffset,
  updatePlayerBattleProgress,
  updatePlayerReady,
} from '../lib/battle/rtdbRoomService';
import type {
  BattleRoomData,
  RoomLocalProfile,
  RoomPlayerData,
} from '../lib/battle/rtdbRoomService';
import {
  isValidRoomCode,
  normalizeCodeInput,
} from '../lib/battle/socialStorage';
import type {FriendEntry, SocialState} from '../lib/battle/socialStorage';
import type {
  BattleChallenge,
  BattleMatchResult,
  BattlePlayerSnapshot,
} from '../lib/battle/types';
import {GoogleAccountCard} from './GoogleAccountCard';

type OnlineScreen =
  | 'menu'
  | 'loading'
  | 'room';

interface BattleLogItem {
  id: string;
  tone: 'ok' | 'err' | 'info' | 'opp';
  text: string;
}

interface OnlineBattleTabProps {
  progress: GameProgress;
  account: AuthAccountController;
  social: SocialState;
  friendProfiles: Record<string, CloudUserProfile>;
  isOnline: boolean;
  pendingFriendChallenge: FriendEntry | null;
  onClearPendingFriendChallenge: () => void;
  pendingJoinRoomCode: string | null;
  onClearPendingJoinRoomCode: () => void;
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
    // fallback below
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

function getInitials(name: string | null | undefined): string {
  const clean = (name ?? 'OP').trim();
  if (!clean) return 'OP';
  const parts = clean.split(/\s+/);
  if (parts.length >= 2) {
    return `${parts[0][0]}${parts[1][0]}`.toUpperCase();
  }
  return clean.slice(0, 2).toUpperCase();
}

function PlayerAvatar({
  name,
  photoURL,
  accent,
  online,
}: {
  name: string;
  photoURL: string | null;
  accent: 'green' | 'red';
  online: boolean;
}) {
  const [imgErr, setImgErr] = useState(false);
  const borderClass =
    accent === 'green' ? 'border-[#00FF88]/50' : 'border-[#FF3B5C]/50';
  const textClass = accent === 'green' ? 'text-[#00FF88]' : 'text-[#FF3B5C]';
  const bgClass = accent === 'green' ? 'bg-[#0A140D]' : 'bg-[#190D10]';

  return (
    <div className="relative shrink-0">
      {photoURL && !imgErr ? (
        <img
          src={photoURL}
          alt={name}
          referrerPolicy="no-referrer"
          onError={() => setImgErr(true)}
          className={`w-10 h-10 rounded-full border ${borderClass} object-cover`}
        />
      ) : (
        <div
          aria-hidden="true"
          className={`w-10 h-10 rounded-full border ${borderClass} ${bgClass} ${textClass} text-xs font-bold flex items-center justify-center`}
        >
          {getInitials(name)}
        </div>
      )}
      <span
        title={online ? 'Online na sala' : 'Desconectado'}
        className={`absolute bottom-0 right-0 w-2.5 h-2.5 rounded-full border-2 border-[#0A100B] ${
          online ? 'bg-[#00FF88]' : 'bg-[#FF3B5C]'
        }`}
      />
    </div>
  );
}

function playerToSnapshot(
  player: RoomPlayerData | null | undefined,
  fallbackId: string,
  fallbackName: string,
  isLocal: boolean
): BattlePlayerSnapshot {
  if (!player) {
    return {
      id: fallbackId,
      name: fallbackName,
      isLocal,
      completedCount: 0,
      errors: 0,
      finishedAtMs: null,
      score: 0,
    };
  }
  return {
    id: player.uid,
    name: player.displayName || fallbackName,
    isLocal,
    completedCount: player.completedCount ?? 0,
    errors: player.errors ?? 0,
    finishedAtMs: player.finishedAtMs ?? null,
    score: player.score ?? 0,
  };
}

export function OnlineBattleTab({
  progress,
  account,
  social,
  friendProfiles,
  isOnline,
  pendingFriendChallenge,
  onClearPendingFriendChallenge,
  pendingJoinRoomCode,
  onClearPendingJoinRoomCode,
  onFinishBattle,
  onGoToFriends,
  onGoToAI,
}: OnlineBattleTabProps) {
  const rankInfo = getRankForXp(progress.xp);
  const myUid = account.user?.uid ?? '';
  const displayName =
    account.user?.displayName?.trim() || social.nickname || 'Operador';

  const localProfile: RoomLocalProfile = {
    uid: myUid,
    displayName,
    photoURL: account.user?.photoURL ?? null,
    operatorCode: social.operatorCode,
    rankName: rankInfo.current.name,
    xp: progress.xp,
  };

  const [screen, setScreen] = useState<OnlineScreen>('menu');
  const [activeRoomCode, setActiveRoomCode] = useState<string | null>(null);
  const [room, setRoom] = useState<BattleRoomData | null>(null);
  const [joinCodeInput, setJoinCodeInput] = useState('');
  const [lastAttemptCode, setLastAttemptCode] = useState<string | null>(null);

  const [loadingText, setLoadingText] = useState('Conectando à sala...');
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [statusNote, setStatusNote] = useState<string | null>(null);
  const [inviteNote, setInviteNote] = useState<string | null>(null);
  const [copiedRoom, setCopiedRoom] = useState(false);

  const [countdownRemainingMs, setCountdownRemainingMs] = useState(3000);
  const [elapsedMs, setElapsedMs] = useState(0);
  const [challenges, setChallenges] = useState<BattleChallenge[]>([]);
  const [localIndex, setLocalIndex] = useState(0);
  const [localErrors, setLocalErrors] = useState(0);
  const [localFinishedAtMs, setLocalFinishedAtMs] = useState<number | null>(null);
  const [result, setResult] = useState<BattleMatchResult | null>(null);
  const [roundKeyRendered, setRoundKeyRendered] = useState<string | null>(null);

  const [battleLog, setBattleLog] = useState<BattleLogItem[]>([]);
  const [input, setInput] = useState('');
  const [cmdHistory, setCmdHistory] = useState<string[]>([]);
  const [historyIndex, setHistoryIndex] = useState(-1);

  const rewardedRoundKeyRef = useRef<string | null>(null);
  const matchInitRoundKeyRef = useRef<string | null>(null);
  const markedPlayingRoundKeyRef = useRef<string | null>(null);
  const rematchTriggeredKeyRef = useRef<string | null>(null);
  const countdownStartTriggeredKeyRef = useRef<string | null>(null);
  const lastOppProgressRef = useRef<string>('');
  const activeRoomRef = useRef<BattleRoomData | null>(null);
  const activeRoomCodeRef = useRef<string | null>(null);
  const myUidRef = useRef<string>('');
  const inputRef = useRef<HTMLInputElement | null>(null);
  const logEndRef = useRef<HTMLDivElement | null>(null);
  const logCounterRef = useRef(1);
  const disconnectGraceTimerRef = useRef<number | null>(null);
  const intentionalLeaveRef = useRef(false);

  activeRoomRef.current = room;
  activeRoomCodeRef.current = activeRoomCode;
  myUidRef.current = myUid;

  const pushLog = (tone: BattleLogItem['tone'], text: string) => {
    logCounterRef.current += 1;
    const id = `rtdb-log-${Date.now()}-${logCounterRef.current}`;
    setBattleLog((prev) => [...prev.slice(-24), {id, tone, text}]);
  };

  // Keep server clock offset in sync while mounted
  useEffect(() => {
    if (!isOnline || !account.user) return;
    return subscribeServerTimeOffset();
  }, [isOnline, account.user]);

  useEffect(() => {
    logEndRef.current?.scrollIntoView({behavior: 'auto', block: 'end'});
  }, [battleLog.length]);

  const clearGraceTimer = () => {
    if (disconnectGraceTimerRef.current !== null) {
      window.clearTimeout(disconnectGraceTimerRef.current);
      disconnectGraceTimerRef.current = null;
    }
  };

  const resetLocalRoundState = (seed: number, totalCount: number) => {
    const drawn = drawBattleChallenges(seed, totalCount);
    setChallenges(drawn);
    setLocalIndex(0);
    setLocalErrors(0);
    setLocalFinishedAtMs(null);
    setElapsedMs(0);
    setResult(null);
    setInput('');
    setCmdHistory([]);
    setHistoryIndex(-1);
    lastOppProgressRef.current = '';
    setBattleLog([
      {
        id: `start-${seed}`,
        tone: 'info',
        text: `Batalha iniciada! Mesma sequência de ${totalCount} desafios para os dois.`,
      },
    ]);
  };

  const resetRoomSessionUI = (
    message?: string | null,
    error?: string | null
  ) => {
    clearGraceTimer();
    setActiveRoomCode(null);
    setRoom(null);
    setScreen('menu');
    setResult(null);
    setRoundKeyRendered(null);
    setInviteNote(null);
    setStatusNote(message ?? null);
    setErrorMsg(error ?? null);
    setLocalIndex(0);
    setLocalErrors(0);
    setLocalFinishedAtMs(null);
    setElapsedMs(0);
    setInput('');
    matchInitRoundKeyRef.current = null;
    markedPlayingRoundKeyRef.current = null;
    countdownStartTriggeredKeyRef.current = null;
    rematchTriggeredKeyRef.current = null;
  };

  const finalizeRoundOnce = (
    currentRoom: BattleRoomData,
    forfeitByUid: string | null
  ) => {
    const roundKey = `${currentRoom.code}#${currentRoom.matchRound}`;
    if (rewardedRoundKeyRef.current === roundKey) return;
    rewardedRoundKeyRef.current = roundKey;

    const uid = myUidRef.current;
    const isHost = currentRoom.hostUid === uid;
    const oppUid = isHost ? currentRoom.guestUid : currentRoom.hostUid;
    const myData = currentRoom.players?.[uid];
    const oppData = oppUid ? currentRoom.players?.[oppUid] : null;

    const localSnap = playerToSnapshot(
      myData,
      uid,
      displayName,
      true
    );
    const oppSnap = playerToSnapshot(
      oppData,
      oppUid ?? 'remote',
      oppData?.displayName ?? 'Oponente',
      false
    );

    const isForfeitWin = Boolean(forfeitByUid && forfeitByUid !== uid);
    const winner = isForfeitWin
      ? 'local'
      : forfeitByUid === uid
        ? 'opponent'
        : determineBattleWinner(localSnap, oppSnap);
    const xpEarned = getOnlineBattleXpReward(winner, isForfeitWin);

    const matchElapsed =
      localSnap.finishedAtMs ??
      (currentRoom.matchStartAtMs
        ? Math.max(0, getSyncedNowMs() - currentRoom.matchStartAtMs)
        : elapsedMs);

    const isNewBestTime =
      winner === 'local' &&
      !isForfeitWin &&
      localSnap.finishedAtMs !== null &&
      (progress.battleBestTimeMs === null ||
        localSnap.finishedAtMs < progress.battleBestTimeMs);

    const matchResult: BattleMatchResult = {
      winner,
      mode: 'pvp',
      difficulty: 'operador',
      totalChallenges: currentRoom.totalChallenges || BATTLE_TOTAL_CHALLENGES,
      elapsedMs: matchElapsed,
      local: localSnap,
      opponent: oppSnap,
      xpEarned,
      isNewBestTime,
      forfeit: isForfeitWin,
    };

    setRoundKeyRendered(roundKey);
    setResult(matchResult);
    onFinishBattle(matchResult);
  };

  // Subscribe to active RTDB room + attach real presence / onDisconnect
  useEffect(() => {
    if (!activeRoomCode || !myUid || !isOnline) return;
    intentionalLeaveRef.current = false;

    const detachPresence = attachRoomPresence(activeRoomCode, myUid);
    const unsubRoom = subscribeBattleRoom(
      activeRoomCode,
      (data) => {
        setRoom(data);
        setScreen('room');

        const isHost = data.hostUid === myUid;
        const oppUid = isHost ? data.guestUid : data.hostUid;
        const myPlayer = data.players?.[myUid];
        const oppPlayer = oppUid ? data.players?.[oppUid] : null;
        const roundKey = `${data.code}#${data.matchRound}`;

        // Reset local round data when a new round (initial or rematch) begins
        if (
          (data.status === 'countdown' || data.status === 'playing') &&
          matchInitRoundKeyRef.current !== roundKey
        ) {
          matchInitRoundKeyRef.current = roundKey;
          setRoundKeyRendered(null);
          resetLocalRoundState(
            data.seed,
            data.totalChallenges || BATTLE_TOTAL_CHALLENGES
          );
        }

        // Host triggers countdown when both players mark "Estou pronto"
        if (
          isHost &&
          data.status === 'waiting' &&
          myPlayer?.ready &&
          oppPlayer?.ready &&
          !oppPlayer.left &&
          countdownStartTriggeredKeyRef.current !== roundKey
        ) {
          countdownStartTriggeredKeyRef.current = roundKey;
          void startRoomCountdown(
            data.code,
            generateBattleSeed(),
            BATTLE_TOTAL_CHALLENGES
          ).catch(() => {
            countdownStartTriggeredKeyRef.current = null;
          });
        }

        // Live opponent progress notifications during playing
        if (data.status === 'playing' && oppPlayer) {
          const sig = `${oppPlayer.completedCount}:${oppPlayer.errors}:${oppPlayer.finishedAtMs ?? ''}`;
          if (lastOppProgressRef.current && lastOppProgressRef.current !== sig) {
            const [prevDoneStr, prevErrStr, prevFin] =
              lastOppProgressRef.current.split(':');
            const prevDone = Number(prevDoneStr);
            const prevErr = Number(prevErrStr);
            if (oppPlayer.finishedAtMs !== null && !prevFin) {
              pushLog(
                'opp',
                `${oppPlayer.displayName} finalizou em ${formatDurationMs(
                  oppPlayer.finishedAtMs
                )}!`
              );
            } else if (oppPlayer.completedCount > prevDone) {
              pushLog(
                'opp',
                `${oppPlayer.displayName} avançou para ${oppPlayer.completedCount}/${data.totalChallenges}.`
              );
            } else if (oppPlayer.errors > prevErr) {
              pushLog(
                'opp',
                `${oppPlayer.displayName} errou um comando (-${BATTLE_SCORING.errorPenalty} pts).`
              );
            }
          }
          lastOppProgressRef.current = sig;
        }

        const maybeLaunchRematch = () => {
          if (
            isHost &&
            myPlayer?.rematchReady &&
            oppPlayer?.rematchReady &&
            !oppPlayer.left &&
            rematchTriggeredKeyRef.current !== roundKey
          ) {
            rematchTriggeredKeyRef.current = roundKey;
            void startRoomRematch(
              data.code,
              [data.hostUid, oppUid].filter(Boolean) as string[],
              data.matchRound + 1,
              generateBattleSeed(),
              BATTLE_TOTAL_CHALLENGES
            ).catch(() => {
              rematchTriggeredKeyRef.current = null;
            });
          }
        };

        // Both finished -> finalize cleanly (same winner calculation on both devices)
        if (
          (data.status === 'playing' || data.status === 'finished') &&
          myPlayer?.finishedAtMs !== null &&
          myPlayer?.finishedAtMs !== undefined &&
          oppPlayer?.finishedAtMs !== null &&
          oppPlayer?.finishedAtMs !== undefined
        ) {
          if (isHost && data.status !== 'finished') {
            void markRoomFinished(data.code, null).catch(() => {});
          }
          finalizeRoundOnce(data, null);
          clearGraceTimer();
          maybeLaunchRematch();
          return;
        }

        // Explicit forfeit / abandoned status
        if (data.status === 'abandoned' && data.forfeitByUid) {
          clearGraceTimer();
          if (
            matchInitRoundKeyRef.current === roundKey ||
            rewardedRoundKeyRef.current === roundKey
          ) {
            finalizeRoundOnce(data, data.forfeitByUid);
          } else {
            resetRoomSessionUI('O oponente saiu da sala antes da partida começar.');
          }
          return;
        }

        // Finished status without both finishedAtMs (e.g., synced from host)
        if (data.status === 'finished') {
          clearGraceTimer();
          finalizeRoundOnce(data, data.forfeitByUid ?? null);
          maybeLaunchRematch();
          return;
        }

        // Detect mid-battle opponent disconnect via presence / onDisconnect
        if (
          (data.status === 'countdown' || data.status === 'playing') &&
          oppUid &&
          oppPlayer
        ) {
          if (oppPlayer.left === true) {
            clearGraceTimer();
            void markRoomFinished(data.code, oppUid).catch(() => {});
            finalizeRoundOnce(data, oppUid);
            return;
          }
          if (oppPlayer.connected === false) {
            if (disconnectGraceTimerRef.current === null) {
              disconnectGraceTimerRef.current = window.setTimeout(() => {
                disconnectGraceTimerRef.current = null;
                const latest = activeRoomRef.current;
                if (!latest || latest.code !== data.code) return;
                const latestOpp = latest.players?.[oppUid];
                if (
                  latestOpp &&
                  (latestOpp.connected === false || latestOpp.left === true) &&
                  (latest.status === 'countdown' || latest.status === 'playing')
                ) {
                  void markRoomFinished(latest.code, oppUid).catch(() => {});
                  finalizeRoundOnce(latest, oppUid);
                }
              }, 2500);
            }
          } else {
            clearGraceTimer();
          }
        }
      },
      () => {
        // Room was removed from RTDB
        if (intentionalLeaveRef.current) return;
        const latest = activeRoomRef.current;
        if (
          latest &&
          (latest.status === 'countdown' || latest.status === 'playing') &&
          rewardedRoundKeyRef.current !== `${latest.code}#${latest.matchRound}`
        ) {
          const oppUid =
            latest.hostUid === myUid ? latest.guestUid : latest.hostUid;
          finalizeRoundOnce(latest, oppUid ?? 'remote');
          setStatusNote('A sala foi encerrada pelo oponente.');
        } else {
          resetRoomSessionUI('Esta sala foi encerrada ou expirou.');
        }
      },
      (err) => {
        setErrorMsg(err.message);
      }
    );

    return () => {
      clearGraceTimer();
      unsubRoom();
      detachPresence();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeRoomCode, myUid, isOnline]);

  // Clean up room if user switches tabs/unmounts mid-session
  useEffect(() => {
    return () => {
      const code = activeRoomCodeRef.current;
      const uid = myUidRef.current;
      const latest = activeRoomRef.current;
      if (!code || !uid) return;
      if (latest?.status === 'countdown' || latest?.status === 'playing') {
        void leaveBattleRoom(code, uid, {markAbandoned: true});
      } else if (latest?.status === 'waiting' && latest.hostUid === uid && !latest.guestUid) {
        void safeRemoveRoom(code);
      } else {
        void leaveBattleRoom(code, uid);
      }
    };
  }, []);

  // Synchronized countdown driven by serverTimeOffset
  useEffect(() => {
    if (!room || room.status !== 'countdown' || !room.matchStartAtMs) return;
    const roundKey = `${room.code}#${room.matchRound}`;

    const tick = () => {
      const remaining = room.matchStartAtMs! - getSyncedNowMs();
      setCountdownRemainingMs(Math.max(0, remaining));
      if (
        remaining <= 0 &&
        room.hostUid === myUid &&
        markedPlayingRoundKeyRef.current !== roundKey
      ) {
        markedPlayingRoundKeyRef.current = roundKey;
        void markRoomPlaying(room.code).catch(() => {
          markedPlayingRoundKeyRef.current = null;
        });
      }
    };

    tick();
    const id = window.setInterval(tick, 100);
    return () => window.clearInterval(id);
  }, [room, myUid]);

  // Live elapsed timer during active play
  const isPlayingLive =
    room !== null &&
    (room.status === 'playing' ||
      (room.status === 'countdown' && countdownRemainingMs <= 0)) &&
    localFinishedAtMs === null &&
    roundKeyRendered !== `${room.code}#${room.matchRound}`;

  useEffect(() => {
    if (!isPlayingLive || !room?.matchStartAtMs) return;
    const startAt = room.matchStartAtMs;
    const focusTimer = window.setTimeout(() => inputRef.current?.focus(), 60);
    const id = window.setInterval(() => {
      setElapsedMs(Math.max(0, getSyncedNowMs() - startAt));
    }, 100);
    return () => {
      window.clearTimeout(focusTimer);
      window.clearInterval(id);
    };
  }, [isPlayingLive, room?.matchStartAtMs]);

  const handleCreateRoom = async (inviteFriend?: FriendEntry) => {
    if (!account.user || !isOnline) return;
    setErrorMsg(null);
    setStatusNote(null);
    setInviteNote(null);
    setLoadingText(
      inviteFriend
        ? `Criando sala para desafiar ${inviteFriend.name}...`
        : 'Criando sala no Realtime Database...'
    );
    setScreen('loading');

    try {
      const created = await createBattleRoom(localProfile);
      setRoom(created);
      setActiveRoomCode(created.code);
      setScreen('room');

      if (inviteFriend) {
        if (inviteFriend.uid) {
          try {
            await sendBattleInvite(inviteFriend.uid, localProfile, created.code);
            const isFriendOnline =
              friendProfiles[inviteFriend.uid]?.presence === 'online';
            setInviteNote(
              isFriendOnline
                ? `Convite enviado para ${inviteFriend.name}! Ou compartilhe o código ${created.code}.`
                : `Convite salvo para ${inviteFriend.name} (parece offline agora). Compartilhe o código ${created.code} para entrar direto.`
            );
          } catch {
            setInviteNote(
              `Não foi possível enviar notificação automática. Compartilhe o código ${created.code} com ${inviteFriend.name}.`
            );
          }
        } else {
          setInviteNote(
            `${inviteFriend.name} não está vinculado a uma conta Google. Compartilhe o código ${created.code} para ele entrar na sala.`
          );
        }
      }
    } catch (err) {
      const msg =
        err instanceof RoomServiceError
          ? err.message
          : 'Não foi possível criar a sala agora. Tente novamente.';
      setErrorMsg(msg);
      setScreen('menu');
    }
  };

  const handleJoinRoom = async (rawCode: string) => {
    if (!account.user || !isOnline) return;
    const clean = normalizeCodeInput(rawCode);
    setErrorMsg(null);
    setStatusNote(null);
    setInviteNote(null);

    if (!isValidRoomCode(clean)) {
      setErrorMsg('Código de sala inválido. Use o formato RM-XXXXXX.');
      return;
    }

    setLastAttemptCode(clean);
    setLoadingText(`Entrando na sala ${clean}...`);
    setScreen('loading');

    try {
      const joined = await joinBattleRoom(clean, localProfile);
      setRoom(joined);
      setActiveRoomCode(joined.code);
      setScreen('room');
    } catch (err) {
      const msg =
        err instanceof RoomServiceError
          ? err.message
          : 'Não foi possível entrar na sala. Tente novamente.';
      setErrorMsg(msg);
      setScreen('menu');
    }
  };

  // Auto-handle "Desafiar" from FriendsTab
  useEffect(() => {
    if (!pendingFriendChallenge) return;
    if (!account.user || !isOnline) return;
    const target = pendingFriendChallenge;
    onClearPendingFriendChallenge();
    void handleCreateRoom(target);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pendingFriendChallenge, account.user?.uid, isOnline]);

  // Auto-handle accepting global invite banner
  useEffect(() => {
    if (!pendingJoinRoomCode) return;
    if (!account.user || !isOnline) return;
    const code = pendingJoinRoomCode;
    onClearPendingJoinRoomCode();
    setJoinCodeInput(code);
    void handleJoinRoom(code);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pendingJoinRoomCode, account.user?.uid, isOnline]);

  const handleLeaveRoom = async () => {
    intentionalLeaveRef.current = true;
    const current = room;
    const code = activeRoomCode;
    if (current && code && myUid) {
      const oppUid = current.hostUid === myUid ? current.guestUid : current.hostUid;
      const oppPlayer = oppUid ? current.players?.[oppUid] : null;
      const oppAbsent = !oppUid || !oppPlayer || oppPlayer.left === true;

      if (current.status === 'countdown' || current.status === 'playing') {
        await leaveBattleRoom(code, myUid, {
          markAbandoned: !oppAbsent,
          removeRoom: oppAbsent,
        });
      } else if (
        current.status === 'finished' ||
        current.status === 'abandoned' ||
        (current.status === 'waiting' && oppAbsent)
      ) {
        await leaveBattleRoom(code, myUid, {removeRoom: true});
      } else {
        await leaveBattleRoom(code, myUid, {removeRoom: false});
      }
    }
    resetRoomSessionUI();
  };

  const handleToggleReady = async () => {
    if (!room || !myUid) return;
    const currentReady = Boolean(room.players?.[myUid]?.ready);
    try {
      await updatePlayerReady(room.code, myUid, !currentReady);
    } catch {
      setErrorMsg('Falha ao atualizar status "Estou pronto". Tente novamente.');
    }
  };

  const handleToggleRematch = async () => {
    if (!room || !myUid) return;
    const currentReady = Boolean(room.players?.[myUid]?.rematchReady);
    try {
      await requestRoomRematch(room.code, myUid, !currentReady);
    } catch {
      setErrorMsg('Falha ao confirmar revanche. Tente novamente.');
    }
  };

  const handleCopyRoom = async () => {
    if (!room?.code) return;
    const ok = await copyText(room.code);
    if (ok) {
      setCopiedRoom(true);
      window.setTimeout(() => setCopiedRoom(false), 2000);
    }
  };

  const handleShareRoom = async () => {
    if (!room?.code) return;
    const text = `Batalha online no CYBER WAR! Entre na sala: ${room.code}`;
    if (typeof navigator !== 'undefined' && typeof navigator.share === 'function') {
      try {
        await navigator.share({title: 'CYBER WAR — Batalha Online', text});
        return;
      } catch {
        // fallback to copy
      }
    }
    await handleCopyRoom();
  };

  const totalCount = room?.totalChallenges || BATTLE_TOTAL_CHALLENGES;
  const currentChallenge = challenges[localIndex] ?? null;
  const localScore = calculateBattleScore(
    localIndex,
    localErrors,
    totalCount,
    localFinishedAtMs
  );

  const handleSubmitCommand = () => {
    if (
      !room ||
      !currentChallenge ||
      !isPlayingLive ||
      localFinishedAtMs !== null
    ) {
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

    const startAt = room.matchStartAtMs ?? getSyncedNowMs();

    if (normalized === currentChallenge.expectedCommand.toLowerCase()) {
      const nextCount = localIndex + 1;
      const nowElapsed = Math.max(100, getSyncedNowMs() - startAt);

      if (nextCount >= totalCount) {
        const finalScore = calculateBattleScore(
          nextCount,
          localErrors,
          totalCount,
          nowElapsed
        );
        setLocalIndex(nextCount);
        setLocalFinishedAtMs(nowElapsed);
        setElapsedMs(nowElapsed);
        pushLog('ok', `✔ ${raw} — Você finalizou em ${formatDurationMs(nowElapsed)}!`);
        void updatePlayerBattleProgress(room.code, myUid, {
          completedCount: nextCount,
          errors: localErrors,
          score: finalScore,
          finishedAtMs: nowElapsed,
        });
      } else {
        const nextScore = calculateBattleScore(
          nextCount,
          localErrors,
          totalCount,
          null
        );
        setLocalIndex(nextCount);
        pushLog('ok', `✔ ${raw} — Desafio ${nextCount}/${totalCount} concluído!`);
        void updatePlayerBattleProgress(room.code, myUid, {
          completedCount: nextCount,
          errors: localErrors,
          score: nextScore,
          finishedAtMs: null,
        });
      }
    } else {
      const nextErrors = localErrors + 1;
      const nextScore = calculateBattleScore(
        localIndex,
        nextErrors,
        totalCount,
        null
      );
      setLocalErrors(nextErrors);
      pushLog(
        'err',
        `✕ "${raw}" incorreto (-${BATTLE_SCORING.errorPenalty} pts). Digite "help" se precisar.`
      );
      void updatePlayerBattleProgress(room.code, myUid, {
        completedCount: localIndex,
        errors: nextErrors,
        score: nextScore,
        finishedAtMs: null,
      });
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

  const privacyBanner = (
    <div className="text-[11px] leading-snug text-[#B8D4C2] border border-[#38BDF8]/25 bg-[#0C141C]/80 rounded-lg px-3 py-2 flex items-start gap-2">
      <Lock className="w-3.5 h-3.5 text-[#38BDF8] shrink-0 mt-0.5" aria-hidden="true" />
      <span>
        Salas em tempo real via Firebase Realtime Database. Apenas seu perfil de
        operador, progresso da partida e XP são sincronizados. Tudo fictício/simulado.
      </span>
    </div>
  );

  // ================= OFFLINE GATE =================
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
            A Batalha Online precisa de internet para sincronizar as salas em tempo
            real. Suas 15 missões, o Tutorial e a Batalha contra IA continuam
            funcionando offline!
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

  // ================= GOOGLE LOGIN GATE (ONLINE ONLY) =================
  if (!account.user) {
    return (
      <div className="flex flex-col gap-4 animate-fade-in">
        {privacyBanner}
        <section className="bento-card p-5 sm:p-6">
          <div className="flex flex-col gap-2 mb-4">
            <div className="text-xs font-bold text-[#38BDF8] inline-flex items-center gap-1.5">
              <Swords className="w-4 h-4" aria-hidden="true" />
              <span>Conta necessária apenas para o modo Online</span>
            </div>
            <h2 className="text-lg font-bold text-[#E6F4EA]">
              Entre com Google para batalhar em tempo real
            </h2>
            <p className="text-xs sm:text-sm text-[#8BA393] leading-relaxed">
              O login garante salas seguras em tempo real, presença verdadeira,
              convites para amigos e registro único de XP e vitórias. Como convidado,
              você continua jogando offline contra a IA, todas as 15 missões e o
              Tutorial sem bloqueio!
            </p>
          </div>

          <GoogleAccountCard
            account={account}
            variant="compact"
            showGuestButton={false}
            operatorCode={social.operatorCode}
          />

          <div className="mt-4 pt-3 border-t border-[#00FF88]/12 flex justify-end">
            <button
              type="button"
              onClick={onGoToAI}
              className="min-h-[42px] px-4 rounded-lg border border-[#00FF88]/30 text-[#00FF88] text-xs font-semibold hover:bg-[#00FF88]/10 transition-colors"
            >
              Continuar jogando contra IA (offline)
            </button>
          </div>
        </section>
      </div>
    );
  }

  // ================= LOADING =================
  if (screen === 'loading') {
    return (
      <div className="flex flex-col gap-4 animate-fade-in">
        {privacyBanner}
        <section className="cyber-card p-8 text-center">
          <Loader2
            className="w-8 h-8 text-[#00FF88] animate-spin mx-auto"
            aria-hidden="true"
          />
          <h2 className="mt-3 text-base font-bold text-[#E6F4EA]">{loadingText}</h2>
          <p className="mt-1 text-xs text-[#8BA393]">Aguarde um instante...</p>
        </section>
      </div>
    );
  }

  // ================= MENU =================
  if (screen === 'menu' || !room) {
    return (
      <div className="flex flex-col gap-4 animate-fade-in">
        {privacyBanner}

        {errorMsg && (
          <div className="rounded-xl border border-[#FF3B5C]/40 bg-[#FF3B5C]/10 p-3.5 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2.5 text-xs text-[#E6F4EA]">
            <div className="flex items-start gap-2">
              <AlertTriangle
                className="w-4 h-4 text-[#FF3B5C] shrink-0 mt-0.5"
                aria-hidden="true"
              />
              <span>{errorMsg}</span>
            </div>
            {lastAttemptCode && (
              <button
                type="button"
                onClick={() => void handleJoinRoom(lastAttemptCode)}
                className="shrink-0 min-h-[36px] px-3 rounded-lg bg-[#FF3B5C] text-white font-semibold inline-flex items-center justify-center gap-1.5 hover:bg-[#FF5773]"
              >
                <RefreshCw className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Tentar de novo</span>
              </button>
            )}
          </div>
        )}

        {statusNote && !errorMsg && (
          <div className="text-xs text-[#38BDF8] border border-[#38BDF8]/30 bg-[#38BDF8]/10 rounded-lg px-3 py-2">
            {statusNote}
          </div>
        )}

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-stretch">
          {/* Create Room */}
          <section className="lg:col-span-6 bento-card p-5 flex flex-col justify-between gap-4">
            <div>
              <div className="text-[11px] font-semibold text-[#00FF88]">
                Sala sincronizada no banco
              </div>
              <h2 className="text-base font-bold text-[#E6F4EA] mt-1">
                Criar sala de batalha
              </h2>
              <p className="text-xs text-[#8BA393] mt-1.5 leading-relaxed">
                Gera um código curto <span className="text-[#E6F4EA]">RM-XXXXXX</span>{' '}
                para enviar ao seu amigo. Os dois recebem a mesma semente de 8 desafios
                e contagem sincronizada pelo servidor.
              </p>
              <div className="mt-3 text-[11px] text-[#B8D4C2] space-y-1">
                <div>• Vitória online: +{ONLINE_BATTLE_XP.win} XP</div>
                <div>• Vitória por desistência: +{ONLINE_BATTLE_XP.forfeitWin} XP</div>
                <div>
                  • Empate: +{ONLINE_BATTLE_XP.draw} XP · Derrota: +
                  {ONLINE_BATTLE_XP.loss} XP
                </div>
              </div>
            </div>
            <button
              type="button"
              onClick={() => void handleCreateRoom()}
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
                Entrar com código
              </div>
              <h2 className="text-base font-bold text-[#E6F4EA] mt-1">
                Entrar em uma sala
              </h2>
              <p className="text-xs text-[#8BA393] mt-1.5 leading-relaxed">
                Digite o código <span className="text-[#E6F4EA]">RM-XXXXXX</span>{' '}
                recebido do seu amigo ou desafie alguém salvo na aba Amigos para enviar
                convite automático.
              </p>
              <div className="mt-3 flex flex-col sm:flex-row gap-2">
                <input
                  type="text"
                  value={joinCodeInput}
                  onChange={(e) => {
                    setJoinCodeInput(e.target.value);
                    setErrorMsg(null);
                  }}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') void handleJoinRoom(joinCodeInput);
                  }}
                  placeholder="RM-XXXXXX"
                  autoCapitalize="characters"
                  autoCorrect="off"
                  spellCheck={false}
                  className="flex-1 min-w-0 min-h-[44px] px-3 rounded-lg border border-[#38BDF8]/30 bg-[#060906] text-xs sm:text-sm text-[#E6F4EA] placeholder:text-[#8BA393]/60 uppercase focus:outline-none focus:ring-2 focus:ring-[#38BDF8]/60"
                />
                <button
                  type="button"
                  onClick={() => void handleJoinRoom(joinCodeInput)}
                  className="shrink-0 min-h-[44px] px-4 rounded-lg bg-[#38BDF8] text-[#061009] text-xs sm:text-sm font-bold inline-flex items-center justify-center gap-1.5 hover:bg-[#5CCAFA] transition-colors"
                >
                  <Swords className="w-4 h-4" aria-hidden="true" />
                  <span>Entrar</span>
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

  // Derived room player info
  const isHost = room.hostUid === myUid;
  const oppUid = isHost ? room.guestUid : room.hostUid;
  const myPlayer = room.players?.[myUid] ?? null;
  const oppPlayer = oppUid ? room.players?.[oppUid] ?? null : null;
  const oppPresent = Boolean(oppUid && oppPlayer && !oppPlayer.left);
  const currentRoundKey = `${room.code}#${room.matchRound}`;

  // ================= ROOM: WAITING FOR OPPONENT =================
  if (room.status === 'waiting' && !oppPresent) {
    return (
      <div className="flex flex-col gap-4 animate-fade-in">
        {privacyBanner}
        <section className="cyber-card p-6 text-center">
          <Loader2
            className="w-8 h-8 text-[#00FF88] animate-spin mx-auto"
            aria-hidden="true"
          />
          <h2 className="mt-3 text-lg font-bold text-[#E6F4EA]">
            Aguardando oponente entrar na sala...
          </h2>

          {inviteNote && (
            <p className="mt-2 text-xs text-[#38BDF8] max-w-md mx-auto leading-relaxed">
              {inviteNote}
            </p>
          )}

          <div className="mt-5 max-w-xs mx-auto">
            <div className="rounded-xl border border-[#00FF88]/40 bg-[#09120B] p-4">
              <div className="text-[10.5px] text-[#8BA393] mb-1">
                Código da sala
              </div>
              <div className="text-3xl font-extrabold tracking-widest text-[#00FF88] select-all">
                {room.code}
              </div>
            </div>
            <div className="mt-3 grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => void handleCopyRoom()}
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
                onClick={() => void handleShareRoom()}
                className="min-h-[42px] px-3 rounded-lg border border-[#00FF88]/35 text-[#00FF88] text-xs font-semibold flex items-center justify-center gap-1.5 hover:bg-[#00FF88]/10"
              >
                <Share2 className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Compartilhar</span>
              </button>
            </div>
          </div>

          <button
            type="button"
            onClick={() => void handleLeaveRoom()}
            className="mt-5 min-h-[40px] px-4 rounded-lg border border-[#8BA393]/30 text-[#8BA393] text-xs font-medium hover:text-[#E6F4EA]"
          >
            Cancelar sala
          </button>
        </section>
      </div>
    );
  }

  // ================= ROOM: READY LOBBY =================
  if (room.status === 'waiting' && oppPresent && oppPlayer) {
    const myReady = Boolean(myPlayer?.ready);
    const oppReady = Boolean(oppPlayer.ready);
    return (
      <div className="flex flex-col gap-4 animate-fade-in">
        {privacyBanner}
        <section className="bento-card p-5 sm:p-6">
          <div className="flex items-center justify-between gap-2 text-xs text-[#00FF88] font-semibold">
            <span>Sala {room.code} · Pronto para batalhar</span>
            <button
              type="button"
              onClick={() => void handleLeaveRoom()}
              className="text-[#8BA393] hover:text-[#FF3B5C] inline-flex items-center gap-1"
            >
              <X className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Sair</span>
            </button>
          </div>

          <div className="mt-4 grid grid-cols-1 sm:grid-cols-2 gap-3">
            {/* Local Player */}
            <div className="rounded-xl border border-[#00FF88]/30 bg-[#0A130C] p-4">
              <div className="flex items-center gap-3 min-w-0">
                <PlayerAvatar
                  name={displayName}
                  photoURL={localProfile.photoURL}
                  accent="green"
                  online={myPlayer?.connected !== false}
                />
                <div className="min-w-0">
                  <div className="text-[11px] text-[#8BA393]">Você</div>
                  <div className="text-base font-bold text-[#E6F4EA] truncate">
                    {displayName}
                  </div>
                  <div className="text-[11px] text-[#00FF88] tabular-nums truncate">
                    {rankInfo.current.name} · {progress.xp} XP
                  </div>
                </div>
              </div>
              <div className="mt-3 text-xs font-semibold flex items-center gap-1.5">
                {myReady ? (
                  <>
                    <CheckCircle2
                      className="w-4 h-4 text-[#00FF88]"
                      aria-hidden="true"
                    />
                    <span className="text-[#00FF88]">Estou pronto!</span>
                  </>
                ) : (
                  <span className="text-[#8BA393]">Aguardando confirmação</span>
                )}
              </div>
            </div>

            {/* Opponent */}
            <div className="rounded-xl border border-[#FF3B5C]/30 bg-[#150D0F] p-4">
              <div className="flex items-center gap-3 min-w-0">
                <PlayerAvatar
                  name={oppPlayer.displayName}
                  photoURL={oppPlayer.photoURL}
                  accent="red"
                  online={oppPlayer.connected !== false && !oppPlayer.left}
                />
                <div className="min-w-0">
                  <div className="text-[11px] text-[#8BA393]">Oponente</div>
                  <div className="text-base font-bold text-[#E6F4EA] truncate">
                    {oppPlayer.displayName}
                  </div>
                  <div className="text-[11px] text-[#FF3B5C] tabular-nums truncate">
                    {oppPlayer.rankName} · {oppPlayer.xp} XP
                  </div>
                </div>
              </div>
              <div className="mt-3 text-xs font-semibold flex items-center gap-1.5">
                {oppReady ? (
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
            onClick={() => void handleToggleReady()}
            className={`mt-5 w-full min-h-[48px] px-5 py-3 rounded-lg text-sm font-bold flex items-center justify-center gap-2 transition-colors ${
              myReady
                ? 'border border-[#00FF88]/40 bg-[#00FF88]/12 text-[#00FF88]'
                : 'bg-[#00FF88] text-[#061009] hover:bg-[#33FFA0]'
            }`}
          >
            <CheckCircle2 className="w-4 h-4" aria-hidden="true" />
            <span>
              {myReady
                ? oppReady
                  ? 'Iniciando contagem...'
                  : 'Estou pronto! (aguardando oponente)'
                : 'Estou pronto'}
            </span>
          </button>
        </section>
      </div>
    );
  }

  // ================= ROOM: FINISHED / ABANDONED =================
  if (
    (room.status === 'finished' || room.status === 'abandoned' || roundKeyRendered === currentRoundKey) &&
    result
  ) {
    const myRematch = Boolean(myPlayer?.rematchReady);
    const oppRematch = Boolean(oppPlayer?.rematchReady);
    const canRematch = Boolean(
      oppPlayer && !oppPlayer.left && room.status !== 'abandoned'
    );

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
            Sala {room.code} · Rodada {room.matchRound} · {result.opponent.name}
          </div>
          <h2 className={`mt-2 text-3xl sm:text-4xl font-extrabold ${winColor}`}>
            {winTitle}
          </h2>
          {result.forfeit && (
            <p className="mt-1 text-xs text-[#B8D4C2]">
              O oponente saiu ou desconectou durante a batalha.
            </p>
          )}
          <div className="mt-2 inline-flex flex-wrap items-center justify-center gap-x-3 gap-y-1 text-sm tabular-nums">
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
            <div className="text-[#00FF88] truncate">{displayName}</div>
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
                  : result.forfeit
                    ? 'Desconectado'
                    : '—',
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
          {canRematch && (
            <button
              type="button"
              onClick={() => void handleToggleRematch()}
              className={`flex-1 min-h-[46px] px-5 py-2.5 rounded-lg text-sm font-bold flex items-center justify-center gap-2 transition-colors ${
                myRematch
                  ? 'border border-[#00FF88]/45 bg-[#00FF88]/12 text-[#00FF88]'
                  : 'bg-[#00FF88] text-[#061009] hover:bg-[#33FFA0]'
              }`}
            >
              <RotateCcw className="w-4 h-4" aria-hidden="true" />
              <span>
                {myRematch
                  ? oppRematch
                    ? 'Iniciando revanche...'
                    : 'Revanche pedida (aguardando amigo)'
                  : oppRematch
                    ? 'Aceitar revanche!'
                    : 'Revanche'}
              </span>
            </button>
          )}
          <button
            type="button"
            onClick={() => void handleLeaveRoom()}
            className="flex-1 sm:flex-initial min-h-[46px] px-5 py-2.5 rounded-lg border border-[#8BA393]/30 text-[#E6F4EA] text-sm font-semibold flex items-center justify-center gap-2 hover:bg-[#0F1611] transition-colors"
          >
            <ArrowLeft className="w-4 h-4" aria-hidden="true" />
            <span>Sair da sala</span>
          </button>
        </div>
      </div>
    );
  }

  // ================= ROOM: SYNCHRONIZED COUNTDOWN =================
  if (room.status === 'countdown' && countdownRemainingMs > 0) {
    const countNum = Math.ceil(countdownRemainingMs / 1000);
    return (
      <div className="cyber-card min-h-[340px] flex flex-col items-center justify-center p-8 text-center animate-fade-in">
        <div className="text-xs text-[#8BA393]">
          Sala {room.code} · {displayName} vs {oppPlayer?.displayName ?? 'Oponente'}
        </div>
        <div
          key={countNum}
          className="mt-4 text-7xl sm:text-8xl font-extrabold text-[#00FF88] tabular-nums animate-fade-in"
        >
          {countNum > 0 ? countNum : 'VAI!'}
        </div>
        <p className="mt-4 text-xs sm:text-sm text-[#B8D4C2] max-w-sm">
          Largada sincronizada! Mesma sequência de {totalCount} desafios para os dois.
        </p>
      </div>
    );
  }

  // ================= ROOM: PLAYING =================
  const oppDone = oppPlayer?.completedCount ?? 0;
  const oppErr = oppPlayer?.errors ?? 0;
  const oppScore = oppPlayer?.score ?? 0;
  const myPct = Math.round((localIndex / totalCount) * 100);
  const oppPct = Math.round((oppDone / totalCount) * 100);

  return (
    <div className="flex flex-col gap-3 animate-fade-in">
      <section className="cyber-card p-3 sm:p-4">
        <div className="flex items-center justify-between gap-2 pb-2.5 border-b border-[#00FF88]/12">
          <div className="flex items-center gap-2 text-xs font-bold text-[#E6F4EA] tabular-nums">
            <Timer className="w-4 h-4 text-[#00FF88]" aria-hidden="true" />
            <span>{formatDurationMs(elapsedMs)}</span>
            <span className="text-[#8BA393] font-normal">· {room.code}</span>
          </div>
          <button
            type="button"
            onClick={() => void handleLeaveRoom()}
            aria-label="Sair da sala"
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
                {displayName}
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
                {oppPlayer?.displayName ?? 'Oponente'}
              </span>
              <span className="tabular-nums text-[#E6F4EA] shrink-0">
                {oppDone}/{totalCount} · {oppScore} pts ·{' '}
                <span className="text-[#FF3B5C]">{oppErr} err</span>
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
          <h2 className="mt-2 text-base font-bold text-[#E6F4EA]">
            Você terminou em {formatDurationMs(localFinishedAtMs)}!
          </h2>
          <p className="mt-1 text-xs text-[#B8D4C2]">
            Aguardando {oppPlayer?.displayName ?? 'o oponente'} finalizar ({oppDone}/
            {totalCount})...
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
            disabled={localFinishedAtMs !== null}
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
            className="w-full min-w-0 bg-transparent text-[13px] text-[#E6F4EA] placeholder:text-[#8BA393]/60 focus:outline-none min-h-[38px] disabled:opacity-50"
          />
          <button
            type="submit"
            disabled={localFinishedAtMs !== null}
            aria-label="Enviar comando na batalha online"
            className="shrink-0 min-h-[40px] px-3 rounded-lg bg-[#00FF88] text-[#061009] font-semibold text-xs flex items-center gap-1.5 hover:bg-[#33FFA0] transition-colors disabled:opacity-45"
          >
            <CornerDownLeft className="w-3.5 h-3.5" aria-hidden="true" />
            <span className="hidden sm:inline">Enviar</span>
          </button>
        </form>
      </div>
    </div>
  );
}
