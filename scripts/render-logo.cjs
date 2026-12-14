// Renders apps/desktop/branding/logo.svg to PNG sizes and a multi-size ICO.
// Usage: node scripts/render-logo.cjs apps/desktop/branding/logo.svg apps/desktop/build-resources
const { Resvg } = require("@resvg/resvg-js");
const fs = require("fs");
const svg = fs.readFileSync(process.argv[2], "utf8");
const out = process.argv[3];
fs.mkdirSync(out, { recursive: true });
const sizes = [16, 24, 32, 48, 64, 128, 256, 512];
const pngs = {};
for (const s of sizes) {
  const png = new Resvg(svg, { fitTo: { mode: "width", value: s } }).render().asPng();
  pngs[s] = png;
  fs.writeFileSync(`${out}/icon-${s}.png`, png);
}
// ICO with embedded PNGs (Vista+ format)
const icoSizes = [16, 24, 32, 48, 64, 128, 256];
const header = Buffer.alloc(6); header.writeUInt16LE(0, 0); header.writeUInt16LE(1, 2); header.writeUInt16LE(icoSizes.length, 4);
const dir = Buffer.alloc(16 * icoSizes.length);
let offset = 6 + dir.length;
icoSizes.forEach((s, i) => {
  const p = pngs[s];
  dir.writeUInt8(s >= 256 ? 0 : s, i * 16); dir.writeUInt8(s >= 256 ? 0 : s, i * 16 + 1);
  dir.writeUInt8(0, i * 16 + 2); dir.writeUInt8(0, i * 16 + 3);
  dir.writeUInt16LE(1, i * 16 + 4); dir.writeUInt16LE(32, i * 16 + 6);
  dir.writeUInt32LE(p.length, i * 16 + 8); dir.writeUInt32LE(offset, i * 16 + 12);
  offset += p.length;
});
fs.writeFileSync(`${out}/icon.ico`, Buffer.concat([header, dir, ...icoSizes.map((s) => pngs[s])]));
console.log("rendered", sizes.join(","));
