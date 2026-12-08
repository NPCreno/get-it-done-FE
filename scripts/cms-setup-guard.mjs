// CMS-01 (plan 62 §4, §8): `pnpm cms:setup` reads DATABASE_URI_CMS and PAYLOAD_SECRET from the shell only.
// Payload's CLI also loads .env files, but never over a variable the shell already set, so requiring both here
// (before Payload starts) means the values used are the shell's. Nothing is printed but the variable names.
const missing = ['DATABASE_URI_CMS', 'PAYLOAD_SECRET'].filter((name) => !process.env[name]);
if (missing.length) {
  console.error(`cms:setup: set ${missing.join(' and ')} in this shell first (it never reads them from .env files).`);
  process.exit(1);
}
if (process.env.PAYLOAD_SECRET.length < 32) {
  console.error('cms:setup: PAYLOAD_SECRET must be at least 32 characters.');
  process.exit(1);
}
