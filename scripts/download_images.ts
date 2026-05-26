import fs from 'fs';
import path from 'path';

async function download(url: string, filename: string) {
  const res = await fetch(url);
  const buffer = await res.arrayBuffer();
  fs.mkdirSync(path.dirname(filename), { recursive: true });
  fs.writeFileSync(filename, Buffer.from(buffer));
  console.log(`Downloaded ${filename}`);
}

async function run() {
  await download("https://images.unsplash.com/photo-1537565266751-34ddb44e0586?auto=format&fit=crop&q=80&w=800", "public/fallback/camping.jpg");
  await download("https://images.unsplash.com/photo-1523987355523-c7b5b0dd90a7?auto=format&fit=crop&q=80&w=800", "public/fallback/stallplats.jpg");
  await download("https://images.unsplash.com/photo-1544551763-46a013bb70d5?auto=format&fit=crop&q=80&w=800", "public/fallback/gasthamn.jpg");
}
run();
