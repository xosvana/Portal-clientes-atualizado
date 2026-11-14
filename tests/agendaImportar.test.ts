import { describe, expect, it } from 'vitest';
import { acharCliente, chaveBloco, lerAgendaImportada } from '../src/utils/agendaImportar';

const clientes = [
  { id: 1, nome_empresa: 'Feelin' },
  { id: 2, nome_empresa: 'Bruna Cosméticos' },
  { id: 3, nome_empresa: 'VIC Lab' },
  { id: 4, nome_empresa: 'Roça Rec' },
];

describe('importar agenda', () => {
  it('acha o cliente pelo nome, sem ligar para acento e maiúsculas', () => {
    expect(acharCliente('feelin', clientes)).toBe(1);
    expect(acharCliente('Bruna', clientes)).toBe(2);
    expect(acharCliente('vic lab', clientes)).toBe(3);
    expect(acharCliente('Roca Rec', clientes)).toBe(4);
    expect(acharCliente('CCBEU', clientes)).toBeUndefined();
  });
  it('lê compromissos, lembretes e campos opcionais', () => {
    const r = lerAgendaImportada(
      JSON.stringify([
        { data: '2026-11-16', inicio: '9:00', fim: '09:30', titulo: 'Cobrar Bia', categoria: 'cliente', cliente: 'Feelin', destaque: true },
        { data: '2026-11-17', inicio: '18:30', fim: '22:00', titulo: '7 stories da Bruna', categoria: 'cliente', cliente: 'Bruna', tipo: 'design', quantidade: 7 },
        { data: '2026-11-16', titulo: 'Lembrete: gata da Bruna', categoria: 'pessoal' },
      ]),
      clientes
    );
    expect(r.erros).toEqual([]);
    expect(r.blocos[0]).toEqual({ data: '2026-11-16', inicio: '09:00', fim: '09:30', titulo: 'Cobrar Bia', categoria: 'cliente', cliente_id: 1, destaque: true });
    expect(r.blocos[1]).toMatchObject({ cliente_id: 2, tipo: 'design', quantidade: 7 });
    expect(r.blocos[2]).toEqual({ data: '2026-11-16', titulo: 'Lembrete: gata da Bruna', categoria: 'pessoal', destaque: false });
    expect(Object.values(r.blocos[2]).includes(undefined)).toBe(false);
  });
  it('cliente que não existe vira pessoal e mantém o nome', () => {
    const r = lerAgendaImportada(JSON.stringify([{ data: '2026-11-19', inicio: '18:30', fim: '19:00', titulo: 'Jaqueta CCBEU: solução', categoria: 'cliente', cliente: 'CCBEU' }]), clientes);
    expect(r.blocos[0]).toMatchObject({ categoria: 'pessoal', titulo: 'Jaqueta CCBEU: solução' });
    expect(r.clientesNaoAchados).toEqual(['CCBEU']);
  });
  it('aponta erros sem travar o resto', () => {
    const r = lerAgendaImportada(JSON.stringify([{ data: '16/11', titulo: 'x' }, { data: '2026-11-16', inicio: '10:00', fim: '09:00', titulo: 'y' }, { data: '2026-11-16', titulo: 'ok' }]), clientes);
    expect(r.erros.length).toBe(2);
    expect(r.blocos.length).toBe(1);
    expect(lerAgendaImportada('isso não é json', clientes).erros.length).toBe(1);
  });
  it('reconhece o que já está na agenda', () => {
    expect(chaveBloco({ data: '2026-11-16', inicio: '09:00', titulo: 'Cobrar Bia' })).toBe(chaveBloco({ data: '2026-11-16', inicio: '09:00', titulo: 'cobrar bia' }));
  });
});
