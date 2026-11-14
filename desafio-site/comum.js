// Partes comuns do site do Desafio Feelin(ados): Firebase, marca e arte do story.
import { initializeApp } from 'https://www.gstatic.com/firebasejs/10.12.2/firebase-app.js';
import { initializeFirestore, connectFirestoreEmulator } from 'https://www.gstatic.com/firebasejs/10.12.2/firebase-firestore.js';
import { getAuth, connectAuthEmulator } from 'https://www.gstatic.com/firebasejs/10.12.2/firebase-auth.js';
import { FIREBASE, FIRESTORE_DB, LOGO_D, LOGO_VIEWBOX } from './base.js';

// ?emulador=1 usa o simulador local (teste), nunca o banco real.
const EMULADOR = new URLSearchParams(location.search).get('emulador') === '1';
const app = initializeApp(EMULADOR ? { ...FIREBASE, projectId: 'demo-portal-vic' } : FIREBASE);
export const db = initializeFirestore(app, {}, FIRESTORE_DB);
export const auth = getAuth(app);
if (EMULADOR) {
  connectFirestoreEmulator(db, '127.0.0.1', 8080);
  connectAuthEmulator(auth, 'http://127.0.0.1:9099', { disableWarnings: true });
}

export const DESAFIO_ID = new URLSearchParams(location.search).get('d') || 'feelin-black';

// Paleta Feelin (manual + KV, sem rosa).
export const DEEP = '#200f46';
export const VIOLET = '#b863fa';
export const CLOUD = '#f0e6fd';
export const LIME = '#daff5e';
export const FONTE_TITULO = "'Bricolage Grotesque', 'Archivo Black', sans-serif";
export const FONTE_TEXTO = "'Inter', system-ui, sans-serif";

export const logoSvg = (cor, classe = 'logo') =>
  `<svg viewBox="${LOGO_VIEWBOX}" class="${classe}" role="img" aria-label="Feelin"><path d="${LOGO_D}" fill="${cor}"/></svg>`;

export const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
export const limpa = (h) => String(h || '').trim().toLowerCase().replace(/^@+/, '');

