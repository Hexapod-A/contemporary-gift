// Builds a static copy of the site (demo products, no server routes) into /out.
// Next.js can't export API routes, so app/api is moved aside during the build
// and always put back afterwards.
import { execSync } from "node:child_process";
import { existsSync, readdirSync, readFileSync, renameSync, statSync, writeFileSync } from "node:fs";
import { join } from "node:path";

const api = "app/api";
const parked = "api.__parked";
if (existsSync(api)) renameSync(api, parked);
try {
  execSync("npx next build", { stdio: "inherit", env: { ...process.env, STATIC_EXPORT: "1" } });
} finally {
  if (existsSync(parked)) renameSync(parked, api);
}

// Some static hosts refuse file names with [brackets] or a leading underscore or hyphen,
// and Next uses them ("_next/", "product/[slug]"). Rename them and update every reference.
function walk(dir, acc = []) {
  for (const f of readdirSync(dir)) {
    const p = join(dir, f);
    statSync(p).isDirectory() ? walk(p, acc) : acc.push(p);
  }
  return acc;
}
function renameBracketDirs(dir) {
  for (const f of readdirSync(dir)) {
    const p = join(dir, f);
    if (!statSync(p).isDirectory()) continue;
    renameBracketDirs(p);
    if (/\[.+\]/.test(f)) renameSync(p, join(dir, f.replace(/\[(.+?)\]/g, "$1")));
  }
}
if (existsSync("out")) {
  renameBracketDirs("out");
  if (existsSync("out/_next")) renameSync("out/_next", "out/next-assets");
  if (existsSync("out/next-assets/static/chunks/app/_not-found")) renameSync("out/next-assets/static/chunks/app/_not-found", "out/next-assets/static/chunks/app/not-found-page");
  // Files like _app-123.js or _buildManifest.js lose their leading underscore.
  const renamed = [];
  for (const file of walk("out")) {
    const base = file.split("/").pop();
    if (base.startsWith("_")) {
      const nb = base.replace(/^_+/, "u-");
      renameSync(file, file.slice(0, -base.length) + nb);
      renamed.push([base, nb]);
    }
  }
  for (const file of walk("out")) {
    if (!/\.(html|js|txt|json|css)$/.test(file)) continue;
    const src = readFileSync(file, "utf8");
    let next = src
      .replace(/(chunks\/app\/[^"'\s]*?)(?:\[|%5B)([a-zA-Z]+)(?:\]|%5D)/g, "$1$2")
      .replaceAll("/_next/", "/next-assets/")
      .replaceAll("app/_not-found/", "app/not-found-page/");
    for (const [a, b] of renamed) next = next.replaceAll(a, b);
    if (next !== src) writeFileSync(file, next);
  }
}
