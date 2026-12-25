// Draws the round world-map icon and writes the PNG/SVG files in public/.
// Run once with: node scripts/make-icons.mjs   (only needed if you change the icon)
import { geoOrthographic, geoPath, geoGraticule10 } from "d3-geo";
import { feature } from "topojson-client";
import { readFileSync, writeFileSync } from "node:fs";
import sharp from "sharp";

const topo = JSON.parse(readFileSync("node_modules/world-atlas/land-110m.json", "utf8"));
const land = feature(topo, topo.objects.land);
const S = 512;
const R = 168; // globe radius, kept inside the safe zone so round and square crops both look right
const projection = geoOrthographic().rotate([-18, -15]).translate([S / 2, S / 2]).scale(R).clipAngle(90).precision(0.3);
const path = geoPath(projection).digits(1);
const sphere = path({ type: "Sphere" });

const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${S} ${S}" width="${S}" height="${S}">
  <defs>
    <radialGradient id="o" cx="38%" cy="32%" r="75%"><stop offset="0" stop-color="#1f45b5"/><stop offset="1" stop-color="#08164f"/></radialGradient>
    <clipPath id="c"><path d="${sphere}"/></clipPath>
  </defs>
  <rect width="${S}" height="${S}" fill="#0b1f5e"/>
  <path d="${sphere}" fill="url(#o)"/>
  <g clip-path="url(#c)">
    <path d="${path(geoGraticule10())}" fill="none" stroke="#ffffff" stroke-opacity=".12" stroke-width="2"/>
    <path d="${path(land)}" fill="#4b78ee" stroke="#ffffff" stroke-opacity=".35" stroke-width="1.5"/>
  </g>
  <path d="${sphere}" fill="none" stroke="#ffc400" stroke-width="9"/>
</svg>`;

writeFileSync("public/icons/icon.svg", svg);
writeFileSync("public/favicon.svg", svg);
for (const [file, size] of [["icon-192.png", 192], ["icon-512.png", 512], ["apple-touch-icon.png", 180]]) {
  await sharp(Buffer.from(svg)).resize(size, size).png().toFile(file === "apple-touch-icon.png" ? `public/${file}` : `public/icons/${file}`);
}
console.log("icons written");
