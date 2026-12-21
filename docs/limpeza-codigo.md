# Limpeza de código morto

Pedido do dono: a aplicação tinha código que não é mais usado e nunca
foi apagado. Esta auditoria removeu **somente o comprovadamente sem
uso**; o que gerou dúvida razoável foi mantido e está listado no fim.

## Como foi verificado

- Inventário de arquivos JS/CSS e assets, cruzado com as referências
  do `index.html` (todos os JS/CSS existentes estão referenciados;
  nenhum arquivo inteiro estava órfão).
- Contagem de referências de cada função/variável definida, em HTML,
  JS e CSS, incluindo handlers inline, atributos `data-*`, despacho
  por string, `window[...]`, nomes montados dinamicamente
  (ex.: `mp-${fase}`, `nt-bg-${cor}`), rotas/páginas, atalhos e
  recursos escondidos/easter eggs (Terminal Lost, Wrapped, tema GTA).
- Assets conferidos por nome e por caminho: todos são referenciados
  (áudios do Lost e do Wrapped; imagens do tema GTA em CSS/JS).
- Depois das remoções: sintaxe de todos os JS, testes automatizados e
  carregamento completo do app com importação sintética, sem erros.

## O que foi removido

| Remoção | Evidência de que era morto | Tamanho |
|---|---|---|
| `<link>` para `css/github-dark.min.css` e `<script>` para `js/highlight.min.js` no `index.html` | Os arquivos **não existem** no repositório (a página pedia e recebia 404) e não há nenhum uso de `hljs` no código; as notas têm coloração própria. | 2 linhas |
| `wdHist()` em `js/relatorios.js` | Nenhuma chamada em HTML/JS/CSS; substituída por `wdStrength()`, que é a usada nos relatórios. | 197 bytes, 9 linhas |
| `provasSec()` em `js/faculdade.js` | Seção de “Provas e entregas” nunca incluída nas telas da Faculdade (mapa de telas explícito) e sem despacho por string; a contagem regressiva ativa fica em `js/metas-provas.js`. | 946 bytes, 2 linhas |
| `yel()` e seu bloco de estilo `.fc-yl/.fc-yr/.fc-yp` em `js/faculdade.js` | Seção “Onde cada matéria ainda pode ser feita” nunca incluída nas telas; a informação equivalente já aparece destacada em amarelo na tela de Semestres (`vSem`). | 883 + 1.810 bytes, 5 linhas |
| `migr()` e seu comentário em `js/lost-terminal.js` | Correção retroativa datada de 27/10/2026, nunca chamada em nenhum ponto; hoje seria até perigosa, pois usa a constante atual de punição. | ~1,6 KB, 15 linhas |
| `noMp` e `mpOn` em `js/configuracoes.js` | Variáveis definidas e nunca lidas. | ~70 bytes, 2 linhas |
| Regras `.tf2`, `.tf-main`, `.tf-opt` em `css/planejador.css` | Classes de um formulário rápido substituído; nenhum HTML/JS as emite (o formulário atual usa `.tform`). | ~450 bytes, 6 linhas |

Total aproximado: **~6 KB e ~41 linhas** de código morto removidos,
além de eliminar dois pedidos 404 a cada abertura do app.

O ganho é pequeno em tamanho porque a auditoria foi conservadora de
propósito: quase tudo no app está de fato ligado a alguma tela,
sistema de jogo ou easter egg. O peso do repositório está nos assets
(`audio/` ≈ 18 MB), que estão todos em uso e carregam sob demanda.

## Candidatos mantidos (dúvida razoável)

- **`planExtra()` e seus handlers** (`js/metas-provas.js`): o
  formulário nunca é renderizado, mas é a única interface que editaria
  campos ainda lidos pela Lumi/Modo Prova (`cov`, `dom`, `pw`, `dl`,
  `ppri`). Pode ser uma tela desligada por engano, não lixo. Mantido
  para o dono decidir religar ou apagar.
- **Handlers antigos de exportar/importar** em `js/painel-render.js`:
  são substituídos em tempo de execução por `js/nuvem.js` e pela
  camada v2, mas servem de reserva se um módulo posterior falhar.
  Mantidos.
- **`renderShop0()` e a cadeia de “embrulhos” de `render()`**: são o
  mecanismo de extensão dos módulos (loja v2/v3, ligas, Modo Prova
  etc.), não duplicação morta.
- **Classes dinâmicas** como `nt-bg-*`/`nt-c-*` (cores salvas nas
  notas) e `mp-prep`/`mp-final`/`mp-rest` (fases do Modo Prova):
  montadas por concatenação e/ou vindas de conteúdo salvo. Mantidas.
- **Assets grandes** (`audio/wrapped-*.mp3`, imagens GTA): referenciados
  e parte de recursos escondidos/temas. Mantidos; se um dia o tamanho
  do repositório incomodar, a decisão é de produto, não de limpeza.
