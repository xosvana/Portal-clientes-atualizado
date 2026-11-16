/**
 * Cria os logins só da Área do desafio (contas sem perfil no portal, então não entram nele).
 * Uso (na pasta do portal): node desafio-instagram/criar-acessos.mjs
 * As senhas vão para desafio-instagram/acessos.local.txt (fora do Git); nunca para o terminal.
 * Usa a conta de administração do robô (config.local.json) para gravar desafio_acessos/{uid}.
 */
import { readFileSync, writeFileSync } from 'node:fs';
import { randomInt } from 'node:crypto';
import { fileURLToPath } from 'node:url';
import { initializeApp, deleteApp } from 'firebase/app';
import { getAuth, createUserWithEmailAndPassword, signInWithEmailAndPassword, signOut, inMemoryPersistence, setPersistence } from 'firebase/auth';
import { initializeFirestore, doc, getDoc, setDoc, terminate } from 'firebase/firestore';

const aqui = (p) => fileURLToPath(new URL(p, import.meta.url));
const firebaseConfig = JSON.parse(readFileSync(aqui('../firebase-config.json'), 'utf8'));
const cfg = JSON.parse(readFileSync(aqui('./config.local.json'), 'utf8'));
const DESAFIO_ID = cfg.desafio_id || 'feelin-black';
const DOMINIO = 'portal.agenciavic.com.br'; // conta de administração do robô
const DOMINIO_DESAFIO = 'desafio.agenciavic.com.br'; // logins da Área: e-mail interno separado do portal
const ACESSOS = [
  { usuario: 'feelin', nome: 'Equipe Feelin' },
  { usuario: 'vic', nome: 'Equipe VIC' },
];

// Senha definida pela usuária via DESAFIO_SENHA; sem ela, gera uma aleatória.
const ALFA = 'abcdefghjkmnpqrstuvwxyz23456789';
const senha = () => process.env.DESAFIO_SENHA || Array.from({ length: 4 }, () => Array.from({ length: 3 }, () => ALFA[randomInt(ALFA.length)]).join('')).join('-');

const app = initializeApp(firebaseConfig);
const auth = getAuth(app);
const db = initializeFirestore(app, {}, firebaseConfig.firestoreDatabaseId);

const criados = [];
for (const a of ACESSOS) {
  const s = senha();
  const extra = initializeApp(firebaseConfig, `cadastro-${a.usuario}`);
  const auth2 = getAuth(extra);
  await setPersistence(auth2, inMemoryPersistence);
  const cred = await createUserWithEmailAndPassword(auth2, `${a.usuario}@${DOMINIO_DESAFIO}`, s);
  await signOut(auth2);
  await deleteApp(extra);
  criados.push({ ...a, senha: s, uid: cred.user.uid });
}

// Grava os vínculos como administração.
const usuario = String(cfg.usuario).trim().toLowerCase();
let email = `${usuario}@${DOMINIO}`;
const l = await getDoc(doc(db, 'logins', usuario));
if (l.exists() && l.data().email) email = l.data().email;
await signInWithEmailAndPassword(auth, email, cfg.senha);
for (const c of criados) await setDoc(doc(db, 'desafio_acessos', c.uid), { desafio_id: DESAFIO_ID, nome: c.nome, usuario: c.usuario, criado_em: Date.now() });

writeFileSync(aqui('./acessos.local.txt'),
  'Área da Feelin — https://desafio-feelinadas.web.app/equipe\r\n' +
  'Estes logins só abrem a Área do desafio (não entram no Portal VIC).\r\n\r\n' +
  criados.map((c) => `${c.nome}\r\n  usuário: ${c.usuario}\r\n  senha:   ${c.senha}\r\n`).join('\r\n'));
console.log('Criados:', criados.map((c) => c.usuario).join(', '), '— senhas em desafio-instagram/acessos.local.txt');
await signOut(auth);
await terminate(db);
