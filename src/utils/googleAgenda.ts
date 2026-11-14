/**
 * Leitura do Google Agenda de quem está usando o portal (só leitura).
 * Cada pessoa conecta a própria conta Google; o acesso dura cerca de 1 hora e fica só nesta aba.
 * Precisa do ID do cliente OAuth do Google Cloud em VITE_GOOGLE_CLIENT_ID (ver README).
 */

const CLIENT_ID = (import.meta.env.VITE_GOOGLE_CLIENT_ID as string | undefined) || '';
const ESCOPO = 'https://www.googleapis.com/auth/calendar.events.readonly';
const CHAVE = 'portal_google_token';

export const googleConfigurado = CLIENT_ID !== '';

export interface EventoGoogle {
  id: string;
  titulo: string;
  data: string; // AAAA-MM-DD
  inicio?: string; // HH:MM (vazio = dia inteiro)
  fim?: string;
}

interface Token {
  valor: string;
  expira: number;
}

export const tokenGoogle = (): string | null => {
  try {
    const t = JSON.parse(sessionStorage.getItem(CHAVE) || 'null') as Token | null;
    return t && t.expira > Date.now() ? t.valor : null;
  } catch {
    return null;
  }
};
const guardarToken = (t: Token | null) => {
  try {
    if (t) sessionStorage.setItem(CHAVE, JSON.stringify(t));
    else sessionStorage.removeItem(CHAVE);
  } catch {
    // sem sessionStorage: vale só enquanto a tela estiver aberta
  }
};
export const desconectarGoogle = () => guardarToken(null);

// eslint-disable-next-line @typescript-eslint/no-explicit-any
type Gis = any;
let carregando: Promise<Gis> | null = null;
const carregarGis = (): Promise<Gis> => {
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const w = window as any;
  if (w.google?.accounts?.oauth2) return Promise.resolve(w.google);
  carregando ||= new Promise((resolve, reject) => {
    const s = document.createElement('script');
    s.src = 'https://accounts.google.com/gsi/client';
    s.async = true;
    s.onload = () => resolve(w.google);
    s.onerror = () => {
      carregando = null;
      reject(new Error('Não foi possível falar com o Google. Confira a internet.'));
    };
    document.head.appendChild(s);
  });
  return carregando;
};

/** Abre a janela do Google para a pessoa autorizar a leitura da agenda. Tem que vir de um clique. */
export const conectarGoogle = async (): Promise<string> => {
  if (!googleConfigurado) throw new Error('A conexão com o Google Agenda ainda não foi configurada no portal.');
  const google = await carregarGis();
  return new Promise((resolve, reject) => {
    const cliente = google.accounts.oauth2.initTokenClient({
      client_id: CLIENT_ID,
      scope: ESCOPO,
      callback: (resp: { access_token?: string; expires_in?: number; error?: string }) => {
        if (!resp.access_token) return reject(new Error('O Google não autorizou a leitura da agenda.'));
        guardarToken({ valor: resp.access_token, expira: Date.now() + ((resp.expires_in || 3600) - 60) * 1000 });
        resolve(resp.access_token);
      },
      error_callback: () => reject(new Error('A janela do Google foi fechada antes de autorizar.')),
    });
    cliente.requestAccessToken();
  });
};

const doisDigitos = (n: number) => String(n).padStart(2, '0');
const dataLocal = (d: Date) => `${d.getFullYear()}-${doisDigitos(d.getMonth() + 1)}-${doisDigitos(d.getDate())}`;
const horaLocal = (d: Date) => `${doisDigitos(d.getHours())}:${doisDigitos(d.getMinutes())}`;

/** Eventos da agenda principal entre duas datas (AAAA-MM-DD, a final incluída). */
export const eventosGoogle = async (token: string, de: string, ate: string): Promise<EventoGoogle[]> => {
  const [a1, m1, d1] = de.split('-').map(Number);
  const [a2, m2, d2] = ate.split('-').map(Number);
  const params = new URLSearchParams({
    timeMin: new Date(a1, m1 - 1, d1).toISOString(),
    timeMax: new Date(a2, m2 - 1, d2 + 1).toISOString(),
    singleEvents: 'true',
    orderBy: 'startTime',
    maxResults: '250',
  });
  const resp = await fetch(`https://www.googleapis.com/calendar/v3/calendars/primary/events?${params}`, {
    headers: { Authorization: `Bearer ${token}` },
  });
  if (resp.status === 401) {
    desconectarGoogle();
    throw new Error('A conexão com o Google expirou. Conecte de novo.');
  }
  if (!resp.ok) throw new Error('Não foi possível ler o Google Agenda agora.');
  const json = await resp.json();
  const eventos: EventoGoogle[] = [];
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  for (const ev of (json.items || []) as any[]) {
    if (ev.status === 'cancelled') continue;
    const titulo = ev.summary || '(sem título)';
    if (ev.start?.date) {
      // Dia inteiro: a data final do Google é exclusiva.
      const [a, m, d] = ev.start.date.split('-').map(Number);
      const cursor = new Date(a, m - 1, d);
      const fimEx: string = ev.end?.date || '';
      do {
        eventos.push({ id: `${ev.id}-${dataLocal(cursor)}`, titulo, data: dataLocal(cursor) });
        cursor.setDate(cursor.getDate() + 1);
      } while (dataLocal(cursor) < fimEx);
      continue;
    }
    if (!ev.start?.dateTime) continue;
    const ini = new Date(ev.start.dateTime);
    const fim = new Date(ev.end?.dateTime || ev.start.dateTime);
    const mesmoDia = dataLocal(ini) === dataLocal(fim);
    eventos.push({
      id: ev.id,
      titulo,
      data: dataLocal(ini),
      inicio: horaLocal(ini),
      fim: mesmoDia ? horaLocal(fim) : '23:59',
    });
  }
  return eventos;
};
