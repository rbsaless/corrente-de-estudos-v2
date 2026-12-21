# ⛓️ Corrente de Estudos v2

Aplicação web pessoal de estudos e produtividade: matérias, tarefas,
cronômetro, streak, XP e níveis, banco de lazer, elos e loja, ligas,
relatórios e planejamento, notas, Modo Prova, Faculdade, Lumi e
Terminal Lost.

A v2 é uma **evolução incremental** da versão anterior: o visual e as
funcionalidades foram preservados, e o trabalho foi em lógica,
segurança, confiabilidade e uso no celular.

## O que mudou na v2

- **Responsivo para celular** sem redesenho: uma coluna, sem rolagem
  horizontal da página, alvos de toque de ~44px, diálogos dentro da
  tela e suporte a telas de 320px (`css/responsive-v2.css`).
- **Importação de save JSON segura**: aceita o backup direto e o
  envelope da nuvem (`corrente-save.json`), valida e normaliza o
  arquivo, mostra **prévia com conciliação de contagens** antes de
  substituir qualquer coisa, guarda o **backup anterior** para voltar
  atrás e nunca sobrescreve em silêncio.
- **Banco online gratuito opcional** (Supabase: Postgres + Auth + RLS),
  com login por e-mail (magic link, sem senha) e sincronização com
  detecção de conflito. Sem configuração, o app continua
  **local-first, sem login**.
- **Limpeza de código morto** comprovadamente sem uso
  (ver [docs/limpeza-codigo.md](docs/limpeza-codigo.md)).
- **Testes automatizados** da camada de dados e **documentação**.

## Como rodar localmente

Não precisa instalar nada. Sirva a pasta com qualquer servidor estático:

```bash
python3 -m http.server 8000
# abra http://localhost:8000
```

Abrir o `index.html` direto do disco também funciona para o uso local,
mas o link de entrada por e-mail do banco online exige uma URL
http(s) cadastrada.

## Como publicar no GitHub Pages

1. Crie o repositório (ex.: `Corrente-de-Estudos-v2`) e envie esta pasta.
2. Em **Settings › Pages**, escolha a branch principal e a pasta raiz.
3. O app fica em `https://SEU-USUARIO.github.io/Corrente-de-Estudos-v2/`.

> Atenção ao tamanho: a pasta `audio/` tem ~18 MB (sons do Terminal Lost
> e do Wrapped). Ela é carregada sob demanda (`preload="none"`), mas
> conta no tamanho do repositório.

## Migrar seus dados da versão anterior

1. Na versão anterior, baixe o backup (💾 Salvar) **ou** use o
   `corrente-save.json` da pasta “Corrente de Estudos” do Google Drive.
2. Na v2, vá em **⚙️ Configurações › Dados e sincronização (v2)** e
   clique em **Importar save JSON (com prévia)** — o botão
   **📥 Importar backup** do menu faz o mesmo.
3. Confira a prévia (matérias, tarefas, sessões, minutos, elos, notas
   e período) e confirme. Cancelar não altera nada.
4. Se algo ficar estranho, use **↩ Restaurar backup anterior** no
   mesmo painel.

Detalhes em [docs/migracao-json.md](docs/migracao-json.md).

## Banco online (opcional)

Passo a passo completo, com o SQL e as regras de segurança, em
[docs/banco-de-dados.md](docs/banco-de-dados.md). Resumo: criar um
projeto gratuito no Supabase, rodar o SQL, ativar o login por e-mail e
preencher `js/v2-config.js` com a URL do projeto e a chave **anon**
(pública por desenho; quem protege os dados são as regras RLS).
**Nunca** coloque a chave `service_role` no aplicativo.

## Testes

```bash
node tests/v2-data.test.js
```

Ver [docs/testes.md](docs/testes.md).

## Documentação

- [docs/arquitetura-v2.md](docs/arquitetura-v2.md) — como o app é
  organizado, estado, persistência e a camada v2.
- [docs/banco-de-dados.md](docs/banco-de-dados.md) — Supabase, SQL,
  RLS, login por e-mail e roteiro de verificação de isolamento.
- [docs/migracao-json.md](docs/migracao-json.md) — formatos aceitos,
  prévia, backup anterior, rollback e por que não há mesclagem.
- [docs/decisoes.md](docs/decisoes.md) — decisões do projeto e a
  equipe de especialistas que participou.
- [docs/limpeza-codigo.md](docs/limpeza-codigo.md) — auditoria de
  código morto: o que saiu, evidências e candidatos mantidos.
- [docs/testes.md](docs/testes.md) — o que é testado e como.
- [arquitetura.md](arquitetura.md) — mapa histórico dos módulos
  originais (mantido como referência).
- [CHANGELOG.md](CHANGELOG.md)

## Limitações conhecidas

- As imagens das notas ficam no IndexedDB do aparelho. O backup JSON
  completo as inclui; a sincronização com o banco online leva o estado,
  mas **não** as imagens — para trocar de aparelho com imagens, use o
  backup JSON ou o Google Drive.
- A sessão do banco online fica no `localStorage` (padrão de app
  estático). A importação JSON é validada e escapada para reduzir o
  risco de XSS, mas o app antigo usa muito `innerHTML` com escape
  manual; ver [docs/arquitetura-v2.md](docs/arquitetura-v2.md).
- Não há mesclagem automática de dois estados diferentes: a importação
  substitui com prévia + backup anterior, e a sincronização pede
  escolha explícita em caso de conflito. O motivo está em
  [docs/migracao-json.md](docs/migracao-json.md).
