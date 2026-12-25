import { useEffect, useRef } from "react";
import { createPortal } from "react-dom";
import { createScene, type SceneVariant } from "../lib/scene";

/**
 * Full-screen animated background that sits behind the page (see .backdrop in index.css).
 * hero = welcome screen, dim = sign-in and done, calm = quiet motion behind the writing pages.
 */
export function Backdrop({ variant }: { variant: SceneVariant }) {
  const ref = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const cv = ref.current;
    const ctx = cv?.getContext("2d");
    if (!cv || !ctx) return;
    const reduce = window.matchMedia?.("(prefers-reduced-motion: reduce)").matches ?? false;
    const scene = createScene(ctx, variant);
    const maxDpr = variant === "hero" ? 2 : 1.5;
    const interval = variant === "calm" ? 1000 / 30 : 0;
    let raf = 0;
    let last = 0;

    function size() {
      if (!cv || !ctx) return;
      const w = window.innerWidth;
      const h = window.innerHeight;
      const dpr = Math.min(window.devicePixelRatio || 1, maxDpr);
      cv.width = Math.round(w * dpr);
      cv.height = Math.round(h * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      scene.resize(w, h, dpr);
      scene.draw(performance.now());
    }
    function tick(t: number) {
      raf = requestAnimationFrame(tick);
      if (interval && t - last < interval) return;
      last = t;
      scene.draw(t);
    }

    size();
    window.addEventListener("resize", size);
    if (!reduce) raf = requestAnimationFrame(tick);
    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener("resize", size);
    };
  }, [variant]);

  // Rendered straight into <body> so no page element can place it above the content.
  return createPortal(<canvas ref={ref} className="backdrop" aria-hidden="true" />, document.body);
}
