/**
 * Testes das regras do Firestore (firestore.rules).
 * Rodam contra o emulador local: `npm run test:rules`.
 */
import { readFileSync } from 'node:fs';
import { afterAll, beforeAll, beforeEach, describe, it } from 'vitest';
import {
  assertFails,
  assertSucceeds,
  initializeTestEnvironment,
  RulesTestEnvironment,
} from '@firebase/rules-unit-testing';
import {
  arrayUnion,
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  query,
  setDoc,
  updateDoc,
  where,
} from 'firebase/firestore';

let env: RulesTestEnvironment;

const BOOTSTRAP_EMAIL = 'admin@portal.agenciavic.com.br';

const comentario = (autor_tipo: string, publico: boolean) => ({
  id: `c_${Math.random()}`,
  autor_tipo,
  autor_nome: 'Teste',
  texto: 'Oi',
  criado_em: '2026-10-02',
  publico,
});

beforeAll(async () => {
  env = await initializeTestEnvironment({
    projectId: 'demo-portal-vic',
    firestore: {
      rules: readFileSync(process.env.RULES_FILE ?? 'firestore.rules', 'utf8'),
      host: '127.0.0.1',
      port: 8080,
    },
  });
});

afterAll(async () => {
  await env.cleanup();
});

beforeEach(async () => {
  await env.clearFirestore();
  await env.withSecurityRulesDisabled(async (ctx) => {
    const db = ctx.firestore();
    await setDoc(doc(db, 'users/u-admin'), { usuario: 'admin', nome: 'Admin', role: 'admin', ativo: true });
    await setDoc(doc(db, 'users/u-admin-off'), { usuario: 'velho', nome: 'Ex', role: 'admin', ativo: false });
    await setDoc(doc(db, 'users/u-equipe'), { usuario: 'bia', nome: 'Bia', role: 'equipe', equipe_id: 2, ativo: true });
    await setDoc(doc(db, 'users/u-c1'), { usuario: 'ribeirao', nome: 'Ribeirão', role: 'cliente', cliente_id: 1, ativo: true });
    await setDoc(doc(db, 'users/u-c2'), { usuario: 'torc', nome: 'TORC', role: 'cliente', cliente_id: 2, ativo: true });
    await setDoc(doc(db, 'users/u-c3'), { usuario: 'aura', nome: 'Aura', role: 'cliente', cliente_id: 3, ativo: true });

    await setDoc(doc(db, 'clients/1'), { id: 1, nome_empresa: 'Ribeirão', liberado: true });
    await setDoc(doc(db, 'clients/2'), { id: 2, nome_empresa: 'TORC', liberado: true });
    await setDoc(doc(db, 'clients/3'), { id: 3, nome_empresa: 'Aura', liberado: false });

    await setDoc(doc(db, 'tasks/101'), {
      id: 101, cliente_id: 1, nome: 'Post 1', status: 'aprovacao_copy', origem: 'admin',
      comentarios: [comentario('admin', false)],
    });
    await setDoc(doc(db, 'tasks/102'), {
      id: 102, cliente_id: 1, nome: 'Post 2', status: 'aprovacao_final', origem: 'admin', comentarios: [],
    });
    await setDoc(doc(db, 'tasks/103'), {
      id: 103, cliente_id: 1, nome: 'Ideia interna', status: 'banco_de_ideias', origem: 'admin', comentarios: [],
    });
    await setDoc(doc(db, 'tasks/201'), {
      id: 201, cliente_id: 2, nome: 'Post TORC', status: 'design', origem: 'admin', comentarios: [],
    });

    await setDoc(doc(db, 'jornada/101'), { id: 101, cliente_id: 1, passo: 'briefing', status: 'andamento' });
    await setDoc(doc(db, 'jornada/102'), { id: 102, cliente_id: 1, passo: 'reuniao', status: 'pendente' });
    await setDoc(doc(db, 'jornada/103'), { id: 103, cliente_id: 1, passo: 'briefing', status: 'concluido' });
    await setDoc(doc(db, 'jornada/104'), { id: 104, cliente_id: 1, passo: 'briefing_basico', status: 'andamento' });
    await setDoc(doc(db, 'jornada/105'), { id: 105, cliente_id: 1, passo: 'briefing_basico', status: 'concluido' });
    await setDoc(doc(db, 'jornada/201'), { id: 201, cliente_id: 2, passo: 'briefing_basico', status: 'andamento' });
    await setDoc(doc(db, 'jornada_arquivos/ja1'), { id: 'ja1', stepId: 104, cliente_id: 1, nome: 'logo.png', url: 'data:x', publico: true, autor_uid: 'u-c1' });
    await setDoc(doc(db, 'jornada_arquivos/ja2'), { id: 'ja2', stepId: 104, cliente_id: 1, nome: 'da agência', url: 'data:x', publico: true, autor_uid: 'u-admin' });
    await setDoc(doc(db, 'jornada_arquivos/ja3'), { id: 'ja3', stepId: 105, cliente_id: 1, nome: 'enviado', url: 'data:x', publico: true, autor_uid: 'u-c1' });

    await setDoc(doc(db, 'notifications/n1'), { id: 'n1', title: 'Para cliente 1', targetRoles: ['cliente', 'admin'], targetClientId: 1 });
    await setDoc(doc(db, 'notifications/n2'), { id: 'n2', title: 'Interna', targetRoles: ['admin', 'equipe'], targetClientId: 1 });
    await setDoc(doc(db, 'notifications/n3'), { id: 'n3', title: 'Interna TORC', targetRoles: ['admin', 'equipe'], targetClientId: 2 });

    await setDoc(doc(db, 'config/status'), { cores: { design: '#ff0088' }, nomes: {} });
    await setDoc(doc(db, 'calendarios/1'), { id: 1, cliente_id: 1, nome: 'Institucional', ordem: 1 });
    await setDoc(doc(db, 'calendarios/2'), { id: 2, cliente_id: 2, nome: 'TORC', ordem: 1 });

    // Bia (equipe 2) cuida só do cliente 1.
    await setDoc(doc(db, 'team/2'), { id: 2, nome: 'Bia', clientes_ids: [1] });

    await setDoc(doc(db, 'comentarios_internos/ci1'), { id: 'ci1', taskId: 101, cliente_id: 1, publico: false, autor_uid: 'u-equipe', texto: 'interno' });
    await setDoc(doc(db, 'comentarios_internos/ci2'), { id: 'ci2', taskId: 201, cliente_id: 2, publico: false, autor_uid: 'u-admin', texto: 'interno TORC' });

    await setDoc(doc(db, 'jornada_arquivos/f1'), { id: 'f1', stepId: 101, cliente_id: 1, publico: true, nome: 'Manual.pdf' });
    await setDoc(doc(db, 'jornada_arquivos/f2'), { id: 'f2', stepId: 101, cliente_id: 1, publico: false, nome: 'Custos internos.pdf' });

    await setDoc(doc(db, 'internal_tasks/it1'), { id: 1, equipe_id: 2, titulo: 'Da Bia', status: 'pendente' });
    await setDoc(doc(db, 'internal_tasks/it2'), { id: 2, equipe_id: 3, titulo: 'De outra pessoa', status: 'pendente' });

    await setDoc(doc(db, 'goals/g1'), { id: 1, cliente_id: 1, texto: 'Meta do cliente 1', feito: false });
    await setDoc(doc(db, 'goals/g2'), { id: 2, equipe_id: 2, texto: 'Meta da Bia', feito: false });
    await setDoc(doc(db, 'goals/g3'), { id: 3, cliente_id: 2, texto: 'Meta da TORC', feito: false });
  });
});

