import { createHash } from "node:crypto";
import { readFileSync, readdirSync, statSync, writeFileSync } from "node:fs";
import { join, relative, resolve, sep } from "node:path";

const SKIP = new Set(["sw.js", "version.json", "_headers", "_redirects"]);

function walk(dir, out) {
  for (const name of readdirSync(dir)) {
    const full = join(dir, name);
    if (statSync(full).isDirectory()) walk(full, out);
    else out.push(full);
  }
  return out;
}

function hashOf(buf) {
  return createHash("sha256").update(buf).digest("hex").slice(0, 12);
}

export function swRevisions() {
  let outDir = "dist";
  return {
    name: "nst-sw-revisions",
    apply: "build",
    configResolved(config) {
      outDir = resolve(config.root, config.build.outDir);
    },
    closeBundle() {
      const swPath = join(outDir, "sw.js");
      let sw;
      try {
        sw = readFileSync(swPath, "utf8");
      } catch {
        return;
      }
      const revs = {};
      for (const file of walk(outDir, []).sort()) {
        const rel = relative(outDir, file).split(sep).join("/");
        if (SKIP.has(rel) || rel.endsWith(".map")) continue;
        revs[rel] = hashOf(readFileSync(file));
      }
      const build = hashOf(Buffer.from(JSON.stringify(revs)));
      const buildLine = /^const BUILD = .*; \/\/ nst:build(?=\r?$)/m;
      const revsLine = /^const REVS = .*; \/\/ nst:revs(?=\r?$)/m;
      if (!buildLine.test(sw) || !revsLine.test(sw)) {
        throw new Error("[nst-sw-revisions] sw.js thiếu dòng nst:build hoặc nst:revs");
      }
      sw = sw
        .replace(buildLine, () => `const BUILD = ${JSON.stringify(build)}; // nst:build`)
        .replace(revsLine, () => `const REVS = ${JSON.stringify(revs)}; // nst:revs`);
      writeFileSync(swPath, sw);
      writeFileSync(join(outDir, "version.json"), JSON.stringify({ build, time: new Date().toISOString() }));
      console.log(`[nst-sw-revisions] bản ${build}, ${Object.keys(revs).length} tệp`);
    },
  };
}
