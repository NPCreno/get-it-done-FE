/**
 * CMS-01 (plan 62 §4): `pnpm cms:setup`, run once by the user against the production CMS database (§8). It runs the
 * migrations (schema, then the seed), then asks for the first editor's email and password and creates them. The
 * password is read with echo off and is never printed or logged. It refuses to run when an editor already exists.
 * Claude never runs it against production.
 */
import { createInterface } from "node:readline";
import { getPayload, type SanitizedConfig } from "payload";
import { describeCmsError } from "./errors";

const out = (line: string) => process.stdout.write(`${line}\n`);

/** A problem with what was typed: its message is safe to show. */
class SetupError extends Error {}

/**
 * Questions on one readline interface. Lines are queued as they arrive, so piped input keeps its order even when
 * it arrives before the question; input that ends early fails with a message. `hidden`: on a terminal nothing
 * typed is echoed; piped input is never echoed at all.
 */
function prompter() {
  const terminal = Boolean(process.stdin.isTTY);
  const rl = createInterface({ input: process.stdin, output: process.stdout, terminal });
  const writer = rl as unknown as { _writeToOutput: (s: string) => void };
  const write = writer._writeToOutput.bind(rl);
  let muted = false;
  writer._writeToOutput = (s: string) => {
    if (!muted) write(s);
  };
  const lines: string[] = [];
  let waiting: { resolve: (line: string) => void; reject: (err: Error) => void } | null = null;
  let ended = false;
  rl.on("line", (line) => {
    if (waiting) {
      const w = waiting;
      waiting = null;
      w.resolve(line);
    } else lines.push(line);
  });
  rl.on("close", () => {
    ended = true;
    waiting?.reject(new SetupError("The input ended before every question was answered."));
    waiting = null;
  });
  const nextLine = () =>
    new Promise<string>((resolve, reject) => {
      if (lines.length) resolve(lines.shift()!);
      else if (ended) reject(new SetupError("The input ended before every question was answered."));
      else waiting = { resolve, reject };
    });
  const ask = async (question: string, hidden = false) => {
    process.stdout.write(question);
    muted = hidden;
    try {
      const answer = await nextLine();
      if (hidden || !terminal) out("");
      return answer.trim();
    } finally {
      muted = false;
    }
  };
  return { ask, close: () => rl.close() };
}

async function main(config: SanitizedConfig) {
  const payload = await getPayload({ config });
  out("cms:setup: running migrations…");
  await payload.db.migrate();
  const { totalDocs } = await payload.count({ collection: "cms-users", overrideAccess: true });
  if (totalDocs > 0) {
    out("cms:setup: an editor already exists. Nothing to do (add editors in /admin).");
    return;
  }
  const { ask, close } = prompter();
  const email = await ask("First editor's email: ");
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) throw new SetupError("That email doesn't look valid.");
  const password = await ask("Password (12+ characters, not shown): ", true);
  if (password.length < 12) throw new SetupError("The password must be at least 12 characters.");
  const again = await ask("Password again: ", true);
  close();
  if (again !== password) throw new SetupError("The passwords don't match.");
  await payload.create({ collection: "cms-users", data: { email, password, role: "admin" }, overrideAccess: true, context: { disableRevalidate: true } });
  out("cms:setup: done. Sign in at /admin.");
}

/** Payload's CLI runs this (`payload cms-setup`, the `bin` entry in payload.config.ts) and awaits it. */
export async function script(config: SanitizedConfig) {
  try {
    await main(config);
    process.exit(0);
  } catch (err: unknown) {
    // Our own messages, else only the error class and code: never the connection string, the email or the password.
    process.stderr.write(`cms:setup failed: ${err instanceof SetupError ? err.message : describeCmsError(err)}\n`);
    process.exit(1);
  }
}
