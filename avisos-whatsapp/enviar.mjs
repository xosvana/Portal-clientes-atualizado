/**
 * Robô dos avisos por WhatsApp: quando alguém é marcado com @ no portal, o portal põe um aviso
 * na fila "avisos_whatsapp"; este robô (rodando no computador onde está o OpenWA) envia cada um
 * pelo WhatsApp da agência e marca como enviado.
 *
 * Rodar (na pasta do portal):  node avisos-whatsapp/enviar.mjs
 * Configuração: avisos-whatsapp/config.local.json (fora do Git), ver config.exemplo.json.
 */
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { initializeApp } from 'firebase/app';
import { getAuth, signInWithEmailAndPassword, connectAuthEmulator } from 'firebase/auth';
import { initializeFirestore, connectFirestoreEmulator, collection, query, where, onSnapshot, doc, getDoc, runTransaction, updateDoc } from 'firebase/firestore';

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

async function enviar(numero, texto) {
  const sessao = await sessaoAtiva();
  const check = await openwa('GET', `/sessions/${sessao}/contacts/check/${numero}`);
  if (!check.exists) throw Object.assign(new Error(`O número ${numero} não tem WhatsApp.`), { definitivo: true });
  await openwa('POST', `/sessions/${sessao}/messages/send-text`, { chatId: check.whatsappId || `${numero}@c.us`, text: texto });
}

const pendentes = new Map(); // id -> dados
const emAndamento = new Set();

async function processar(id) {
  const a = pendentes.get(id);
  if (!a || emAndamento.has(id)) return;
  const tent = a.tentativas || 0;
  if (a.tentado_em && Date.now() - a.tentado_em < Math.min(2 ** tent, 30) * 60 * 1000) return; // espera crescente
  emAndamento.add(id);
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
    const perfil = await getDoc(doc(db, 'users', a.uid_destino));
    const numero = perfil.exists() ? String(perfil.data().whatsapp || '').replace(/\D/g, '') : '';
    if (!numero) {
      await updateDoc(ref, { status: 'sem_numero' });
      log('Sem WhatsApp cadastrado:', a.uid_destino);
      return;
    }
    await enviar(numero, a.texto);
    await updateDoc(ref, { status: 'enviado', enviado_em: Date.now() });
    log('Enviado para', numero);
  } catch (e) {
    const tentativas = tent + 1;
    const desistir = e.definitivo || tentativas >= MAX_TENTATIVAS;
    await updateDoc(ref, { status: desistir ? 'erro' : 'pendente', tentativas, tentado_em: Date.now(), erro: String(e.message).slice(0, 300) }).catch(() => {});
    log(desistir ? 'Desisti:' : 'Falhou (vai tentar de novo):', e.message);
  } finally {
    emAndamento.delete(id);
  }
}

await entrar();
onSnapshot(
  query(collection(db, 'avisos_whatsapp'), where('status', '==', 'pendente')),
  (snap) => {
    pendentes.clear();
    snap.forEach((d) => pendentes.set(d.id, d.data()));
    for (const id of pendentes.keys()) processar(id);
  },
  (erro) => {
    log('Erro ao ouvir a fila:', erro.message);
    process.exit(1); // o vigia reinicia
  }
);
// Reprocessa de tempos em tempos o que falhou (ex.: WhatsApp estava desconectado).
setInterval(() => {
  for (const id of pendentes.keys()) processar(id);
}, 60 * 1000);
log('Robô de avisos rodando. Fila: avisos_whatsapp');
