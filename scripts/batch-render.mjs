import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';

const projectsDir = path.resolve('projects');
const extraArgs = process.argv.slice(2);

if (!fs.existsSync(projectsDir)) {
  console.error('[Batch] Folder projects/ tidak ditemukan.');
  process.exit(1);
}

const files = fs
  .readdirSync(projectsDir)
  .filter((f) => f.endsWith('.json') && !f.startsWith('.'))
  .sort();

if (files.length === 0) {
  console.log('[Batch] Tidak ada file .json di folder projects/.');
  process.exit(0);
}

console.log(`[Batch] Ditemukan ${files.length} project. Memproses satu per satu agar hemat RAM...\n`);

for (let i = 0; i < files.length; i++) {
  const file = files[i];
  const fullPath = path.join(projectsDir, file);
  console.log(`=== [${i + 1}/${files.length}] Merender ${file} ===`);
  const res = spawnSync(
    process.execPath,
    [path.resolve('scripts/auto-render.mjs'), `--input=${fullPath}`, ...extraArgs],
    { stdio: 'inherit' }
  );
  if (res.status !== 0) {
    console.error(`[Batch] Gagal pada ${file}. Menghentikan proses.`);
    process.exit(res.status ?? 1);
  }
}

console.log('\n[Batch] Semua video selesai dirender!');
