/**
 * Robô dos avisos por WhatsApp: quando alguém é marcado com @ no portal, o portal põe um aviso
 * na fila "avisos_whatsapp"; este robô (rodando no computador onde está o OpenWA) manda a mensagem
 * no grupo certo, marcando (@) as pessoas, e marca o aviso como enviado:
 *   - comentário que o cliente vê → grupo do cliente (escolhido no cadastro dele no portal);
 *   - comentário interno, nota, ou cliente sem grupo → grupo interno (config "grupo_interno").
 * Também mantém em whatsapp/grupos a lista dos grupos, para o portal oferecer na escolha.
 *
 * Rodar (na pasta do portal):  node avisos-whatsapp/enviar.mjs
 * Configuração: avisos-whatsapp/config.local.json (fora do Git), ver config.exemplo.json.
 */
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { initializeApp } from 'firebase/app';
import { getAuth, signInWithEmailAndPassword, connectAuthEmulator } from 'firebase/auth';
import { initializeFirestore, connectFirestoreEmulator, collection, query, where, getDocs, doc, getDoc, setDoc, runTransaction, updateDoc } from 'firebase/firestore';

const aqui = (p) => fileURLToPath(new URL(p, import.meta.url));
// AVISOS_EMULADOR=1: testa contra o simulador local (projeto demo), sem tocar no banco real.
const EMULADOR = process.env.AVISOS_EMULADOR === '1';
const configReal = JSON.parse(readFileSync(aqui('../firebase-config.json'), 'utf8'));
const firebaseConfig = EMULADOR ? { ...configReal, projectId: 'demo-portal-vic' } : configReal;
const cfg = JSON.parse(readFileSync(process.env.AVISOS_CONFIG || aqui('./config.local.json'), 'utf8'));
const OPENWA = cfg.openwa_url || 'http://localhost:2785';
const CHAVE = readFileSync(cfg.chave_openwa || 'C:\\Users\\agenc\\OpenWA\\data\\.api-key', 'utf8').trim();
const DOMINIO_LOGIN = 'portal.agenciavic.com.br';
const MAX_TENTATIVAS = 10;
const VALIDADE = 24 * 60 * 60 * 1000; // aviso parado há mais de 1 dia não é mais enviado

const log = (...a) => console.log(new Date().toLocaleString('pt-BR'), ...a);

const app = initializeApp(firebaseConfig);
const auth = getAuth(app);
const db = initializeFirestore(app, { ignoreUndefinedProperties: true }, firebaseConfig.firestoreDatabaseId);
if (EMULADOR) {
  connectAuthEmulator(auth, 'http://127.0.0.1:9099', { disableWarnings: true });
  connectFirestoreEmulator(db, '127.0.0.1', 8080);
}

// Entra com a conta de administração do robô (a mesma do conector do Claude serve).
async function entrar() {
  const usuario = String(cfg.usuario).trim().toLowerCase();
  let email = `${usuario}@${DOMINIO_LOGIN}`;
  const l = await getDoc(doc(db, 'logins', usuario));
  if (l.exists() && l.data().email) email = l.data().email;
  await signInWithEmailAndPassword(auth, email, cfg.senha);
  log('Conectado ao portal como', usuario);
}

async function openwa(metodo, caminho, corpo) {
  const r = await fetch(`${OPENWA}/api${caminho}`, {
    method: metodo,
    headers: { 'X-API-Key': CHAVE, 'Content-Type': 'application/json' },
    body: corpo ? JSON.stringify(corpo) : undefined,
  });
  const texto = await r.text();
  if (!r.ok) throw new Error(`OpenWA ${r.status}: ${texto.slice(0, 200)}`);
  return texto ? JSON.parse(texto) : {};
}

// Sessão do WhatsApp da agência: a configurada ou a primeira que estiver conectada.
async function sessaoAtiva() {
  const lista = await openwa('GET', '/sessions');
  const sessoes = Array.isArray(lista) ? lista : lista.data || lista.items || [];
  const s = sessoes.find((x) => (cfg.sessao ? x.id === cfg.sessao || x.name === cfg.sessao : true) && x.status === 'ready');
  if (!s) throw new Error('WhatsApp da agência desconectado (sessão não está "ready").');
  return s.id;
}

// id do WhatsApp de um número (para marcar a pessoa); null se o número não tem WhatsApp.
async function idDoNumero(sessao, numero) {
  const check = await openwa('GET', `/sessions/${sessao}/contacts/check/${numero}`);
  return check.exists ? check.whatsappId || `${numero}@c.us` : null;
}

async function grupoDoAviso(a) {
  if (a.destino === 'cliente' && a.cliente_id !== undefined) {
    const c = await getDoc(doc(db, 'clients', String(a.cliente_id)));
    if (c.exists() && c.data().grupo_whatsapp) return c.data().grupo_whatsapp;
  }
  if (!cfg.grupo_interno) throw Object.assign(new Error('Sem grupo interno configurado (config.local.json → grupo_interno).'), { definitivo: true });
  return cfg.grupo_interno;
}

