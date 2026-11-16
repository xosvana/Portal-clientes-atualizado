# Robô do Desafio (comentários do Instagram → placar)

`sincronizar.mjs` lê, a cada 30 min, os comentários do Instagram da marca pela API da Meta, grava os pontos em `desafios/{id}/pontos` e publica a ordem dos @ (sem pontos) em `desafios_publicos/{id}`. Só comentários pontuam; não existe lançamento manual (as regras do banco só deixam a administração/robô gravar).

O placar fica fora do Portal VIC, no site **https://desafio-feelinadas.web.app** (pasta `desafio-site/`, alvo de hosting `desafio`): página pública com o ranking só de posições e `equipe.html` (Área da Feelin), com o login do portal, com pontos e a arte do story. Publicar: `npx.cmd firebase deploy --only hosting:desafio`. Teste local: simulador + `npx serve desafio-site` e abrir com `?emulador=1`.

Pontuação: comentário ou resposta feito entre o início e o fim do desafio, com pelo menos 2 palavras (só emoji não vale), no máximo 3 por pessoa em cada post, sem contar as contas em `excluidos`. O peso vem do desafio (`pesos.comentario`, hoje 2).

## 1. Token (uma vez; não expira)

Apps novos da Meta só oferecem o **login unificado**, que gera token de **usuário do sistema** (começa com `EAA`, não vence). O login do Instagram (`IGAA`, 60 dias) não está mais disponível para apps novos; o robô ainda aceita esse tipo se aparecer.

No **Meta Business Suite → Configurações do negócio** do portfólio da agência (Vic agência de marketing):

1. **Utilizadores → Utilizadores do sistema → Adicionar** (ex.: `desafio-feelin`, função Funcionário).
2. **Atribuir ativos** ao robô:
   - a **conta do Instagram** da marca (Conteúdos + Atividade da comunidade);
   - a **Página do Facebook** ligada a ela. **Sem a Página o token não enxerga o Instagram.**
   - o **app** (Desafio Feelinados).
3. **Gerar token** no robô: app Desafio Feelinados, validade **Nunca**, permissões `instagram_basic`, `instagram_manage_comments`, `pages_show_list`, `pages_read_engagement`.
4. Salve o token **só neste arquivo** (nunca em chat, e-mail ou Git): `desafio-instagram/.ig-token.json`
   ```json
   { "access_token": "COLE-O-TOKEN-AQUI", "obtido_em": "2026-11-06" }
   ```
5. Em `config.local.json`, `ig_user_id` = ID da conta do Instagram (Feelin: `17841431065002427`, aparece em Contas do Instagram).

Se aparecer **ERRO DE TOKEN** no log (token revogado ou ativo removido do robô), gere outro no passo 3 e regrave o arquivo.

## 2. Configurar e rodar

- Copie `config.exemplo.json` para `config.local.json` (fora do Git) com o usuário/senha da conta de administração do robô (a mesma do robô de avisos), o `desafio_id` e o `ig_user_id`.
- Teste uma rodada: `node desafio-instagram/sincronizar.mjs` com `DESAFIO_UMA_VEZ=1`.
- Se o desafio não existir no portal, o robô cria o da Feelin (`feelin-black`) na primeira rodada.
- Rodando sempre: tarefa agendada **"Portal Desafio"** (ao iniciar a sessão) chama `wscript //B C:\Users\agenc\openwa-proxy\launcher-desafio.vbs`, que abre sem janela o vigia `run-desafio.ps1` (reinicia se cair). Sem o .vbs, fechar um terminal derrubava o robô. Logs em `openwa-proxy\logs\desafio-*.log.out`.

## Teste local (sem token, sem tocar no banco real)

`npm run test:desafio` sobe o simulador, roda o robô duas vezes contra respostas falsas da API (`teste/fixture-*.json`) e confere a pontuação, o limite por post e a remoção de comentário apagado.
