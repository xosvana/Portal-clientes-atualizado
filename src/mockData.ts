import { Client, Task, TeamMember, InternalTask, ChecklistGoal, JornadaStep, UserAccount } from './types';

export const INITIAL_CLIENTS: Client[] = [
  {
    id: 1,
    nome_empresa: 'Ribeirão Shopping Center',
    usuario: 'ribeirao',
    ativo: true,
    etapa_workflow: 'aprovacao_copy',
    plano: 'rocket',
    briefing_tipo: 'redes',
    liberado: true,
    contato: 'marketing@ribeiraoshopping.com.br',
  },
  {
    id: 2,
    nome_empresa: 'TORC Engenharia & Infraestrutura',
    usuario: 'torc',
    ativo: true,
    etapa_workflow: 'desenvolvimento',
    plano: 'thunder',
    briefing_tipo: 'posicionamento',
    liberado: true,
    contato: 'comunicacao@torc.com.br',
  },
  {
    id: 3,
    nome_empresa: 'Dra. Camila Dermatologia Estética',
    usuario: 'dracamila',
    ativo: true,
    etapa_workflow: 'aprovacao_final',
    plano: 'personalizado',
    briefing_tipo: 'redes',
    liberado: true,
    contato: 'contato@dracamila.com.br',
  },
  {
    id: 4,
    nome_empresa: 'Aura Café & Confeitaria Artesanal',
    usuario: 'auracafe',
    ativo: true,
    etapa_workflow: 'planejamento',
    plano: 'start',
    briefing_tipo: 'redes',
    liberado: false, // Em onboarding
    contato: 'oi@auracafe.com',
  },
];

export const INITIAL_TEAM: TeamMember[] = [
  {
    id: 1,
    nome: 'Agência VIC (Admin)',
    usuario: 'admin',
    cargo: 'Head de Operações / Estratégia',
    ativo: true,
    clientes_ids: [1, 2, 3, 4],
  },
  {
    id: 2,
    nome: 'Beatriz Lemos',
    usuario: 'beatriz',
    cargo: 'Copywriter & Redatora',
    ativo: true,
    clientes_ids: [1, 2],
  },
  {
    id: 3,
    nome: 'Lucas Fontes',
    usuario: 'lucas',
    cargo: 'Diretor de Arte & Motion',
    ativo: true,
    clientes_ids: [1, 3],
  },
];

const today = new Date();
const formatDate = (offsetDays: number) => {
  const d = new Date();
  d.setDate(today.getDate() + offsetDays);
  return d.toISOString().split('T')[0];
};

