import type {ViewId} from '../types/game';

export interface TutorialModuleDef {
  id: string;
  order: number;
  title: string;
  category: string;
  accent: 'green' | 'red' | 'blue' | 'amber';
  summary: string;
  explanation: string[];
  exampleCommand?: string;
  exampleText: string;
  tip: string;
  practiceLabel: string;
  practiceAction: {
    view: ViewId;
    missionId?: string;
  };
  spanClass: string;
}

export interface GlossaryItem {
  term: string;
  definition: string;
}

export interface MissionGuideDef {
  missionId: string;
  number: number;
  title: string;
  objective: string;
  principle: string;
  hint: string;
}

export const TUTORIAL_MODULES: TutorialModuleDef[] = [
  {
    id: 'mod-boas-vindas',
    order: 1,
    title: 'Boas-vindas e como jogar',
    category: 'Comece aqui',
    accent: 'green',
    summary:
      'Entenda como funciona o ciclo de treinamento, XP, patentes, missões e os laboratórios Red e Blue.',
    explanation: [
      'O CYBER WAR é uma simulação 100% fictícia e isolada no navegador. Nenhum comando afeta seu computador ou a internet real.',
      'Você começa com 0 XP na patente Rookie. Cada missão concluída no Terminal, descoberta no Red Team e correção no Blue Team rende XP uma única vez.',
      'As 5 missões liberam em ordem: ao concluir a Missão 1, você desbloqueia a Missão 2 e assim por diante. O ranking compara seu XP com operadores fictícios locais.',
    ],
    exampleText:
      'Fluxo ideal: escolha uma missão → execute os comandos no Terminal → ganhe XP → suba de patente → pratique Red e Blue Team.',
    tip: 'Comece pela Missão 1 para entender os comandos básicos sem pressa. Todo o progresso fica salvo no seu navegador.',
    practiceLabel: 'Ir para Missão 1',
    practiceAction: {view: 'terminal', missionId: 'mission-1'},
    spanClass: 'sm:col-span-2 lg:col-span-7',
  },
  {
    id: 'mod-terminal',
    order: 2,
    title: 'Terminal e comandos autorizados',
    category: 'Fundamento',
    accent: 'green',
    summary:
      'Aprenda a consultar ajuda, sua identidade, dados do sistema e navegar rápido com atalhos.',
    explanation: [
      'Na cibersegurança, o terminal permite inspecionar sistemas com rapidez e precisão. Aqui, você só usa comandos simulados e seguros.',
      'Sempre que estiver em dúvida, execute help para ver a lista completa. Use whoami para confirmar seu perfil e patente, e sysinfo para ver o sistema fictício.',
      'Atalhos úteis: setas ↑ e ↓ navegam pelo histórico de comandos que você já digitou e Tab ajuda a autocompletar enquanto você digita.',
    ],
    exampleCommand: 'help',
    exampleText: 'No Terminal, digite help, depois whoami e sysinfo para treinar.',
    tip: 'Leia os objetivos no checklist acima do terminal e digite cada comando manualmente. Se travar, consulte o comando help ou o guia por missão aqui no Tutorial.',
    practiceLabel: 'Praticar no Terminal',
    practiceAction: {view: 'terminal', missionId: 'mission-1'},
    spanClass: 'lg:col-span-5',
  },
  {
    id: 'mod-rede',
    order: 3,
    title: 'Rede: IP, portas, serviços e mapeamento',
    category: 'Reconhecimento',
    accent: 'green',
    summary:
      'Descubra o que são endereços IP, portas e como mapear uma rede fictícia antes de proteger ou testar.',
    explanation: [
      'Um IP funciona como o endereço de um dispositivo na rede (ex.: 10.0.0.15). Uma porta identifica qual serviço atende naquele endereço (ex.: porta 80 para HTTP, porta 21 para FTP).',
      'Antes de defender ou avaliar um ambiente, você precisa saber o que existe nele: gateway, servidores, estações e serviços ativos.',
      'Quanto menos portas desnecessárias abertas, menor a superfície exposta a problemas.',
    ],
    exampleCommand: 'network map',
    exampleText:
      'Teste network status (interfaces), network map (desenho da rede) e scan lab (portas abertas no laboratório).',
    tip: 'Compare a saída de scan lab antes e depois de fechar a porta 21 no Blue Team para ver o efeito real na simulação.',
    practiceLabel: 'Praticar na Missão 2',
    practiceAction: {view: 'terminal', missionId: 'mission-2'},
    spanClass: 'lg:col-span-6',
  },
  {
    id: 'mod-web',
    order: 4,
    title: 'Segurança web',
    category: 'Auditoria',
    accent: 'amber',
    summary:
      'Identifique riscos clássicos de aplicações web: senhas fracas, validação ausente, headers e FTP exposto.',
    explanation: [
      'Senhas previsíveis como "admin123" facilitam acessos indevidos. Validação de formulários evita que entradas malformadas ou inesperadas quebrem a aplicação.',
      'Headers HTTP de segurança ajudam o navegador a proteger quem usa o site, enquanto serviços antigos como FTP (porta 21) transmitem dados sem criptografia.',
      'Auditar significa checar sistematicamente cada controle e classificar o que está aprovado ou reprovado.',
    ],
    exampleCommand: 'security audit',
    exampleText:
      'Execute security audit no Terminal para ver quais itens do laboratório fictício estão aprovados ou reprovados.',
    tip: 'Não basta achar uma falha: priorize corrigir primeiro as de severidade Crítica e Alta.',
    practiceLabel: 'Praticar auditoria',
    practiceAction: {view: 'terminal', missionId: 'mission-3'},
    spanClass: 'lg:col-span-6',
  },
  {
    id: 'mod-logs',
    order: 5,
    title: 'Logs e detecção',
    category: 'Investigação',
    accent: 'blue',
    summary:
      'Aprenda a ler registros de eventos para separar atividade normal de um acesso anômalo.',
    explanation: [
      'Logs são o diário de bordo de um sistema: registram horário, origem, nível (INFO, WARN, ALERT) e o que aconteceu.',
      'Várias falhas seguidas de login vindas do mesmo IP desconhecido (ex.: 192.168.1.66) são um sinal clássico de comportamento suspeito.',
      'Ler logs antes de agir evita bloquear usuários legítimos e ajuda a entender a origem do incidente.',
    ],
    exampleCommand: 'logs show',
    exampleText:
      'Rode logs show no Terminal ou abra o feed de logs no painel Blue Team e localize as linhas de nível ALERT.',
    tip: 'Observe sempre três coisas em um log: horário, IP de origem e repetição do evento.',
    practiceLabel: 'Ver logs no Blue Team',
    practiceAction: {view: 'blueteam'},
    spanClass: 'lg:col-span-4',
  },
  {
    id: 'mod-firewall',
    order: 6,
    title: 'Firewall e defesa',
    category: 'Contenção',
    accent: 'blue',
    summary:
      'Entenda como regras ALLOW e DENY bloqueiam origens suspeitas sem derrubar serviços legítimos.',
    explanation: [
      'O firewall filtra o tráfego da rede com base em regras. O objetivo é bloquear apenas o que é suspeito, mantendo acessos legítimos funcionando normalmente.',
      'Uma regra DENY aplicada a um IP específico (como 192.168.1.66) impede novas conexões dessa origem fictícia.',
      'Sempre confira as regras antes e depois da mudança para validar que o serviço web continua acessível.',
    ],
    exampleCommand: 'firewall status',
    exampleText:
      'Use firewall status para listar as regras e firewall block 192.168.1.66 para conter o acesso anômalo.',
    tip: 'Se você bloquear 192.168.1.66 no Blue Team, a regra também aparece automaticamente no Terminal.',
    practiceLabel: 'Praticar na Missão 4',
    practiceAction: {view: 'terminal', missionId: 'mission-4'},
    spanClass: 'lg:col-span-4',
  },
  {
    id: 'mod-red-team',
    order: 7,
    title: 'Red Team ético simulado',
    category: 'Ofensivo',
    accent: 'red',
    summary:
      'Pense como quem testa a própria segurança para encontrar e documentar falhas com precisão.',
    explanation: [
      'No contexto educacional e autorizado, o Red Team avalia um sistema para descobrir fraquezas antes que possam ser exploradas.',
      'Mais importante do que achar um problema é documentar onde ele está, qual a severidade (Crítica, Alta, Média ou Baixa) e qual o impacto.',
      'Aqui no app, cada vulnerabilidade fictícia registrada no Red Team soma XP uma única vez e aproxima você da conquista Olho de Águia.',
    ],
    exampleText:
      'No Red Team, clique em Executar varredura do laboratório e depois em Registrar descoberta nos 4 cards revelados.',
    tip: 'Leia a descrição e o impacto de cada achado antes de registrar: isso ajuda a lembrar como corrigir depois.',
    practiceLabel: 'Abrir Red Team',
    practiceAction: {view: 'redteam'},
    spanClass: 'lg:col-span-4',
  },
  {
    id: 'mod-blue-team',
    order: 8,
    title: 'Blue Team: monitorar, conter e corrigir',
    category: 'Defensivo',
    accent: 'blue',
    summary:
      'Acompanhe o ciclo completo de defesa: detectar o alerta, conter no firewall e aplicar correções duradouras.',
    explanation: [
      'O Blue Team protege o ambiente no dia a dia: monitora logs, responde a alertas e fecha vulnerabilidades conhecidas.',
      'Bloquear um IP resolve o risco imediato, mas não corrige a causa raiz — por isso existe o checklist de correções (senha forte, validação e fechamento de porta).',
      'Ao concluir os 3 itens do checklist no Blue Team, você recebe XP bônus e vê a auditoria do Terminal melhorar.',
    ],
    exampleText:
      'No Blue Team: 1) bloqueie 192.168.1.66 no firewall; 2) marque os 3 itens de correção; 3) rode security audit no Terminal.',
    tip: 'Combine Red Team e Blue Team: encontre a falha no lado vermelho e valide a correção no lado azul.',
    practiceLabel: 'Abrir Blue Team',
    practiceAction: {view: 'blueteam'},
    spanClass: 'sm:col-span-2 lg:col-span-12',
  },
];

