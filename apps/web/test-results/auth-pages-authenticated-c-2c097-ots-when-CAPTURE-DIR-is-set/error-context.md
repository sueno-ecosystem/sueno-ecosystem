# Instructions

- Following Playwright test failed.
- Explain why, be concise, respect Playwright best practices.
- Provide a snippet of code with the fix, if possible.

# Test info

- Name: auth-pages.spec.ts >> authenticated /claim and /account pages >> capture /claim and /account screenshots when CAPTURE_DIR is set
- Location: e2e/auth-pages.spec.ts:79:3

# Error details

```
Test timeout of 45000ms exceeded.
```

```
Error: page.evaluate: Test timeout of 45000ms exceeded.
```

# Page snapshot

```yaml
- generic [active] [ref=f2e1]:
  - generic [ref=f2e2]:
    - banner [ref=f2e3]:
      - link "GALENE" [ref=f2e4] [cursor=pointer]:
        - /url: /
      - navigation "Principal" [ref=f2e5]:
        - link "ES · EN" [ref=f2e6] [cursor=pointer]:
          - /url: /
        - link "Mi cuenta" [ref=f2e7] [cursor=pointer]:
          - /url: /account
    - main [ref=f2e9]:
      - heading "Hola, Ana." [level=1] [ref=f2e10]
      - generic [ref=f2e13]:
        - paragraph [ref=f2e14]: Tu membresía
        - heading "Fundadora" [level=2] [ref=f2e15]
        - paragraph [ref=f2e16]: Tu acceso empieza el día del lanzamiento y dura [N] meses. Te avisaremos por correo.
        - generic [ref=f2e17]:
          - link "Descargar en App Store" [ref=f2e18] [cursor=pointer]:
            - /url: /#v3app
          - link "Descargar en Google Play" [ref=f2e19] [cursor=pointer]:
            - /url: /#v3app
      - generic [ref=f2e21]:
        - generic [ref=f2e22]:
          - heading "Pagos y recibos" [level=2] [ref=f2e23]
          - paragraph [ref=f2e24]: Tus pagos los gestiona Stripe. Ahí ves recibos, cambias tu tarjeta o cancelas.
        - button "Gestionar pagos" [ref=f2e25] [cursor=pointer]
      - generic [ref=f2e26]:
        - heading "Mis datos" [level=2] [ref=f2e27]
        - generic [ref=f2e28]:
          - term [ref=f2e29]: Correo
          - definition [ref=f2e30]: ana@correo.com
          - term [ref=f2e31]: País
          - definition [ref=f2e32]: Estados Unidos · define precios y medios de pago
          - term [ref=f2e33]: Idioma
          - definition [ref=f2e34]:
            - button "Español" [pressed] [ref=f2e35] [cursor=pointer]
            - button "English" [ref=f2e36] [cursor=pointer]
          - term [ref=f2e37]: Correos de Galene
          - definition [ref=f2e38]:
            - switch "Recibir correos de Galene" [checked] [ref=f2e39] [cursor=pointer]
            - generic [ref=f2e42]: Sí
      - generic [ref=f2e43]:
        - heading "Privacidad" [level=2] [ref=f2e44]
        - paragraph [ref=f2e45]: Tu Diario de las 4am vive solo en tu teléfono. No lo guardamos ni podemos leerlo.
        - generic [ref=f2e46]:
          - link "Descargar mis datos" [ref=f2e47] [cursor=pointer]:
            - /url: /api/account/export
          - button "Eliminar mi cuenta" [ref=f2e48] [cursor=pointer]
      - button "Cerrar sesión" [ref=f2e50] [cursor=pointer]
  - alert [ref=f2e51]
```

# Test source

