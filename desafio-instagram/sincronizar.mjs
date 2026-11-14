/**
 * Robô do Desafio de engajamento (ex.: Desafio Feelin(ados)): a cada 30 min lê os comentários do
 * Instagram da marca pela API oficial (token de usuário do sistema do portfólio da agência, ou
 * token do login do Instagram) e grava os pontos
 * "auto" no portal, em desafios/{id}/pontos/c_<id do comentário>. Marcações e compartilhamentos
 * a equipe lança na tela Desafios.
 *
 * Regras de pontuação (iguais às da tela):
 *   - vale comentário e resposta feitos entre o início e o fim do desafio;
 *   - não vale comentário só de emoji ou com menos de 2 palavras, nem de contas em "excluidos";
 *   - no máximo 3 pontuados por pessoa em cada post (os mais antigos).
 *
 * Rodar (na pasta do portal):  node desafio-instagram/sincronizar.mjs
 * Configuração: desafio-instagram/config.local.json (fora do Git), ver config.exemplo.json.
 * Token do Instagram: desafio-instagram/.ig-token.json (fora do Git), ver README.md.
 *
 * Variáveis para teste: DESAFIO_EMULADOR=1 (simulador local), DESAFIO_FIXTURE=<json com respostas
 * falsas da API>, DESAFIO_UMA_VEZ=1 (uma rodada e sai), DESAFIO_CONFIG=<outro config>.
 */
