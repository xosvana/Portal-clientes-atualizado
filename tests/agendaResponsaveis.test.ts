import { describe, expect, it } from 'vitest';
import { demandaEhDe, responsaveisDefinidos, filaDeDemandas, STATUS_NA_FILA } from '../src/utils/agendaFila';

const team = [
  { uid: 'bia', clientes_ids: [1] },
  { uid: 'giu', clientes_ids: [2] },
  { uid: 'gi', clientes_ids: [1, 2] },
];
const r = { audiovisual: ['gi'], copy: ['vic'], design: ['bia', 'giu'], programar: ['mel'] };

describe('quem recebe cada etapa na Agenda', () => {
  it('audiovisual e correção audiovisual vão para a Gi', () => {
    expect(demandaEhDe({ status: 'audiovisual', cliente_id: 1 }, 'gi', r, team)).toBe(true);
    expect(demandaEhDe({ status: 'correcao_audiovisual', cliente_id: 2 }, 'gi', r, team)).toBe(true);
    expect(demandaEhDe({ status: 'audiovisual', cliente_id: 1 }, 'vic', r, team)).toBe(false);
  });
  it('copy e correção copy vão para a Vic', () => {
    expect(demandaEhDe({ status: 'copy', cliente_id: 1 }, 'vic', r, team)).toBe(true);
    expect(demandaEhDe({ status: 'correcao_copy', cliente_id: 2 }, 'vic', r, team)).toBe(true);
  });
  it('design vai só para a designer vinculada ao cliente', () => {
    for (const status of ['design', 'em_andamento', 'correcao_design'] as const) {
      expect(demandaEhDe({ status, cliente_id: 1 }, 'bia', r, team)).toBe(true);
      expect(demandaEhDe({ status, cliente_id: 1 }, 'giu', r, team)).toBe(false);
      expect(demandaEhDe({ status, cliente_id: 2 }, 'giu', r, team)).toBe(true);
    }
  });
  it('cliente com as duas designers aparece para as duas', () => {
    const duas = [{ uid: 'bia', clientes_ids: [3] }, { uid: 'giu', clientes_ids: [3] }];
    expect(demandaEhDe({ status: 'design', cliente_id: 3 }, 'bia', r, duas)).toBe(true);
    expect(demandaEhDe({ status: 'design', cliente_id: 3 }, 'giu', r, duas)).toBe(true);
  });
  it('programar vai para a Mel; aprovações não vão para ninguém', () => {
    expect(demandaEhDe({ status: 'programar', cliente_id: 1 }, 'mel', r, team)).toBe(true);
    for (const uid of ['gi', 'vic', 'bia', 'giu', 'mel']) {
      expect(demandaEhDe({ status: 'aprovacao_copy', cliente_id: 1 }, uid, r, team)).toBe(false);
      expect(demandaEhDe({ status: 'aprovacao_final', cliente_id: 1 }, uid, r, team)).toBe(false);
    }
  });
  it('sem ninguém escolhido, a regra fica desligada', () => {
    expect(responsaveisDefinidos({})).toBe(false);
    expect(responsaveisDefinidos({ copy: [] })).toBe(false);
    expect(responsaveisDefinidos(r)).toBe(true);
  });
  it('correção audiovisual entra na fila', () => {
    expect(STATUS_NA_FILA).toContain('correcao_audiovisual');
    expect(filaDeDemandas([{ id: 1, status: 'correcao_audiovisual', data: '2026-11-20' } as never]).length).toBe(1);
  });
});
