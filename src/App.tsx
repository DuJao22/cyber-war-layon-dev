import {useCallback, useEffect, useRef, useState} from 'react';
import {
  ACHIEVEMENTS,
  BLUE_TEAM_BLOCK_XP,
  BLUE_TEAM_CHECKLIST_BONUS_XP,
  BLUE_TEAM_FIXES,
  MISSIONS,
  RED_TEAM_VULNERABILITIES,
} from './data/gameData';
import type {
  GameProgress,
  MissionCompletionEvent,
  TerminalEntry,
  ToastMessage,
  ViewId,
} from './types/game';
import {
  clearProgress,
  createInitialProgress,
  formatTime,
  getNextAvailableMission,
  getRankForXp,
  isMissionUnlocked,
  loadProgress,
  saveProgress,
} from './lib/storage';
import {
  executeTerminalCommand,
  getMission15EventText,
  getMission5EventText,
} from './lib/commandEngine';
import {useOnlineStatus} from './hooks/useOnlineStatus';
import {useAuthAccount} from './hooks/useAuthAccount';
import {
  pushProgressToCloud,
  removeCloudFriend,
  saveCloudFriend,
  startPresence,
  subscribeToFriendProfiles,
  syncProfileAndProgressOnLogin,
} from './lib/cloudSync';
import type {CloudUserProfile} from './lib/cloudSync';
import {
  loadSocialState,
  saveSocialState,
} from './lib/battle/socialStorage';
import type {FriendEntry, SocialState} from './lib/battle/socialStorage';
import type {BattleMatchResult} from './lib/battle/types';
import {
  deleteBattleInvite,
  subscribeMyInvites,
} from './lib/battle/rtdbRoomService';
import type {BattleInvite} from './lib/battle/rtdbRoomService';
import {Layout} from './components/Layout';
import {ToastStack} from './components/ToastStack';
import {InviteBanner} from './components/InviteBanner';
import {MissionCompleteModal} from './components/MissionCompleteModal';
import {
  OnboardingPresentation,
  ONBOARDING_STORAGE_KEY,
} from './components/OnboardingPresentation';
import {DashboardView} from './components/DashboardView';
import {TerminalView} from './components/TerminalView';
import {MissionsView} from './components/MissionsView';
import {BattleView} from './components/BattleView';
import {TutorialView} from './components/TutorialView';
import {RedTeamView} from './components/RedTeamView';
import {BlueTeamView} from './components/BlueTeamView';
import {RankingView} from './components/RankingView';
import {ProfileView} from './components/ProfileView';

function createWelcomeEntries(): TerminalEntry[] {
  return [
    {
      id: 'welcome-1',
      type: 'info',
      timestamp: formatTime(),
      text: 'Sessão local pronta. Digite "help" para listar os comandos autorizados.',
    },
  ];
}

