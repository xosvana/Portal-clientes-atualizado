export interface BriefingQuestion {
  id: number;
  key: string;
  label: string;
  // upload: o cliente anexa arquivos (gravados na etapa) e/ou cola um link do Drive (fica na resposta).
  type: 'input' | 'textarea' | 'checkbox_group' | 'radio' | 'file_link' | 'upload';
  required?: boolean;
  help?: string;
  options?: string[];
  placeholder?: string;
}

export interface BriefingSection {
  id: string;
  num: number;
  title: string;
  subtitle?: string;
  intro?: string;
  questions: BriefingQuestion[];
}

export const BRIEFING_POSICIONAMENTO_SECTIONS: BriefingSection[] = [
  {
    id: 'identificacao',
    num: 1,
    title: 'Identificação & Negócio',
    subtitle: 'Dados gerais da empresa e fundador',
    intro:
      'Chegou a hora de pensar!\nNão tenha medo de colocar o máximo de informações para deixar sua marca memorável! ✨\n\nApós o preenchimento do Briefing vamos alinhar informações e dar sequência no projeto. Por isso, não se esqueça de nada.\nEstamos ON lá no WhatsApp para tirar suas dúvidas.',
    questions: [
      {
        id: 1,
        key: 'q1_nome_completo',
        label: 'Nome completo',
        type: 'input',
        required: true,
        placeholder: 'Seu nome completo',
      },
      {
        id: 2,
        key: 'q2_telefone',
        label: 'Telefone para contato',
        type: 'input',
        required: true,
        placeholder: '(00) 00000-0000',
      },
      {
        id: 3,
        key: 'q3_nome_empresa',
        label: 'Nome da Empresa',
        type: 'input',
        required: true,
        placeholder: 'Razão social ou nome fantasia',
      },
      {
        id: 4,
        key: 'q4_cpf_cnpj',
        label: 'CPF ou CNPJ',
        type: 'input',
        required: true,
        placeholder: '000.000.000-00 ou 00.000.000/0000-00',
      },
      {
        id: 5,
        key: 'q5_segmento',
        label: 'Qual segmento você atua?',
        type: 'input',
        placeholder: 'Ex: Moda feminina, Odontologia, Gastronomia...',
      },
      {
        id: 6,
        key: 'q6_produtos_servicos',
        label: 'Quais os seus produtos ou serviços?',
        type: 'textarea',
        required: true,
        help: 'Me conte em detalhes os produtos e serviços que sua empresa oferece',
        placeholder: 'Descreva detalhadamente seus produtos e/ou serviços...',
      },
      {
        id: 7,
        key: 'q7_profissao_especializacao',
        label: 'Se for prestador de serviços, escreva sua profissão e especialização.',
        type: 'textarea',
        placeholder: 'Sua formação, especialização e áreas de atuação...',
      },
      {
        id: 8,
        key: 'q8_historia_empresa',
        label: 'Conte um pouco sobre a história da empresa e como tudo começou, como nasceu a ideia?',
        type: 'textarea',
        placeholder: 'Como surgiu a empresa, suas origens e principais marcos...',
      },
      {
        id: 9,
        key: 'q9_por_que_faz',
        label: 'Por que você faz o que faz?',
        type: 'textarea',
        placeholder: 'O que te motiva a trabalhar nessa área todos os dias...',
      },
      {
        id: 10,
        key: 'q10_palavras_chave',
        label: 'Liste 10 palavras-chave que você acredita que sejam relevantes e tenham relação com o seu negócio (em ordem de prioridade):',
        type: 'textarea',
        placeholder: '1. ...\n2. ...\n3. ...',
      },
      {
        id: 11,
        key: 'q11_slogan',
        label: 'Você possui um slogan? Se sim, coloque aqui.',
        type: 'input',
        placeholder: 'Seu slogan ou frase de impacto atual',
      },
    ],
  },
  {
    id: 'valores',
    num: 2,
    title: 'Valores da Marca',
    subtitle: 'Os princípios que guiam tudo que sua marca faz',
    intro:
      'VAMOS FALAR SOBRE VALORES (e eu não to falando de $)\n\nOs valores são os princípios que guiam tudo o que sua marca faz, decide e comunica.\nÉ a base do comportamento da marca no mundo — o que ela defende mesmo quando ninguém tá olhando.\n\nPra que servem?\n✔️ Pra manter coerência em todas as áreas da marca\n✔️ Pra tomar decisões com mais segurança\n✔️ Pra criar posicionamento claro\n✔️ Pra atrair as pessoas certas e repelir as erradas\n✔️ Pra construir uma marca com alma e propósito.\n\nPense para responder:\n• O que minha marca nunca abriria mão, mesmo que ninguém estivesse vendo?\n• Que tipo de comportamento irrita a gente ver em outras marcas?\n• O que a gente defende com verdade, mesmo quando não é tendência?',
    questions: [
      {
        id: 12,
        key: 'q12_valores_estrategicos',
        label: 'Quais Valores estratégicos / de performance que sua marca defende?',
        type: 'checkbox_group',
        required: true,
        help: 'Marque todas que se aplicam.',
        options: [
          'Excelência',
          'Eficiência',
          'Resultado',
          'Foco',
          'Determinação',
          'Inovação',
          'Crescimento',
          'Agilidade',
          'Comprometimento',
          'Consistência',
          'Proatividade',
          'Organização',
          'Inteligência',
          'Autonomia',
          'Planejamento',
        ],
      },
      {
        id: 13,
        key: 'q13_valores_conhecimento',
        label: 'Valores de Conhecimento/Cultura',
        type: 'checkbox_group',
        help: 'Marque todas que se aplicam.',
        options: [
          'Educação',
          'Curiosidade',
          'Comunicação',
          'Pesquisa',
          'Aperfeiçoamento',
          'Cultura digital',
          'Cultura de Dados',
        ],
      },
      {
        id: 14,
        key: 'q14_valores_humanos',
        label: 'Valores Humanos/Afetivos',
        type: 'checkbox_group',
        help: 'Marque todas que se aplicam.',
        options: [
          'Empatia',
          'Acolhimento',
          'Leveza',
          'Respeito',
          'Generosidade',
          'Intimidade',
          'Afetividade',
          'Paciência',
          'Escuta Ativa',
          'Presença',
          'Liberdade emocional',
          'Saúde mental',
        ],
      },
      {
        id: 15,
        key: 'q15_valores_eticos',
        label: 'Valores éticos/sociais',
        type: 'checkbox_group',
        help: 'Marque todas que se aplicam.',
        options: [
          'Transparência',
          'Justiça',
          'Integridade',
          'Responsabilidade',
          'Ética',
          'Diversidade',
          'Inclusão',
          'Igualdade',
          'Sustentabilidade',
          'Equidade',
          'Verdade',
          'Compromisso Social',
          'Coerência',
          'Respeito ás diferenças',
        ],
      },
      {
        id: 16,
        key: 'q16_valores_criativos',
        label: 'Valores Criativos/modernos e Culturais',
        type: 'checkbox_group',
        help: 'Marque todas que se aplicam.',
        options: [
          'Autenticidade',
          'Criatividade',
          'Subversão',
          'Originalidade',
          'Atitude',
          'Estilo próprio',
          'Inconformismo',
          'Inovação',
          'Posicionamento',
          'Protagonismo',
          'Relevância',
          'Expressividade',
          'Conexão',
        ],
      },
      {
        id: 17,
        key: 'q17_valores_pertencimento',
        label: 'Valores de pertencimento',
        type: 'checkbox_group',
        help: 'Marque todas que se aplicam.',
        options: [
          'Identidade',
          'Desejo',
          'Coragem',
          'Empoderamento',
          'Popularidade',
          'Exclusividade',
          'Liderança',
          'Transformação',
          'Impacto',
        ],
      },
    ],
  },
  {
    id: 'concorrencia',
    num: 3,
    title: 'Concorrência & Percepção',
    subtitle: 'Diferenciais e posicionamento diante do mercado',
    questions: [
      {
        id: 18,
        key: 'q18_diferente_concorrentes',
        label: 'O que te torna diferente dos seus concorrentes?',
        type: 'textarea',
        placeholder: 'Seus diferenciais mais fortes e exclusivos...',
      },
      {
        id: 19,
        key: 'q19_desvantagens',
        label: 'Atualmente, quais são suas desvantagens perante eles?',
        type: 'textarea',
        placeholder: 'Pontos que você ainda precisa desenvolver ou estruturar...',
      },
      {
        id: 20,
        key: 'q20_contato_cliente',
        label: 'Como é o contato com o seu cliente, é feito diariamente, semanalmente?',
        type: 'textarea',
        required: true,
        placeholder: 'Descreva os canais de contato e a frequência com seus clientes...',
      },
      {
        id: 21,
        key: 'q21_como_gostaria_vista',
        label: 'Como você gostaria que a sua empresa fosse vista?',
        type: 'textarea',
        placeholder: 'A imagem ideal que você quer construir na mente das pessoas...',
      },
    ],
  },
  {
    id: 'cliente_atual',
    num: 4,
    title: 'Cliente Atual: Perfil, Dores & Hábitos',
    subtitle: 'Entendendo a fundo o comportamento do seu público atual',
    intro:
      'VAMOS FALAR SOBRE SEUS CLIENTES\nVamos estudar o perfil atual do seu cliente e do seu cliente desejado.\n\nCOMEÇANDO COM O SEU CLIENTE ATUAL',
    questions: [
      {
        id: 22,
        key: 'q22_perfil_cliente_atual',
        label: 'Quais são seus clientes? Como é o seu perfil? Descreva como se fosse uma pessoa.',
        type: 'textarea',
        required: true,
        help: 'Ex: Homens que procuram produtos para pesca, em torno de 45 anos.',
        placeholder: 'Descreva gênero, idade, momento de vida, ocupação...',
      },
      {
        id: 23,
        key: 'q23_idade_profissao',
        label: 'Esse cliente normalmente tem qual idade, profissão ou nível de experiência?',
        type: 'textarea',
        placeholder: 'Faixa etária média, profissões comuns, nível educacional...',
      },
      {
        id: 24,
        key: 'q24_renda_atual',
        label: 'Qual é a sua renda?',
        type: 'input',
        placeholder: 'Ex: R$ 5.000 a R$ 15.000 / Classe A/B',
      },
      {
        id: 25,
        key: 'q25_sabe_o_que_quer',
        label: 'Ele já sabe o que quer ou chega perdido?',
        type: 'textarea',
        placeholder: 'Explique o nível de consciência do cliente ao te procurar...',
      },
      {
        id: 26,
        key: 'q26_origem_cliente',
        label: 'Costuma vir por onde: indicação, redes sociais, boca a boca, campanha?',
        type: 'textarea',
        placeholder: 'Canais mais frequentes de chegada de novos clientes...',
      },
      {
        id: 27,
        key: 'q27_o_que_quer_conquistar',
        label: 'O que esse cliente quer conquistar quando te procura?',
        type: 'textarea',
        placeholder: 'O resultado prático que ele quer alcançar...',
      },
      {
        id: 28,
        key: 'q28_sonho_por_tras',
        label: 'Qual é o sonho dele por trás da compra?',
        type: 'textarea',
        placeholder: 'A ambição pessoal ou profissional mais profunda...',
      },
      {
        id: 29,
        key: 'q29_sensacao_ao_consumir',
        label: 'Qual sensação ele quer ter ao consumir o seu produto/serviço?',
        type: 'textarea',
        placeholder: 'Ex: Alívio, poder, segurança, exclusividade, alegria...',
      },
      {
        id: 30,
        key: 'q30_busca_status_praticidade',
        label: 'Ele busca praticidade, status, transformação, economia de tempo... o quê?',
        type: 'textarea',
        placeholder: 'O que ele mais prioriza...',
      },
      {
        id: 31,
        key: 'q31_maiores_dificuldades',
        label: 'Quais são as maiores dificuldades que ele traz quando chega até você?',
        type: 'textarea',
        placeholder: 'Os problemas que mais incomodam e frustram ele...',
      },
      {
        id: 32,
        key: 'q32_o_que_reclamando',
        label: 'O que ele vive reclamando ou dizendo que já tentou e não conseguiu?',
        type: 'textarea',
        placeholder: 'Tentativas anteriores frustradas ou insatisfações com outros...',
      },
      {
        id: 33,
        key: 'q33_o_que_teme_evita',
        label: 'Que tipo de coisa ele mais teme ou evita?',
        type: 'textarea',
        placeholder: 'Medos, riscos e inseguranças...',
      },
      {
        id: 34,
        key: 'q34_se_nao_resolver_agora',
        label: 'Se ele não resolver esse problema agora, o que pode acontecer?',
        type: 'textarea',
        placeholder: 'As consequências negativas de não agir...',
      },
      {
        id: 35,
        key: 'q35_dores_que_resolve',
        label: 'Quais são os problemas e dores que o seu negócio resolve?',
        type: 'textarea',
        required: true,
        placeholder: 'Resumo das dores que você elimina na vida do cliente...',
      },
      {
        id: 36,
        key: 'q36_impede_de_fechar',
        label: 'O que normalmente impede um cliente de fechar com você?',
        type: 'textarea',
        placeholder: 'Principais barreiras de fechamento...',
      },
      {
        id: 37,
        key: 'q37_desculpas_mais_ouve',
        label: 'Quais desculpas ou justificativas você mais ouve?',
        type: 'textarea',
        placeholder: 'Ex: "está caro", "vou falar com meu sócio", "depois vejo"...',
      },
      {
        id: 38,
        key: 'q38_chegou_desconfiado',
        label: 'O cliente já chegou desconfiado de algo? Por quê?',
        type: 'textarea',
        placeholder: 'Traumas prévios do mercado ou dúvidas sobre a entrega...',
      },
      {
        id: 39,
        key: 'q39_entende_motivo_nao_fechar',
        label: 'Quando alguém não fecha, você consegue entender o motivo?',
        type: 'textarea',
        placeholder: 'Sua percepção dos motivos de perda de negócio...',
      },
      {
        id: 40,
        key: 'q40_como_toma_decisoes',
        label: 'O que você já percebeu sobre como esse cliente toma decisões?',
        type: 'textarea',
        placeholder: 'É por impulso, racional, consulta terceiros, pede conselhos...',
      },
      {
        id: 41,
        key: 'q41_compara_preco_confianca',
        label: 'Ele compara preço? Pesquisou muito antes? Vai mais na confiança?',
        type: 'textarea',
        placeholder: 'Comportamento de compra em relação a preços e pesquisa...',
      },
      {
        id: 42,
        key: 'q42_marcas_que_admira',
        label: 'Que marcas ou profissionais ele admira?',
        type: 'textarea',
        placeholder: 'Marcas que fazem parte do estilo de vida dele...',
      },
      {
        id: 43,
        key: 'q43_consumo_conteudo',
        label: 'Como ele consome conteúdo? É mais visual? Gosta de texto? Vídeo?',
        type: 'textarea',
        placeholder: 'Preferências de formatos e plataformas...',
      },
      {
        id: 44,
        key: 'q44_poder_aquisitivo',
        label: 'Qual é o poder aquisitivo do seu cliente?',
        type: 'input',
        required: true,
        placeholder: 'Baixo, Médio, Alto, Muito Alto / Classe C, B, A...',
      },
      {
        id: 45,
        key: 'q45_rotina_cliente',
        label: 'Como é a rotina dele? Ele é mais ocupado, acelerado ou tem tempo pra interagir?',
        type: 'textarea',
        placeholder: 'Ritmo de vida e tempo disponível...',
      },
      {
        id: 46,
        key: 'q46_pratico_ou_detalhista',
        label: 'Ele é mais prático e direto ou detalhista e analítico?',
        type: 'textarea',
        placeholder: 'Estilo de comunicação e processamento de informações...',
      },
      {
        id: 47,
        key: 'q47_envolvimento_emocional',
        label: 'Ele se envolve emocionalmente com as marcas ou só quer resolver rápido?',
        type: 'textarea',
        placeholder: 'Grau de ligação afetiva com as marcas que consome...',
      },
      {
        id: 48,
        key: 'q48_expressa_redes_sociais',
        label: 'Ele se expressa nas redes sociais? Comenta? Interage?',
        type: 'textarea',
        placeholder: 'Costuma ser ativo, passivo (apenas consome) ou participa...',
      },
      {
        id: 49,
        key: 'q49_valoriza_mais_o_que',
        label: 'Ele valoriza mais o quê: preço, propósito, atendimento ou autoridade?',
        type: 'textarea',
        placeholder: 'Ordem de prioridade na escolha...',
      },
      {
        id: 50,
        key: 'q50_melhorar_vida_cliente',
        label: 'Como você pode melhorar a vida do seu cliente?',
        type: 'textarea',
        required: true,
        placeholder: 'O impacto positivo real que você proporciona...',
      },
    ],
  },
  {
    id: 'cliente_desejado',
    num: 5,
    title: 'Cliente Desejado & Futuro da Marca',
    subtitle: 'A visão de crescimento e alinhamento de propósito',
    intro:
      'AGORA VAMOS FALAR DO CLIENTE DESEJADO, AQUELE QUE VOCÊ GOSTARIA DE ATENDER\n\nE vamos pensar no presente e no futuro da sua marca.',
    questions: [
      {
        id: 51,
        key: 'q51_clonar_cliente_ideal',
        label: 'Se você pudesse clonar seu cliente ideal, como ele seria?',
        type: 'textarea',
        required: true,
        placeholder: 'Descreva a pessoa dos sonhos para ser seu cliente...',
      },
      {
        id: 52,
        key: 'q52_olho_brilhar',
        label: 'O que faz seu olho brilhar quando esse cliente certo chega?',
        type: 'textarea',
        placeholder: 'O que te empolga nesse tipo de cliente...',
      },
      {
        id: 53,
        key: 'q53_renda_cliente_desejado',
        label: 'Qual é a sua renda?',
        type: 'input',
        placeholder: 'Renda esperada do cliente desejado...',
      },
      {
        id: 54,
        key: 'q54_empresa_em_5_anos',
        label: 'Como você vê sua empresa daqui a 5 anos?',
        type: 'textarea',
        placeholder: 'Visão de crescimento, estrutura, equipe e mercado...',
      },
      {
        id: 55,
        key: 'q55_objetivos_atuais',
        label: 'Quais os objetivos sua empresa possui no momento?',
        type: 'textarea',
        placeholder: 'Metas de curto e médio prazo...',
      },
      {
        id: 56,
        key: 'q56_empresa_ou_pessoa_inspira',
        label: 'Qual empresa ou pessoa inspira a sua?',
        type: 'textarea',
        required: true,
        placeholder: 'Inspirações de mercado, liderança ou estilo...',
      },
      {
        id: 57,
        key: 'q57_o_que_apoia_compactua',
        label: 'O que você compactua e apoia?',
        type: 'textarea',
        required: true,
        placeholder: 'Causas, métodos e posturas que você defende...',
      },
      {
        id: 58,
        key: 'q58_o_que_nao_compactua',
        label: 'O que você NÃO compactua e apoia no seu segmento?',
        type: 'textarea',
        required: true,
        placeholder: 'Práticas do seu nicho que você reprova totalmente...',
      },
      {
        id: 59,
        key: 'q59_proposito_profissional',
        label: 'Qual é o seu propósito enquanto profissional',
        type: 'textarea',
        required: true,
        placeholder: 'Sua missão individual como profissional e fundador...',
      },
      {
        id: 60,
        key: 'q60_tres_referencias_admiradas',
        label: 'Me dê 3 referencias de empresas que vocês admiram do segmento que atuam.',
        type: 'textarea',
        placeholder: '1. ...\n2. ...\n3. ...',
      },
      {
        id: 61,
        key: 'q61_uma_verdade_que_defende',
        label: 'Uma verdade que sua empresa defende.',
        type: 'textarea',
        required: true,
        placeholder: 'Uma afirmação forte e inegociável da sua marca...',
      },
    ],
  },
  {
    id: 'atributos',
    num: 6,
    title: 'Atributos da Marca',
    subtitle: 'Funcionais, Emocionais, Simbólicos e Personalidade',
    intro:
      'VAMOS FALAR DE ATRIBUTOS!\n\nAtributos Funcionais: O que sua marca entrega na prática (objetivos, racionais, medem eficiência, usabilidade e performance).\nAtributos Emocionais: Como sua marca faz as pessoas se sentirem (subjetivos, tocam no coração e criam conexão emocional).\nAtributos Simbólicos: O que sua marca representa na mente do consumidor (status, estilo de vida, causas e pertencimento).\nAtributos de Personalidade: O "DNA emocional" da sua marca — como ela se comportaria se fosse uma pessoa real.\n\nRESUMINDO:\n• Funcional é o que entrega.\n• Emocional é o que sente.\n• Simbólico é o que representa.\n• Personalidade é como se comporta.',
    questions: [
      {
        id: 62,
        key: 'q62_atributos_funcionais',
        label: 'Quais atributos funcionais sua marca transparece ou você deseja que ela transpareça',
        type: 'checkbox_group',
        required: true,
        help: 'Características práticas e tangíveis do seu produto ou serviço. Marque todas que se aplicam.',
        options: [
          'Praticidade – Facilita a vida do cliente, economiza tempo ou esforço',
          'Agilidade – Entrega rápida, respostas rápidas, sem enrolação',
          'Eficiência – Funciona bem, cumpre o que promete',
          'Foco em resultado – Orientada por performance, metas e entregas',
          'Segurança – Passa confiança, estabilidade, proteção',
          'Soluções inteligentes – Inovação prática aplicada a problemas reais',
          'Didática – Clareza na explicação, comunicação acessível',
          'Confiabilidade – Cumpre prazos, tem compromisso',
          'Inovação funcional – Traz algo novo com utilidade clara',
          'Profissionalismo – Apresentação, postura e conduta impecáveis',
          'Organização – Processos bem definidos, tudo no lugar',
          'Versátil – Se adapta a diferentes perfis, usos ou situações',
          'Corporativa – Adequada ao mundo B2B, linguagem e estrutura',
          'Segura – Protege dados, transações, entrega sem riscos',
          'Mensurável – Baseada em dados, entrega resultado rastreável',
        ],
      },
      {
        id: 63,
        key: 'q63_atributos_emocionais',
        label: 'Quais atributos emocionais sua marca transparece ou você deseja que ela transpareça',
        type: 'checkbox_group',
        help: 'Sentimentos e emoções que sua marca evoca nos clientes, eles não falam do que a marca faz, mas de como ela faz a pessoa se sentir. Marque todas que se aplicam.',
        options: [
          'Inspiradora – Motiva, eleva, provoca reflexões',
          'Ousada – Não tem medo de se posicionar, quebra padrões',
          'Autêntica – É original, tem personalidade própria',
          'Afetiva – Faz o cliente se sentir acolhido, visto, cuidado',
          'Conectada – Cria identificação real, fala a mesma língua',
          'Divertida – Leve, descontraída, faz sorrir',
          'Tranquila – Passa calma, leveza, serenidade',
          'Confiante – Fala com segurança, tem presença',
          'Inteligente – Estratégica, sagaz, sabe o que tá fazendo',
          'Empática – Demonstra escuta e compreensão',
          'Profunda – Traz reflexão, camadas e consistência',
          'Humanizada – É de verdade, com falhas, histórias e vulnerabilidade',
          'Inconformada – Não aceita o padrão, cutuca estruturas',
          'Assertiva – Fala com clareza, sem rodeios ou desculpas',
          'Provocadora – Gera incômodo bom, faz sair do automático',
          'Sarcástica – Usa ironia, provoca com inteligência',
          'Madura – Tem profundidade, fala com consistência e responsabilidade',
          'Culta – Informa, educa, tem repertório (sem ser pedante)',
          'Consciente – Tem responsabilidade social e fala com contexto',
          'Sofisticada – Tem linguagem elegante, madura, com presença',
          'Perspicaz – Enxerga nuances, lê nas entrelinhas, vai além da superfície',
          'Revolucionária – Quer transformação, não só resultado',
          'Contestadora – Questiona o sistema, a cultura, o status quo',
        ],
      },
      {
        id: 64,
        key: 'q64_atributos_simbolicos',
        label: 'Quais atributos simbólicos sua marca transparece ou você deseja que ela transpareça',
        type: 'checkbox_group',
        help: 'São atributos que expressam status, identidade, valores culturais ou estilo de vida. Marque todas que se aplicam.',
        options: [
          'Prestigiosa – Carrega status, reconhecimento',
          'Representativa – Dá voz a quem antes era invisível',
          'Consciente – Se posiciona como parte da mudança no mundo',
          '🏳️‍🌈 Inclusiva – Reflete pluralidade e acolhe diferentes vivências',
          'Cultural – Carrega elementos de uma comunidade ou movimento',
          'Estilosa – Expressa identidade visual e lifestyle',
          'Influente – Movimenta opinião, tendências, conversas',
          'Desejável – Tem aquele fator "quero fazer parte", tipo clube',
          'Vanguardista – Sempre à frente do seu tempo',
          'Identitária – Faz o público se ver nela',
          'Cool – Tem uma aura de atitude e autenticidade',
          'Icônica – Marca forte, com traços próprios e reconhecíveis',
          'Amável – Cria carinho, conexão afetiva',
          'Pop – Conectada à cultura, referências e linguagem do agora',
          'Sábia – Tem profundidade, repertório, transmite conhecimento',
          'Íntegra – Age com ética, transparência e verdade',
          'Afetuosa – Acolhe com presença e escuta ativa',
          'Justa – Posiciona-se com consciência social e responsabilidade',
          'Educadora – Compartilha saber, informa e empodera',
          'Elegante – Refinada sem ser distante, com sofisticação sutil',
          'Familiar – Transmite conforto, acolhimento, confiança',
          'Sólida – Passa segurança, constância, estabilidade',
          'Inteligente – Rápida de raciocínio, com soluções estratégicas',
          'Analítica – Toma decisões baseadas em dados, e mostra isso',
          'Ágil',
          'Curiosa – Explora novas ideias, testa, aprende com tudo',
          'Comunicativa – Sabe se expressar com clareza e persuasão',
          'Sólida – Tem base, método, consistência por trás da criação',
          'Tecnológica – Usa ferramentas como extensão da criatividade',
          'Inovadora – Cria soluções que rompem o óbvio',
        ],
      },
      {
        id: 65,
        key: 'q65_atributos_personalidade',
        label: 'Quais atributos de personalidade sua marca transparece ou você deseja que ela transpareça',
        type: 'checkbox_group',
        help: 'Eles são o "DNA emocional" da sua marca — aquilo que faria ela parecer uma pessoa real. Pense: "Se minha marca entrasse numa sala, como ela seria?" Marque todas que se aplicam.',
        options: [
          'Irreverente – Quebra regras com humor e estilo',
          'Autêntica – Fiel à própria essência, sem copiar ninguém',
          'Descolada – Tem estilo, atitude e fala do seu jeito',
          'Provocadora – Gosta de cutucar, desafiar o comum',
          'Visionária – Sempre um passo à frente',
          'Engraçada – Usa humor como linguagem',
          'Inspiradora – Motiva, levanta, provoca ideias',
          'Sábia – Tem profundidade, repertório e fala com base',
          'Elegante – Refinada, fala com sofisticação sem arrogância',
          'Confiável – Tem postura firme, é estável e segura',
          'Intensa – Não fala pela metade, entrega verdade',
          'Centrada – Ponderada, focada, tranquila',
          'Empática – Escuta, entende, responde com sensibilidade',
          'Afetuosa – Fala com carinho, tem presença calorosa',
          'Curiosa – Quer aprender com o público, se adapta',
          'Realista – Sincera, não promete o impossível',
          'Metódica – Organizada, com processos claros e bem definidos',
          'Culta – Tem repertório, traz profundidade com leveza',
          'Discreta – Não grita, mas sempre marca presença',
          'Inteligente – Sempre tem algo a ensinar, fala com base e lógica',
          'Cuidadosa – Observa os detalhes, trata com carinho e intenção',
          'Companheira – Anda junto, antes, durante e depois da compra',
          'Subversiva – Vai contra o senso comum, quebra regras sem pedir permissão',
          'Disruptiva – Muda o jogo, cria novas formas de pensar/fazer',
          'Provocadora – Causa incômodo bom, cutuca a zona de conforto',
          'Irônica – Usa sarcasmo e crítica com inteligência',
          'Ácida – Crítica, ágil e com humor afiado',
          'Extravagante - logo é percebida, fala e impacta',
        ],
      },
    ],
  },
  {
    id: 'produtos_vendas',
    num: 7,
    title: 'Produtos & Métricas de Vendas',
    subtitle: 'Comercial, ticket médio e atendimento',
    intro: 'VAMOS ENTENDER MAIS SOBRE SEUS PRODUTOS E SERVIÇOS',
    questions: [
      {
        id: 66,
        key: 'q66_mais_vendido',
        label: 'Qual seu produto ou serviço mais vendido?',
        type: 'textarea',
        placeholder: 'O produto ou serviço campeão de vendas...',
      },
      {
        id: 67,
        key: 'q67_mais_procurado',
        label: 'Qual seu produto ou serviço mais procurado?',
        type: 'textarea',
        placeholder: 'Aquele que as pessoas mais perguntam e têm curiosidade...',
      },
      {
        id: 68,
        key: 'q68_quem_atende',
        label: 'Quem atende esses clientes? Como é esse atendimento?',
        type: 'textarea',
        placeholder: 'Você mesmo, equipe comercial, WhatsApp, presencial, roteiro...',
      },
      {
        id: 69,
        key: 'q69_ticket_medio',
        label: 'Qual é o valor do ticket médio dos seus produtos ou serviços?',
        type: 'input',
        help: 'Para fazer o cálculo, é só dividir o faturamento total das vendas pelo número de vendas.',
        placeholder: 'Ex: R$ 350,00',
      },
      {
        id: 70,
        key: 'q70_elogio_frequente',
        label: 'Qual elogio que você frequentemente mais recebe dos seus clientes?',
        type: 'textarea',
        placeholder: 'O feedback positivo que mais se repete...',
      },
    ],
  },
  {
    id: 'identidade_final',
    num: 8,
    title: 'Identidade Visual & Finalização',
    subtitle: 'Ativos visuais, história e legado',
    intro: 'AGORA PARA FINALIZAR',
    questions: [
      {
        id: 71,
        key: 'q71_existe_id_visual',
        label: 'Existe identidade visual? (logo)',
        type: 'radio',
        options: ['Sim', 'Não'],
      },
      {
        id: 72,
        key: 'q72_gosta_da_id_visual',
        label: 'Você gosta dela? Sente que ela acompanha aquilo que quer transmitir da sua marca?',
        type: 'radio',
        options: ['Sim', 'Não, gostaria de mudar.'],
      },
      {
        id: 73,
        key: 'q73_link_id_visual',
        label: 'Coloque aqui sua ID VISUAL',
        type: 'file_link',
        help: 'Insira o link da pasta do Google Drive ou envie os arquivos da sua identidade visual atual.',
        placeholder: 'https://drive.google.com/drive/folders/...',
      },
      {
        id: 74,
        key: 'q74_o_que_gostaria_transparecer',
        label: 'O que você gostaria de transparecer com a sua marca ou serviço?',
        type: 'textarea',
        placeholder: 'A energia, nível e sentimento que a marca deve transmitir...',
      },
      {
        id: 75,
        key: 'q75_pelo_que_lembrado',
        label: 'Pelo o que você gostaria de ser lembrado?',
        type: 'textarea',
        required: true,
        placeholder: 'O legado que você quer deixar na mente do seu público...',
      },
      {
        id: 76,
        key: 'q76_historia_motivacao',
        label: 'Me conte um pouco da sua história, o que te motiva, o que te inspira.',
        type: 'textarea',
        placeholder: 'Sua trajetória pessoal e momentos marcantes...',
      },
      {
        id: 77,
        key: 'q77_motivos_profissao_empresa',
        label: 'O que te fez entrar para a sua profissão atual, ou abrir sua empresa, quais motivos te trouxeram até aqui.',
        type: 'textarea',
        placeholder: 'O ponto de virada e a razão que te trouxe a este momento...',
      },
    ],
  },
];

