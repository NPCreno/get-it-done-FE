import { MigrateUpArgs, MigrateDownArgs, sql } from '@payloadcms/db-postgres'

export async function up({ db }: MigrateUpArgs): Promise<void> {
  await db.execute(sql`
   CREATE TYPE "public"."enum_dev_projects_stack_owner" AS ENUM('me', 'teammate');
  CREATE TYPE "public"."enum_dev_projects_media_kind" AS ENUM('screen', 'phones');
  CREATE TYPE "public"."enum_dev_projects_status" AS ENUM('draft', 'published');
  CREATE TYPE "public"."enum__dev_projects_v_version_stack_owner" AS ENUM('me', 'teammate');
  CREATE TYPE "public"."enum__dev_projects_v_version_media_kind" AS ENUM('screen', 'phones');
  CREATE TYPE "public"."enum__dev_projects_v_version_status" AS ENUM('draft', 'published');
  CREATE TYPE "public"."enum_dev_experiences_type" AS ENUM('full-time', 'contract', 'internship', 'freelance');
  CREATE TYPE "public"."enum_home_blocks_hero_preview" AS ENUM('todaysWins');
  CREATE TYPE "public"."enum_home_blocks_feature_split_visual" AS ENUM('dayWrap');
  CREATE TYPE "public"."enum_home_blocks_habit_showcase_visual" AS ENUM('monthCalendar');
  CREATE TYPE "public"."enum_home_status" AS ENUM('draft', 'published');
  CREATE TYPE "public"."enum__home_v_blocks_hero_preview" AS ENUM('todaysWins');
  CREATE TYPE "public"."enum__home_v_blocks_feature_split_visual" AS ENUM('dayWrap');
  CREATE TYPE "public"."enum__home_v_blocks_habit_showcase_visual" AS ENUM('monthCalendar');
  CREATE TYPE "public"."enum__home_v_version_status" AS ENUM('draft', 'published');
  CREATE TYPE "public"."enum_developer_profile_socials_kind" AS ENUM('github', 'linkedin');
  CREATE TYPE "public"."enum_developer_profile_skills_group" AS ENUM('frontend', 'backend', 'database', 'cms', 'testing', 'tools', 'alsoWorkedWith');
  CREATE TYPE "public"."enum_developer_profile_layout_kind" AS ENUM('hero', 'status', 'stack', 'project', 'experience', 'toolbox', 'education', 'learning', 'contact');
  CREATE TYPE "public"."enum_developer_profile_layout_group" AS ENUM('frontend');
  CREATE TYPE "public"."enum_developer_profile_layout_tone" AS ENUM('white', 'navy', 'peach', 'mint', 'dashed');
  CREATE TABLE "cms_users_sessions" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"id" varchar PRIMARY KEY NOT NULL,
  	"created_at" timestamp(3) with time zone,
  	"expires_at" timestamp(3) with time zone NOT NULL
  );
  
  CREATE TABLE "cms_users" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"created_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"email" varchar NOT NULL,
  	"reset_password_token" varchar,
  	"reset_password_expiration" timestamp(3) with time zone,
  	"salt" varchar,
  	"hash" varchar,
  	"reset_password_requested_at" timestamp(3) with time zone,
  	"login_attempts" numeric DEFAULT 0,
  	"lock_until" timestamp(3) with time zone
  );
  
  CREATE TABLE "media" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"alt" varchar NOT NULL,
  	"caption" varchar,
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
  	"sizes_w640_url" varchar,
  	"sizes_w640_width" numeric,
  	"sizes_w640_height" numeric,
  	"sizes_w640_mime_type" varchar,
  	"sizes_w640_filesize" numeric,
  	"sizes_w640_filename" varchar,
  	"sizes_w1280_url" varchar,
  	"sizes_w1280_width" numeric,
  	"sizes_w1280_height" numeric,
  	"sizes_w1280_mime_type" varchar,
  	"sizes_w1280_filesize" numeric,
  	"sizes_w1280_filename" varchar,
  	"sizes_w1920_url" varchar,
  	"sizes_w1920_width" numeric,
  	"sizes_w1920_height" numeric,
  	"sizes_w1920_mime_type" varchar,
  	"sizes_w1920_filesize" numeric,
  	"sizes_w1920_filename" varchar
  );
  
  CREATE TABLE "dev_projects_facts" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"id" varchar PRIMARY KEY NOT NULL,
  	"value" varchar
  );
  
  CREATE TABLE "dev_projects_frontmatter" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"id" varchar PRIMARY KEY NOT NULL,
  	"key" varchar,
  	"value" varchar
  );
  
  CREATE TABLE "dev_projects_media_images" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"id" varchar PRIMARY KEY NOT NULL,
  	"image_id" integer
  );
  
  CREATE TABLE "dev_projects_tags" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"id" varchar PRIMARY KEY NOT NULL,
  	"label" varchar,
  	"primary" boolean DEFAULT true
  );
  
  CREATE TABLE "dev_projects_roles" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"id" varchar PRIMARY KEY NOT NULL,
  	"who" varchar,
  	"did" varchar
  );
  
  CREATE TABLE "dev_projects_built" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"id" varchar PRIMARY KEY NOT NULL,
  	"title" varchar,
  	"body" varchar
  );
  
  CREATE TABLE "dev_projects_highlights" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"id" varchar PRIMARY KEY NOT NULL,
  	"title" varchar,
  	"body" varchar
  );
  
  CREATE TABLE "dev_projects_stack_items" (
  	"_order" integer NOT NULL,
  	"_parent_id" varchar NOT NULL,
  	"id" varchar PRIMARY KEY NOT NULL,
  	"value" varchar
  );
  
  CREATE TABLE "dev_projects_stack" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"id" varchar PRIMARY KEY NOT NULL,
  	"group" varchar,
  	"note" varchar,
  	"owner" "enum_dev_projects_stack_owner"
  );
  
  CREATE TABLE "dev_projects_next_time" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"id" varchar PRIMARY KEY NOT NULL,
  	"value" varchar
  );
  
  CREATE TABLE "dev_projects" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"slug" varchar,
  	"title" varchar,
  	"file_name" varchar,
  	"featured" boolean DEFAULT false,
  	"order" numeric DEFAULT 0,
  	"context" varchar,
  	"role" varchar,
  	"label" varchar,
  	"label_short" varchar,
  	"summary" varchar,
  	"summary_short" varchar,
  	"case_label" varchar,
  	"lede" varchar,
  	"media_kind" "enum_dev_projects_media_kind",
  	"links_live" varchar,
  	"links_repo_frontend" varchar,
  	"links_repo_backend" varchar,
  	"team_body" varchar,
  	"team_evidence" varchar,
  	"updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"created_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"_status" "enum_dev_projects_status" DEFAULT 'draft'
  );
  
  CREATE TABLE "_dev_projects_v_version_facts" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"id" serial PRIMARY KEY NOT NULL,
  	"value" varchar,
  	"_uuid" varchar
  );
  
  CREATE TABLE "_dev_projects_v_version_frontmatter" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"id" serial PRIMARY KEY NOT NULL,
  	"key" varchar,
  	"value" varchar,
  	"_uuid" varchar
  );
  
  CREATE TABLE "_dev_projects_v_version_media_images" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"id" serial PRIMARY KEY NOT NULL,
  	"image_id" integer,
  	"_uuid" varchar
  );
  
  CREATE TABLE "_dev_projects_v_version_tags" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"id" serial PRIMARY KEY NOT NULL,
  	"label" varchar,
  	"primary" boolean DEFAULT true,
  	"_uuid" varchar
  );
  
  CREATE TABLE "_dev_projects_v_version_roles" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"id" serial PRIMARY KEY NOT NULL,
  	"who" varchar,
  	"did" varchar,
  	"_uuid" varchar
  );
  
  CREATE TABLE "_dev_projects_v_version_built" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"id" serial PRIMARY KEY NOT NULL,
  	"title" varchar,
  	"body" varchar,
  	"_uuid" varchar
  );
  
  CREATE TABLE "_dev_projects_v_version_highlights" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"id" serial PRIMARY KEY NOT NULL,
  	"title" varchar,
  	"body" varchar,
  	"_uuid" varchar
  );
  
  CREATE TABLE "_dev_projects_v_version_stack_items" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"id" serial PRIMARY KEY NOT NULL,
  	"value" varchar,
  	"_uuid" varchar
  );
  
  CREATE TABLE "_dev_projects_v_version_stack" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"id" serial PRIMARY KEY NOT NULL,
  	"group" varchar,
  	"note" varchar,
  	"owner" "enum__dev_projects_v_version_stack_owner",
  	"_uuid" varchar
  );
  
  CREATE TABLE "_dev_projects_v_version_next_time" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"id" serial PRIMARY KEY NOT NULL,
  	"value" varchar,
  	"_uuid" varchar
  );
  
  CREATE TABLE "_dev_projects_v" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"parent_id" integer,
  	"version_slug" varchar,
  	"version_title" varchar,
  	"version_file_name" varchar,
  	"version_featured" boolean DEFAULT false,
  	"version_order" numeric DEFAULT 0,
  	"version_context" varchar,
  	"version_role" varchar,
  	"version_label" varchar,
  	"version_label_short" varchar,
  	"version_summary" varchar,
  	"version_summary_short" varchar,
  	"version_case_label" varchar,
  	"version_lede" varchar,
  	"version_media_kind" "enum__dev_projects_v_version_media_kind",
  	"version_links_live" varchar,
  	"version_links_repo_frontend" varchar,
  	"version_links_repo_backend" varchar,
  	"version_team_body" varchar,
  	"version_team_evidence" varchar,
  	"version_updated_at" timestamp(3) with time zone,
  	"version_created_at" timestamp(3) with time zone,
  	"version__status" "enum__dev_projects_v_version_status" DEFAULT 'draft',
  	"created_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"latest" boolean
  );
  
  CREATE TABLE "dev_experiences_highlights" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"id" varchar PRIMARY KEY NOT NULL,
  	"value" varchar NOT NULL
  );
  
  CREATE TABLE "dev_experiences_stack" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"id" varchar PRIMARY KEY NOT NULL,
  	"value" varchar NOT NULL
  );
  
  CREATE TABLE "dev_experiences" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"key" varchar NOT NULL,
  	"title" varchar NOT NULL,
  	"company" varchar NOT NULL,
  	"type" "enum_dev_experiences_type",
  	"location" varchar,
  	"start" varchar NOT NULL,
  	"end" varchar,
  	"order" numeric DEFAULT 0 NOT NULL,
  	"updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"created_at" timestamp(3) with time zone DEFAULT now() NOT NULL
  );
  
  CREATE TABLE "payload_kv" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"key" varchar NOT NULL,
  	"data" jsonb NOT NULL
  );
  
  CREATE TABLE "payload_locked_documents" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"global_slug" varchar,
  	"updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"created_at" timestamp(3) with time zone DEFAULT now() NOT NULL
  );
  
  CREATE TABLE "payload_locked_documents_rels" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"order" integer,
  	"parent_id" integer NOT NULL,
  	"path" varchar NOT NULL,
  	"cms_users_id" integer,
  	"media_id" integer,
  	"dev_projects_id" integer,
  	"dev_experiences_id" integer
  );
  
  CREATE TABLE "payload_preferences" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"key" varchar,
  	"value" jsonb,
  	"updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"created_at" timestamp(3) with time zone DEFAULT now() NOT NULL
  );
  
  CREATE TABLE "payload_preferences_rels" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"order" integer,
  	"parent_id" integer NOT NULL,
  	"path" varchar NOT NULL,
  	"cms_users_id" integer
  );
  
  CREATE TABLE "payload_migrations" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"name" varchar,
  	"batch" numeric,
  	"updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"created_at" timestamp(3) with time zone DEFAULT now() NOT NULL
  );
  
  CREATE TABLE "home_blocks_hero" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"_path" text NOT NULL,
  	"id" varchar PRIMARY KEY NOT NULL,
  	"eyebrow" varchar,
  	"heading" varchar,
  	"heading_em" varchar,
  	"body" varchar,
  	"primary_cta_label" varchar,
  	"primary_cta_url" varchar,
  	"secondary_cta_label" varchar,
  	"secondary_cta_url" varchar,
  	"note" varchar,
  	"preview" "enum_home_blocks_hero_preview" DEFAULT 'todaysWins',
  	"block_name" varchar
  );
  
  CREATE TABLE "home_blocks_feature_split" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"_path" text NOT NULL,
  	"id" varchar PRIMARY KEY NOT NULL,
  	"anchor" varchar,
  	"eyebrow" varchar,
  	"heading" varchar,
  	"heading_em" varchar,
  	"body" varchar,
  	"visual" "enum_home_blocks_feature_split_visual" DEFAULT 'dayWrap',
  	"reverse" boolean DEFAULT false,
  	"block_name" varchar
  );
  
  CREATE TABLE "home_blocks_habit_showcase_stats" (
  	"_order" integer NOT NULL,
  	"_parent_id" varchar NOT NULL,
  	"id" varchar PRIMARY KEY NOT NULL,
  	"value" varchar,
  	"label" varchar
  );
  
  CREATE TABLE "home_blocks_habit_showcase" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"_path" text NOT NULL,
  	"id" varchar PRIMARY KEY NOT NULL,
  	"eyebrow" varchar,
  	"heading" varchar,
  	"heading_em" varchar,
  	"body" varchar,
  	"visual" "enum_home_blocks_habit_showcase_visual" DEFAULT 'monthCalendar',
  	"reverse" boolean DEFAULT false,
  	"block_name" varchar
  );
  
  CREATE TABLE "home_blocks_feature_index_items" (
  	"_order" integer NOT NULL,
  	"_parent_id" varchar NOT NULL,
  	"id" varchar PRIMARY KEY NOT NULL,
  	"title" varchar,
  	"body" varchar
  );
  
  CREATE TABLE "home_blocks_feature_index" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"_path" text NOT NULL,
  	"id" varchar PRIMARY KEY NOT NULL,
  	"heading" varchar,
  	"heading_em" varchar,
  	"block_name" varchar
  );
  
  CREATE TABLE "home_blocks_steps_items" (
  	"_order" integer NOT NULL,
  	"_parent_id" varchar NOT NULL,
  	"id" varchar PRIMARY KEY NOT NULL,
  	"title" varchar,
  	"body" varchar
  );
  
  CREATE TABLE "home_blocks_steps" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"_path" text NOT NULL,
  	"id" varchar PRIMARY KEY NOT NULL,
  	"anchor" varchar,
  	"heading" varchar,
  	"heading_em" varchar,
  	"block_name" varchar
  );
  
  CREATE TABLE "home_blocks_cta_band" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"_path" text NOT NULL,
  	"id" varchar PRIMARY KEY NOT NULL,
  	"heading" varchar,
  	"heading_em" varchar,
  	"body" varchar,
  	"primary_cta_label" varchar,
  	"primary_cta_url" varchar,
  	"secondary_cta_label" varchar,
  	"secondary_cta_url" varchar,
  	"block_name" varchar
  );
  
  CREATE TABLE "home" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"seo_title" varchar,
  	"seo_description" varchar,
  	"_status" "enum_home_status" DEFAULT 'draft',
  	"updated_at" timestamp(3) with time zone,
  	"created_at" timestamp(3) with time zone
  );
  
  CREATE TABLE "_home_v_blocks_hero" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"_path" text NOT NULL,
  	"id" serial PRIMARY KEY NOT NULL,
  	"eyebrow" varchar,
  	"heading" varchar,
  	"heading_em" varchar,
  	"body" varchar,
  	"primary_cta_label" varchar,
  	"primary_cta_url" varchar,
  	"secondary_cta_label" varchar,
  	"secondary_cta_url" varchar,
  	"note" varchar,
  	"preview" "enum__home_v_blocks_hero_preview" DEFAULT 'todaysWins',
  	"_uuid" varchar,
  	"block_name" varchar
  );
  
  CREATE TABLE "_home_v_blocks_feature_split" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"_path" text NOT NULL,
  	"id" serial PRIMARY KEY NOT NULL,
  	"anchor" varchar,
  	"eyebrow" varchar,
  	"heading" varchar,
  	"heading_em" varchar,
  	"body" varchar,
  	"visual" "enum__home_v_blocks_feature_split_visual" DEFAULT 'dayWrap',
  	"reverse" boolean DEFAULT false,
  	"_uuid" varchar,
  	"block_name" varchar
  );
  
  CREATE TABLE "_home_v_blocks_habit_showcase_stats" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"id" serial PRIMARY KEY NOT NULL,
  	"value" varchar,
  	"label" varchar,
  	"_uuid" varchar
  );
  
  CREATE TABLE "_home_v_blocks_habit_showcase" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"_path" text NOT NULL,
  	"id" serial PRIMARY KEY NOT NULL,
  	"eyebrow" varchar,
  	"heading" varchar,
  	"heading_em" varchar,
  	"body" varchar,
  	"visual" "enum__home_v_blocks_habit_showcase_visual" DEFAULT 'monthCalendar',
  	"reverse" boolean DEFAULT false,
  	"_uuid" varchar,
  	"block_name" varchar
  );
  
  CREATE TABLE "_home_v_blocks_feature_index_items" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"id" serial PRIMARY KEY NOT NULL,
  	"title" varchar,
  	"body" varchar,
  	"_uuid" varchar
  );
  
  CREATE TABLE "_home_v_blocks_feature_index" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"_path" text NOT NULL,
  	"id" serial PRIMARY KEY NOT NULL,
  	"heading" varchar,
  	"heading_em" varchar,
  	"_uuid" varchar,
  	"block_name" varchar
  );
  
  CREATE TABLE "_home_v_blocks_steps_items" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"id" serial PRIMARY KEY NOT NULL,
  	"title" varchar,
  	"body" varchar,
  	"_uuid" varchar
  );
  
  CREATE TABLE "_home_v_blocks_steps" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"_path" text NOT NULL,
  	"id" serial PRIMARY KEY NOT NULL,
  	"anchor" varchar,
  	"heading" varchar,
  	"heading_em" varchar,
  	"_uuid" varchar,
  	"block_name" varchar
  );
  
  CREATE TABLE "_home_v_blocks_cta_band" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"_path" text NOT NULL,
  	"id" serial PRIMARY KEY NOT NULL,
  	"heading" varchar,
  	"heading_em" varchar,
  	"body" varchar,
  	"primary_cta_label" varchar,
  	"primary_cta_url" varchar,
  	"secondary_cta_label" varchar,
  	"secondary_cta_url" varchar,
  	"_uuid" varchar,
  	"block_name" varchar
  );
  
  CREATE TABLE "_home_v" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"version_seo_title" varchar,
  	"version_seo_description" varchar,
  	"version__status" "enum__home_v_version_status" DEFAULT 'draft',
  	"version_updated_at" timestamp(3) with time zone,
  	"version_created_at" timestamp(3) with time zone,
  	"created_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"latest" boolean
  );
  
  CREATE TABLE "header_nav" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"id" varchar PRIMARY KEY NOT NULL,
  	"label" varchar NOT NULL,
  	"url" varchar NOT NULL
  );
  
  CREATE TABLE "header" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"primary_cta_label" varchar NOT NULL,
  	"primary_cta_url" varchar NOT NULL,
  	"secondary_cta_label" varchar NOT NULL,
  	"secondary_cta_url" varchar NOT NULL,
  	"menu_note" varchar NOT NULL,
  	"updated_at" timestamp(3) with time zone,
  	"created_at" timestamp(3) with time zone
  );
  
  CREATE TABLE "footer_columns_links" (
  	"_order" integer NOT NULL,
  	"_parent_id" varchar NOT NULL,
  	"id" varchar PRIMARY KEY NOT NULL,
  	"label" varchar NOT NULL,
  	"url" varchar NOT NULL
  );
  
  CREATE TABLE "footer_columns" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"id" varchar PRIMARY KEY NOT NULL,
  	"heading" varchar NOT NULL
  );
  
  CREATE TABLE "footer" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"tagline" varchar NOT NULL,
  	"company" varchar NOT NULL,
  	"updated_at" timestamp(3) with time zone,
  	"created_at" timestamp(3) with time zone
  );
  
  CREATE TABLE "developer_profile_socials" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"id" varchar PRIMARY KEY NOT NULL,
  	"kind" "enum_developer_profile_socials_kind" NOT NULL,
  	"url" varchar NOT NULL
  );
  
  CREATE TABLE "developer_profile_skills" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"id" varchar PRIMARY KEY NOT NULL,
  	"name" varchar NOT NULL,
  	"name_short" varchar,
  	"omit_short" boolean DEFAULT false,
  	"group" "enum_developer_profile_skills_group" NOT NULL,
  	"order" numeric DEFAULT 0 NOT NULL
  );
  
  CREATE TABLE "developer_profile_education" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"id" varchar PRIMARY KEY NOT NULL,
  	"degree" varchar NOT NULL,
  	"school" varchar NOT NULL,
  	"school_short" varchar,
  	"end_year" numeric NOT NULL,
  	"notes" varchar
  );
  
  CREATE TABLE "developer_profile_learning" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"id" varchar PRIMARY KEY NOT NULL,
  	"label" varchar NOT NULL,
  	"order" numeric DEFAULT 0 NOT NULL
  );
  
  CREATE TABLE "developer_profile_layout" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"id" varchar PRIMARY KEY NOT NULL,
  	"kind" "enum_developer_profile_layout_kind" NOT NULL,
  	"group" "enum_developer_profile_layout_group",
  	"slug" varchar,
  	"lg" numeric NOT NULL,
  	"md" numeric NOT NULL,
  	"rows" numeric,
  	"tone" "enum_developer_profile_layout_tone"
  );
  
  CREATE TABLE "developer_profile" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"name" varchar NOT NULL,
  	"handle" varchar NOT NULL,
  	"role" varchar NOT NULL,
  	"headline" varchar NOT NULL,
  	"summary" varchar NOT NULL,
  	"summary_short" varchar,
  	"location" varchar NOT NULL,
  	"location_short" varchar,
  	"timezone" varchar NOT NULL,
  	"availability_open" boolean DEFAULT true,
  	"availability_label" varchar NOT NULL,
  	"availability_label_short" varchar,
  	"availability_note" varchar,
  	"working_since" numeric NOT NULL,
  	"email" varchar NOT NULL,
  	"resume_url" varchar,
  	"photo_id" integer,
  	"updated_at" timestamp(3) with time zone,
  	"created_at" timestamp(3) with time zone
  );
  
  ALTER TABLE "cms_users_sessions" ADD CONSTRAINT "cms_users_sessions_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."cms_users"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "dev_projects_facts" ADD CONSTRAINT "dev_projects_facts_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."dev_projects"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "dev_projects_frontmatter" ADD CONSTRAINT "dev_projects_frontmatter_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."dev_projects"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "dev_projects_media_images" ADD CONSTRAINT "dev_projects_media_images_image_id_media_id_fk" FOREIGN KEY ("image_id") REFERENCES "public"."media"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "dev_projects_media_images" ADD CONSTRAINT "dev_projects_media_images_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."dev_projects"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "dev_projects_tags" ADD CONSTRAINT "dev_projects_tags_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."dev_projects"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "dev_projects_roles" ADD CONSTRAINT "dev_projects_roles_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."dev_projects"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "dev_projects_built" ADD CONSTRAINT "dev_projects_built_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."dev_projects"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "dev_projects_highlights" ADD CONSTRAINT "dev_projects_highlights_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."dev_projects"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "dev_projects_stack_items" ADD CONSTRAINT "dev_projects_stack_items_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."dev_projects_stack"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "dev_projects_stack" ADD CONSTRAINT "dev_projects_stack_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."dev_projects"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "dev_projects_next_time" ADD CONSTRAINT "dev_projects_next_time_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."dev_projects"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "_dev_projects_v_version_facts" ADD CONSTRAINT "_dev_projects_v_version_facts_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."_dev_projects_v"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "_dev_projects_v_version_frontmatter" ADD CONSTRAINT "_dev_projects_v_version_frontmatter_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."_dev_projects_v"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "_dev_projects_v_version_media_images" ADD CONSTRAINT "_dev_projects_v_version_media_images_image_id_media_id_fk" FOREIGN KEY ("image_id") REFERENCES "public"."media"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "_dev_projects_v_version_media_images" ADD CONSTRAINT "_dev_projects_v_version_media_images_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."_dev_projects_v"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "_dev_projects_v_version_tags" ADD CONSTRAINT "_dev_projects_v_version_tags_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."_dev_projects_v"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "_dev_projects_v_version_roles" ADD CONSTRAINT "_dev_projects_v_version_roles_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."_dev_projects_v"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "_dev_projects_v_version_built" ADD CONSTRAINT "_dev_projects_v_version_built_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."_dev_projects_v"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "_dev_projects_v_version_highlights" ADD CONSTRAINT "_dev_projects_v_version_highlights_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."_dev_projects_v"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "_dev_projects_v_version_stack_items" ADD CONSTRAINT "_dev_projects_v_version_stack_items_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."_dev_projects_v_version_stack"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "_dev_projects_v_version_stack" ADD CONSTRAINT "_dev_projects_v_version_stack_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."_dev_projects_v"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "_dev_projects_v_version_next_time" ADD CONSTRAINT "_dev_projects_v_version_next_time_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."_dev_projects_v"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "_dev_projects_v" ADD CONSTRAINT "_dev_projects_v_parent_id_dev_projects_id_fk" FOREIGN KEY ("parent_id") REFERENCES "public"."dev_projects"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "dev_experiences_highlights" ADD CONSTRAINT "dev_experiences_highlights_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."dev_experiences"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "dev_experiences_stack" ADD CONSTRAINT "dev_experiences_stack_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."dev_experiences"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "payload_locked_documents_rels" ADD CONSTRAINT "payload_locked_documents_rels_parent_fk" FOREIGN KEY ("parent_id") REFERENCES "public"."payload_locked_documents"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "payload_locked_documents_rels" ADD CONSTRAINT "payload_locked_documents_rels_cms_users_fk" FOREIGN KEY ("cms_users_id") REFERENCES "public"."cms_users"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "payload_locked_documents_rels" ADD CONSTRAINT "payload_locked_documents_rels_media_fk" FOREIGN KEY ("media_id") REFERENCES "public"."media"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "payload_locked_documents_rels" ADD CONSTRAINT "payload_locked_documents_rels_dev_projects_fk" FOREIGN KEY ("dev_projects_id") REFERENCES "public"."dev_projects"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "payload_locked_documents_rels" ADD CONSTRAINT "payload_locked_documents_rels_dev_experiences_fk" FOREIGN KEY ("dev_experiences_id") REFERENCES "public"."dev_experiences"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "payload_preferences_rels" ADD CONSTRAINT "payload_preferences_rels_parent_fk" FOREIGN KEY ("parent_id") REFERENCES "public"."payload_preferences"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "payload_preferences_rels" ADD CONSTRAINT "payload_preferences_rels_cms_users_fk" FOREIGN KEY ("cms_users_id") REFERENCES "public"."cms_users"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "home_blocks_hero" ADD CONSTRAINT "home_blocks_hero_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."home"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "home_blocks_feature_split" ADD CONSTRAINT "home_blocks_feature_split_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."home"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "home_blocks_habit_showcase_stats" ADD CONSTRAINT "home_blocks_habit_showcase_stats_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."home_blocks_habit_showcase"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "home_blocks_habit_showcase" ADD CONSTRAINT "home_blocks_habit_showcase_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."home"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "home_blocks_feature_index_items" ADD CONSTRAINT "home_blocks_feature_index_items_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."home_blocks_feature_index"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "home_blocks_feature_index" ADD CONSTRAINT "home_blocks_feature_index_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."home"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "home_blocks_steps_items" ADD CONSTRAINT "home_blocks_steps_items_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."home_blocks_steps"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "home_blocks_steps" ADD CONSTRAINT "home_blocks_steps_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."home"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "home_blocks_cta_band" ADD CONSTRAINT "home_blocks_cta_band_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."home"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "_home_v_blocks_hero" ADD CONSTRAINT "_home_v_blocks_hero_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."_home_v"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "_home_v_blocks_feature_split" ADD CONSTRAINT "_home_v_blocks_feature_split_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."_home_v"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "_home_v_blocks_habit_showcase_stats" ADD CONSTRAINT "_home_v_blocks_habit_showcase_stats_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."_home_v_blocks_habit_showcase"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "_home_v_blocks_habit_showcase" ADD CONSTRAINT "_home_v_blocks_habit_showcase_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."_home_v"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "_home_v_blocks_feature_index_items" ADD CONSTRAINT "_home_v_blocks_feature_index_items_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."_home_v_blocks_feature_index"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "_home_v_blocks_feature_index" ADD CONSTRAINT "_home_v_blocks_feature_index_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."_home_v"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "_home_v_blocks_steps_items" ADD CONSTRAINT "_home_v_blocks_steps_items_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."_home_v_blocks_steps"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "_home_v_blocks_steps" ADD CONSTRAINT "_home_v_blocks_steps_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."_home_v"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "_home_v_blocks_cta_band" ADD CONSTRAINT "_home_v_blocks_cta_band_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."_home_v"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "header_nav" ADD CONSTRAINT "header_nav_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."header"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "footer_columns_links" ADD CONSTRAINT "footer_columns_links_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."footer_columns"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "footer_columns" ADD CONSTRAINT "footer_columns_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."footer"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "developer_profile_socials" ADD CONSTRAINT "developer_profile_socials_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."developer_profile"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "developer_profile_skills" ADD CONSTRAINT "developer_profile_skills_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."developer_profile"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "developer_profile_education" ADD CONSTRAINT "developer_profile_education_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."developer_profile"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "developer_profile_learning" ADD CONSTRAINT "developer_profile_learning_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."developer_profile"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "developer_profile_layout" ADD CONSTRAINT "developer_profile_layout_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."developer_profile"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "developer_profile" ADD CONSTRAINT "developer_profile_photo_id_media_id_fk" FOREIGN KEY ("photo_id") REFERENCES "public"."media"("id") ON DELETE set null ON UPDATE no action;
  CREATE INDEX "cms_users_sessions_order_idx" ON "cms_users_sessions" USING btree ("_order");
  CREATE INDEX "cms_users_sessions_parent_id_idx" ON "cms_users_sessions" USING btree ("_parent_id");
  CREATE INDEX "cms_users_updated_at_idx" ON "cms_users" USING btree ("updated_at");
  CREATE INDEX "cms_users_created_at_idx" ON "cms_users" USING btree ("created_at");
  CREATE UNIQUE INDEX "cms_users_email_idx" ON "cms_users" USING btree ("email");
  CREATE INDEX "media_updated_at_idx" ON "media" USING btree ("updated_at");
  CREATE INDEX "media_created_at_idx" ON "media" USING btree ("created_at");
  CREATE UNIQUE INDEX "media_filename_idx" ON "media" USING btree ("filename");
  CREATE INDEX "media_sizes_w640_sizes_w640_filename_idx" ON "media" USING btree ("sizes_w640_filename");
  CREATE INDEX "media_sizes_w1280_sizes_w1280_filename_idx" ON "media" USING btree ("sizes_w1280_filename");
  CREATE INDEX "media_sizes_w1920_sizes_w1920_filename_idx" ON "media" USING btree ("sizes_w1920_filename");
  CREATE INDEX "dev_projects_facts_order_idx" ON "dev_projects_facts" USING btree ("_order");
  CREATE INDEX "dev_projects_facts_parent_id_idx" ON "dev_projects_facts" USING btree ("_parent_id");
  CREATE INDEX "dev_projects_frontmatter_order_idx" ON "dev_projects_frontmatter" USING btree ("_order");
  CREATE INDEX "dev_projects_frontmatter_parent_id_idx" ON "dev_projects_frontmatter" USING btree ("_parent_id");
  CREATE INDEX "dev_projects_media_images_order_idx" ON "dev_projects_media_images" USING btree ("_order");
  CREATE INDEX "dev_projects_media_images_parent_id_idx" ON "dev_projects_media_images" USING btree ("_parent_id");
  CREATE INDEX "dev_projects_media_images_image_idx" ON "dev_projects_media_images" USING btree ("image_id");
  CREATE INDEX "dev_projects_tags_order_idx" ON "dev_projects_tags" USING btree ("_order");
  CREATE INDEX "dev_projects_tags_parent_id_idx" ON "dev_projects_tags" USING btree ("_parent_id");
  CREATE INDEX "dev_projects_roles_order_idx" ON "dev_projects_roles" USING btree ("_order");
  CREATE INDEX "dev_projects_roles_parent_id_idx" ON "dev_projects_roles" USING btree ("_parent_id");
  CREATE INDEX "dev_projects_built_order_idx" ON "dev_projects_built" USING btree ("_order");
  CREATE INDEX "dev_projects_built_parent_id_idx" ON "dev_projects_built" USING btree ("_parent_id");
  CREATE INDEX "dev_projects_highlights_order_idx" ON "dev_projects_highlights" USING btree ("_order");
  CREATE INDEX "dev_projects_highlights_parent_id_idx" ON "dev_projects_highlights" USING btree ("_parent_id");
  CREATE INDEX "dev_projects_stack_items_order_idx" ON "dev_projects_stack_items" USING btree ("_order");
  CREATE INDEX "dev_projects_stack_items_parent_id_idx" ON "dev_projects_stack_items" USING btree ("_parent_id");
  CREATE INDEX "dev_projects_stack_order_idx" ON "dev_projects_stack" USING btree ("_order");
  CREATE INDEX "dev_projects_stack_parent_id_idx" ON "dev_projects_stack" USING btree ("_parent_id");
  CREATE INDEX "dev_projects_next_time_order_idx" ON "dev_projects_next_time" USING btree ("_order");
  CREATE INDEX "dev_projects_next_time_parent_id_idx" ON "dev_projects_next_time" USING btree ("_parent_id");
  CREATE UNIQUE INDEX "dev_projects_slug_idx" ON "dev_projects" USING btree ("slug");
  CREATE INDEX "dev_projects_updated_at_idx" ON "dev_projects" USING btree ("updated_at");
  CREATE INDEX "dev_projects_created_at_idx" ON "dev_projects" USING btree ("created_at");
  CREATE INDEX "dev_projects__status_idx" ON "dev_projects" USING btree ("_status");
  CREATE INDEX "_dev_projects_v_version_facts_order_idx" ON "_dev_projects_v_version_facts" USING btree ("_order");
  CREATE INDEX "_dev_projects_v_version_facts_parent_id_idx" ON "_dev_projects_v_version_facts" USING btree ("_parent_id");
  CREATE INDEX "_dev_projects_v_version_frontmatter_order_idx" ON "_dev_projects_v_version_frontmatter" USING btree ("_order");
  CREATE INDEX "_dev_projects_v_version_frontmatter_parent_id_idx" ON "_dev_projects_v_version_frontmatter" USING btree ("_parent_id");
  CREATE INDEX "_dev_projects_v_version_media_images_order_idx" ON "_dev_projects_v_version_media_images" USING btree ("_order");
  CREATE INDEX "_dev_projects_v_version_media_images_parent_id_idx" ON "_dev_projects_v_version_media_images" USING btree ("_parent_id");
  CREATE INDEX "_dev_projects_v_version_media_images_image_idx" ON "_dev_projects_v_version_media_images" USING btree ("image_id");
  CREATE INDEX "_dev_projects_v_version_tags_order_idx" ON "_dev_projects_v_version_tags" USING btree ("_order");
  CREATE INDEX "_dev_projects_v_version_tags_parent_id_idx" ON "_dev_projects_v_version_tags" USING btree ("_parent_id");
  CREATE INDEX "_dev_projects_v_version_roles_order_idx" ON "_dev_projects_v_version_roles" USING btree ("_order");
  CREATE INDEX "_dev_projects_v_version_roles_parent_id_idx" ON "_dev_projects_v_version_roles" USING btree ("_parent_id");
  CREATE INDEX "_dev_projects_v_version_built_order_idx" ON "_dev_projects_v_version_built" USING btree ("_order");
  CREATE INDEX "_dev_projects_v_version_built_parent_id_idx" ON "_dev_projects_v_version_built" USING btree ("_parent_id");
  CREATE INDEX "_dev_projects_v_version_highlights_order_idx" ON "_dev_projects_v_version_highlights" USING btree ("_order");
  CREATE INDEX "_dev_projects_v_version_highlights_parent_id_idx" ON "_dev_projects_v_version_highlights" USING btree ("_parent_id");
  CREATE INDEX "_dev_projects_v_version_stack_items_order_idx" ON "_dev_projects_v_version_stack_items" USING btree ("_order");
  CREATE INDEX "_dev_projects_v_version_stack_items_parent_id_idx" ON "_dev_projects_v_version_stack_items" USING btree ("_parent_id");
  CREATE INDEX "_dev_projects_v_version_stack_order_idx" ON "_dev_projects_v_version_stack" USING btree ("_order");
  CREATE INDEX "_dev_projects_v_version_stack_parent_id_idx" ON "_dev_projects_v_version_stack" USING btree ("_parent_id");
  CREATE INDEX "_dev_projects_v_version_next_time_order_idx" ON "_dev_projects_v_version_next_time" USING btree ("_order");
  CREATE INDEX "_dev_projects_v_version_next_time_parent_id_idx" ON "_dev_projects_v_version_next_time" USING btree ("_parent_id");
  CREATE INDEX "_dev_projects_v_parent_idx" ON "_dev_projects_v" USING btree ("parent_id");
  CREATE INDEX "_dev_projects_v_version_version_slug_idx" ON "_dev_projects_v" USING btree ("version_slug");
  CREATE INDEX "_dev_projects_v_version_version_updated_at_idx" ON "_dev_projects_v" USING btree ("version_updated_at");
  CREATE INDEX "_dev_projects_v_version_version_created_at_idx" ON "_dev_projects_v" USING btree ("version_created_at");
  CREATE INDEX "_dev_projects_v_version_version__status_idx" ON "_dev_projects_v" USING btree ("version__status");
  CREATE INDEX "_dev_projects_v_created_at_idx" ON "_dev_projects_v" USING btree ("created_at");
  CREATE INDEX "_dev_projects_v_updated_at_idx" ON "_dev_projects_v" USING btree ("updated_at");
  CREATE INDEX "_dev_projects_v_latest_idx" ON "_dev_projects_v" USING btree ("latest");
  CREATE INDEX "dev_experiences_highlights_order_idx" ON "dev_experiences_highlights" USING btree ("_order");
  CREATE INDEX "dev_experiences_highlights_parent_id_idx" ON "dev_experiences_highlights" USING btree ("_parent_id");
  CREATE INDEX "dev_experiences_stack_order_idx" ON "dev_experiences_stack" USING btree ("_order");
  CREATE INDEX "dev_experiences_stack_parent_id_idx" ON "dev_experiences_stack" USING btree ("_parent_id");
  CREATE UNIQUE INDEX "dev_experiences_key_idx" ON "dev_experiences" USING btree ("key");
  CREATE INDEX "dev_experiences_updated_at_idx" ON "dev_experiences" USING btree ("updated_at");
  CREATE INDEX "dev_experiences_created_at_idx" ON "dev_experiences" USING btree ("created_at");
  CREATE UNIQUE INDEX "payload_kv_key_idx" ON "payload_kv" USING btree ("key");
  CREATE INDEX "payload_locked_documents_global_slug_idx" ON "payload_locked_documents" USING btree ("global_slug");
  CREATE INDEX "payload_locked_documents_updated_at_idx" ON "payload_locked_documents" USING btree ("updated_at");
  CREATE INDEX "payload_locked_documents_created_at_idx" ON "payload_locked_documents" USING btree ("created_at");
  CREATE INDEX "payload_locked_documents_rels_order_idx" ON "payload_locked_documents_rels" USING btree ("order");
  CREATE INDEX "payload_locked_documents_rels_parent_idx" ON "payload_locked_documents_rels" USING btree ("parent_id");
  CREATE INDEX "payload_locked_documents_rels_path_idx" ON "payload_locked_documents_rels" USING btree ("path");
  CREATE INDEX "payload_locked_documents_rels_cms_users_id_idx" ON "payload_locked_documents_rels" USING btree ("cms_users_id");
  CREATE INDEX "payload_locked_documents_rels_media_id_idx" ON "payload_locked_documents_rels" USING btree ("media_id");
  CREATE INDEX "payload_locked_documents_rels_dev_projects_id_idx" ON "payload_locked_documents_rels" USING btree ("dev_projects_id");
  CREATE INDEX "payload_locked_documents_rels_dev_experiences_id_idx" ON "payload_locked_documents_rels" USING btree ("dev_experiences_id");
  CREATE INDEX "payload_preferences_key_idx" ON "payload_preferences" USING btree ("key");
  CREATE INDEX "payload_preferences_updated_at_idx" ON "payload_preferences" USING btree ("updated_at");
  CREATE INDEX "payload_preferences_created_at_idx" ON "payload_preferences" USING btree ("created_at");
  CREATE INDEX "payload_preferences_rels_order_idx" ON "payload_preferences_rels" USING btree ("order");
  CREATE INDEX "payload_preferences_rels_parent_idx" ON "payload_preferences_rels" USING btree ("parent_id");
  CREATE INDEX "payload_preferences_rels_path_idx" ON "payload_preferences_rels" USING btree ("path");
  CREATE INDEX "payload_preferences_rels_cms_users_id_idx" ON "payload_preferences_rels" USING btree ("cms_users_id");
  CREATE INDEX "payload_migrations_updated_at_idx" ON "payload_migrations" USING btree ("updated_at");
  CREATE INDEX "payload_migrations_created_at_idx" ON "payload_migrations" USING btree ("created_at");
  CREATE INDEX "home_blocks_hero_order_idx" ON "home_blocks_hero" USING btree ("_order");
  CREATE INDEX "home_blocks_hero_parent_id_idx" ON "home_blocks_hero" USING btree ("_parent_id");
  CREATE INDEX "home_blocks_hero_path_idx" ON "home_blocks_hero" USING btree ("_path");
  CREATE INDEX "home_blocks_feature_split_order_idx" ON "home_blocks_feature_split" USING btree ("_order");
  CREATE INDEX "home_blocks_feature_split_parent_id_idx" ON "home_blocks_feature_split" USING btree ("_parent_id");
  CREATE INDEX "home_blocks_feature_split_path_idx" ON "home_blocks_feature_split" USING btree ("_path");
  CREATE INDEX "home_blocks_habit_showcase_stats_order_idx" ON "home_blocks_habit_showcase_stats" USING btree ("_order");
  CREATE INDEX "home_blocks_habit_showcase_stats_parent_id_idx" ON "home_blocks_habit_showcase_stats" USING btree ("_parent_id");
  CREATE INDEX "home_blocks_habit_showcase_order_idx" ON "home_blocks_habit_showcase" USING btree ("_order");
  CREATE INDEX "home_blocks_habit_showcase_parent_id_idx" ON "home_blocks_habit_showcase" USING btree ("_parent_id");
  CREATE INDEX "home_blocks_habit_showcase_path_idx" ON "home_blocks_habit_showcase" USING btree ("_path");
  CREATE INDEX "home_blocks_feature_index_items_order_idx" ON "home_blocks_feature_index_items" USING btree ("_order");
  CREATE INDEX "home_blocks_feature_index_items_parent_id_idx" ON "home_blocks_feature_index_items" USING btree ("_parent_id");
  CREATE INDEX "home_blocks_feature_index_order_idx" ON "home_blocks_feature_index" USING btree ("_order");
  CREATE INDEX "home_blocks_feature_index_parent_id_idx" ON "home_blocks_feature_index" USING btree ("_parent_id");
  CREATE INDEX "home_blocks_feature_index_path_idx" ON "home_blocks_feature_index" USING btree ("_path");
  CREATE INDEX "home_blocks_steps_items_order_idx" ON "home_blocks_steps_items" USING btree ("_order");
  CREATE INDEX "home_blocks_steps_items_parent_id_idx" ON "home_blocks_steps_items" USING btree ("_parent_id");
  CREATE INDEX "home_blocks_steps_order_idx" ON "home_blocks_steps" USING btree ("_order");
  CREATE INDEX "home_blocks_steps_parent_id_idx" ON "home_blocks_steps" USING btree ("_parent_id");
  CREATE INDEX "home_blocks_steps_path_idx" ON "home_blocks_steps" USING btree ("_path");
  CREATE INDEX "home_blocks_cta_band_order_idx" ON "home_blocks_cta_band" USING btree ("_order");
  CREATE INDEX "home_blocks_cta_band_parent_id_idx" ON "home_blocks_cta_band" USING btree ("_parent_id");
  CREATE INDEX "home_blocks_cta_band_path_idx" ON "home_blocks_cta_band" USING btree ("_path");
  CREATE INDEX "home__status_idx" ON "home" USING btree ("_status");
  CREATE INDEX "_home_v_blocks_hero_order_idx" ON "_home_v_blocks_hero" USING btree ("_order");
  CREATE INDEX "_home_v_blocks_hero_parent_id_idx" ON "_home_v_blocks_hero" USING btree ("_parent_id");
  CREATE INDEX "_home_v_blocks_hero_path_idx" ON "_home_v_blocks_hero" USING btree ("_path");
  CREATE INDEX "_home_v_blocks_feature_split_order_idx" ON "_home_v_blocks_feature_split" USING btree ("_order");
  CREATE INDEX "_home_v_blocks_feature_split_parent_id_idx" ON "_home_v_blocks_feature_split" USING btree ("_parent_id");
  CREATE INDEX "_home_v_blocks_feature_split_path_idx" ON "_home_v_blocks_feature_split" USING btree ("_path");
  CREATE INDEX "_home_v_blocks_habit_showcase_stats_order_idx" ON "_home_v_blocks_habit_showcase_stats" USING btree ("_order");
  CREATE INDEX "_home_v_blocks_habit_showcase_stats_parent_id_idx" ON "_home_v_blocks_habit_showcase_stats" USING btree ("_parent_id");
  CREATE INDEX "_home_v_blocks_habit_showcase_order_idx" ON "_home_v_blocks_habit_showcase" USING btree ("_order");
  CREATE INDEX "_home_v_blocks_habit_showcase_parent_id_idx" ON "_home_v_blocks_habit_showcase" USING btree ("_parent_id");
  CREATE INDEX "_home_v_blocks_habit_showcase_path_idx" ON "_home_v_blocks_habit_showcase" USING btree ("_path");
  CREATE INDEX "_home_v_blocks_feature_index_items_order_idx" ON "_home_v_blocks_feature_index_items" USING btree ("_order");
  CREATE INDEX "_home_v_blocks_feature_index_items_parent_id_idx" ON "_home_v_blocks_feature_index_items" USING btree ("_parent_id");
  CREATE INDEX "_home_v_blocks_feature_index_order_idx" ON "_home_v_blocks_feature_index" USING btree ("_order");
  CREATE INDEX "_home_v_blocks_feature_index_parent_id_idx" ON "_home_v_blocks_feature_index" USING btree ("_parent_id");
  CREATE INDEX "_home_v_blocks_feature_index_path_idx" ON "_home_v_blocks_feature_index" USING btree ("_path");
  CREATE INDEX "_home_v_blocks_steps_items_order_idx" ON "_home_v_blocks_steps_items" USING btree ("_order");
  CREATE INDEX "_home_v_blocks_steps_items_parent_id_idx" ON "_home_v_blocks_steps_items" USING btree ("_parent_id");
  CREATE INDEX "_home_v_blocks_steps_order_idx" ON "_home_v_blocks_steps" USING btree ("_order");
  CREATE INDEX "_home_v_blocks_steps_parent_id_idx" ON "_home_v_blocks_steps" USING btree ("_parent_id");
  CREATE INDEX "_home_v_blocks_steps_path_idx" ON "_home_v_blocks_steps" USING btree ("_path");
  CREATE INDEX "_home_v_blocks_cta_band_order_idx" ON "_home_v_blocks_cta_band" USING btree ("_order");
  CREATE INDEX "_home_v_blocks_cta_band_parent_id_idx" ON "_home_v_blocks_cta_band" USING btree ("_parent_id");
  CREATE INDEX "_home_v_blocks_cta_band_path_idx" ON "_home_v_blocks_cta_band" USING btree ("_path");
  CREATE INDEX "_home_v_version_version__status_idx" ON "_home_v" USING btree ("version__status");
  CREATE INDEX "_home_v_created_at_idx" ON "_home_v" USING btree ("created_at");
  CREATE INDEX "_home_v_updated_at_idx" ON "_home_v" USING btree ("updated_at");
  CREATE INDEX "_home_v_latest_idx" ON "_home_v" USING btree ("latest");
  CREATE INDEX "header_nav_order_idx" ON "header_nav" USING btree ("_order");
  CREATE INDEX "header_nav_parent_id_idx" ON "header_nav" USING btree ("_parent_id");
  CREATE INDEX "footer_columns_links_order_idx" ON "footer_columns_links" USING btree ("_order");
  CREATE INDEX "footer_columns_links_parent_id_idx" ON "footer_columns_links" USING btree ("_parent_id");
  CREATE INDEX "footer_columns_order_idx" ON "footer_columns" USING btree ("_order");
  CREATE INDEX "footer_columns_parent_id_idx" ON "footer_columns" USING btree ("_parent_id");
  CREATE INDEX "developer_profile_socials_order_idx" ON "developer_profile_socials" USING btree ("_order");
  CREATE INDEX "developer_profile_socials_parent_id_idx" ON "developer_profile_socials" USING btree ("_parent_id");
  CREATE INDEX "developer_profile_skills_order_idx" ON "developer_profile_skills" USING btree ("_order");
  CREATE INDEX "developer_profile_skills_parent_id_idx" ON "developer_profile_skills" USING btree ("_parent_id");
  CREATE INDEX "developer_profile_education_order_idx" ON "developer_profile_education" USING btree ("_order");
  CREATE INDEX "developer_profile_education_parent_id_idx" ON "developer_profile_education" USING btree ("_parent_id");
  CREATE INDEX "developer_profile_learning_order_idx" ON "developer_profile_learning" USING btree ("_order");
  CREATE INDEX "developer_profile_learning_parent_id_idx" ON "developer_profile_learning" USING btree ("_parent_id");
  CREATE INDEX "developer_profile_layout_order_idx" ON "developer_profile_layout" USING btree ("_order");
  CREATE INDEX "developer_profile_layout_parent_id_idx" ON "developer_profile_layout" USING btree ("_parent_id");
  CREATE INDEX "developer_profile_photo_idx" ON "developer_profile" USING btree ("photo_id");`)
}