const as = (uid: string, email?: string) =>
  env.authenticatedContext(uid, email ? { email } : {}).firestore();
const anon = () => env.unauthenticatedContext().firestore();

describe('visitante sem login', () => {
  it('não lê nada', async () => {
    await assertFails(getDoc(doc(anon(), 'clients/1')));
    await assertFails(getDoc(doc(anon(), 'tasks/101')));
    await assertFails(getDoc(doc(anon(), 'users/u-admin')));
    await assertFails(getDocs(collection(anon(), 'tasks')));
  });
  it('não escreve nada', async () => {
    await assertFails(setDoc(doc(anon(), 'clients/9'), { id: 9 }));
    await assertFails(setDoc(doc(anon(), 'users/x'), { role: 'admin' }));
  });
});

describe('login sem perfil', () => {
  it('conta autenticada sem perfil não lê dados', async () => {
    await assertFails(getDoc(doc(as('u-sem-perfil'), 'tasks/101')));
  });
  it('não consegue se promover a admin', async () => {
    await assertFails(setDoc(doc(as('u-x', 'qualquer@portal.agenciavic.com.br'), 'users/u-x'), { role: 'admin' }));
  });
  it('conta de primeiro acesso cria o próprio perfil de admin', async () => {
    await assertSucceeds(setDoc(doc(as('u-boot', BOOTSTRAP_EMAIL), 'users/u-boot'), { role: 'admin', usuario: 'admin', nome: 'Admin', ativo: true }));
  });
  it('conta de primeiro acesso não cria perfil de outra pessoa', async () => {
    await assertFails(setDoc(doc(as('u-boot', BOOTSTRAP_EMAIL), 'users/outro'), { role: 'admin' }));
  });
});

describe('cliente', () => {
  it('lê o próprio cliente, perfil e demandas', async () => {
    const db = as('u-c1');
    await assertSucceeds(getDoc(doc(db, 'clients/1')));
    await assertSucceeds(getDoc(doc(db, 'users/u-c1')));
    await assertSucceeds(getDoc(doc(db, 'tasks/101')));
    // A consulta do cliente precisa excluir o Banco de Ideias (é assim que o app pede).
    await assertSucceeds(
      getDocs(query(collection(db, 'tasks'), where('cliente_id', '==', 1), where('status', '!=', 'banco_de_ideias')))
    );
  });
  it('não lê o Banco de Ideias (nem pedindo direto)', async () => {
    const db = as('u-c1');
    await assertFails(getDoc(doc(db, 'tasks/103')));
    await assertFails(getDocs(query(collection(db, 'tasks'), where('cliente_id', '==', 1))));
  });
  it('não lê a lista da equipe', async () => {
    await assertFails(getDoc(doc(as('u-c1'), 'team/2')));
    await assertFails(getDocs(collection(as('u-c1'), 'team')));
  });
  it('comenta com imagem anexada', async () => {
    await assertSucceeds(
      updateDoc(doc(as('u-c1'), 'tasks/102'), {
        comentarios: arrayUnion({ ...comentario('cliente', true), imagem: 'data:image/jpeg;base64,AAAA' }),
      })
    );
  });
  it('não lê dados de outro cliente', async () => {
    const db = as('u-c1');
    await assertFails(getDoc(doc(db, 'clients/2')));
    await assertFails(getDoc(doc(db, 'tasks/201')));
    await assertFails(getDoc(doc(db, 'users/u-c2')));
    await assertFails(getDocs(collection(db, 'tasks')));
    await assertFails(getDocs(query(collection(db, 'tasks'), where('cliente_id', '==', 2))));
    await assertFails(getDocs(collection(db, 'users')));
  });
  it('não altera o próprio cadastro (ex.: se liberar)', async () => {
    await assertFails(updateDoc(doc(as('u-c3'), 'clients/3'), { liberado: true }));
  });
  it('aprova copy (vai para design) e final (vai para programar)', async () => {
    const db = as('u-c1');
    await assertSucceeds(updateDoc(doc(db, 'tasks/101'), { status: 'design' }));
    await assertSucceeds(updateDoc(doc(db, 'tasks/102'), { status: 'programar' }));
  });
  it('ao aprovar, grava desde quando está no status novo', async () => {
    await assertSucceeds(updateDoc(doc(as('u-c1'), 'tasks/101'), { status: 'design', status_desde: Date.now() }));
    await assertSucceeds(updateDoc(doc(as('u-equipe'), 'tasks/102'), { status: 'programar', status_desde: Date.now() }));
  });
  it('pede ajustes com comentário público', async () => {
    await assertSucceeds(
      updateDoc(doc(as('u-c1'), 'tasks/101'), {
        status: 'correcao_copy',
        comentarios: arrayUnion(comentario('cliente', true)),
      })
    );
  });
  it('comenta numa demanda que ainda não tem comentários', async () => {
    await assertSucceeds(
      updateDoc(doc(as('u-c1'), 'tasks/102'), { comentarios: arrayUnion(comentario('cliente', true)) })
    );
  });
  it('não pula etapas nem mexe no conteúdo', async () => {
    const db = as('u-c1');
    await assertFails(updateDoc(doc(db, 'tasks/101'), { status: 'programado' }));
    await assertFails(updateDoc(doc(db, 'tasks/101'), { nome: 'Mudei' }));
    await assertFails(updateDoc(doc(db, 'tasks/201'), { status: 'programar' }));
  });
  it('não grava comentário interno, nem se passa pela agência, nem apaga comentários', async () => {
    const db = as('u-c1');
    await assertFails(updateDoc(doc(db, 'tasks/101'), { comentarios: arrayUnion(comentario('cliente', false)) }));
    await assertFails(updateDoc(doc(db, 'tasks/101'), { comentarios: arrayUnion(comentario('admin', true)) }));
    await assertFails(updateDoc(doc(db, 'tasks/101'), { comentarios: [] }));
  });
  it('faz solicitação só para si e só se estiver liberado', async () => {
    const pedido = (cliente_id: number, id: number) => ({
      id, cliente_id, nome: 'Pedido', status: 'tarefa', origem: 'cliente', comentarios: [],
    });
    await assertSucceeds(setDoc(doc(as('u-c1'), 'tasks/900'), pedido(1, 900)));
    await assertSucceeds(setDoc(doc(as('u-c1'), 'requests/900'), pedido(1, 900)));
    await assertFails(setDoc(doc(as('u-c1'), 'tasks/901'), pedido(2, 901)));
    await assertFails(setDoc(doc(as('u-c1'), 'tasks/902'), { ...pedido(1, 902), status: 'programado' }));
    await assertFails(setDoc(doc(as('u-c3'), 'tasks/903'), pedido(3, 903)));
  });
  it('não exclui demanda', async () => {
    await assertFails(deleteDoc(doc(as('u-c1'), 'tasks/101')));
  });
  it('preenche o briefing até enviar; depois fica travado', async () => {
    const db = as('u-c1');
    await assertSucceeds(updateDoc(doc(db, 'jornada/101'), { briefing_respostas: { a: '1' }, briefing_rascunho: true, status: 'andamento' }));
    await assertSucceeds(updateDoc(doc(db, 'jornada/101'), { briefing_respostas: { a: '2' }, briefing_rascunho: false, status: 'concluido' }));
    await assertFails(updateDoc(doc(db, 'jornada/103'), { briefing_respostas: { a: 'x' }, status: 'andamento' }));
    await assertFails(updateDoc(doc(db, 'jornada/102'), { status: 'concluido' }));
  });
  it('preenche o briefing básico até enviar; depois fica travado', async () => {
    const db = as('u-c1');
    await assertSucceeds(updateDoc(doc(db, 'jornada/104'), { briefing_respostas: { b1_nome_marca: 'X' }, briefing_rascunho: true, status: 'andamento' }));
    await assertFails(updateDoc(doc(db, 'jornada/105'), { briefing_respostas: { b1_nome_marca: 'Y' }, status: 'andamento' }));
    await assertFails(updateDoc(doc(db, 'jornada/201'), { briefing_respostas: { b1_nome_marca: 'Z' }, status: 'andamento' }));
  });
  it('anexa e apaga os próprios arquivos do briefing enquanto não envia', async () => {
    const db = as('u-c1');
    const arq = (id: string, stepId: number, extra: Record<string, unknown> = {}) => ({
      id, stepId, cliente_id: 1, nome: 'logo.png', url: 'data:image/png;base64,AA', publico: true, autor_uid: 'u-c1', ...extra,
    });
    await assertSucceeds(setDoc(doc(db, 'jornada_arquivos/n1'), arq('n1', 104)));
    await assertFails(setDoc(doc(db, 'jornada_arquivos/n2'), arq('n2', 105))); // briefing já enviado
    await assertFails(setDoc(doc(db, 'jornada_arquivos/n3'), arq('n3', 102))); // etapa que não é briefing
    await assertFails(setDoc(doc(db, 'jornada_arquivos/n4'), arq('n4', 104, { publico: false })));
    await assertFails(setDoc(doc(db, 'jornada_arquivos/n5'), arq('n5', 104, { autor_uid: 'u-admin' })));
    await assertFails(setDoc(doc(db, 'jornada_arquivos/n6'), arq('n6', 201, { cliente_id: 2 }))); // de outro cliente
    await assertFails(setDoc(doc(as('u-c2'), 'jornada_arquivos/n7'), arq('n7', 104, { cliente_id: 2, autor_uid: 'u-c2' })));
    await assertSucceeds(deleteDoc(doc(db, 'jornada_arquivos/ja1')));
    await assertFails(deleteDoc(doc(db, 'jornada_arquivos/ja2'))); // enviado pela agência
    await assertFails(deleteDoc(doc(db, 'jornada_arquivos/ja3'))); // briefing já enviado
    await assertFails(updateDoc(doc(db, 'jornada_arquivos/ja2'), { nome: 'outro' }));
  });
  it('vê só as notificações dele e só marca como lida', async () => {
    const db = as('u-c1');
    await assertSucceeds(getDoc(doc(db, 'notifications/n1')));
    await assertFails(getDoc(doc(db, 'notifications/n2')));
    await assertSucceeds(updateDoc(doc(db, 'notifications/n1'), { readBy: arrayUnion('u-c1') }));
    await assertFails(updateDoc(doc(db, 'notifications/n1'), { title: 'Alterado' }));
    await assertFails(deleteDoc(doc(db, 'notifications/n1')));
  });
  it('registra auditoria só como cliente e não lê o log', async () => {
    const db = as('u-c1');
    await assertSucceeds(setDoc(doc(db, 'audit_logs/l1'), { clientId: 1, actorRole: 'cliente', action: 'approval' }));
    await assertFails(setDoc(doc(db, 'audit_logs/l2'), { clientId: 1, actorRole: 'admin', action: 'approval' }));
    await assertFails(setDoc(doc(db, 'audit_logs/l3'), { clientId: 2, actorRole: 'cliente', action: 'approval' }));
    await assertFails(getDoc(doc(db, 'audit_logs/l1')));
  });
});

