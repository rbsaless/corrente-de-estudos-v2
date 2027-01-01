# Changelog

## Fora do plano volta a não contar (2027-01-01)

- A pedido do Rômulo, a ideia foi readicionada: estudo fora do
  plano entra só no total, sem streak, XP, lazer, Elos ou
  desafios. Caixinha "Não planejada", Tipo Planejada/Não
  planejada e botões no plano/fora do plano de volta.

## Tudo conta: fim do fora do plano (2027-01-01)

- Removida a ideia de estudo fora do plano não contar: todo
  minuto estudado vale para streak, XP, lazer, Elos e desafios,
  em qualquer matéria, inclusive importância nenhuma.
- Saíram a caixinha "Não planejada" do cronômetro, o Tipo
  Planejada/Não planejada, os botões no plano/fora do plano e a
  seção Total × planejado.
- Dados antigos intactos: nenhum minuto muda; streak e XP
  históricos são recalculados contando tudo, então podem subir.
  Importância nenhuma continua fora só do plano semanal sugerido.

## Linha do tempo: no plano / fora do plano (2027-01-01)

- Ao editar um bloco da linha do tempo, dá para mudar se aquele
  estudo estava no plano ou fora do plano, dos dois lados.
- Fora do plano aparece marcado na linha do tempo.
- Marcar "No plano" conta para streak/XP mesmo se a matéria
  estava com importância zero naquele dia (minutos guardados em
  dp); voltar para "Fora do plano" desfaz. Lazer/Elos estornados
  e creditados de novo na troca.

## Classificação: setinhas de posição (2027-01-01)

- Na classificação geral do Histórico e no Planejado × realizado
  (dia, semana, mês e ano), setinha depois do nome comparando com
  o save anterior: ▲ verde ganhou posição, ▼ amarela perdeu,
  sem seta ficou igual.
- Atualiza a cada save com mudança real de tempo estudado; save
  de rotina não apaga as setinhas. Guardado neste aparelho, fora
  do estado sincronizado.

## Resumo: visão Histórico (2027-01-01)

- O Acompanhar - Resumo ganhou a visão "Histórico", ao lado de
  diário, semanal, mensal e anual: todos os tempos somados, sem
  navegação de período.
- No topo: tempo total, dias com estudo, média por dia com
  estudo, maior sequência e primeiro/último registro.
- Classificação geral numerada com todas as matérias com pelo
  menos 1 minuto estudado, arquivadas incluídas, com tempo e
  porcentagem do total.
- Evolução ano a ano, recordes de dia/semana/mês/ano, onde você
  é mais focado (concentração média por mês do ano e por dia da
  semana, somando todos os anos) e mapa de calor histórico
  ano × mês.
- Sem projeção, comparação com ano anterior, meta do plano ou
  dicas: histórico só retrata a trajetória.

## Resumo: posições numeradas (2027-01-01)

- A lista do "Planejado × realizado por matéria" agora
  mostra a posição de cada matéria: 1. 2. 3. ..., na ordem
  exibida. A lista "Matérias" da visão do dia segue o mesmo.

## Resumo: matéria com tempo estudado sempre aparece (2027-01-01)

- Correção: no "Planejado × realizado por matéria", toda
  matéria com tempo estudado no período aparece na lista,
  arquivada ou não, rotulada "(arquivada)" quando for o caso.
  Matéria sem tempo estudado no período não aparece, salvo
  pela meta do plano quando ativa.
- "Mais estudada" e "Menos estudada" seguem a mesma regra.
- Saiu a nota "inclui X de desativadas" do total, porque
  agora elas estão na lista.

## Plano semanal: retirada da lista de matérias (2027-01-01)

- Correção: saiu a lista de chips de matérias do Plano semanal
  sugerido, que não tinha antes. O resto ficou como estava:
  layout original e apenas o botão simples de ativar/desativar
  o plano semanal.
- Arquivar matéria continua existindo onde já existia, nas
  telas de matérias.

## Plano semanal: botão simples de ativar/desativar (2027-01-01)

