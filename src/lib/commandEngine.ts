import {COMMAND_DOCS, COMMAND_SUGGESTIONS, MISSIONS} from '../data/gameData';
import type {GameProgress, TerminalLineType} from '../types/game';
import {getRankForXp, isValidSimulatedIp} from './storage';

export interface CommandOutput {
  type: TerminalLineType;
  text: string;
}

export interface CommandResult {
  outputs: CommandOutput[];
  clear?: boolean;
  blockedIp?: string;
  normalizedCommand: string;
  recognized: boolean;
}

export function getMission5EventText(stepId: string): string | null {
  switch (stepId) {
    case 'start':
      return `[IA-ADVERSÁRIA] Intrusão simulada detectada! Origem fictícia 10.0.0.99 iniciou varredura contra lab-gw-01.
[ORIENTAÇÃO] Comece verificando os eventos com "logs show".`;
    case 'm5-logs':
      return `[IA-ADVERSÁRIA] Tentativas rápidas de força bruta simulada detectadas em lab-web-01 (TCP 22/80).
[ORIENTAÇÃO] Execute "scan lab" para avaliar os serviços.`;
    case 'm5-scan':
      return `[IA-ADVERSÁRIA] Movimentação lateral fictícia rumo a lab-db-01 (10.0.0.20) interceptada parcialmente.
[ORIENTAÇÃO] Revise as regras com "firewall status".`;
    case 'm5-fw-status':
      return `[IA-ADVERSÁRIA] Pico de pacotes simulados vindo de 10.0.0.99! Aguardando contenção imediata.
[ORIENTAÇÃO] Bloqueie a origem com "firewall block 10.0.0.99".`;
    case 'm5-fw-block':
      return `[IA-ADVERSÁRIA] Conexão de 10.0.0.99 derrubada! Tráfego hostil simulado contido.
[ORIENTAÇÃO] Finalize com "security audit" para validar o laboratório.`;
    default:
      return null;
  }
}

