// Partes comuns do site do Desafio Feelin(adas): Firebase, marca e arte do story.
import { initializeApp } from 'https://www.gstatic.com/firebasejs/10.12.2/firebase-app.js';
import { initializeFirestore, connectFirestoreEmulator } from 'https://www.gstatic.com/firebasejs/10.12.2/firebase-firestore.js';
import { getAuth, connectAuthEmulator } from 'https://www.gstatic.com/firebasejs/10.12.2/firebase-auth.js';
import { FIREBASE, FIRESTORE_DB, LOGO_D, LOGO_VIEWBOX } from './base.js';
import { TITULO_STORY } from './titulo-story.js';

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
  await Promise.all([
    document.fonts.load(`800 40px 'Bricolage Grotesque'`),
    document.fonts.load(`800 40px Inter`),
    document.fonts.load(`700 40px Inter`),
    document.fonts.load(`600 40px Inter`),
  ]).catch(() => undefined);
}

// Troféu desenhado (ícone do 1º lugar): copa, alças, haste e base, com brilhinhos.
function trofeu(x, cx, cy, tam, cor, brilho) {
  const u = tam / 100;
  x.save();
  x.translate(cx, cy);
  x.rotate(0.12);
  x.fillStyle = cor;
  x.strokeStyle = cor;
  x.lineJoin = 'round';
  x.lineCap = 'round';
  // Alças.
  x.lineWidth = 9 * u;
  x.beginPath();
  x.moveTo(-30 * u, -36 * u);
  x.bezierCurveTo(-58 * u, -38 * u, -60 * u, -4 * u, -26 * u, 4 * u);
  x.moveTo(30 * u, -36 * u);
  x.bezierCurveTo(58 * u, -38 * u, 60 * u, -4 * u, 26 * u, 4 * u);
  x.stroke();
  // Copa.
  x.beginPath();
  x.moveTo(-36 * u, -46 * u);
  x.lineTo(36 * u, -46 * u);
  x.bezierCurveTo(36 * u, 4 * u, 18 * u, 18 * u, 0, 18 * u);
  x.bezierCurveTo(-18 * u, 18 * u, -36 * u, 4 * u, -36 * u, -46 * u);
  x.fill();
  // Haste e base.
  roundRect(x, -7 * u, 14 * u, 14 * u, 20 * u, 4 * u);
  x.fill();
  roundRect(x, -26 * u, 32 * u, 52 * u, 14 * u, 6 * u);
  x.fill();
  // Estrela na copa.
  x.fillStyle = brilho;
  estrela(x, 0, -18 * u, 13 * u);
  x.restore();
  // Brilhinhos em volta.
  x.fillStyle = cor;
  estrela(x, cx - 62 * u, cy - 44 * u, 10 * u);
  estrela(x, cx + 60 * u, cy - 50 * u, 7 * u);
  estrela(x, cx + 58 * u, cy + 34 * u, 6 * u);
}

function estrela(x, cx, cy, r) {
  x.beginPath();
  for (let k = 0; k < 8; k++) {
    const a = (k / 8) * Math.PI * 2 - Math.PI / 2;
    const rr = k % 2 ? r * 0.38 : r;
    x.lineTo(cx + Math.cos(a) * rr, cy + Math.sin(a) * rr);
  }
  x.closePath();
  x.fill();
}

// Desenha uma linha da chamada (vetor da Bootzy) centralizada, com largura e giro dados.
function chamada(x, linha, cx, topo, largura, cor, giro = 0) {
  const t = TITULO_STORY[linha];
  const s = largura / t.w;
  const alt = t.h * s;
  x.save();
  x.translate(cx, topo + alt / 2);
  x.rotate(giro);
  x.scale(s, s);
  x.translate(-(t.x1 + t.w / 2), -(t.y1 + t.h / 2));
  const p = new Path2D(t.d);
  // Sombra "carimbada" em violeta, deslocada, para dar peso.
  x.save();
  x.translate(5 / s * 1.4, 7 / s * 1.4);
  x.fillStyle = VIOLET;
  x.fill(p);
  x.restore();
  x.fillStyle = cor;
  x.fill(p);
  x.restore();
  return alt;
}

