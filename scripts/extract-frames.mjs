/**
 * Turn the scroll film video into an image sequence for the website.
 *
 *   npm run frames -- path/to/film.mp4
 *
 * Writes public/frames/desktop/*.webp, public/frames/mobile/*.webp and public/frames/manifest.json.
 * The site picks the frames up automatically (no code change needed).
 */
import { spawnSync } from 'node:child_process';
import { mkdirSync, readdirSync, rmSync, writeFileSync, existsSync } from 'node:fs';
import { resolve } from 'node:path';
import ffmpegPath from 'ffmpeg-static';

const input = process.argv[2];
if (!input || !existsSync(input)) {
  console.error('Usage: npm run frames -- path/to/film.mp4');
  process.exit(1);
}

const sets = {
  desktop: { fps: 15, width: 1920, quality: 72 },
  mobile: { fps: 10, width: 1080, quality: 65 },
};
const root = resolve('public/frames');
const manifest = {};

for (const [name, s] of Object.entries(sets)) {
  const dir = resolve(root, name);
  rmSync(dir, { recursive: true, force: true });
  mkdirSync(dir, { recursive: true });
  console.log(`→ ${name}: ${s.width}px @ ${s.fps}fps`);
  const r = spawnSync(ffmpegPath, [
    '-loglevel', 'error', '-i', input,
    '-vf', `fps=${s.fps},scale=${s.width}:-2:flags=lanczos`,
    '-c:v', 'libwebp', '-quality', String(s.quality), '-compression_level', '6',
    resolve(dir, '%04d.webp'),
  ], { stdio: 'inherit' });
  if (r.status !== 0) process.exit(r.status ?? 1);
  const count = readdirSync(dir).filter((f) => f.endsWith('.webp')).length;
  manifest[name] = { count, path: `frames/${name}/`, ext: 'webp', pad: 4 };
  console.log(`  ${count} frames`);
}

writeFileSync(resolve(root, 'manifest.json'), JSON.stringify(manifest, null, 2));
console.log('✓ public/frames/manifest.json written — reload the site.');