- Correção: o Plano semanal sugerido voltou a ficar exatamente
  como estava. Entrou apenas um botão simples, "Desativar plano
  semanal" / "Ativar plano semanal".
- Desativado, a ideia inteira do plano semanal sugerido fica
  desativada e não aparece nada relacionado a ela em outros
  lugares, até reativar. Na seção fica só o título escurecido
  com o botão de ativar.
- Nada é apagado e desativado fica sem prazo, até você reativar.

## Matéria: ordenar por tempo estudado e ativar/desativar (2027-01-01)

- No Acompanhar - Resumo, o "Planejado × realizado por matéria"
  agora ordena do maior para o menor tempo de estudo realizado
  (empate: meta maior, depois nome).

## Resumo: comparação de mesmo período (2027-01-01)

- O Acompanhar - Resumo ganhou, logo depois do ritmo/projeção, a
  comparação de mesmo período com o ano anterior e com a média
  histórica do mesmo trecho, no dia, na semana, no mês e no ano.
  Trecho parcial compara trecho parcial equivalente (mês até hoje
  com o mesmo mês do ano anterior até o mesmo dia, e assim por
  diante). A média diz quantos anos entraram; ano em que o registro
  ainda não tinha começado não entra na conta.
- Na visão semanal são duas comparações separadas e rotuladas no
  começo do ano: a semana de segunda a domingo (mesma semana do
  ano) e a primeira semana do ano, de 1 a 7 de janeiro.
- Cada comparação mostra a diferença em tempo e porcentagem, quanto
  falta para empatar com o ano anterior ou com a média, os dias com
  estudo no trecho e a projeção existente comparada com o período
  cheio do ano anterior e com a média histórica. Só exibição: nenhum
  dado é alterado.

## Editar estudo: matéria, captura e término ligado (2027-01-01)

- A janela "Editar estudo" (pelo calendário) agora permite trocar a
  matéria estudada: os minutos saem da matéria antiga e entram na
  nova, junto com a anotação do que foi estudado. Se a matéria nova
  estava fora do plano naquele dia, o bloco vira não planejado.
- Na mesma janela dá para ajustar concentração, compreensão,
  cansaço, dificuldade e "preciso revisar isso?", com os mesmos
  botões do fim de sessão. Assim, estudo antigo também pode ser
  preenchido; tocar de novo desmarca e limpa a resposta. Marcar
  "Sim, revisar" numa edição agenda as revisões espaçadas (1, 3, 7,
  14 e 30 dias); mudar de "Sim" para "Não precisa" não apaga as
  revisões já agendadas.
- Início, duração e término ficaram ligados: mudar o término
  recalcula a duração, mudar a duração recalcula o término e mudar
  o início mantém a duração e move o término. Término menor que o
  início conta como dia seguinte (sessão que passa da meia-noite);
  término igual ao início é duração zero e não salva. Em "Feitas do
  dia" também entrou o campo Término, com a mesma conta.
- Na "Linha do tempo" do estudo do dia, cada bloco agora mostra
  também a descrição do que foi estudado (o assunto/tarefa do
  registro), ao lado da matéria, cortada com reticências se for
  longa e completa ao passar o mouse. Bloco sem descrição fica
  como antes.
- Testes em `tests/sessao-edicao.test.js`. Sem APK novo: fechar e
  abrir o aplicativo já pega a versão web nova.

## Fim de sessão: compreensão, cansaço, dificuldade e revisão (2027-01-01)

- A janela "Como foi a sessão?", que já perguntava a concentração
  ao parar o cronômetro, agora pergunta também, tudo opcional e com
  um toque cada: compreensão (1 a 5, quanto entendeu), cansaço ao
  terminar (inteiro, normal ou esgotado), dificuldade do conteúdo
  (fácil, no ponto ou pesado) e "preciso revisar isso?" (sim/não).
  Tocar de novo no mesmo botão desmarca; "Pular" continua fechando
  sem gravar nada.
- As respostas ficam guardadas junto do registro da sessão e
  sincronizam como o resto dos dados. Sessões antigas, sem essas
  respostas, continuam funcionando como sempre. No histórico, a
  linha da sessão mostra os novos dados quando eles existem.