import { readFileSync, writeFileSync, existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { initializeApp } from 'firebase/app';
import { getAuth, signInWithEmailAndPassword, connectAuthEmulator, signOut } from 'firebase/auth';
import {
  initializeFirestore, connectFirestoreEmulator, collection, query, where, getDocs, doc, getDoc, setDoc, updateDoc, deleteDoc, terminate,
} from 'firebase/firestore';

const aqui = (p) => fileURLToPath(new URL(p, import.meta.url));
const EMULADOR = process.env.DESAFIO_EMULADOR === '1';
const FIXTURE = process.env.DESAFIO_FIXTURE ? JSON.parse(readFileSync(process.env.DESAFIO_FIXTURE, 'utf8')) : null;
const UMA_VEZ = process.env.DESAFIO_UMA_VEZ === '1';
const configReal = JSON.parse(readFileSync(aqui('../firebase-config.json'), 'utf8'));
const firebaseConfig = EMULADOR ? { ...configReal, projectId: 'demo-portal-vic' } : configReal;
const cfg = JSON.parse(readFileSync(process.env.DESAFIO_CONFIG || aqui('./config.local.json'), 'utf8'));
const DESAFIO_ID = cfg.desafio_id || 'feelin-black';
const ARQUIVO_TOKEN = cfg.arquivo_token || aqui('./.ig-token.json');
const DOMINIO_LOGIN = 'portal.agenciavic.com.br';
// Token de usuário do sistema (EAA..., não expira) usa a API do Facebook com o ID da conta IG;
// token do login do Instagram (IGAA..., 60 dias) usa graph.instagram.com e "me".
const IG_ID = cfg.ig_user_id || 'me';
const INTERVALO = 30 * 60 * 1000;
const DIA = 24 * 60 * 60 * 1000;
const RENOVAR_APOS = 50 * DIA; // o token de longa duração vale 60 dias
const MAX_POR_POST = 3;

// Usado só se o desafio ainda não existir no portal.
const DESAFIO_PADRAO = {
  nome: 'Desafio Feelin(ados)',
  cliente_id: 8, // FEELIN no portal
  inicio: Date.parse('2026-11-05T00:00:00-03:00'),
  fim: Date.parse('2026-11-23T23:59:59-03:00'),
  pesos: { comentario: 2, marcacao: 1, compartilhamento: 3, interacao: 3 },
  excluidos: ['usefeelin', 'feelinwellness'],
  ig_user: 'usefeelin',
  ultima_sync: null,
};

const log = (...a) => console.log(new Date().toLocaleString('pt-BR'), ...a);

class TokenInvalido extends Error {}

const app = initializeApp(firebaseConfig);
const auth = getAuth(app);
const db = initializeFirestore(app, { ignoreUndefinedProperties: true }, firebaseConfig.firestoreDatabaseId);
if (EMULADOR) {
  connectAuthEmulator(auth, 'http://127.0.0.1:9099', { disableWarnings: true });
  connectFirestoreEmulator(db, '127.0.0.1', 8080);
}

// Entra com a conta de administração do robô (a mesma do robô de avisos serve).
async function entrar() {
  const usuario = String(cfg.usuario).trim().toLowerCase();
  let email = `${usuario}@${DOMINIO_LOGIN}`;
  const l = await getDoc(doc(db, 'logins', usuario));
  if (l.exists() && l.data().email) email = l.data().email;
  await signInWithEmailAndPassword(auth, email, cfg.senha);
  log('Conectado ao portal como', usuario);
}

// ---------- Token do Instagram ----------

const tokenInstagram = (tk) => String(tk).startsWith('IG');

function lerToken() {
  if (!existsSync(ARQUIVO_TOKEN)) throw new TokenInvalido(`Arquivo do token não encontrado (${ARQUIVO_TOKEN}). Veja desafio-instagram/README.md.`);
  const t = JSON.parse(readFileSync(ARQUIVO_TOKEN, 'utf8'));
  if (!t.access_token) throw new TokenInvalido('O arquivo do token não tem "access_token".');
  const obtido = typeof t.obtido_em === 'number' ? t.obtido_em : Date.parse(t.obtido_em || '') || Date.now();
  return { ...t, obtido_em: obtido };
}

async function tokenAtual() {
  let t = lerToken();
  if (!tokenInstagram(t.access_token)) return t.access_token; // usuário do sistema: não vence
  if (!FIXTURE && Date.now() - t.obtido_em > RENOVAR_APOS) {
    const r = await fetch(`https://graph.instagram.com/refresh_access_token?grant_type=ig_refresh_token&access_token=${encodeURIComponent(t.access_token)}`);
    const j = await r.json().catch(() => ({}));
    if (j.access_token) {
      t = { access_token: j.access_token, obtido_em: Date.now(), expira_em: Date.now() + (j.expires_in || 60 * 24 * 3600) * 1000 };
      writeFileSync(ARQUIVO_TOKEN, JSON.stringify(t, null, 2));
      log('Token do Instagram renovado (vale mais 60 dias).');
    } else {
      log('Não consegui renovar o token:', j.error?.message || `HTTP ${r.status}`);
      if (j.error?.code === 190) throw new TokenInvalido('Token do Instagram inválido ou vencido.');
    }
  }
  const expira = t.expira_em || t.obtido_em + 60 * DIA;
  const resta = expira - Date.now();
  if (resta < 7 * DIA) log(`ATENÇÃO: o token do Instagram vence em ${Math.max(0, Math.floor(resta / DIA))} dia(s). Gere outro (README).`);
  return t.access_token;
}

// ---------- API do Instagram ----------

// GET na API; com DESAFIO_FIXTURE, responde com o JSON de teste (chave = caminho, sem paginação).
async function graph(caminho, params, token, parar) {
  if (FIXTURE) {
    const r = FIXTURE[caminho];
    if (r === undefined) throw new Error(`Fixture sem "${caminho}"`);
    if (r.error) return falhaGraph(r.error);
    return r.data || [];
  }
  const itens = [];
  const base = tokenInstagram(token) ? 'https://graph.instagram.com/v23.0' : 'https://graph.facebook.com/v23.0';
  let url = `${base}/${caminho}?${new URLSearchParams({ ...params, access_token: token })}`;
  while (url) {
    const r = await fetch(url);
    const j = await r.json().catch(() => ({}));
    if (!r.ok || j.error) falhaGraph(j.error || { message: `HTTP ${r.status}` });
    itens.push(...(j.data || []));
    url = j.paging?.next || null;
    if (parar && itens.length && parar(itens[itens.length - 1])) break;
  }
  return itens;
}

function falhaGraph(e) {
  if (e.code === 190 || e.type === 'OAuthException') throw new TokenInvalido(`Instagram recusou o token: ${e.message}`);
  throw new Error(`Instagram: ${e.message || 'erro desconhecido'}`);
}

const quando = (ts) => Date.parse(String(ts).replace(/([+-]\d{2})(\d{2})$/, '$1:$2'));

// Comentário que vale: tem pelo menos 2 palavras depois de tirar emoji e pontuação.
const EMOJI = /[\p{Extended_Pictographic}\u{1F3FB}-\u{1F3FF}\u{1F1E6}-\u{1F1FF}️‍⃣]/gu;
function comentarioValido(texto) {
  const limpo = String(texto || '').replace(EMOJI, ' ').replace(/[^\p{L}\p{N}@._\s]/gu, ' ');
  return limpo.split(/\s+/).filter((p) => /[\p{L}\p{N}]/u.test(p)).length >= 2;
}

// Lista de pontos que deveriam existir (id do doc → dados) e as mídias lidas com sucesso.
async function calcularPontos(desafio, token) {
  const excluidos = new Set((desafio.excluidos || []).map((h) => String(h).toLowerCase().replace(/^@+/, '')));
  const peso = desafio.pesos?.comentario ?? 2;
  const corte = desafio.inicio - 120 * DIA;
  const midias = await graph(FIXTURE ? 'me/media' : `${IG_ID}/media`, {
    fields: 'id,permalink,timestamp,comments_count',
    limit: '50',
  }, token, (m) => quando(m.timestamp) < corte);

  const desejados = new Map();
  const lidas = new Set();
  for (const m of midias) {
    if (quando(m.timestamp) < corte) continue;
    if (m.comments_count === 0) {
      lidas.add(m.id);
      continue;
    }
    const comentarios = await graph(`${m.id}/comments`, {
      fields: 'id,text,timestamp,username,from{id,username},replies{id,text,timestamp,username,from{id,username}}',
      limit: '50',
    }, token);
    lidas.add(m.id);
    const todos = [];
    for (const c of comentarios) {
      todos.push(c);
      for (const r of c.replies?.data || []) todos.push(r);
    }
    const porPessoa = new Map();
    for (const c of todos) {
      const handle = String(c.username || c.from?.username || '').toLowerCase();
      const t = quando(c.timestamp);
      if (!handle || excluidos.has(handle)) continue;
      if (!(t >= desafio.inicio && t <= desafio.fim)) continue;
      if (!comentarioValido(c.text)) continue;
      if (!porPessoa.has(handle)) porPessoa.set(handle, []);
      porPessoa.get(handle).push({ c, t });
    }
    for (const [handle, lista] of porPessoa) {
      lista.sort((a, b) => a.t - b.t);
      for (const { c, t } of lista.slice(0, MAX_POR_POST)) {
        desejados.set(`c_${c.id}`, {
          handle, tipo: 'comentario', pontos: peso, origem: 'auto', quando: t, comentario_id: c.id,
          post: m.permalink || '', media_id: m.id, nota: '', por_uid: null, por_nome: 'Instagram',
        });
      }
    }
  }
  return { desejados, lidas };
}

async function carregarDesafio() {
  const ref = doc(db, 'desafios', DESAFIO_ID);
  const s = await getDoc(ref);
  if (s.exists()) return s.data();
  await setDoc(ref, DESAFIO_PADRAO);
  log(`Desafio "${DESAFIO_ID}" criado no portal.`);
  return DESAFIO_PADRAO;
}

async function rodada() {
  const desafio = await carregarDesafio();
  const agora = Date.now();
  // Depois do fim, ainda sincroniza por 2 dias (comentários da última hora e apagados).
  if (agora > desafio.fim + 2 * DIA && !FIXTURE) {
    log('Desafio encerrado; nada a sincronizar.');
    return;
  }
  const token = await tokenAtual();
  const { desejados, lidas } = await calcularPontos(desafio, token);

  const col = collection(db, 'desafios', DESAFIO_ID, 'pontos');
  const existentes = await getDocs(query(col, where('origem', '==', 'auto')));
  const atuais = new Map(existentes.docs.map((d) => [d.id, d.data()]));
  let novos = 0;
  let removidos = 0;
  for (const [id, dados] of desejados) {
    const a = atuais.get(id);
    if (a && a.handle === dados.handle && a.pontos === dados.pontos && a.quando === dados.quando) continue;
    await setDoc(doc(col, id), dados);
    novos++;
  }
  // Ponto que deixou de valer (comentário apagado, ou passou do limite por post). Só mexe nos
  // posts lidos agora, para uma falha num post não apagar os pontos dele.
  for (const [id, a] of atuais) {
    if (desejados.has(id) || !lidas.has(a.media_id)) continue;
    await deleteDoc(doc(col, id));
    removidos++;
  }
  const agoraSync = Date.now();
  await updateDoc(doc(db, 'desafios', DESAFIO_ID), { ultima_sync: agoraSync });
  const ranking = await publicarRanking(desafio, agoraSync);
  log(`Sincronizado: ${desejados.size} comentários valendo, ${novos} gravados, ${removidos} removidos. Ranking público: ${ranking} perfis.`);
}

// Ranking do site público: só a ordem dos @ (sem pontos), a partir de todos os pontos gravados.
// Mesmo critério da tela: mais pontos primeiro; no empate, quem chegou antes à pontuação.
async function publicarRanking(desafio, agoraSync) {
  const fora = new Set((desafio.excluidos || []).map((h) => String(h).toLowerCase().replace(/^@+/, '')));
  const todos = await getDocs(collection(db, 'desafios', DESAFIO_ID, 'pontos'));
  const soma = new Map();
  for (const d of todos.docs) {
    const p = d.data();
    const h = String(p.handle || '').toLowerCase().replace(/^@+/, '');
    if (!h || fora.has(h)) continue;
    const l = soma.get(h) || { h, total: 0, ultimo: 0 };
    l.total += Number(p.pontos) || 0;
    l.ultimo = Math.max(l.ultimo, p.quando || 0);
    soma.set(h, l);
  }
  const ranking = [...soma.values()].filter((l) => l.total > 0).sort((a, b) => b.total - a.total || a.ultimo - b.ultimo).map((l) => l.h);
  await setDoc(doc(db, 'desafios_publicos', DESAFIO_ID), {
    nome: desafio.nome || 'Desafio',
    ig_user: desafio.ig_user || '',
    inicio: desafio.inicio,
    fim: desafio.fim,
    ultima_sync: agoraSync,
    ranking,
  });
  return ranking.length;
}

// Sai deixando o Node terminar sozinho (process.exit com a conexão aberta derruba o Node no
// Windows e perde o código de saída, que o vigia usa).
async function encerrar(codigo) {
  process.exitCode = codigo;
  await signOut(auth).catch(() => {});
  await terminate(db).catch(() => {});
}

await entrar();
log(`Robô do desafio rodando. Desafio: ${DESAFIO_ID}`);
let falhasSeguidas = 0;
for (;;) {
  try {
    await rodada();
    falhasSeguidas = 0;
  } catch (e) {
    if (e instanceof TokenInvalido) {
      log('ERRO DE TOKEN:', e.message, '— gere um token novo (desafio-instagram/README.md).');
      await encerrar(2);
      break;
    }
    log('Erro na sincronização:', e.message);
    if (++falhasSeguidas >= 6) {
      await encerrar(1); // o vigia reinicia
      break;
    }
  }
  if (UMA_VEZ) {
    await encerrar(0);
    break;
  }
  await new Promise((r) => setTimeout(r, INTERVALO));
}
