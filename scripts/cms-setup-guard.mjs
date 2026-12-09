// CMS-01 (plan 62 §4, §8): `pnpm cms:setup` reads DATABASE_URI_CMS and PAYLOAD_SECRET from the shell only.
// Payload's CLI also loads .env files, but never over a variable the shell already set, so requiring both here
// (before Payload starts) means the values used are the shell's. Nothing is printed but the variable names.
//
// DEV-03 (plan 67 §4): the same guard runs before `pnpm cms:portfolio-media` (`node scripts/cms-setup-guard.mjs
// cms:portfolio-media`). That command uploads files, so it also needs BLOB_READ_WRITE_TOKEN from the shell: a run
// against production without it would store the files on this computer's disk and point the pages at files Vercel
// doesn't have. CMS_LOCAL_DISK=1 allows local-disk uploads, for the local CMS database only.
const command = process.argv[2] ?? 'cms:setup';
const required = ['DATABASE_URI_CMS', 'PAYLOAD_SECRET'];
if (command === 'cms:portfolio-media' && process.env.CMS_LOCAL_DISK !== '1') required.push('BLOB_READ_WRITE_TOKEN');
const missing = required.filter((name) => !process.env[name]?.trim());
if (missing.length) {
  console.error(`${command}: set ${missing.join(' and ')} in this shell first (it never reads them from .env files).`);
  if (missing.includes('BLOB_READ_WRITE_TOKEN')) console.error(`${command}: for the local CMS database only, CMS_LOCAL_DISK=1 stores the uploads in media/ instead.`);
  process.exit(1);
}
if (process.env.PAYLOAD_SECRET.length < 32) {
  console.error(`${command}: PAYLOAD_SECRET must be at least 32 characters.`);
  process.exit(1);
}
