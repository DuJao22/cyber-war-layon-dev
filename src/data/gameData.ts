import type {
  AchievementDef,
  BlueTeamFixDef,
  MissionDef,
  RankInfo,
  RankingEntry,
  VulnerabilityDef,
} from '../types/game';

export const STORAGE_KEY = 'cyber-war-progress-v1';

// Thresholds up to 7500 XP match v1 exactly so returning players keep their earned rank.
export const RANKS: RankInfo[] = [
  {name: 'Rookie', minXp: 0, code: 'RK-01'},
  {name: 'Script Learner', minXp: 100, code: 'SL-02'},
  {name: 'Junior Analyst', minXp: 300, code: 'JA-03'},
  {name: 'Security Operator', minXp: 650, code: 'SO-04'},
  {name: 'Ethical Hacker', minXp: 1150, code: 'EH-05'},
  {name: 'Penetration Tester', minXp: 2150, code: 'PT-06'},
  {name: 'Security Engineer', minXp: 3000, code: 'SE-07'},
  {name: 'Cyber Specialist', minXp: 4000, code: 'CS-08'},
  {name: 'Elite Operator', minXp: 5500, code: 'EO-09'},
  {name: 'Cyber Commander', minXp: 7500, code: 'CC-10'},
  {name: 'SOC Architect', minXp: 9500, code: 'SA-11'},
  {name: 'Principal Defender', minXp: 11500, code: 'PD-12'},
  {name: 'Cyber Legend', minXp: 13500, code: 'CL-13'},
];