export function desenharStory(canvas, handles, fim) {
  const x = canvas.getContext('2d');
  const W = 1080;
  const H = 1920;
  canvas.width = W;
  canvas.height = H;
  x.fillStyle = DEEP;
  x.fillRect(0, 0, W, H);

  // Grafismo da marca: elipses giradas (sem rosa).
  const elipse = (cx, cy, rx, ry, a, cor, contorno = false) => {
    x.beginPath();
    x.ellipse(cx, cy, rx, ry, a, 0, Math.PI * 2);
    if (contorno) {
      x.strokeStyle = cor;
      x.lineWidth = 6;
      x.stroke();
    } else {
      x.fillStyle = cor;
      x.fill();
    }
  };
  elipse(80, 420, 560, 250, -0.6, 'rgba(184,99,250,0.30)');
  elipse(1040, 1120, 520, 230, -0.6, 'rgba(184,99,250,0.20)');
  elipse(980, 250, 250, 105, 0.5, LIME, true);
  elipse(60, 1880, 250, 100, 0.5, LIME, true);

  // Logo pequeno no topo.
  const vb = LOGO_VIEWBOX.split(' ').map(Number);
  const lw = 190;
  const s = lw / vb[2];
  x.save();
  x.translate((W - lw) / 2 - vb[0] * s, 200 - vb[1] * s);
  x.scale(s, s);
  x.fillStyle = CLOUD;
  x.fill(new Path2D(LOGO_D));
  x.restore();

  // Chamada em Bootzy: "olha quem tá / feelin(ada)!"
  const a1 = chamada(x, 'olha quem tá', W / 2, 300, 800, CLOUD, -0.02);
  chamada(x, 'feelin(ada)!', W / 2, 300 + a1 + 26, 960, LIME, -0.05);

  // Selo do prêmio.
  x.save();
  x.translate(W / 2, 800);
  x.rotate(0.035);
  x.fillStyle = CLOUD;
  roundRect(x, -390, -50, 780, 100, 50);
  x.fill();
  x.fillStyle = DEEP;
  x.textAlign = 'center';
  x.font = `800 44px ${FONTE_TITULO}`;
  x.fillText('3 meses de Feelin grátis pro 1º', 0, 15);
  x.restore();

  // Só o pódio (1º a 3º). Vaga sem ninguém vira convite.
  const M = 80;
  const linha = (i, y, h, fundo, corTexto, corPos, fundoPos, tamanho, reservaDireita = 0) => {
    const nome = handles[i];
    if (nome) {
      x.fillStyle = fundo;
      roundRect(x, M, y, W - 2 * M, h, h / 2);
      x.fill();
    } else {
      x.save();
      x.setLineDash([14, 12]);
      x.strokeStyle = 'rgba(240,230,253,0.45)';
      x.lineWidth = 3;
      roundRect(x, M + 2, y + 2, W - 2 * M - 4, h - 4, h / 2);
      x.stroke();
      x.restore();
    }
    const r = h / 2 - 9;
    x.fillStyle = nome ? fundoPos : 'rgba(240,230,253,0.14)';
    x.beginPath();
    x.arc(M + h / 2, y + h / 2, r, 0, Math.PI * 2);
    x.fill();
    x.fillStyle = nome ? corPos : CLOUD;
    x.textAlign = 'center';
    x.font = `800 ${Math.round(r * 1.05)}px ${FONTE_TITULO}`;
    x.fillText(String(i + 1), M + h / 2, y + h / 2 + r * 0.37);
    x.textAlign = 'left';
    const tx = M + h + 14;
    if (nome) {
      // @ comprido: diminui a letra (até 60%) antes de cortar com reticências.
      const max = W - M - 30 - reservaDireita - tx;
      let t = tamanho;
      x.font = `800 ${t}px ${FONTE_TEXTO}`;
      while (t > tamanho * 0.6 && x.measureText(`@${nome}`).width > max) {
        t -= 2;
        x.font = `800 ${t}px ${FONTE_TEXTO}`;
      }
      x.fillStyle = corTexto;
      x.fillText(corta(x, `@${nome}`, max), tx, y + h / 2 + t * 0.36);
    } else {
      x.fillStyle = 'rgba(240,230,253,0.8)';
      x.font = `600 ${Math.round(tamanho * 0.8)}px ${FONTE_TEXTO}`;
      x.fillText('esse lugar pode ser seu', tx, y + h / 2 + tamanho * 0.29);
    }
  };
  let y = 930;
  const h1 = 160;
  linha(0, y, h1, LIME, DEEP, LIME, DEEP, 62, 120);
  // Prêmio: troféu ao lado do nome do 1º lugar.
  if (handles[0]) trofeu(x, W - M - 82, y + h1 / 2 + 2, 112, DEEP, LIME);
  y += h1 + 22;
  linha(1, y, 124, VIOLET, DEEP, CLOUD, DEEP, 50);
  y += 124 + 18;
  linha(2, y, 124, VIOLET, DEEP, CLOUD, DEEP, 50);
  y += 124;

  // Como participar.
  y += 70;
  x.fillStyle = CLOUD;
  roundRect(x, M - 20, y, W - 2 * (M - 20), 150, 40);
  x.fill();
  x.textAlign = 'center';
  x.fillStyle = DEEP;
  x.font = `800 48px ${FONTE_TITULO}`;
  x.fillText('quer entrar nessa lista?', W / 2, y + 64);
  x.fillStyle = '#7a2fc4';
  x.fillText('é só interagir com a gente!', W / 2, y + 120);

  // Rodapé.
  x.fillStyle = '#b9a8e0';
  x.font = `500 24px ${FONTE_TEXTO}`;
  x.fillText(`ranking de ${dia(Date.now())} · completo em desafio-feelinadas.web.app`, W / 2, y + 204);
  x.fillStyle = '#8d7cbc';
  x.font = `400 20px ${FONTE_TEXTO}`;
  x.fillText('Ação não patrocinada nem administrada pelo Instagram.', W / 2, y + 238);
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
