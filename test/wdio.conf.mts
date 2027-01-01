import * as path from "node:path";
import { env } from "node:process";
import { parseObsidianVersions } from "wdio-obsidian-service";

const cacheDir = path.resolve(".obsidian-cache");

// Installed but disabled; a spec turns it on. Renovate keeps the version current.
const RECENT_FILES_VERSION = "1.7.10";

// Obsidian's emulation of its mobile app, with the specs written for it.
const mobile = Boolean(env.E2E_MOBILE);

// `bun run screenshot`, in a vault of its own.
const screenshot = Boolean(env.SCREENSHOT);

const specs = mobile ? "./specs/mobile/*.e2e.ts" : "./specs/*.e2e.ts";

const versions = await parseObsidianVersions(
  env.OBSIDIAN_VERSIONS ?? "latest/latest",
  { cacheDir },
);

export const config: WebdriverIO.Config = {
  runner: "local",
  framework: "mocha",
  specs: [screenshot ? "./screenshot.ts" : specs],
  maxInstances: Number(env.WDIO_MAX_INSTANCES ?? 1),
  capabilities: versions.map<WebdriverIO.Capabilities>(
    ([appVersion, installerVersion]) => ({
      browserName: "obsidian",
      "wdio:obsidianOptions": {
        appVersion,
        installerVersion,
        emulateMobile: mobile,
        plugins: [
          path.resolve("."),
          {
            id: "recent-files-obsidian",
            version: RECENT_FILES_VERSION,
            enabled: false,
          },
        ],
        vault: path.resolve(
          "test/vaults",
          screenshot ? "screenshot" : "simple",
        ),
      },
      ...(mobile && {
        "goog:chromeOptions": {
          mobileEmulation: { deviceMetrics: { width: 390, height: 844 } },
        },
      }),
    }),
  ),
  services: ["obsidian"],
  reporters: ["obsidian"],
  mochaOpts: { ui: "bdd", timeout: 60_000 },
  waitforInterval: 100,
  waitforTimeout: 10_000,
  logLevel: "warn",
  cacheDir,
  injectGlobals: false,
  // `$` is the first match, as rows and controls repeat.
  strictSelectors: false,
};
