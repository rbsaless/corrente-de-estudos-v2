# Banco de dados online (opcional) — Supabase

O Corrente de Estudos v2 funciona **sem banco e sem login**. Este
documento é para ativar a sincronização online gratuita com Supabase
(Postgres + Auth + Row Level Security).

> O caminho escolhido é o **login por e-mail (magic link, sem senha)**.
> Login com Google continua possível no código, mas é opção futura e
> não é necessário para usar o banco.
>
> **Projeto ativo (2026-12-21):** `corrente-de-estudos-v2`, plano Free,
> região South America (São Paulo), tabela `corrente_state` criada com
> RLS e as 4 policies, provedor de e-mail/magic link ativado e URLs do
> app publicado cadastradas. A URL pública do projeto e a chave
> publishable já estão em `js/v2-config.js`. As seções abaixo ficam
> como registro de como reproduzir a configuração.

## 1. Criar o projeto

1. Crie uma conta e um projeto gratuito em https://supabase.com
   (plano Free é suficiente para uso pessoal).
2. Guarde a senha do banco que você definir — ela não vai no app.

## 2. Criar a tabela e as regras de segurança (RLS)

No painel do Supabase, abra **SQL Editor**, cole e execute:

```sql
-- Um estado por usuário. O aplicativo inteiro vive no JSONB `state`,
-- no mesmo formato do backup JSON.
create table if not exists public.corrente_state (
  user_id    uuid primary key references auth.users (id) on delete cascade,
  state      jsonb not null,
  revision   bigint not null default 1,
  updated_at timestamptz not null default now()
);

-- Segurança por linha: cada usuário só enxerga a própria linha.
alter table public.corrente_state enable row level security;

create policy "ler o proprio estado"
  on public.corrente_state for select
  using (auth.uid() = user_id);

create policy "criar o proprio estado"
  on public.corrente_state for insert
  with check (auth.uid() = user_id);

create policy "atualizar o proprio estado"
  on public.corrente_state for update
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

create policy "apagar o proprio estado"
  on public.corrente_state for delete
  using (auth.uid() = user_id);
```

Sem essas políticas, **não** configure o app: a chave anon sozinha não
protege nada — quem protege é o RLS.

## 3. Ativar o login por e-mail (magic link)

1. **Authentication › Providers › Email**: deixe o provedor de e-mail
   ativado e permita novos cadastros (o aplicativo pede o link com
   `create_user: true`, então o primeiro acesso cria a conta).
2. **Authentication › URL Configuration**:
   - **Site URL**: `https://rbsaless.github.io/corrente-de-estudos-v2/`
   - **Redirect URLs**: adicione exatamente
     `https://rbsaless.github.io/corrente-de-estudos-v2/`
     (e `http://localhost:8000/` somente se for testar localmente).
3. No aplicativo, em **Configurações › Dados e sincronização (v2)**,
   a pessoa digita o e-mail e toca em **Enviar link de entrada**. O
   Supabase envia um link; ao tocar nele, o navegador volta para a URL
   acima já com a sessão, e o aplicativo sincroniza.
4. O link expira e só pode ser usado uma vez. Se expirar, o aplicativo
   avisa e basta pedir um novo. Confira também a caixa de spam.

> Login com Google (opção futura): exigiria ativar o provedor Google e
> cadastrar Client ID/Secret do Google Cloud. Não é necessário para o
> caminho por e-mail.

## 4. Configurar o aplicativo

Em **Project Settings › API**, copie a **Project URL** e a chave
**anon public** e preencha `js/v2-config.js`:

```js
window.CE_V2_CONFIG = {
  supabaseUrl: "https://SEU-PROJETO.supabase.co",
  supabaseAnonKey: "SUA-CHAVE-ANON-PUBLIC",
  table: "corrente_state",
};
```

- A chave **anon** é pública por desenho e pode ficar no repositório.
- A chave **`service_role` nunca** deve entrar no app nem no
  repositório: ela ignora o RLS.

## 5. Como a sincronização se comporta

- Sem configuração ou sem login: modo local, como antes.
- Ao entrar pelo link do e-mail: se o banco estiver vazio, o estado do
  aparelho é enviado; se o aparelho estiver vazio e o banco tiver
  dados, eles são baixados (com backup anterior guardado).
- Alterações locais são enviadas com alguns segundos de espera
  (debounce). Sem internet, ficam pendentes e sincronizam ao voltar.
- **Conflito** (aparelho e banco mudaram desde a última versão comum):
  nada é sobrescrito; o painel em Configurações pede para escolher
  “Manter este aparelho” ou “Usar a versão do banco”.
- Importar um save JSON com login ativo envia o estado migrado ao
  banco; se o banco tiver uma versão divergente, o app pergunta antes
  de substituir.
- As imagens das notas **não** são enviadas ao banco (limite de tamanho
  e simplicidade). Use o backup JSON completo ou o Google Drive para
  levá-las a outro aparelho.

## 6. Roteiro de verificação de isolamento (fazer após configurar)

Estes testes exigem um projeto real e **não foram executados** nesta
entrega local. Depois de configurar, verifique:

1. Entre com o e-mail A (link de entrada), sincronize e confirme a
   linha na tabela (**Table Editor › corrente_state**).
2. Em outro navegador/perfil, entre com um e-mail B: o app deve
   começar vazio para B e **não** mostrar os dados de A.
3. Com o token da conta B, tente ler a linha de A pela API REST
   (`GET /rest/v1/corrente_state`): a resposta deve vir vazia.
4. Tente gravar uma linha com `user_id` de A usando o token de B:
   o banco deve recusar (violação de RLS).
5. Sem login, usando só a chave anon, tente ler a tabela: deve vir
   vazio/recusado.
6. Altere dados em dois aparelhos sem sincronizar um deles e depois
   sincronize: o app deve mostrar o conflito e pedir escolha, sem
   apagar nenhuma das versões.