const TZ = { timeZone: 'America/Sao_Paulo' };
export const dataHora = (ms) =>
  ms ? new Date(ms).toLocaleString('pt-BR', { ...TZ, day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' }).replace(',', ' às') : '';
export const dia = (ms) => (ms ? new Date(ms).toLocaleDateString('pt-BR', { ...TZ, day: '2-digit', month: '2-digit' }) : '');

export function faltam(fim, agora = Date.now()) {
  const ms = fim - agora;
  if (ms <= 0) return 'encerrado';
  const d = Math.floor(ms / 864e5);
  const h = Math.floor((ms % 864e5) / 36e5);
  const m = Math.floor((ms % 36e5) / 6e4);
  if (d > 0) return `${d} ${d > 1 ? 'dias' : 'dia'} e ${h}h`;
  return h > 0 ? `${h}h e ${m}min` : `${m} min`;
}

// Mesmo critério do robô: mais pontos primeiro; no empate, quem chegou antes à pontuação.
export function calcula(pontos, excluidos = []) {
  const fora = new Set(excluidos.map(limpa));
  const m = new Map();
  for (const p of pontos) {
    const h = limpa(p.handle);
    if (!h || fora.has(h)) continue;
    const l = m.get(h) || { handle: h, total: 0, ultimo: 0, comentarios: 0 };
    l.total += Number(p.pontos) || 0;
    if (p.tipo === 'comentario') l.comentarios += 1;
    l.ultimo = Math.max(l.ultimo, p.quando || 0);
    m.set(h, l);
  }
  return [...m.values()].filter((l) => l.total > 0).sort((a, b) => b.total - a.total || a.ultimo - b.ultimo);
}

// ---------- Arte 9:16 do story: só posição e @, sem pontos ----------

export async function fontesProntas() {
  if (!document.fonts?.load) return;
  await Promise.all([document.fonts.load(`800 40px 'Bricolage Grotesque'`), document.fonts.load(`700 40px Inter`)]).catch(() => undefined);
}

export function desenharStory(canvas, handles, fim) {
  const x = canvas.getContext('2d');
  const W = 1080;
  const H = 1920;
  canvas.width = W;
  canvas.height = H;
  x.fillStyle = DEEP;
  x.fillRect(0, 0, W, H);
  x.fillStyle = 'rgba(184,99,250,0.22)';
  x.beginPath();
  x.ellipse(120, 360, 520, 260, -0.65, 0, Math.PI * 2);
  x.fill();
  x.beginPath();
  x.ellipse(1000, 1680, 560, 280, -0.65, 0, Math.PI * 2);
  x.fill();

  const vb = LOGO_VIEWBOX.split(' ').map(Number);
  const lw = 300;
  const s = lw / vb[2];
  x.save();
  x.translate((W - lw) / 2 - vb[0] * s, 140 - vb[1] * s);
  x.scale(s, s);
  x.fillStyle = CLOUD;
  x.fill(new Path2D(LOGO_D));
  x.restore();

  x.textAlign = 'center';
  x.fillStyle = CLOUD;
  x.font = `800 92px ${FONTE_TITULO}`;
  x.fillText('desafio', W / 2, 360);
  x.fillStyle = LIME;
  x.fillText('feelin(ados)', W / 2, 452);
  x.fillStyle = '#cdbdf0';
  x.font = `500 34px ${FONTE_TEXTO}`;
  x.fillText(`top 10 até ${dia(Date.now())}`, W / 2, 520);

  const top = handles.slice(0, 10);
  const y0 = 600;
  const alt = 92;
  if (!top.length) {
    x.fillStyle = CLOUD;
    x.font = `600 44px ${FONTE_TEXTO}`;
    x.fillText('o placar começa agora', W / 2, y0 + 200);
  }
  top.forEach((h, i) => {
    const y = y0 + i * alt;
    const hh = alt - 14;
    const lider = i === 0;
    x.fillStyle = lider ? LIME : 'rgba(240,230,253,0.08)';
    roundRect(x, 90, y, W - 180, hh, 28);
    x.fill();
    x.fillStyle = lider ? DEEP : i < 3 ? VIOLET : 'rgba(240,230,253,0.16)';
    x.beginPath();
    x.arc(150, y + hh / 2, 28, 0, Math.PI * 2);
    x.fill();
    x.fillStyle = lider ? LIME : i < 3 ? DEEP : CLOUD;
    x.font = `800 30px ${FONTE_TITULO}`;
    x.textAlign = 'center';
    x.fillText(String(i + 1), 150, y + hh / 2 + 11);
    x.textAlign = 'left';
    x.fillStyle = lider ? DEEP : CLOUD;
    x.font = `700 40px ${FONTE_TEXTO}`;
    x.fillText(corta(x, `@${h}`, W - 330), 200, y + hh / 2 + 14);
  });

  x.textAlign = 'center';
  x.fillStyle = LIME;
  roundRect(x, 140, 1560, W - 280, 110, 55);
  x.fill();
  x.fillStyle = DEEP;
  x.font = `800 44px ${FONTE_TITULO}`;
  x.fillText('1º lugar leva 3 meses de Feelin', W / 2, 1630);
  x.fillStyle = CLOUD;
  x.font = `500 34px ${FONTE_TEXTO}`;
  x.fillText(`comente nos nossos posts até ${dia(fim) || '23/11'}`, W / 2, 1730);
  x.fillStyle = '#9d8cc6';
  x.font = `400 24px ${FONTE_TEXTO}`;
  x.fillText('Ação não patrocinada nem administrada pelo Instagram.', W / 2, 1790);
}

function roundRect(x, a, b, w, h, r) {
  x.beginPath();
  x.moveTo(a + r, b);
  x.arcTo(a + w, b, a + w, b + h, r);
  x.arcTo(a + w, b + h, a, b + h, r);
  x.arcTo(a, b + h, a, b, r);
  x.arcTo(a, b, a + w, b, r);
  x.closePath();
}

function corta(x, t, max) {
  if (x.measureText(t).width <= max) return t;
  while (t.length > 2 && x.measureText(`${t}…`).width > max) t = t.slice(0, -1);
  return `${t}…`;
}