export async function down({ db }: MigrateDownArgs): Promise<void> {
  await db.execute(sql`
   DROP TABLE "cms_users_sessions" CASCADE;
  DROP TABLE "cms_users" CASCADE;
  DROP TABLE "media" CASCADE;
  DROP TABLE "dev_projects_facts" CASCADE;
  DROP TABLE "dev_projects_frontmatter" CASCADE;
  DROP TABLE "dev_projects_media_images" CASCADE;
  DROP TABLE "dev_projects_tags" CASCADE;
  DROP TABLE "dev_projects_roles" CASCADE;
  DROP TABLE "dev_projects_built" CASCADE;
  DROP TABLE "dev_projects_highlights" CASCADE;
  DROP TABLE "dev_projects_stack_items" CASCADE;
  DROP TABLE "dev_projects_stack" CASCADE;
  DROP TABLE "dev_projects_next_time" CASCADE;
  DROP TABLE "dev_projects" CASCADE;
  DROP TABLE "_dev_projects_v_version_facts" CASCADE;
  DROP TABLE "_dev_projects_v_version_frontmatter" CASCADE;
  DROP TABLE "_dev_projects_v_version_media_images" CASCADE;
  DROP TABLE "_dev_projects_v_version_tags" CASCADE;
  DROP TABLE "_dev_projects_v_version_roles" CASCADE;
  DROP TABLE "_dev_projects_v_version_built" CASCADE;
  DROP TABLE "_dev_projects_v_version_highlights" CASCADE;
  DROP TABLE "_dev_projects_v_version_stack_items" CASCADE;
  DROP TABLE "_dev_projects_v_version_stack" CASCADE;
  DROP TABLE "_dev_projects_v_version_next_time" CASCADE;
  DROP TABLE "_dev_projects_v" CASCADE;
  DROP TABLE "dev_experiences_highlights" CASCADE;
  DROP TABLE "dev_experiences_stack" CASCADE;
  DROP TABLE "dev_experiences" CASCADE;
  DROP TABLE "payload_kv" CASCADE;
  DROP TABLE "payload_locked_documents" CASCADE;
  DROP TABLE "payload_locked_documents_rels" CASCADE;
  DROP TABLE "payload_preferences" CASCADE;
  DROP TABLE "payload_preferences_rels" CASCADE;
  DROP TABLE "payload_migrations" CASCADE;
  DROP TABLE "home_blocks_hero" CASCADE;
  DROP TABLE "home_blocks_feature_split" CASCADE;
  DROP TABLE "home_blocks_habit_showcase_stats" CASCADE;
  DROP TABLE "home_blocks_habit_showcase" CASCADE;
  DROP TABLE "home_blocks_feature_index_items" CASCADE;
  DROP TABLE "home_blocks_feature_index" CASCADE;
  DROP TABLE "home_blocks_steps_items" CASCADE;
  DROP TABLE "home_blocks_steps" CASCADE;
  DROP TABLE "home_blocks_cta_band" CASCADE;
  DROP TABLE "home" CASCADE;
  DROP TABLE "_home_v_blocks_hero" CASCADE;
  DROP TABLE "_home_v_blocks_feature_split" CASCADE;
  DROP TABLE "_home_v_blocks_habit_showcase_stats" CASCADE;
  DROP TABLE "_home_v_blocks_habit_showcase" CASCADE;
  DROP TABLE "_home_v_blocks_feature_index_items" CASCADE;
  DROP TABLE "_home_v_blocks_feature_index" CASCADE;
  DROP TABLE "_home_v_blocks_steps_items" CASCADE;
  DROP TABLE "_home_v_blocks_steps" CASCADE;
  DROP TABLE "_home_v_blocks_cta_band" CASCADE;
  DROP TABLE "_home_v" CASCADE;
  DROP TABLE "header_nav" CASCADE;
  DROP TABLE "header" CASCADE;
  DROP TABLE "footer_columns_links" CASCADE;
  DROP TABLE "footer_columns" CASCADE;
  DROP TABLE "footer" CASCADE;
  DROP TABLE "developer_profile_socials" CASCADE;
  DROP TABLE "developer_profile_skills" CASCADE;
  DROP TABLE "developer_profile_education" CASCADE;
  DROP TABLE "developer_profile_learning" CASCADE;
  DROP TABLE "developer_profile_layout" CASCADE;
  DROP TABLE "developer_profile" CASCADE;
  DROP TYPE "public"."enum_dev_projects_stack_owner";
  DROP TYPE "public"."enum_dev_projects_media_kind";
  DROP TYPE "public"."enum_dev_projects_status";
  DROP TYPE "public"."enum__dev_projects_v_version_stack_owner";
  DROP TYPE "public"."enum__dev_projects_v_version_media_kind";
  DROP TYPE "public"."enum__dev_projects_v_version_status";
  DROP TYPE "public"."enum_dev_experiences_type";
  DROP TYPE "public"."enum_home_blocks_hero_preview";
  DROP TYPE "public"."enum_home_blocks_feature_split_visual";
  DROP TYPE "public"."enum_home_blocks_habit_showcase_visual";
  DROP TYPE "public"."enum_home_status";
  DROP TYPE "public"."enum__home_v_blocks_hero_preview";
  DROP TYPE "public"."enum__home_v_blocks_feature_split_visual";
  DROP TYPE "public"."enum__home_v_blocks_habit_showcase_visual";
  DROP TYPE "public"."enum__home_v_version_status";
  DROP TYPE "public"."enum_developer_profile_socials_kind";
  DROP TYPE "public"."enum_developer_profile_skills_group";
  DROP TYPE "public"."enum_developer_profile_layout_kind";
  DROP TYPE "public"."enum_developer_profile_layout_group";
  DROP TYPE "public"."enum_developer_profile_layout_tone";`)
}
