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
  getRankForXp,
  isMissionUnlocked,
  loadProgress,
  saveProgress,
} from './lib/storage';
import {
  executeTerminalCommand,
  getMission5EventText,
} from './lib/commandEngine';
import {Layout} from './components/Layout';
import {ToastStack} from './components/ToastStack';
import {MissionCompleteModal} from './components/MissionCompleteModal';
import {DashboardView} from './components/DashboardView';
import {TerminalView} from './components/TerminalView';
import {MissionsView} from './components/MissionsView';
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
      text: `CYBER WAR — Terminal Interativo Simulado (100% isolado no navegador)
Digite "help" para listar os comandos autorizados ou clique em uma sugestão abaixo.`,
    },
  ];
}

export default function App() {
  const [progress, setProgress] = useState<GameProgress>(() => loadProgress());
  const progressRef = useRef<GameProgress>(progress);
  const [activeView, setActiveView] = useState<ViewId>('dashboard');
  const [terminalEntries, setTerminalEntries] = useState<TerminalEntry[]>(() =>
    createWelcomeEntries()
  );
  const [toasts, setToasts] = useState<ToastMessage[]>([]);
  const [missionModal, setMissionModal] = useState<MissionCompletionEvent | null>(null);
  const entryCounterRef = useRef(1);

  const nextId = (prefix: string) => {
    entryCounterRef.current += 1;
    return `${prefix}-${Date.now()}-${entryCounterRef.current}`;
  };

  useEffect(() => {
    progressRef.current = progress;
    saveProgress(progress);
  }, [progress]);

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
      setToasts((prev) => [...prev.slice(-3), {id, title, description, variant}]);
      window.setTimeout(() => {
        setToasts((prev) => prev.filter((t) => t.id !== id));
      }, 4600);
    },
    []
  );

  const dismissToast = useCallback((id: string) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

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
      tryUnlock('cyber-commander', candidate.completedMissions.length >= MISSIONS.length);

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
          pushToast(
            `Conquista desbloqueada: ${def.title}`,
            def.description,
            'amber'
          );
        }
      });
    },
    [pushToast]
  );

  const handleStartMission = useCallback(
    (missionId: string) => {
      const current = progressRef.current;
      const mission = MISSIONS.find((m) => m.id === missionId);
      if (!mission) return;
      if (!isMissionUnlocked(mission, current.completedMissions)) return;

      const shouldShowWarStart =
        mission.id === 'mission-5' && !current.warEventsShown.includes('start');

      const next: GameProgress = {
        ...current,
        activeMissionId: mission.id,
        warEventsShown: shouldShowWarStart
          ? [...current.warEventsShown, 'start']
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

      appendTerminalEntries(lines);
    },
    [appendTerminalEntries, commitProgress]
  );

  const handleClearActiveMission = useCallback(() => {
    commitProgress({...progressRef.current, activeMissionId: null});
  }, [commitProgress]);

  const handleRunCommand = useCallback(
    (rawCommand: string) => {
      const trimmed = rawCommand.trim();
      if (!trimmed) return;

      const prev = progressRef.current;
      const result = executeTerminalCommand(trimmed, prev);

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
        appendTerminalEntries([
          {type: 'command', text: trimmed},
          ...result.outputs,
        ]);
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
          'Origem anômala bloqueada',
          `192.168.1.66 bloqueada no firewall (+${BLUE_TEAM_BLOCK_XP} XP).`,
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
            text: `✔ Missão ${completedEvent.mission.number} concluída (${completedEvent.mission.title})! Recompensa: +${completedEvent.xpEarned} XP.`,
          },
        ]);
        setMissionModal(completedEvent);
        pushToast(
          `Missão ${completedEvent.mission.number} concluída`,
          `+${completedEvent.xpEarned} XP adicionados ao seu perfil.`,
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
      `${RED_TEAM_VULNERABILITIES.length} vulnerabilidades fictícias encontradas em lab-web-01.`,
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
        'Origem bloqueada no firewall',
        `192.168.1.66 isolada com sucesso (+${BLUE_TEAM_BLOCK_XP} XP).`,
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
          'Checklist Blue Team concluído',
          `Todas as correções aplicadas! Bônus extra: +${BLUE_TEAM_CHECKLIST_BONUS_XP} XP.`,
          'green'
        );
      }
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
    pushToast(
      'Progresso reiniciado',
      'Você voltou para 0 XP na patente Rookie.',
      'green'
    );
  }, [commitProgress, pushToast]);

  return (
    <>
      <Layout
        activeView={activeView}
        onNavigate={setActiveView}
        xp={progress.xp}
        completedMissionsCount={progress.completedMissions.length}
      >
        {activeView === 'dashboard' && (
          <DashboardView
            progress={progress}
            onStartMission={handleStartMission}
            onNavigate={setActiveView}
          />
        )}
        {activeView === 'terminal' && (
          <TerminalView
            progress={progress}
            entries={terminalEntries}
            onRunCommand={handleRunCommand}
            onClearActiveMission={handleClearActiveMission}
          />
        )}
        {activeView === 'missions' && (
          <MissionsView
            progress={progress}
            onStartMission={handleStartMission}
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
            onResetProgress={handleResetProgress}
          />
        )}
      </Layout>

      <ToastStack toasts={toasts} onDismiss={dismissToast} />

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
