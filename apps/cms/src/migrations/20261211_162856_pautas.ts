import { MigrateUpArgs, MigrateDownArgs, sql } from '@payloadcms/db-postgres'

export async function up({ db, payload, req }: MigrateUpArgs): Promise<void> {
  await db.execute(sql`
   CREATE TYPE "blog"."enum_leads_channel" AS ENUM('feed', 'muse', 'manual');
  CREATE TYPE "blog"."enum_leads_language" AS ENUM('pt', 'en', 'ja', 'outro');
  CREATE TYPE "blog"."enum_leads_status" AS ENUM('nova', 'producao', 'rascunho', 'descartada');
  CREATE TYPE "blog"."enum_leads_priority" AS ENUM('3', '2', '1');
  CREATE TABLE "blog"."leads" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"title" varchar NOT NULL,
  	"url" varchar NOT NULL,
  	"source" varchar,
  	"channel" "blog"."enum_leads_channel" DEFAULT 'feed',
  	"language" "blog"."enum_leads_language" DEFAULT 'en',
  	"summary" varchar,
  	"status" "blog"."enum_leads_status" DEFAULT 'nova',
  	"priority" "blog"."enum_leads_priority" DEFAULT '2',
  	"is_rumor" boolean DEFAULT false,
  	"post_id" integer,
  	"note" varchar,
  	"updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"created_at" timestamp(3) with time zone DEFAULT now() NOT NULL
  );
  
  ALTER TABLE "blog"."payload_locked_documents_rels" ADD COLUMN "leads_id" integer;
  ALTER TABLE "blog"."leads" ADD CONSTRAINT "leads_post_id_posts_id_fk" FOREIGN KEY ("post_id") REFERENCES "blog"."posts"("id") ON DELETE set null ON UPDATE no action;
  CREATE UNIQUE INDEX "leads_url_idx" ON "blog"."leads" USING btree ("url");
  CREATE INDEX "leads_status_idx" ON "blog"."leads" USING btree ("status");
  CREATE INDEX "leads_post_idx" ON "blog"."leads" USING btree ("post_id");
  CREATE INDEX "leads_updated_at_idx" ON "blog"."leads" USING btree ("updated_at");
  CREATE INDEX "leads_created_at_idx" ON "blog"."leads" USING btree ("created_at");
  CREATE INDEX "status_createdAt_idx" ON "blog"."leads" USING btree ("status","created_at");
  ALTER TABLE "blog"."payload_locked_documents_rels" ADD CONSTRAINT "payload_locked_documents_rels_leads_fk" FOREIGN KEY ("leads_id") REFERENCES "blog"."leads"("id") ON DELETE cascade ON UPDATE no action;
  CREATE INDEX "payload_locked_documents_rels_leads_id_idx" ON "blog"."payload_locked_documents_rels" USING btree ("leads_id");`)
}

export async function down({ db, payload, req }: MigrateDownArgs): Promise<void> {
  await db.execute(sql`
   ALTER TABLE "blog"."leads" DISABLE ROW LEVEL SECURITY;
  DROP TABLE "blog"."leads" CASCADE;
  ALTER TABLE "blog"."payload_locked_documents_rels" DROP CONSTRAINT "payload_locked_documents_rels_leads_fk";
  
  DROP INDEX "blog"."payload_locked_documents_rels_leads_id_idx";
  ALTER TABLE "blog"."payload_locked_documents_rels" DROP COLUMN "leads_id";
  DROP TYPE "blog"."enum_leads_channel";
  DROP TYPE "blog"."enum_leads_language";
  DROP TYPE "blog"."enum_leads_status";
  DROP TYPE "blog"."enum_leads_priority";`)
}
