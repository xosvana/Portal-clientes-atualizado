/**
 * Feriados nacionais do Brasil (fixos e móveis). A fila da Agenda não encaixa demandas nesses dias.
 * Carnaval e Corpus Christi são ponto facultativo, mas a agência folga: entram como feriado.
 * Feriado da cidade ou folga combinada: a pessoa marca na agenda um lembrete (sem horário) de Folga.
 */

const pad = (n: number) => String(n).padStart(2, '0');
const iso = (d: Date) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const somar = (d: Date, dias: number) => new Date(d.getFullYear(), d.getMonth(), d.getDate() + dias);

/** Domingo de Páscoa (algoritmo de Meeus/Jones/Butcher). */
export const pascoa = (ano: number): Date => {
  const a = ano % 19;
  const b = Math.floor(ano / 100);
  const c = ano % 100;
  const d = Math.floor(b / 4);
  const e = b % 4;
  const f = Math.floor((b + 8) / 25);
  const g = Math.floor((b - f + 1) / 3);
  const h = (19 * a + b - d - g + 15) % 30;
  const i = Math.floor(c / 4);
  const k = c % 4;
  const l = (32 + 2 * e + 2 * i - h - k) % 7;
  const m = Math.floor((a + 11 * h + 22 * l) / 451);
  const mes = Math.floor((h + l - 7 * m + 114) / 31);
  const dia = ((h + l - 7 * m + 114) % 31) + 1;
  return new Date(ano, mes - 1, dia);
};

const cache = new Map<number, Map<string, string>>();

/** Feriados de um ano: data (AAAA-MM-DD) → nome. */
export const feriadosDoAno = (ano: number): Map<string, string> => {
  const pronto = cache.get(ano);
  if (pronto) return pronto;
  const p = pascoa(ano);
  const lista: [string, string][] = [
    [`${ano}-01-01`, 'Confraternização Universal'],
    [iso(somar(p, -48)), 'Carnaval'],
    [iso(somar(p, -47)), 'Carnaval'],
    [iso(somar(p, -2)), 'Sexta-feira Santa'],
    [`${ano}-04-21`, 'Tiradentes'],
    [`${ano}-05-01`, 'Dia do Trabalho'],
    [iso(somar(p, 60)), 'Corpus Christi'],
    [`${ano}-09-07`, 'Independência'],
    [`${ano}-10-12`, 'Nossa Senhora Aparecida'],
    [`${ano}-11-02`, 'Finados'],
    [`${ano}-11-15`, 'Proclamação da República'],
    [`${ano}-11-20`, 'Consciência Negra'],
    [`${ano}-12-25`, 'Natal'],
  ];
  const mapa = new Map(lista);
  cache.set(ano, mapa);
  return mapa;
};

/** Nome do feriado nacional nessa data, ou undefined. */
export const feriadoNacional = (data: string): string | undefined => feriadosDoAno(Number(data.slice(0, 4))).get(data);
