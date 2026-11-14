import { initializeApp, getApps, getApp, deleteApp } from 'firebase/app';
import {
  initializeFirestore,
  connectFirestoreEmulator,
  doc,
  getDoc,
  persistentLocalCache,
  persistentMultipleTabManager,
  memoryLocalCache,
} from 'firebase/firestore';
import {
  getAuth,
  Auth,
  connectAuthEmulator,
  createUserWithEmailAndPassword,
  signOut,
  inMemoryPersistence,
  setPersistence,
} from 'firebase/auth';
import appletConfig from '../firebase-config.json';

// Testes locais: `npm run dev:emulador` usa o simulador do Firebase em vez do banco real
// (com um projeto "demo-", que nunca alcança o Firebase de verdade).
const useEmulators = import.meta.env.VITE_USE_EMULATORS === 'true';
const firebaseConfig = useEmulators ? { ...appletConfig, projectId: 'demo-portal-vic' } : appletConfig;

const app = getApps().length > 0 ? getApp() : initializeApp(firebaseConfig);

// CRITICAL: The app will break without specifying the firestoreDatabaseId
// ignoreUndefinedProperties: campos opcionais vazios (undefined) não derrubam a gravação.
// Cache no aparelho: ao reabrir o portal, o banco manda só o que mudou desde a última visita,
// em vez de tudo de novo (economiza leituras e abre mais rápido). Sem IndexedDB (ex.: aba anônima
// de alguns navegadores), cai para o cache em memória, como antes.
const cacheLocal = (() => {
  try {
    if (typeof indexedDB === 'undefined') return memoryLocalCache();
    return persistentLocalCache({ tabManager: persistentMultipleTabManager() });
  } catch {
    return memoryLocalCache();
  }
})();
export const db = initializeFirestore(
  app,
  { ignoreUndefinedProperties: true, localCache: cacheLocal },
  firebaseConfig.firestoreDatabaseId
);

export const auth = getAuth(app);

const connectAuth = (a: Auth) => {
  if (useEmulators) connectAuthEmulator(a, 'http://127.0.0.1:9099', { disableWarnings: true });
};
if (useEmulators) {
  connectFirestoreEmulator(db, '127.0.0.1', 8080);
  connectAuth(auth);
}

// O login do portal é por usuário (ex.: "ribeirao"). No Firebase Authentication
// cada usuário vira um e-mail interno neste domínio; ninguém recebe e-mail nele.
export const LOGIN_EMAIL_DOMAIN = 'portal.agenciavic.com.br';

// Conta de primeiro acesso: criada à mão no console do Firebase (Authentication).
export const BOOTSTRAP_ADMIN_USER = 'admin';

// Aceita "ribeirao", "@ribeirao" ou o e-mail interno completo "ribeirao@portal.agenciavic.com.br".
export const normalizeUsuario = (usuario: string) =>
  usuario
    .trim()
    .toLowerCase()
    .replace(/^@/, '')
    .replace(/\s+/g, '')
    .replace(/@portal\.agenciavic\.com\.br$/, '');

export const usuarioToEmail = (usuario: string) =>
  `${normalizeUsuario(usuario)}@${LOGIN_EMAIL_DOMAIN}`;

export const isValidUsuario = (usuario: string) => /^[a-z0-9._-]{2,40}$/.test(normalizeUsuario(usuario));

export const MIN_SENHA = 8;

/**
 * Cria a conta de login de outra pessoa (cliente ou equipe) sem deslogar o admin:
 * usa uma segunda instância do Firebase só para o cadastro e a descarta em seguida.
 * Retorna o uid da conta criada.
 */
export async function createLoginAccount(usuario: string, senha: string): Promise<string> {
  return createLoginAccountEmail(usuarioToEmail(usuario), senha);
}

/** Igual ao createLoginAccount, mas com o e-mail interno já definido (ex.: usuario+código@...). */
export async function createLoginAccountEmail(email: string, senha: string): Promise<string> {
  const secondary = initializeApp(firebaseConfig, `cadastro-${Date.now()}`);
  try {
    const secondaryAuth = getAuth(secondary);
    connectAuth(secondaryAuth);
    await setPersistence(secondaryAuth, inMemoryPersistence);
    const cred = await createUserWithEmailAndPassword(secondaryAuth, email, senha);
    await signOut(secondaryAuth);
    return cred.user.uid;
  } finally {
    await deleteApp(secondary);
  }
}

/**
 * E-mail interno que vale para um login. Normalmente é usuario@portal...; quando a administração
 * troca o login ou a senha de alguém, o portal cria um acesso novo e anota aqui (coleção "logins").
 * null = login desativado (foi trocado por outro).
 */
export async function emailDoLogin(usuario: string): Promise<string | null> {
  const u = normalizeUsuario(usuario);
  try {
    const snap = await getDoc(doc(db, 'logins', u));
    if (snap.exists()) {
      const d = snap.data() as { email?: string; inativo?: boolean };
      if (d.inativo) return null;
      if (d.email) return d.email;
    }
  } catch {
    // sem a coleção (ou sem rede): usa o padrão
  }
  return usuarioToEmail(u);
}

/** Traduz os erros do Firebase Authentication para mensagens em português. */
export function authErrorMessage(err: unknown): string {
  const code = (err as { code?: string })?.code || '';
  switch (code) {
    case 'auth/invalid-credential':
    case 'auth/wrong-password':
    case 'auth/user-not-found':
    case 'auth/invalid-email':
      return 'Usuário ou senha incorretos.';
    case 'auth/too-many-requests':
      return 'Muitas tentativas seguidas. Aguarde alguns minutos e tente de novo.';
    case 'auth/user-disabled':
      return 'Este acesso foi desativado. Fale com a VIC Brands.';
    case 'auth/email-already-in-use':
      return 'Já existe uma conta com esse usuário. Escolha outro.';
    case 'auth/weak-password':
      return `A senha precisa ter pelo menos ${MIN_SENHA} caracteres.`;
    case 'auth/network-request-failed':
      return 'Sem conexão com o servidor. Verifique a internet.';
    case 'auth/operation-not-allowed':
      return 'O login por usuário e senha ainda não foi ativado no Firebase.';
    default:
      return 'Não foi possível concluir. Tente novamente.';
  }
}

export default app;
