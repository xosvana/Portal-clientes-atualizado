# Portal do Cliente VIC Brands

Portal do cliente e central operacional da VIC Brands. Concentra a esteira de workflow, a aprovação de copys e artes, o calendário editorial, as solicitações, a jornada de onboarding com briefing e o log de auditoria.

Feito em **React + TypeScript + Vite + Tailwind**, com dados e login no **Firebase** (Firestore + Authentication) e publicado no **Firebase Hosting**.

No ar em **https://portal-vic-brands.web.app** (projeto Firebase `portal-vic-brands`, conta da agência).

## Papéis

| Papel | O que pode |
|---|---|
| **Admin** | Tudo: cria clientes e colaboradores, edita demandas, move a esteira, libera o acesso do cliente. |
| **Equipe** | Vê todos os clientes. Muda status, link do Drive, anexos e comentários. |
| **Cliente** | Vê só os dados dele. Aprova ou pede ajustes, comenta em público, faz solicitações (depois de liberado) e preenche o briefing, que trava depois de enviado. |

Quem faz valer essas permissões é o banco, pelas regras em [`firestore.rules`](firestore.rules). Esconder um botão na tela não garante nada.

## Login

Cada pessoa entra com um **usuário** (ex.: `ribeirao`) e uma **senha**. No Firebase Authentication, o usuário vira o e-mail interno `usuario@portal.agenciavic.com.br`; ninguém recebe e-mail nesse endereço. O perfil (papel, cliente, equipe) fica em `users/{uid}`.

- **Primeiro acesso:** crie no console do Firebase (Authentication → Users → Add user) o usuário `admin@portal.agenciavic.com.br`. No primeiro login, ele vira a administradora.
- **Clientes e equipe:** são cadastrados pelo admin dentro do portal, já com uma senha inicial (mínimo de 8 caracteres).
- **Desativar alguém:** mude o campo `ativo` para `false` no perfil dessa pessoa em `users`.

## Rodar no computador

```bash
npm install --ignore-scripts
npm run dev:emulador   # app em http://localhost:3000 usando o simulador do Firebase (precisa de Java)
```

O modo `dev:emulador` não toca no banco de verdade. Para entrar, crie o admin no simulador:

```bash
curl -X POST "http://127.0.0.1:9099/identitytoolkit.googleapis.com/v1/accounts:signUp?key=x" \
  -H "Content-Type: application/json" \
  -d '{"email":"admin@portal.agenciavic.com.br","password":"UmaSenhaForte1"}'
```

## Verificações

```bash
npm run lint         # checagem de tipos
npm run test:rules   # testes das regras de acesso no simulador
npm run build        # build de produção
```

## Publicar

```bash
npx firebase login   # uma vez por computador
npm run deploy       # checa os tipos, gera o build e publica as regras e o site
```

## Agenda

Aba **Agenda** (admin e equipe). Cada pessoa vê só a própria agenda, inclusive a administração.

- **Compromissos fixos**: blocos que a pessoa marca (almoço, médica, "Cobrar Bia"...). Não se mexem.
- **Fila de demandas**: as demandas do Calendário que estão com a agência (Audiovisual, Copy, Correção, Design, Em andamento, Programar), em ordem de data, encaixadas nos horários livres do expediente a partir de agora. O tempo é estimado pelo formato e pela etapa (ver `src/utils/agendaFila.ts`). Quando uma demanda muda de etapa, as próximas sobem sozinhas.
- **Expediente**: horário e dias de trabalho de cada pessoa (coleção `agenda_config`).
- **Google Agenda** (só leitura): cada pessoa conecta a própria conta; os eventos viram compromissos fixos.

### Ligar o Google Agenda (uma vez)

1. No [Google Cloud Console](https://console.cloud.google.com/), no projeto do Firebase `portal-vic-brands`, ative a **Google Calendar API**.
2. Em **APIs e serviços → Tela de consentimento OAuth**, configure o app (tipo Externo) e adicione o escopo `calendar.events.readonly`. Enquanto o app estiver em teste, cadastre o e-mail Google de cada pessoa da equipe em "Usuários de teste".
3. Em **Credenciais → Criar credenciais → ID do cliente OAuth → Aplicativo da Web**, adicione em "Origens JavaScript autorizadas": `https://portal-vic-brands.web.app` e `http://localhost:3000`.
4. Crie o arquivo `.env.production` na raiz com `VITE_GOOGLE_CLIENT_ID=<o ID gerado>` (o ID não é segredo) e rode `npm run deploy`.

## Estrutura

- `src/context/AppContext.tsx`: sessão, dados em tempo real e todas as ações.
- `src/firebase.ts`: conexão com o Firebase e criação de contas.
- `src/views/`: uma tela por aba (Dashboard, Workflow, Kanban, Calendário, Aprovações, Solicitações, Jornada, Equipe, Auditoria).
- `src/components/`: menu, modal da demanda, briefing, notificações, busca e upload.
- `firestore.rules` e `tests/`: regras de acesso e os testes delas.

## Onde fica cada coisa no banco

| Coleção | Conteúdo | Quem lê |
|---|---|---|
| `users` | Perfil e papel de cada login | A própria pessoa e a agência |
| `clients`, `tasks`, `requests`, `jornada` | Clientes, demandas, solicitações, etapas | Admin; equipe vinculada; o próprio cliente |
| `comentarios_internos` | Notas internas das demandas | Só a agência (nunca o cliente) |
| `jornada_arquivos` | Arquivos de cada etapa | Agência; o cliente só os públicos |
| `jornada_comentarios` | Conversa em cada etapa da jornada | Agência e o cliente |
| `notas` | Recados da administração | Só os destinatários |
| `relatorios` | Relatórios mensais (link) | O cliente e a equipe dele |
| `compartilhados` | Cópia pública de uma demanda (`/d/código`) | Qualquer pessoa com o código |
| `notifications`, `audit_logs` | Avisos e histórico | Conforme o papel |

## Limitações conhecidas

- Arquivos ficam dentro do banco, com limite de 2,5 MB. Com o plano Blaze, passam para o Firebase Storage (até 60 MB).
- Redefinir a senha de outra pessoa e apagar a conta de login de quem foi excluído exigem Cloud Functions (plano Blaze). Até lá, pelo console do Firebase. Cada pessoa já troca a própria senha em "Minha conta".
- Ao mudar `firestore.rules`, reinicie o `dev:emulador` (o simulador nem sempre recarrega as regras sozinho).
