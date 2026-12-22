import type {
  AchievementDef,
  BlueTeamFixDef,
  MissionDef,
  RankInfo,
  RankingEntry,
  VulnerabilityDef,
} from '../types/game';

export const STORAGE_KEY = 'cyber-war-progress-v1';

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
];

export const MISSIONS: MissionDef[] = [
  {
    id: 'mission-1',
    number: 1,
    title: 'Primeiro Acesso',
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
    description:
      'Operação final contra uma IA adversária simulada. Monitore os ataques narrados no terminal, neutralize a origem 10.0.0.99 e conclua a auditoria.',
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
    description: 'Completou todo o ciclo de treinamento e venceu a Guerra Cibernética.',
    criteria: 'Conclua as 5 missões',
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
  {id: 'op-1', name: 'k0bra_br', xp: 7850},
  {id: 'op-2', name: 'valkyria.sec', xp: 5920},
  {id: 'op-3', name: 'n0x_guardian', xp: 4380},
  {id: 'op-4', name: 'rafael.blue', xp: 3240},
  {id: 'op-5', name: 'sombra_red', xp: 2480},
  {id: 'op-6', name: 'clara.packet', xp: 1640},
  {id: 'op-7', name: 'm4teus_lab', xp: 980},
  {id: 'op-8', name: 'breno.shell', xp: 540},
  {id: 'op-9', name: 'ana.cipher', xp: 260},
  {id: 'op-10', name: 'zero_day_jr', xp: 75},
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
  'security audit',
  'mission status',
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
];
