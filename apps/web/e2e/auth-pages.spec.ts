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

const authTestEnabled = Boolean(process.env.AUTH_TEST_COOKIE_NAME && process.env.AUTH_TEST_COOKIE_VALUE);

test.describe("authenticated /claim and /account pages", () => {
  test.skip(!authTestEnabled, "Run against local mock Supabase server via AUTH_TEST_* env vars");

  test.beforeEach(async ({ context }) => {
    const name = process.env.AUTH_TEST_COOKIE_NAME!;
    const value = process.env.AUTH_TEST_COOKIE_VALUE!;
    await context.addCookies([
      {
        name,
        value,
        domain: "127.0.0.1",
        path: "/",
      },
    ]);
  });

  for (const pg of [
    { name: "claim", url: "/claim", expectedH1: "Te estaba esperando." },
    { name: "account", url: "/account", expectedH1: "Hola," },
  ]) {
    for (const vp of TARGET_VIEWPORTS) {
      test(`${pg.name}: no horizontal overflow at ${vp.name} (${vp.width}x${vp.height})`, async ({
        page,
      }) => {
        await page.setViewportSize({ width: vp.width, height: vp.height });
        await page.goto(pg.url, { waitUntil: "load" });
        await page.evaluate(async () => {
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

  test("claim action and account interactive controls work", async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto("/claim", { waitUntil: "load" });
    await expect(page.getByText("Preventa fundadora")).toBeVisible();
    await page.getByRole("button", { name: "Unir a mi cuenta" }).click();
    await expect(page.getByRole("heading", { name: "Tu lugar está unido a tu cuenta." })).toBeVisible();

    await page.goto("/account", { waitUntil: "load" });
    const switchBtn = page.getByRole("switch", { name: "Recibir correos de Galene" });
    await expect(switchBtn).toHaveAttribute("aria-checked", "true");
    await switchBtn.click();
    await expect(switchBtn).toHaveAttribute("aria-checked", "false");

    await page.getByRole("button", { name: "Eliminar mi cuenta" }).click();
    await expect(page.getByRole("button", { name: "Eliminar definitivamente" })).toBeVisible();
    await page.getByRole("button", { name: "Cancelar" }).click();
    await expect(page.getByRole("button", { name: "Eliminar definitivamente" })).toHaveCount(0);
  });

  test("capture /claim and /account screenshots when CAPTURE_DIR is set", async ({ page }) => {
    const captureDir = process.env.CAPTURE_DIR;
    test.skip(!captureDir, "Set CAPTURE_DIR to write PNG screenshots");
    if (!captureDir) return;

    for (const pg of [
      { name: "claim", url: "/claim" },
      { name: "account", url: "/account" },
    ]) {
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
});
