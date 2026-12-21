# Migração do save JSON

Como trazer os dados da versão anterior (ou de um backup) para a v2 —
e, com o banco online configurado e login feito, enviá-los ao banco.

## Formatos aceitos

O formato é detectado **pela estrutura**, não pelo nome do arquivo:

1. **Backup direto** — o arquivo baixado pelo botão 💾 Salvar:
   `{ "subjects": [...], ... }`, podendo incluir `_imgs` com as
   imagens das notas em base64.
2. **Envelope da nuvem** — o `corrente-save.json` do Google Drive:
   `{ "v": 1, "savedAt": "...", "imgs": ["id", ...], "data": { "subjects": [...] } }`.
   No envelope, as imagens ficam em arquivos separados no Drive
   (`img-...`); importar só o JSON traz os dados sem essas imagens.
   Para levar tudo, prefira o backup direto completo.
3. Variações razoáveis de envelope (`data`, `state` ou `backup`
   contendo o estado, inclusive aninhado um nível).

Arquivos inválidos, vazios, incompletos ou acima de 50 MB são
recusados com mensagem clara e **nada é alterado**.

## Passo a passo

1. Em **⚙️ Configurações › Dados e sincronização (v2)**, clique em
   **Importar save JSON (com prévia)** — ou use o **📥 Importar
   backup** do menu, que faz o mesmo.
2. Confira a **prévia**: formato detectado, data do save, período,
   imagens embutidas e a tabela de conciliação comparando este
   aparelho com o arquivo (matérias, tarefas, concluídas, sessões,
   dias e minutos de estudo, saldo de elos, compras, anos de
   conquistas e notas). XP/nível são recalculados pelo app a partir
   das sessões, por isso a prévia mostra sessões e minutos.
3. **Cancelar** não altera nada. **Confirmar** substitui os dados
   deste aparelho pelos do arquivo.
4. Antes de substituir, o estado atual é guardado como **backup
   anterior**. Se ele não couber no navegador, é baixado como arquivo
   antes da importação.
5. Com login no banco online, o estado importado é enviado ao banco.
   Se o banco tiver uma versão divergente, o app pergunta antes de
   substituir a versão do banco.

## Voltar atrás (rollback)

No mesmo painel, **↩ Restaurar backup anterior** troca os dados
atuais pelos guardados antes da última importação/sincronização — e o
estado atual vira o novo backup anterior, então dá para ir e voltar.

## Reimportar não duplica

Importar o mesmo arquivo de novo substitui pelo mesmo conteúdo:
contagens e identificadores permanecem os mesmos. Identificadores
repetidos dentro de um arquivo ganham sufixo na normalização, sem
criar cópias a cada importação.

## Por que não há mesclagem automática?

O estado do Corrente não é só uma lista de tarefas: sessões, streak,
XP, elos, lazer, loja, ligas, contratos e Modo Prova são sistemas
acoplados, com saldos e históricos derivados uns dos outros. Mesclar
dois estados automaticamente poderia duplicar sessões e prêmios
(XP/elos) ou ressuscitar punições já resolvidas, sem um jeito confiável
de decidir qual lado está certo em cada campo.

Por isso a estratégia é **substituir com segurança**: prévia,
conciliação, backup anterior, confirmação explícita e rollback. O
mesmo vale para a sincronização com o banco: em conflito, você escolhe
a versão que fica — o app nunca decide sozinho nem sobrescreve em
silêncio.

## Validação e segurança do arquivo

O arquivo é tratado como não confiável:

- limite de tamanho e de complexidade;
- remoção de chaves perigosas (`__proto__`, `prototype`,
  `constructor`) — sem poluição de protótipo;
- identificadores e cores normalizados (são injetados em HTML e
  atributos pelo app);
- dias/sessões/datas validados; valores inválidos são descartados;
- imagens só como `data:image/...;base64`;
- a prévia é montada sem `innerHTML` com dados do arquivo.
