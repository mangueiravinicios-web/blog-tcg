import { MigrateUpArgs, MigrateDownArgs, sql } from '@payloadcms/db-postgres'

export async function up({ db, payload, req }: MigrateUpArgs): Promise<void> {
  await db.execute(sql`
   CREATE TYPE "blog"."enum_agent_inbox_status" AS ENUM('pendente', 'importado', 'erro');
  CREATE TABLE "blog"."agent_inbox" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"title" varchar,
  	"status" "blog"."enum_agent_inbox_status" DEFAULT 'pendente',
  	"markdown" varchar NOT NULL,
  	"lead_id" integer,
  	"post_id" integer,
  	"result" varchar,
  	"updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"created_at" timestamp(3) with time zone DEFAULT now() NOT NULL
  );
  
  ALTER TABLE "blog"."payload_locked_documents_rels" ADD COLUMN "agent_inbox_id" integer;
  ALTER TABLE "blog"."agent_inbox" ADD CONSTRAINT "agent_inbox_lead_id_leads_id_fk" FOREIGN KEY ("lead_id") REFERENCES "blog"."leads"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "blog"."agent_inbox" ADD CONSTRAINT "agent_inbox_post_id_posts_id_fk" FOREIGN KEY ("post_id") REFERENCES "blog"."posts"("id") ON DELETE set null ON UPDATE no action;
  CREATE INDEX "agent_inbox_status_idx" ON "blog"."agent_inbox" USING btree ("status");
  CREATE INDEX "agent_inbox_lead_idx" ON "blog"."agent_inbox" USING btree ("lead_id");
  CREATE INDEX "agent_inbox_post_idx" ON "blog"."agent_inbox" USING btree ("post_id");
  CREATE INDEX "agent_inbox_updated_at_idx" ON "blog"."agent_inbox" USING btree ("updated_at");
  CREATE INDEX "agent_inbox_created_at_idx" ON "blog"."agent_inbox" USING btree ("created_at");
  ALTER TABLE "blog"."payload_locked_documents_rels" ADD CONSTRAINT "payload_locked_documents_rels_agent_inbox_fk" FOREIGN KEY ("agent_inbox_id") REFERENCES "blog"."agent_inbox"("id") ON DELETE cascade ON UPDATE no action;
  CREATE INDEX "payload_locked_documents_rels_agent_inbox_id_idx" ON "blog"."payload_locked_documents_rels" USING btree ("agent_inbox_id");`)
}

export async function down({ db, payload, req }: MigrateDownArgs): Promise<void> {
  await db.execute(sql`
   ALTER TABLE "blog"."agent_inbox" DISABLE ROW LEVEL SECURITY;
  DROP TABLE "blog"."agent_inbox" CASCADE;
  ALTER TABLE "blog"."payload_locked_documents_rels" DROP CONSTRAINT "payload_locked_documents_rels_agent_inbox_fk";
  
  DROP INDEX "blog"."payload_locked_documents_rels_agent_inbox_id_idx";
  ALTER TABLE "blog"."payload_locked_documents_rels" DROP COLUMN "agent_inbox_id";
  DROP TYPE "blog"."enum_agent_inbox_status";`)
}
