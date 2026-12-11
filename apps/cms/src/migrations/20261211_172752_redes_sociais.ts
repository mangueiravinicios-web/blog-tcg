import { MigrateUpArgs, MigrateDownArgs, sql } from '@payloadcms/db-postgres'

export async function up({ db, payload, req }: MigrateUpArgs): Promise<void> {
  await db.execute(sql`
   CREATE TYPE "blog"."enum_posts_social_mode" AS ENUM('agora', 'fila');
  CREATE TYPE "blog"."enum__posts_v_version_social_mode" AS ENUM('agora', 'fila');
  CREATE TYPE "blog"."enum_social_shares_status" AS ENUM('enviado', 'parcial', 'falhou');
  CREATE TABLE "blog"."social_shares" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"title" varchar,
  	"post_id" integer NOT NULL,
  	"status" "blog"."enum_social_shares_status" DEFAULT 'parcial',
  	"sent_channels" varchar,
  	"attempts" numeric DEFAULT 0,
  	"log" varchar,
  	"updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"created_at" timestamp(3) with time zone DEFAULT now() NOT NULL
  );
  
  ALTER TABLE "blog"."posts" ADD COLUMN "social_enabled" boolean DEFAULT true;
  ALTER TABLE "blog"."posts" ADD COLUMN "social_mode" "blog"."enum_posts_social_mode" DEFAULT 'agora';
  ALTER TABLE "blog"."posts" ADD COLUMN "social_x" varchar;
  ALTER TABLE "blog"."posts" ADD COLUMN "social_threads" varchar;
  ALTER TABLE "blog"."posts" ADD COLUMN "social_instagram" varchar;
  ALTER TABLE "blog"."_posts_v" ADD COLUMN "version_social_enabled" boolean DEFAULT true;
  ALTER TABLE "blog"."_posts_v" ADD COLUMN "version_social_mode" "blog"."enum__posts_v_version_social_mode" DEFAULT 'agora';
  ALTER TABLE "blog"."_posts_v" ADD COLUMN "version_social_x" varchar;
  ALTER TABLE "blog"."_posts_v" ADD COLUMN "version_social_threads" varchar;
  ALTER TABLE "blog"."_posts_v" ADD COLUMN "version_social_instagram" varchar;
  ALTER TABLE "blog"."payload_locked_documents_rels" ADD COLUMN "social_shares_id" integer;
  ALTER TABLE "blog"."social_shares" ADD CONSTRAINT "social_shares_post_id_posts_id_fk" FOREIGN KEY ("post_id") REFERENCES "blog"."posts"("id") ON DELETE set null ON UPDATE no action;
  CREATE UNIQUE INDEX "social_shares_post_idx" ON "blog"."social_shares" USING btree ("post_id");
  CREATE INDEX "social_shares_updated_at_idx" ON "blog"."social_shares" USING btree ("updated_at");
  CREATE INDEX "social_shares_created_at_idx" ON "blog"."social_shares" USING btree ("created_at");
  ALTER TABLE "blog"."payload_locked_documents_rels" ADD CONSTRAINT "payload_locked_documents_rels_social_shares_fk" FOREIGN KEY ("social_shares_id") REFERENCES "blog"."social_shares"("id") ON DELETE cascade ON UPDATE no action;
  CREATE INDEX "payload_locked_documents_rels_social_shares_id_idx" ON "blog"."payload_locked_documents_rels" USING btree ("social_shares_id");`)
}

export async function down({ db, payload, req }: MigrateDownArgs): Promise<void> {
  await db.execute(sql`
   ALTER TABLE "blog"."social_shares" DISABLE ROW LEVEL SECURITY;
  DROP TABLE "blog"."social_shares" CASCADE;
  ALTER TABLE "blog"."payload_locked_documents_rels" DROP CONSTRAINT "payload_locked_documents_rels_social_shares_fk";
  
  DROP INDEX "blog"."payload_locked_documents_rels_social_shares_id_idx";
  ALTER TABLE "blog"."posts" DROP COLUMN "social_enabled";
  ALTER TABLE "blog"."posts" DROP COLUMN "social_mode";
  ALTER TABLE "blog"."posts" DROP COLUMN "social_x";
  ALTER TABLE "blog"."posts" DROP COLUMN "social_threads";
  ALTER TABLE "blog"."posts" DROP COLUMN "social_instagram";
  ALTER TABLE "blog"."_posts_v" DROP COLUMN "version_social_enabled";
  ALTER TABLE "blog"."_posts_v" DROP COLUMN "version_social_mode";
  ALTER TABLE "blog"."_posts_v" DROP COLUMN "version_social_x";
  ALTER TABLE "blog"."_posts_v" DROP COLUMN "version_social_threads";
  ALTER TABLE "blog"."_posts_v" DROP COLUMN "version_social_instagram";
  ALTER TABLE "blog"."payload_locked_documents_rels" DROP COLUMN "social_shares_id";
  DROP TYPE "blog"."enum_posts_social_mode";
  DROP TYPE "blog"."enum__posts_v_version_social_mode";
  DROP TYPE "blog"."enum_social_shares_status";`)
}
