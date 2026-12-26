import type {BattleChallenge} from './types';

/**
 * Challenge bank described in natural language (training mode enforced:
 * no prompt gives away the exact command string verbatim).
 */
export const BATTLE_CHALLENGES: BattleChallenge[] = [
  {
    id: 'ch-whoami',
    category: 'Recon',
    prompt: 'Mostre sua identidade de operador, patente atual e XP acumulado.',
    expectedCommand: 'whoami',
  },
  {
    id: 'ch-sysinfo',
    category: 'Recon',
    prompt: 'Inspecione as informações gerais da estação CYBERWAR OS.',
    expectedCommand: 'sysinfo',
  },
  {
    id: 'ch-net-status',
    category: 'Rede',
    prompt: 'Verifique todas as interfaces de rede ativas e seus endereços IP.',
    expectedCommand: 'network status',
  },
  {
    id: 'ch-net-map',
    category: 'Rede',
    prompt: 'Exiba o mapa visual da topologia interna do laboratório.',
    expectedCommand: 'network map',
  },
  {
    id: 'ch-scan-lab',
    category: 'Recon',
    prompt: 'Faça uma varredura de portas e serviços expostos no servidor web do lab.',
    expectedCommand: 'scan lab',
  },
  {
    id: 'ch-logs',
    category: 'SOC',
    prompt: 'Consulte os registros recentes de eventos em busca de atividades anômalas.',
    expectedCommand: 'logs show',
  },
  {
    id: 'ch-fw-status',
    category: 'Defesa',
    prompt: 'Verifique as regras ativas e os endereços atualmente bloqueados no firewall.',
    expectedCommand: 'firewall status',
  },
  {
    id: 'ch-fw-66',
    category: 'Defesa',
    prompt: 'Bloqueie no firewall a origem suspeita responsável pelas falhas de login (192.168.1.66).',
    expectedCommand: 'firewall block 192.168.1.66',
  },
  {
    id: 'ch-fw-99',
    category: 'Defesa',
    prompt: 'Bloqueie no firewall a origem da ofensiva simulada da IA (10.0.0.99).',
    expectedCommand: 'firewall block 10.0.0.99',
  },
  {
    id: 'ch-audit',
    category: 'Defesa',
    prompt: 'Execute a auditoria geral de controles de segurança do laboratório.',
    expectedCommand: 'security audit',
  },
  {
    id: 'ch-mail-analyze',
    category: 'E-mail',
    prompt: 'Inspecione cabeçalhos, SPF e link de um e-mail suspeito recebido.',
    expectedCommand: 'mail analyze',
  },
  {
    id: 'ch-mail-report',
    category: 'E-mail',
    prompt: 'Denuncie o e-mail de phishing e mova a mensagem para quarentena.',
    expectedCommand: 'mail report',
  },
  {
    id: 'ch-pwd-check',
    category: 'Acesso',
    prompt: 'Avalie a força e o risco estimado das senhas de teste.',
    expectedCommand: 'password check',
  },
  {
    id: 'ch-mfa-enable',
    category: 'Acesso',
    prompt: 'Ative o segundo fator de autenticação na conta do operador.',
    expectedCommand: 'mfa enable',
  },
  {
    id: 'ch-backup-run',
    category: 'Recuperação',
    prompt: 'Crie uma cópia de segurança isolada contra ransomware.',
    expectedCommand: 'backup run',
  },
  {
    id: 'ch-backup-verify',
    category: 'Recuperação',
    prompt: 'Teste a integridade e restauração do backup recém-gerado.',
    expectedCommand: 'backup verify',
  },
  {
    id: 'ch-wifi-scan',
    category: 'Rede',
    prompt: 'Liste as redes sem fio próximas para identificar configurações fracas.',
    expectedCommand: 'wifi scan',
  },
  {
    id: 'ch-wifi-secure',
    category: 'Rede',
    prompt: 'Aplique WPA3 e isole a rede de visitantes no roteador do laboratório.',
    expectedCommand: 'wifi secure',
  },
  {
    id: 'ch-dns-lookup',
    category: 'Rede',
    prompt: 'Consulte os registros DNS do domínio oficial e procure clones suspeitos.',
    expectedCommand: 'dns lookup',
  },
  {
    id: 'ch-dns-check',
    category: 'Rede',
    prompt: 'Valide DNSSEC e verifique tentativas de spoofing ou typosquatting.',
    expectedCommand: 'dns check',
  },
  {
    id: 'ch-hash-verify',
    category: 'Cripto',
    prompt: 'Confira a assinatura SHA-256 de um pacote para garantir integridade.',
    expectedCommand: 'hash verify',
  },
  {
    id: 'ch-crypto-encrypt',
    category: 'Cripto',
    prompt: 'Proteja um arquivo secreto de teste aplicando criptografia simulada.',
    expectedCommand: 'crypto encrypt',
  },
  {
    id: 'ch-patch-scan',
    category: 'Hardening',
    prompt: 'Verifique quais componentes do laboratório estão desatualizados.',
    expectedCommand: 'patch scan',
  },
  {
    id: 'ch-patch-apply',
    category: 'Hardening',
    prompt: 'Aplique as atualizações críticas pendentes nos serviços simulados.',
    expectedCommand: 'patch apply',
  },
  {
    id: 'ch-mon-start',
    category: 'SOC',
    prompt: 'Inicie os coletores de monitoramento contínuo do laboratório.',
    expectedCommand: 'monitor start',
  },
  {
    id: 'ch-mon-alerts',
    category: 'SOC',
    prompt: 'Exiba os alertas correlacionados abertos no painel do SOC.',
    expectedCommand: 'monitor alerts',
  },
  {
    id: 'ch-inc-triage',
    category: 'Incidente',
    prompt: 'Classifique severidade, origem e escopo do incidente em andamento.',
    expectedCommand: 'incident triage',
  },
  {
    id: 'ch-inc-respond',
    category: 'Incidente',
    prompt: 'Execute o playbook de contenção e erradicação do incidente.',
    expectedCommand: 'incident respond',
  },
  {
    id: 'ch-inc-report',
    category: 'Incidente',
    prompt: 'Gere o relatório final documentando causa raiz e lições aprendidas.',
    expectedCommand: 'incident report',
  },
];

function createSeededRandom(seed: number): () => number {
  let state = seed >>> 0;
  return () => {
    state = (state * 1664525 + 1013904223) >>> 0;
    return state / 4294967296;
  };
}

/**
 * Deterministic Fisher-Yates draw so Round 2 PvP (PeerJS) can exchange just
 * a numeric seed and guarantee both humans receive the exact same sequence.
 */
export function drawBattleChallenges(
  seed: number,
  count = 8
): BattleChallenge[] {
  const rand = createSeededRandom(seed);
  const pool = [...BATTLE_CHALLENGES];
  for (let i = pool.length - 1; i > 0; i -= 1) {
    const j = Math.floor(rand() * (i + 1));
    [pool[i], pool[j]] = [pool[j], pool[i]];
  }
  return pool.slice(0, Math.min(count, pool.length));
}

export function normalizeBattleCommand(input: string): string {
  return input.trim().replace(/\s+/g, ' ').toLowerCase();
}
