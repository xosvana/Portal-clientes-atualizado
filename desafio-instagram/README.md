# Robô do Desafio (comentários do Instagram → placar)

`sincronizar.mjs` lê, a cada 30 min, os comentários do Instagram da marca pela **API do Instagram com login do Instagram** (não precisa de Facebook nem de acesso à Página) e grava os pontos no portal, na tela **Desafios**. Marcações e compartilhamentos a equipe lança na própria tela.

Pontuação automática: comentário ou resposta feito entre o início e o fim do desafio, com pelo menos 2 palavras (só emoji não vale), no máximo 3 por pessoa em cada post, sem contar as contas em `excluidos`. O peso vem do desafio (`pesos.comentario`, hoje 2).

## 1. Gerar o token do Instagram (uma vez; renova sozinho)

1. Em [developers.facebook.com](https://developers.facebook.com/apps) → **Criar app** → caso de uso **"Gerenciar mensagens e conteúdo no Instagram"** (API do Instagram) → tipo **Empresa**. Nome sugerido: `Desafio VIC`.
2. No painel do app: **Instagram → Configuração da API com login do Instagram**. Confirme as permissões `instagram_business_basic` e `instagram_business_manage_comments`.
3. **Funções do app → Funções → Testadores do Instagram → Adicionar** e digite o @ da marca (ex.: `usefeelin`).
4. Logada no Instagram da marca, aceite o convite: instagram.com → Configurações → **Apps e sites → Convites de testador → Aceitar**.
5. Volte em **Configuração da API com login do Instagram → Gerar tokens de acesso → Adicionar conta**, entre com o Instagram da marca, permita e copie o token.
6. Salve o token **só neste arquivo** (nunca em chat, e-mail ou Git): `desafio-instagram/.ig-token.json`
   ```json
   { "access_token": "COLE-O-TOKEN-AQUI", "obtido_em": "2026-11-06T12:00:00-03:00" }
   ```

O token vale 60 dias; o robô renova sozinho depois de 50 dias e avisa no log quando faltar menos de 7. Se aparecer **ERRO DE TOKEN** no log, repita o passo 5 e regrave o arquivo.

## 2. Configurar e rodar

- Copie `config.exemplo.json` para `config.local.json` (fora do Git) com o usuário/senha da conta de administração do robô (a mesma do robô de avisos) e o `desafio_id`.
- Teste uma rodada: `node desafio-instagram/sincronizar.mjs` com `DESAFIO_UMA_VEZ=1`.
- Se o desafio não existir no portal, o robô cria o da Feelin (`feelin-black`) na primeira rodada.
- Para manter rodando: `C:\Users\agenc\openwa-proxy\run-desafio.ps1` (vigia que reinicia se cair; logs em `openwa-proxy\logs\desafio-*.log`), numa tarefa agendada "Portal Desafio" ao iniciar a sessão, como a dos avisos.

## Teste local (sem token, sem tocar no banco real)

`npm run test:desafio` sobe o simulador, roda o robô duas vezes contra respostas falsas da API (`teste/fixture-*.json`) e confere a pontuação, o limite por post e a remoção de comentário apagado.
