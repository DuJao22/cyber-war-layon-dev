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
      return `[IA-ADVERSÁRIA] Intrusão simulada detectada! Origem fictícia 10.0.0.99 iniciou varredura agressiva contra lab-gw-01.
[ORIENTAÇÃO] Comece verificando os eventos com "logs show".`;
    case 'm5-logs':
      return `[IA-ADVERSÁRIA] Padrão alterado! Tentativas rápidas de força bruta simulada detectadas em lab-web-01 (TCP 22/80).
[ORIENTAÇÃO] Execute "scan lab" para avaliar a exposição dos serviços.`;
    case 'm5-scan':
      return `[IA-ADVERSÁRIA] Tentativa de movimentação lateral fictícia em direção a lab-db-01 (10.0.0.20) interceptada parcialmente.
[ORIENTAÇÃO] Revise as regras ativas com "firewall status".`;
    case 'm5-fw-status':
      return `[IA-ADVERSÁRIA] Pico de pacotes simulados vindo de 10.0.0.99! Canal de defesa aguardando contenção imediata.
[ORIENTAÇÃO] Bloqueie a origem com "firewall block 10.0.0.99".`;
    case 'm5-fw-block':
      return `[IA-ADVERSÁRIA] Conexão de 10.0.0.99 derrubada! Tráfego hostil simulado contido com sucesso.
[ORIENTAÇÃO] Finalize com "security audit" para validar a integridade do laboratório.`;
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
      (item) => `  ${item.cmd.padEnd(23, ' ')} ${item.desc}`
    ).join('\n');
    return {
      recognized: true,
      normalizedCommand: 'help',
      outputs: [
        {
          type: 'output',
          text: `COMANDOS AUTORIZADOS (AMBIENTE FICTÍCIO E ISOLADO)\n-----------------------------------------------------------------\n${rows}\n\nDica: use Tab para autocompletar e setas ↑ / ↓ para navegar no histórico.`,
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
          text: `+------------------+----------------------------------+
| CAMPO            | VALOR                            |
+------------------+----------------------------------+
| Operador         | operator (Sessão local)          |
| Patente          | ${rankInfo.current.name.padEnd(32, ' ')} |
| XP acumulado     | ${`${progress.xp} XP`.padEnd(32, ' ')} |
| Missões          | ${`${progress.completedMissions.length}/${MISSIONS.length} concluídas`.padEnd(32, ' ')} |
| Ambiente         | Sandbox educacional isolado      |
+------------------+----------------------------------+`,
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
          text: `CYBERWAR OS — Estação de Treinamento Simulada
--------------------------------------------------
Host         : cyberwar-lab-local
Núcleo       : SimKernel 6.4.0-edu (fictício)
Arquitetura  : x86_64-sandbox
Isolamento   : 100% navegador (sem rede externa)
Serviços     : web-sim, db-sim, fw-sim, log-sim
Regras FW    : ${progress.blockedIps.length} origem(ns) bloqueada(s)
Status       : Pronto para treinamento`,
        },
      ],
    };
  }

  // network status
  if (normalized === 'network status') {
    const fwState =
      progress.blockedIps.length > 0
        ? `ATIVO (${progress.blockedIps.length} bloqueio(s))`
        : 'ATIVO (modo padrão)';
    return {
      recognized: true,
      normalizedCommand: 'network status',
      outputs: [
        {
          type: 'output',
          text: `+-----------+---------------+-----------------+----------+
| INTERFACE | ENDEREÇO IP   | MÁSCARA         | ESTADO   |
+-----------+---------------+-----------------+----------+
| eth0      | 10.0.0.10     | 255.255.255.0   | UP       |
| lab0      | 192.168.1.10  | 255.255.255.0   | UP       |
| lo        | 127.0.0.1     | 255.0.0.0       | UP       |
+-----------+---------------+-----------------+----------+
Gateway padrão : 10.0.0.1 (simulado)
Firewall local : ${fwState}`,
        },
      ],
    };
  }

  // network map
  if (normalized === 'network map') {
    const warNode = isFinalWarActive
      ? progress.blockedIps.includes('10.0.0.99')
        ? '\n  [10.0.0.99] IA-Adversária .......... [BLOQUEADO]'
        : '\n  [10.0.0.99] IA-Adversária .......... [TRÁFEGO HOSTIL SIMULADO]'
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
          text: `TOPOLOGIA DO LABORATÓRIO FICTÍCIO (10.0.0.0/24)
----------------------------------------------------------
          [Gateway: 10.0.0.1]
                   |
     +-------------+-------------+
     |             |             |
[Servidor Web] [Banco Dados] [Estação Operador]
  10.0.0.15      10.0.0.20      10.0.0.10
  HTTP/FTP       SQL-sim        operator@cyberwar

Origens externas fictícias observadas:
  [192.168.1.66] Origem anômala ........ ${anomalyNode}${warNode}`,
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
      ? '| 21/tcp   | FECHADA  | ftp-sim       | Corrigida no Blue Team    |'
      : '| 21/tcp   | ABERTA   | ftp-sim       | [ACHADO] Serviço legado   |';
    const findings: string[] = [];
    if (!ftpFixed) findings.push('- Porta FTP 21 aberta em lab-web-01 (texto claro)');
    if (!pwdFixed) findings.push('- Conta de teste com senha fraca "admin123"');
    if (!formFixed) findings.push('- Formulário /contato sem validação de entrada');
    findings.push('- Header de segurança HTTP ausente em lab-web-01');
    if (isFinalWarActive && !progress.blockedIps.includes('10.0.0.99')) {
      findings.push('- [IA] Tentativa de varredura reversa vinda de 10.0.0.99');
    }

    return {
      recognized: true,
      normalizedCommand: 'scan lab',
      outputs: [
        {
          type: 'output',
          text: `Varredura simulada concluída em 10.0.0.15 (lab-web-01) — 0,4s
+----------+----------+---------------+---------------------------+
| PORTA    | STATUS   | SERVIÇO       | OBSERVAÇÃO                |
+----------+----------+---------------+---------------------------+
${ftpLine}
| 22/tcp   | FILTRADA | ssh-sim       | Restrita à sub-rede lab   |
| 80/tcp   | ABERTA   | http-sim      | Portal de treinamento     |
| 443/tcp  | ABERTA   | https-sim     | TLS simulado ativo        |
| 5432/tcp | FILTRADA | db-sim        | Apenas tráfego interno    |
+----------+----------+---------------+---------------------------+

Resumo dos achados (${findings.length}):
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
      '21:10:02 [INFO]    auth-sim   : Sessão local iniciada por operator',
      '21:11:19 [INFO]    web-sim    : GET /status 200 OK (10.0.0.10)',
      '21:12:44 [WARN]    web-sim    : Envio com caracteres inválidos em /contato',
      '21:13:08 [ALERT]   auth-sim   : Login anômalo detectado — origem 192.168.1.66 (5 falhas)',
      blocked66
        ? '21:13:55 [DEFENSE] fw-sim     : Origem 192.168.1.66 bloqueada com sucesso (DROP)'
        : '21:13:55 [WARN]    fw-sim     : Origem 192.168.1.66 ainda possui permissão ativa',
    ];
    if (isFinalWarActive || progress.completedMissions.includes('mission-5')) {
      lines.push(
        '21:14:20 [ALERT]   ia-sim     : Rajada simulada de requisições vindas de 10.0.0.99'
      );
      lines.push(
        blocked99
          ? '21:15:01 [DEFENSE] fw-sim     : Origem 10.0.0.99 bloqueada — ofensiva contida'
          : '21:15:01 [ALERT]   ia-sim     : Tentativa de acesso lateral ao db-sim (10.0.0.99)'
      );
    }
    return {
      recognized: true,
      normalizedCommand: 'logs show',
      outputs: [
        {
          type: 'output',
          text: `LOGS RECENTES DO LABORATÓRIO (FICTÍCIOS)
----------------------------------------------------------------------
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
            .map(
              (ip, idx) =>
                `  #${idx + 1}  DENY   ${ip.padEnd(16, ' ')} -> ALL   [bloqueado manualmente]`
            )
            .join('\n');
    return {
      recognized: true,
      normalizedCommand: 'firewall status',
      outputs: [
        {
          type: 'output',
          text: `STATUS DO FIREWALL SIMULADO: ATIVO
------------------------------------------------------------
Política padrão : ALLOW saída / DENY desconhecidos
Regras base:
  ALLOW  10.0.0.0/24      -> lab-web-01:80,443
  ALLOW  10.0.0.10        -> lab-gw-01
  DENY   ANY              -> lab-db-01:5432 (externo)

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
            text: 'Uso correto: firewall block <ip-ficticio>\nExemplo: firewall block 192.168.1.66',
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
            text: `Endereço inválido: "${targetIp}". Informe um IP IPv4 fictício válido (ex.: 192.168.1.66 ou 10.0.0.99).`,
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
            ? `[FIREWALL] A origem fictícia ${targetIp} já estava na lista de bloqueio (DROP).`
            : `[FIREWALL] Regra aplicada no ambiente simulado: DENY ${targetIp} -> ALL\nOrigem fictícia ${targetIp} bloqueada com sucesso! Confira com "firewall status".`,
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
      {
        status: 'APROVADO ',
        item: 'Isolamento de rede do laboratório simulado',
      },
      {
        status: 'APROVADO ',
        item: 'Comunicação HTTPS ativa no portal fictício',
      },
      {
        status: pwdFixed ? 'APROVADO ' : 'REPROVADO',
        item: pwdFixed
          ? 'Política de senha forte aplicada na conta de teste'
          : 'Senha fraca "admin123" em conta de teste',
      },
      {
        status: formFixed ? 'APROVADO ' : 'REPROVADO',
        item: formFixed
          ? 'Validação de entrada ativada no formulário /contato'
          : 'Formulário /contato sem validação de entrada',
      },
      {
        status: ftpFixed ? 'APROVADO ' : 'REPROVADO',
        item: ftpFixed
          ? 'Porta FTP 21 fechada no servidor web simulado'
          : 'Porta FTP 21 aberta em texto claro',
      },
      {
        status: fw66 ? 'APROVADO ' : 'REPROVADO',
        item: fw66
          ? 'Origem anômala 192.168.1.66 bloqueada no firewall'
          : 'Origem anômala 192.168.1.66 ainda não bloqueada',
      },
      {
        status: 'REPROVADO',
        item: 'Header de segurança HTTP ausente em lab-web-01',
      },
    ];
    const approvedCount = rows.filter((r) => r.status.startsWith('APROVADO')).length;
    const formatted = rows.map((r) => `  [${r.status}]  ${r.item}`).join('\n');
    return {
      recognized: true,
      normalizedCommand: 'security audit',
      outputs: [
        {
          type: 'output',
          text: `AUDITORIA DE SEGURANÇA SIMULADA
------------------------------------------------------------
${formatted}

Resultado: ${approvedCount}/${rows.length} controles aprovados.
Dica: use o painel Blue Team para corrigir itens pendentes e ganhar XP.`,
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
Progresso geral: ${progress.completedMissions.length}/${MISSIONS.length} missões concluídas.
Abra a tela "Missões" ou o "Dashboard" para iniciar uma operação.`,
          },
        ],
      };
    }
    const doneSteps = progress.missionStepsDone[activeMission.id] ?? [];
    const lines = activeMission.steps.map((step) => {
      const ok = doneSteps.includes(step.id);
      return `  ${ok ? '[OK]' : '[  ]'} ${step.command} — ${step.label}`;
    });
    const remaining = activeMission.steps.length - doneSteps.length;
    return {
      recognized: true,
      normalizedCommand: 'mission status',
      outputs: [
        {
          type: 'output',
          text: `MISSÃO ${activeMission.number}: ${activeMission.title.toUpperCase()} (${activeMission.xpReward} XP)
Objetivo: ${activeMission.objective}
Passos restantes: ${remaining}/${activeMission.steps.length}
------------------------------------------------------------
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
        text: `Comando não reconhecido: "${trimmed}".\nDigite "help" para ver a lista de comandos simulados autorizados.`,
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