export const MISSIONS: MissionDef[] = [
  {
    id: 'mission-1',
    number: 1,
    title: 'Primeiro Acesso',
    theme: 'Terminal · Reconhecimento',
    description:
      'Familiarize-se com o terminal do laboratório simulado, verifique sua identidade de operador e colete as informações básicas do sistema.',
    objective: 'Executar comandos iniciais de reconhecimento local no Terminal.',
    xpReward: 100,
    steps: [
      {id: 'm1-help', command: 'help', label: 'Listar comandos autorizados (help)'},
      {id: 'm1-whoami', command: 'whoami', label: 'Consultar identidade e patente (whoami)'},
      {id: 'm1-sysinfo', command: 'sysinfo', label: 'Inspecionar informações do sistema (sysinfo)'},
    ],
  },
  {
    id: 'mission-2',
    number: 2,
    title: 'Mapeamento de Rede',
    theme: 'Rede · Topologia',
    description:
      'Identifique as interfaces ativas, visualize a topologia interna do laboratório fictício e execute uma varredura nos serviços simulados.',
    objective: 'Mapear hosts, interfaces e portas abertas na rede de treinamento.',
    xpReward: 200,
    steps: [
      {
        id: 'm2-net-status',
        command: 'network status',
        label: 'Verificar interfaces de rede (network status)',
      },
      {
        id: 'm2-net-map',
        command: 'network map',
        label: 'Visualizar mapa da rede (network map)',
      },
      {
        id: 'm2-scan',
        command: 'scan lab',
        label: 'Executar varredura de serviços (scan lab)',
      },
    ],
  },
  {
    id: 'mission-3',
    number: 3,
    title: 'Segurança Web',
    theme: 'Web · Auditoria',
    description:
      'Investigue vulnerabilidades na aplicação fictícia do laboratório por meio de varredura, auditoria de segurança e revisão de logs recentes.',
    objective: 'Localizar falhas de configuração e indícios suspeitos nos registros.',
    xpReward: 350,
    steps: [
      {
        id: 'm3-scan',
        command: 'scan lab',
        label: 'Identificar serviços expostos (scan lab)',
      },
      {
        id: 'm3-audit',
        command: 'security audit',
        label: 'Executar auditoria de segurança (security audit)',
      },
      {
        id: 'm3-logs',
        command: 'logs show',
        label: 'Revisar logs em busca de anomalias (logs show)',
      },
    ],
  },
  {
    id: 'mission-4',
    number: 4,
    title: 'Proteger o Servidor',
    theme: 'Blue Team · Firewall',
    description:
      'Um acesso anômalo foi detectado vindo do endereço fictício 192.168.1.66. Inspecione os logs, confira o firewall e bloqueie a origem.',
    objective: 'Conter a origem suspeita 192.168.1.66 usando o firewall simulado.',
    xpReward: 500,
    steps: [
      {
        id: 'm4-logs',
        command: 'logs show',
        label: 'Confirmar evento anômalo (logs show)',
      },
      {
        id: 'm4-fw-status',
        command: 'firewall status',
        label: 'Verificar regras atuais (firewall status)',
      },
      {
        id: 'm4-fw-block',
        command: 'firewall block 192.168.1.66',
        label: 'Bloquear origem (firewall block 192.168.1.66)',
      },
    ],
  },
  {
    id: 'mission-5',
    number: 5,
    title: 'Guerra Cibernética',
    theme: 'IA simulada · Defesa',
    description:
      'Operação contra uma IA adversária simulada. Monitore os ataques narrados no terminal, neutralize a origem 10.0.0.99 e conclua a auditoria.',
    objective: 'Defender o laboratório durante uma ofensiva simulada de múltiplas etapas.',
    xpReward: 1000,
    isFinalWar: true,
    steps: [
      {
        id: 'm5-logs',
        command: 'logs show',
        label: 'Rastrear o ataque simulado (logs show)',
      },
      {
        id: 'm5-scan',
        command: 'scan lab',
        label: 'Reavaliar superfície do laboratório (scan lab)',
      },
      {
        id: 'm5-fw-status',
        command: 'firewall status',
        label: 'Auditar status do firewall (firewall status)',
      },
      {
        id: 'm5-fw-block',
        command: 'firewall block 10.0.0.99',
        label: 'Neutralizar origem (firewall block 10.0.0.99)',
      },
      {
        id: 'm5-audit',
        command: 'security audit',
        label: 'Validar postura final (security audit)',
      },
    ],
  },
  // --- NOVAS MISSÕES (6 a 15) ---
  {
    id: 'mission-6',
    number: 6,
    title: 'Phishing e E-mail Falso',
    theme: 'E-mail · Engenharia Social',
    description:
      'Um e-mail urgente pede troca imediata de senha no laboratório. Inspecione os cabeçalhos fictícios, reporte a mensagem suspeita e revise os registros.',
    objective: 'Detectar sinais de phishing (remetente falso, link enganoso, SPF/DKIM).',
    xpReward: 600,
    steps: [
      {
        id: 'm6-mail-analyze',
        command: 'mail analyze',
        label: 'Analisar cabeçalho e link suspeito (mail analyze)',
      },
      {
        id: 'm6-mail-report',
        command: 'mail report',
        label: 'Denunciar o e-mail de phishing (mail report)',
      },
      {
        id: 'm6-logs',
        command: 'logs show',
        label: 'Checar se houve clique nos logs (logs show)',
      },
    ],
  },
  {
    id: 'mission-7',
    number: 7,
    title: 'Senhas Fortes e MFA',
    theme: 'Acesso · Autenticação',
    description:
      'Avalie a força das credenciais simuladas, ative o segundo fator de autenticação (MFA) e confirme a melhoria na auditoria.',
    objective: 'Reduzir risco de invasão por credencial fraca com senha longa e MFA.',
    xpReward: 700,
    steps: [
      {
        id: 'm7-pwd-check',
        command: 'password check',
        label: 'Avaliar robustez das senhas (password check)',
      },
      {
        id: 'm7-mfa-enable',
        command: 'mfa enable',
        label: 'Ativar segundo fator MFA (mfa enable)',
      },
      {
        id: 'm7-audit',
        command: 'security audit',
        label: 'Confirmar controles na auditoria (security audit)',
      },
    ],
  },
  {
    id: 'mission-8',
    number: 8,
    title: 'Backup e Ransomware',
    theme: 'Recuperação · Continuidade',
    description:
      'Um alerta simulado de ransomware ameaça arquivos do laboratório. Execute backup isolado, verifique integridade e confirme logs e firewall.',
    objective: 'Aplicar regra de backup 3-2-1 e validar restauração antes de um incidente.',
    xpReward: 800,
    steps: [
      {
        id: 'm8-backup-run',
        command: 'backup run',
        label: 'Gerar backup isolado (backup run)',
      },
      {
        id: 'm8-backup-verify',
        command: 'backup verify',
        label: 'Validar integridade do backup (backup verify)',
      },
      {
        id: 'm8-logs',
        command: 'logs show',
        label: 'Revisar eventos suspeitos (logs show)',
      },
      {
        id: 'm8-fw-status',
        command: 'firewall status',
        label: 'Conferir isolamento no firewall (firewall status)',
      },
    ],
  },
  {
    id: 'mission-9',
    number: 9,
    title: 'Wi-Fi e Rede Sem Fio',
    theme: 'Wireless · Proteção',
    description:
      'Inspecione as redes sem fio fictícias ao redor do laboratório, identifique pontos fracos (WEP/rede aberta) e endureça a configuração do AP.',
    objective: 'Trocar criptografia fraca por WPA3/WPA2 e isolar rede de visitantes.',
    xpReward: 900,
    steps: [
      {
        id: 'm9-wifi-scan',
        command: 'wifi scan',
        label: 'Listar redes Wi-Fi simuladas (wifi scan)',
      },
      {
        id: 'm9-wifi-secure',
        command: 'wifi secure',
        label: 'Aplicar WPA3 e isolamento (wifi secure)',
      },
      {
        id: 'm9-net-status',
        command: 'network status',
        label: 'Validar interfaces ativas (network status)',
      },
    ],
  },
  {
    id: 'mission-10',
    number: 10,
    title: 'DNS e Domínios',
    theme: 'DNS · Integridade',
    description:
      'Suspeita de redirecionamento para um domínio falso parecido com o oficial. Consulte os registros DNS fictícios, verifique spoofing e revise a topologia.',
    objective: 'Reconhecer typosquatting e validar resolução segura de nomes (DNSSEC).',
    xpReward: 1000,
    steps: [
      {
        id: 'm10-dns-lookup',
        command: 'dns lookup',
        label: 'Consultar registros do domínio (dns lookup)',
      },
      {
        id: 'm10-dns-check',
        command: 'dns check',
        label: 'Verificar spoof e DNSSEC (dns check)',
      },
      {
        id: 'm10-net-map',
        command: 'network map',
        label: 'Revisar caminhos na rede (network map)',
      },
    ],
  },
  {
    id: 'mission-11',
    number: 11,
    title: 'Criptografia e Hash',
    theme: 'Cripto · Integridade',
    description:
      'Verifique a assinatura SHA-256 de um arquivo fictício para garantir que não foi alterado e proteja dados sensíveis com criptografia simulada.',
    objective: 'Diferenciar hash (integridade) de criptografia (confidencialidade).',
    xpReward: 1100,
    steps: [
      {
        id: 'm11-hash-verify',
        command: 'hash verify',
        label: 'Validar hash SHA-256 do pacote (hash verify)',
      },
      {
        id: 'm11-crypto-encrypt',
        command: 'crypto encrypt',
        label: 'Criptografar segredo de teste (crypto encrypt)',
      },
      {
        id: 'm11-audit',
        command: 'security audit',
        label: 'Conferir postura geral (security audit)',
      },
    ],
  },
  {
    id: 'mission-12',
    number: 12,
    title: 'Atualizações e Patch',
    theme: 'Hardening · Patches',
    description:
      'Serviços desatualizados abrem brechas conhecidas. Faça varredura de patches pendentes, aplique as correções simuladas e confirme o sistema.',
    objective: 'Priorizar correções críticas para reduzir superfície de ataque.',
    xpReward: 1200,
    steps: [
      {
        id: 'm12-patch-scan',
        command: 'patch scan',
        label: 'Detectar pacotes desatualizados (patch scan)',
      },
      {
        id: 'm12-patch-apply',
        command: 'patch apply',
        label: 'Aplicar atualizações críticas (patch apply)',
      },
      {
        id: 'm12-sysinfo',
        command: 'sysinfo',
        label: 'Conferir status após patch (sysinfo)',
      },
    ],
  },
  {
    id: 'mission-13',
    number: 13,
    title: 'Monitoramento e Logs',
    theme: 'SOC · Telemetria',
    description:
      'Ative o monitoramento contínuo simulado do laboratório, investigue alertas correlacionados e cruze informações com logs e rede.',
    objective: 'Detectar anomalias cedo combinando monitoramento em tempo real e logs.',
    xpReward: 1350,
    steps: [
      {
        id: 'm13-mon-start',
        command: 'monitor start',
        label: 'Iniciar monitoramento contínuo (monitor start)',
      },
      {
        id: 'm13-mon-alerts',
        command: 'monitor alerts',
        label: 'Listar alertas ativos do SOC (monitor alerts)',
      },
      {
        id: 'm13-logs',
        command: 'logs show',
        label: 'Cruzar eventos nos logs (logs show)',
      },
      {
        id: 'm13-net-status',
        command: 'network status',
        label: 'Conferir estado das interfaces (network status)',
      },
    ],
  },
  {
    id: 'mission-14',
    number: 14,
    title: 'Resposta a Incidente',
    theme: 'IR · Contenção Completa',
    description:
      'Conduza o ciclo completo de resposta a incidentes simulado: triagem, contenção da origem 192.168.1.77, erradicação e relatório final.',
    objective: 'Executar triagem, bloqueio, resposta e documentação de incidente.',
    xpReward: 1500,
    steps: [
      {
        id: 'm14-triage',
        command: 'incident triage',
        label: 'Classificar gravidade e escopo (incident triage)',
      },
      {
        id: 'm14-fw-block',
        command: 'firewall block 192.168.1.77',
        label: 'Conter origem suspeita (firewall block 192.168.1.77)',
      },
      {
        id: 'm14-respond',
        command: 'incident respond',
        label: 'Executar playbook de contenção (incident respond)',
      },
      {
        id: 'm14-report',
        command: 'incident report',
        label: 'Gerar relatório pós-incidente (incident report)',
      },
    ],
  },
  {
    id: 'mission-15',
    number: 15,
    title: 'Operação Final (Chefão)',
    theme: 'Chefão · Combina Tudo',
    description:
      'Ofensiva coordenada simulada combinando phishing, falhas sem patch e intrusão de 10.0.0.99. Identifique alertas, neutralize todas as frentes e feche o relatório.',
    objective: 'Dominar todo o arsenal defensivo aprendido nas 14 missões anteriores.',
    xpReward: 2000,
    isFinalWar: true,
    steps: [
      {
        id: 'm15-mon-alerts',
        command: 'monitor alerts',
        label: 'Avaliar alertas críticos do chefão (monitor alerts)',
      },
      {
        id: 'm15-mail-analyze',
        command: 'mail analyze',
        label: 'Rastrear vetor inicial de phishing (mail analyze)',
      },
      {
        id: 'm15-patch-apply',
        command: 'patch apply',
        label: 'Fechar brecha crítica com patch (patch apply)',
      },
      {
        id: 'm15-fw-block',
        command: 'firewall block 10.0.0.99',
        label: 'Neutralizar comando hostil (firewall block 10.0.0.99)',
      },
      {
        id: 'm15-incident-report',
        command: 'incident report',
        label: 'Emitir relatório final da operação (incident report)',
      },
    ],
  },
];

