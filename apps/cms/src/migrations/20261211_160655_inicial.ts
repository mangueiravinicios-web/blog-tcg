import { MigrateUpArgs, MigrateDownArgs, sql } from '@payloadcms/db-postgres'

export async function up({ db, payload, req }: MigrateUpArgs): Promise<void> {
  await db.execute(sql`CREATE SCHEMA IF NOT EXISTS "blog";`)
  await db.execute(sql`
   CREATE TYPE "blog"."enum_posts_sources_language" AS ENUM('pt', 'en', 'ja', 'es', 'outro');
  CREATE TYPE "blog"."enum_posts_origin" AS ENUM('manual', 'agente', 'arquivo');
  CREATE TYPE "blog"."enum_posts_editorial_status" AS ENUM('rascunho', 'revisao', 'aprovado', 'agendado', 'publicado');
  CREATE TYPE "blog"."enum_posts_scheduledfor_tz" AS ENUM('America/Sao_Paulo');
  CREATE TYPE "blog"."enum_posts_format" AS ENUM('lancamento', 'torneio', 'meta', 'em-alta', 'vazamento', 'guia', 'noticia');
  CREATE TYPE "blog"."enum_posts_status" AS ENUM('draft', 'published');
  CREATE TYPE "blog"."enum__posts_v_version_sources_language" AS ENUM('pt', 'en', 'ja', 'es', 'outro');
  CREATE TYPE "blog"."enum__posts_v_version_origin" AS ENUM('manual', 'agente', 'arquivo');
  CREATE TYPE "blog"."enum__posts_v_version_editorial_status" AS ENUM('rascunho', 'revisao', 'aprovado', 'agendado', 'publicado');
  CREATE TYPE "blog"."enum__posts_v_version_scheduledfor_tz" AS ENUM('America/Sao_Paulo');
  CREATE TYPE "blog"."enum__posts_v_version_format" AS ENUM('lancamento', 'torneio', 'meta', 'em-alta', 'vazamento', 'guia', 'noticia');
  CREATE TYPE "blog"."enum__posts_v_version_status" AS ENUM('draft', 'published');
  CREATE TYPE "blog"."enum_tags_kind" AS ENUM('colecao', 'deck', 'pokemon', 'produto', 'evento', 'outro');
  CREATE TYPE "blog"."enum_pages_status" AS ENUM('draft', 'published');
  CREATE TYPE "blog"."enum__pages_v_version_status" AS ENUM('draft', 'published');
  CREATE TYPE "blog"."enum_stores_kind" AS ENUM('loja', 'marketplace', 'varejo', 'oficial');
  CREATE TYPE "blog"."enum_affiliate_links_program" AS ENUM('amazon', 'shopee', 'mercadolivre', 'nenhum');
  CREATE TYPE "blog"."enum_users_roles" AS ENUM('admin', 'editor', 'agent');
  CREATE TYPE "blog"."enum_redirects_to_type" AS ENUM('reference', 'custom');
  CREATE TYPE "blog"."enum_site_settings_socials_network" AS ENUM('instagram', 'x', 'youtube', 'tiktok', 'threads', 'bluesky', 'whatsapp', 'discord');
  CREATE TABLE "blog"."posts_sources" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"id" varchar PRIMARY KEY NOT NULL,
  	"name" varchar,
  	"url" varchar,
  	"language" "blog"."enum_posts_sources_language" DEFAULT 'pt'
  );
  
  CREATE TABLE "blog"."posts_faq" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"id" varchar PRIMARY KEY NOT NULL,
  	"question" varchar,
  	"answer" varchar
  );
  
  CREATE TABLE "blog"."posts" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"title" varchar,
  	"dek" varchar,
  	"hero_image_id" integer,
  	"content" jsonb,
  	"data_as_of" timestamp(3) with time zone,
  	"origin" "blog"."enum_posts_origin" DEFAULT 'manual',
  	"external_id" varchar,
  	"agent_notes" varchar,
  	"editorial_status" "blog"."enum_posts_editorial_status" DEFAULT 'rascunho',
  	"scheduled_for" timestamp(3) with time zone,
  	"scheduledfor_tz" "blog"."enum_posts_scheduledfor_tz" DEFAULT 'America/Sao_Paulo',
  	"format" "blog"."enum_posts_format" DEFAULT 'noticia',
  	"category_id" integer,
  	"is_rumor" boolean DEFAULT false,
  	"evergreen" boolean DEFAULT false,
  	"featured" boolean DEFAULT false,
  	"generate_slug" boolean DEFAULT true,
  	"slug" varchar,
  	"published_at" timestamp(3) with time zone,
  	"mark_as_updated" boolean DEFAULT false,
  	"content_updated_at" timestamp(3) with time zone,
  	"meta_title" varchar,
  	"meta_description" varchar,
  	"meta_image_id" integer,
  	"meta_noindex" boolean DEFAULT false,
  	"updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"created_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"_status" "blog"."enum_posts_status" DEFAULT 'draft'
  );
  
  CREATE TABLE "blog"."posts_rels" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"order" integer,
  	"parent_id" integer NOT NULL,
  	"path" varchar NOT NULL,
  	"tags_id" integer,
  	"users_id" integer
  );
  
  CREATE TABLE "blog"."_posts_v_version_sources" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"id" serial PRIMARY KEY NOT NULL,
  	"name" varchar,
  	"url" varchar,
  	"language" "blog"."enum__posts_v_version_sources_language" DEFAULT 'pt',
  	"_uuid" varchar
  );
  
  CREATE TABLE "blog"."_posts_v_version_faq" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"id" serial PRIMARY KEY NOT NULL,
  	"question" varchar,
  	"answer" varchar,
  	"_uuid" varchar
  );
  
  CREATE TABLE "blog"."_posts_v" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"parent_id" integer,
  	"version_title" varchar,
  	"version_dek" varchar,
  	"version_hero_image_id" integer,
  	"version_content" jsonb,
  	"version_data_as_of" timestamp(3) with time zone,
  	"version_origin" "blog"."enum__posts_v_version_origin" DEFAULT 'manual',
  	"version_external_id" varchar,
  	"version_agent_notes" varchar,
  	"version_editorial_status" "blog"."enum__posts_v_version_editorial_status" DEFAULT 'rascunho',
  	"version_scheduled_for" timestamp(3) with time zone,
  	"version_scheduledfor_tz" "blog"."enum__posts_v_version_scheduledfor_tz" DEFAULT 'America/Sao_Paulo',
  	"version_format" "blog"."enum__posts_v_version_format" DEFAULT 'noticia',
  	"version_category_id" integer,
  	"version_is_rumor" boolean DEFAULT false,
  	"version_evergreen" boolean DEFAULT false,
  	"version_featured" boolean DEFAULT false,
  	"version_generate_slug" boolean DEFAULT true,
  	"version_slug" varchar,
  	"version_published_at" timestamp(3) with time zone,
  	"version_mark_as_updated" boolean DEFAULT false,
  	"version_content_updated_at" timestamp(3) with time zone,
  	"version_meta_title" varchar,
  	"version_meta_description" varchar,
  	"version_meta_image_id" integer,
  	"version_meta_noindex" boolean DEFAULT false,
  	"version_updated_at" timestamp(3) with time zone,
  	"version_created_at" timestamp(3) with time zone,
  	"version__status" "blog"."enum__posts_v_version_status" DEFAULT 'draft',
  	"created_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"latest" boolean,
  	"autosave" boolean
  );
  
  CREATE TABLE "blog"."_posts_v_rels" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"order" integer,
  	"parent_id" integer NOT NULL,
  	"path" varchar NOT NULL,
  	"tags_id" integer,
  	"users_id" integer
  );
  
  CREATE TABLE "blog"."categories" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"name" varchar NOT NULL,
  	"generate_slug" boolean DEFAULT true,
  	"slug" varchar NOT NULL,
  	"description" varchar NOT NULL,
  	"order" numeric DEFAULT 10,
  	"show_in_nav" boolean DEFAULT true,
  	"updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"created_at" timestamp(3) with time zone DEFAULT now() NOT NULL
  );
  
  CREATE TABLE "blog"."tags" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"name" varchar NOT NULL,
  	"generate_slug" boolean DEFAULT true,
  	"slug" varchar NOT NULL,
  	"kind" "blog"."enum_tags_kind" DEFAULT 'outro',
  	"description" varchar,
  	"updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"created_at" timestamp(3) with time zone DEFAULT now() NOT NULL
  );
  
  CREATE TABLE "blog"."pages" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"title" varchar,
  	"generate_slug" boolean DEFAULT true,
  	"slug" varchar,
  	"summary" varchar,
  	"content" jsonb,
  	"show_in_footer" boolean DEFAULT true,
  	"meta_title" varchar,
  	"meta_description" varchar,
  	"meta_image_id" integer,
  	"meta_noindex" boolean DEFAULT false,
  	"updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"created_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"_status" "blog"."enum_pages_status" DEFAULT 'draft'
  );
  
  CREATE TABLE "blog"."_pages_v" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"parent_id" integer,
  	"version_title" varchar,
  	"version_generate_slug" boolean DEFAULT true,
  	"version_slug" varchar,
  	"version_summary" varchar,
  	"version_content" jsonb,
  	"version_show_in_footer" boolean DEFAULT true,
  	"version_meta_title" varchar,
  	"version_meta_description" varchar,
  	"version_meta_image_id" integer,
  	"version_meta_noindex" boolean DEFAULT false,
  	"version_updated_at" timestamp(3) with time zone,
  	"version_created_at" timestamp(3) with time zone,
  	"version__status" "blog"."enum__pages_v_version_status" DEFAULT 'draft',
  	"created_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"latest" boolean
  );
  
  CREATE TABLE "blog"."media" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"alt" varchar NOT NULL,
  	"credit" varchar,
  	"credit_url" varchar,
  	"updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"created_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"url" varchar,
  	"thumbnail_u_r_l" varchar,
  	"filename" varchar,
  	"mime_type" varchar,
  	"filesize" numeric,
  	"width" numeric,
  	"height" numeric,
  	"focal_x" numeric,
  	"focal_y" numeric,
  	"sizes_thumb_url" varchar,
  	"sizes_thumb_width" numeric,
  	"sizes_thumb_height" numeric,
  	"sizes_thumb_mime_type" varchar,
  	"sizes_thumb_filesize" numeric,
  	"sizes_thumb_filename" varchar,
  	"sizes_card_url" varchar,
  	"sizes_card_width" numeric,
  	"sizes_card_height" numeric,
  	"sizes_card_mime_type" varchar,
  	"sizes_card_filesize" numeric,
  	"sizes_card_filename" varchar,
  	"sizes_content_url" varchar,
  	"sizes_content_width" numeric,
  	"sizes_content_height" numeric,
  	"sizes_content_mime_type" varchar,
  	"sizes_content_filesize" numeric,
  	"sizes_content_filename" varchar,
  	"sizes_wide_url" varchar,
  	"sizes_wide_width" numeric,
  	"sizes_wide_height" numeric,
  	"sizes_wide_mime_type" varchar,
  	"sizes_wide_filesize" numeric,
  	"sizes_wide_filename" varchar,
  	"sizes_og_url" varchar,
  	"sizes_og_width" numeric,
  	"sizes_og_height" numeric,
  	"sizes_og_mime_type" varchar,
  	"sizes_og_filesize" numeric,
  	"sizes_og_filename" varchar
  );
  
  CREATE TABLE "blog"."stores" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"name" varchar NOT NULL,
  	"website" varchar,
  	"kind" "blog"."enum_stores_kind" DEFAULT 'loja',
  	"updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"created_at" timestamp(3) with time zone DEFAULT now() NOT NULL
  );
  
  CREATE TABLE "blog"."affiliate_links" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"name" varchar NOT NULL,
  	"generate_slug" boolean DEFAULT true,
  	"slug" varchar NOT NULL,
  	"url" varchar NOT NULL,
  	"store_id" integer,
  	"program" "blog"."enum_affiliate_links_program" DEFAULT 'nenhum',
  	"updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"created_at" timestamp(3) with time zone DEFAULT now() NOT NULL
  );
  
  CREATE TABLE "blog"."users_roles" (
  	"order" integer NOT NULL,
  	"parent_id" integer NOT NULL,
  	"value" "blog"."enum_users_roles",
  	"id" serial PRIMARY KEY NOT NULL
  );
  
  CREATE TABLE "blog"."users_links" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"id" varchar PRIMARY KEY NOT NULL,
  	"label" varchar NOT NULL,
  	"url" varchar NOT NULL
  );
  
  CREATE TABLE "blog"."users_sessions" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"id" varchar PRIMARY KEY NOT NULL,
  	"created_at" timestamp(3) with time zone,
  	"expires_at" timestamp(3) with time zone NOT NULL
  );
  
  CREATE TABLE "blog"."users" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"name" varchar NOT NULL,
  	"generate_slug" boolean DEFAULT true,
  	"slug" varchar NOT NULL,
  	"show_as_author" boolean DEFAULT true,
  	"job_title" varchar,
  	"bio" varchar,
  	"avatar_id" integer,
  	"updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"created_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"enable_a_p_i_key" boolean,
  	"api_key" varchar,
  	"api_key_index" varchar,
  	"email" varchar NOT NULL,
  	"reset_password_token" varchar,
  	"reset_password_expiration" timestamp(3) with time zone,
  	"salt" varchar,
  	"hash" varchar,
  	"reset_password_requested_at" timestamp(3) with time zone,
  	"login_attempts" numeric DEFAULT 0,
  	"lock_until" timestamp(3) with time zone
  );
  
  CREATE TABLE "blog"."redirects" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"from" varchar NOT NULL,
  	"to_type" "blog"."enum_redirects_to_type" DEFAULT 'reference',
  	"to_url" varchar,
  	"updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"created_at" timestamp(3) with time zone DEFAULT now() NOT NULL
  );
  
  CREATE TABLE "blog"."redirects_rels" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"order" integer,
  	"parent_id" integer NOT NULL,
  	"path" varchar NOT NULL,
  	"posts_id" integer,
  	"pages_id" integer
  );
  
  CREATE TABLE "blog"."payload_kv" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"key" varchar NOT NULL,
  	"data" jsonb NOT NULL
  );
  
  CREATE TABLE "blog"."payload_locked_documents" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"global_slug" varchar,
  	"updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"created_at" timestamp(3) with time zone DEFAULT now() NOT NULL
  );
  
  CREATE TABLE "blog"."payload_locked_documents_rels" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"order" integer,
  	"parent_id" integer NOT NULL,
  	"path" varchar NOT NULL,
  	"posts_id" integer,
  	"categories_id" integer,
  	"tags_id" integer,
  	"pages_id" integer,
  	"media_id" integer,
  	"stores_id" integer,
  	"affiliate_links_id" integer,
  	"users_id" integer,
  	"redirects_id" integer
  );
  
  CREATE TABLE "blog"."payload_preferences" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"key" varchar,
  	"value" jsonb,
  	"updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"created_at" timestamp(3) with time zone DEFAULT now() NOT NULL
  );
  
  CREATE TABLE "blog"."payload_preferences_rels" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"order" integer,
  	"parent_id" integer NOT NULL,
  	"path" varchar NOT NULL,
  	"users_id" integer
  );
  
  CREATE TABLE "blog"."payload_migrations" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"name" varchar,
  	"batch" numeric,
  	"updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"created_at" timestamp(3) with time zone DEFAULT now() NOT NULL
  );
  
  CREATE TABLE "blog"."site_settings_socials" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"id" varchar PRIMARY KEY NOT NULL,
  	"network" "blog"."enum_site_settings_socials_network" NOT NULL,
  	"url" varchar NOT NULL
  );
  
  CREATE TABLE "blog"."site_settings" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"site_name" varchar DEFAULT 'Nocaute TCG' NOT NULL,
  	"tagline" varchar DEFAULT 'Notícias de Pokémon TCG para quem joga e coleciona no Brasil',
  	"description" varchar DEFAULT 'Notícias de Pokémon TCG no Brasil: lançamentos com preços em reais por loja, resultados e meta do competitivo, mercado e colecionismo, e guias práticos.' NOT NULL,
  	"site_url" varchar DEFAULT 'https://nocautetcg.com.br' NOT NULL,
  	"logo_id" integer,
  	"default_og_image_id" integer,
  	"accent_color" varchar DEFAULT '#D6402B',
  	"accent_color_dark" varchar DEFAULT '#FF7A5C',
  	"founding_year" numeric DEFAULT 2026,
  	"contact_email" varchar,
  	"ga_measurement_id" varchar,
  	"search_console_token" varchar,
  	"bing_verification" varchar,
  	"adsense_client" varchar,
  	"updated_at" timestamp(3) with time zone,
  	"created_at" timestamp(3) with time zone
  );
  
  CREATE TABLE "blog"."affiliates_rules" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"id" varchar PRIMARY KEY NOT NULL,
  	"domain" varchar NOT NULL,
  	"param" varchar NOT NULL,
  	"value" varchar NOT NULL
  );
  
  CREATE TABLE "blog"."affiliates" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"disclosure" varchar DEFAULT 'Alguns links desta página são de afiliados: se você comprar por eles, o blog pode receber uma comissão, sem custo extra para você. Isso não muda nossas opiniões nem a ordem dos preços.' NOT NULL,
  	"amazon_tag" varchar,
  	"updated_at" timestamp(3) with time zone,
  	"created_at" timestamp(3) with time zone
  );
  
  ALTER TABLE "blog"."posts_sources" ADD CONSTRAINT "posts_sources_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "blog"."posts"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "blog"."posts_faq" ADD CONSTRAINT "posts_faq_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "blog"."posts"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "blog"."posts" ADD CONSTRAINT "posts_hero_image_id_media_id_fk" FOREIGN KEY ("hero_image_id") REFERENCES "blog"."media"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "blog"."posts" ADD CONSTRAINT "posts_category_id_categories_id_fk" FOREIGN KEY ("category_id") REFERENCES "blog"."categories"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "blog"."posts" ADD CONSTRAINT "posts_meta_image_id_media_id_fk" FOREIGN KEY ("meta_image_id") REFERENCES "blog"."media"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "blog"."posts_rels" ADD CONSTRAINT "posts_rels_parent_fk" FOREIGN KEY ("parent_id") REFERENCES "blog"."posts"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "blog"."posts_rels" ADD CONSTRAINT "posts_rels_tags_fk" FOREIGN KEY ("tags_id") REFERENCES "blog"."tags"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "blog"."posts_rels" ADD CONSTRAINT "posts_rels_users_fk" FOREIGN KEY ("users_id") REFERENCES "blog"."users"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "blog"."_posts_v_version_sources" ADD CONSTRAINT "_posts_v_version_sources_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "blog"."_posts_v"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "blog"."_posts_v_version_faq" ADD CONSTRAINT "_posts_v_version_faq_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "blog"."_posts_v"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "blog"."_posts_v" ADD CONSTRAINT "_posts_v_parent_id_posts_id_fk" FOREIGN KEY ("parent_id") REFERENCES "blog"."posts"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "blog"."_posts_v" ADD CONSTRAINT "_posts_v_version_hero_image_id_media_id_fk" FOREIGN KEY ("version_hero_image_id") REFERENCES "blog"."media"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "blog"."_posts_v" ADD CONSTRAINT "_posts_v_version_category_id_categories_id_fk" FOREIGN KEY ("version_category_id") REFERENCES "blog"."categories"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "blog"."_posts_v" ADD CONSTRAINT "_posts_v_version_meta_image_id_media_id_fk" FOREIGN KEY ("version_meta_image_id") REFERENCES "blog"."media"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "blog"."_posts_v_rels" ADD CONSTRAINT "_posts_v_rels_parent_fk" FOREIGN KEY ("parent_id") REFERENCES "blog"."_posts_v"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "blog"."_posts_v_rels" ADD CONSTRAINT "_posts_v_rels_tags_fk" FOREIGN KEY ("tags_id") REFERENCES "blog"."tags"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "blog"."_posts_v_rels" ADD CONSTRAINT "_posts_v_rels_users_fk" FOREIGN KEY ("users_id") REFERENCES "blog"."users"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "blog"."pages" ADD CONSTRAINT "pages_meta_image_id_media_id_fk" FOREIGN KEY ("meta_image_id") REFERENCES "blog"."media"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "blog"."_pages_v" ADD CONSTRAINT "_pages_v_parent_id_pages_id_fk" FOREIGN KEY ("parent_id") REFERENCES "blog"."pages"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "blog"."_pages_v" ADD CONSTRAINT "_pages_v_version_meta_image_id_media_id_fk" FOREIGN KEY ("version_meta_image_id") REFERENCES "blog"."media"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "blog"."affiliate_links" ADD CONSTRAINT "affiliate_links_store_id_stores_id_fk" FOREIGN KEY ("store_id") REFERENCES "blog"."stores"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "blog"."users_roles" ADD CONSTRAINT "users_roles_parent_fk" FOREIGN KEY ("parent_id") REFERENCES "blog"."users"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "blog"."users_links" ADD CONSTRAINT "users_links_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "blog"."users"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "blog"."users_sessions" ADD CONSTRAINT "users_sessions_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "blog"."users"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "blog"."users" ADD CONSTRAINT "users_avatar_id_media_id_fk" FOREIGN KEY ("avatar_id") REFERENCES "blog"."media"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "blog"."redirects_rels" ADD CONSTRAINT "redirects_rels_parent_fk" FOREIGN KEY ("parent_id") REFERENCES "blog"."redirects"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "blog"."redirects_rels" ADD CONSTRAINT "redirects_rels_posts_fk" FOREIGN KEY ("posts_id") REFERENCES "blog"."posts"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "blog"."redirects_rels" ADD CONSTRAINT "redirects_rels_pages_fk" FOREIGN KEY ("pages_id") REFERENCES "blog"."pages"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "blog"."payload_locked_documents_rels" ADD CONSTRAINT "payload_locked_documents_rels_parent_fk" FOREIGN KEY ("parent_id") REFERENCES "blog"."payload_locked_documents"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "blog"."payload_locked_documents_rels" ADD CONSTRAINT "payload_locked_documents_rels_posts_fk" FOREIGN KEY ("posts_id") REFERENCES "blog"."posts"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "blog"."payload_locked_documents_rels" ADD CONSTRAINT "payload_locked_documents_rels_categories_fk" FOREIGN KEY ("categories_id") REFERENCES "blog"."categories"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "blog"."payload_locked_documents_rels" ADD CONSTRAINT "payload_locked_documents_rels_tags_fk" FOREIGN KEY ("tags_id") REFERENCES "blog"."tags"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "blog"."payload_locked_documents_rels" ADD CONSTRAINT "payload_locked_documents_rels_pages_fk" FOREIGN KEY ("pages_id") REFERENCES "blog"."pages"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "blog"."payload_locked_documents_rels" ADD CONSTRAINT "payload_locked_documents_rels_media_fk" FOREIGN KEY ("media_id") REFERENCES "blog"."media"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "blog"."payload_locked_documents_rels" ADD CONSTRAINT "payload_locked_documents_rels_stores_fk" FOREIGN KEY ("stores_id") REFERENCES "blog"."stores"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "blog"."payload_locked_documents_rels" ADD CONSTRAINT "payload_locked_documents_rels_affiliate_links_fk" FOREIGN KEY ("affiliate_links_id") REFERENCES "blog"."affiliate_links"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "blog"."payload_locked_documents_rels" ADD CONSTRAINT "payload_locked_documents_rels_users_fk" FOREIGN KEY ("users_id") REFERENCES "blog"."users"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "blog"."payload_locked_documents_rels" ADD CONSTRAINT "payload_locked_documents_rels_redirects_fk" FOREIGN KEY ("redirects_id") REFERENCES "blog"."redirects"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "blog"."payload_preferences_rels" ADD CONSTRAINT "payload_preferences_rels_parent_fk" FOREIGN KEY ("parent_id") REFERENCES "blog"."payload_preferences"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "blog"."payload_preferences_rels" ADD CONSTRAINT "payload_preferences_rels_users_fk" FOREIGN KEY ("users_id") REFERENCES "blog"."users"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "blog"."site_settings_socials" ADD CONSTRAINT "site_settings_socials_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "blog"."site_settings"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "blog"."site_settings" ADD CONSTRAINT "site_settings_logo_id_media_id_fk" FOREIGN KEY ("logo_id") REFERENCES "blog"."media"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "blog"."site_settings" ADD CONSTRAINT "site_settings_default_og_image_id_media_id_fk" FOREIGN KEY ("default_og_image_id") REFERENCES "blog"."media"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "blog"."affiliates_rules" ADD CONSTRAINT "affiliates_rules_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "blog"."affiliates"("id") ON DELETE cascade ON UPDATE no action;
  CREATE INDEX "posts_sources_order_idx" ON "blog"."posts_sources" USING btree ("_order");
  CREATE INDEX "posts_sources_parent_id_idx" ON "blog"."posts_sources" USING btree ("_parent_id");
  CREATE INDEX "posts_faq_order_idx" ON "blog"."posts_faq" USING btree ("_order");
  CREATE INDEX "posts_faq_parent_id_idx" ON "blog"."posts_faq" USING btree ("_parent_id");
  CREATE INDEX "posts_hero_image_idx" ON "blog"."posts" USING btree ("hero_image_id");
  CREATE UNIQUE INDEX "posts_external_id_idx" ON "blog"."posts" USING btree ("external_id");
  CREATE INDEX "posts_editorial_status_idx" ON "blog"."posts" USING btree ("editorial_status");
  CREATE INDEX "posts_category_idx" ON "blog"."posts" USING btree ("category_id");
  CREATE UNIQUE INDEX "posts_slug_idx" ON "blog"."posts" USING btree ("slug");
  CREATE INDEX "posts_published_at_idx" ON "blog"."posts" USING btree ("published_at");
  CREATE INDEX "posts_meta_meta_image_idx" ON "blog"."posts" USING btree ("meta_image_id");
  CREATE INDEX "posts_updated_at_idx" ON "blog"."posts" USING btree ("updated_at");
  CREATE INDEX "posts_created_at_idx" ON "blog"."posts" USING btree ("created_at");
  CREATE INDEX "posts__status_idx" ON "blog"."posts" USING btree ("_status");
  CREATE INDEX "editorialStatus_scheduledFor_idx" ON "blog"."posts" USING btree ("editorial_status","scheduled_for");
  CREATE INDEX "posts_rels_order_idx" ON "blog"."posts_rels" USING btree ("order");
  CREATE INDEX "posts_rels_parent_idx" ON "blog"."posts_rels" USING btree ("parent_id");
  CREATE INDEX "posts_rels_path_idx" ON "blog"."posts_rels" USING btree ("path");
  CREATE INDEX "posts_rels_tags_id_idx" ON "blog"."posts_rels" USING btree ("tags_id");
  CREATE INDEX "posts_rels_users_id_idx" ON "blog"."posts_rels" USING btree ("users_id");
  CREATE INDEX "_posts_v_version_sources_order_idx" ON "blog"."_posts_v_version_sources" USING btree ("_order");
  CREATE INDEX "_posts_v_version_sources_parent_id_idx" ON "blog"."_posts_v_version_sources" USING btree ("_parent_id");
  CREATE INDEX "_posts_v_version_faq_order_idx" ON "blog"."_posts_v_version_faq" USING btree ("_order");
  CREATE INDEX "_posts_v_version_faq_parent_id_idx" ON "blog"."_posts_v_version_faq" USING btree ("_parent_id");
  CREATE INDEX "_posts_v_parent_idx" ON "blog"."_posts_v" USING btree ("parent_id");
  CREATE INDEX "_posts_v_version_version_hero_image_idx" ON "blog"."_posts_v" USING btree ("version_hero_image_id");
  CREATE INDEX "_posts_v_version_version_external_id_idx" ON "blog"."_posts_v" USING btree ("version_external_id");
  CREATE INDEX "_posts_v_version_version_editorial_status_idx" ON "blog"."_posts_v" USING btree ("version_editorial_status");
  CREATE INDEX "_posts_v_version_version_category_idx" ON "blog"."_posts_v" USING btree ("version_category_id");
  CREATE INDEX "_posts_v_version_version_slug_idx" ON "blog"."_posts_v" USING btree ("version_slug");
  CREATE INDEX "_posts_v_version_version_published_at_idx" ON "blog"."_posts_v" USING btree ("version_published_at");
  CREATE INDEX "_posts_v_version_meta_version_meta_image_idx" ON "blog"."_posts_v" USING btree ("version_meta_image_id");
  CREATE INDEX "_posts_v_version_version_updated_at_idx" ON "blog"."_posts_v" USING btree ("version_updated_at");
  CREATE INDEX "_posts_v_version_version_created_at_idx" ON "blog"."_posts_v" USING btree ("version_created_at");
  CREATE INDEX "_posts_v_version_version__status_idx" ON "blog"."_posts_v" USING btree ("version__status");
  CREATE INDEX "_posts_v_created_at_idx" ON "blog"."_posts_v" USING btree ("created_at");
  CREATE INDEX "_posts_v_updated_at_idx" ON "blog"."_posts_v" USING btree ("updated_at");
  CREATE INDEX "_posts_v_latest_idx" ON "blog"."_posts_v" USING btree ("latest");
  CREATE INDEX "_posts_v_autosave_idx" ON "blog"."_posts_v" USING btree ("autosave");
  CREATE INDEX "version_editorialStatus_version_scheduledFor_idx" ON "blog"."_posts_v" USING btree ("version_editorial_status","version_scheduled_for");
  CREATE INDEX "_posts_v_rels_order_idx" ON "blog"."_posts_v_rels" USING btree ("order");
  CREATE INDEX "_posts_v_rels_parent_idx" ON "blog"."_posts_v_rels" USING btree ("parent_id");
  CREATE INDEX "_posts_v_rels_path_idx" ON "blog"."_posts_v_rels" USING btree ("path");
  CREATE INDEX "_posts_v_rels_tags_id_idx" ON "blog"."_posts_v_rels" USING btree ("tags_id");
  CREATE INDEX "_posts_v_rels_users_id_idx" ON "blog"."_posts_v_rels" USING btree ("users_id");
  CREATE UNIQUE INDEX "categories_slug_idx" ON "blog"."categories" USING btree ("slug");
  CREATE INDEX "categories_updated_at_idx" ON "blog"."categories" USING btree ("updated_at");
  CREATE INDEX "categories_created_at_idx" ON "blog"."categories" USING btree ("created_at");
  CREATE UNIQUE INDEX "tags_slug_idx" ON "blog"."tags" USING btree ("slug");
  CREATE INDEX "tags_updated_at_idx" ON "blog"."tags" USING btree ("updated_at");
  CREATE INDEX "tags_created_at_idx" ON "blog"."tags" USING btree ("created_at");
  CREATE UNIQUE INDEX "pages_slug_idx" ON "blog"."pages" USING btree ("slug");
  CREATE INDEX "pages_meta_meta_image_idx" ON "blog"."pages" USING btree ("meta_image_id");
  CREATE INDEX "pages_updated_at_idx" ON "blog"."pages" USING btree ("updated_at");
  CREATE INDEX "pages_created_at_idx" ON "blog"."pages" USING btree ("created_at");
  CREATE INDEX "pages__status_idx" ON "blog"."pages" USING btree ("_status");
  CREATE INDEX "_pages_v_parent_idx" ON "blog"."_pages_v" USING btree ("parent_id");
  CREATE INDEX "_pages_v_version_version_slug_idx" ON "blog"."_pages_v" USING btree ("version_slug");
  CREATE INDEX "_pages_v_version_meta_version_meta_image_idx" ON "blog"."_pages_v" USING btree ("version_meta_image_id");
  CREATE INDEX "_pages_v_version_version_updated_at_idx" ON "blog"."_pages_v" USING btree ("version_updated_at");
  CREATE INDEX "_pages_v_version_version_created_at_idx" ON "blog"."_pages_v" USING btree ("version_created_at");
  CREATE INDEX "_pages_v_version_version__status_idx" ON "blog"."_pages_v" USING btree ("version__status");
  CREATE INDEX "_pages_v_created_at_idx" ON "blog"."_pages_v" USING btree ("created_at");
  CREATE INDEX "_pages_v_updated_at_idx" ON "blog"."_pages_v" USING btree ("updated_at");
  CREATE INDEX "_pages_v_latest_idx" ON "blog"."_pages_v" USING btree ("latest");
  CREATE INDEX "media_updated_at_idx" ON "blog"."media" USING btree ("updated_at");
  CREATE INDEX "media_created_at_idx" ON "blog"."media" USING btree ("created_at");
  CREATE UNIQUE INDEX "media_filename_idx" ON "blog"."media" USING btree ("filename");
  CREATE INDEX "media_sizes_thumb_sizes_thumb_filename_idx" ON "blog"."media" USING btree ("sizes_thumb_filename");
  CREATE INDEX "media_sizes_card_sizes_card_filename_idx" ON "blog"."media" USING btree ("sizes_card_filename");
  CREATE INDEX "media_sizes_content_sizes_content_filename_idx" ON "blog"."media" USING btree ("sizes_content_filename");
  CREATE INDEX "media_sizes_wide_sizes_wide_filename_idx" ON "blog"."media" USING btree ("sizes_wide_filename");
  CREATE INDEX "media_sizes_og_sizes_og_filename_idx" ON "blog"."media" USING btree ("sizes_og_filename");
  CREATE UNIQUE INDEX "stores_name_idx" ON "blog"."stores" USING btree ("name");
  CREATE INDEX "stores_updated_at_idx" ON "blog"."stores" USING btree ("updated_at");
  CREATE INDEX "stores_created_at_idx" ON "blog"."stores" USING btree ("created_at");
  CREATE UNIQUE INDEX "affiliate_links_slug_idx" ON "blog"."affiliate_links" USING btree ("slug");
  CREATE INDEX "affiliate_links_store_idx" ON "blog"."affiliate_links" USING btree ("store_id");
  CREATE INDEX "affiliate_links_updated_at_idx" ON "blog"."affiliate_links" USING btree ("updated_at");
  CREATE INDEX "affiliate_links_created_at_idx" ON "blog"."affiliate_links" USING btree ("created_at");
  CREATE INDEX "users_roles_order_idx" ON "blog"."users_roles" USING btree ("order");
  CREATE INDEX "users_roles_parent_idx" ON "blog"."users_roles" USING btree ("parent_id");
  CREATE INDEX "users_links_order_idx" ON "blog"."users_links" USING btree ("_order");
  CREATE INDEX "users_links_parent_id_idx" ON "blog"."users_links" USING btree ("_parent_id");
  CREATE INDEX "users_sessions_order_idx" ON "blog"."users_sessions" USING btree ("_order");
  CREATE INDEX "users_sessions_parent_id_idx" ON "blog"."users_sessions" USING btree ("_parent_id");
  CREATE UNIQUE INDEX "users_slug_idx" ON "blog"."users" USING btree ("slug");
  CREATE INDEX "users_avatar_idx" ON "blog"."users" USING btree ("avatar_id");
  CREATE INDEX "users_updated_at_idx" ON "blog"."users" USING btree ("updated_at");
  CREATE INDEX "users_created_at_idx" ON "blog"."users" USING btree ("created_at");
  CREATE UNIQUE INDEX "users_email_idx" ON "blog"."users" USING btree ("email");
  CREATE UNIQUE INDEX "redirects_from_idx" ON "blog"."redirects" USING btree ("from");
  CREATE INDEX "redirects_updated_at_idx" ON "blog"."redirects" USING btree ("updated_at");
  CREATE INDEX "redirects_created_at_idx" ON "blog"."redirects" USING btree ("created_at");
  CREATE INDEX "redirects_rels_order_idx" ON "blog"."redirects_rels" USING btree ("order");
  CREATE INDEX "redirects_rels_parent_idx" ON "blog"."redirects_rels" USING btree ("parent_id");
  CREATE INDEX "redirects_rels_path_idx" ON "blog"."redirects_rels" USING btree ("path");
  CREATE INDEX "redirects_rels_posts_id_idx" ON "blog"."redirects_rels" USING btree ("posts_id");
  CREATE INDEX "redirects_rels_pages_id_idx" ON "blog"."redirects_rels" USING btree ("pages_id");
  CREATE UNIQUE INDEX "payload_kv_key_idx" ON "blog"."payload_kv" USING btree ("key");
  CREATE INDEX "payload_locked_documents_global_slug_idx" ON "blog"."payload_locked_documents" USING btree ("global_slug");
  CREATE INDEX "payload_locked_documents_updated_at_idx" ON "blog"."payload_locked_documents" USING btree ("updated_at");
  CREATE INDEX "payload_locked_documents_created_at_idx" ON "blog"."payload_locked_documents" USING btree ("created_at");
  CREATE INDEX "payload_locked_documents_rels_order_idx" ON "blog"."payload_locked_documents_rels" USING btree ("order");
  CREATE INDEX "payload_locked_documents_rels_parent_idx" ON "blog"."payload_locked_documents_rels" USING btree ("parent_id");
  CREATE INDEX "payload_locked_documents_rels_path_idx" ON "blog"."payload_locked_documents_rels" USING btree ("path");
  CREATE INDEX "payload_locked_documents_rels_posts_id_idx" ON "blog"."payload_locked_documents_rels" USING btree ("posts_id");
  CREATE INDEX "payload_locked_documents_rels_categories_id_idx" ON "blog"."payload_locked_documents_rels" USING btree ("categories_id");
  CREATE INDEX "payload_locked_documents_rels_tags_id_idx" ON "blog"."payload_locked_documents_rels" USING btree ("tags_id");
  CREATE INDEX "payload_locked_documents_rels_pages_id_idx" ON "blog"."payload_locked_documents_rels" USING btree ("pages_id");
  CREATE INDEX "payload_locked_documents_rels_media_id_idx" ON "blog"."payload_locked_documents_rels" USING btree ("media_id");
  CREATE INDEX "payload_locked_documents_rels_stores_id_idx" ON "blog"."payload_locked_documents_rels" USING btree ("stores_id");
  CREATE INDEX "payload_locked_documents_rels_affiliate_links_id_idx" ON "blog"."payload_locked_documents_rels" USING btree ("affiliate_links_id");
  CREATE INDEX "payload_locked_documents_rels_users_id_idx" ON "blog"."payload_locked_documents_rels" USING btree ("users_id");
  CREATE INDEX "payload_locked_documents_rels_redirects_id_idx" ON "blog"."payload_locked_documents_rels" USING btree ("redirects_id");
  CREATE INDEX "payload_preferences_key_idx" ON "blog"."payload_preferences" USING btree ("key");
  CREATE INDEX "payload_preferences_updated_at_idx" ON "blog"."payload_preferences" USING btree ("updated_at");
  CREATE INDEX "payload_preferences_created_at_idx" ON "blog"."payload_preferences" USING btree ("created_at");
  CREATE INDEX "payload_preferences_rels_order_idx" ON "blog"."payload_preferences_rels" USING btree ("order");
  CREATE INDEX "payload_preferences_rels_parent_idx" ON "blog"."payload_preferences_rels" USING btree ("parent_id");
  CREATE INDEX "payload_preferences_rels_path_idx" ON "blog"."payload_preferences_rels" USING btree ("path");
  CREATE INDEX "payload_preferences_rels_users_id_idx" ON "blog"."payload_preferences_rels" USING btree ("users_id");
  CREATE INDEX "payload_migrations_updated_at_idx" ON "blog"."payload_migrations" USING btree ("updated_at");
  CREATE INDEX "payload_migrations_created_at_idx" ON "blog"."payload_migrations" USING btree ("created_at");
  CREATE INDEX "site_settings_socials_order_idx" ON "blog"."site_settings_socials" USING btree ("_order");
  CREATE INDEX "site_settings_socials_parent_id_idx" ON "blog"."site_settings_socials" USING btree ("_parent_id");
  CREATE INDEX "site_settings_logo_idx" ON "blog"."site_settings" USING btree ("logo_id");
  CREATE INDEX "site_settings_default_og_image_idx" ON "blog"."site_settings" USING btree ("default_og_image_id");
  CREATE INDEX "affiliates_rules_order_idx" ON "blog"."affiliates_rules" USING btree ("_order");
  CREATE INDEX "affiliates_rules_parent_id_idx" ON "blog"."affiliates_rules" USING btree ("_parent_id");`)
}

