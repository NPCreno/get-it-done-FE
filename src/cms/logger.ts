import { type Config, defaultLoggerOptions } from "payload";
import { isConnectFailureLog } from "./errors";

/**
 * CMS-01 (plan 62 principle 2): when the CMS database can't be reached, the site serves the code content and logs
 * ONE line without connection details (`cms/load.ts`). Payload's Postgres adapter also logs the failure with the
 * driver's message and stack, which name the database host and port. This drops that one message; every other
 * Payload log line is unchanged.
 */
type LoggerConfig = Extract<NonNullable<Config["logger"]>, { options: unknown }>;

/** Payload's own pretty output (what it uses with no `logger` set), with the one message dropped. */
export const cmsLogger: LoggerConfig = {
  destination: defaultLoggerOptions,
  options: {
    hooks: {
      logMethod(args, method) {
        if (isConnectFailureLog(args)) return;
        method.apply(this, args);
      },
    },
  },
};