async function enviarAviso(a) {
  const sessao = await sessaoAtiva();
  const grupo = await grupoDoAviso(a);
  const mentions = [];
  const rotulos = [];
  const uids = a.uids_destino || [];
  for (let i = 0; i < uids.length; i++) {
    const perfil = await getDoc(doc(db, 'users', uids[i]));
    const numero = perfil.exists() ? String(perfil.data().whatsapp || '').replace(/\D/g, '') : '';
    const nome = (a.nomes_destino || [])[i] || (perfil.exists() ? perfil.data().nome : '') || 'alguém';
    const jid = numero ? await idDoNumero(sessao, numero).catch(() => null) : null;
    if (jid) {
      mentions.push(jid);
      rotulos.push('@' + jid.split('@')[0]);
    } else rotulos.push(`*${nome}*`);
  }
  const lista = rotulos.length > 1 ? `${rotulos.slice(0, -1).join(', ')} e ${rotulos[rotulos.length - 1]}` : rotulos[0] || 'você';
  const texto = String(a.texto).replace('{marcados}', lista);
  await openwa('POST', `/sessions/${sessao}/messages/send-text`, { chatId: grupo, text: texto, ...(mentions.length ? { mentions } : {}) });
  return grupo;
}

// Guarda a lista de grupos para o portal mostrar no cadastro do cliente.
async function atualizarGrupos() {
  try {
    const sessao = await sessaoAtiva();
    const r = await openwa('GET', `/sessions/${sessao}/groups?limit=1000`);
    const lista = Array.isArray(r) ? r : r.data || r.items || r.groups || [];
    const grupos = lista.map((g) => ({ id: g.id, nome: g.name || g.subject || g.id })).filter((g) => String(g.id).endsWith('@g.us'));
    await setDoc(doc(db, 'whatsapp', 'grupos'), { grupos, atualizado_em: Date.now() });
  } catch (e) {
    log('Não deu para atualizar a lista de grupos:', e.message);
  }
}

// Um aviso por vez (mais simples e sem disputa pela mesma conexão).
async function processar(id, a) {
  const tent = a.tentativas || 0;
  if (a.tentado_em && Date.now() - a.tentado_em < Math.min(2 ** tent, 30) * 60 * 1000) return; // espera crescente
  const ref = doc(db, 'avisos_whatsapp', id);
  try {
    if (Date.now() - (a.ts || 0) > VALIDADE) {
      await updateDoc(ref, { status: 'expirado' });
      return;
    }
    // Reserva o aviso (se dois robôs rodarem, só um envia).
    const reservado = await runTransaction(db, async (tx) => {
      const atual = await tx.get(ref);
      if (!atual.exists() || atual.data().status !== 'pendente') return false;
      tx.update(ref, { status: 'enviando', tentado_em: Date.now() });
      return true;
    });
    if (!reservado) return;
    if (!Array.isArray(a.uids_destino)) {
      await updateDoc(ref, { status: 'erro', erro: 'Aviso em formato antigo.' });
      return;
    }
    const grupo = await enviarAviso(a);
    await updateDoc(ref, { status: 'enviado', enviado_em: Date.now(), grupo });
    log('Enviado no grupo', grupo);
  } catch (e) {
    const tentativas = tent + 1;
    const desistir = e.definitivo || tentativas >= MAX_TENTATIVAS;
    await updateDoc(ref, { status: desistir ? 'erro' : 'pendente', tentativas, tentado_em: Date.now(), erro: String(e.message).slice(0, 300) }).catch(() => {});
    log(desistir ? 'Desisti:' : 'Falhou (vai tentar de novo):', e.message);
  }
}

// Olha a fila a cada 15 s. Aviso preso em "enviando" (robô caiu no meio) volta para a fila depois de 5 min.
async function rodada() {
  const presos = await getDocs(query(collection(db, 'avisos_whatsapp'), where('status', '==', 'enviando')));
  for (const d of presos.docs) {
    if (Date.now() - (d.data().tentado_em || 0) > 5 * 60 * 1000) await updateDoc(d.ref, { status: 'pendente' });
  }
  const fila = await getDocs(query(collection(db, 'avisos_whatsapp'), where('status', '==', 'pendente')));
  const ordenados = fila.docs.sort((x, y) => (x.data().ts || 0) - (y.data().ts || 0));
  for (const d of ordenados) await processar(d.id, d.data());
}

await entrar();
log('Robô de avisos rodando. Fila: avisos_whatsapp');
atualizarGrupos();
setInterval(atualizarGrupos, 10 * 60 * 1000);
let falhasSeguidas = 0;
for (;;) {
  try {
    await rodada();
    falhasSeguidas = 0;
  } catch (e) {
    log('Erro ao ler a fila:', e.message);
    if (++falhasSeguidas >= 20) process.exit(1); // o vigia reinicia
  }
  await new Promise((r) => setTimeout(r, 15 * 1000));
}
