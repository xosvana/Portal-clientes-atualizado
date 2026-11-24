// Partes comuns do site do Desafio Feelin(adas): Firebase, marca e arte do story.
import { initializeApp } from 'https://www.gstatic.com/firebasejs/10.12.2/firebase-app.js';
import { initializeFirestore, connectFirestoreEmulator } from 'https://www.gstatic.com/firebasejs/10.12.2/firebase-firestore.js';
import { getAuth, connectAuthEmulator } from 'https://www.gstatic.com/firebasejs/10.12.2/firebase-auth.js';
import { FIREBASE, FIRESTORE_DB, LOGO_D, LOGO_VIEWBOX } from './base.js';
import { TITULO_STORY } from './titulo-story.js';
import { TITULO_COMPARTILHAR } from './titulo-compartilhar.js';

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
// Mesmo sistema do site público (colagem Gen Z): fundo roxo com grão, estrelinhas e rabisco,
// título-adesivo em Bootzy com borda de papel, cartão de papel lilás com o pódio,
// troféu-adesivo e botão lima. 4 cores, Bootzy + Inter, giros pequenos, sombra "adesivo".

export async function fontesProntas() {
  if (!document.fonts?.load) return;
  await Promise.all([
    document.fonts.load(`800 40px Inter`),
    document.fonts.load(`700 40px Inter`),
    document.fonts.load(`italic 600 40px Inter`),
    document.fonts.load(`500 40px Inter`),
  ]).catch(() => undefined);
}

const GRAU = Math.PI / 180;

// Sombra "adesivo" do site (0 3px 0 + 0 10px 24px), escalada para o story.
function comSombra(x, desenha) {
  x.save();
  x.shadowColor = 'rgba(10,4,30,0.35)';
  x.shadowBlur = 48;
  x.shadowOffsetY = 22;
  desenha();
  x.restore();
  x.save();
  x.shadowColor = 'rgba(0,0,0,0.18)';
  x.shadowBlur = 0;
  x.shadowOffsetY = 7;
  desenha();
  x.restore();
  desenha();
}

// Estrelinha de 4 pontas (mesmo desenho do site).
function brilho(x, cx, cy, tam, cor, giro = 0) {
  const u = tam / 20;
  x.save();
  x.translate(cx, cy);
  x.rotate(giro);
  x.scale(u, u);
  x.fillStyle = cor;
  x.fill(new Path2D('M0-10Q1.2-1.2 10 0Q1.2 1.2 0 10Q-1.2 1.2-10 0Q-1.2-1.2 0-10Z'));
  x.restore();
}

// Troféu (mesmo do site): copa e alças lima, estrela roxa na copa.
function trofeu(x, cx, cy, tam) {
  const u = tam / 100;
  x.save();
  x.translate(cx, cy);
  x.fillStyle = LIME;
  x.strokeStyle = LIME;
  x.lineJoin = 'round';
  x.lineCap = 'round';
  x.lineWidth = 9 * u;
  x.beginPath();
  x.moveTo(-30 * u, -36 * u);
  x.bezierCurveTo(-58 * u, -38 * u, -60 * u, -4 * u, -26 * u, 4 * u);
  x.moveTo(30 * u, -36 * u);
  x.bezierCurveTo(58 * u, -38 * u, 60 * u, -4 * u, 26 * u, 4 * u);
  x.stroke();
  x.beginPath();
  x.moveTo(-36 * u, -46 * u);
  x.lineTo(36 * u, -46 * u);
  x.bezierCurveTo(36 * u, 4 * u, 18 * u, 18 * u, 0, 18 * u);
  x.bezierCurveTo(-18 * u, 18 * u, -36 * u, 4 * u, -36 * u, -46 * u);
  x.fill();
  roundRect(x, -7 * u, 14 * u, 14 * u, 20 * u, 4 * u);
  x.fill();
  roundRect(x, -26 * u, 32 * u, 52 * u, 14 * u, 6 * u);
  x.fill();
  x.fillStyle = DEEP;
  x.beginPath();
  const pts = [[0, -31], [4, -22], [13, -18], [4, -14], [0, -5], [-4, -14], [-13, -18], [-4, -22]];
  pts.forEach(([a, b], k) => (k ? x.lineTo(a * u, b * u) : x.moveTo(a * u, b * u)));
  x.closePath();
  x.fill();
  x.restore();
}

