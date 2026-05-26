// Genererar Android-launcher-ikoner från public/icons/icon.svg och icon-maskable.svg
// Kräver: npm install --no-save sharp
//
// Output:
//   android/app/src/main/res/mipmap-mdpi/ic_launcher.png       (48)
//   android/app/src/main/res/mipmap-hdpi/ic_launcher.png       (72)
//   android/app/src/main/res/mipmap-xhdpi/ic_launcher.png      (96)
//   android/app/src/main/res/mipmap-xxhdpi/ic_launcher.png     (144)
//   android/app/src/main/res/mipmap-xxxhdpi/ic_launcher.png    (192)
//   + ic_launcher_round.png (samma storlek, rund mask)
//   + ic_launcher_foreground.png (432, för adaptive icon, från maskable SVG)
//   + Play Store-ikon: android/app/src/main/play_store_512.png (512)

import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const projectRoot = path.resolve(__dirname, '..');
const ICON_SVG = path.join(projectRoot, 'public', 'icons', 'icon.svg');
const ICON_MASKABLE_SVG = path.join(projectRoot, 'public', 'icons', 'icon-maskable.svg');
const ANDROID_RES = path.join(projectRoot, 'android', 'app', 'src', 'main', 'res');

const DENSITIES = [
  { dir: 'mipmap-mdpi', size: 48 },
  { dir: 'mipmap-hdpi', size: 72 },
  { dir: 'mipmap-xhdpi', size: 96 },
  { dir: 'mipmap-xxhdpi', size: 144 },
  { dir: 'mipmap-xxxhdpi', size: 192 },
];

let sharp;
try {
  sharp = (await import('sharp')).default;
} catch {
  console.error('\n❌ Behöver "sharp". Installera engång:');
  console.error('   npm install --no-save sharp\n');
  process.exit(1);
}

try {
  await fs.access(ANDROID_RES);
} catch {
  console.error(`❌ ${ANDROID_RES} saknas. Kör först:`);
  console.error('   npm run android:add');
  process.exit(1);
}

const svg = await fs.readFile(ICON_SVG);
const svgMaskable = await fs.readFile(ICON_MASKABLE_SVG);

for (const { dir, size } of DENSITIES) {
  const outDir = path.join(ANDROID_RES, dir);
  await fs.mkdir(outDir, { recursive: true });
  await sharp(svg, { density: 384 }).resize(size, size).png().toFile(path.join(outDir, 'ic_launcher.png'));
  await sharp(svg, { density: 384 }).resize(size, size).png().toFile(path.join(outDir, 'ic_launcher_round.png'));
  await sharp(svgMaskable, { density: 384 }).resize(Math.round(size * 2.25), Math.round(size * 2.25)).png().toFile(path.join(outDir, 'ic_launcher_foreground.png'));
  console.log(`  ✓ ${dir}/ic_launcher{,_round,_foreground}.png`);
}

// Play Store kräver 512x512 ikon
const playStoreOut = path.join(projectRoot, 'android', 'app', 'src', 'main', 'play_store_512.png');
await sharp(svg, { density: 512 }).resize(512, 512).png().toFile(playStoreOut);
console.log(`  ✓ play_store_512.png`);

console.log('\n✅ Ikoner genererade. Kör "npx cap sync android" för att synka.\n');