export const INITIAL_TASKS: Task[] = [
  {
    id: 101,
    cliente_id: 1,
    nome: 'Festival Gastronômico de Outono - Carrossel Oficial',
    formato: 'carrossel',
    status: 'aprovacao_copy',
    data: formatDate(1),
    origem: 'admin',
    link_drive: 'https://drive.google.com/drive/folders/vic-ribeirao-fest',
    objetivo: 'Divulgar os pratos especiais e atrair público nos finais de semana de outono.',
    legenda: 'Um sabor que aquece a alma. 🍁✨\n\nNeste outono, o Ribeirão Shopping preparou um roteiro culinário imperdível para você e toda a família. Deslize para o lado e conheça as criações exclusivas dos nossos chefs!\n\n📍 Praça Gourmet - Piso L2\n#FestivalGastronomico #RibeiraoShopping #Gastronomia #Outono2025',
    descricao: 'Carrossel de 5 lâminas com destaques de restaurantes e fotos apetitosas.',
    slides: [
      { id: 's1', ordem: 1, texto: 'Lâmina 1 (Capa): "O sabor do outono chegou ao Ribeirão Shopping."', imagem: 'https://images.unsplash.com/photo-1504674900247-0877df9cc836?w=600&auto=format&fit=crop&q=80', imagem_nome: 'capa-gastronomia.jpg' },
      { id: 's2', ordem: 2, texto: 'Lâmina 2: "Pratos assinados pelos chefs convidados."', imagem: 'https://images.unsplash.com/photo-1555396273-367ea4eb4db5?w=600&auto=format&fit=crop&q=80', imagem_nome: 'chef-prato.jpg' },
      { id: 's3', ordem: 3, texto: 'Lâmina 3: "Sobremesas artesanais que você só encontra aqui."' },
      { id: 's4', ordem: 4, texto: 'Lâmina 4: "Horários & Reservas antecipadas."' },
      { id: 's5', ordem: 5, texto: 'Lâmina 5 (CTA): "Comente seu prato favorito e marque quem vai com você!"' }
    ],
    comentarios: [
      { id: 'c1', autor_tipo: 'admin', autor_nome: 'Agência VIC', texto: 'Copy finalizado com tom caloroso e focado em engajamento.', criado_em: 'Hoje às 10:15', publico: false },
    ],
    criado_em: '2026-09-28',
  },
  {
    id: 102,
    cliente_id: 1,
    nome: 'Promoção Estacionamento Grátis no Almoço',
    formato: 'story',
    status: 'aprovacao_final',
    data: formatDate(3),
    origem: 'admin',
    link_drive: 'https://drive.google.com/drive/folders/vic-ribeirao-estac',
    objetivo: 'Incentivar o fluxo de almoço executivo durante a semana.',
    legenda: 'Seu almoço ficou mais prático! De segunda a sexta, estacione grátis das 12h às 14h com consumo mínimo de R$ 40 nas praças de alimentação.',
    slides: [
      { id: 's1', ordem: 1, texto: 'Story Interativo com enquete e sticker de contagem regressiva.', imagem: 'https://images.unsplash.com/photo-1568605117036-5fe5e7bab0b7?w=600&auto=format&fit=crop&q=80', imagem_nome: 'story-estacionamento.jpg' }
    ],
    comentarios: [
      { id: 'c2', autor_tipo: 'equipe', autor_nome: 'Lucas Fontes', texto: 'Arte adaptada com a fonte oficial do manual 2025.', criado_em: 'Hoje às 09:30', publico: false }
    ],
    criado_em: '2026-09-29',
  },
  {
    id: 103,
    cliente_id: 2,
    nome: 'Case de Sucesso: Rodovia Verde - Sustentabilidade',
    formato: 'post',
    status: 'design',
    data: formatDate(4),
    origem: 'admin',
    link_drive: 'https://drive.google.com/drive/folders/torc-rodovia-verde',
    objetivo: 'Reforçar o posicionamento ESG da TORC com dados reais de redução de emissões.',
    legenda: 'Engenharia que constrói o futuro com respeito à natureza. 🌿 Mais de 80km de pavimentação sustentável entregues com zero resíduos despejados em mananciais.',
    slides: [
      { id: 's1', ordem: 1, texto: 'Foto de alta resolução dos tratores e biólogos no canteiro de obras.', imagem: 'https://images.unsplash.com/photo-1541888946425-d0fbb18626c7?w=600&auto=format&fit=crop&q=80', imagem_nome: 'obra-sustentavel.jpg' }
    ],
    comentarios: [],
    criado_em: '2026-09-27',
  },
  {
    id: 104,
    cliente_id: 3,
    nome: 'Mito ou Verdade: Ácido Hialurônico e Colágeno',
    formato: 'carrossel',
    status: 'aprovacao_final',
    data: formatDate(2),
    origem: 'admin',
    link_drive: 'https://drive.google.com/drive/folders/dracamila-colageno',
    objetivo: 'Educativo e autoridade médica no Instagram.',
    legenda: 'Você realmente sabe o que funciona para prevenir o envelhecimento precoce? Tire suas dúvidas no carrossel de hoje! Comente sua dúvida abaixo. 👇',
    slides: [
      { id: 's1', ordem: 1, texto: 'Capa elegante minimalista com a Dra. Camila.', imagem: 'https://images.unsplash.com/photo-1579684385127-1ef15d508118?w=600&auto=format&fit=crop&q=80', imagem_nome: 'dra-capa.jpg' },
      { id: 's2', ordem: 2, texto: 'Lâmina 2: "Mito 1: Beber colágeno puro vai direto para a pele?"' },
      { id: 's3', ordem: 3, texto: 'Lâmina 3: "A verdade: como bioestimuladores funcionam de verdade."' }
    ],
    comentarios: [],
    criado_em: '2026-09-26',
  },
  {
    id: 105,
    cliente_id: 1,
    nome: 'Campanha Dia das Mães: Lançamento do Sorteio',
    formato: 'campanha',
    status: 'tarefa', // Solicitação pendente de triagem
    data: formatDate(0),
    origem: 'cliente',
    previsao_entrega: formatDate(7),
    objetivo: 'Solicitação enviada pelo cliente: precisamos criar a campanha do sorteio de Dia das Mães (um carro elétrico).',
    descricao: 'O cliente solicitou 1 post no feed, 3 stories e 1 banner para o app do shopping. A mecânica será R$ 500 em compras = 1 cupom.',
    slides: [],
    comentarios: [
      { id: 'c3', autor_tipo: 'cliente', autor_nome: 'Ribeirão Shopping', texto: 'Por favor priorizar essa entrega para alinharmos com a diretoria comercial até sexta.', criado_em: 'Hoje às 08:20', publico: true }
    ],
    criado_em: '2026-10-01',
  },
  {
    id: 106,
    cliente_id: 2,
    nome: 'Vídeo Institucional 30 Anos TORC - Teaser',
    formato: 'video',
    status: 'audiovisual',
    data: formatDate(6),
    origem: 'admin',
    objetivo: 'Celebrar o aniversário da empresa com imagens cinematográficas de obras emblemáticas.',
    legenda: '30 anos erguendo caminhos e conectando o Brasil. Uma prévia do nosso documentário comemorativo.',
    slides: [
      { id: 's1', ordem: 1, texto: 'Corte rápido com drone sobrepondo pontes e rodovias históricas.' }
    ],
    comentarios: [],
    criado_em: '2026-09-25',
  },
  {
    id: 107,
    cliente_id: 1,
    nome: 'Dicas de Moda Outono-Inverno das Lojas Parceiras',
    formato: 'post',
    status: 'programado',
    data: formatDate(-1),
    origem: 'admin',
    objetivo: 'Valorizar os lojistas de vestuário e calçados.',
    legenda: 'As tendências mais elegantes da estação já estão nas vitrines! Qual dessas paletas de cores é mais a sua cara? 🍂👢',
    slides: [
      { id: 's1', ordem: 1, texto: 'Foto editorial moderna.', imagem: 'https://images.unsplash.com/photo-1490481651871-ab68de25d43d?w=600&auto=format&fit=crop&q=80', imagem_nome: 'moda-outono.jpg' }
    ],
    comentarios: [],
    criado_em: '2026-09-20',
  }
];

