-- Números de pedido começam em 1001
ALTER SEQUENCE "orders_number_seq" RESTART WITH 1001;
--> statement-breakpoint
-- Políticas de acesso: RLS habilitado em todas as tabelas, sem políticas públicas.
-- A aplicação conecta com o papel dono das tabelas (que ignora RLS). Assim, se o banco
-- for exposto por uma API automática (ex.: PostgREST/Supabase com chave anônima),
-- nenhum dado pessoal fica acessível.
DO $$
DECLARE t record;
BEGIN
  FOR t IN SELECT tablename FROM pg_tables WHERE schemaname = 'public' LOOP
    EXECUTE format('ALTER TABLE public.%I ENABLE ROW LEVEL SECURITY', t.tablename);
  END LOOP;
END $$;
