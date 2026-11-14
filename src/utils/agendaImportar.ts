import type { AgendaBloco, AgendaCategoria, AgendaTipo, Client } from '../types';

/**
 * Importar agenda: a pessoa cola uma lista (JSON) de compromissos, por exemplo uma semana montada
 * com o Claude, e cada item vira um compromisso fixo na agenda dela.
 *
 * Formato de cada item:
 *   { "data": "2026-11-16", "inicio": "09:00", "fim": "09:30", "titulo": "Cobrar Bia",
 *     "categoria": "cliente", "cliente": "Feelin", "tipo": "video", "quantidade": 3, "destaque": true }
 * Sem "inicio" = lembrete do dia. "cliente" é o nome do cliente no portal (sem diferenciar
 * maiúsculas e acentos); se não achar, o compromisso entra como pessoal com o nome no título.
 */

export type BlocoImportado = Omit<AgendaBloco, 'id' | 'dono_uid' | 'criado_por' | 'ts' | 'feito'>;

const CATEGORIAS: AgendaCategoria[] = ['cliente', 'pessoal', 'saude', 'pausa', 'folga'];
const TIPOS: AgendaTipo[] = ['video', 'design', 'site'];
const HORA = /^([01]?\d|2[0-3]):[0-5]\d$/;
const DATA = /^\d{4}-\d{2}-\d{2}$/;

const normalizar = (s: string) =>
  s
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]/g, '');
const hh = (s: string) => (s.length === 4 ? '0' + s : s);

export const acharCliente = (nome: string, clientes: Pick<Client, 'id' | 'nome_empresa'>[]): number | undefined => {
  const alvo = normalizar(nome);
  if (!alvo) return undefined;
  const exato = clientes.find((c) => normalizar(c.nome_empresa) === alvo);
  if (exato) return exato.id;
  const parecidos = clientes.filter((c) => normalizar(c.nome_empresa).includes(alvo) || alvo.includes(normalizar(c.nome_empresa)));
  return parecidos.length === 1 ? parecidos[0].id : undefined;
};

export interface ResultadoImportacao {
  blocos: BlocoImportado[];
  erros: string[];
  clientesNaoAchados: string[];
}

export const lerAgendaImportada = (texto: string, clientes: Pick<Client, 'id' | 'nome_empresa'>[]): ResultadoImportacao => {
  let dados: unknown;
  try {
    dados = JSON.parse(texto.trim());
  } catch {
    return { blocos: [], erros: ['O texto colado não está no formato esperado (JSON).'], clientesNaoAchados: [] };
  }
  const lista = Array.isArray(dados) ? dados : (dados as { blocos?: unknown })?.blocos;
  if (!Array.isArray(lista)) return { blocos: [], erros: ['Não encontrei a lista de compromissos.'], clientesNaoAchados: [] };

  const blocos: BlocoImportado[] = [];
  const erros: string[] = [];
  const naoAchados = new Set<string>();
  lista.forEach((bruto, i) => {
    const it = (bruto || {}) as Record<string, unknown>;
    const n = i + 1;
    const data = String(it.data ?? '');
    const titulo = String(it.titulo ?? '').trim();
    const inicio = it.inicio ? hh(String(it.inicio)) : undefined;
    const fim = it.fim ? hh(String(it.fim)) : undefined;
    if (!DATA.test(data)) return erros.push(`Item ${n}: data inválida.`);
    if (!titulo) return erros.push(`Item ${n}: falta o título.`);
    if (inicio && !HORA.test(inicio)) return erros.push(`Item ${n} (${titulo}): horário de início inválido.`);
    if (fim && (!HORA.test(fim) || !inicio || fim <= inicio)) return erros.push(`Item ${n} (${titulo}): horário de fim inválido.`);

    let categoria = (CATEGORIAS.includes(it.categoria as AgendaCategoria) ? it.categoria : 'pessoal') as AgendaCategoria;
    let cliente_id: number | undefined;
    let tituloFinal = titulo;
    if (categoria === 'cliente') {
      const nomeCliente = String(it.cliente ?? '').trim();
      cliente_id = acharCliente(nomeCliente, clientes);
      if (cliente_id === undefined) {
        if (nomeCliente) naoAchados.add(nomeCliente);
        categoria = 'pessoal';
        if (nomeCliente && !normalizar(titulo).includes(normalizar(nomeCliente))) tituloFinal = `${nomeCliente}: ${titulo}`;
      }
    }
    const tipo = TIPOS.includes(it.tipo as AgendaTipo) ? (it.tipo as AgendaTipo) : undefined;
    const qtd = Number(it.quantidade);
    const b: BlocoImportado = { data, titulo: tituloFinal, categoria, destaque: it.destaque === true };
    if (inicio) b.inicio = inicio;
    if (inicio && fim) b.fim = fim;
    if (cliente_id !== undefined) b.cliente_id = cliente_id;
    if (tipo) b.tipo = tipo;
    if (Number.isInteger(qtd) && qtd > 1) b.quantidade = qtd;
    blocos.push(b);
  });
  return { blocos, erros, clientesNaoAchados: [...naoAchados] };
};

/** Já existe na agenda (mesmo dia, horário e título)? Evita duplicar se colar duas vezes. */
export const chaveBloco = (b: Pick<AgendaBloco, 'data' | 'inicio' | 'titulo'>) => `${b.data}|${b.inicio || ''}|${normalizar(b.titulo)}`;