- Marcando "Sim, revisar", as revisões espaçadas de sempre
  (1, 3, 7, 14 e 30 dias) são agendadas para aquela tarefa ou
  assunto, aparecendo em "Revisar hoje" nos dias certos.
- Testes em `tests/sessao-captura.test.js`. Sem APK novo: fechar e
  abrir o aplicativo já pega a versão web nova.

## Calendário: opção "Somente tarefas sem data" (2026-12-31)

- Novo interruptor "Somente tarefas sem data" na lista lateral de
  tarefas do Calendário, embaixo de "Adicionar uma tarefa".
  Desligado, a lista fica como sempre, só com tarefas com data,
  agrupadas por dia. Ligado, a lista mostra somente as tarefas
  sem data, com a quantidade, respeitando o filtro de matéria
  escolhido; clicar abre a edição e a caixinha conclui, igual às
  outras tarefas. As concluídas acompanham o modo escolhido.
- A escolha fica guardada só neste aparelho e volta ao abrir; não
  entra nos dados sincronizados, então não gera conflito nem mexe
  em nenhuma tarefa (nenhuma ganha data sozinha). Só exibição.
- Testes em `tests/calendario-mostrar-todas.test.js`. Sem APK novo:
  fechar e abrir o aplicativo já pega a versão web nova.

## Calendário: dia de hoje nunca escurecido (2026-12-31)

- Correção visual: quando hoje aparecia na grade como dia do mês
  vizinho (ex.: 31 de dezembro na grade de janeiro), ele recebia o
  tratamento apagado dos dias de outro mês e as tarefas ficavam com
  as cores mortas. Agora hoje nunca fica escurecido, no mensal e no
  mini calendário, mantendo o círculo de destaque; os demais dias
  de outro mês continuam apagados como antes. Na visão semanal
  hoje já não era apagado. Só exibição, nenhum dado muda.
- Teste em `tests/calendario-mostrar-todas.test.js`. Sem APK novo:
  fechar e abrir o aplicativo já pega a versão web nova.

## Calendário: interruptor "Mostrar todas as tarefas" (2026-12-31)

- Novo interruptor na barra superior do Calendário. Ligado, cada dia
  da visão mensal lista todas as tarefas, sem esconder nada atrás do
  "+N mais": a linha da semana cresce conforme o dia mais cheio e a
  página rola. Na visão semanal, a faixa de tarefas sem horário
  também mostra tudo e cresce. Desligado, fica o visual compacto de
  sempre, com o "+N mais" abrindo a janelinha do dia.
- A escolha fica guardada só neste aparelho e volta ao abrir; não
  entra nos dados sincronizados, então não gera conflito nem mexe em
  nenhuma tarefa. No celular o botão encurta para "Todas".
- Testes em `tests/calendario-mostrar-todas.test.js`. Sem APK novo:
  fechar e abrir o aplicativo já pega a versão web nova.

## Corrente Tasks: clicar na tarefa abre a edição (2026-12-30)

- Correção: no modo somente-tarefas (`?tasks=1`), clicar/tocar no
  corpo de uma tarefa agora abre o mesmo editor da listinha do
  Calendário, inclusive na ocorrência recorrente específica, com
  salvar/cancelar pelo caminho existente. Antes o clique não abria
  nada: no painel normal quem abre a edição é o soltar do
  arrastar-e-soltar, que nesse modo fica desligado. A caixinha
  continua só concluindo/reabrindo, sem abrir o editor.
- Teste sintético de clique no corpo da linha em
  `tests/recorrentes-semana.test.js`. Sem APK novo: fechar e abrir
  o Corrente Tasks já pega a versão web nova.

## Modo Corrente Tasks (?tasks=1) (2026-12-30)

- Novo modo somente-tarefas para o APK “Corrente Tasks”: abre só a
  listinha de tarefas da direita do Calendário, em tela cheia, com
  filtro por matéria, adicionar, concluir/reabrir e editar por
  ocorrência, todas as recorrentes e a mesma sincronização/login do
  Corrente. Sem botão de fechar para o app completo; login e
  conflito aparecem sobre a lista só quando precisam de ação.
