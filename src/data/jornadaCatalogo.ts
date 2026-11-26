import { Client, JornadaStep } from '../types';

/**
 * Catálogo da jornada, igual ao do portal antigo (portal/inc/jornada.php):
 * Onboarding → Branding (conforme o plano) → Docs (lista livre de documentos).
 * As chaves (passo) são as mesmas do portal antigo, para os dados migrados se encaixarem.
 */
export interface EtapaCatalogo {
  sessao: 'onboarding' | 'branding';
  passo: string;
  nome: string;
  quem: 'agencia' | 'cliente';
}

const ONBOARDING: EtapaCatalogo[] = [
  { sessao: 'onboarding', passo: 'boas_vindas', nome: 'Boas-vindas', quem: 'agencia' },
  { sessao: 'onboarding', passo: 'briefing_basico', nome: 'Briefing Básico', quem: 'cliente' },
  { sessao: 'onboarding', passo: 'briefing', nome: 'Briefing Extenso', quem: 'cliente' },
  { sessao: 'onboarding', passo: 'integracao', nome: 'Integração', quem: 'agencia' },
  { sessao: 'onboarding', passo: 'diagnostico', nome: 'Diagnóstico', quem: 'agencia' },
  { sessao: 'onboarding', passo: 'pesquisa', nome: 'Pesquisa de Mercado', quem: 'agencia' },
  { sessao: 'onboarding', passo: 'benchmark', nome: 'Benchmark', quem: 'agencia' },
  { sessao: 'onboarding', passo: 'direcionamento', nome: 'Direcionamento de Marca', quem: 'agencia' },
  { sessao: 'onboarding', passo: 'keyvisual', nome: 'Key Visual', quem: 'agencia' },
];

const BRANDING: Record<string, EtapaCatalogo> = Object.fromEntries(
  (
    [
      ['plano_acao', 'Plano de Ação'],
      ['ativacao_marca', 'Ações de Ativação de Marca'],
      ['essencia', 'Essência de Marca'],
      ['naming', 'Naming'],
      ['expressao', 'Expressão de Marca'],
      ['idvisual', 'Id Visual + Direção Criativa'],
      ['experiencia', 'Experiência de Marca'],
      ['canais', 'Canais e Pontos de Contato'],
      ['ativacao', 'Ativação de Marca'],
      ['condutas', 'Boas Condutas'],
      ['brandbook', 'Brandbook'],
    ] as const
  ).map(([passo, nome]) => [passo, { sessao: 'branding', passo, nome, quem: 'agencia' } as EtapaCatalogo])
);

/** Quais passos de Branding cada plano tem. Start e Thunder não têm Branding. */
const BRANDING_POR_PLANO: Record<string, string[]> = {
  rocket: ['plano_acao', 'ativacao_marca'],
  branding: ['essencia', 'naming', 'expressao', 'idvisual', 'experiencia', 'canais', 'ativacao', 'condutas', 'brandbook'],
  personalizado: ['essencia', 'naming', 'expressao', 'idvisual', 'experiencia', 'canais', 'ativacao', 'condutas', 'brandbook'],
};

/** Etapas (Onboarding + Branding) que valem para um plano, na ordem. */
export const etapasDoPlano = (plano?: Client['plano'] | string): EtapaCatalogo[] => [
  ...ONBOARDING,
  ...(BRANDING_POR_PLANO[plano || ''] || []).map((p) => BRANDING[p]),
];

const ORDEM_GERAL: string[] = [...ONBOARDING.map((e) => e.passo), ...Object.keys(BRANDING)];

export interface ResumoJornada {
  onboarding: { feitas: number; total: number };
  branding: { feitas: number; total: number };
  arquivosDocs: number;
  /** Próxima etapa (do plano) ainda não concluída. */
  etapaAtual?: string;
  /** Documento dessa etapa no banco (para concluí-la direto da lista). */
  etapaAtualId?: number;
  /** De quem é a vez: briefing pendente → cliente; etapas pendentes → VIC; senão, concluída. */
  vez: 'cliente' | 'vic' | 'concluida';
}

/**
 * Resumo da jornada de um cliente pelas etapas do plano. Cada passo conta uma vez, mesmo
 * que existam cópias duplicadas no banco (concluído se qualquer cópia estiver concluída).
 */