// Título-adesivo: contorno grosso cor de papel por baixo, letra por cima (igual ao site).
// cx = centro horizontal; topo = y de cima; devolve a altura ocupada.
function adesivo(x, linha, cx, topo, largura, cor, giro) {
  const t = TITULO_STORY[linha] || TITULO_COMPARTILHAR[linha];
  const borda = 20; // px no story
  const s = largura / t.w;
  const alt = t.h * s;
  const p = new Path2D(t.d);
  x.save();
  x.translate(cx, topo + alt / 2);
  x.rotate(giro);
  x.scale(s, s);
  x.translate(-(t.x1 + t.w / 2), -(t.y1 + t.h / 2));
  x.lineJoin = 'round';
  x.lineWidth = (borda * 2) / s;
  x.strokeStyle = CLOUD;
  x.fillStyle = CLOUD;
  comSombra(x, () => {
    x.stroke(p);
    x.fill(p);
  });
  x.fillStyle = cor;
  x.fill(p);
  x.restore();
  return alt;
}

// Grão de papel/foto por cima de tudo (como o ::after do site).
function grao(x, W, H) {
  const tile = document.createElement('canvas');
  tile.width = tile.height = 240;
  const t = tile.getContext('2d');
  const img = t.createImageData(240, 240);
  for (let i = 0; i < img.data.length; i += 4) {
    const v = Math.random() * 255;
    img.data[i] = img.data[i + 1] = img.data[i + 2] = v;
    img.data[i + 3] = 255;
  }
  t.putImageData(img, 0, 0);
  x.save();
  x.globalAlpha = 0.14;
  x.globalCompositeOperation = 'overlay';
  x.fillStyle = x.createPattern(tile, 'repeat');
  x.fillRect(0, 0, W, H);
  x.restore();
}

