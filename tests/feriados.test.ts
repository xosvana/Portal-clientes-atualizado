import { describe, expect, it } from 'vitest';
import { feriadoNacional, pascoa } from '../src/utils/feriados';
import { encaixarFila, EXPEDIENTE_PADRAO } from '../src/utils/agendaFila';
import type { Task } from '../src/types';

describe('feriados', () => {
  it('Páscoa e feriados móveis', () => {
    expect(pascoa(2026).toDateString()).toBe(new Date(2026, 3, 5).toDateString());
    expect(feriadoNacional('2026-04-03')).toBe('Sexta-feira Santa');
    expect(feriadoNacional('2026-02-16')).toBe('Carnaval');
    expect(feriadoNacional('2026-02-17')).toBe('Carnaval');
    expect(feriadoNacional('2026-06-04')).toBe('Corpus Christi');
    expect(feriadoNacional('2027-03-26')).toBe('Sexta-feira Santa');
  });
  it('feriados fixos, incluindo Consciência Negra', () => {
    expect(feriadoNacional('2026-11-20')).toBe('Consciência Negra');
    expect(feriadoNacional('2026-12-25')).toBe('Natal');
    expect(feriadoNacional('2026-11-19')).toBeUndefined();
  });
  it('a fila pula feriados e folgas', () => {
    const t = { id: 1, status: 'design', formato: 'post', data: '2026-11-19' } as Task;
    const datas = ['2026-11-20', '2026-11-23'];
    const { encaixes } = encaixarFila([t], datas, () => [], EXPEDIENTE_PADRAO, { data: '2026-11-20', min: 0 }, (d) => !!feriadoNacional(d));
    expect(encaixes.map((e) => e.data)).toEqual(['2026-11-23']);
    const comFolga = encaixarFila([t], datas, () => [], EXPEDIENTE_PADRAO, { data: '2026-11-20', min: 0 }, (d) => d === '2026-11-23');
    expect(comFolga.encaixes.map((e) => e.data)).toEqual(['2026-11-20']);
  });
});
