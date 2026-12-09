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
  test(`no horizontal overflow and clean v3 layout at ${vp.name} (${vp.width}x${vp.height})`, async ({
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
      const arcPath = document.getElementById("arcTextPath");
      const arcD = arcPath?.getAttribute("d") ?? "";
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
        arcD,
      };
    });

    expect(endMetrics.scrollWidth).toBeLessThanOrEqual(endMetrics.innerWidth);
    expect(endMetrics.h1Text.length).toBeGreaterThan(10);
    expect(endMetrics.h1Opacity).toBeGreaterThan(0.95);
    expect(endMetrics.ringNaturalWidth).toBeGreaterThan(0);
    expect(endMetrics.arcD.length).toBeGreaterThan(20);

    if (vp.checkRingClearance) {
      expect(endMetrics.titleBottom).toBeLessThan(endMetrics.ringTop + 4);
      expect(endMetrics.ringLeft).toBeGreaterThanOrEqual(-2);
      expect(endMetrics.ringRight).toBeLessThanOrEqual(vp.width + 2);
      for (const j of endMetrics.joints) {
        expect(j.left).toBeGreaterThanOrEqual(-4);
        expect(j.right).toBeLessThanOrEqual(vp.width + 4);
      }
    }

    // Scroll to bottom and check overflow + stage label collisions + waitlist input size
    await page.evaluate(() => window.scrollTo(0, document.body.scrollHeight));
    await page.clock.runFor(200);

    const bottomChecks = await page.evaluate(() => {
      const stages = Array.from(document.querySelectorAll<HTMLElement>(".v3-stage-label")).map(
        (el) => {
          const r = el.getBoundingClientRect();
          return {
            text: el.textContent?.trim() ?? "",
            left: r.left,
            right: r.right,
            top: r.top,
            bottom: r.bottom,
          };
        }
      );

      let overlap: string | null = null;
      for (let i = 0; i < stages.length; i++) {
        for (let j = i + 1; j < stages.length; j++) {
          const a = stages[i];
          const b = stages[j];
          const xOverlap = a.left < b.right - 1 && a.right > b.left + 1;
          const yOverlap = a.top < b.bottom - 1 && a.bottom > b.top + 1;
          if (xOverlap && yOverlap) {
            overlap = `${a.text} overlaps ${b.text}`;
          }
        }
      }

      const wlInput = document.getElementById("v3wl");
      const wlFontSize = wlInput ? Number.parseFloat(getComputedStyle(wlInput).fontSize) : 0;

      return {
        scrollWidth: document.documentElement.scrollWidth,
        innerWidth: window.innerWidth,
        stageCount: stages.length,
        overlap,
        wlFontSize,
      };
    });

    expect(bottomChecks.scrollWidth).toBeLessThanOrEqual(bottomChecks.innerWidth);
    expect(bottomChecks.stageCount).toBe(5);
    expect(bottomChecks.overlap).toBeNull();
    expect(bottomChecks.wlFontSize).toBeGreaterThanOrEqual(16);
  });
}

test("interactive toggles and FAQ work on desktop and mobile", async ({ page }) => {
  for (const width of [1440, 390]) {
    await page.setViewportSize({ width, height: 844 });
    await page.goto("/", { waitUntil: "networkidle" });

    // 1. Nights toggle: Sin calma / Con Galene
    const nightsSec = page.locator('[data-section="nights"]');
    await nightsSec.scrollIntoViewIfNeeded();
    const sinCalma = nightsSec.getByRole("button", { name: "Sin calma" });
    const conGalene = nightsSec.getByRole("button", { name: "Con Galene" });
    const lifeBox = nightsSec.locator(".v3-life");

    await conGalene.click();
    await expect(conGalene).toHaveAttribute("aria-pressed", "true");
    await expect(sinCalma).toHaveAttribute("aria-pressed", "false");
    await expect(lifeBox).toHaveClass(/bridged/);

    await sinCalma.click();
    await expect(sinCalma).toHaveAttribute("aria-pressed", "true");
    await expect(conGalene).toHaveAttribute("aria-pressed", "false");
    await expect(lifeBox).not.toHaveClass(/bridged/);

    // 2. Offer US / CO toggle
    const offerSec = page.locator('[data-section="offer"]');
    await offerSec.scrollIntoViewIfNeeded();
    const usBtn = offerSec.getByRole("button", { name: "EE. UU. · USD" });
    const coBtn = offerSec.getByRole("button", { name: "Colombia · COP" });

    await expect(usBtn).toHaveAttribute("aria-pressed", "true");
    await expect(offerSec.getByText("[$__]").first()).toBeVisible();

    await coBtn.click();
    await expect(coBtn).toHaveAttribute("aria-pressed", "true");
    await expect(usBtn).toHaveAttribute("aria-pressed", "false");
    await expect(offerSec.getByText("[$__ COP]").first()).toBeVisible();

    // 3. FAQ accordion opens
    const faqSec = page.locator('[data-section="faq"]');
    await faqSec.scrollIntoViewIfNeeded();
    const firstFaq = faqSec.locator("details").first();
    await firstFaq.locator("summary").click();
    await expect(firstFaq).toHaveAttribute("open", "");
  }
});

const CAPTURE_WIDTHS = [
  { width: 390, height: 844 },
  { width: 768, height: 1024 },
  { width: 1440, height: 900 },
] as const;

test("capture full-page v3 screenshots when CAPTURE_DIR is set", async ({ page }) => {
  const captureDir = process.env.CAPTURE_DIR;
  test.skip(!captureDir, "Set CAPTURE_DIR to write full-page PNG screenshots");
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

    // Advance hero to final assembled state
    await page.clock.runFor(13_500);

    // Reveal Generations and wait for all 3 staggered cards + lineage line to finish CSS animations
    await page.locator('[data-section="generations"]').scrollIntoViewIfNeeded();
    await page.waitForFunction(() => {
      const cards = document.querySelectorAll<HTMLElement>(".v3-gen-card");
      if (cards.length < 3) return false;
      return Number.parseFloat(getComputedStyle(cards[2]).opacity) > 0.98;
    });

    // Reveal Nights, trigger 1600ms auto-bridge timer, and wait for gold arcs + caption transition
    await page.locator('[data-section="nights"]').scrollIntoViewIfNeeded();
    await page.clock.runFor(2_000);
    await page.waitForFunction(() => {
      const lifeYes = document.querySelector<HTMLElement>(".lifeYes");
      return lifeYes ? Number.parseFloat(getComputedStyle(lifeYes).opacity) > 0.98 : false;
    });

    // Center Section 2 in viewport so the sentence sits cleanly on the crown (~50%)
    await page.evaluate(() => {
      const sec = document.querySelector<HTMLElement>("[data-arc-text]");
      if (sec) {
        const rect = sec.getBoundingClientRect();
        const targetY = window.scrollY + rect.top - (window.innerHeight - rect.height) / 2;
        window.scrollTo(0, Math.max(0, targetY));
      }
    });
    await page.waitForTimeout(50);
    await page.clock.runFor(3_000);
    await page.waitForTimeout(150);

    await page.screenshot({
      path: path.join(captureDir, `landing-v3-${vp.width}-full.png`),
      fullPage: true,
    });

    if (vp.width === 390 || vp.width === 1440) {
      const footer = page.locator('[data-section="footer"]');
      await footer.scrollIntoViewIfNeeded();
      await page.waitForTimeout(100);
      await footer.screenshot({
        path: path.join(captureDir, `footer-${vp.width}.png`),
      });
    }
  }
});
