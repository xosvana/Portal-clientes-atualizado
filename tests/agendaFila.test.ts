/** Testes da fila automática da Agenda (lógica pura, sem banco). */
import { describe, expect, it } from 'vitest';
import { encaixarFila, filaDeDemandas, minutosEstimados } from '../src/utils/agendaFila';
import type { Task } from '../src/types';

const demanda = (id: number, data: string, formato: Task['formato'], status: Task['status'] = 'design'): Task =>
  ({ id, cliente_id: 1, nome: `D${id}`, formato, status, data, origem: 'admin', slides: [], comentarios: [], criado_em: data }) as Task;

const exp = { inicio: '09:00', fim: '12:00', dias: [1, 2, 3, 4, 5] };
const SEG = '2026-11-16';
const TER = '2026-11-17';
const SAB = '2026-11-21';

describe('fila de demandas', () => {
  it('só entra o que está com a agência, em ordem de data', () => {
    const fila = filaDeDemandas([
      demanda(3, '2026-11-20', 'post'),
      demanda(1, '2026-11-18', 'story'),
      demanda(2, '2026-11-18', 'video', 'aprovacao_copy'),
      demanda(4, '2026-11-17', 'post', 'concluido'),
      demanda(5, '2026-11-19', 'carrossel', 'programar'),
    ]);
    expect(fila.map((t) => t.id)).toEqual([1, 5, 3]);
    expect(minutosEstimados(fila[1])).toBe(15);
  });

  it('encaixa em volta dos compromissos fixos e a partir de agora', () => {
    const fila = [demanda(1, SEG, 'post'), demanda(2, SEG, 'story')];
    const ocupado = (d: string) => (d === SEG ? [{ ini: 600, fim: 630 }] : []); // 10h–10h30
    const { encaixes } = encaixarFila(fila, [SEG, TER], ocupado, exp, { data: SEG, min: 9 * 60 + 7 });
    // agora 9h07 → começa 9h15; post (1h30) = 9h15–10h + 10h30–11h15; story (40 min) 11h15–11h55
    expect(encaixes.map((e) => [e.task.id, e.ini, e.fim, e.parte, e.partes])).toEqual([
      [1, 555, 600, 1, 2],
      [1, 630, 675, 2, 2],
      [2, 675, 715, 1, 1],
    ]);
  });

  it('tempos por formato e campanha = expediente inteiro', () => {
    expect(minutosEstimados(demanda(1, SEG, 'story'))).toBe(40);
    expect(minutosEstimados(demanda(1, SEG, 'post'))).toBe(90);
    expect(minutosEstimados(demanda(1, SEG, 'carrossel'))).toBe(120);
    expect(minutosEstimados(demanda(1, SEG, 'captacao'))).toBe(240);
    expect(minutosEstimados(demanda(1, SEG, 'campanha'), exp)).toBe(180);
    expect(minutosEstimados(demanda(1, SEG, 'video', 'copy'))).toBe(30);
  });

  it('pula fim de semana e dias passados; o que não cabe fica sem espaço', () => {
    const fila = [demanda(1, SEG, 'campanha'), demanda(2, SEG, 'campanha')];
    const { encaixes, semEspaco } = encaixarFila(fila, ['2026-11-15', SAB, TER], () => [], exp, { data: SEG, min: 0 });
    expect(encaixes.every((e) => e.data === TER)).toBe(true);
    expect(encaixes.filter((e) => e.task.id === 1)).toHaveLength(1);
    expect(semEspaco.map((t) => t.id)).toEqual([2]);
  });

  it('quando uma demanda sai da fila, as próximas sobem', () => {
    const a = demanda(1, SEG, 'post');
    const b = demanda(2, SEG, 'post');
    const antes = encaixarFila([a, b], [SEG], () => [], exp, { data: SEG, min: 540 }).encaixes;
    const depois = encaixarFila([b], [SEG], () => [], exp, { data: SEG, min: 540 }).encaixes;
    expect(antes.find((e) => e.task.id === 2)?.ini).toBe(630);
    expect(depois[0].ini).toBe(540);
  });
});
