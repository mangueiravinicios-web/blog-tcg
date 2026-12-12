import { MigrateUpArgs, MigrateDownArgs, sql } from '@payloadcms/db-postgres'

/**
 * Tranca o schema "blog" contra a API pública do Supabase (chaves anon/authenticated).
 * - Liga RLS, sem políticas, em todas as tabelas do schema: a API não lê nem grava nada.
 * - O Payload conecta como blog_app, dono das tabelas: dono não passa pelo RLS, então o painel segue igual.
 * - O conector do Supabase (usado pela rotina do Duet) roda como postgres, que tem BYPASSRLS.
 * - Tira de anon/authenticated qualquer acesso ao schema, agora e nas tabelas criadas depois.
 * Tabelas criadas por migrações futuras: esta migração não as cobre; rode o bloco DO de novo numa nova migração.
 */
export async function up({ db }: MigrateUpArgs): Promise<void> {
  await db.execute(sql`
  DO $$
  DECLARE t record;
  BEGIN
    FOR t IN SELECT tablename FROM pg_tables WHERE schemaname = 'blog' LOOP
      EXECUTE format('ALTER TABLE "blog".%I ENABLE ROW LEVEL SECURITY', t.tablename);
    END LOOP;
  END $$;
  REVOKE ALL ON SCHEMA "blog" FROM anon, authenticated;
  REVOKE ALL ON ALL TABLES IN SCHEMA "blog" FROM anon, authenticated;
  REVOKE ALL ON ALL SEQUENCES IN SCHEMA "blog" FROM anon, authenticated;
  ALTER DEFAULT PRIVILEGES IN SCHEMA "blog" REVOKE ALL ON TABLES FROM anon, authenticated;
  ALTER DEFAULT PRIVILEGES IN SCHEMA "blog" REVOKE ALL ON SEQUENCES FROM anon, authenticated;`)
}

export async function down({ db }: MigrateDownArgs): Promise<void> {
  await db.execute(sql`
  DO $$
  DECLARE t record;
  BEGIN
    FOR t IN SELECT tablename FROM pg_tables WHERE schemaname = 'blog' LOOP
      EXECUTE format('ALTER TABLE "blog".%I DISABLE ROW LEVEL SECURITY', t.tablename);
    END LOOP;
  END $$;`)
}
