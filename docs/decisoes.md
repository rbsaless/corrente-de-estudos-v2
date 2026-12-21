# Decisões do Corrente de Estudos v2

## Equipe de especialistas

A v2 foi planejada com o mesmo método do NURI: o coordenador consultou
quatro chats especialistas do ChatGPT e decidiu os pontos divergentes.

- Corrente v2 | Arquitetura: https://chatgpt.com/c/6b293e8b-3af4-83e9-81c5-4df617f47b29
- Corrente v2 | UX/UI: https://chatgpt.com/c/6b293ee3-b978-83ea-abd6-71fa72881f7d
- Corrente v2 | Front-end: https://chatgpt.com/c/6b293f41-db04-83e9-93d5-a328a0f8ffbf
- Corrente v2 | QA e Revisão: https://chatgpt.com/c/6b293f9c-fd18-83e9-8378-5b084dcb648c

## Decisões

### 1. Evolução incremental em JavaScript, sem reescrever em React

Houve divergência: Arquitetura sugeriu reescrever em React+TypeScript;
Front-end sugeriu evoluir o JavaScript atual. **Decisão do coordenador:
evolução incremental.**

Motivo: o dono pediu preservar o visual e todas as funcionalidades. O
app atual é grande (dezenas de módulos globais interligados, estado
único `S`, muitos sistemas de jogo acoplados). Reescrever agora
colocaria em risco justamente o que deve ser preservado, sem ganho
imediato para o usuário. A camada v2 foi adicionada de forma separada
(`js/v2-data.js`, `js/v2-cloud.js`, `js/v2-ui.js`,
`css/responsive-v2.css`) para uma futura migração poder reaproveitar a
lógica pura já testada.

### 2. Local-first; login só para sincronizar

O uso local sem login continua igual. Login por e-mail (magic link,
via Supabase Auth; Google fica como opção futura) só é necessário para sincronizar com o banco online. Supabase
(Postgres + Auth + RLS) foi a opção gratuita escolhida, configurável e
opcional nesta entrega: sem preencher `js/v2-config.js`, nada muda.

### 3. Importação JSON é o risco principal (P0)

Formato detectado pela estrutura, validação/normalização defensiva,
prévia com conciliação de contagens, backup anterior, confirmação
explícita, cancelar sem alterar, reimportar sem duplicar e restauração
do backup anterior. Mesclagem automática de estados ficou fora de
propósito — ver [migracao-json.md](migracao-json.md).

### 4. Responsivo sem redesenho

Identidade visual congelada. No celular: uma coluna, sem rolagem
horizontal da página, navegação reaproveitada, alvos de toque de
~44px, diálogos quase em tela cheia, suporte a 320px.

### 5. Sincronização nunca sobrescreve em silêncio

Divergência entre aparelho e banco é detectada por hash/revisão em
relação à última versão comum. Se os dois lados mudaram, a
sincronização para e pede escolha explícita. Sessões e histórico não
são mesclados automaticamente para não duplicar XP/elos.

### 6. Segurança do JSON importado

Arquivo importado é tratado como não confiável: limite de tamanho,
remoção de chaves perigosas (`__proto__` etc.), normalização de
identificadores e cores (que entram em HTML/atributos), imagens só em
`data:image/...;base64`, interface v2 sem `innerHTML` com dados do
usuário, apenas chave anon pública com RLS e jamais `service_role` no
cliente.

### 7. Código morto só sai com prova

Auditoria com inventário e verificação de referências (HTML, JS, CSS,
handlers, despacho por string, nomes dinâmicos, rotas e easter eggs).
Só foi removido o comprovadamente sem uso; candidatos com dúvida
razoável foram mantidos e listados em
[limpeza-codigo.md](limpeza-codigo.md).