// ---------- Briefing de Gestão de Redes Sociais ----------
// Igual ao do portal PHP: parte do de posicionamento, sem as perguntas exclusivas dele,
// e com as perguntas próprias de redes (concorrentes, faturamento e cores).

const SO_POSICIONAMENTO = new Set([
  'q7_profissao_especializacao',
  'q13_valores_conhecimento',
  'q20_contato_cliente',
  'q23_idade_profissao',
  'q25_sabe_o_que_quer',
  'q28_sonho_por_tras',
  'q32_o_que_reclamando',
  'q33_o_que_teme_evita',
  'q34_se_nao_resolver_agora',
  'q38_chegou_desconfiado',
  'q39_entende_motivo_nao_fechar',
  'q40_como_toma_decisoes',
  'q41_compara_preco_confianca',
  'q42_marcas_que_admira',
  'q43_consumo_conteudo',
  'q44_poder_aquisitivo',
  'q48_expressa_redes_sociais',
  'q51_clonar_cliente_ideal',
  'q52_olho_brilhar',
  'q53_renda_cliente_desejado',
  'q74_o_que_gostaria_transparecer',
  'q76_historia_motivacao',
  'q77_motivos_profissao_empresa',
]);

// Perguntas só do briefing de redes, inseridas logo depois da pergunta indicada.
// (as de cores vão depois da q72: a q73, link da identidade visual, passou para o briefing básico)
const EXTRAS_REDES: Record<string, BriefingQuestion[]> = {
  q61_uma_verdade_que_defende: [
    {
      id: 101,
      key: 'r1_tres_concorrentes',
      label: 'Cite 3 concorrentes diretos - Nome da marca e redes sociais',
      type: 'textarea',
      required: true,
      placeholder: '1. Marca — @instagram\n2. ...\n3. ...',
    },
  ],
  q70_elogio_frequente: [
    {
      id: 102,
      key: 'r2_faturamento_atual',
      label: 'Qual é o seu faturamento atual?',
      type: 'input',
      required: true,
    },
    {
      id: 103,
      key: 'r3_faturamento_desejado',
      label: 'Qual é o seu faturamento desejado?',
      type: 'input',
      required: true,
    },
  ],
  q72_gosta_da_id_visual: [
    {
      id: 104,
      key: 'r4_cores_nao_associar',
      label: 'Existe cores que você não quer que associem com a sua marca?',
      type: 'textarea',
      required: true,
    },
    {
      id: 105,
      key: 'r5_cores_que_gosta',
      label: 'E tem cores que goste que associe?',
      type: 'textarea',
      required: true,
    },
  ],
};