describe('equipe', () => {
  it('lê e trabalha só nos clientes vinculados', async () => {
    const db = as('u-equipe');
    await assertSucceeds(getDoc(doc(db, 'clients/1')));
    await assertSucceeds(getDocs(query(collection(db, 'tasks'), where('cliente_id', 'in', [1]))));
    await assertSucceeds(updateDoc(doc(db, 'tasks/101'), { status: 'design', link_drive: 'https://drive' }));
    await assertFails(getDoc(doc(db, 'clients/2')));
    await assertFails(getDoc(doc(db, 'tasks/201')));
    await assertFails(getDocs(collection(db, 'tasks')));
    await assertFails(getDocs(query(collection(db, 'tasks'), where('cliente_id', 'in', [1, 2]))));
    await assertFails(updateDoc(doc(db, 'tasks/201'), { status: 'aprovacao_final' }));
  });
  it('não muda conteúdo, não exclui, não mexe em clientes nem cria contas', async () => {
    const db = as('u-equipe');
    await assertFails(updateDoc(doc(db, 'tasks/101'), { nome: 'Outro nome' }));
    await assertFails(deleteDoc(doc(db, 'tasks/101')));
    await assertFails(updateDoc(doc(db, 'clients/1'), { etapa_workflow: 'captacao' }));
    await assertFails(setDoc(doc(db, 'users/novo'), { role: 'admin' }));
    await assertFails(updateDoc(doc(db, 'users/u-equipe'), { role: 'admin' }));
  });
  it('comentário na demanda tem que ser público; o interno vai para a coleção separada', async () => {
    const db = as('u-equipe');
    await assertSucceeds(updateDoc(doc(db, 'tasks/101'), { comentarios: arrayUnion(comentario('equipe', true)) }));
    await assertFails(updateDoc(doc(db, 'tasks/101'), { comentarios: arrayUnion(comentario('equipe', false)) }));
    await assertSucceeds(
      setDoc(doc(db, 'comentarios_internos/novo'), { taskId: 101, cliente_id: 1, publico: false, autor_uid: 'u-equipe', texto: 'x' })
    );
    await assertFails(
      setDoc(doc(db, 'comentarios_internos/outro'), { taskId: 201, cliente_id: 2, publico: false, autor_uid: 'u-equipe', texto: 'x' })
    );
    await assertSucceeds(getDoc(doc(db, 'comentarios_internos/ci1')));
    await assertFails(getDoc(doc(db, 'comentarios_internos/ci2')));
    await assertSucceeds(deleteDoc(doc(db, 'comentarios_internos/ci1')));
  });
  it('vê só as próprias demandas internas e metas', async () => {
    const db = as('u-equipe');
    await assertSucceeds(getDoc(doc(db, 'internal_tasks/it1')));
    await assertFails(getDoc(doc(db, 'internal_tasks/it2')));
    await assertSucceeds(updateDoc(doc(db, 'internal_tasks/it1'), { status: 'fazendo' }));
    await assertFails(updateDoc(doc(db, 'internal_tasks/it1'), { titulo: 'Mudei' }));
    await assertSucceeds(getDoc(doc(db, 'goals/g1')));
    await assertSucceeds(getDoc(doc(db, 'goals/g2')));
    await assertFails(getDoc(doc(db, 'goals/g3')));
    await assertSucceeds(updateDoc(doc(db, 'goals/g2'), { feito: true }));
    await assertFails(setDoc(doc(db, 'goals/nova'), { id: 9, equipe_id: 2, texto: 'x' }));
  });
  it('lê os nomes/cores dos status e os calendários dos seus clientes, sem alterar', async () => {
    const db = as('u-equipe');
    await assertSucceeds(getDoc(doc(db, 'config/status')));
    await assertFails(setDoc(doc(db, 'config/status'), { cores: {} }));
    await assertSucceeds(getDoc(doc(db, 'calendarios/1')));
    await assertFails(getDoc(doc(db, 'calendarios/2')));
    await assertFails(setDoc(doc(db, 'calendarios/9'), { id: 9, cliente_id: 1, nome: 'X' }));
    await assertFails(updateDoc(doc(db, 'tasks/101'), { calendarios: [1] }));
  });
  it('lê a lista da equipe; na jornada não troca a etapa de cliente', async () => {
    const db = as('u-equipe');
    await assertSucceeds(getDoc(doc(db, 'team/2')));
    await assertSucceeds(updateDoc(doc(db, 'jornada/102'), { status: 'andamento' }));
    await assertFails(updateDoc(doc(db, 'jornada/102'), { cliente_id: 2 }));
  });
  it('notificações só dos clientes vinculados', async () => {
    const db = as('u-equipe');
    await assertSucceeds(getDoc(doc(db, 'notifications/n2')));
    await assertFails(getDoc(doc(db, 'notifications/n3')));
  });
});