export default function App() {
  const [progress, setProgress] = useState<GameProgress>(() => loadProgress());
  const progressRef = useRef<GameProgress>(progress);
  const [social, setSocial] = useState<SocialState>(() => loadSocialState());
  const socialRef = useRef<SocialState>(social);
  const [friendProfiles, setFriendProfiles] = useState<
    Record<string, CloudUserProfile>
  >({});
  const [incomingInvites, setIncomingInvites] = useState<BattleInvite[]>([]);
  const [battleInitialSubTab, setBattleInitialSubTab] = useState<
    'ai' | 'online' | 'friends'
  >('ai');
  const [pendingJoinRoomCode, setPendingJoinRoomCode] = useState<string | null>(
    null
  );
  const isOnline = useOnlineStatus();
  const account = useAuthAccount();
  const syncedUidRef = useRef<string | null>(null);
  const pushTimerRef = useRef<number | null>(null);
  const [activeView, setActiveView] = useState<ViewId>('dashboard');
  const [terminalEntries, setTerminalEntries] = useState<TerminalEntry[]>(() =>
    createWelcomeEntries()
  );
  const [toasts, setToasts] = useState<ToastMessage[]>([]);
  const [missionModal, setMissionModal] = useState<MissionCompletionEvent | null>(null);
  const [presentationOpen, setPresentationOpen] = useState<boolean>(() => {
    if (typeof window === 'undefined') return false;
    try {
      const seen = window.localStorage.getItem(ONBOARDING_STORAGE_KEY) === 'true';
      if (seen) return false;
      const saved = loadProgress();
      // Do not interrupt returning players who already started playing
      const hasProgress =
        saved.xp > 0 ||
        saved.commandsExecuted > 0 ||
        saved.completedMissions.length > 0;
      return !hasProgress;
    } catch {
      return false;
    }
  });
  const entryCounterRef = useRef(1);

  const hasExistingProgress =
    progress.xp > 0 ||
    progress.commandsExecuted > 0 ||
    progress.completedMissions.length > 0;

  const markOnboardingSeen = useCallback(() => {
    try {
      window.localStorage.setItem(ONBOARDING_STORAGE_KEY, 'true');
    } catch {
      // Ignore storage errors gracefully
    }
  }, []);

  const nextId = (prefix: string) => {
    entryCounterRef.current += 1;
    return `${prefix}-${Date.now()}-${entryCounterRef.current}`;
  };

  useEffect(() => {
    progressRef.current = progress;
    saveProgress(progress);
  }, [progress]);

  useEffect(() => {
    socialRef.current = social;
    saveSocialState(social);
  }, [social]);

  const commitProgress = useCallback((next: GameProgress) => {
    progressRef.current = next;
    setProgress(next);
  }, []);

  const pushToast = useCallback(
    (
      title: string,
      description: string,
      variant: ToastMessage['variant'] = 'green'
    ) => {
      const id = nextId('toast');
      // Cap visible toasts strictly to 2 at a time
      setToasts((prev) => [...prev.slice(-1), {id, title, description, variant}]);
      window.setTimeout(() => {
        setToasts((prev) => prev.filter((t) => t.id !== id));
      }, 3600);
    },
    []
  );

  const dismissToast = useCallback((id: string) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  // Real presence + one-time non-destructive cloud merge on login
  useEffect(() => {
    const user = account.user;
    if (!user) {
      syncedUidRef.current = null;
      setFriendProfiles({});
      return;
    }

    const stopPresence = startPresence(user.uid);

    if (syncedUidRef.current !== user.uid) {
      syncedUidRef.current = user.uid;
      account.setSyncStatus('syncing');
      syncProfileAndProgressOnLogin(user, progressRef.current, socialRef.current)
        .then((res) => {
          commitProgress(res.mergedProgress);
          setSocial((prev) => ({
            ...prev,
            operatorCode: res.operatorCode,
            friends: res.mergedFriends,
            nickname:
              prev.nickname === 'Operador' && user.displayName
                ? user.displayName.trim().slice(0, 20)
                : prev.nickname,
          }));
          account.setSyncStatus('synced');
          if (res.didDownload) {
            pushToast(
              'Progresso restaurado da nuvem',
              `${res.mergedProgress.xp} XP · ${res.mergedProgress.completedMissions.length} missões sincronizadas.`,
              'green'
            );
          } else {
            pushToast(
              'Conta Google conectada',
              'Progresso e amigos sincronizados com a nuvem.',
              'green'
            );
          }
        })
        .catch(() => {
          account.setSyncStatus('error');
        });
    }

    return () => {
      stopPresence();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [account.user?.uid]);

  // Debounced cloud progress push when XP / missions / achievements / battles change
  useEffect(() => {
    const user = account.user;
    if (!user || !isOnline || syncedUidRef.current !== user.uid) return;
    if (pushTimerRef.current !== null) {
      window.clearTimeout(pushTimerRef.current);
    }
    pushTimerRef.current = window.setTimeout(() => {
      account.setSyncStatus('syncing');
      pushProgressToCloud(user, progressRef.current, socialRef.current.operatorCode)
        .then(() => {
          account.setSyncStatus('synced');
        })
        .catch(() => {
          account.setSyncStatus('error');
        });
    }, 1200);

    return () => {
      if (pushTimerRef.current !== null) {
        window.clearTimeout(pushTimerRef.current);
      }
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [
    account.user?.uid,
    isOnline,
    progress.xp,
    progress.completedMissions.length,
    progress.unlockedAchievements.length,
    progress.battlePlayed,
    progress.commandsExecuted,
    social.operatorCode,
  ]);

  // Live RTDB presence subscriptions for friends linked to Google accounts
  useEffect(() => {
    if (!account.user || !isOnline) {
      setFriendProfiles({});
      return;
    }
    return subscribeToFriendProfiles(social.friends, (profiles) => {
      setFriendProfiles(profiles);
    });
  }, [account.user, isOnline, social.friends]);

  // Global real-time battle invites listener (users/{uid}/invites)
  useEffect(() => {
    if (!account.user || !isOnline) {
      setIncomingInvites([]);
      return;
    }
    return subscribeMyInvites(account.user.uid, (invites) => {
      setIncomingInvites(invites);
    });
  }, [account.user, isOnline]);

  const handleUpdateNickname = useCallback((nickname: string) => {
    setSocial((prev) => ({...prev, nickname}));
  }, []);

  const handleAddFriend = useCallback(
    (entry: Omit<FriendEntry, 'id' | 'addedAt'>) => {
      const friend: FriendEntry = {
        ...entry,
        id: `fr-${Date.now()}-${Math.floor(Math.random() * 9999)}`,
        addedAt: new Date().toISOString(),
      };
      setSocial((prev) => ({...prev, friends: [friend, ...prev.friends]}));
      if (account.user) {
        void saveCloudFriend(account.user.uid, friend).catch(() => {
          // remains saved locally
        });
      }
    },
    [account.user]
  );

  const handleRemoveFriend = useCallback(
    (id: string) => {
      const target = socialRef.current.friends.find((f) => f.id === id);
      setSocial((prev) => ({
        ...prev,
        friends: prev.friends.filter((f) => f.id !== id),
      }));
      if (account.user && target) {
        void removeCloudFriend(account.user.uid, target.code).catch(() => {
          // ignore transient error
        });
      }
    },
    [account.user]
  );

  const handleAcceptInvite = useCallback(
    (invite: BattleInvite) => {
      if (account.user) {
        void deleteBattleInvite(account.user.uid, invite.id);
      }
      setIncomingInvites((prev) => prev.filter((i) => i.id !== invite.id));
      setBattleInitialSubTab('online');
      setPendingJoinRoomCode(invite.roomCode);
      setActiveView('battle');
    },
    [account.user]
  );

  const handleDeclineInvite = useCallback(
    (invite: BattleInvite) => {
      if (account.user) {
        void deleteBattleInvite(account.user.uid, invite.id);
      }
      setIncomingInvites((prev) => prev.filter((i) => i.id !== invite.id));
    },
    [account.user]
  );

  const appendTerminalEntries = useCallback(
    (items: Array<{type: TerminalEntry['type']; text: string}>) => {
      const ts = formatTime();
      setTerminalEntries((prev) => [
        ...prev.slice(-140),
        ...items.map((item) => ({
          id: nextId('line'),
          type: item.type,
          text: item.text,
          timestamp: ts,
        })),
      ]);
    },
    []
  );

  const applyAchievements = useCallback(
    (
      candidate: GameProgress
    ): {nextProgress: GameProgress; unlockedIds: string[]} => {
      const unlocked = new Set(candidate.unlockedAchievements);
      const newlyUnlocked: string[] = [];

      const tryUnlock = (id: string, condition: boolean) => {
        if (condition && !unlocked.has(id)) {
          unlocked.add(id);
          newlyUnlocked.push(id);
        }
      };

      tryUnlock('primeiro-comando', candidate.commandsExecuted >= 1);
      tryUnlock('primeira-missao', candidate.completedMissions.includes('mission-1'));
      tryUnlock('olho-de-aguia', candidate.redTeamFindings.length >= 3);
      tryUnlock('muralha-ativa', candidate.blockedIps.includes('192.168.1.66'));
      tryUnlock('veterano', candidate.completedMissions.length >= 3);
      tryUnlock('cyber-commander', candidate.completedMissions.length >= 5);
      tryUnlock('operador-dez', candidate.completedMissions.length >= 10);
      tryUnlock('lenda-15', candidate.completedMissions.length >= MISSIONS.length);
      tryUnlock('primeira-batalha', candidate.battleWins >= 1);
      tryUnlock('gladiador-digital', candidate.battleWins >= 3);

      if (newlyUnlocked.length === 0) {
        return {nextProgress: candidate, unlockedIds: []};
      }
      return {
        nextProgress: {...candidate, unlockedAchievements: Array.from(unlocked)},
        unlockedIds: newlyUnlocked,
      };
    },
    []
  );

  const emitAchievementToasts = useCallback(
    (unlockedIds: string[]) => {
      unlockedIds.forEach((achId) => {
        const def = ACHIEVEMENTS.find((a) => a.id === achId);
        if (def) {
          pushToast(`Conquista: ${def.title}`, def.description, 'amber');
        }
      });
    },
    [pushToast]
  );

  const handleSkipPresentation = useCallback(() => {
    markOnboardingSeen();
    setPresentationOpen(false);
    commitProgress({
      ...progressRef.current,
      tutorialInviteDismissed: true,
    });
  }, [commitProgress, markOnboardingSeen]);

  const handleOpenPresentation = useCallback(() => {
    setPresentationOpen(true);
  }, []);

  const handleOpenTutorialFromPresentation = useCallback(() => {
    markOnboardingSeen();
    setPresentationOpen(false);
    commitProgress({
      ...progressRef.current,
      tutorialInviteDismissed: true,
    });
    setActiveView('tutorial');
  }, [commitProgress, markOnboardingSeen]);

  const handleToggleReadTutorialModule = useCallback(
    (moduleId: string) => {
      const prev = progressRef.current;
      const already = prev.tutorialReadModules.includes(moduleId);
      const nextRead = already
        ? prev.tutorialReadModules.filter((id) => id !== moduleId)
        : [...prev.tutorialReadModules, moduleId];
      commitProgress({...prev, tutorialReadModules: nextRead});
    },
    [commitProgress]
  );

  const handleStartMission = useCallback(
    (missionId: string) => {
      const current = progressRef.current;
      const mission = MISSIONS.find((m) => m.id === missionId);
      if (!mission) return;
      if (!isMissionUnlocked(mission, current.completedMissions)) return;

      const shouldShowWarStart =
        mission.id === 'mission-5' && !current.warEventsShown.includes('start');
      const shouldShowBossStart =
        mission.id === 'mission-15' && !current.warEventsShown.includes('m15-start');

      const addedEvents: string[] = [];
      if (shouldShowWarStart) addedEvents.push('start');
      if (shouldShowBossStart) addedEvents.push('m15-start');

      const next: GameProgress = {
        ...current,
        activeMissionId: mission.id,
        warEventsShown:
          addedEvents.length > 0
            ? [...current.warEventsShown, ...addedEvents]
            : current.warEventsShown,
      };

      setMissionModal(null);
      commitProgress(next);
      setActiveView('terminal');

      const lines: Array<{type: TerminalEntry['type']; text: string}> = [
        {
          type: 'info',
          text: `>>> Missão ${mission.number} ativada: ${mission.title} (${mission.xpReward} XP)\nObjetivo: ${mission.objective}`,
        },
      ];

      if (shouldShowWarStart) {
        const startEvent = getMission5EventText('start');
        if (startEvent) {
          lines.push({type: 'ai-attack', text: startEvent});
        }
      }
      if (shouldShowBossStart) {
        const bossEvent = getMission15EventText('m15-start');
        if (bossEvent) {
          lines.push({type: 'ai-attack', text: bossEvent});
        }
      }

      appendTerminalEntries(lines);
    },
    [appendTerminalEntries, commitProgress]
  );

  const handlePracticeFromTutorial = useCallback(
    (view: ViewId, missionId?: string) => {
      if (missionId) {
        const current = progressRef.current;
        const mission = MISSIONS.find((m) => m.id === missionId);
        if (mission && isMissionUnlocked(mission, current.completedMissions)) {
          handleStartMission(missionId);
          return;
        }
      }
      setActiveView(view);
    },
    [handleStartMission]
  );

  const handleStartPlayingFromPresentation = useCallback(() => {
    markOnboardingSeen();
    setPresentationOpen(false);
    const current = progressRef.current;
    commitProgress({
      ...current,
      tutorialInviteDismissed: true,
    });
    const alreadyPlaying =
      current.xp > 0 ||
      current.commandsExecuted > 0 ||
      current.completedMissions.length > 0;
    if (alreadyPlaying) {
      setActiveView('dashboard');
    } else {
      handleStartMission('mission-1');
    }
  }, [commitProgress, handleStartMission, markOnboardingSeen]);

  const handleClearActiveMission = useCallback(() => {
    commitProgress({...progressRef.current, activeMissionId: null});
  }, [commitProgress]);

  const handleRunCommand = useCallback(
    (rawCommand: string) => {
      const trimmed = rawCommand.trim();
      if (!trimmed) return;

      const prev = progressRef.current;
      const result = executeTerminalCommand(trimmed, prev);

      const newLines: Array<{type: TerminalEntry['type']; text: string}> = [];

      if (result.clear) {
        setTerminalEntries([
          {
            id: nextId('clear'),
            type: 'info',
            timestamp: formatTime(),
            text: 'Tela limpa. Digite "help" para ver os comandos autorizados.',
          },
        ]);
      } else {
        newLines.push({type: 'command', text: trimmed}, ...result.outputs);
      }

      const nextHistory = [...prev.commandHistory, trimmed].slice(-50);
      let nextBlocked = prev.blockedIps;
      let nextXp = prev.xp;
      let nextBlueRewarded = prev.blueTeamBlockedRewarded;
      let blockedAnomalyToast = false;

      if (result.blockedIp && !prev.blockedIps.includes(result.blockedIp)) {
        nextBlocked = [...prev.blockedIps, result.blockedIp];
        if (
          result.blockedIp === '192.168.1.66' &&
          !prev.blueTeamBlockedRewarded
        ) {
          nextXp += BLUE_TEAM_BLOCK_XP;
          nextBlueRewarded = true;
          blockedAnomalyToast = true;
        }
      }

      const nextStepsMap = {...prev.missionStepsDone};
      const nextCompletedMissions = [...prev.completedMissions];
      const nextWarEvents = [...prev.warEventsShown];
      let nextActiveMissionId = prev.activeMissionId;
      let completedEvent: MissionCompletionEvent | null = null;
      let warEventToShow: string | null = null;

      if (prev.activeMissionId) {
        const activeMission = MISSIONS.find(
          (m) => m.id === prev.activeMissionId
        );
        if (activeMission) {
          const doneSteps = [...(nextStepsMap[activeMission.id] ?? [])];
          const matchingStep = activeMission.steps.find(
            (s) => s.command.toLowerCase() === result.normalizedCommand
          );

          if (matchingStep && !doneSteps.includes(matchingStep.id)) {
            doneSteps.push(matchingStep.id);
            nextStepsMap[activeMission.id] = doneSteps;

            if (
              activeMission.id === 'mission-5' &&
              !nextWarEvents.includes(matchingStep.id)
            ) {
              const evt = getMission5EventText(matchingStep.id);
              if (evt) {
                nextWarEvents.push(matchingStep.id);
                warEventToShow = evt;
              }
            }
            if (
              activeMission.id === 'mission-15' &&
              !nextWarEvents.includes(matchingStep.id)
            ) {
              const evt = getMission15EventText(matchingStep.id);
              if (evt) {
                nextWarEvents.push(matchingStep.id);
                warEventToShow = evt;
              }
            }
          }

          const allStepsComplete = activeMission.steps.every((s) =>
            doneSteps.includes(s.id)
          );
          if (
            allStepsComplete &&
            !nextCompletedMissions.includes(activeMission.id)
          ) {
            const previousRank = getRankForXp(nextXp).current;
            nextXp += activeMission.xpReward;
            const newRank = getRankForXp(nextXp).current;
            nextCompletedMissions.push(activeMission.id);
            nextActiveMissionId = null;

            const unlockedNext =
              MISSIONS.find((m) => m.number === activeMission.number + 1) ??
              null;

            completedEvent = {
              mission: activeMission,
              xpEarned: activeMission.xpReward,
              previousRank,
              newRank,
              unlockedNextMission: unlockedNext,
            };
          }
        }
      } else if (
        result.recognized &&
        !result.clear &&
        prev.completedMissions.length < MISSIONS.length
      ) {
        // Warn clearly when user types a command from the next available mission without starting it
        const nextMission = getNextAvailableMission(prev.completedMissions, null);
        const matchesNextMission = nextMission.steps.some(
          (s) => s.command.toLowerCase() === result.normalizedCommand
        );
        if (matchesNextMission) {
          newLines.push({
            type: 'warn',
            text: `Aviso: Inicie a missão ${nextMission.number} ("${nextMission.title}") para o comando contar no checklist e liberar +${nextMission.xpReward} XP.`,
          });
        }
      }

      if (newLines.length > 0) {
        appendTerminalEntries(newLines);
      }

      const candidate: GameProgress = {
        ...prev,
        xp: nextXp,
        commandsExecuted: prev.commandsExecuted + 1,
        commandHistory: nextHistory,
        blockedIps: nextBlocked,
        blueTeamBlockedRewarded: nextBlueRewarded,
        missionStepsDone: nextStepsMap,
        completedMissions: nextCompletedMissions,
        activeMissionId: nextActiveMissionId,
        warEventsShown: nextWarEvents,
      };

      const {nextProgress, unlockedIds} = applyAchievements(candidate);
      commitProgress(nextProgress);

      if (blockedAnomalyToast) {
        pushToast(
          'Origem bloqueada',
          `192.168.1.66 isolada (+${BLUE_TEAM_BLOCK_XP} XP).`,
          'blue'
        );
      }

      if (warEventToShow) {
        appendTerminalEntries([{type: 'ai-attack', text: warEventToShow}]);
      }

      if (completedEvent) {
        appendTerminalEntries([
          {
            type: 'success',
            text: `✔ Missão ${completedEvent.mission.number} concluída! +${completedEvent.xpEarned} XP.`,
          },
        ]);
        setMissionModal(completedEvent);
        pushToast(
          `Missão ${completedEvent.mission.number} concluída`,
          `+${completedEvent.xpEarned} XP ganhos.`,
          'green'
        );
      }

      emitAchievementToasts(unlockedIds);
    },
    [
      appendTerminalEntries,
      applyAchievements,
      commitProgress,
      emitAchievementToasts,
      pushToast,
    ]
  );

  const handleCompleteRedTeamScan = useCallback(() => {
    commitProgress({...progressRef.current, redTeamScanned: true});
    pushToast(
      'Varredura concluída',
      `${RED_TEAM_VULNERABILITIES.length} falhas fictícias encontradas.`,
      'red'
    );
  }, [commitProgress, pushToast]);

  const handleRegisterVulnerability = useCallback(
    (vulnId: string) => {
      const prev = progressRef.current;
      const vuln = RED_TEAM_VULNERABILITIES.find((v) => v.id === vulnId);
      if (!vuln || prev.redTeamFindings.includes(vulnId)) return;

      const candidate: GameProgress = {
        ...prev,
        xp: prev.xp + vuln.xpReward,
        redTeamFindings: [...prev.redTeamFindings, vulnId],
      };

      const {nextProgress, unlockedIds} = applyAchievements(candidate);
      commitProgress(nextProgress);

      pushToast(
        'Descoberta registrada',
        `${vuln.title} (+${vuln.xpReward} XP).`,
        'red'
      );
      emitAchievementToasts(unlockedIds);
    },
    [applyAchievements, commitProgress, emitAchievementToasts, pushToast]
  );

  const handleBlueTeamBlockAnomaly = useCallback(() => {
    const prev = progressRef.current;
    const anomalyIp = '192.168.1.66';
    const alreadyBlocked = prev.blockedIps.includes(anomalyIp);
    const nextBlocked = alreadyBlocked
      ? prev.blockedIps
      : [...prev.blockedIps, anomalyIp];
    let nextXp = prev.xp;
    let nextRewarded = prev.blueTeamBlockedRewarded;
    let grantToast = false;

    if (!prev.blueTeamBlockedRewarded) {
      nextXp += BLUE_TEAM_BLOCK_XP;
      nextRewarded = true;
      grantToast = true;
    }

    const candidate: GameProgress = {
      ...prev,
      xp: nextXp,
      blockedIps: nextBlocked,
      blueTeamBlockedRewarded: nextRewarded,
    };

    const {nextProgress, unlockedIds} = applyAchievements(candidate);
    commitProgress(nextProgress);

    if (grantToast) {
      pushToast(
        'Origem bloqueada',
        `192.168.1.66 isolada (+${BLUE_TEAM_BLOCK_XP} XP).`,
        'blue'
      );
    }
    emitAchievementToasts(unlockedIds);
  }, [applyAchievements, commitProgress, emitAchievementToasts, pushToast]);

  const handleToggleBlueTeamFix = useCallback(
    (fixId: string) => {
      const prev = progressRef.current;
      const fix = BLUE_TEAM_FIXES.find((f) => f.id === fixId);
      if (!fix || prev.blueTeamFixes.includes(fixId)) return;

      const nextFixes = [...prev.blueTeamFixes, fixId];
      let nextXp = prev.xp + fix.xpReward;
      let nextBonus = prev.blueTeamBonusRewarded;
      let bonusToast = false;

      const allDone = BLUE_TEAM_FIXES.every((f) => nextFixes.includes(f.id));
      if (allDone && !prev.blueTeamBonusRewarded) {
        nextXp += BLUE_TEAM_CHECKLIST_BONUS_XP;
        nextBonus = true;
        bonusToast = true;
      }

      const candidate: GameProgress = {
        ...prev,
        xp: nextXp,
        blueTeamFixes: nextFixes,
        blueTeamBonusRewarded: nextBonus,
      };

      const {nextProgress, unlockedIds} = applyAchievements(candidate);
      commitProgress(nextProgress);

      pushToast(
        'Correção aplicada',
        `${fix.title} (+${fix.xpReward} XP).`,
        'blue'
      );
      if (bonusToast) {
        pushToast(
          'Checklist Blue Team completo',
          `Bônus extra: +${BLUE_TEAM_CHECKLIST_BONUS_XP} XP.`,
          'green'
        );
      }
      emitAchievementToasts(unlockedIds);
    },
    [applyAchievements, commitProgress, emitAchievementToasts, pushToast]
  );

  const handleFinishBattle = useCallback(
    (result: BattleMatchResult) => {
      const prev = progressRef.current;
      const winInc = result.winner === 'local' ? 1 : 0;
      const drawInc = result.winner === 'draw' ? 1 : 0;
      const lossInc = result.winner === 'opponent' ? 1 : 0;
      const nextBest =
        result.winner === 'local' && result.local.finishedAtMs !== null
          ? prev.battleBestTimeMs === null
            ? result.local.finishedAtMs
            : Math.min(prev.battleBestTimeMs, result.local.finishedAtMs)
          : prev.battleBestTimeMs;

      const candidate: GameProgress = {
        ...prev,
        xp: prev.xp + result.xpEarned,
        battleWins: prev.battleWins + winInc,
        battleDraws: prev.battleDraws + drawInc,
        battleLosses: prev.battleLosses + lossInc,
        battlePlayed: prev.battlePlayed + 1,
        battleBestTimeMs: nextBest,
      };

      const {nextProgress, unlockedIds} = applyAchievements(candidate);
      commitProgress(nextProgress);

      pushToast(
        result.winner === 'local'
          ? 'Vitória na Batalha!'
          : result.winner === 'draw'
            ? 'Empate na Batalha'
            : 'Batalha concluída',
        `+${result.xpEarned} XP adicionados ao seu progresso.`,
        result.winner === 'local'
          ? 'green'
          : result.winner === 'draw'
            ? 'amber'
            : 'red'
      );
      emitAchievementToasts(unlockedIds);
    },
    [applyAchievements, commitProgress, emitAchievementToasts, pushToast]
  );

  const handleResetProgress = useCallback(() => {
    clearProgress();
    const fresh = createInitialProgress();
    commitProgress(fresh);
    setTerminalEntries(createWelcomeEntries());
    setMissionModal(null);
    setActiveView('dashboard');
    pushToast('Progresso reiniciado', 'Você voltou para 0 XP (Rookie).', 'green');
  }, [commitProgress, pushToast]);

  return (
    <>
      <Layout
        activeView={activeView}
        onNavigate={setActiveView}
        xp={progress.xp}
        completedMissionsCount={progress.completedMissions.length}
        isOnline={isOnline}
      >
        {activeView === 'dashboard' && (
          <DashboardView
            progress={progress}
            account={account}
            operatorCode={social.operatorCode}
            isOnline={isOnline}
            onStartMission={handleStartMission}
            onNavigate={setActiveView}
            onOpenPresentation={handleOpenPresentation}
          />
        )}
        {activeView === 'terminal' && (
          <TerminalView
            progress={progress}
            entries={terminalEntries}
            onRunCommand={handleRunCommand}
            onStartMission={handleStartMission}
            onClearActiveMission={handleClearActiveMission}
          />
        )}
        {activeView === 'missions' && (
          <MissionsView
            progress={progress}
            onStartMission={handleStartMission}
          />
        )}
        {activeView === 'battle' && (
          <BattleView
            progress={progress}
            account={account}
            social={social}
            friendProfiles={friendProfiles}
            isOnline={isOnline}
            initialSubTab={battleInitialSubTab}
            pendingJoinRoomCode={pendingJoinRoomCode}
            onClearPendingJoinRoomCode={() => setPendingJoinRoomCode(null)}
            onUpdateNickname={handleUpdateNickname}
            onAddFriend={handleAddFriend}
            onRemoveFriend={handleRemoveFriend}
            onFinishBattle={handleFinishBattle}
            onExitToDashboard={() => setActiveView('dashboard')}
          />
        )}
        {activeView === 'tutorial' && (
          <TutorialView
            progress={progress}
            onToggleReadModule={handleToggleReadTutorialModule}
            onPractice={handlePracticeFromTutorial}
            onOpenPresentation={handleOpenPresentation}
          />
        )}
        {activeView === 'redteam' && (
          <RedTeamView
            progress={progress}
            onCompleteScan={handleCompleteRedTeamScan}
            onRegisterFinding={handleRegisterVulnerability}
          />
        )}
        {activeView === 'blueteam' && (
          <BlueTeamView
            progress={progress}
            onBlockAnomalyIp={handleBlueTeamBlockAnomaly}
            onToggleFix={handleToggleBlueTeamFix}
          />
        )}
        {activeView === 'ranking' && <RankingView progress={progress} />}
        {activeView === 'profile' && (
          <ProfileView
            progress={progress}
            account={account}
            operatorCode={social.operatorCode}
            onResetProgress={handleResetProgress}
          />
        )}
      </Layout>

      <ToastStack toasts={toasts} onDismiss={dismissToast} />

      <InviteBanner
        invites={incomingInvites}
        onAccept={handleAcceptInvite}
        onDecline={handleDeclineInvite}
      />

      <OnboardingPresentation
        open={presentationOpen}
        hasExistingProgress={hasExistingProgress}
        onSkip={handleSkipPresentation}
        onStartPlaying={handleStartPlayingFromPresentation}
        onOpenTutorial={handleOpenTutorialFromPresentation}
      />

      <MissionCompleteModal
        event={missionModal}
        onClose={() => setMissionModal(null)}
        onStartNextMission={handleStartMission}
        onGoToMissions={() => {
          setMissionModal(null);
          setActiveView('missions');
        }}
      />
    </>
  );
}