const BRIEFING_REDES_COMPLETO: BriefingSection[] = BRIEFING_POSICIONAMENTO_SECTIONS.map((sec) => ({
  ...sec,
  ...(sec.id === 'cliente_desejado'
    ? {
        title: 'Presente & Futuro da Marca',
        subtitle: 'A visão de crescimento e alinhamento de propósito',
        intro: 'Vamos pensar no presente e no futuro da sua marca.',
      }
    : {}),
  questions: sec.questions
    .filter((q) => !SO_POSICIONAMENTO.has(q.key))
    .flatMap((q) => [q, ...(EXTRAS_REDES[q.key] || [])]),
}))
  .filter((sec) => sec.questions.length > 0)
  .map((sec, i) => ({ ...sec, num: i + 1 }));

// ---------- Briefing básico ("Forms inicial") ----------
// Todo cliente preenche primeiro; depois vem o extenso do plano (posicionamento ou redes).

export const BRIEFING_BASICO_SECTIONS: BriefingSection[] = [
  {
    id: 'basico_empresa',
    num: 1,
    title: 'Sua Empresa',
    subtitle: 'Dados gerais e objetivos',
    intro:
      'Seja bem-vindo(a) à Vic Agência! ✨\nEste é o formulário inicial: com ele já conseguimos começar. Depois vem o briefing completo, do plano que você contratou.',
    questions: [
      { id: 1, key: 'b1_nome_marca', label: 'Nome da marca', type: 'input', required: true },
      { id: 2, key: 'b2_razao_social', label: 'Razão social', type: 'input' },
      { id: 3, key: 'b3_cnpj', label: 'CNPJ', type: 'input', placeholder: '00.000.000/0000-00' },
      { id: 4, key: 'b4_endereco', label: 'Endereço completo', type: 'textarea', placeholder: 'Rua, número, bairro, cidade, estado e CEP' },
      { id: 5, key: 'b5_horario', label: 'Horário de funcionamento', type: 'input', placeholder: 'Ex: seg. a sex., 8h às 18h; sáb., 8h às 12h' },
      {
        id: 6,
        key: 'b6_responsavel',
        label: 'Nome e contato do responsável pela empresa',
        type: 'input',
        required: true,
        placeholder: 'Nome, telefone e e-mail',
      },
      {
        id: 7,
        key: 'b7_links',
        label: 'Links das redes sociais e site',
        type: 'textarea',
        placeholder: 'Instagram, TikTok, Facebook, LinkedIn, site...',
      },
      {
        id: 8,
        key: 'b8_produtos_servicos',
        label: 'Quais são os principais produtos e/ou serviços da empresa?',
        type: 'textarea',
        required: true,
      },
      {
        id: 9,
        key: 'b9_necessidade',
        label: 'Qual é a principal necessidade da sua marca neste momento?',
        type: 'textarea',
        required: true,
      },
      {
        id: 10,
        key: 'b10_expectativa',
        label: 'O que você espera alcançar com o trabalho da Vic Agência?',
        type: 'textarea',
        required: true,
      },
    ],
  },
  {
    id: 'basico_arquivos',
    num: 2,
    title: 'Arquivos da Marca',
    subtitle: 'Identidade visual e materiais',
    questions: [
      {
        id: 11,
        key: 'b11_identidade_visual',
        label: 'Identidade visual',
        type: 'upload',
        help: 'Anexe os arquivos da sua identidade visual, incluindo logotipo, variações, manual de marca, fontes e elementos gráficos.',
      },
      {
        id: 12,
        key: 'b12_materiais',
        label: 'Materiais complementares (opcional)',
        type: 'upload',
        help: 'Compartilhe fotografias, vídeos, catálogos, apresentações e outros materiais que já possui.',
      },
    ],
  },
];