export const resumoJornada = (cliente: Client, etapas: JornadaStep[]): ResumoJornada => {
  const doCliente = etapas.filter((s) => s.cliente_id === cliente.id);
  const concluido = (sessao: string, passo: string) =>
    doCliente.some((s) => s.sessao === sessao && s.passo === passo && s.status === 'concluido');
  const existe = (sessao: string, passo: string) => doCliente.some((s) => s.sessao === sessao && s.passo === passo);
  const plano = etapasDoPlano(cliente.plano).filter((e) => existe(e.sessao, e.passo));
  const contar = (sessao: 'onboarding' | 'branding') => {
    const lista = plano.filter((e) => e.sessao === sessao);
    return { feitas: lista.filter((e) => concluido(e.sessao, e.passo)).length, total: lista.length };
  };
  const pendente = plano.find((e) => !concluido(e.sessao, e.passo));
  const briefingPendente = plano.some(
    (e) => (e.passo === 'briefing' || e.passo === 'briefing_basico') && !concluido(e.sessao, e.passo)
  );
  return {
    onboarding: contar('onboarding'),
    branding: contar('branding'),
    arquivosDocs: doCliente.filter((s) => s.sessao === 'docs').reduce((n, s) => n + (s.arquivos?.length || 0), 0),
    etapaAtual: pendente?.nome,
    etapaAtualId: pendente
      ? (
          doCliente.find((s) => s.sessao === pendente.sessao && s.passo === pendente.passo && s.status === 'andamento') ||
          doCliente.find((s) => s.sessao === pendente.sessao && s.passo === pendente.passo)
        )?.id
      : undefined,
    vez: briefingPendente ? 'cliente' : pendente ? 'vic' : 'concluida',
  };
};

/** Posição da etapa para ordenar: Onboarding, depois Branding, depois Docs (por id). */
export const ordemEtapa = (s: Pick<JornadaStep, 'sessao' | 'passo' | 'id'>): number => {
  const sessao = s.sessao === 'onboarding' ? 0 : s.sessao === 'branding' ? 1 : 2;
  const i = ORDEM_GERAL.indexOf(s.passo);
  return sessao * 1e15 + (i >= 0 ? i * 1e13 : 5e14) + (s.sessao === 'docs' || i < 0 ? s.id : 0);
};

export const ordenarEtapas = <T extends Pick<JornadaStep, 'sessao' | 'passo' | 'id'>>(lista: T[]): T[] =>
  [...lista].sort((a, b) => ordemEtapa(a) - ordemEtapa(b));

/** Nome padrão de uma etapa do catálogo (para etapas criadas agora). */
export const nomeEtapa = (passo: string): string =>
  ONBOARDING.find((e) => e.passo === passo)?.nome || BRANDING[passo]?.nome || passo;

/**
 * Etapas que faltam no banco para um cliente (as do plano que ainda não existem),
 * prontas para gravar. ids únicos a partir de "base" (ex.: Date.now()).
 */
export const etapasFaltando = (cliente: Client, existentes: JornadaStep[], base: number): JornadaStep[] => {
  const doCliente = existentes.filter((s) => s.cliente_id === cliente.id);
  const tem = new Set(doCliente.map((s) => `${s.sessao}/${s.passo}`));
  // Cliente que já enviou o briefing (antes da divisão em básico e extenso) ou já foi liberado
  // não precisa do básico: a etapa nasce concluída (aparece como dispensada).
  const extensoJaEnviado =
    cliente.liberado || doCliente.some((s) => s.passo === 'briefing' && s.status === 'concluido');
  const faltam: JornadaStep[] = etapasDoPlano(cliente.plano)
    .filter((e) => !tem.has(`${e.sessao}/${e.passo}`))
    .map((e, i) => ({
      id: base + i,
      cliente_id: cliente.id,
      sessao: e.sessao,
      passo: e.passo,
      titulo: e.nome,
      // O básico fica disponível na hora; o extenso, assim que a agência define o tipo (como no portal antigo).
      status:
        e.passo === 'briefing_basico'
          ? extensoJaEnviado
            ? 'concluido'
            : 'andamento'
          : e.passo === 'briefing' && cliente.briefing_tipo
          ? 'andamento'
          : 'pendente',
      arquivos: [],
    }));
  // Docs é uma lista livre, mas a aba precisa de ao menos um item para receber arquivos.
  const temDocs = existentes.some((s) => s.cliente_id === cliente.id && s.sessao === 'docs');
  if (!temDocs) {
    faltam.push({
      id: base + faltam.length,
      cliente_id: cliente.id,
      sessao: 'docs',
      passo: 'doc',
      titulo: 'Documentos',
      status: 'concluido',
      arquivos: [],
    });
  }
  return faltam;
};