describe('comentários da jornada', () => {
  const novo = (uid: string, autor_tipo: string, cliente_id = 1) => ({
    id: 'x', stepId: 101, cliente_id, autor_uid: uid, autor_tipo, texto: 'oi', publico: true,
  });
  it('cliente e equipe do cliente comentam; ninguém se passa por outro', async () => {
    await assertSucceeds(setDoc(doc(as('u-c1'), 'jornada_comentarios/a'), novo('u-c1', 'cliente')));
    await assertSucceeds(setDoc(doc(as('u-equipe'), 'jornada_comentarios/b'), novo('u-equipe', 'equipe')));
    await assertFails(setDoc(doc(as('u-c1'), 'jornada_comentarios/c'), novo('u-equipe', 'equipe')));
    await assertFails(setDoc(doc(as('u-c1'), 'jornada_comentarios/d'), novo('u-c1', 'admin')));
    await assertFails(setDoc(doc(as('u-c2'), 'jornada_comentarios/e'), novo('u-c2', 'cliente', 1)));
    await assertFails(setDoc(doc(as('u-equipe'), 'jornada_comentarios/f'), novo('u-equipe', 'equipe', 2)));
  });
  it('autor apaga o próprio; admin apaga qualquer um; outro cliente nem lê', async () => {
    await env.withSecurityRulesDisabled(async (ctx) => {
      await setDoc(doc(ctx.firestore(), 'jornada_comentarios/j1'), novo('u-c1', 'cliente'));
      await setDoc(doc(ctx.firestore(), 'jornada_comentarios/j2'), novo('u-equipe', 'equipe'));
    });
    await assertFails(getDoc(doc(as('u-c2'), 'jornada_comentarios/j1')));
    await assertFails(deleteDoc(doc(as('u-c1'), 'jornada_comentarios/j2')));
    await assertSucceeds(deleteDoc(doc(as('u-c1'), 'jornada_comentarios/j1')));
    await assertSucceeds(deleteDoc(doc(as('u-admin'), 'jornada_comentarios/j2')));
  });
  it('só o admin remove comentário público da demanda', async () => {
    await assertFails(updateDoc(doc(as('u-equipe'), 'tasks/101'), { comentarios: [] }));
    await assertSucceeds(updateDoc(doc(as('u-admin'), 'tasks/101'), { comentarios: [] }));
  });
});

describe('notas', () => {
  const nota = (cliente_ids: number[], equipe_ids: number[]) => ({ texto: 'Recado', cliente_ids, equipe_ids, ts: 1 });
  it('só o admin envia e apaga', async () => {
    await assertSucceeds(setDoc(doc(as('u-admin'), 'notas/n1'), nota([1], [2])));
    await assertFails(setDoc(doc(as('u-equipe'), 'notas/n2'), nota([1], [])));
    await assertFails(setDoc(doc(as('u-c1'), 'notas/n3'), nota([1], [])));
    await assertFails(setDoc(doc(as('u-admin'), 'notas/n4'), { ...nota([1], []), texto: 'x'.repeat(5001) }));
    await assertFails(deleteDoc(doc(as('u-equipe'), 'notas/n1')));
    await assertSucceeds(deleteDoc(doc(as('u-admin'), 'notas/n1')));
  });
  it('cada um lê só as notas destinadas a ele', async () => {
    await env.withSecurityRulesDisabled(async (ctx) => {
      await setDoc(doc(ctx.firestore(), 'notas/a'), nota([1], []));
      await setDoc(doc(ctx.firestore(), 'notas/b'), nota([2], [2]));
    });
    await assertSucceeds(getDoc(doc(as('u-c1'), 'notas/a')));
    await assertFails(getDoc(doc(as('u-c1'), 'notas/b')));
    await assertSucceeds(getDocs(query(collection(as('u-c1'), 'notas'), where('cliente_ids', 'array-contains', 1))));
    await assertFails(getDocs(collection(as('u-c1'), 'notas')));
    await assertSucceeds(getDoc(doc(as('u-equipe'), 'notas/b')));
    await assertFails(getDoc(doc(as('u-equipe'), 'notas/a')));
    await assertSucceeds(getDocs(query(collection(as('u-equipe'), 'notas'), where('equipe_ids', 'array-contains', 2))));
  });
});

describe('relatórios', () => {
  const rel = (cliente_id: number, url = 'https://drive.google.com/x') => ({ cliente_id, mes: '2026-09', titulo: 'Relatório', tipo: 'link', url, ts: 1 });
  it('admin publica com link https e mês válido; outros não', async () => {
    await assertSucceeds(setDoc(doc(as('u-admin'), 'relatorios/r1'), rel(1)));
    await assertFails(setDoc(doc(as('u-admin'), 'relatorios/r2'), rel(1, 'javascript:alert(1)')));
    await assertFails(setDoc(doc(as('u-admin'), 'relatorios/r3'), { ...rel(1), mes: 'setembro' }));
    await assertFails(setDoc(doc(as('u-equipe'), 'relatorios/r4'), rel(1)));
    await assertFails(setDoc(doc(as('u-c1'), 'relatorios/r5'), rel(1)));
  });
  it('cliente e equipe do cliente leem; outro cliente não', async () => {
    await env.withSecurityRulesDisabled(async (ctx) => {
      await setDoc(doc(ctx.firestore(), 'relatorios/a'), rel(1));
    });
    await assertSucceeds(getDoc(doc(as('u-c1'), 'relatorios/a')));
    await assertSucceeds(getDoc(doc(as('u-equipe'), 'relatorios/a')));
    await assertFails(getDoc(doc(as('u-c2'), 'relatorios/a')));
  });
});