export const INITIAL_INTERNAL_TASKS: InternalTask[] = [
  {
    id: 1,
    equipe_id: 2, // Beatriz
    cliente_id: 1,
    titulo: 'Revisar tom de voz da campanha de mães do Ribeirão',
    descricao: 'Verificar alinhamento com a nova diretriz de branding humanizado.',
    prazo: formatDate(2),
    status: 'fazendo',
    autor_nome: 'Agência VIC',
    criado_em: '2026-09-30',
  },
  {
    id: 2,
    equipe_id: 3, // Lucas
    cliente_id: 3,
    titulo: 'Montar template com a nova paleta ouro rosé da Dra. Camila',
    descricao: 'Exportar presets do Figma e atualizar biblioteca de artes.',
    prazo: formatDate(3),
    status: 'pendente',
    autor_nome: 'Agência VIC',
    criado_em: '2026-09-30',
  },
  {
    id: 3,
    equipe_id: 2,
    cliente_id: 2,
    titulo: 'Entrevistar engenheiro-chefe para o case Rodovia Verde',
    descricao: 'Pegar 3 citações técnicas sobre o asfalto reciclado.',
    prazo: formatDate(1),
    status: 'concluida',
    autor_nome: 'Agência VIC',
    criado_em: '2026-09-28',
  }
];

export const INITIAL_GOALS: ChecklistGoal[] = [
  {
    id: 1,
    cliente_id: 1,
    texto: 'Fechar calendário de Novembro até o dia 20',
    descricao: 'Incluir datas da Black Friday e Natal antecipado.',
    feito: false,
    autor_nome: 'Agência VIC',
    criado_em: '2026-09-25',
  },
  {
    id: 2,
    cliente_id: 1,
    texto: 'Subir relatório de métricas de Setembro',
    descricao: 'Apresentar dados de alcance e custo por clique das campanhas.',
    feito: true,
    autor_nome: 'Agência VIC',
    criado_em: '2026-09-20',
  },
  {
    id: 3,
    cliente_id: 2,
    texto: 'Aprovar roteiro de vídeo institucional com a diretoria',
    descricao: 'Aguardando validação do diretor geral de operações.',
    feito: false,
    autor_nome: 'Agência VIC',
    criado_em: '2026-09-29',
  }
];

