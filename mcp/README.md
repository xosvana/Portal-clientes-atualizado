# Conector do Claude — "Portal VIC Brands"

`mcp-worker.js` é um servidor MCP que roda num Worker gratuito da Cloudflare e deixa o Claude
consultar e alimentar o portal (clientes, demandas, jornada, equipe, notas, metas).

Ele entra no portal com uma **conta de administração própria do Claude** e fala direto com o banco
(Firestore). As regras do banco valem para ele como para qualquer pessoa. Não usa chave mestra nem
nada que exija o plano pago do Firebase.

## Instalar ou atualizar

1. **Conta do Claude no portal**: em Equipe → Administradores, crie um administrador com nome
   `Claude` e usuário `claude`. Guarde a senha gerada.
2. **Cloudflare** (dash.cloudflare.com → Workers & Pages → o Worker do portal → Edit code): apague
   o código antigo, cole o `mcp-worker.js` inteiro e clique em **Deploy**.
3. Em **Settings → Variables and Secrets** do Worker:

   | Nome             | Tipo   | Valor                                  |
   | ---------------- | ------ | -------------------------------------- |
   | `PORTAL_USUARIO` | Text   | `claude`                               |
   | `PORTAL_SENHA`   | Secret | a senha da conta do passo 1            |
   | `SECRET_PATH`    | Text   | o trecho secreto da URL (já existente) |

   As variáveis da versão antiga (`PORTAL_URL`, `PORTAL_TOKEN`) podem ser apagadas.
4. No claude.ai o conector continua com a mesma URL (`https://<worker>.workers.dev/<SECRET_PATH>`).
   Se for um Worker novo, adicione em Configurações → Conectores → Adicionar conector personalizado.

**Teste rápido:** abrir a URL completa no navegador mostra "Method not allowed" (certo). Sem o
trecho secreto, mostra "Not found".

## Ferramentas

Leitura:
- `listar_clientes`, `resumo_cliente`
- `listar_tarefas`, `ver_tarefa`
- `listar_solicitacoes`, `jornada_cliente`
- `listar_equipe`, `listar_tarefas_equipe`
- `listar_notas`, `listar_relatorios`, `listar_checklist`

Escrita (o Claude confirma com a usuária antes):
- `criar_tarefa`, `atualizar_tarefa`, `comentar_tarefa`
- `criar_nota`, `criar_tarefa_equipe`, `criar_checklist`, `marcar_checklist`

As escritas seguem o portal:
- avisam o cliente;
- registram no histórico;
- marcam desde quando a demanda está no status;
- atualizam o link público, quando existe.

O autor que aparece é "Claude".

## Segurança

- A senha do Claude fica só como Secret na Cloudflare.
- Para cortar o acesso, desative a conta "Claude" no portal ou troque a senha dela e atualize `PORTAL_SENHA`.
- A chave `API_KEY` dentro do arquivo é a chave pública do app web (a mesma que vai no site), não um segredo.

## Testar sem tocar no banco real

O Worker aceita `PROJETO`, `FIRESTORE_ORIGEM` e `AUTH_ORIGEM` para apontar para o simulador:

| Variável           | Valor                                                  |
| ------------------ | ------------------------------------------------------ |
| `PROJETO`          | `demo-portal-vic`                                      |
| `FIRESTORE_ORIGEM` | `http://127.0.0.1:8080`                                |
| `AUTH_ORIGEM`      | `http://127.0.0.1:9099/identitytoolkit.googleapis.com` |
