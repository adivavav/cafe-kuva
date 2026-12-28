const { chromium, webkit, firefox } = require("@playwright/test");
const assert = require("node:assert/strict");

const origin = "http://127.0.0.1:3216";

(async () => {
  const kind = process.argv[2] || "chromium";
  const type = { chromium, webkit, firefox }[kind];
  const token = "fixture";
  const browser = await type.launch(
    kind === "chromium"
      ? { channel: "chrome", headless: true }
      : { headless: true },
  );
  try {
    const page = await browser.newPage({
      viewport: { width: 320, height: 690 },
      deviceScaleFactor: 2,
      ...(kind === "firefox" ? {} : { isMobile: true, hasTouch: true }),
    });
    const errors = [],
      missingImages = [];
    page.on("pageerror", (error) => errors.push(error.message));
    page.on("response", (r) => {
      if (r.request().resourceType() === "image" && r.status() >= 400)
        missingImages.push(r.url());
    });
    await require("./isolate.cjs")(page);
    page.setDefaultTimeout(25000);
    await page.addInitScript(() => {
      const getItem = Storage.prototype.getItem;
      Storage.prototype.getItem = function (key) {
        if (this === sessionStorage && key.startsWith("sip"))
          throw new Error("Storage blocked");
        return getItem.call(this, key);
      };
    });
    let requestPayload;
    await page.route("**/api/orders", (r) => {
      requestPayload = r.request().postDataJSON();
      return r.fulfill({
        json: {
          id: 999,
          total: requestPayload.total,
          status: "Menunggu pembayaran",
          receipt: "demo-order",
        },
      });
    });
    await page.route("**/api/status", (r) =>
      r.fulfill({ json: { id: 999, total: 37000, status: "Batal" } }),
    );
    await page.goto(origin + "/#table=1&token=" + encodeURIComponent(token));
    const heading = page.locator(".customerMenu h1");
    await heading.getByText("Strawberry", { exact: false }).count();
    await page.getByText("Meja 1", { exact: true }).waitFor();
    const width = async (value) =>
      assert.equal(
        await page.evaluate(() => document.documentElement.scrollWidth),
        value,
      );
    await width(320);
    await page.locator(".hero .baseFood").evaluate((img) => img.decode());
    assert.match(
      await page.locator(".hero .baseFood").evaluate((img) => img.currentSrc),
      /\/menu-360\//,
    );

    await page.getByRole("button", { name: "Berikutnya", exact: true }).click();
    await heading.filter({ hasText: "Escape" }).waitFor();
    await page.getByRole("button", { name: "Sebelumnya", exact: true }).click();
    await heading.filter({ hasText: "Crush" }).waitFor();
    if (kind === "chromium") {
      const c = await page.context().newCDPSession(page);
      const swipe = async (dx, dy) => {
        const { x, y, width, height } = await page
          .locator(".scene:not(.outgoing)")
          .boundingBox();
        for (let j = 0; j <= 8; j++)
          await c.send("Input.dispatchTouchEvent", {
            type: j ? "touchMove" : "touchStart",
            touchPoints: [
              {
                x: x + width * 0.5 + (dx * j) / 8,
                y: y + height * 0.6 + (dy * j) / 8,
              },
            ],
          });
        await c.send("Input.dispatchTouchEvent", {
          type: "touchEnd",
          touchPoints: [],
        });
      };
      await swipe(-100, 0);
      await heading.filter({ hasText: "Escape" }).waitFor();
      await swipe(100, 0);
      await heading.filter({ hasText: "Crush" }).waitFor();
      await swipe(0, -100);
      await page.waitForFunction(() => window.scrollY > 0);
      await heading.filter({ hasText: "Crush" }).waitFor();
    }
    await page
      .getByRole("button", { name: "Pencuci Mulut", exact: true })
      .click();
    assert.equal(await page.locator(".hero .dishVariant").count(), 0);
    await page.getByRole("button", { name: /Es krim vanila/ }).click();
    const variant = page.locator(".hero .dishVariant");
    await variant.waitFor();
    await variant.evaluate((img) => img.decode());
    assert.ok((await variant.getAttribute("src")).endsWith("/dish12.webp"));
    await page.getByRole("button", { name: /Tambah.*Rp37\.000/ }).click();
    const cart = page.getByRole("dialog", { name: "Keranjang" });
    await cart.getByText(/Es krim vanila/).waitFor();
    await cart.getByRole("button", { name: /Pesan.*Rp37\.000/ }).click();
    await page
      .getByRole("dialog", { name: "Status pesanan" })
      .getByText(/#999/)
      .waitFor();
    const statusDialog = page.getByRole("dialog", { name: "Status pesanan" });
    await statusDialog.getByText("Menunggu pembayaran").waitFor();
    await page.evaluate(() =>
      document.dispatchEvent(new Event("visibilitychange")),
    );
    await statusDialog.getByText("Pesanan dibatalkan").waitFor();
    assert.equal(await statusDialog.getByText(/Bayar di kasir/).count(), 0);
    assert.equal(requestPayload.table, 1);
    assert.equal(requestPayload.token, token);
    assert.equal(requestPayload.items[0].options.Tambahan, "Es krim vanila");
    await page
      .getByRole("dialog")
      .getByRole("button", { name: "Tutup" })
      .click();
    for (const [w, h] of [
      [390, 844],
      [667, 375],
      [768, 960],
      [1024, 768],
      [1440, 900],
    ]) {
      await page.setViewportSize({ width: w, height: h });
      await width(w);
    }
    await page.emulateMedia({ reducedMotion: "reduce" });
    await page.locator(".customerMenu[data-quiet=true]").waitFor();
    await page.getByRole("button", { name: "Berikutnya", exact: true }).click();
    await heading.filter({ hasText: "Cheesecake" }).waitFor();
    assert.equal(await page.locator(".outgoing").count(), 0);
    assert.deepEqual(errors, []);
    assert.deepEqual(missingImages, []);
    console.log(
      kind +
        ": QR table fixture, Laravel catalog, menu/cart flows, responsive widths, images and reduced motion passed",
    );
  } finally {
    await browser.close();
  }
})().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
