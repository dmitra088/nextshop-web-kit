import { existsSync, readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import type { NextConfig } from "next";
import { assetPrefixOf, type Zone } from "./zones.js";

const WORKSPACE_PACKAGE_NAME = "nextshop-workspace";

/**
 * The local workspace root (nextshop-infra checkout with the nested repos), if this zone sits inside one. Standalone
 * clones, CI and Docker builds have none, so tracing stays at the app directory there.
 */
function findWorkspaceRoot(from: string): string | undefined {
  let dir = from;
  for (;;) {
    const manifest = join(dir, "package.json");
    if (existsSync(manifest)) {
      try {
        if (JSON.parse(readFileSync(manifest, "utf8")).name === WORKSPACE_PACKAGE_NAME) return dir;
      } catch {
        // An unreadable manifest is not the workspace marker; keep walking up.
      }
    }
    const parent = dirname(dir);
    if (parent === dir) return undefined;
    dir = parent;
  }
}

function publicHost() {
  try {
    return process.env.PUBLIC_URL ? new URL(process.env.PUBLIC_URL).host : undefined;
  } catch {
    return undefined;
  }
}

/**
 * Next config shared by every zone. A zone's next.config.ts is just `export default withZone("<zone>")`.
 *
 * - assetPrefix keeps each zone's /_next assets apart (Next 15+ adds the matching rewrite itself).
 * - deploymentId differs per zone and deploy, so a stray cross-zone navigation falls back to a full page load.
 * - Non-default zones serve images unoptimized: next/image requests `/_next/image` without the asset prefix, so the
 *   gateway would hand them to the storefront. (The design uses striped placeholders, so nothing is lost.)
 */
export function withZone(zone: Zone, config: NextConfig = {}): NextConfig {
  const workspaceRoot = findWorkspaceRoot(process.cwd());
  const host = publicHost();
  const assetPrefix = assetPrefixOf(zone);

  return {
    poweredByHeader: false,
    output: "standalone",
    assetPrefix,
    deploymentId: `${zone}-${process.env.GIT_SHA || "dev"}`,
    cacheMaxMemorySize: 16 * 1024 * 1024,
    ...(workspaceRoot ? { outputFileTracingRoot: workspaceRoot, turbopack: { root: workspaceRoot } } : {}),
    ...config,
    env: { NEXTSHOP_ZONE: zone, ...config.env },
    images: { ...(assetPrefix ? { unoptimized: true } : {}), ...config.images },
    experimental: {
      ...config.experimental,
      serverActions: {
        ...config.experimental?.serverActions,
        ...(host ? { allowedOrigins: [host] } : {}),
      },
    },
  };
}