export function executeTerminalCommand(
  rawInput: string,
  progress: GameProgress
): CommandResult {
  const trimmed = rawInput.trim();
  const normalized = trimmed.replace(/\s+/g, ' ').toLowerCase();

  if (!normalized) {
    return {outputs: [], normalizedCommand: '', recognized: true};
  }

  const rankInfo = getRankForXp(progress.xp);
  const activeMission = progress.activeMissionId
    ? MISSIONS.find((m) => m.id === progress.activeMissionId) ?? null
    : null;
  const isFinalWarActive = activeMission?.id === 'mission-5';

  // help
  if (normalized === 'help') {
    const rows = COMMAND_DOCS.map(
      (item) => `  ${item.cmd.padEnd(20, ' ')} ${item.desc}`
    ).join('\n');
    return {
      recognized: true,
      normalizedCommand: 'help',
      outputs: [
        {
          type: 'output',
          text: `COMANDOS AUTORIZADOS (AMBIENTE FICTÍCIO)
------------------------------------------------------------
${rows}

Atalhos: Tab autocompleta | Setas ↑/↓ navegam no histórico`,
        },
      ],
    };
  }

  // clear
  if (normalized === 'clear') {
    return {
      recognized: true,
      normalizedCommand: 'clear',
      clear: true,
      outputs: [],
    };
  }

  // whoami
  if (normalized === 'whoami') {
    return {
      recognized: true,
      normalizedCommand: 'whoami',
      outputs: [
        {
          type: 'output',
          text: `+---------------+--------------------------+
| CAMPO         | VALOR                    |
+---------------+--------------------------+
| Operador      | operator (local)         |
| Patente       | ${rankInfo.current.name.padEnd(24, ' ')} |
| XP acumulado  | ${`${progress.xp} XP`.padEnd(24, ' ')} |
| Missões       | ${`${progress.completedMissions.length}/${MISSIONS.length} concluídas`.padEnd(24, ' ')} |
| Ambiente      | Sandbox isolado          |
+---------------+--------------------------+`,
        },
      ],
    };
  }

  // sysinfo
  if (normalized === 'sysinfo') {
    return {
      recognized: true,
      normalizedCommand: 'sysinfo',
      outputs: [
        {
          type: 'output',
          text: `CYBERWAR OS — Estação Simulada
------------------------------------------
Host       : cyberwar-lab-local
Núcleo     : SimKernel 6.4.0-edu
Isolamento : 100% navegador (offline ok)
Serviços   : web-sim, db-sim, fw-sim
Regras FW  : ${progress.blockedIps.length} origem(ns) bloqueada(s)
Status     : Pronto para treinamento`,
        },
      ],
    };
  }

  // network status
  if (normalized === 'network status') {
    const fwState =
      progress.blockedIps.length > 0
        ? `ATIVO (${progress.blockedIps.length} bloqueio)`
        : 'ATIVO (padrão)';
    return {
      recognized: true,
      normalizedCommand: 'network status',
      outputs: [
        {
          type: 'output',
          text: `+----------+--------------+---------------+--------+
| IFACE    | ENDEREÇO IP  | MÁSCARA       | ESTADO |
+----------+--------------+---------------+--------+
| eth0     | 10.0.0.10    | 255.255.255.0 | UP     |
| lab0     | 192.168.1.10 | 255.255.255.0 | UP     |
| lo       | 127.0.0.1    | 255.0.0.0     | UP     |
+----------+--------------+---------------+--------+
Gateway : 10.0.0.1 (simulado)
Firewall: ${fwState}`,
        },
      ],
    };
  }

  // network map
  if (normalized === 'network map') {
    const warNode = isFinalWarActive
      ? progress.blockedIps.includes('10.0.0.99')
        ? '\n  10.0.0.99    IA-Adversária [BLOQUEADO]'
        : '\n  10.0.0.99    IA-Adversária [TRÁFEGO HOSTIL]'
      : '';
    const anomalyNode = progress.blockedIps.includes('192.168.1.66')
      ? '[BLOQUEADO]'
      : '[ALERTA]';

    return {
      recognized: true,
      normalizedCommand: 'network map',
      outputs: [
        {
          type: 'output',
          text: `TOPOLOGIA DO LABORATÓRIO (10.0.0.0/24)
------------------------------------------------
        [Gateway: 10.0.0.1]
                 |
    +------------+------------+
    |            |            |
[Web Lab]    [DB Sim]    [Operador]
10.0.0.15    10.0.0.20   10.0.0.10
HTTP/FTP     SQL-sim     local

Origens externas fictícias:
  192.168.1.66 Origem anômala ${anomalyNode}${warNode}`,
        },
      ],
    };
  }

  // scan lab
  if (normalized === 'scan lab') {
    const ftpFixed = progress.blueTeamFixes.includes('fix-close-ftp');
    const pwdFixed = progress.blueTeamFixes.includes('fix-weak-password');
    const formFixed = progress.blueTeamFixes.includes('fix-form-validation');
    const ftpLine = ftpFixed
      ? '| 21/tcp   | FECHADA  | ftp-sim   | Corrigida   |'
      : '| 21/tcp   | ABERTA   | ftp-sim   | [ACHADO]    |';
    const findings: string[] = [];
    if (!ftpFixed) findings.push('- Porta FTP 21 aberta em lab-web-01');
    if (!pwdFixed) findings.push('- Senha fraca "admin123" em conta teste');
    if (!formFixed) findings.push('- Formulário /contato sem validação');
    findings.push('- Header HTTP de segurança ausente');
    if (isFinalWarActive && !progress.blockedIps.includes('10.0.0.99')) {
      findings.push('- [IA] Varredura reversa de 10.0.0.99');
    }

    return {
      recognized: true,
      normalizedCommand: 'scan lab',
      outputs: [
        {
          type: 'output',
          text: `Varredura simulada em 10.0.0.15 (lab-web-01) — 0,1s
+----------+----------+-----------+-------------+
| PORTA    | STATUS   | SERVIÇO   | NOTA        |
+----------+----------+-----------+-------------+
${ftpLine}
| 22/tcp   | FILTRADA | ssh-sim   | Rede local  |
| 80/tcp   | ABERTA   | http-sim  | Portal lab  |
| 443/tcp  | ABERTA   | https-sim | TLS ativo   |
| 5432/tcp | FILTRADA | db-sim    | Só interno  |
+----------+----------+-----------+-------------+

Achados (${findings.length}):
${findings.join('\n')}`,
        },
      ],
    };
  }

  // logs show
  if (normalized === 'logs show') {
    const blocked66 = progress.blockedIps.includes('192.168.1.66');
    const blocked99 = progress.blockedIps.includes('10.0.0.99');
    const lines = [
      '21:10:02 [INFO]    auth-sim : Sessão local iniciada',
      '21:11:19 [INFO]    web-sim  : GET /status 200 OK',
      '21:12:44 [WARN]    web-sim  : Entrada inválida em /contato',
      '21:13:08 [ALERT]   auth-sim : Login anômalo 192.168.1.66 (5 falhas)',
      blocked66
        ? '21:13:55 [DEFENSE] fw-sim   : 192.168.1.66 bloqueada (DROP)'
        : '21:13:55 [WARN]    fw-sim   : 192.168.1.66 ainda permitida',
    ];
    if (isFinalWarActive || progress.completedMissions.includes('mission-5')) {
      lines.push('21:14:20 [ALERT]   ia-sim   : Rajada simulada de 10.0.0.99');
      lines.push(
        blocked99
          ? '21:15:01 [DEFENSE] fw-sim   : 10.0.0.99 bloqueada — contida'
          : '21:15:01 [ALERT]   ia-sim   : Acesso lateral de 10.0.0.99'
      );
    }
    return {
      recognized: true,
      normalizedCommand: 'logs show',
      outputs: [
        {
          type: 'output',
          text: `LOGS RECENTES DO LABORATÓRIO (FICTÍCIOS)
----------------------------------------------------------
${lines.join('\n')}`,
        },
      ],
    };
  }

  // firewall status
  if (normalized === 'firewall status') {
    const blockedSection =
      progress.blockedIps.length === 0
        ? '  (nenhuma origem bloqueada ainda)'
        : progress.blockedIps
            .map((ip, idx) => `  #${idx + 1} DENY  ${ip.padEnd(15, ' ')} -> ALL`)
            .join('\n');
    return {
      recognized: true,
      normalizedCommand: 'firewall status',
      outputs: [
        {
          type: 'output',
          text: `FIREWALL SIMULADO: ATIVO
--------------------------------------------
Política: ALLOW saída / DENY desconhecidos
Regras base:
  ALLOW  10.0.0.0/24  -> lab-web-01:80,443
  ALLOW  10.0.0.10    -> lab-gw-01
  DENY   ANY          -> lab-db-01:5432

Origens bloqueadas (${progress.blockedIps.length}):
${blockedSection}`,
        },
      ],
    };
  }

  // firewall block <ip>
  if (normalized.startsWith('firewall block')) {
    const parts = trimmed.split(/\s+/);
    if (parts.length < 3) {
      return {
        recognized: true,
        normalizedCommand: normalized,
        outputs: [
          {
            type: 'warn',
            text: 'Uso: firewall block <ip-ficticio>\nExemplo: firewall block 192.168.1.66',
          },
        ],
      };
    }
    const targetIp = parts[2];
    if (!isValidSimulatedIp(targetIp)) {
      return {
        recognized: true,
        normalizedCommand: normalized,
        outputs: [
          {
            type: 'error',
            text: `Endereço inválido: "${targetIp}". Informe um IPv4 fictício (ex.: 192.168.1.66).`,
          },
        ],
      };
    }
    const alreadyBlocked = progress.blockedIps.includes(targetIp);
    return {
      recognized: true,
      normalizedCommand: `firewall block ${targetIp}`,
      blockedIp: targetIp,
      outputs: [
        {
          type: 'success',
          text: alreadyBlocked
            ? `[FIREWALL] Origem ${targetIp} já estava bloqueada (DROP).`
            : `[FIREWALL] Regra aplicada: DENY ${targetIp} -> ALL\nOrigem ${targetIp} bloqueada! Confira com "firewall status".`,
        },
      ],
    };
  }

  // security audit
  if (normalized === 'security audit') {
    const pwdFixed = progress.blueTeamFixes.includes('fix-weak-password');
    const formFixed = progress.blueTeamFixes.includes('fix-form-validation');
    const ftpFixed = progress.blueTeamFixes.includes('fix-close-ftp');
    const fw66 = progress.blockedIps.includes('192.168.1.66');
    const rows = [
      {status: 'APROVADO ', item: 'Isolamento local do laboratório'},
      {status: 'APROVADO ', item: 'HTTPS ativo no portal fictício'},
      {
        status: pwdFixed ? 'APROVADO ' : 'REPROVADO',
        item: pwdFixed ? 'Senha forte aplicada' : 'Senha fraca "admin123"',
      },
      {
        status: formFixed ? 'APROVADO ' : 'REPROVADO',
        item: formFixed ? 'Validação em /contato ativa' : 'Formulário /contato sem validação',
      },
      {
        status: ftpFixed ? 'APROVADO ' : 'REPROVADO',
        item: ftpFixed ? 'Porta FTP 21 fechada' : 'Porta FTP 21 aberta',
      },
      {
        status: fw66 ? 'APROVADO ' : 'REPROVADO',
        item: fw66 ? '192.168.1.66 bloqueada' : '192.168.1.66 não bloqueada',
      },
      {status: 'REPROVADO', item: 'Header HTTP de segurança ausente'},
    ];
    const approvedCount = rows.filter((r) => r.status.startsWith('APROVADO')).length;
    const formatted = rows.map((r) => `  [${r.status}] ${r.item}`).join('\n');
    return {
      recognized: true,
      normalizedCommand: 'security audit',
      outputs: [
        {
          type: 'output',
          text: `AUDITORIA DE SEGURANÇA SIMULADA
--------------------------------------------------
${formatted}

Resultado: ${approvedCount}/${rows.length} controles aprovados.
Dica: corrija itens pendentes no Blue Team.`,
        },
      ],
    };
  }

  // mission status
  if (normalized === 'mission status') {
    if (!activeMission) {
      return {
        recognized: true,
        normalizedCommand: 'mission status',
        outputs: [
          {
            type: 'info',
            text: `Nenhuma missão ativa no momento.
Progresso: ${progress.completedMissions.length}/${MISSIONS.length} missões concluídas.
Clique em "Iniciar missão" para o próximo passo contar.`,
          },
        ],
      };
    }
    const doneSteps = progress.missionStepsDone[activeMission.id] ?? [];
    const lines = activeMission.steps.map((step) => {
      const ok = doneSteps.includes(step.id);
      return `  ${ok ? '[OK]' : '[  ]'} ${step.command}`;
    });
    const remaining = activeMission.steps.length - doneSteps.length;
    return {
      recognized: true,
      normalizedCommand: 'mission status',
      outputs: [
        {
          type: 'output',
          text: `MISSÃO ${activeMission.number}: ${activeMission.title.toUpperCase()} (${activeMission.xpReward} XP)
Restam: ${remaining}/${activeMission.steps.length} passos
--------------------------------------------
${lines.join('\n')}`,
        },
      ],
    };
  }

  // Unknown command
  return {
    recognized: false,
    normalizedCommand: normalized,
    outputs: [
      {
        type: 'error',
        text: `Comando não reconhecido: "${trimmed}".\nDigite "help" para ver os comandos autorizados.`,
      },
    ],
  };
}

export function getAutocompleteMatches(input: string): string[] {
  const lower = input.toLowerCase();
  if (!lower.trim()) return [...COMMAND_SUGGESTIONS];
  const candidates = Array.from(
    new Set([
      ...COMMAND_SUGGESTIONS,
      'firewall block 10.0.0.99',
      'firewall block 192.168.1.66',
    ])
  );
  return candidates.filter((cmd) => cmd.toLowerCase().startsWith(lower));
}
