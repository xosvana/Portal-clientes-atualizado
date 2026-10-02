# Portal do Cliente VIC Brands

Portal do cliente e central operacional da VIC Brands. Concentra a esteira de workflow, a aprovação de copys e artes, o calendário editorial, as solicitações, a jornada de onboarding com briefing e o log de auditoria.

Feito em **React + TypeScript + Vite + Tailwind**, com dados e login no **Firebase** (Firestore + Authentication) e publicado no **Firebase Hosting**.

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

## Estrutura

- `src/context/AppContext.tsx`: sessão, dados em tempo real e todas as ações.
- `src/firebase.ts`: conexão com o Firebase e criação de contas.
- `src/views/`: uma tela por aba (Dashboard, Workflow, Kanban, Calendário, Aprovações, Solicitações, Jornada, Equipe, Auditoria).
- `src/components/`: menu, modal da demanda, briefing, notificações, busca e upload.
- `firestore.rules` e `tests/`: regras de acesso e os testes delas.

## Limitações conhecidas

- Comentários internos e arquivos marcados como ocultos chegam ao navegador do cliente junto com a demanda ou a etapa. A tela não mostra, mas para fechar de vez eles precisam ir para uma coleção separada.
- A equipe enxerga todos os clientes no banco. O filtro por cliente vinculado existe só na tela.
- Não há troca nem recuperação de senha pelo app; isso é feito pelo console do Firebase.
- Os arquivos ficam dentro do banco, com limite de 2,5 MB. O próximo passo é migrar para o Firebase Storage.
