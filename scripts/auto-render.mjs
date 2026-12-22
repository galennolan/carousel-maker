import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';

const args = process.argv.slice(2);

function getArg(prefix, fallback = undefined) {
  const match = args.find((a) => a.startsWith(`${prefix}=`));
  return match ? match.slice(prefix.length + 1) : fallback;
}

const isDraft = args.includes('--draft');
const inputPath = path.resolve(getArg('--input', 'projects/demo.json'));
const formatOverride = getArg('--format');
const concurrency = getArg('--concurrency', isDraft ? '1' : '2');

if (!fs.existsSync(inputPath)) {
  console.error(`[Error] File config tidak ditemukan: ${inputPath}`);
  process.exit(1);
}

const raw = JSON.parse(fs.readFileSync(inputPath, 'utf-8'));
if (formatOverride) {
  raw.format = formatOverride;
}

const baseName = path.basename(inputPath, path.extname(inputPath));
const suffix = [
  raw.format && raw.format !== 'landscape' ? raw.format : null,
  isDraft ? 'draft' : null,
]
  .filter(Boolean)
  .join('-');

const outDir = path.resolve('out');
fs.mkdirSync(outDir, { recursive: true });
const outputPath = path.resolve(
  getArg('--output', path.join('out', `${baseName}${suffix ? `-${suffix}` : ''}.mp4`))
);

// Tulis props sementara agar aman di Windows CLI (hindari batas panjang argumen shell)
const tempPropsPath = path.join(outDir, `.props-${baseName}.tmp.json`);
fs.writeFileSync(tempPropsPath, JSON.stringify(raw), 'utf-8');

const remotionCli = path.resolve('node_modules', '@remotion', 'cli', 'remotion-cli.js');

const cliArgs = [
  remotionCli,
  'render',
  'src/index.ts',
  'AutoVideo',
  outputPath,
  `--props=${tempPropsPath}`,
  `--concurrency=${concurrency}`,
  '--image-format=jpeg',
  `--jpeg-quality=${isDraft ? 65 : 80}`,
  '--codec=h264',
  `--crf=${isDraft ? 28 : 23}`,
  '--x264-preset=veryfast',
  '--overwrite',
];

if (isDraft) {
  cliArgs.push('--scale=0.5');
}

console.log(`\n[Auto-Render] Input   : ${path.relative(process.cwd(), inputPath)}`);
console.log(`[Auto-Render] Output  : ${path.relative(process.cwd(), outputPath)}`);
console.log(
  `[Auto-Render] Mode    : ${isDraft ? 'DRAFT (50% scale, ultra-ringan)' : 'STANDARD (ringan)'} | Concurrency: ${concurrency}\n`
);

const started = Date.now();
const result = spawnSync(process.execPath, cliArgs, {
  stdio: 'inherit',
});

try {
  fs.unlinkSync(tempPropsPath);
} catch {
  // ignore cleanup errors
}

if (result.status !== 0) {
  process.exit(result.status ?? 1);
}

const elapsed = ((Date.now() - started) / 1000).toFixed(1);
const sizeMb = (fs.statSync(outputPath).size / (1024 * 1024)).toFixed(2);
console.log(`\n[Selesai] Video tersimpan di ${outputPath} (${sizeMb} MB) dalam ${elapsed} detik.`);
