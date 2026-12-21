# Changelog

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