- Teste sintético do modo em `tests/recorrentes-semana.test.js`.

## Painel direito do Calendário mostra todas as recorrentes (2026-12-30)

- A lista de tarefas à direita do Calendário não corta mais cada
  série recorrente na próxima ocorrência aberta: mostra todas as
  ocorrências no mesmo alcance da aba ✅ Tarefas. Concluir/editar
  continua valendo só para aquela ocorrência.
- Teste sintético do painel em `tests/recorrentes-semana.test.js`.

## Arquivamento de matérias volta a salvar no banco (2026-12-30)

- Correção: ao enviar ao banco, vai o estado completo. A cópia
  canônica agora parte da serialização completa (respeitando
  `toJSON`), então o campo de matéria arquivada não some mais do
  hash nem do snapshot enviado; arquivar/desarquivar agenda a
  sincronização e sobrevive a atualizar a página/pull do banco.
  Campos futuros/desconhecidos também atravessam a ida e a volta;
  só ficam de fora as exclusões intencionais (`_imgs`, `_v2`,
  `idl.last`, `idl.aw`).
- Teste de ida e volta completa com dados sintéticos em
  `tests/v2-data.test.js`.

## Semana alinhada, cartão sólido e tarefas recorrentes (2026-12-29)

- Grade semanal: lado a lado só com sobreposição real de horário.
  A altura mínima visual da caixa não cria mais sobreposição falsa
  (ex.: sessão 15:53–16:05 e outra 16:12 ficavam lado a lado) e
  tarefas/sessões usam o mesmo layout, sem a divisão fixa do dia
  em duas faixas. Sem sobreposição: largura total, um embaixo do
  outro. Lógica pura em `js/semana-layout.js`.
- Cartão de sessão estudada com cor sólida da matéria (sem
  transparência), texto legível pelo contraste; mesmo no chip
  sem-horário. Chips do mensal/blocos já eram sólidos.
- Faixa de tarefas sem horário com a mesma altura nas 7 colunas
  (teto com rolagem própria) e grade de horas alinhada entre os dias.
- Tarefas recorrentes: ao criar/editar, Repetir semanal (escolher
  os dias), mensal ou anual, com início e término obrigatórios
  (nunca para sempre). Aparece marcada com 🔁 em todos os dias de
  repetição até o término (mensal, semanal, blocos do dia; painel
  lateral só a próxima). Concluir marca só aquela vez; editar/apagar
  pergunta "só esta vez ou todas as próximas"; arrastar muda só
  aquela vez. Mensal dia 31 cai no último dia dos meses curtos;
  anual 29/02 cai em 28/02 fora de ano bissexto. Modelo +
  exceções por data em `js/recorrentes.js`, ocorrências virtuais.
- Testes em `tests/recorrentes-semana.test.js`.

## Calendário: ordem dos blocos do dia (2026-12-29)

- Ordem de exibição ajustada a pedido do Rômulo, direto na main:
  Sem horário · Madrugada · Manhã · Tarde · Noite. Só a ordem;
  faixas de horário, campo `part`, arrastar e classificação iguais.

## Calendário: visão do dia em blocos (2026-12-29)

- Em Planejar → Calendário, embaixo do calendário aparece o dia
  selecionado dividido em blocos, nesta ordem: Sem horário · Manhã ·
  Tarde · Noite · Madrugada. Arrastar uma tarefa para um bloco muda o
  período dela (do painel lateral/calendário, ganha dia + período);
  alternativa tocar em ⇄ e depois no bloco, para o tablet.
- Novo campo opcional `part` na tarefa; horário existente é preservado
  e, sem `part`, o bloco vem do horário (madrugada 0h–5h, manhã
  5h–12h, tarde 12h–18h, noite 18h–24h). Tarefas antigas intactas.
- A faixa acompanha o tema (claro/escuro/clássico) pelas variáveis
  gerais do app; testado e aprovado pelo Rômulo na branch
  `teste/dia-em-blocos` antes de subir.
- Lógica pura em `js/dia-blocos.js`, testes em
  `tests/dia-blocos.test.js`.

