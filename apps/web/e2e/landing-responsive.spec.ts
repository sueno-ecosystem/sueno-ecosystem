import { expect, test } from "@playwright/test";
import path from "node:path";

const TARGET_VIEWPORTS = [
  { name: "phone-360", width: 360, height: 800, checkRingClearance: true },
  { name: "phone-390", width: 390, height: 844, checkRingClearance: true },
  { name: "phone-430", width: 430, height: 932, checkRingClearance: true },
  { name: "tablet-768", width: 768, height: 1024, checkRingClearance: true },
  { name: "laptop-1024", width: 1024, height: 768, checkRingClearance: false },
  { name: "laptop-1280", width: 1280, height: 800, checkRingClearance: false },
  { name: "desktop-1440", width: 1440, height: 900, checkRingClearance: false },
  { name: "desktop-1920", width: 1920, height: 1080, checkRingClearance: false },
  { name: "phone-landscape", width: 844, height: 390, checkRingClearance: false },
] as const;

for (const vp of TARGET_VIEWPORTS) {
  test(`no horizontal overflow and clean hero layout at ${vp.name} (${vp.width}x${vp.height})`, async ({
    page,
  }) => {
    await page.setViewportSize({ width: vp.width, height: vp.height });
    await page.clock.install();
    await page.goto("/", { waitUntil: "networkidle" });
    await page.evaluate(async () => {
      const img = document.querySelector<HTMLImageElement>(".hb-ring");
      if (img && !img.complete) {
        await img.decode().catch(() => {});
      }
      await document.fonts.ready;
    });
    await page.clock.runFor(200);

    const startOverflow = await page.evaluate(() => ({
      scrollWidth: document.documentElement.scrollWidth,
      innerWidth: window.innerWidth,
    }));
    expect(startOverflow.scrollWidth).toBeLessThanOrEqual(startOverflow.innerWidth);

    await page.clock.runFor(13_500);
    await page.waitForTimeout(50);

    const endMetrics = await page.evaluate(() => {
      const h1 = document.querySelector<HTMLElement>(".hb-title h1");
      const titleBox = document.querySelector<HTMLElement>(".hb-title")?.getBoundingClientRect();
      const ring = document.querySelector<HTMLImageElement>(".hb-ring");
      const ringBox = ring?.getBoundingClientRect();
      const joints = Array.from(document.querySelectorAll<HTMLElement>(".hb-joint")).map((j) =>
        j.getBoundingClientRect()
      );
      return {
        scrollWidth: document.documentElement.scrollWidth,
        innerWidth: window.innerWidth,
        h1Text: h1?.textContent?.trim() ?? "",
        h1Opacity: h1 ? Number.parseFloat(getComputedStyle(h1).opacity) : 0,
        ringNaturalWidth: ring?.naturalWidth ?? 0,
        titleBottom: titleBox?.bottom ?? 0,
        ringTop: ringBox?.top ?? 0,
        ringLeft: ringBox?.left ?? 0,
        ringRight: ringBox?.right ?? 0,
        joints,
      };
    });

    expect(endMetrics.scrollWidth).toBeLessThanOrEqual(endMetrics.innerWidth);
    expect(endMetrics.h1Text.length).toBeGreaterThan(10);
    expect(endMetrics.h1Opacity).toBeGreaterThan(0.95);
    expect(endMetrics.ringNaturalWidth).toBeGreaterThan(0);

    if (vp.checkRingClearance) {
      expect(endMetrics.titleBottom).toBeLessThan(endMetrics.ringTop + 4);
      expect(endMetrics.ringLeft).toBeGreaterThanOrEqual(-2);
      expect(endMetrics.ringRight).toBeLessThanOrEqual(vp.width + 2);
      for (const j of endMetrics.joints) {
        expect(j.left).toBeGreaterThanOrEqual(-4);
        expect(j.right).toBeLessThanOrEqual(vp.width + 4);
      }
    }
  });
}

const CAPTURE_WIDTHS = [
  { width: 390, height: 844 },
  { width: 768, height: 1024 },
  { width: 1440, height: 900 },
] as const;

test("capture checkpoint 1 hero screenshots when CAPTURE_DIR is set", async ({ page }) => {
  const captureDir = process.env.CAPTURE_DIR;
  test.skip(!captureDir, "Set CAPTURE_DIR to write checkpoint PNG screenshots");
  if (!captureDir) return;

  for (const vp of CAPTURE_WIDTHS) {
    await page.setViewportSize({ width: vp.width, height: vp.height });
    await page.clock.install();
    await page.goto("/", { waitUntil: "networkidle" });
    await page.evaluate(async () => {
      const img = document.querySelector<HTMLImageElement>(".hb-ring");
      if (img && !img.complete) {
        await img.decode().catch(() => {});
      }
      await document.fonts.ready;
    });

    // Start (kicker + left line)
    await page.clock.runFor(300);
    const heroDawnH = await page.evaluate(() => {
      const hero = document.querySelector<HTMLElement>(".hb-hs")?.offsetHeight ?? 880;
      const dawn = document.querySelector<HTMLElement>(".v3-dawn")?.offsetHeight ?? 280;
      return hero + dawn;
    });
    await page.screenshot({
      path: path.join(captureDir, `hero-${vp.width}-start.png`),
      clip: { x: 0, y: 0, width: vp.width, height: heroDawnH },
    });

    // Middle (title + mid line + ring revealing + right line drawing)
    await page.clock.runFor(5200);
    await page.screenshot({
      path: path.join(captureDir, `hero-${vp.width}-middle.png`),
      clip: { x: 0, y: 0, width: vp.width, height: heroDawnH },
    });

    // End (full assembled hero + 16 night lines + header/CTA + 280px Dawn)
    await page.clock.runFor(8000);
    await page.screenshot({
      path: path.join(captureDir, `hero-${vp.width}-end.png`),
      clip: { x: 0, y: 0, width: vp.width, height: heroDawnH },
    });
  }
});
