/* ===== Corrente de Estudos v2 — configuração do banco online (opcional) =====
   Sem preencher nada aqui, o aplicativo funciona 100% local, como antes
   (localStorage + backup JSON + Google Drive, se já configurado).

   Para ativar o banco gratuito (Supabase):
   1. Crie um projeto gratuito em supabase.com.
   2. Rode o SQL de docs/banco-de-dados.md no SQL Editor (cria a tabela
      e as regras de segurança por usuário — RLS).
   3. Ative o login por e-mail em Authentication > Providers e cadastre
      a URL do aplicativo em Authentication > URL Configuration.
   4. Cole abaixo a URL do projeto e a chave "anon public"
      (Project Settings > API).

   A chave anon é pública por desenho: quem protege os dados são as
   regras RLS do banco. NUNCA cole aqui a chave "service_role" — ela
   ignora todas as regras e deve ficar só em servidor. */
window.CE_V2_CONFIG = {
  supabaseUrl: "https://htijugcethvjdvtxtayq.supabase.co",
  // Chave pública (publishable, equivalente atual à anon public).
  // Quem protege os dados são as regras RLS do banco.
  supabaseAnonKey: "sb_publishable_kQCU1m8GmLIbxFnyXN8ORg_6-xDl99r",
  table: "corrente_state",
};