export const IMPROVEMENT_TIPS: Array<{title: string; body: string}> = [
  {
    title: 'Ordem sugerida de estudo',
    body: 'Leia os módulos 1 e 2, faça a Missão 1 e 2. Depois estude Rede/Web/Logs, avance para as Missões 3 e 4, explore Red e Blue Team e encare a Missão 5.',
  },
  {
    title: 'Ganhar XP sem repetir comando à toa',
    body: 'Repetir comandos já concluídos não soma XP extra. Foque nos passos pendentes do checklist, registre as 4 descobertas do Red Team e conclua o bloqueio e o checklist do Blue Team.',
  },
  {
    title: 'Erros comuns de iniciante',
    body: 'Digitar comandos de uma missão sem clicar em Iniciar missão, ignorar a mensagem de erro do Terminal ou pular a leitura dos logs antes de bloquear um IP.',
  },
  {
    title: 'Como subir de patente',
    body: 'O XP é acumulado e nunca diminui (a menos que você reinicie o progresso). Missões avançadas, especialmente a Guerra Cibernética (1000 XP), aceleram muito a subida de patente.',
  },
  {
    title: 'Depois das 5 missões',
    body: 'Revise se todas as 4 vulnerabilidades do Red Team e todas as 3 correções do Blue Team estão concluídas, busque as 6 conquistas no Perfil e acompanhe sua posição no Ranking local.',
  },
];