export const generateJornadaStepsForClient = (
  clientId: number,
  plano: Client['plano'],
  briefingTipo: 'posicionamento' | 'redes' = 'redes'
): JornadaStep[] => {
  const steps: JornadaStep[] = [
    // 1. Onboarding (todos os planos)
    {
      id: Number(`${clientId}01`),
      cliente_id: clientId,
      sessao: 'onboarding',
      passo: 'boas_vindas',
      titulo: '1. Boas-vindas & Kickoff',
      descricao: 'Alinhamento inicial, apresentação da equipe e cronograma de trabalho.',
      status: 'concluido',
      arquivos: [
        {
          id: `f_${clientId}_1`,
          nome: 'Kit-Boas-Vindas-VIC.pdf',
          url: 'https://drive.google.com',
          publico: true,
          tipo: 'arquivo',
          criado_em: '2026-09-20',
        },
      ],
    },
    {
      id: Number(`${clientId}02`),
      cliente_id: clientId,
      sessao: 'onboarding',
      passo: 'briefing',
      titulo: `2. Briefing Estratégico (${
        briefingTipo === 'posicionamento'
          ? 'Posicionamento de Marca'
          : 'Gestão de Redes Sociais'
      })`,
      descricao:
        'Formulário detalhado com objetivo, público-alvo, diferenciais e estilo da marca.',
      status: clientId === 4 ? 'andamento' : 'concluido',
      arquivos: [],
      briefing_respostas: {
        publico_alvo:
          clientId === 4
            ? 'Amantes de cafés especiais, profissionais em home office e jovens casais de 22 a 45 anos.'
            : 'Consumidores de classe A/B que valorizam qualidade, atendimento personalizado e sofisticação.',
        diferenciais:
          clientId === 4
            ? 'Grãos artesanais torrados na casa, doces finos sem glúten e espaço acolhedor pet friendly.'
            : 'Atendimento consultivo, infraestrutura premium e posicionamento consolidado no mercado.',
        concorrentes:
          clientId === 4
            ? 'Cafeterias do bairro, franquias de shopping e cafeterias gourmet locais.'
            : 'Principais marcas regionais do mesmo segmento.',
        estilo_visual:
          'Linguagem clean, moderna, tons elegantes, tipografia refinada e fotos com luz natural.',
        objetivos:
          'Aumentar o engajamento qualificado nas redes e reforçar o posicionamento de autoridade da marca.',
      },
    },
    {
      id: Number(`${clientId}03`),
      cliente_id: clientId,
      sessao: 'onboarding',
      passo: 'diagnostico',
      titulo: '3. Diagnóstico & Auditoria de Presença Digital',
      descricao: 'Análise minuciosa de engajamento, métricas de redes e pontos de atrito.',
      status: clientId === 4 ? 'pendente' : 'concluido',
      arquivos: [
        {
          id: `f_${clientId}_2`,
          nome: 'Auditoria-Presenca-Digital.pdf',
          url: 'https://drive.google.com',
          publico: true,
          tipo: 'arquivo',
        },
      ],
    },
    {
      id: Number(`${clientId}04`),
      cliente_id: clientId,
      sessao: 'onboarding',
      passo: 'pesquisa',
      titulo: '4. Pesquisa de Mercado',
      descricao: 'Mapeamento de tendências, comportamento de consumo e oportunidades estratégicas.',
      status: clientId === 4 ? 'pendente' : 'concluido',
      arquivos: [],
    },
    {
      id: Number(`${clientId}05`),
      cliente_id: clientId,
      sessao: 'onboarding',
      passo: 'benchmark',
      titulo: '5. Benchmark Competitivo',
      descricao: 'Estudo de referências de ponta nacionais e globais do segmento.',
      status: clientId === 4 ? 'pendente' : 'concluido',
      arquivos: [],
    },
    {
      id: Number(`${clientId}06`),
      cliente_id: clientId,
      sessao: 'onboarding',
      passo: 'direcionamento',
      titulo: '6. Direcionamento Estratégico de Marca',
      descricao: 'Pilares conceituais, arquétipo de comunicação e tom de voz.',
      status: clientId === 4 ? 'pendente' : 'concluido',
      arquivos: [],
    },
    {
      id: Number(`${clientId}07`),
      cliente_id: clientId,
      sessao: 'onboarding',
      passo: 'key_visual',
      titulo: '7. Key Visual & Moodboard de Conteúdo',
      descricao: 'Padrão visual guia para todas as produções de artes e fotos.',
      status: clientId === 4 ? 'pendente' : 'concluido',
      arquivos: [
        {
          id: `f_${clientId}_3`,
          nome: 'KeyVisual-Guia-Visual-Aprovado.pdf',
          url: 'https://drive.google.com',
          publico: true,
          tipo: 'arquivo',
        },
      ],
    },
  ];

  // 2. Branding (Rocket ou Personalizado)
  if (plano === 'rocket') {
    steps.push(
      {
        id: Number(`${clientId}21`),
        cliente_id: clientId,
        sessao: 'branding',
        passo: 'plano_de_acao',
        titulo: 'Plano de Ação Estratégico',
        descricao: 'Cronograma tático de implantação de campanhas e entregáveis.',
        status: 'concluido',
        arquivos: [
          {
            id: `f_${clientId}_r1`,
            nome: 'Plano-de-Acao-Rocket.pdf',
            url: 'https://drive.google.com',
            publico: true,
            tipo: 'arquivo',
          },
        ],
      },
      {
        id: Number(`${clientId}22`),
        cliente_id: clientId,
        sessao: 'branding',
        passo: 'ativacao_marca',
        titulo: 'Ações de Ativação de Marca',
        descricao: 'Estratégias de lançamento, parcerias e ativações sazonais.',
        status: 'andamento',
        arquivos: [],
      }
    );
  } else if (plano === 'personalizado' || plano === 'branding') {
    steps.push(
      {
        id: Number(`${clientId}31`),
        cliente_id: clientId,
        sessao: 'branding',
        passo: 'essencia',
        titulo: 'Essência de Marca & Propósito',
        descricao: 'Valores inegociáveis, missão de impacto e posicionamento único.',
        status: 'concluido',
        arquivos: [],
      },
      {
        id: Number(`${clientId}32`),
        cliente_id: clientId,
        sessao: 'branding',
        passo: 'naming',
        titulo: 'Naming & Tagline',
        descricao: 'Assinatura institucional e universo verbal.',
        status: 'concluido',
        arquivos: [],
      },
      {
        id: Number(`${clientId}33`),
        cliente_id: clientId,
        sessao: 'branding',
        passo: 'expressao',
        titulo: 'Expressão de Marca & Manifesto',
        descricao: 'Manifesto institucional e diretrizes de tom de voz.',
        status: 'concluido',
        arquivos: [],
      },
      {
        id: Number(`${clientId}34`),
        cliente_id: clientId,
        sessao: 'branding',
        passo: 'id_visual',
        titulo: 'Identidade Visual + Direção Criativa',
        descricao: 'Manual completo de aplicação, paleta de cores e tipografia.',
        status: 'concluido',
        arquivos: [
          {
            id: `f_${clientId}_p1`,
            nome: 'Manual-Identidade-Visual-Completo.pdf',
            url: 'https://drive.google.com',
            publico: true,
            tipo: 'arquivo',
          },
        ],
      },
      {
        id: Number(`${clientId}35`),
        cliente_id: clientId,
        sessao: 'branding',
        passo: 'experiencia',
        titulo: 'Experiência de Marca (Brand Experience)',
        descricao: 'Mapeamento sensorial e jornada do cliente.',
        status: 'andamento',
        arquivos: [],
      },
      {
        id: Number(`${clientId}36`),
        cliente_id: clientId,
        sessao: 'branding',
        passo: 'canais',
        titulo: 'Canais e Pontos de Contato',
        descricao: 'Diretrizes omnicanal de atendimento e presença.',
        status: 'pendente',
        arquivos: [],
      },
      {
        id: Number(`${clientId}37`),
        cliente_id: clientId,
        sessao: 'branding',
        passo: 'ativacao',
        titulo: 'Ativação de Marca',
        descricao: 'Lançamentos, eventos e ações de engajamento comunitário.',
        status: 'pendente',
        arquivos: [],
      },
      {
        id: Number(`${clientId}38`),
        cliente_id: clientId,
        sessao: 'branding',
        passo: 'boas_condutas',
        titulo: 'Manual de Boas Condutas de Marca',
        descricao: 'Manual prático para time interno e fornecedores.',
        status: 'pendente',
        arquivos: [],
      }
    );
  }

  // 3. Docs (Repositório de documentos livre)
  steps.push({
    id: Number(`${clientId}51`),
    cliente_id: clientId,
    sessao: 'docs',
    passo: 'repositorio_docs',
    titulo: 'Repositório Central de Documentos',
    descricao: 'Acesse manuais, relatórios estratégicos e arquivos de mídia da marca.',
    status: 'concluido',
    arquivos: [
      {
        id: `f_${clientId}_doc1`,
        nome: 'Pasta Raiz do Google Drive - Ativos da Marca',
        url: 'https://drive.google.com',
        publico: true,
        tipo: 'link',
      },
      {
        id: `f_${clientId}_doc2`,
        nome: 'Brand Guidelines & Logotipos em Alta Resolução (.zip)',
        url: 'https://drive.google.com',
        publico: true,
        tipo: 'arquivo',
      },
      {
        id: `f_${clientId}_doc3`,
        nome: 'Planejamento Interno & Estrutura de Custos (Exclusivo VIC)',
        url: 'https://drive.google.com',
        publico: false, // Privado para a agência
        tipo: 'arquivo',
      },
    ],
  });

  return steps;
};