```ts
  1   | import { expect, test } from "@playwright/test";
  2   | import path from "node:path";
  3   | 
  4   | const TARGET_VIEWPORTS = [
  5   |   { name: "phone-360", width: 360, height: 800 },
  6   |   { name: "phone-390", width: 390, height: 844 },
  7   |   { name: "phone-430", width: 430, height: 932 },
  8   |   { name: "tablet-768", width: 768, height: 1024 },
  9   |   { name: "laptop-1024", width: 1024, height: 768 },
  10  |   { name: "laptop-1280", width: 1280, height: 800 },
  11  |   { name: "desktop-1440", width: 1440, height: 900 },
  12  |   { name: "desktop-1920", width: 1920, height: 1080 },
  13  |   { name: "phone-landscape", width: 844, height: 390 },
  14  | ] as const;
  15  | 
  16  | const authTestEnabled = Boolean(process.env.AUTH_TEST_COOKIE_NAME && process.env.AUTH_TEST_COOKIE_VALUE);
  17  | 
  18  | test.describe("authenticated /claim and /account pages", () => {
  19  |   test.skip(!authTestEnabled, "Run against local mock Supabase server via AUTH_TEST_* env vars");
  20  | 
  21  |   test.beforeEach(async ({ context }) => {
  22  |     const name = process.env.AUTH_TEST_COOKIE_NAME!;
  23  |     const value = process.env.AUTH_TEST_COOKIE_VALUE!;
  24  |     await context.addCookies([
  25  |       {
  26  |         name,
  27  |         value,
  28  |         domain: "127.0.0.1",
  29  |         path: "/",
  30  |       },
  31  |     ]);
  32  |   });
  33  | 
  34  |   for (const pg of [
  35  |     { name: "claim", url: "/claim", expectedH1: "Te estaba esperando." },
  36  |     { name: "account", url: "/account", expectedH1: "Hola," },
  37  |   ]) {
  38  |     for (const vp of TARGET_VIEWPORTS) {
  39  |       test(`${pg.name}: no horizontal overflow at ${vp.name} (${vp.width}x${vp.height})`, async ({
  40  |         page,
  41  |       }) => {
  42  |         await page.setViewportSize({ width: vp.width, height: vp.height });
  43  |         await page.goto(pg.url, { waitUntil: "load" });
  44  |         await page.evaluate(async () => {
  45  |           await document.fonts.ready;
  46  |         });
  47  | 
  48  |         const metrics = await page.evaluate(() => ({
  49  |           scrollWidth: document.documentElement.scrollWidth,
  50  |           innerWidth: window.innerWidth,
  51  |           h1: document.querySelector("h1")?.textContent?.trim() ?? "",
  52  |         }));
  53  | 
  54  |         expect(metrics.scrollWidth).toBeLessThanOrEqual(metrics.innerWidth);
  55  |         expect(metrics.h1).toContain(pg.expectedH1);
  56  |       });
  57  |     }
  58  |   }
  59  | 
  60  |   test("claim action and account interactive controls work", async ({ page }) => {
  61  |     await page.setViewportSize({ width: 1440, height: 900 });
  62  |     await page.goto("/claim", { waitUntil: "load" });
  63  |     await expect(page.getByText("Preventa fundadora")).toBeVisible();
  64  |     await page.getByRole("button", { name: "Unir a mi cuenta" }).click();
  65  |     await expect(page.getByRole("heading", { name: "Tu lugar está unido a tu cuenta." })).toBeVisible();
  66  | 
  67  |     await page.goto("/account", { waitUntil: "load" });
  68  |     const switchBtn = page.getByRole("switch", { name: "Recibir correos de Galene" });
  69  |     await expect(switchBtn).toHaveAttribute("aria-checked", "true");
  70  |     await switchBtn.click();
  71  |     await expect(switchBtn).toHaveAttribute("aria-checked", "false");
  72  | 
  73  |     await page.getByRole("button", { name: "Eliminar mi cuenta" }).click();
  74  |     await expect(page.getByRole("button", { name: "Eliminar definitivamente" })).toBeVisible();
  75  |     await page.getByRole("button", { name: "Cancelar" }).click();
  76  |     await expect(page.getByRole("button", { name: "Eliminar definitivamente" })).toHaveCount(0);
  77  |   });
  78  | 
  79  |   test("capture /claim and /account screenshots when CAPTURE_DIR is set", async ({ page }) => {
  80  |     const captureDir = process.env.CAPTURE_DIR;
  81  |     test.skip(!captureDir, "Set CAPTURE_DIR to write PNG screenshots");
  82  |     if (!captureDir) return;
  83  | 
  84  |     for (const pg of [
  85  |       { name: "claim", url: "/claim" },
  86  |       { name: "account", url: "/account" },
  87  |     ]) {
  88  |       for (const vp of [
  89  |         { width: 390, height: 844 },
  90  |         { width: 1440, height: 900 },
  91  |       ]) {
  92  |         await page.setViewportSize(vp);
  93  |         await page.goto(pg.url, { waitUntil: "load" });
> 94  |         await page.evaluate(async () => {
      |                    ^ Error: page.evaluate: Test timeout of 45000ms exceeded.
  95  |           const imgs = Array.from(document.querySelectorAll("img"));
  96  |           await Promise.all(
  97  |             imgs.map((img) => (img.complete ? Promise.resolve() : img.decode().catch(() => {})))
  98  |           );
  99  |           await document.fonts.ready;
  100 |         });
  101 | 
  102 |         await page.screenshot({
  103 |           path: path.join(captureDir, `${pg.name}-${vp.width}.png`),
  104 |           fullPage: true,
  105 |         });
  106 |       }
  107 |     }
  108 |   });
  109 | });
  110 | 
```