export function desenharStory(canvas, handles, fim) {
  const x = canvas.getContext('2d');
  const W = 1080;
  const H = 1920;
  canvas.width = W;
  canvas.height = H;
  x.fillStyle = DEEP;
  x.fillRect(0, 0, W, H);

  // Rabiscos e brilhinhos, sempre nas mesmas 2 cores.
  brilho(x, 104, 300, 68, LIME, -12 * GRAU);
  brilho(x, 1000, 560, 40, VIOLET);
  brilho(x, 960, 250, 50, LIME, 10 * GRAU);
  brilho(x, 990, 1690, 44, VIOLET, 8 * GRAU);
  brilho(x, 86, 1640, 34, LIME);
  x.save();
  x.translate(64, 742);
  x.rotate(-8 * GRAU);
  x.scale(1.9, 1.9);
  x.strokeStyle = VIOLET;
  x.lineWidth = 4;
  x.lineCap = 'round';
  x.stroke(new Path2D('M3 18C14 4 20 28 31 15S48 4 58 16 76 28 86 12 96 8 97 10'));
  x.restore();

  // Logo no topo.
  const vb = LOGO_VIEWBOX.split(' ').map(Number);
  const lw = 176;
  const s = lw / vb[2];
  x.save();
  x.translate((W - lw) / 2 - vb[0] * s, 176 - vb[1] * s);
  x.scale(s, s);
  x.fillStyle = CLOUD;
  x.fill(new Path2D(LOGO_D));
  x.restore();

  // Título-adesivo: "olha quem tá" (violeta, menor, puxado pra esquerda) + "feelin(ada)!" (roxo).
  const a1 = adesivo(x, 'olha quem tá', W / 2 - 70, 340, 640, VIOLET, -4 * GRAU);
  adesivo(x, 'feelin(ada)!', W / 2, 340 + a1 + 26, 880, DEEP, -2 * GRAU);

  // Balão de chat com o prêmio, colado no título.
  x.save();
  x.translate(W / 2 + 170, 760);
  x.rotate(3 * GRAU);
  x.font = `800 40px Inter`;
  const premio = '3 meses de Feelin grátis pra 1ª!';
  const bw = x.measureText(premio).width + 64;
  const bh = 86;
  x.fillStyle = CLOUD;
  comSombra(x, () => {
    x.beginPath();
    x.roundRect(-bw / 2, -bh / 2, bw, bh, [44, 44, 44, 14]);
    x.fill();
  });
  x.fillStyle = DEEP;
  x.textAlign = 'center';
  x.fillText(premio, 0, 14);
  x.restore();

  // Cartão de papel com o pódio (1º a 3º). Vaga sem ninguém vira convite.
  const cx0 = 76;
  const cw = W - 2 * cx0;
  const cy0 = 880;
  const ch = 600;
  x.save();
  x.translate(W / 2, cy0 + ch / 2);
  x.rotate(-1 * GRAU);
  x.translate(-W / 2, -(cy0 + ch / 2));
  x.fillStyle = CLOUD;
  comSombra(x, () => {
    x.beginPath();
    x.roundRect(cx0, cy0, cw, ch, 14);
    x.fill();
  });

  const px = cx0 + 40;
  const pmax = cx0 + cw - 40;
  const tracejado = (y) => {
    x.save();
    x.setLineDash([12, 10]);
    x.strokeStyle = 'rgba(32,15,70,0.2)';
    x.lineWidth = 4;
    x.beginPath();
    x.moveTo(px, y);
    x.lineTo(pmax, y);
    x.stroke();
    x.restore();
  };
  const bolinha = (cx, cy, r, i, vaga, giro) => {
    x.save();
    x.translate(cx, cy);
    x.rotate(giro);
    x.beginPath();
    x.arc(0, 0, r, 0, Math.PI * 2);
    if (vaga) {
      x.strokeStyle = 'rgba(32,15,70,0.3)';
      x.lineWidth = 5;
      x.stroke();
    } else if (i === 0) {
      x.fillStyle = LIME;
      x.fill();
      x.strokeStyle = DEEP;
      x.lineWidth = 7;
      x.beginPath();
      x.arc(0, 0, r - 3.5, 0, Math.PI * 2);
      x.stroke();
    } else {
      x.fillStyle = VIOLET;
      x.fill();
    }
    x.fillStyle = vaga ? 'rgba(32,15,70,0.45)' : DEEP;
    x.textAlign = 'center';
    x.font = `800 ${Math.round(r * 0.86)}px Inter`;
    x.fillText(`${i + 1}º`, 0, r * 0.31);
    x.restore();
  };
  const nomeAjustado = (txt, tam, max) => {
    let t = tam;
    x.font = `800 ${t}px Inter`;
    while (t > tam * 0.6 && x.measureText(txt).width > max) {
      t -= 2;
      x.font = `800 ${t}px Inter`;
    }
    return corta(x, txt, max);
  };
  const vagaTexto = (tx, y) => {
    x.fillStyle = 'rgba(32,15,70,0.5)';
    x.font = `italic 600 38px Inter`;
    x.textAlign = 'left';
    x.fillText('esse lugar pode ser seu', tx, y);
  };

  // 1º: bolinha lima em cima, @ inteiro embaixo com marca-texto lima.
  let y = cy0 + 40;
  bolinha(px + 58, y + 58, 58, 0, !handles[0], -4 * GRAU);
  if (handles[0]) {
    const nome = nomeAjustado(`@${handles[0]}`, 64, pmax - px - 20);
    const tw = x.measureText(nome).width;
    const base = y + 116 + 92;
    x.fillStyle = LIME;
    x.save();
    x.beginPath();
    x.moveTo(px - 6, base - 46);
    x.lineTo(px + tw + 14, base - 50);
    x.lineTo(px + tw + 8, base + 14);
    x.lineTo(px - 10, base + 12);
    x.closePath();
    x.fill();
    x.restore();
    x.fillStyle = DEEP;
    x.textAlign = 'left';
    x.fillText(nome, px + 4, base);
  } else {
    vagaTexto(px + 140, y + 72);
  }
  y += 116 + 130;
  tracejado(y);

  // 2º e 3º: bolinha violeta à esquerda, @ ao lado.
  for (const i of [1, 2]) {
    const lh = 150;
    const cy = y + lh / 2;
    bolinha(px + 50, cy, 50, i, !handles[i], (i === 1 ? 3 : -2) * GRAU);
    const tx = px + 100 + 30;
    if (handles[i]) {
      const nome = nomeAjustado(`@${handles[i]}`, 46, pmax - tx);
      x.fillStyle = DEEP;
      x.textAlign = 'left';
      x.fillText(nome, tx, cy + 16);
    } else {
      vagaTexto(tx, cy + 13);
    }
    y += lh;
    if (i === 1) tracejado(y);
  }
  x.restore();

  // Troféu-adesivo saindo do canto do papel.
  if (handles[0]) {
    x.save();
    x.translate(cx0 + cw - 30, cy0 + 20);
    x.rotate(12 * GRAU);
    comSombra(x, () => {
      x.beginPath();
      x.arc(0, 0, 95, 0, Math.PI * 2);
      x.fillStyle = CLOUD;
      x.fill();
    });
    x.beginPath();
    x.arc(0, 0, 83, 0, Math.PI * 2);
    x.fillStyle = DEEP;
    x.fill();
    trofeu(x, 0, 6, 100);
    x.restore();
  }

  // Chamada final + botão lima (igual ao do site).
  x.textAlign = 'center';
  x.fillStyle = CLOUD;
  x.font = `800 46px Inter`;
  x.fillText('quer entrar nessa lista?', W / 2, 1572);
  const bw2 = 780;
  const bh2 = 118;
  const bx = (W - bw2) / 2;
  const by = 1606;
  x.fillStyle = VIOLET;
  x.beginPath();
  x.roundRect(bx - 7, by - 7 + 14, bw2 + 14, bh2 + 14, 999);
  x.fill();
  x.fillStyle = DEEP;
  x.beginPath();
  x.roundRect(bx - 7, by - 7, bw2 + 14, bh2 + 14, 999);
  x.fill();
  x.fillStyle = LIME;
  x.beginPath();
  x.roundRect(bx, by, bw2, bh2, 999);
  x.fill();
  x.fillStyle = DEEP;
  x.font = `800 42px Inter`;
  x.fillText('é só interagir com a gente!', W / 2, by + bh2 / 2 + 15);

  // Rodapé.
  x.globalAlpha = 0.5;
  x.fillStyle = CLOUD;
  x.font = `500 24px Inter`;
  x.fillText(`ranking de ${dia(Date.now())} · completo em desafio-feelinadas.web.app`, W / 2, 1800);
  x.font = `500 20px Inter`;
  x.fillText('Ação não patrocinada nem administrada pelo Instagram.', W / 2, 1836);
  x.globalAlpha = 1;

  grao(x, W, H);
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

// ---------- Arte 9:16 "compartilhar nos stories" (página pública, personalizada) ----------
// posicao = número (1, 2, …) se o @ está no ranking; null se ainda não está.

function fundoStory(x, W, H) {
  x.fillStyle = DEEP;
  x.fillRect(0, 0, W, H);
  brilho(x, 104, 300, 68, LIME, -12 * GRAU);
  brilho(x, 1000, 560, 40, VIOLET);
  brilho(x, 960, 250, 50, LIME, 10 * GRAU);
  brilho(x, 990, 1690, 44, VIOLET, 8 * GRAU);
  brilho(x, 86, 1640, 34, LIME);
  x.save();
  x.translate(64, 742);
  x.rotate(-8 * GRAU);
  x.scale(1.9, 1.9);
  x.strokeStyle = VIOLET;
  x.lineWidth = 4;
  x.lineCap = 'round';
  x.stroke(new Path2D('M3 18C14 4 20 28 31 15S48 4 58 16 76 28 86 12 96 8 97 10'));
  x.restore();
  const vb = LOGO_VIEWBOX.split(' ').map(Number);
  const lw = 176;
  const s = lw / vb[2];
  x.save();
  x.translate((W - lw) / 2 - vb[0] * s, 176 - vb[1] * s);
  x.scale(s, s);
  x.fillStyle = CLOUD;
  x.fill(new Path2D(LOGO_D));
  x.restore();
}

// Balão de chat (papel), centrado em (cx, cy).
function balao(x, texto, cx, cy, giro, tam = 40) {
  x.save();
  x.translate(cx, cy);
  x.rotate(giro);
  x.font = `800 ${tam}px Inter`;
  const bw = x.measureText(texto).width + tam * 1.6;
  const bh = tam * 2.15;
  x.fillStyle = CLOUD;
  comSombra(x, () => {
    x.beginPath();
    x.roundRect(-bw / 2, -bh / 2, bw, bh, [bh / 2, bh / 2, bh / 2, 14]);
    x.fill();
  });
  x.fillStyle = DEEP;
  x.textAlign = 'center';
  x.fillText(texto, 0, tam * 0.36);
  x.restore();
}

// Texto com marca-texto lima de ponta torta (igual ao 1º lugar do site).
function grifado(x, texto, cx, base, tam) {
  x.font = `800 ${tam}px Inter`;
  const tw = x.measureText(texto).width;
  const a = cx - tw / 2;
  x.fillStyle = LIME;
  x.beginPath();
  x.moveTo(a - 12, base - tam * 0.72);
  x.lineTo(a + tw + 16, base - tam * 0.78);
  x.lineTo(a + tw + 10, base + tam * 0.22);
  x.lineTo(a - 16, base + tam * 0.19);
  x.closePath();
  x.fill();
  x.fillStyle = DEEP;
  x.textAlign = 'center';
  x.fillText(texto, cx, base);
}

// Quebra um texto em linhas que caibam em "max".
function quebra(x, texto, max) {
  const linhas = [];
  let atual = '';
  for (const p of texto.split(' ')) {
    const t = atual ? `${atual} ${p}` : p;
    if (x.measureText(t).width > max && atual) {
      linhas.push(atual);
      atual = p;
    } else atual = t;
  }
  if (atual) linhas.push(atual);
  return linhas;
}

// Botão lima com aro roxo e sombra violeta (igual ao do site).
function botaoLima(x, texto, cy, W) {
  x.font = `800 44px Inter`;
  const bw = Math.max(560, x.measureText(texto).width + 120);
  const bh = 118;
  const bx = (W - bw) / 2;
  const by = cy - bh / 2;
  x.fillStyle = VIOLET;
  x.beginPath();
  x.roundRect(bx - 7, by + 7, bw + 14, bh + 14, 999);
  x.fill();
  x.fillStyle = DEEP;
  x.beginPath();
  x.roundRect(bx - 7, by - 7, bw + 14, bh + 14, 999);
  x.fill();
  x.fillStyle = LIME;
  x.beginPath();
  x.roundRect(bx, by, bw, bh, 999);
  x.fill();
  x.fillStyle = DEEP;
  x.textAlign = 'center';
  x.fillText(texto, W / 2, cy + 16);
}

function trofeuAdesivo(x, cx, cy) {
  x.save();
  x.translate(cx, cy);
  x.rotate(12 * GRAU);
  comSombra(x, () => {
    x.beginPath();
    x.arc(0, 0, 95, 0, Math.PI * 2);
    x.fillStyle = CLOUD;
    x.fill();
  });
  x.beginPath();
  x.arc(0, 0, 83, 0, Math.PI * 2);
  x.fillStyle = DEEP;
  x.fill();
  trofeu(x, 0, 6, 100);
  x.restore();
}

export function desenharCompartilhar(canvas, handle, posicao, fim) {
  const x = canvas.getContext('2d');
  const W = 1080;
  const H = 1920;
  canvas.width = W;
  canvas.height = H;
  fundoStory(x, W, H);

  const cx0 = 96;
  const cw = W - 2 * cx0;
  const papel = (cy0, ch) => {
    x.fillStyle = CLOUD;
    comSombra(x, () => {
      x.beginPath();
      x.roundRect(cx0, cy0, cw, ch, 14);
      x.fill();
    });
  };
  const girar = (cy0, ch, ang, desenha) => {
    x.save();
    x.translate(W / 2, cy0 + ch / 2);
    x.rotate(ang);
    x.translate(-W / 2, -(cy0 + ch / 2));
    desenha();
    x.restore();
  };

  if (posicao) {
    // "tô / feelin(ada)!"
    const a1 = adesivo(x, 'tô', W / 2 - 330, 320, 128, VIOLET, -6 * GRAU);
    adesivo(x, 'feelin(ada)!', W / 2, 330 + a1 - 4, 900, DEEP, -2 * GRAU);

    // Cartão: "estou em" / 4º / @ grifado / "no desafio feelin(adas)"
    const cy0 = 700;
    const ch = 620;
    girar(cy0, ch, -1 * GRAU, () => {
      papel(cy0, ch);
      x.textAlign = 'center';
      x.fillStyle = DEEP;
      x.font = `800 54px Inter`;
      x.fillText('estou em', W / 2, cy0 + 100);
      // Bolinha grande com a posição.
      x.save();
      x.translate(W / 2, cy0 + 250);
      x.rotate(-4 * GRAU);
      x.beginPath();
      x.arc(0, 0, 112, 0, Math.PI * 2);
      x.fillStyle = posicao <= 3 ? LIME : VIOLET;
      x.fill();
      x.lineWidth = 9;
      x.strokeStyle = DEEP;
      x.beginPath();
      x.arc(0, 0, 107, 0, Math.PI * 2);
      x.stroke();
      x.fillStyle = DEEP;
      x.font = `800 ${posicao > 9 ? 92 : 110}px Inter`;
      x.fillText(`${posicao}º`, 0, 38);
      x.restore();
      // @ da pessoa, diminuindo se for comprido.
      let t = 64;
      x.font = `800 ${t}px Inter`;
      while (t > 38 && x.measureText(`@${handle}`).width > cw - 120) {
        t -= 2;
        x.font = `800 ${t}px Inter`;
      }
      grifado(x, corta(x, `@${handle}`, cw - 120), W / 2, cy0 + 470, t);
      x.fillStyle = DEEP;
      x.font = `700 44px Inter`;
      x.fillText('no desafio feelin(adas)', W / 2, cy0 + 562);
    });
    trofeuAdesivo(x, cx0 + cw - 20, cy0 + 24);
    balao(x, '3 meses de Feelin grátis pra 1ª', W / 2 - 60, cy0 + ch + 70, -3 * GRAU, 38);

    x.textAlign = 'center';
    x.fillStyle = CLOUD;
    x.font = `800 44px Inter`;
    x.fillText('comenta nos posts da @usefeelin', W / 2, 1572);
    botaoLima(x, 'e vem me alcançar!', 1666, W);
  } else {
    // "tô no desafio / feelin(adas)!"
    const a1 = adesivo(x, 'tô no desafio', W / 2 - 60, 330, 700, VIOLET, -4 * GRAU);
    adesivo(x, 'feelin(adas)!', W / 2, 330 + a1 + 20, 920, DEEP, -2 * GRAU);

    const cy0 = 760;
    const ch = 520;
    girar(cy0, ch, -1 * GRAU, () => {
      papel(cy0, ch);
      x.textAlign = 'center';
      x.fillStyle = DEEP;
      x.font = `800 52px Inter`;
      const ate = fim ? ` até ${dia(fim)}` : '';
      const linhas = quebra(x, `quem mais interagir com a @usefeelin${ate} leva`, cw - 140);
      linhas.forEach((l, i) => x.fillText(l, W / 2, cy0 + 120 + i * 70));
      const base = cy0 + 120 + linhas.length * 70 + 70;
      grifado(x, '3 meses de Feelin', W / 2, base, 66);
      grifado(x, 'grátis', W / 2, base + 92, 66);
    });
    trofeuAdesivo(x, cx0 + cw - 20, cy0 + 24);

    x.textAlign = 'center';
    botaoLima(x, 'bora comigo?', 1560, W);
  }

  // Rodapé.
  x.textAlign = 'center';
  x.globalAlpha = 0.5;
  x.fillStyle = CLOUD;
  x.font = `500 26px Inter`;
  x.fillText('ranking completo em desafio-feelinadas.web.app', W / 2, 1800);
  x.font = `500 20px Inter`;
  x.fillText('Ação não patrocinada nem administrada pelo Instagram.', W / 2, 1836);
  x.globalAlpha = 1;

  grao(x, W, H);
}
