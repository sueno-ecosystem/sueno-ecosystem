import { expect, test } from "@playwright/test";
import path from "node:path";

const TARGET_VIEWPORTS = [
  { name: "phone-360", width: 360, height: 800 },
  { name: "phone-390", width: 390, height: 844 },
  { name: "phone-430", width: 430, height: 932 },
  { name: "tablet-768", width: 768, height: 1024 },
  { name: "laptop-1024", width: 1024, height: 768 },
  { name: "laptop-1280", width: 1280, height: 800 },
  { name: "desktop-1440", width: 1440, height: 900 },
  { name: "desktop-1920", width: 1920, height: 1080 },
  { name: "phone-landscape", width: 844, height: 390 },
] as const;

const STATIC_PAGES = [
  { name: "not-found", url: "/esta-pagina-no-existe", expectedH1: "Esta página se perdió en la noche." },
  { name: "thanks", url: "/thanks", expectedH1: "Ya eres fundadora." },
  { name: "privacy", url: "/privacy", expectedH1: "Privacidad" },
] as const;

for (const pg of STATIC_PAGES) {
  for (const vp of TARGET_VIEWPORTS) {
    test(`${pg.name}: no horizontal overflow at ${vp.name} (${vp.width}x${vp.height})`, async ({
      page,
    }) => {
      await page.setViewportSize({ width: vp.width, height: vp.height });
      await page.goto(pg.url, { waitUntil: "load" });
      await page.evaluate(async () => {
        const imgs = Array.from(document.querySelectorAll("img"));
        await Promise.all(
          imgs.map((img) => (img.complete ? Promise.resolve() : img.decode().catch(() => {})))
        );
        await document.fonts.ready;
      });

      const metrics = await page.evaluate(() => ({
        scrollWidth: document.documentElement.scrollWidth,
        innerWidth: window.innerWidth,
        h1: document.querySelector("h1")?.textContent?.trim() ?? "",
      }));

      expect(metrics.scrollWidth).toBeLessThanOrEqual(metrics.innerWidth);
      expect(metrics.h1).toContain(pg.expectedH1);
    });
  }
}

test("capture static pages screenshots when CAPTURE_DIR is set", async ({ page }) => {
  const captureDir = process.env.CAPTURE_DIR;
  test.skip(!captureDir, "Set CAPTURE_DIR to write PNG screenshots");
  if (!captureDir) return;

  for (const pg of STATIC_PAGES) {
    for (const vp of [
      { width: 390, height: 844 },
      { width: 1440, height: 900 },
    ]) {
      await page.setViewportSize(vp);
      await page.goto(pg.url, { waitUntil: "load" });
      await page.evaluate(async () => {
        const imgs = Array.from(document.querySelectorAll("img"));
        await Promise.all(
          imgs.map((img) => (img.complete ? Promise.resolve() : img.decode().catch(() => {})))
        );
        await document.fonts.ready;
      });

      await page.screenshot({
        path: path.join(captureDir, `${pg.name}-${vp.width}.png`),
        fullPage: true,
      });
    }
  }
});