export const ACHIEVEMENTS: AchievementDef[] = [
  {
    id: 'primeiro-comando',
    title: 'Primeiro Comando',
    description: 'Você deu o primeiro passo operando o terminal do laboratório.',
    criteria: 'Execute 1 comando no Terminal',
  },
  {
    id: 'primeira-missao',
    title: 'Primeira Missão',
    description: 'Concluiu seu primeiro objetivo operacional com sucesso.',
    criteria: 'Conclua a Missão 1',
  },
  {
    id: 'olho-de-aguia',
    title: 'Olho de Águia',
    description: 'Identificou falhas críticas durante o reconhecimento ofensivo.',
    criteria: 'Registre 3 vulnerabilidades no Red Team',
  },
  {
    id: 'muralha-ativa',
    title: 'Muralha Ativa',
    description: 'Isolou rapidamente o acesso anômalo de 192.168.1.66 no firewall.',
    criteria: 'Bloqueie 192.168.1.66 no Blue Team ou Terminal',
  },
  {
    id: 'veterano',
    title: 'Veterano',
    description: 'Consistência e domínio comprovados em múltiplas operações.',
    criteria: 'Conclua 3 missões',
  },
  {
    id: 'cyber-commander',
    title: 'Cyber Commander',
    description: 'Completou o primeiro ciclo e venceu a Guerra Cibernética.',
    criteria: 'Conclua 5 missões',
  },
  {
    id: 'operador-dez',
    title: 'Operador Dez',
    description: 'Dominou phishing, MFA, backup, Wi-Fi e DNS no laboratório.',
    criteria: 'Conclua 10 missões',
  },
  {
    id: 'lenda-15',
    title: 'Mestre do Laboratório',
    description: 'Zerou todas as 15 missões e venceu a Operação Final!',
    criteria: 'Conclua todas as 15 missões',
  },
  {
    id: 'primeira-batalha',
    title: 'Estreia na Arena',
    description: 'Mostrou reflexos e precisão vencendo sua primeira batalha.',
    criteria: 'Vença 1 batalha contra IA',
  },
  {
    id: 'gladiador-digital',
    title: 'Gladiador Digital',
    description: 'Três vitórias conquistadas digitando comandos sob pressão.',
    criteria: 'Vença 3 batalhas',
  },
];

