#!/usr/bin/env node
import { promises as fs } from 'node:fs';
import path from 'node:path';
import process from 'node:process';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const DIST = path.join(ROOT, 'dist');
const STANDALONE = process.env.STANDALONE === '1';

const RUNTIME_DIRS = ['src', 'audio', 'presets', 'vendor'];
const RUNTIME_EXTS = new Set(['.html', '.css', '.js', '.svg', '.png', '.txt', '.webmanifest']);
const SKIP_ROOT_FILES = new Set(['eslint.config.js', 'theme.themecad.js', 'catalog-display.js']);

async function copyIfExists(src, dst) {
  try {
    await fs.access(src);
  } catch {
    return;
  }
  await fs.cp(src, dst, { recursive: true });
}

async function main() {
  await fs.rm(DIST, { recursive: true, force: true });
  await fs.mkdir(DIST, { recursive: true });

  for (const dir of RUNTIME_DIRS) {
    await copyIfExists(path.join(ROOT, dir), path.join(DIST, dir));
  }

  const rootEntries = await fs.readdir(ROOT, { withFileTypes: true });
  for (const entry of rootEntries) {
    if (!entry.isFile()) continue;
    if (SKIP_ROOT_FILES.has(entry.name)) continue;
    const ext = path.extname(entry.name).toLowerCase();
    if (!RUNTIME_EXTS.has(ext)) continue;
    await fs.copyFile(path.join(ROOT, entry.name), path.join(DIST, entry.name));
  }

  if (STANDALONE) {
    const indexPath = path.join(DIST, 'index.html');
    let html = await fs.readFile(indexPath, 'utf8');
    html = html.replace(
      /\s*<!--\s*cognotik:game-bar:start[\s\S]*?cognotik:game-bar:end\s*-->\s*/gi,
      '\n'
    );
    html = html.replace(
      /\s*<script[^>]+src=["']\/js\/multiplayer\.js["'][^>]*>\s*<\/script>\s*/gi,
      '\n'
    );
    await fs.writeFile(indexPath, html, 'utf8');
  }

  await fs.writeFile(path.join(DIST, '.nojekyll'), '', 'utf8');
  console.log(`Built ${STANDALONE ? 'standalone ' : ''}dist/ successfully.`);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