describe('link público', () => {
  it('qualquer pessoa abre pelo código, ninguém lista; só admin cria e apaga', async () => {
    await assertSucceeds(setDoc(doc(as('u-admin'), 'compartilhados/abc123abc123abc123abc123'), { taskId: 101, nome: 'Post' }));
    await assertSucceeds(getDoc(doc(anon(), 'compartilhados/abc123abc123abc123abc123')));
    await assertFails(getDocs(collection(anon(), 'compartilhados')));
    await assertFails(getDocs(collection(as('u-c1'), 'compartilhados')));
    await assertFails(setDoc(doc(as('u-equipe'), 'compartilhados/x'), { taskId: 101 }));
    await assertFails(setDoc(doc(anon(), 'compartilhados/y'), { taskId: 101 }));
    await assertFails(deleteDoc(doc(as('u-c1'), 'compartilhados/abc123abc123abc123abc123')));
    await assertSucceeds(deleteDoc(doc(as('u-admin'), 'compartilhados/abc123abc123abc123abc123')));
  });
});

describe('itens internos nunca chegam ao cliente', () => {
  it('cliente não lê comentários internos', async () => {
    const db = as('u-c1');
    await assertFails(getDoc(doc(db, 'comentarios_internos/ci1')));
    await assertFails(getDocs(query(collection(db, 'comentarios_internos'), where('cliente_id', '==', 1))));
    await assertFails(setDoc(doc(db, 'comentarios_internos/x'), { taskId: 101, cliente_id: 1, publico: false, autor_uid: 'u-c1' }));
  });
  it('cliente só lê arquivos públicos da jornada', async () => {
    const db = as('u-c1');
    await assertSucceeds(getDoc(doc(db, 'jornada_arquivos/f1')));
    await assertFails(getDoc(doc(db, 'jornada_arquivos/f2')));
    await assertSucceeds(
      getDocs(query(collection(db, 'jornada_arquivos'), where('cliente_id', '==', 1), where('publico', '==', true)))
    );
    await assertFails(getDocs(query(collection(db, 'jornada_arquivos'), where('cliente_id', '==', 1))));
    await assertFails(updateDoc(doc(db, 'jornada_arquivos/f2'), { publico: true }));
  });
});

describe('credenciais dos clientes', () => {
  it('só a administração lê e grava', async () => {
    await env.withSecurityRulesDisabled(async (ctx) => {
      await setDoc(doc(ctx.firestore(), 'credenciais/1'), { cliente_id: 1, usuario: 'ribeirao', senha: 'x' });
    });
    await assertFails(getDoc(doc(anon(), 'credenciais/1')));
    await assertFails(getDoc(doc(as('u-c1'), 'credenciais/1')));
    await assertFails(getDoc(doc(as('u-equipe'), 'credenciais/1')));
    await assertFails(getDocs(collection(as('u-equipe'), 'credenciais')));
    await assertFails(setDoc(doc(as('u-c1'), 'credenciais/1'), { senha: 'y' }));
    await assertSucceeds(getDocs(collection(as('u-admin'), 'credenciais')));
    await assertSucceeds(setDoc(doc(as('u-admin'), 'credenciais/2'), { cliente_id: 2, usuario: 'torc', senha: 'z' }));
  });
});

describe('logins trocados', () => {
  it('qualquer um lê um login pelo nome, mas ninguém lista', async () => {
    await env.withSecurityRulesDisabled(async (ctx) => {
      await setDoc(doc(ctx.firestore(), 'logins/ribeirao'), { email: 'ribeirao+x@portal.agenciavic.com.br' });
    });
    await assertSucceeds(getDoc(doc(anon(), 'logins/ribeirao')));
    await assertFails(getDocs(collection(anon(), 'logins')));
    await assertFails(getDocs(collection(as('u-c1'), 'logins')));
  });
  it('só a administração grava, e só os campos previstos', async () => {
    await assertFails(setDoc(doc(anon(), 'logins/x'), { email: 'x@portal.agenciavic.com.br' }));
    await assertFails(setDoc(doc(as('u-equipe'), 'logins/x'), { email: 'x@portal.agenciavic.com.br' }));
    await assertFails(setDoc(doc(as('u-c1'), 'logins/ribeirao'), { inativo: true }));
    await assertSucceeds(setDoc(doc(as('u-admin'), 'logins/x'), { email: 'x@portal.agenciavic.com.br' }));
    await assertSucceeds(setDoc(doc(as('u-admin'), 'logins/y'), { inativo: true, substituido_por: 'x' }));
    await assertFails(setDoc(doc(as('u-admin'), 'logins/z'), { email: 'z@x', role: 'admin' }));
    await assertSucceeds(deleteDoc(doc(as('u-admin'), 'logins/y')));
  });
});

describe('admin', () => {
  it('configura status e calendários', async () => {
    const db = as('u-admin');
    await assertSucceeds(setDoc(doc(db, 'config/status'), { cores: { design: '#000000' }, nomes: { design: 'Arte' } }));
    await assertSucceeds(setDoc(doc(db, 'calendarios/9'), { id: 9, cliente_id: 1, nome: 'Black Friday', ordem: 2 }));
    await assertSucceeds(updateDoc(doc(db, 'tasks/101'), { calendarios: [1, 9] }));
    await assertSucceeds(deleteDoc(doc(db, 'calendarios/9')));
  });
  it('cliente lê só os próprios calendários e a configuração', async () => {
    const db = as('u-c1');
    await assertSucceeds(getDoc(doc(db, 'calendarios/1')));
    await assertFails(getDoc(doc(db, 'calendarios/2')));
    await assertSucceeds(getDoc(doc(db, 'config/status')));
    await assertFails(setDoc(doc(db, 'config/status'), {}));
  });
  it('faz tudo', async () => {
    const db = as('u-admin');
    await assertSucceeds(setDoc(doc(db, 'users/novo'), { role: 'cliente', cliente_id: 2 }));
    await assertSucceeds(updateDoc(doc(db, 'clients/3'), { liberado: true }));
    await assertSucceeds(updateDoc(doc(db, 'tasks/201'), { nome: 'Renomeado' }));
    await assertSucceeds(deleteDoc(doc(db, 'tasks/201')));
  });
  it('admin desativado perde o acesso', async () => {
    await assertFails(getDoc(doc(as('u-admin-off'), 'tasks/101')));
  });
  it('ninguém altera o log de auditoria', async () => {
    await env.withSecurityRulesDisabled(async (ctx) => {
      await setDoc(doc(ctx.firestore(), 'audit_logs/l9'), { actorRole: 'admin' });
    });
    await assertFails(updateDoc(doc(as('u-admin'), 'audit_logs/l9'), { actorRole: 'x' }));
    await assertFails(deleteDoc(doc(as('u-admin'), 'audit_logs/l9')));
  });
  it('coleções desconhecidas ficam fechadas', async () => {
    await assertFails(setDoc(doc(as('u-admin'), 'test/connection'), { ok: true }));
  });
});

