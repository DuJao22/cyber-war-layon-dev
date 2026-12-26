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

export function getMission15EventText(stepId: string): string | null {
  switch (stepId) {
    case 'm15-start':
      return `[OPERAÇÃO FINAL] Alerta máximo! Onda coordenada simulada: phishing + brecha sem patch + tráfego de 10.0.0.99.
Verifique os alertas ativos do SOC para priorizar a defesa.`;
    case 'm15-mon-alerts':
      return `[OPERAÇÃO FINAL] Correlação concluída: vetor inicial veio por e-mail falso. Analise o cabeçalho suspeito.`;
    case 'm15-mail-analyze':
      return `[OPERAÇÃO FINAL] Vetor identificado! A ofensiva tenta explorar serviço sem atualização. Aplique os patches.`;
    case 'm15-patch-apply':
      return `[OPERAÇÃO FINAL] Brecha corrigida! Resta bloquear a origem hostil 10.0.0.99 no firewall.`;
    case 'm15-fw-block':
      return `[OPERAÇÃO FINAL] Canal hostil derrubado! Emita o relatório pós-incidente para encerrar a operação.`;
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
  const isFinalWarActive =
    activeMission?.id === 'mission-5' || activeMission?.id === 'mission-15';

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
          text: `COMANDOS AUTORIZADOS — AMBIENTE FICTÍCIO (${COMMAND_DOCS.length})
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
| Batalhas      | ${`${progress.battleWins}V / ${progress.battleDraws}E / ${progress.battleLosses}D`.padEnd(24, ' ')} |
| Ambiente      | Sandbox isolado          |
+---------------+--------------------------+`,
        },
      ],
    };
  }

  // sysinfo
  if (normalized === 'sysinfo') {
    const patched =
      progress.completedMissions.includes('mission-12') ||
      (progress.missionStepsDone['mission-12'] ?? []).includes('m12-patch-apply') ||
      (progress.missionStepsDone['mission-15'] ?? []).includes('m15-patch-apply');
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
Serviços   : web-sim, db-sim, fw-sim, soc-sim
Patches    : ${patched ? 'Atualizado (0 críticos)' : 'Pendentes (use patch scan)'}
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
| wlan0    | 192.168.2.10 | 255.255.255.0 | UP     |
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
    const blocked77 = progress.blockedIps.includes('192.168.1.77');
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
    if (progress.completedMissions.includes('mission-6') || activeMission?.number === 6) {
      lines.push('21:14:05 [ALERT]   mail-sim : Phishing de suporte@c1berwar-lab.test');
    }
    if (blocked77 || activeMission?.number === 14) {
      lines.push(
        blocked77
          ? '21:14:12 [DEFENSE] fw-sim   : 192.168.1.77 bloqueada (DROP)'
          : '21:14:12 [ALERT]   ids-sim  : Exfiltração simulada de 192.168.1.77'
      );
    }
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
    const mfaOk =
      progress.completedMissions.includes('mission-7') ||
      (progress.missionStepsDone['mission-7'] ?? []).includes('m7-mfa-enable');
    const backupOk =
      progress.completedMissions.includes('mission-8') ||
      (progress.missionStepsDone['mission-8'] ?? []).includes('m8-backup-verify');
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
      {
        status: mfaOk ? 'APROVADO ' : 'REPROVADO',
        item: mfaOk ? 'MFA ativo na conta' : 'MFA desativado',
      },
      {
        status: backupOk ? 'APROVADO ' : 'REPROVADO',
        item: backupOk ? 'Backup verificado (3-2-1)' : 'Backup não verificado',
      },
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

Resultado: ${approvedCount}/${rows.length} controles aprovados.`,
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
      return `  ${ok ? '[OK]' : '[  ]'} ${step.label}`;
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

  // ================= NOVOS COMANDOS (MISSÕES 6 A 15) =================

  // mail analyze
  if (normalized === 'mail analyze') {
    return {
      recognized: true,
      normalizedCommand: 'mail analyze',
      outputs: [
        {
          type: 'warn',
          text: `ANÁLISE DE E-MAIL SUSPEITO (FICTÍCIO)
------------------------------------------------------
De       : suporte@c1berwar-lab.test  (typo!)
Assunto  : "URGENTE: conta bloqueada em 10 min"
SPF/DKIM : FALHA / AUSENTE
Link     : hxxp://login-lab-verif[.]test/reset
Veredito : ALTO RISCO DE PHISHING

Sinais reais: senso de urgência exagerado, domínio
parecido com o oficial (troca "y" por "1") e SPF falho.`,
        },
      ],
    };
  }

  // mail report
  if (normalized === 'mail report') {
    return {
      recognized: true,
      normalizedCommand: 'mail report',
      outputs: [
        {
          type: 'success',
          text: `[DEFENSE] E-mail de suporte@c1berwar-lab.test movido para quarentena!
Regra anti-phishing simulada aplicada ao filtro de saída.
Lição: nunca clique em links urgentes — confira remetente e SPF.`,
        },
      ],
    };
  }

  // password check
  if (normalized === 'password check') {
    return {
      recognized: true,
      normalizedCommand: 'password check',
      outputs: [
        {
          type: 'output',
          text: `AVALIAÇÃO DE SENHAS DE TESTE (SIMULADA)
+--------------------+--------+----------------------+
| AMOSTRA            | FORÇA  | ESTIMATIVA FICTÍCIA  |
+--------------------+--------+----------------------+
| admin123           | FRACA  | < 1 segundo          |
| cyber2025          | MÉDIA  | poucas horas         |
| P@rk!Vela-94#Nuvem | FORTE  | centenas de anos     |
+--------------------+--------+----------------------+
Dica: use frases-senha longas e únicas + gerenciador.`,
        },
      ],
    };
  }

  // mfa enable
  if (normalized === 'mfa enable') {
    return {
      recognized: true,
      normalizedCommand: 'mfa enable',
      outputs: [
        {
          type: 'success',
          text: `[AUTH] Autenticação em dois fatores (MFA) ATIVADA!
Método simulado: TOTP (código temporário de 6 dígitos).
Códigos de reserva fictícios gerados com segurança.
Mesmo se uma senha vazar, o invasor é barrado sem o 2º fator.`,
        },
      ],
    };
  }

  // backup run
  if (normalized === 'backup run') {
    return {
      recognized: true,
      normalizedCommand: 'backup run',
      outputs: [
        {
          type: 'success',
          text: `[BACKUP] Snapshot isolado iniciado...
  -> web-sim-data.tar.enc  (142 MB) [OK]
  -> db-sim-dump.sql.enc   (88 MB)  [OK]
  -> configs-lab.enc       (4 MB)   [OK]
Destino: cofre-offline-01 (somente leitura)
Regra 3-2-1: 3 cópias, 2 mídias diferentes, 1 fora da rede.`,
        },
      ],
    };
  }

  // backup verify
  if (normalized === 'backup verify') {
    return {
      recognized: true,
      normalizedCommand: 'backup verify',
      outputs: [
        {
          type: 'success',
          text: `[BACKUP] Verificação de restauração simulada:
  Integridade SHA-256 : ÍNTEGRO
  Teste de restore    : 100% restaurável em ambiente limpo
  Ransomware shield   : Cópia offline inacessível ao ataque
Lição: backup só é confiável depois que você testa restaurar.`,
        },
      ],
    };
  }

  // wifi scan
  if (normalized === 'wifi scan') {
    return {
      recognized: true,
      normalizedCommand: 'wifi scan',
      outputs: [
        {
          type: 'output',
          text: `REDES WI-FI SIMULADAS PRÓXIMAS
+-----------------+----------+-------+-------------+
| SSID            | SEGUR.   | SINAL | RISCO       |
+-----------------+----------+-------+-------------+
| LAB-CORP        | WPA2     | 92%   | Médio       |
| LAB-VISITANTES  | ABERTA   | 78%   | ALTO        |
| IMPRESSORA-OLD  | WEP      | 61%   | CRÍTICO     |
+-----------------+----------+-------+-------------+
Dica: WEP e redes abertas expõem dados sem proteção.`,
        },
      ],
    };
  }

  // wifi secure
  if (normalized === 'wifi secure') {
    return {
      recognized: true,
      normalizedCommand: 'wifi secure',
      outputs: [
        {
          type: 'success',
          text: `[WI-FI] Hardening simulado aplicado:
  [OK] LAB-CORP atualizada para WPA3-Personal
  [OK] LAB-VISITANTES isolada em VLAN separada (sem acesso à LAN)
  [OK] IMPRESSORA-OLD (WEP) desativada
  [OK] WPS desabilitado no roteador do laboratório`,
        },
      ],
    };
  }

  // dns lookup
  if (normalized === 'dns lookup') {
    return {
      recognized: true,
      normalizedCommand: 'dns lookup',
      outputs: [
        {
          type: 'output',
          text: `CONSULTA DNS SIMULADA
------------------------------------------------
portal.cyberwar.test   A     10.0.0.15  (oficial)
p0rtal.cyberwar.test   A     203.0.113.44 [SUSPEITO]
mail.cyberwar.test     MX    10 mail-gw.test
cyberwar.test          TXT   "v=spf1 -all"

Atenção: "p0rtal" usa zero no lugar da letra "o"!`,
        },
      ],
    };
  }

  // dns check
  if (normalized === 'dns check') {
    return {
      recognized: true,
      normalizedCommand: 'dns check',
      outputs: [
        {
          type: 'success',
          text: `[DNS] Verificação de integridade concluída:
  DNSSEC        : VÁLIDO para cyberwar.test
  Typosquatting : p0rtal.cyberwar.test marcado para bloqueio
  Anti-spoofing : Cache limpo e verificado
Lição: sempre leia cada letra do domínio antes de digitar senhas.`,
        },
      ],
    };
  }

  // hash verify
  if (normalized === 'hash verify') {
    return {
      recognized: true,
      normalizedCommand: 'hash verify',
      outputs: [
        {
          type: 'success',
          text: `VERIFICAÇÃO DE INTEGRIDADE SHA-256 (SIMULADA)
------------------------------------------------
Arquivo   : patch-lab-v2.pkg
Esperado  : 7f8a9c12...e40b91d3
Calculado : 7f8a9c12...e40b91d3
Resultado : [MATCH] Arquivo íntegro e sem alteração!
Nota: hash prova integridade; não esconde o conteúdo.`,
        },
      ],
    };
  }

  // crypto encrypt
  if (normalized === 'crypto encrypt') {
    return {
      recognized: true,
      normalizedCommand: 'crypto encrypt',
      outputs: [
        {
          type: 'success',
          text: `[CRIPTO] Proteção de dados simulada concluída!
  Algoritmo : AES-256-GCM (padrão forte)
  Entrada   : segredo-lab-2025.txt
  Saída     : segredo-lab-2025.txt.enc
  Status    : ilegível sem a chave autorizada
Diferença: hash é mão única; criptografia pode ser revertida com chave.`,
        },
      ],
    };
  }

  // patch scan
  if (normalized === 'patch scan') {
    return {
      recognized: true,
      normalizedCommand: 'patch scan',
      outputs: [
        {
          type: 'warn',
          text: `VARREDURA DE PATCHES (SIMULADA)
+------------------+----------+----------+-----------+
| COMPONENTE       | ATUAL    | NOVA     | SEVER.    |
+------------------+----------+----------+-----------+
| web-sim-server   | 2.3.1    | 2.4.0    | CRÍTICA   |
| tls-lib-sim      | 1.1.4    | 1.2.1    | ALTA      |
| ssh-sim-daemon   | 8.9      | 9.1      | MÉDIA     |
+------------------+----------+----------+-----------+
Use "patch apply" para corrigir falhas conhecidas.`,
        },
      ],
    };
  }

  // patch apply
  if (normalized === 'patch apply') {
    return {
      recognized: true,
      normalizedCommand: 'patch apply',
      outputs: [
        {
          type: 'success',
          text: `[PATCH] Atualizações fictícias aplicadas com sucesso:
  [OK] web-sim-server 2.3.1 -> 2.4.0 (CVE-SIM-041 corrigida)
  [OK] tls-lib-sim    1.1.4 -> 1.2.1 (CVE-SIM-052 corrigida)
  [OK] ssh-sim-daemon 8.9   -> 9.1   (hardening aplicado)
Superfície conhecida reduzida!`,
        },
      ],
    };
  }

  // monitor start
  if (normalized === 'monitor start') {
    return {
      recognized: true,
      normalizedCommand: 'monitor start',
      outputs: [
        {
          type: 'info',
          text: `[SOC] Monitoramento contínuo simulado ATIVADO!
  Coletores : firewall, auth-sim, web-sim, dns-sim
  Correlação: regras de detecção em tempo real ligadas
  Próximo   : consulte os alertas correlacionados.`,
        },
      ],
    };
  }

  // monitor alerts
  if (normalized === 'monitor alerts') {
    return {
      recognized: true,
      normalizedCommand: 'monitor alerts',
      outputs: [
        {
          type: 'warn',
          text: `ALERTAS CORRELACIONADOS DO SOC (FICTÍCIOS)
+------+----------+-----------------------------------+
| ID   | NÍVEL    | DESCRIÇÃO                         |
+------+----------+-----------------------------------+
| A-01 | CRÍTICO  | Rajada anômala de 10.0.0.99       |
| A-02 | ALTO     | Exfiltração suspeita 192.168.1.77 |
| A-03 | MÉDIO    | E-mail de phishing em análise     |
+------+----------+-----------------------------------+
Priorize contenção do crítico e do alto primeiro.`,
        },
      ],
    };
  }

  // incident triage
  if (normalized === 'incident triage') {
    return {
      recognized: true,
      normalizedCommand: 'incident triage',
      outputs: [
        {
          type: 'info',
          text: `[IR] TRIAGEM DO INCIDENTE INC-2025-07 (SIMULADO)
------------------------------------------------
Classificação : SEV-2 (Alto impacto potencial)
Origem ativa  : 192.168.1.77 -> lab-web-01
Escopo        : Contas web de teste (banco isolado)
Ação imediata : Conter a origem no firewall e executar playbook.`,
        },
      ],
    };
  }

  // incident respond
  if (normalized === 'incident respond') {
    return {
      recognized: true,
      normalizedCommand: 'incident respond',
      outputs: [
        {
          type: 'success',
          text: `[IR] PLAYBOOK DE CONTENÇÃO & ERRADICAÇÃO:
  [OK] Sessões suspeitas revogadas
  [OK] Credenciais de teste rotacionadas
  [OK] Artefato simulado movido para quarentena
  [OK] Serviços validados a partir de backup íntegro
Próximo passo: documentar lições aprendidas no relatório.`,
        },
      ],
    };
  }

  // incident report
  if (normalized === 'incident report') {
    return {
      recognized: true,
      normalizedCommand: 'incident report',
      outputs: [
        {
          type: 'success',
          text: `RELATÓRIO PÓS-INCIDENTE (FICTÍCIO)
------------------------------------------------
ID         : INC-2025-07 / OP-FINAL
Status     : CONTIDO E DOCUMENTADO
Causa raiz : Vetor social + serviço desatualizado
Defesas    : Firewall, patch, MFA e backup íntegro
Lição      : Segurança é processo contínuo em camadas.`,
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
      'firewall block 192.168.1.77',
    ])
  );
  return candidates.filter((cmd) => cmd.toLowerCase().startsWith(lower));
}
