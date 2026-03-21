import { createRequire } from "node:module";
import { promises as fs } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const require = createRequire(
  path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../server/src/dummy.js"),
);
const sharp = require("sharp");

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const IMAGES_DIR = path.resolve(__dirname, "../public/images");
const VARIANT_WIDTHS = [256, 384];

async function main() {
  const files = await fs.readdir(IMAGES_DIR);
  const avifFiles = files.filter(
    (f) => f.endsWith(".avif") && !f.match(/-\d+w\.avif$/) && !f.startsWith("."),
  );

  console.log(`Found ${avifFiles.length} source images`);

  for (const file of avifFiles) {
    const srcPath = path.join(IMAGES_DIR, file);
    const baseName = file.replace(".avif", "");

    for (const width of VARIANT_WIDTHS) {
      const outPath = path.join(IMAGES_DIR, `${baseName}-${width}w.avif`);

      try {
        await fs.access(outPath);
        continue; // already exists
      } catch {
        // generate
      }

      const buffer = await sharp(srcPath)
        .resize({ width, withoutEnlargement: true })
        .avif({ quality: 50 })
        .toBuffer();

      await fs.writeFile(outPath, buffer);
      console.log(`  ${baseName}-${width}w.avif (${buffer.length} bytes)`);
    }
  }

  console.log("Done");
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
