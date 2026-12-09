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

const PUBLIC_PAGES = [
  { name: "not-found", url: "/esta-pagina-no-existe", expectedH1: "Esta página se perdió en la noche." },
  { name: "thanks", url: "/thanks", expectedH1: "Ya eres fundadora." },
  { name: "privacy", url: "/privacy", expectedH1: "Privacidad" },
  { name: "join", url: "/join", expectedH1: "Entra a Galene." },
] as const;

for (const pg of PUBLIC_PAGES) {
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

test("unauthenticated /claim and /account redirect to /join with private no-store", async ({
  request,
}) => {
  for (const route of ["/claim", "/account"]) {
    const res = await request.get(route, { maxRedirects: 0 });
    expect(res.status()).toBe(307);
    expect(res.headers()["location"]).toContain(`/join?next=${route}`);
    expect(res.headers()["cache-control"]).toContain("no-store");
  }
});

test("/join renders official Apple and Google icons without dashed slots", async ({
  page,
}) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto("/join", { waitUntil: "load" });

  const appleBtn = page.getByRole("button", { name: "Continuar con Apple" });
  const googleBtn = page.getByRole("button", { name: "Continuar con Google" });
  await expect(appleBtn).toBeVisible();
  await expect(googleBtn).toBeVisible();
  await expect(appleBtn.locator("svg")).toHaveCount(1);
  await expect(googleBtn.locator("svg")).toHaveCount(1);
});

test("capture static and /join screenshots when CAPTURE_DIR is set", async ({ page }) => {
  const captureDir = process.env.CAPTURE_DIR;
  test.skip(!captureDir, "Set CAPTURE_DIR to write PNG screenshots");
  if (!captureDir) return;

  for (const pg of PUBLIC_PAGES) {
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

      if (pg.name === "join" && vp.width === 1440) {
        // Wait for small hero intro animation (~3.6s + 1.2s) to reveal ring + quote
        await page.waitForFunction(() => {
          const q = document.querySelector<HTMLElement>(".jx-quote");
          return q ? Number.parseFloat(getComputedStyle(q).opacity) > 0.95 : false;
        });
      }

      await page.screenshot({
        path: path.join(captureDir, `${pg.name}-${vp.width}.png`),
        fullPage: true,
      });
    }
  }
});
