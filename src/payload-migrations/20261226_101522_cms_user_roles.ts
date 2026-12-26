import { MigrateUpArgs, MigrateDownArgs, sql } from '@payloadcms/db-postgres'

/**
 * ANL-01: `cms-users.role` (admin | editor, default editor). Everyone who is an editor today becomes an admin, so
 * nobody loses access and Analytics has an admin from day one; new accounts start as editors.
 */

export async function up({ db }: MigrateUpArgs): Promise<void> {
  await db.execute(sql`
   CREATE TYPE "public"."enum_cms_users_role" AS ENUM('admin', 'editor');
  ALTER TABLE "cms_users" ADD COLUMN "role" "enum_cms_users_role" DEFAULT 'editor' NOT NULL;
  UPDATE "cms_users" SET "role" = 'admin';`)
}

export async function down({ db }: MigrateDownArgs): Promise<void> {
  await db.execute(sql`
   ALTER TABLE "cms_users" DROP COLUMN "role";
  DROP TYPE "public"."enum_cms_users_role";`)
}
