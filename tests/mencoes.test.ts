import { describe, it, expect } from 'vitest';
import { mencoesNoTexto } from '../src/components/CampoMencao';
import type { Mencao } from '../src/types';

const gi: Mencao = { uid: 'gi', nome: 'Gi', tipo: 'admin' };
const giulianna: Mencao = { uid: 'giu', nome: 'Giulianna', tipo: 'equipe' };
const ana: Mencao = { uid: 'ana', nome: 'Ana Maria', tipo: 'cliente' };
const pessoas = [gi, giulianna, ana];
const uids = (texto: string) => mencoesNoTexto(texto, pessoas).map((m) => m.uid);

describe('mencoesNoTexto', () => {
  it('marcar @Giulianna não marca a Gi', () => {
    expect(uids('@Giulianna pode usar o primeiro design')).toEqual(['giu']);
  });
  it('marcar @Gi marca só a Gi', () => {
    expect(uids('@Gi faz esse')).toEqual(['gi']);
    expect(uids('o que o cliente escreveu é o material? @Gi')).toEqual(['gi']);
    expect(uids('@Gi, pode ver?')).toEqual(['gi']);
  });
  it('as duas marcadas no mesmo comentário', () => {
    expect(uids('@Gi e @Giulianna, olhem isso')).toEqual(['gi', 'giu']);
  });
  it('nome com espaço e sem acento/maiúscula', () => {
    expect(uids('@ana maria tudo certo?')).toEqual(['ana']);
  });
  it('sem @ não marca ninguém', () => {
    expect(uids('Gi e Giulianna')).toEqual([]);
  });
});