export const GLOSSARY_ITEMS: GlossaryItem[] = [
  {
    term: 'XP',
    definition:
      'Pontos de experiência ganhos ao concluir missões, registrar vulnerabilidades e aplicar correções simuladas.',
  },
  {
    term: 'Patente',
    definition:
      'Nível exibido no seu perfil conforme o XP acumulado, indo de Rookie (0 XP) até Cyber Commander (7500 XP).',
  },
  {
    term: 'Firewall',
    definition:
      'Mecanismo que filtra conexões de rede com regras de permissão (ALLOW) e bloqueio (DENY).',
  },
  {
    term: 'Log',
    definition:
      'Registro cronológico de eventos e alertas do sistema usado para investigar comportamentos anômalos.',
  },
  {
    term: 'Porta',
    definition:
      'Número lógico que identifica um serviço específico em um endereço IP (ex.: 21 FTP, 80 HTTP, 443 HTTPS).',
  },
  {
    term: 'Vulnerabilidade',
    definition:
      'Fraqueza em configuração, senha ou código que pode gerar risco se não for corrigida.',
  },
  {
    term: 'Severidade',
    definition:
      'Classificação da urgência de uma falha (Crítica, Alta, Média ou Baixa) para ajudar a priorizar correções.',
  },
  {
    term: 'Red Team / Blue Team',
    definition:
      'Red Team simula a busca ética por falhas; Blue Team monitora, bloqueia ameaças e aplica correções defensivas.',
  },
];

export const MISSION_GUIDES: MissionGuideDef[] = [
  {
    missionId: 'mission-1',
    number: 1,
    title: 'Primeiro Acesso',
    objective: 'Conhecer o ambiente, sua patente e o sistema simulado antes de qualquer ação.',
    principle: 'Reconhecimento básico e leitura de contexto no Terminal.',
    hint: 'Consulte primeiro a lista de comandos disponíveis, depois verifique sua identidade de operador e por fim inspecione os dados do sistema fictício.',
  },
  {
    missionId: 'mission-2',
    number: 2,
    title: 'Mapeamento de Rede',
    objective: 'Entender quais interfaces, máquinas e portas existem no laboratório.',
    principle: 'Inventário de rede e identificação de serviços expostos.',
    hint: 'Comece checando o estado das interfaces, visualize a topologia interna e encerre analisando as portas abertas do laboratório.',
  },
  {
    missionId: 'mission-3',
    number: 3,
    title: 'Segurança Web',
    objective: 'Relacionar serviços expostos, controles de segurança e eventos suspeitos.',
    principle: 'Auditoria técnica cruzada com análise de logs.',
    hint: 'Varra os serviços, execute a auditoria para encontrar itens reprovados e termine conferindo se já existe algum alerta nos logs.',
  },
  {
    missionId: 'mission-4',
    number: 4,
    title: 'Proteger o Servidor',
    objective: 'Confirmar um login anômalo e conter apenas a origem suspeita.',
    principle: 'Resposta a incidentes: evidência → verificação → contenção.',
    hint: 'Abra os logs para identificar o IP anômalo (192.168.1.66), cheque as regras atuais do firewall e então aplique o bloqueio nesse endereço.',
  },
  {
    missionId: 'mission-5',
    number: 5,
    title: 'Guerra Cibernética',
    objective: 'Responder a uma ofensiva simulada de múltiplas etapas contra o laboratório.',
    principle: 'Ciclo completo de defesa sob pressão: observar, avaliar, bloquear e validar.',
    hint: 'Leia com atenção cada aviso da IA simulada no Terminal: investigue logs, reavalie serviços, confira o firewall, bloqueie o IP ofensivo (10.0.0.99) e valide com auditoria.',
  },
];
