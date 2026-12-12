// Post-build step for the static export (run by `npm run build`).
//
// Next 16 writes each page's per-segment RSC prefetch payloads into nested
// folders, e.g.
//   out/entities/glyphosate/__next.!KHpoKQ/entities/$d$slug/__PAGE__.txt
// but the client router requests them by a flat, dot-joined name:
//   /entities/glyphosate/__next.!KHpoKQ.entities.$d$slug.__PAGE__.txt
// Without this step every link prefetch is a 404, which on Cloudflare also
// runs the Worker (only URLs with no file reach it). This copies every nested
// payload to the flat name the client asks for, next to the folder.
//
// Usage: node scripts/flatten-export-segments.mjs [outDir]   (default: out)
import { copyFile, readdir, stat } from "node:fs/promises";
import path from "node:path";

const outDir = path.resolve(process.argv[2] ?? "out");

async function* walk(dir) {
  for (const entry of await readdir(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) yield full, yield* walk(full);
  }
}

async function filesUnder(dir) {
  const files = [];
  for (const entry of await readdir(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) files.push(...(await filesUnder(full)));
    else files.push(full);
  }
  return files;
}

async function main() {
  try {
    await stat(outDir);
  } catch {
    throw new Error(`${outDir} does not exist; run next build first.`);
  }

  let copied = 0;
  const segmentDirs = [];
  for await (const dir of walk(outDir)) {
    // Only the top folder of a payload tree, not folders nested inside one.
    if (path.basename(dir).startsWith("__next.") && !path.dirname(dir).includes(`${path.sep}__next.`)) {
      segmentDirs.push(dir);
    }
  }

  for (const dir of segmentDirs) {
    for (const file of await filesUnder(dir)) {
      const relative = path.relative(dir, file).split(path.sep);
      const flatName = [path.basename(dir), ...relative].join(".");
      await copyFile(file, path.join(path.dirname(dir), flatName));
      copied += 1;
    }
  }

  console.log(`flatten-export-segments: wrote ${copied} prefetch payloads from ${segmentDirs.length} folders.`);
  if (segmentDirs.length > 0 && copied === 0) {
    throw new Error("Found segment folders but no payload files; the export layout may have changed.");
  }
}

await main();
