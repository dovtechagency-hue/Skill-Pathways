// Draws sample frames of the animated background to PNG files, to check how it looks without a browser.
import { build } from "esbuild";
import { createCanvas } from "@napi-rs/canvas";
import { writeFileSync } from "node:fs";

await build({ entryPoints: ["src/lib/scene.ts"], bundle: true, format: "esm", outfile: "/tmp/scene.mjs", platform: "node", loader: { ".json": "json" }, logLevel: "error" });
const { createScene } = await import("/tmp/scene.mjs");

const jobs = [
  ["hero-phone", "hero", 390, 800, [0, 9000]],
  ["hero-desktop", "hero", 1280, 720, [4000]],
  ["dim-phone", "dim", 390, 800, [3000]],
  ["calm-phone", "calm", 390, 800, [5000]],
];
for (const [name, variant, w, h, times] of jobs) {
  for (const t of times) {
    const cv = createCanvas(w, h);
    const ctx = cv.getContext("2d");
    if (variant === "calm") { ctx.fillStyle = "#f5f6fa"; ctx.fillRect(0, 0, w, h); }
    const scene = createScene(ctx, variant);
    scene.resize(w, h, 1);
    scene.draw(t);
    writeFileSync(`/tmp/frames/${name}-${t}.png`, cv.toBuffer("image/png"));
  }
}
console.log("frames written");
