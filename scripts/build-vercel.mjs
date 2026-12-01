/**
 * Production build with Nitro Vercel preset (cross-platform).
 */
import { spawnSync } from "node:child_process";

const env = { ...process.env, NITRO_PRESET: "vercel" };
const result = spawnSync("npx", ["vite", "build"], {
  stdio: "inherit",
  shell: true,
  env,
});

process.exit(result.status ?? 1);
