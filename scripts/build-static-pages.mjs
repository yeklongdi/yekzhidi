import { execSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";

const rootDir = process.cwd();
const apiDir = path.join(rootDir, "src", "app", "api");
const backupDir = path.join(rootDir, ".api-static-backup");
const outDir = path.join(rootDir, "out");

function restoreApiDir() {
  if (fs.existsSync(backupDir) && !fs.existsSync(apiDir)) {
    fs.renameSync(backupDir, apiDir);
    console.log("Restored src/app/api from .api-static-backup");
  }
}

restoreApiDir();

try {
  if (fs.existsSync(apiDir)) {
    fs.renameSync(apiDir, backupDir);
    console.log("Temporarily moved src/app/api -> .api-static-backup for static export");
  }

  fs.rmSync(path.join(rootDir, ".next"), { recursive: true, force: true });
  fs.rmSync(outDir, { recursive: true, force: true });

  execSync("pnpm exec next build", {
    stdio: "inherit",
    env: {
      ...process.env,
      STATIC_EXPORT: "true",
      NEXT_PUBLIC_STATIC_DEMO: "true",
      NEXT_PUBLIC_BASE_PATH: process.env.NEXT_PUBLIC_BASE_PATH ?? "/yekzhidi",
      NEXT_PUBLIC_ALLOW_CUSTOMER_API_INPUT:
        process.env.NEXT_PUBLIC_ALLOW_CUSTOMER_API_INPUT ?? "true",
    },
  });

  if (fs.existsSync(outDir)) {
    fs.writeFileSync(path.join(outDir, ".nojekyll"), "", "utf8");
    console.log("Created out/.nojekyll for GitHub Pages");
  }
} finally {
  restoreApiDir();
}