export const RED_TEAM_VULNERABILITIES: VulnerabilityDef[] = [
  {
    id: 'vuln-weak-password',
    title: 'Senha fraca "admin123" em conta de teste',
    target: 'lab-web-01 / painel administrativo',
    severity: 'Crítica',
    description:
      'Uma conta de teste administrativa aceita a senha previsível "admin123" sem política de complexidade ou limite de tentativas.',
    impact: 'Acesso não autorizado simulado ao painel de controle do laboratório.',
    xpReward: 50,
  },
  {
    id: 'vuln-form-validation',
    title: 'Formulário sem validação',
    target: 'lab-web-01 / rota /contato',
    severity: 'Alta',
    description:
      'O formulário de entrada fictício aceita caracteres especiais e cargas longas sem sanitização nem validação no lado do servidor.',
    impact: 'Risco educacional de injeção de entrada e comportamento inesperado.',
    xpReward: 40,
  },
  {
    id: 'vuln-ftp-open',
    title: 'Porta FTP 21 aberta',
    target: 'lab-web-01 / TCP 21',
    severity: 'Média',
    description:
      'Um serviço legado de transferência de arquivos escuta em texto claro na porta 21 sem necessidade operacional.',
    impact: 'Exposição desnecessária de superfície de rede e credenciais em trânsito.',
    xpReward: 35,
  },
  {
    id: 'vuln-missing-header',
    title: 'Header de segurança ausente',
    target: 'lab-web-01 / respostas HTTP',
    severity: 'Baixa',
    description:
      'A resposta HTTP simulada não inclui cabeçalhos de proteção como Content-Security-Policy e X-Frame-Options.',
    impact: 'Redução de defesa em profundidade contra manipulação no navegador.',
    xpReward: 25,
  },
];