## Correção da streak: ativação fixa e reparo do dia 28 (2026-12-29)

- A ativação da regra de queda de nível deixou de ser "primeira abertura
  desta versão" e passou a ser fixa em 2026-12-28, dia da aprovação. O
  registro (`S.stk.dnOn`) podia ficar só-local e ser apagado por um pull
  da sincronização; o dia 28 (137 min, mínimo 155) fechou pela regra
  antiga e a streak zerou indevidamente.
- Reparo único e idempotente do dia 2026-12-28, mesmo já fechado: se o
  estudo ficou entre 60 min e o mínimo, sem proteção e sem registro
  anterior, o dia conta na streak, o nível cai para a faixa estudada
  com 0 XP a partir de 29/12 e os +3 Elos são pagos uma única vez.
  Nenhum outro dia é recalculado.
- `applyState` funde `S.stk.dn` (união, local vence empate) e
  `S.stk.dnOn` (menor) em vez de descartar os registros locais; se a
  fusão diferir do banco, o aparelho envia a fusão como push normal,
  sem conflito falso. Se um conflito real for resolvido para a versão
  do banco, o reparo se completa uma única vez, sem duplicar Elos.
- Erro no fechamento com queda não avança mais o fechamento base na
  mesma renderização, para a queda não se perder.
- Testes em `tests/streak-queda.test.js` (reparo, idempotência, fusão,
  push sem conflito e conflito resolvido para o banco).

## Streak com queda de nível (2026-12-28)

- Nova regra de fechamento do dia, aprovada pelo Rômulo: abaixo do mínimo
  do nível atual, mas com pelo menos 60 min planejados (mínimo do nível 1),
  a streak conta (+3 Elos) e o nível cai de verdade para o topo da faixa
  estudada, com 0 XP dentro dele, a partir do dia seguinte (ex.: nível 16
  com 61 min cai para o nível 5; com 115 min, para o nível 15). Abaixo de
  60 min, a streak quebra como antes, salvo Congelamento/Day Off, que
  protegem sem contar e sem queda. Só vale para dias a partir da ativação
  (`S.stk.dnOn`, gravada na primeira execução desta versão); dias passados
  não são recalculados. Fechamento idempotente por registro em `S.stk.dn`.
  Lógica pura em `js/streak-queda.js`, testes em `tests/streak-queda.test.js`,
  regra explicada na tela interna "Como funciona".

## v2 (não publicada)

Evolução incremental da versão anterior, preservando visual e
funcionalidades.

### Adicionado

- Responsividade para celular (`css/responsive-v2.css`): uma coluna,
  sem rolagem horizontal da página, alvos de toque de ~44px, diálogos
  dentro da tela e suporte a 320px, sem redesenho.
- Camada de dados v2 (`js/v2-data.js`): importação de save JSON com
  detecção de formato (backup direto e envelope da nuvem), validação e
  normalização defensivas, prévia com conciliação de contagens, backup
  anterior com restauração e exportação completa.
- Banco online opcional (`js/v2-config.js`, `js/v2-cloud.js`): Supabase
  Postgres + Auth (login por e-mail/magic link) + RLS, sincronização
  com detecção de conflito e nenhuma sobrescrita silenciosa. Sem configuração, o app
  continua local e sem login.
- Painel “Dados e sincronização (v2)” em Configurações.
- Testes automatizados (`tests/v2-data.test.js`) e documentação em
  `docs/` (arquitetura, banco de dados, migração, decisões, limpeza e
  testes). O `README.md` voltou a fazer parte do projeto (não é mais
  ignorado pelo Git).

### Removido