describe('marcações com @', () => {
  const aviso = (alvo: string, cliente?: number) => ({
    id: 'nm', title: 'Admin marcou você', targetRoles: [], targetUids: [alvo], ...(cliente ? { targetClientId: cliente } : {}),
  });

  it('quem foi marcado lê e marca como lido o aviso pessoal; os outros não', async () => {
    await env.withSecurityRulesDisabled(async (ctx) => {
      await setDoc(doc(ctx.firestore(), 'notifications/nm'), aviso('u-c2'));
    });
    const db = as('u-c2');
    await assertSucceeds(getDoc(doc(db, 'notifications/nm')));
    await assertSucceeds(getDocs(query(collection(db, 'notifications'), where('targetUids', 'array-contains', 'u-c2'))));
    await assertSucceeds(updateDoc(doc(db, 'notifications/nm'), { readBy: arrayUnion('u-c2') }));
    await assertFails(updateDoc(doc(db, 'notifications/nm'), { title: 'x' }));
    await assertFails(getDoc(doc(as('u-c1'), 'notifications/nm')));
    await assertFails(getDocs(query(collection(as('u-c1'), 'notifications'), where('targetUids', 'array-contains', 'u-c2'))));
  });

  it('equipe marcada em demanda de cliente que não é dela recebe o aviso', async () => {
    await env.withSecurityRulesDisabled(async (ctx) => {
      await setDoc(doc(ctx.firestore(), 'notifications/nm'), aviso('u-equipe', 2));
    });
    await assertSucceeds(getDoc(doc(as('u-equipe'), 'notifications/nm')));
  });

  it('fila do WhatsApp: a agência enfileira (cliente só nos dela), o cliente não; só a administração lê', async () => {
    const item = (autor: string, extra = {}) => ({ id: 'wa1', uids_destino: ['u-equipe'], nomes_destino: ['Bia'], destino: 'interno', texto: 'Oi', autor_uid: autor, autor_nome: 'X', ts: 1, status: 'pendente', ...extra });
    await assertSucceeds(setDoc(doc(as('u-equipe'), 'avisos_whatsapp/wa1'), item('u-equipe')));
    await assertFails(setDoc(doc(as('u-equipe'), 'avisos_whatsapp/wa2'), item('u-equipe', { id: 'wa2', status: 'enviado' })));
    await assertFails(setDoc(doc(as('u-equipe'), 'avisos_whatsapp/wa3'), item('u-admin', { id: 'wa3' })));
    await assertFails(setDoc(doc(as('u-c1'), 'avisos_whatsapp/wa4'), item('u-c1', { id: 'wa4' })));
    // grupo de cliente: só de quem a equipe atende
    await assertSucceeds(setDoc(doc(as('u-admin'), 'avisos_whatsapp/wa5'), item('u-admin', { id: 'wa5', destino: 'cliente', cliente_id: 2 })));
    await assertFails(setDoc(doc(as('u-equipe'), 'avisos_whatsapp/wa6'), item('u-equipe', { id: 'wa6', destino: 'cliente', cliente_id: 3 })));
    await assertFails(getDoc(doc(as('u-equipe'), 'avisos_whatsapp/wa1')));
    await assertSucceeds(getDoc(doc(as('u-admin'), 'avisos_whatsapp/wa1')));
    await assertSucceeds(updateDoc(doc(as('u-admin'), 'avisos_whatsapp/wa1'), { status: 'enviado' }));
    await assertSucceeds(setDoc(doc(as('u-admin'), 'whatsapp/grupos'), { grupos: [] }));
    await assertFails(getDoc(doc(as('u-equipe'), 'whatsapp/grupos')));
  });

});

describe('imagens dos comentários (midias)', () => {
  const midia = (id: string, cliente_id: number, publico: boolean, autor: string) => ({ id, cliente_id, taskId: 101, publico, url: 'data:image/jpeg;base64,AAAA', autor_uid: autor, ts: 1 });

  it('cliente anexa quantas quiser na demanda dele (só públicas) e lê só as públicas', async () => {
    const db = as('u-c1');
    for (let i = 0; i < 5; i++) await assertSucceeds(setDoc(doc(db, `midias/m${i}`), midia(`m${i}`, 1, true, 'u-c1')));
    await assertFails(setDoc(doc(db, 'midias/x1'), midia('x1', 1, false, 'u-c1')));
    await assertFails(setDoc(doc(db, 'midias/x2'), midia('x2', 2, true, 'u-c1')));
    await assertFails(setDoc(doc(db, 'midias/x3'), midia('x3', 1, true, 'u-admin')));
    await env.withSecurityRulesDisabled(async (ctx) => {
      await setDoc(doc(ctx.firestore(), 'midias/interna'), midia('interna', 1, false, 'u-admin'));
    });
    await assertSucceeds(getDocs(query(collection(db, 'midias'), where('cliente_id', '==', 1), where('taskId', '==', 101), where('publico', '==', true))));
    await assertFails(getDocs(query(collection(db, 'midias'), where('cliente_id', '==', 1), where('taskId', '==', 101))));
    await assertFails(getDoc(doc(db, 'midias/interna')));
    await assertFails(deleteDoc(doc(db, 'midias/m0')));
  });

  it('equipe lê as do cliente dela (inclusive internas); outro cliente não', async () => {
    await env.withSecurityRulesDisabled(async (ctx) => {
      await setDoc(doc(ctx.firestore(), 'midias/interna'), midia('interna', 1, false, 'u-admin'));
    });
    await assertSucceeds(getDocs(query(collection(as('u-equipe'), 'midias'), where('cliente_id', '==', 1), where('taskId', '==', 101))));
    await assertSucceeds(setDoc(doc(as('u-equipe'), 'midias/e1'), midia('e1', 1, false, 'u-equipe')));
    await assertFails(getDoc(doc(as('u-c2'), 'midias/interna')));
    await assertSucceeds(deleteDoc(doc(as('u-admin'), 'midias/interna')));
  });
});