export const BLUE_TEAM_FIXES: BlueTeamFixDef[] = [
  {
    id: 'fix-weak-password',
    title: 'Trocar senha fraca',
    description: 'Substituir "admin123" por senha forte e ativar bloqueio após falhas consecutivas.',
    relatedVulnId: 'vuln-weak-password',
    xpReward: 50,
  },
  {
    id: 'fix-form-validation',
    title: 'Ativar validação do formulário',
    description: 'Aplicar regras de validação e sanitização em todos os campos de entrada.',
    relatedVulnId: 'vuln-form-validation',
    xpReward: 50,
  },
  {
    id: 'fix-close-ftp',
    title: 'Fechar porta 21',
    description: 'Desativar o serviço FTP legado e manter apenas transferência segura quando necessário.',
    relatedVulnId: 'vuln-ftp-open',
    xpReward: 50,
  },
];

export const BLUE_TEAM_BLOCK_XP = 100;
export const BLUE_TEAM_CHECKLIST_BONUS_XP = 50;

export const INITIAL_RANKING: RankingEntry[] = [
  {id: 'op-1', name: 'k0bra_br', xp: 13850},
  {id: 'op-2', name: 'valkyria.sec', xp: 10920},
  {id: 'op-3', name: 'n0x_guardian', xp: 7850},
  {id: 'op-4', name: 'rafael.blue', xp: 5240},
  {id: 'op-5', name: 'sombra_red', xp: 3480},
  {id: 'op-6', name: 'clara.packet', xp: 2140},
  {id: 'op-7', name: 'm4teus_lab', xp: 1280},
  {id: 'op-8', name: 'breno.shell', xp: 640},
  {id: 'op-9', name: 'ana.cipher', xp: 310},
  {id: 'op-10', name: 'zero_day_jr', xp: 95},
];