export async function down({ db, payload, req }: MigrateDownArgs): Promise<void> {
  await db.execute(sql`
   DROP TABLE "blog"."posts_sources" CASCADE;
  DROP TABLE "blog"."posts_faq" CASCADE;
  DROP TABLE "blog"."posts" CASCADE;
  DROP TABLE "blog"."posts_rels" CASCADE;
  DROP TABLE "blog"."_posts_v_version_sources" CASCADE;
  DROP TABLE "blog"."_posts_v_version_faq" CASCADE;
  DROP TABLE "blog"."_posts_v" CASCADE;
  DROP TABLE "blog"."_posts_v_rels" CASCADE;
  DROP TABLE "blog"."categories" CASCADE;
  DROP TABLE "blog"."tags" CASCADE;
  DROP TABLE "blog"."pages" CASCADE;
  DROP TABLE "blog"."_pages_v" CASCADE;
  DROP TABLE "blog"."media" CASCADE;
  DROP TABLE "blog"."stores" CASCADE;
  DROP TABLE "blog"."affiliate_links" CASCADE;
  DROP TABLE "blog"."users_roles" CASCADE;
  DROP TABLE "blog"."users_links" CASCADE;
  DROP TABLE "blog"."users_sessions" CASCADE;
  DROP TABLE "blog"."users" CASCADE;
  DROP TABLE "blog"."redirects" CASCADE;
  DROP TABLE "blog"."redirects_rels" CASCADE;
  DROP TABLE "blog"."payload_kv" CASCADE;
  DROP TABLE "blog"."payload_locked_documents" CASCADE;
  DROP TABLE "blog"."payload_locked_documents_rels" CASCADE;
  DROP TABLE "blog"."payload_preferences" CASCADE;
  DROP TABLE "blog"."payload_preferences_rels" CASCADE;
  DROP TABLE "blog"."payload_migrations" CASCADE;
  DROP TABLE "blog"."site_settings_socials" CASCADE;
  DROP TABLE "blog"."site_settings" CASCADE;
  DROP TABLE "blog"."affiliates_rules" CASCADE;
  DROP TABLE "blog"."affiliates" CASCADE;
  DROP TYPE "blog"."enum_posts_sources_language";
  DROP TYPE "blog"."enum_posts_origin";
  DROP TYPE "blog"."enum_posts_editorial_status";
  DROP TYPE "blog"."enum_posts_scheduledfor_tz";
  DROP TYPE "blog"."enum_posts_format";
  DROP TYPE "blog"."enum_posts_status";
  DROP TYPE "blog"."enum__posts_v_version_sources_language";
  DROP TYPE "blog"."enum__posts_v_version_origin";
  DROP TYPE "blog"."enum__posts_v_version_editorial_status";
  DROP TYPE "blog"."enum__posts_v_version_scheduledfor_tz";
  DROP TYPE "blog"."enum__posts_v_version_format";
  DROP TYPE "blog"."enum__posts_v_version_status";
  DROP TYPE "blog"."enum_tags_kind";
  DROP TYPE "blog"."enum_pages_status";
  DROP TYPE "blog"."enum__pages_v_version_status";
  DROP TYPE "blog"."enum_stores_kind";
  DROP TYPE "blog"."enum_affiliate_links_program";
  DROP TYPE "blog"."enum_users_roles";
  DROP TYPE "blog"."enum_redirects_to_type";
  DROP TYPE "blog"."enum_site_settings_socials_network";`)
}