// Perguntas do extenso que passaram para o básico (não são feitas de novo).
const NO_BASICO = new Set([
  'q1_nome_completo',
  'q2_telefone',
  'q3_nome_empresa',
  'q4_cpf_cnpj',
  'q6_produtos_servicos',
  'q73_link_id_visual',
]);

/** Tira as perguntas que já estão no básico e renumera (seções e perguntas). */
const semOBasico = (secoes: BriefingSection[]): BriefingSection[] => {
  let n = 0;
  return secoes
    .map((sec) => ({ ...sec, questions: sec.questions.filter((q) => !NO_BASICO.has(q.key)) }))
    .filter((sec) => sec.questions.length > 0)
    .map((sec, i) => ({ ...sec, num: i + 1, questions: sec.questions.map((q) => ({ ...q, id: ++n })) }));
};

export const BRIEFING_REDES_SECTIONS: BriefingSection[] = semOBasico(BRIEFING_REDES_COMPLETO);
const BRIEFING_POSICIONAMENTO_EXTENSO: BriefingSection[] = semOBasico(BRIEFING_POSICIONAMENTO_SECTIONS);

export type TipoBriefing = 'basico' | 'posicionamento' | 'redes';

/** Seções do briefing: o básico ou o extenso do tipo contratado pelo cliente. */
export const getBriefingSections = (tipo?: TipoBriefing): BriefingSection[] =>
  tipo === 'basico' ? BRIEFING_BASICO_SECTIONS : tipo === 'posicionamento' ? BRIEFING_POSICIONAMENTO_EXTENSO : BRIEFING_REDES_SECTIONS;