describe('desafios de engajamento', () => {
  const manual = (uid: string, extra: Record<string, unknown> = {}) => ({
    handle: 'fulana.silva', tipo: 'marcacao', pontos: 1, origem: 'manual', nota: 'repost', quando: Date.now(), por_uid: uid, por_nome: 'Bia', ...extra,
  });
  const auto = { handle: 'beltrana', tipo: 'comentario', pontos: 2, origem: 'auto', quando: Date.now(), comentario_id: '1', post: 'x', nota: '', por_uid: null, por_nome: 'Instagram' };

  beforeEach(async () => {
    await env.withSecurityRulesDisabled(async (ctx) => {
      const db = ctx.firestore();
      await setDoc(doc(db, 'desafios/d1'), { nome: 'Desafio 1', cliente_id: 1, pesos: { comentario: 2, marcacao: 1, compartilhamento: 3, interacao: 3 } });
      await setDoc(doc(db, 'desafios/d2'), { nome: 'Desafio TORC', cliente_id: 2 });
      await setDoc(doc(db, 'desafios/d1/pontos/c_1'), auto);
      await setDoc(doc(db, 'desafios/d1/pontos/m_1'), manual('u-admin'));
      await setDoc(doc(db, 'desafios/d2/pontos/c_9'), auto);
    });
  });

  it('equipe vinculada lê o desafio e os pontos', async () => {
    const db = as('u-equipe');
    await assertSucceeds(getDoc(doc(db, 'desafios/d1')));
    await assertSucceeds(getDocs(query(collection(db, 'desafios'), where('cliente_id', 'in', [1]))));
    await assertSucceeds(getDocs(collection(db, 'desafios/d1/pontos')));
  });

  it('o cliente dono lê o próprio desafio; equipe não vinculada, outro cliente e anônimo não', async () => {
    await assertSucceeds(getDoc(doc(as('u-c1'), 'desafios/d1')));
    await assertSucceeds(getDocs(collection(as('u-c1'), 'desafios/d1/pontos')));
    await assertFails(getDoc(doc(as('u-c1'), 'desafios/d2')));
    await assertFails(getDocs(collection(as('u-c1'), 'desafios/d2/pontos')));
    await assertFails(getDoc(doc(as('u-c2'), 'desafios/d1')));
    await assertFails(getDoc(doc(as('u-equipe'), 'desafios/d2')));
    await assertFails(getDocs(collection(as('u-equipe'), 'desafios/d2/pontos')));
    await assertFails(getDoc(doc(anon(), 'desafios/d1')));
    await assertFails(getDocs(collection(anon(), 'desafios/d1/pontos')));
  });

  it('acesso só do desafio lê aquele desafio e nada mais', async () => {
    await env.withSecurityRulesDisabled(async (ctx) => {
      await setDoc(doc(ctx.firestore(), 'desafio_acessos/u-desafio'), { desafio_id: 'd1', nome: 'Feelin' });
    });
    const db = as('u-desafio');
    await assertSucceeds(getDoc(doc(db, 'desafio_acessos/u-desafio')));
    await assertSucceeds(getDoc(doc(db, 'desafios/d1')));
    await assertSucceeds(getDocs(collection(db, 'desafios/d1/pontos')));
    await assertFails(getDoc(doc(db, 'desafios/d2')));
    await assertFails(getDocs(collection(db, 'desafios/d2/pontos')));
    await assertFails(setDoc(doc(db, 'desafios/d1/pontos/c_7'), auto));
    await assertFails(setDoc(doc(db, 'desafio_acessos/u-desafio'), { desafio_id: 'd2' }));
    await assertFails(getDoc(doc(as('u-equipe'), 'desafio_acessos/u-desafio')));
    await assertFails(getDoc(doc(as('u-sem-acesso'), 'desafios/d1')));
    await assertSucceeds(setDoc(doc(as('u-admin'), 'desafio_acessos/u-outro'), { desafio_id: 'd1', nome: 'VIC' }));
  });

  it('ranking público: qualquer um lê, só a administração grava', async () => {
    await env.withSecurityRulesDisabled(async (ctx) => {
      await setDoc(doc(ctx.firestore(), 'desafios_publicos/d1'), { ranking: ['beltrana'] });
    });
    await assertSucceeds(getDoc(doc(anon(), 'desafios_publicos/d1')));
    await assertFails(setDoc(doc(anon(), 'desafios_publicos/d1'), { ranking: ['eu'] }));
    await assertFails(setDoc(doc(as('u-c1'), 'desafios_publicos/d1'), { ranking: ['eu'] }));
    await assertFails(setDoc(doc(as('u-equipe'), 'desafios_publicos/d1'), { ranking: ['eu'] }));
    await assertSucceeds(setDoc(doc(as('u-admin'), 'desafios_publicos/d1'), { ranking: ['beltrana', 'fulana'] }));
  });

  it('equipe não lança pontos manuais (nem válidos)', async () => {
    const db = as('u-equipe');
    await assertFails(setDoc(doc(db, 'desafios/d1/pontos/m_2'), manual('u-equipe')));
    await assertFails(setDoc(doc(db, 'desafios/d1/pontos/m_3'), manual('u-equipe', { tipo: 'compartilhamento', pontos: 3 })));
    await assertFails(setDoc(doc(db, 'desafios/d2/pontos/x7'), manual('u-equipe')));
  });

  it('só a administração grava pontos automáticos e mexe no desafio', async () => {
    await assertFails(setDoc(doc(as('u-equipe'), 'desafios/d1/pontos/c_2'), auto));
    await assertFails(setDoc(doc(as('u-c1'), 'desafios/d1/pontos/c_3'), auto));
    await assertFails(updateDoc(doc(as('u-equipe'), 'desafios/d1/pontos/m_1'), { pontos: 3 }));
    await assertFails(updateDoc(doc(as('u-equipe'), 'desafios/d1'), { ultima_sync: 1 }));
    await assertSucceeds(setDoc(doc(as('u-admin'), 'desafios/d1/pontos/c_2'), auto));
    await assertSucceeds(updateDoc(doc(as('u-admin'), 'desafios/d1'), { ultima_sync: Date.now() }));
  });

  it('equipe não apaga pontos; a administração (robô) apaga', async () => {
    const db = as('u-equipe');
    await assertFails(deleteDoc(doc(db, 'desafios/d1/pontos/m_1')));
    await assertFails(deleteDoc(doc(db, 'desafios/d1/pontos/c_1')));
    await assertSucceeds(deleteDoc(doc(as('u-admin'), 'desafios/d1/pontos/c_1')));
  });
});

describe('agenda pessoal', () => {
  const bloco = (dono_uid: string, extra: Record<string, unknown> = {}) => ({
    id: 'x',
    dono_uid,
    data: '2026-11-16',
    inicio: '09:00',
    fim: '09:30',
    titulo: 'Cobrar Bia',
    categoria: 'cliente',
    feito: false,
    criado_por: 'Teste',
    ts: 1,
    ...extra,
  });

  beforeEach(async () => {
    await env.withSecurityRulesDisabled(async (ctx) => {
      const db = ctx.firestore();
      await setDoc(doc(db, 'agenda/a-bia'), bloco('u-equipe'));
      await setDoc(doc(db, 'agenda/a-outra'), bloco('u-outra'));
    });
  });

  it('equipe lê, cria, marca e apaga só na própria agenda', async () => {
    const db = as('u-equipe');
    await assertSucceeds(getDoc(doc(db, 'agenda/a-bia')));
    await assertSucceeds(getDocs(query(collection(db, 'agenda'), where('dono_uid', '==', 'u-equipe'))));
    await assertSucceeds(setDoc(doc(db, 'agenda/nova'), bloco('u-equipe')));
    await assertSucceeds(updateDoc(doc(db, 'agenda/a-bia'), { feito: true, inicio: '10:00' }));
    await assertSucceeds(deleteDoc(doc(db, 'agenda/a-bia')));
  });

  it('equipe não lê nem mexe na agenda de outra pessoa', async () => {
    const db = as('u-equipe');
    await assertFails(getDoc(doc(db, 'agenda/a-outra')));
    await assertFails(getDocs(collection(db, 'agenda')));
    await assertFails(setDoc(doc(db, 'agenda/intrusa'), bloco('u-outra')));
    await assertFails(updateDoc(doc(db, 'agenda/a-outra'), { feito: true }));
    await assertFails(updateDoc(doc(db, 'agenda/a-bia'), { dono_uid: 'u-outra' }));
    await assertFails(deleteDoc(doc(db, 'agenda/a-outra')));
  });

  it('a administração também só vê a própria agenda; cliente e visitante não veem', async () => {
    const db = as('u-admin');
    await assertSucceeds(getDocs(query(collection(db, 'agenda'), where('dono_uid', '==', 'u-admin'))));
    await assertSucceeds(setDoc(doc(db, 'agenda/da-adm'), bloco('u-admin')));
    await assertFails(getDocs(collection(db, 'agenda')));
    await assertFails(getDoc(doc(db, 'agenda/a-bia')));
    await assertFails(setDoc(doc(db, 'agenda/para-bia'), bloco('u-equipe')));
    await assertFails(updateDoc(doc(db, 'agenda/a-outra'), { titulo: 'Outro' }));
    await assertFails(getDoc(doc(as('u-c1'), 'agenda/a-bia')));
    await assertFails(setDoc(doc(as('u-c1'), 'agenda/c'), bloco('u-c1')));
    await assertFails(getDoc(doc(anon(), 'agenda/a-bia')));
  });

  it('expediente: cada pessoa só lê e grava o próprio', async () => {
    const exp = { inicio: '09:00', fim: '19:00', dias: [1, 2, 3, 4, 5] };
    await assertSucceeds(setDoc(doc(as('u-equipe'), 'agenda_config/u-equipe'), exp));
    await assertSucceeds(getDoc(doc(as('u-equipe'), 'agenda_config/u-equipe')));
    await assertFails(setDoc(doc(as('u-equipe'), 'agenda_config/u-admin'), exp));
    await assertFails(getDoc(doc(as('u-admin'), 'agenda_config/u-equipe')));
    await assertFails(setDoc(doc(as('u-c1'), 'agenda_config/u-c1'), exp));
  });
});