- Encerramento do Ocupado/Fora com horário retroativo ("Esqueceu de
  clicar? ... Voltei às ..."): removido visual e logicamente, a pedido
  do Rômulo. O botão principal "Estou ocupado/fora" / "Voltei
  (encerrar)" continua, assim como o encerramento retroativo da rotina.

### Adicionado (vigia entre aparelhos, ainda não publicado)

- Vigia de mudanças entre aparelhos: com o aplicativo aberto e a aba
  visível, ele confere a cada ~12 segundos se outro aparelho gravou
  algo novo no banco (consulta leve, sem baixar tudo). Se gravou, a
  sincronização normal baixa sozinha em poucos segundos, sem precisar
  atualizar a página — mexeu no tablet, o computador acompanha. A
  vigia nunca baixa por cima de edição deste aparelho: se houver
  mudança dos dois lados, aparece o conflito de sempre para escolher.
  Enquanto você digita num campo, ela espera, para a tela não
  recarregar no meio da digitação. Sem login, sem internet ou com a
  aba escondida, ela fica quieta.

### Corrigido (sincronização, ainda não publicado)

- Conflito de sincronização: clicar "Usar a versão do banco" agora
  sempre usa a versão atual do banco, sem redecidir nem abrir janela
  de enviar, mesmo se a cobrança automática mexeu neste aparelho
  depois que o aviso apareceu. A janela de escolha só aparece pelo
  botão "Sincronizar agora" ou pelo pop-up da tela inicial, e oferece
  as duas versões ("Usar a versão do banco" e "Manter este aparelho")
  além de "Decidir depois".
- Ao abrir o aplicativo, se houver conflito, um pop-up já aparece na
  tela inicial, sem precisar entrar em Configurações > Dados. Fechar
  em "Decidir depois" não resolve nada e não reabre sozinho na mesma
  sessão.
- Depois de baixar a versão do banco, a base de comparação passa a
  ser a versão do banco, e salvar só o relógio de ociosidade não
  conta mais como mudança. Isso evita o conflito voltar ao atualizar
  a página sem ninguém ter mexido em nada.
- A migração não troca mais a data interna `xb.since` a cada
  aplicação.
- Atualizar a página em Configurações fica em Configurações, em vez
  de voltar para a tela inicial.

- Proteção entre abas: aba desatualizada não salva mais por cima de
  outra aba do mesmo navegador (`fresh()` em `js/core.js`, listener
  `storage`); era um caminho que apagava o Ocupado/Fora.
- Ocupado/Fora em registro separado de presença
  (`corrente_presence`): só muda no clique, fora do estado
  sincronizado (`canonicalState` exclui `idl.aw`, `applyState`
  preserva o aw local); clique offline fica pendente e é enviado ao
  reconectar, antes de ler a presença. Sem a tabela, degrada sem
  quebrar o app nem a sincronização principal.
- Diferença só de cobrança automática ignora `stk.bal` (saldo
  derivado); merge/baseAw removidos por não terem mais função.

- Escrita no banco com compare-and-swap por `revision` (PATCH filtrando
  `user_id` e a revision lida): escrita atrasada não sobrescreve mais
  mudança nova; em caso de recusa, o app relê o banco e decide de novo
  (até 3 rodadas). Pull não é aplicado se o estado local mudou durante
  a busca, o push grava um snapshot consistente e só limpa o pendente
  se nada mudou durante a gravação, e pedidos de sincronização durante
  uma rodada em andamento são enfileirados.
- Conflito só de cobrança automática de ociosidade (idl/lz/ch) com
  Ocupado/Fora alterado neste aparelho desde a última versão comum
  (`meta.baseAw`) é mesclado: cobrança do banco + toggle local, sem
  perder nenhum dos dois. Aparelho desatualizado não vence o banco.

### Segurança

- JSON importado tratado como não confiável: limite de tamanho,
  remoção de chaves perigosas, normalização de identificadores e cores,
  imagens validadas e prévia sem `innerHTML` de dados do usuário.
- Estado atual validado/normalizado ao abrir o app.
- `Referrer-Policy` restritiva. Apenas chave anon pública no cliente,
  com RLS; `service_role` nunca entra no app.

### Removido (código morto comprovado)

- Referências quebradas a `css/github-dark.min.css` e
  `js/highlight.min.js` (arquivos inexistentes, 404 a cada abertura).
- `wdHist()`, `provasSec()`, `yel()` + estilos, `migr()`, `noMp`/`mpOn`
  e regras CSS `.tf-*` órfãs. Detalhes e evidências em
  `docs/limpeza-codigo.md`.