export const COMMAND_SUGGESTIONS: string[] = [
  'help',
  'whoami',
  'sysinfo',
  'network status',
  'network map',
  'scan lab',
  'logs show',
  'firewall status',
  'firewall block 192.168.1.66',
  'firewall block 192.168.1.77',
  'firewall block 10.0.0.99',
  'security audit',
  'mission status',
  'mail analyze',
  'mail report',
  'password check',
  'mfa enable',
  'backup run',
  'backup verify',
  'wifi scan',
  'wifi secure',
  'dns lookup',
  'dns check',
  'hash verify',
  'crypto encrypt',
  'patch scan',
  'patch apply',
  'monitor start',
  'monitor alerts',
  'incident triage',
  'incident respond',
  'incident report',
  'clear',
];

export const COMMAND_DOCS: Array<{cmd: string; desc: string}> = [
  {cmd: 'help', desc: 'Lista todos os comandos simulados autorizados'},
  {cmd: 'clear', desc: 'Limpa o histórico visual da tela do terminal'},
  {cmd: 'whoami', desc: 'Exibe operador atual, patente e XP acumulado'},
  {cmd: 'sysinfo', desc: 'Mostra informações do sistema fictício CYBERWAR OS'},
  {cmd: 'network status', desc: 'Lista interfaces de rede e IPs do laboratório'},
  {cmd: 'network map', desc: 'Desenha o mapa textual da topologia interna'},
  {cmd: 'scan lab', desc: 'Executa varredura simulada de portas e serviços'},
  {cmd: 'logs show', desc: 'Exibe eventos recentes e alertas anômalos'},
  {cmd: 'firewall status', desc: 'Mostra regras ativas e origens bloqueadas'},
  {cmd: 'firewall block <ip>', desc: 'Bloqueia um endereço IP fictício no firewall'},
  {cmd: 'security audit', desc: 'Executa auditoria simulada de postura defensiva'},
  {cmd: 'mission status', desc: 'Mostra a missão ativa e os passos restantes'},
  {cmd: 'mail analyze', desc: 'Inspeciona cabeçalhos e links de e-mail suspeito'},
  {cmd: 'mail report', desc: 'Reporta phishing simulado e isola mensagem'},
  {cmd: 'password check', desc: 'Avalia força e risco de credenciais de teste'},
  {cmd: 'mfa enable', desc: 'Ativa segundo fator de autenticação (MFA)'},
  {cmd: 'backup run', desc: 'Executa backup isolado contra ransomware'},
  {cmd: 'backup verify', desc: 'Valida integridade do backup criado'},
  {cmd: 'wifi scan', desc: 'Escaneia redes sem fio fictícias e segurança'},
  {cmd: 'wifi secure', desc: 'Aplica WPA3 e isola rede de visitantes'},
  {cmd: 'dns lookup', desc: 'Consulta registros DNS de domínio fictício'},
  {cmd: 'dns check', desc: 'Detecta typosquatting e valida DNSSEC'},
  {cmd: 'hash verify', desc: 'Confere assinatura SHA-256 de arquivo de teste'},
  {cmd: 'crypto encrypt', desc: 'Criptografa segredo simulado com AES-256'},
  {cmd: 'patch scan', desc: 'Lista pacotes desatualizados e CVEs fictícias'},
  {cmd: 'patch apply', desc: 'Aplica patches críticos no laboratório'},
  {cmd: 'monitor start', desc: 'Ativa monitoramento contínuo simulado (SOC)'},
  {cmd: 'monitor alerts', desc: 'Exibe alertas correlacionados em aberto'},
  {cmd: 'incident triage', desc: 'Classifica severidade e escopo do incidente'},
  {cmd: 'incident respond', desc: 'Executa contenção e erradicação simulada'},
  {cmd: 'incident report', desc: 'Gera relatório pós-incidente documentado'},
];