describe('mural de post-its', () => {
  const postIt = (autor_uid: string, extra: Record<string, unknown> = {}) => ({
    id: 'p',
    texto: 'Reunião geral sexta às 10h',
    cor: 'amarelo',
    autor_nome: 'Admin',
    autor_uid,
    para_equipe: true,
    cliente_ids: [],
    ts: 1,
    ...extra,
  });

  beforeEach(async () => {
    await env.withSecurityRulesDisabled(async (ctx) => {
      const db = ctx.firestore();
      await setDoc(doc(db, 'atualizacoes/equipe'), postIt('u-admin'));
      await setDoc(doc(db, 'atualizacoes/c1'), postIt('u-admin', { para_equipe: false, cliente_ids: [1] }));
      await setDoc(doc(db, 'atualizacoes/c2'), postIt('u-admin', { para_equipe: false, cliente_ids: [2] }));
      await setDoc(doc(db, 'atualizacoes/bia'), postIt('u-admin', { para_equipe: false, equipe_ids: [2] }));
      await setDoc(doc(db, 'atualizacoes/outra'), postIt('u-admin', { para_equipe: false, equipe_ids: [3] }));
    });
  });

  it('administração cola, edita, tira e vê todos', async () => {
    const db = as('u-admin');
    await assertSucceeds(getDocs(collection(db, 'atualizacoes')));
    await assertSucceeds(setDoc(doc(db, 'atualizacoes/novo'), postIt('u-admin', { cliente_ids: [1, 2] })));
    await assertSucceeds(setDoc(doc(db, 'atualizacoes/so-cliente'), postIt('u-admin', { para_equipe: false, cliente_ids: [3] })));
    await assertSucceeds(
      setDoc(
        doc(db, 'atualizacoes/pessoa'),
        postIt('u-admin', { para_equipe: false, equipe_ids: [2], mencoes: [{ uid: 'u-equipe', nome: 'Bia', tipo: 'equipe' }] })
      )
    );
    await assertSucceeds(updateDoc(doc(db, 'atualizacoes/equipe'), { texto: 'Mudou para 11h' }));
    await assertSucceeds(deleteDoc(doc(db, 'atualizacoes/equipe')));
  });

  it('administração não cola post-it vazio, gigante, sem destinatário ou em nome de outra pessoa', async () => {
    const db = as('u-admin');
    await assertFails(setDoc(doc(db, 'atualizacoes/vazio'), postIt('u-admin', { texto: '' })));
    await assertFails(setDoc(doc(db, 'atualizacoes/grande'), postIt('u-admin', { texto: 'x'.repeat(5001) })));
    await assertFails(setDoc(doc(db, 'atualizacoes/ninguem'), postIt('u-admin', { para_equipe: false, cliente_ids: [] })));
    await assertFails(setDoc(doc(db, 'atualizacoes/outro'), postIt('u-equipe')));
  });

  it('equipe lê os da equipe toda e os feitos para ela, e não mexe', async () => {
    const db = as('u-equipe');
    await assertSucceeds(getDocs(query(collection(db, 'atualizacoes'), where('para_equipe', '==', true))));
    await assertSucceeds(getDocs(query(collection(db, 'atualizacoes'), where('equipe_ids', 'array-contains', 2))));
    await assertSucceeds(getDoc(doc(db, 'atualizacoes/bia')));
    await assertFails(getDoc(doc(db, 'atualizacoes/outra')));
    await assertFails(getDoc(doc(db, 'atualizacoes/c1')));
    await assertFails(getDocs(collection(db, 'atualizacoes')));
    await assertFails(setDoc(doc(db, 'atualizacoes/novo'), postIt('u-equipe')));
    await assertFails(deleteDoc(doc(db, 'atualizacoes/equipe')));
  });

  it('cliente lê só os post-its dele', async () => {
    const db = as('u-c1');
    await assertSucceeds(getDocs(query(collection(db, 'atualizacoes'), where('cliente_ids', 'array-contains', 1))));
    await assertSucceeds(getDoc(doc(db, 'atualizacoes/c1')));
    await assertFails(getDoc(doc(db, 'atualizacoes/c2')));
    await assertFails(getDoc(doc(db, 'atualizacoes/equipe')));
    await assertFails(setDoc(doc(db, 'atualizacoes/novo'), postIt('u-c1', { cliente_ids: [1] })));
    await assertFails(getDoc(doc(anon(), 'atualizacoes/c1')));
  });
});

describe('histórico dentro da demanda', () => {
  beforeEach(async () => {
    await env.withSecurityRulesDisabled(async (ctx) => {
      const db = ctx.firestore();
      await setDoc(doc(db, 'audit_logs/h1'), { id: 'h1', taskId: 201, clientId: 1, action: 'status_change', actorRole: 'admin', timestamp: '2026-11-15T10:00:00Z' });
      await setDoc(doc(db, 'audit_logs/h2'), { id: 'h2', taskId: 301, clientId: 2, action: 'edicao', actorRole: 'admin', timestamp: '2026-11-15T10:00:00Z' });
    });
  });
  const historico = (uid: string, taskId: number, clientId: number) =>
    getDocs(query(collection(as(uid), 'audit_logs'), where('taskId', '==', taskId), where('clientId', '==', clientId)));

  it('equipe lê o histórico das demandas dos clientes dela', async () => {
    await assertSucceeds(historico('u-equipe', 201, 1));
  });
  it('equipe não lê o histórico de cliente que não é dela; cliente não lê histórico', async () => {
    await assertFails(historico('u-equipe', 301, 2));
    await assertFails(historico('u-c1', 201, 1));
  });
  it('administração lê qualquer histórico', async () => {
    await assertSucceeds(historico('u-admin', 301, 2));
  });
  it('equipe registra edição na demanda de cliente dela', async () => {
    await assertSucceeds(
      setDoc(doc(as('u-equipe'), 'audit_logs/novo'), { id: 'novo', taskId: 201, clientId: 1, action: 'edicao', actorRole: 'equipe', timestamp: 'x' })
    );
  });
});

describe('correção audiovisual', () => {
  it('cliente pede ajuste num vídeo na aprovação final (vai para correção audiovisual)', async () => {
    await assertSucceeds(updateDoc(doc(as('u-c1'), 'tasks/102'), { status: 'correcao_audiovisual', status_desde: Date.now() }));
  });
  it('cliente não manda direto para correção audiovisual de outra etapa', async () => {
    await assertFails(updateDoc(doc(as('u-c1'), 'tasks/101'), { status: 'correcao_audiovisual' }));
  });
});