/**
 * Para ler respostas: inclui as perguntas que saíram do extenso, para os briefings
 * respondidos antes da divisão continuarem mostrando tudo.
 */
export const getBriefingSectionsLeitura = (tipo?: TipoBriefing): BriefingSection[] =>
  tipo === 'basico' ? BRIEFING_BASICO_SECTIONS : tipo === 'posicionamento' ? BRIEFING_POSICIONAMENTO_SECTIONS : BRIEFING_REDES_COMPLETO;

/** Etapas da jornada que são briefing (preenchidas pelo cliente). */
export const PASSOS_BRIEFING = ['briefing_basico', 'briefing'] as const;
export type PassoBriefing = (typeof PASSOS_BRIEFING)[number];
export const ehPassoBriefing = (passo?: string): passo is PassoBriefing =>
  passo === 'briefing_basico' || passo === 'briefing';

// Clientes antigos podem ter etapas duplicadas: um briefing conta como enviado se qualquer cópia foi.
const passoConcluido = (etapas: Array<{ passo: string; status: string }>, passo: PassoBriefing) =>
  etapas.some((s) => s.passo === passo && s.status === 'concluido');

/** Qual briefing o cliente deve abrir agora: o básico enquanto não enviou, depois o extenso. */
export const proximoBriefing = (etapas: Array<{ passo: string; status: string }>): PassoBriefing =>
  etapas.some((s) => s.passo === 'briefing_basico') && !passoConcluido(etapas, 'briefing_basico') ? 'briefing_basico' : 'briefing';

/** Os briefings existentes do cliente já foram enviados/concluídos? */
export const briefingsConcluidos = (etapas: Array<{ passo: string; status: string }>): boolean => {
  const passos = PASSOS_BRIEFING.filter((p) => etapas.some((s) => s.passo === p));
  return passos.length > 0 && passos.every((p) => passoConcluido(etapas, p));
};

/** A resposta conta como preenchida? (texto não vazio ou ao menos uma opção marcada) */
export const isAnswered = (value: unknown): boolean =>
  Array.isArray(value) ? value.length > 0 : typeof value === 'string' && value.trim().length > 0;

/** Perguntas obrigatórias ainda sem resposta, com a seção de cada uma. */
export const missingRequired = (
  sections: BriefingSection[],
  respostas: Record<string, unknown>
): Array<{ sectionIdx: number; question: BriefingQuestion }> =>
  sections.flatMap((sec, sectionIdx) =>
    sec.questions.filter((q) => q.required && !isAnswered(respostas[q.key])).map((question) => ({ sectionIdx, question }))
  );