/**
 * Jornada de um cliente real recém-cadastrado: mesmos passos do plano, mas sem
 * respostas nem arquivos de exemplo. Boas-vindas e briefing começam em andamento;
 * o resto fica pendente até a equipe avançar.
 */
export const newClientJornadaSteps = (
  clientId: number,
  plano: Client['plano'],
  briefingTipo: 'posicionamento' | 'redes' = 'redes'
): JornadaStep[] =>
  generateJornadaStepsForClient(clientId, plano, briefingTipo).map(({ briefing_respostas, ...step }) => ({
    ...step,
    arquivos: [],
    status:
      step.sessao === 'docs'
        ? step.status
        : step.passo === 'boas_vindas' || step.passo === 'briefing'
        ? 'andamento'
        : 'pendente',
  }));

export const INITIAL_JORNADA: JornadaStep[] = [
  ...generateJornadaStepsForClient(1, 'rocket', 'redes'),
  ...generateJornadaStepsForClient(2, 'thunder', 'posicionamento'),
  ...generateJornadaStepsForClient(3, 'personalizado', 'redes'),
  ...generateJornadaStepsForClient(4, 'start', 'redes'),
];

export const INITIAL_NOTIFICATIONS = [
  {
    id: 'notif_1',
    taskId: 101,
    clientId: 1,
    clientName: 'Ribeirão Shopping Center',
    title: 'Aprovação de Copy Solicitada',
    message: 'O texto e estrutura do "Festival Gastronômico de Outono - Carrossel Oficial" estão prontos para validação.',
    type: 'approval_request' as const,
    targetRoles: ['cliente', 'admin', 'equipe'] as any,
    targetClientId: 1,
    createdAt: 'Há 25 minutos',
    read: false,
    actionTab: 'aprovacao',
  },
  {
    id: 'notif_2',
    taskId: 104,
    clientId: 3,
    clientName: 'Dra. Camila Dermatologia',
    title: 'Aprovação Final Disponível',
    message: 'Arte final do carrossel "Mito ou Verdade: Ácido Hialurônico e Colágeno" aguarda validação final para liberação da programação.',
    type: 'approval_request' as const,
    targetRoles: ['cliente', 'admin', 'equipe'] as any,
    targetClientId: 3,
    createdAt: 'Há 1 hora',
    read: false,
    actionTab: 'aprovacao',
  },
  {
    id: 'notif_3',
    taskId: 105,
    clientId: 1,
    clientName: 'Ribeirão Shopping Center',
    title: 'Nova Solicitação em Triagem',
    message: 'Ribeirão Shopping enviou uma nova demanda: "Campanha Dia das Mães: Lançamento do Sorteio".',
    type: 'request_received' as const,
    targetRoles: ['admin', 'equipe'] as any,
    targetClientId: 1,
    createdAt: 'Há 2 horas',
    read: false,
    actionTab: 'solicitacoes',
  },
  {
    id: 'notif_4',
    taskId: 103,
    clientId: 2,
    clientName: 'TORC Engenharia',
    title: 'Demanda Avançou para Design',
    message: 'A demanda "Case de Sucesso: Rodovia Verde" agora está na etapa Design.',
    type: 'task_updated' as const,
    targetRoles: ['admin', 'equipe'] as any,
    targetClientId: 2,
    createdAt: 'Ontem às 17:30',
    read: true,
    actionTab: 'calendario',
  },
];

