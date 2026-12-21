# Banco de dados online (opcional) — Supabase

O Corrente de Estudos v2 funciona **sem banco e sem login**. Este
documento é para ativar a sincronização online gratuita com Supabase
(Postgres + Auth + Row Level Security).

> Nesta entrega local, nenhum projeto Supabase foi criado e nenhuma
> credencial foi inventada: a integração está pronta para configurar.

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

## 3. Ativar o login com Google

1. **Authentication › Providers › Google**: ative e siga o assistente
   (ele pede um Client ID/Secret do Google Cloud; o próprio painel
   mostra a URL de callback para cadastrar no Google).
2. **Authentication › URL Configuration**:
   - **Site URL**: a URL publicada do app
     (ex.: `https://SEU-USUARIO.github.io/Corrente-de-Estudos-v2/`).
   - **Redirect URLs**: a mesma URL (e `http://localhost:8000/` se
     for testar localmente).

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
- Ao entrar com o Google: se o banco estiver vazio, o estado do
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

1. Entre com a conta Google A, sincronize e confirme a linha na tabela
   (**Table Editor › corrente_state**).
2. Em outro navegador/perfil, entre com uma conta Google B: o app deve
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
