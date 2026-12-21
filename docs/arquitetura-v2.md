# Arquitetura — Corrente de Estudos v2

## Visão geral

Aplicativo web estático (HTML/CSS/JavaScript, sem build), publicado
como arquivos simples — ideal para GitHub Pages. Não há servidor
próprio: a persistência é local por padrão e o banco online é um
serviço opcional acessado direto do navegador.

## Base herdada (preservada)

- `index.html` — estrutura das páginas e ordem de carga dos scripts.
- `js/*.js` — módulos em scripts globais (sem bundler), carregados em
  ordem fixa: `core.js` primeiro. Muitos módulos “embrulham” o
  `render()` global para desenhar sua parte depois da renderização
  principal.
- Estado único global **`S`**, salvo em `localStorage` na chave
  `corrente-estudos-v1` pela função `save()` de `js/core.js`.
  Preferências visuais e de menu ficam em outras chaves
  (`corrente-config`, `ce_layout`, `ce_menu` etc.).
- Imagens das notas e sons personalizados ficam no **IndexedDB**
  (`js/notas.js`, `js/lost-terminal.js`).
- `js/nuvem.js` — salvamento opcional no Google Drive do próprio
  usuário (pasta escondida `appDataFolder` + cópia espelho visível em
  “Meu Drive › Corrente de Estudos”), com o envelope
  `corrente-save.json` no formato `{v, savedAt, imgs, data}`.
- O mapa histórico módulo a módulo está em
  [../arquitetura.md](../arquitetura.md).

## Camada v2 (nova, separada)

Carregada por último, sem alterar o comportamento dos módulos antigos
além dos pontos de integração listados abaixo.

| Arquivo | Papel |
|---|---|
| `css/responsive-v2.css` | Responsividade do celular preservando a identidade visual. |
| `js/v2-data.js` | Lógica pura e testável (navegador + Node): parse de importação, validação/normalização, resumo de prévia, hash do estado e decisão de sincronização/conflito. |
| `js/v2-config.js` | Configuração opcional do Supabase (sem segredos; campos vazios = modo local). |
| `js/v2-cloud.js` | Supabase via REST/Auth sem biblioteca externa: login por e-mail (magic link), sessão, leitura/gravação de um estado por usuário. |
| `js/v2-ui.js` | Painel em Configurações, importação com prévia, exportação, backup anterior, status e resolução de conflito. Sem `innerHTML` com dados do usuário. |

### Pontos de integração (mínimos)

1. `index.html` carrega o CSS responsivo por último e os quatro
   scripts v2 depois de todos os módulos antigos, antes da primeira
   renderização.
2. Ao abrir, `v2-ui.js` valida/normaliza o estado atual (cores e
   identificadores seguros) antes da primeira renderização.
3. `save()` é observado para marcar alteração local e agendar a
   sincronização (com debounce e proteção contra loops ao aplicar
   dados vindos do banco/importação).
4. O botão **📥 Importar backup** passa a usar a importação v2 com
   prévia. Os fluxos antigos de salvar no Drive e exportar continuam.

## Persistência e sincronização

- **Local (padrão):** `localStorage` + backup JSON + Google Drive
  opcional, como antes. Sem login.
- **Banco online (opcional):** um registro por usuário na tabela
  `corrente_state` (estado em JSONB, `revision`, `updated_at`),
  protegido por RLS. Ver [banco-de-dados.md](banco-de-dados.md).
- **Conflito:** o aparelho guarda o hash da última versão comum com o
  banco (`corrente-v2-sync-meta`). Se só um lado mudou, sincroniza; se
  os dois mudaram, para e pede escolha. Nada é sobrescrito em silêncio.
- **Backup anterior:** antes de importar, baixar do banco ou restaurar,
  o estado atual é guardado em `corrente-v2-backup-anterior` (se não
  couber no navegador, é baixado como arquivo).

## Segurança — o que foi feito e os limites

Feito na v2:

- JSON importado tratado como não confiável: limite de 50 MB, remoção
  de `__proto__`/`prototype`/`constructor`, normalização de `id` e
  `color` das matérias/tarefas (valores que o app antigo injeta em
  atributos e `style` sem escape), datas e sessões validadas, imagens
  só como `data:image/...;base64`.
- Interface v2 construída com `textContent`, sem `innerHTML` de dados
  do usuário.
- `Referrer-Policy` restritiva via meta. Uma CSP rígida **não** foi
  adicionada porque quebraria os scripts e handlers inline existentes;
  isso fica como trabalho futuro junto de uma eventual refatoração.
- Apenas chave anon pública no cliente, com RLS no banco;
  `service_role` nunca entra no app.

Limites conhecidos:

- O app herdado usa muito `innerHTML` com escape manual (`esc()`). Os
  nomes de matérias/tarefas são escapados nos pontos verificados, mas
  uma auditoria linha a linha de todos os módulos não foi feita.
- A sessão do Supabase fica em `localStorage`; um XSS bem-sucedido
  poderia lê-la. É o padrão de apps estáticos e mais um motivo para a
  validação da importação.
- As imagens das notas não vão para o banco online (continuam no
  aparelho, no backup JSON completo e no Google Drive).
