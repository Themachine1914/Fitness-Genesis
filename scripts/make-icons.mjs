// Genera los íconos de la web y de Android desde un SVG de design/iconos.
// Uso: node scripts/make-icons.mjs cucharon
import sharp from "sharp";
import { mkdir, readFile, writeFile } from "node:fs/promises";

const name = process.argv[2];
if (!name) throw new Error("Falta el nombre del ícono (esfera, cucharon o ff)");
const svg = await readFile(`design/iconos/${name}.svg`);
const bg = /<rect width="1024" height="1024" fill="(#[0-9a-fA-F]{6})"/.exec(svg.toString())?.[1] ?? "#d8e8df";

const png = (size) => sharp(svg, { density: 300 }).resize(size, size).png();

// Web
for (const [file, size] of [["icon-1024.png", 1024], ["icon-512.png", 512], ["icon-192.png", 192], ["apple-touch-icon.png", 180], ["favicon-32.png", 32]]) {
  await png(size).toFile(`public/${file}`);
}

// Android: ícono clásico por densidad + ícono adaptable (fondo de color, dibujo al 70 % centrado).
const res = "android/app/src/main/res";
for (const [dpi, size] of [["mdpi", 48], ["hdpi", 72], ["xhdpi", 96], ["xxhdpi", 144], ["xxxhdpi", 192]]) {
  await mkdir(`${res}/mipmap-${dpi}`, { recursive: true });
  const mask = Buffer.from(`<svg width="${size}" height="${size}"><rect width="${size}" height="${size}" rx="${size * 0.22}" fill="#fff"/></svg>`);
  await png(size).composite([{ input: mask, blend: "dest-in" }]).toFile(`${res}/mipmap-${dpi}/ic_launcher.png`);
  const fg = Math.round(size * 2.25); // 108dp de lienzo
  const art = Math.round(fg * 0.7);
  const pad = Math.round((fg - art) / 2);
  await png(art)
    .extend({ top: pad, bottom: fg - art - pad, left: pad, right: fg - art - pad, background: { r: 0, g: 0, b: 0, alpha: 0 } })
    .toFile(`${res}/mipmap-${dpi}/ic_launcher_foreground.png`);
}
await mkdir(`${res}/mipmap-anydpi-v26`, { recursive: true });
await mkdir(`${res}/values`, { recursive: true });
await writeFile(
  `${res}/mipmap-anydpi-v26/ic_launcher.xml`,
  `<?xml version="1.0" encoding="utf-8"?>
<adaptive-icon xmlns:android="http://schemas.android.com/apk/res/android">
    <background android:drawable="@color/ic_launcher_background" />
    <foreground android:drawable="@mipmap/ic_launcher_foreground" />
</adaptive-icon>
`,
);
await writeFile(
  `${res}/values/ic_launcher_background.xml`,
  `<?xml version="1.0" encoding="utf-8"?>
<resources>
    <color name="ic_launcher_background">${bg}</color>
</resources>
`,
);
console.log(`Íconos listos con "${name}" (fondo ${bg}).`);
