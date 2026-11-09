/**
 * Teste do robô do desafio contra o simulador (rodar com `npm run test:desafio`).
 * Usa respostas falsas da API do Instagram (fixture-*.json); não precisa de token real
 * nem toca no banco de produção.
 */
import { spawnSync } from 'node:child_process';
import { mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

const aqui = (p) => fileURLToPath(new URL(p, import.meta.url));
const PROJ = 'demo-portal-vic';
const FS = `http://127.0.0.1:8080/v1/projects/${PROJ}/databases/(default)/documents`;
const DONO = { Authorization: 'Bearer owner', 'Content-Type': 'application/json' };
const EMAIL = 'admin@portal.agenciavic.com.br';
const SENHA = 'senha-de-teste-123';

let falhas = 0;
const confere = (ok, msg) => {
  console.log(ok ? '  ok ' : '  FALHOU ', msg);
  if (!ok) falhas++;
};

// Valor no formato REST do Firestore.
const v = (x) =>
  typeof x === 'string' ? { stringValue: x } : typeof x === 'number' ? { integerValue: String(x) } : x === null ? { nullValue: null } : { booleanValue: x };
const gravar = (caminho, obj) =>
  fetch(`${FS}/${caminho}`, { method: 'PATCH', headers: DONO, body: JSON.stringify({ fields: Object.fromEntries(Object.entries(obj).map(([k, x]) => [k, v(x)])) }) });

async function pontos() {
  const r = await fetch(`${FS}/desafios/feelin-black/pontos?pageSize=100`, { headers: DONO });
  const j = await r.json();
  return Object.fromEntries((j.documents || []).map((d) => [d.name.split('/').pop(), d.fields]));
}

function rodar(fixture, token) {
  const r = spawnSync(process.execPath, [aqui('../sincronizar.mjs')], {
    env: { ...process.env, DESAFIO_EMULADOR: '1', DESAFIO_UMA_VEZ: '1', DESAFIO_FIXTURE: aqui(fixture), DESAFIO_CONFIG: config(token) },
    encoding: 'utf8',
  });
  process.stdout.write(r.stdout.split('\n').map((l) => (l ? `    | ${l}\n` : '')).join(''));
  if (r.stderr.trim()) process.stdout.write(`    | (stderr) ${r.stderr.trim().slice(0, 400)}\n`);
  return r.status;
}

const pasta = mkdtempSync(join(tmpdir(), 'desafio-teste-'));
function config(token) {
  const arquivoToken = join(pasta, token ? 'token.json' : 'nao-existe.json');
  if (token) writeFileSync(arquivoToken, JSON.stringify({ access_token: 'token-falso', obtido_em: Date.now() }));
  const c = join(pasta, `config-${token ? 'ok' : 'sem-token'}.json`);
  writeFileSync(c, JSON.stringify({ usuario: 'admin', senha: SENHA, desafio_id: 'feelin-black', arquivo_token: arquivoToken }));
  return c;
}

// Conta de administração no simulador + perfil.
const conta = await fetch('http://127.0.0.1:9099/identitytoolkit.googleapis.com/v1/accounts:signUp?key=teste', {
  method: 'POST',
  headers: { 'Content-Type': 'application/json' },
  body: JSON.stringify({ email: EMAIL, password: SENHA, returnSecureToken: true }),
}).then((r) => r.json());
await gravar(`users/${conta.localId}`, { usuario: 'admin', nome: 'Robô', role: 'admin', ativo: true });
// Um lançamento manual que o robô não pode apagar.
await gravar('desafios/feelin-black/pontos/m_1', { handle: 'zeca', tipo: 'compartilhamento', pontos: 3, origem: 'manual', quando: Date.now(), por_uid: 'u-x' });

console.log('Rodada 1: comentários novos');
confere(rodar('fixture-1.json', true) === 0, 'robô terminou sem erro');
let p = await pontos();
const autos = (o) => Object.keys(o).filter((k) => k.startsWith('c_')).sort();
confere(JSON.stringify(autos(p)) === JSON.stringify(['c_c1', 'c_c3', 'c_c4', 'c_c9', 'c_r1']), `pontuados: ${autos(p).join(', ')}`);
confere(p.c_c1?.pontos?.integerValue === '2' && p.c_c1?.handle?.stringValue === 'ana', 'comentário vale 2 pontos, no @ certo');
confere(p.c_c9?.handle?.stringValue === 'duda.silva', '@ vindo de "from" e em minúsculas');
confere(p.c_r1?.handle?.stringValue === 'caro', 'resposta a comentário também conta');
confere(!p.c_c5, 'limite de 3 por pessoa no post (4º da ana não conta)');
confere(!p.c_c2 && !p.c_c7, 'só emoji e uma palavra não contam');
confere(!p.c_c6, 'conta da marca não pontua');
confere(!p.c_c8, 'comentário antes do início não conta');
const desafio = await fetch(`${FS}/desafios/feelin-black`, { headers: DONO }).then((r) => r.json());
confere(desafio.fields?.cliente_id?.integerValue === '8' && Number(desafio.fields?.ultima_sync?.integerValue) > 0, 'desafio criado (cliente 8) e ultima_sync gravada');

console.log('Rodada 2: c1 foi apagado no Instagram');
confere(rodar('fixture-2.json', true) === 0, 'robô terminou sem erro');
p = await pontos();
confere(JSON.stringify(autos(p)) === JSON.stringify(['c_c3', 'c_c4', 'c_c5', 'c_c9', 'c_r1']), `pontuados: ${autos(p).join(', ')}`);
confere(!!p.m_1, 'lançamento manual continua lá');

console.log('Rodada 3: sem token');
confere(rodar('fixture-1.json', false) === 2, 'sai com código 2 (token) para o vigia esperar');

console.log(falhas ? `\n${falhas} verificação(ões) falharam.` : '\nTudo certo.');
process.exit(falhas ? 1 : 0);
