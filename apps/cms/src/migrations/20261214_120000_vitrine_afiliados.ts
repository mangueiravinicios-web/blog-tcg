import { MigrateUpArgs, MigrateDownArgs, sql } from '@payloadcms/db-postgres'

/** Foto, preço, tipo e "recomendar" nos links de afiliado (caixa de compra com foto e vitrine no fim dos posts). */
export async function up({ db }: MigrateUpArgs): Promise<void> {
  await db.execute(sql`
  DO $$ BEGIN
    CREATE TYPE "blog"."enum_affiliate_links_kind" AS ENUM('produto', 'booster', 'blister', 'colecao', 'baralho', 'acessorio');
  EXCEPTION WHEN duplicate_object THEN null; END $$;
  ALTER TABLE "blog"."affiliate_links" ADD COLUMN IF NOT EXISTS "image" varchar;
  ALTER TABLE "blog"."affiliate_links" ADD COLUMN IF NOT EXISTS "price" numeric;
  ALTER TABLE "blog"."affiliate_links" ADD COLUMN IF NOT EXISTS "checked_at" timestamp(3) with time zone;
  ALTER TABLE "blog"."affiliate_links" ADD COLUMN IF NOT EXISTS "kind" "blog"."enum_affiliate_links_kind" DEFAULT 'produto';
  ALTER TABLE "blog"."affiliate_links" ADD COLUMN IF NOT EXISTS "recommend" boolean DEFAULT false;
  ALTER TABLE "blog"."affiliate_links" ADD COLUMN IF NOT EXISTS "label" varchar;`)
}

export async function down({ db }: MigrateDownArgs): Promise<void> {
  await db.execute(sql`
  ALTER TABLE "blog"."affiliate_links" DROP COLUMN IF EXISTS "image";
  ALTER TABLE "blog"."affiliate_links" DROP COLUMN IF EXISTS "price";
  ALTER TABLE "blog"."affiliate_links" DROP COLUMN IF EXISTS "checked_at";
  ALTER TABLE "blog"."affiliate_links" DROP COLUMN IF EXISTS "kind";
  ALTER TABLE "blog"."affiliate_links" DROP COLUMN IF EXISTS "recommend";
  ALTER TABLE "blog"."affiliate_links" DROP COLUMN IF EXISTS "label";
  DROP TYPE IF EXISTS "blog"."enum_affiliate_links_kind";`)
}
