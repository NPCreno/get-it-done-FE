// PERF-03: writes `.next/bundle-entrypoints.json` (client entry name -> its JS files) at the end of a production
// client build, for `scripts/bundle-report.mjs`. Next 16 no longer prints per-page sizes, and its client reference
// manifests list every client module of the app, so the entrypoints are the only per-page record of what loads.
import { writeFileSync } from 'node:fs';
import { join } from 'node:path';

export const ENTRYPOINTS_FILE = 'bundle-entrypoints.json';

export class BundleEntrypointsPlugin {
  apply(compiler) {
    compiler.hooks.afterEmit.tap('BundleEntrypointsPlugin', (compilation) => {
      const entries = {};
      for (const [name, entrypoint] of compilation.entrypoints) {
        entries[name] = [...entrypoint.getFiles()].filter((file) => file.endsWith('.js'));
      }
      writeFileSync(join(compiler.outputPath, ENTRYPOINTS_FILE), JSON.stringify(entries, null, 1));
    });
  }
}
