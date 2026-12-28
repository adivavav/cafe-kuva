const { chromium } = require("@playwright/test");
const assert = require("node:assert/strict");

(async () => {
  const browser = await chromium.launch({ channel: "chrome", headless: true });
  try {
    const page = await browser.newPage({
      viewport: { width: 1366, height: 850 },
    });
    await require("./isolate.cjs")(page);
    page.setDefaultTimeout(25000);
    const errors = [];
    page.on("pageerror", (error) => errors.push(error.message));
    const now = new Date().toISOString().slice(0, 19).replace("T", " ");
    const base = {
      id: 1001,
      source: "counter",
      status: "Menunggu pembayaran",
      total: 34000,
      paid_at: null,
      payment_method: null,
      desk: 0,
    };
    const history = Array.from({ length: 18 }, (_, index) => ({
      ...base,
      id: base.id - index,
      ...(index
        ? { status: "Selesai", paid_at: now, payment_method: "cash" }
        : {}),
    }));
    let ingredients = [],
      recipes = [],
      stock = [];
    let status = "Diterima";
    const ticket = {
      id: 1031,
      desk: 0,
      source: "counter",
      queued_at: now,
      pager_number: 7,
      items: JSON.stringify([
        { name: "French Fries", qty: 2, options: {}, note: "Saus terpisah" },
      ]),
    };
    let patchCalls = 0,
      kitchenLoads = 0;
    await page.route("**/api/staff/orders/1001/receipt", (r) =>
      r.fulfill({
        json: {
          ...base,
          items: "[]",
          created_at: now,
          cash_received: null,
          receipt: "demo",
        },
      }),
    );
    await page.route("**/api/operations", (r) =>
      r.fulfill({ json: { history, ingredients, recipes, stock } }),
    );
    await page.route("**/api/operations/ingredient", (r) => {
      const x = r.request().postDataJSON();
      assert.deepEqual(x, { name: "Kentang", unit: "g" });
      ingredients = [{ id: 1, name: x.name, unit: x.unit, stock: 0 }];
      return r.fulfill({ json: { id: 1 } });
    });
    await page.route("**/api/operations/stock", (r) => {
      const x = r.request().postDataJSON();
      assert.equal(x.kind, "restock");
      assert.equal(x.amount, "1500");
      ingredients[0].stock = 1500;
      stock = [
        {
          id: 1,
          ingredient_id: 1,
          kind: x.kind,
          amount: 1500,
          note: x.note,
          created_at: now,
        },
      ];
      return r.fulfill({ json: { ok: true } });
    });
    await page.route("**/api/operations/recipe", (r) => {
      const x = r.request().postDataJSON();
      assert.equal(x.ingredient_id, "1");
      assert.equal(x.amount, "150");
      recipes = [
        { product_id: Number(x.product_id), ingredient_id: 1, amount: 150 },
      ];
      return r.fulfill({ json: { ok: true } });
    });
    await page.route("**/api/kitchen", (r) => {
      kitchenLoads++;
      return r.fulfill({
        json: { orders: status === "Selesai" ? [] : [{ ...ticket, status }] },
      });
    });
    await page.route("**/api/staff/1031", (r) => {
      assert.equal(r.request().method(), "PATCH");
      assert.equal(r.request().postDataJSON().status, status);
      patchCalls++;
      status = { Diterima: "Diracik", Diracik: "Siap", Siap: "Selesai" }[
        status
      ];
      return r.fulfill({ json: { ok: true } });
    });
    await page.goto("http://127.0.0.1:3216/staf?view=history", {
      waitUntil: "domcontentloaded",
    });

    await page.getByRole("heading", { name: "Riwayat", exact: true }).waitFor();
    await page.getByText("1–15 dari 18 pesanan terbaru").waitFor();
    assert.equal(await page.locator(".historyLedger tbody tr").count(), 15);
    await page.getByRole("button", { name: "Berikutnya", exact: true }).click();
    await page.getByText("16–18 dari 18 pesanan terbaru").waitFor();
    await page.getByLabel("Cari pesanan").fill("#1001");
    await page.getByRole("button", { name: "Rincian pesanan #1001" }).click();
    await page
      .getByRole("button", { name: "Lihat struk", exact: true })
      .waitFor();
    await page.getByRole("button", { name: "Bayar", exact: true }).waitFor();
    await page
      .getByRole("button", { name: "Lihat struk", exact: true })
      .click();
    await page
      .getByRole("dialog")
      .getByRole("heading", { name: "Tagihan", exact: true })
      .waitFor();
    await page
      .getByRole("dialog")
      .getByRole("button", { name: /Kembali/ })
      .click();
    await page.getByLabel("Status pembayaran").selectOption("paid");
    await page.getByText("Tidak ada pesanan yang cocok.").waitFor();
    await page.getByLabel("Cari pesanan").fill("");
    await page.getByLabel("Status pembayaran").selectOption("all");
    await page.evaluate(() => window.scrollTo(0, 0));
    await page
      .getByRole("button", { name: "Operasional", exact: true })
      .click();
    await page
      .getByRole("button", { name: "Stok & resep", exact: true })
      .click();
    await page.getByText(/Belum ada bahan/).waitFor();
    await page.getByLabel("Nama bahan", { exact: true }).fill("Kentang");
    await page
      .getByRole("button", { name: "Simpan bahan", exact: true })
      .click();
    await page.locator("select[name=ingredient_id]").selectOption("1");
    await page.getByLabel("Jumlah sesuai satuan bahan").fill("1500");
    await page.getByLabel("Catatan", { exact: true }).fill("Pembelian pagi");
    await page
      .getByRole("button", { name: "Simpan perubahan", exact: true })
      .click();
    await page.getByText("1.500 g", { exact: true }).waitFor();
    await page.getByRole("button", { name: "Resep menu", exact: true }).click();
    await page
      .locator("select[name=product_id]")
      .selectOption({ label: "French Fries" });
    await page.locator("select[name=ingredient_id]").selectOption("1");
    await page.getByLabel("Jumlah per porsi").fill("150");
    await page
      .getByRole("button", { name: "Simpan takaran", exact: true })
      .click();
    await page.getByText("150 g", { exact: true }).waitFor();

    await page
      .getByRole("button", { name: "Riwayat stok", exact: true })
      .click();
    await page.getByText("+1.500 g", { exact: true }).waitFor();
    await page.getByRole("button", { name: "Dapur", exact: true }).click();
    const initialURL = page.url();
    assert.equal(
      await page
        .getByRole("navigation", { name: "Navigasi staf" })
        .getByRole("button")
        .last()
        .innerText(),
      "QR meja",
    );
    assert.equal(
      await page
        .locator(".staffTop")
        .getByRole("button", { name: "Kembali", exact: true })
        .count(),
      0,
    );
    await page
      .getByRole("button", { name: "Mulai proses", exact: true })
      .click();
    await page
      .getByRole("button", { name: "Tandai siap", exact: true })
      .click();
    await page
      .getByRole("button", { name: "Sudah diambil", exact: true })
      .waitFor();
    assert.equal(page.url(), initialURL);
    assert.ok(kitchenLoads >= 1);

    await page
      .getByRole("button", { name: "Sudah diambil", exact: true })
      .click();
    await page.getByText("Belum ada pesanan siap.").waitFor();
    assert.equal(patchCalls, 3);
    await page.getByRole("button", { name: "QR meja", exact: true }).click();
    await page.getByRole("heading", { name: "QR meja", exact: true }).waitFor();
    assert.equal(page.url(), initialURL);
    await page
      .getByRole("button", { name: "Operasional", exact: true })
      .click();
    await page
      .getByRole("heading", { name: "Operasional", exact: true })
      .waitFor();
    await page.setViewportSize({ width: 390, height: 844 });
    const checkWidth = async () =>
      assert.equal(
        await page.evaluate(() => document.documentElement.scrollWidth),
        390,
      );
    await page
      .getByRole("button", { name: "Stok & resep", exact: true })
      .click();
    await checkWidth();
    await page.getByRole("button", { name: "Riwayat", exact: true }).click();
    await page.getByText("1–15 dari 18 pesanan terbaru").waitFor();
    await checkWidth();
    await page.getByRole("button", { name: "Dapur", exact: true }).click();
    await page.getByText("Belum ada pesanan masuk.").waitFor();
    await checkWidth();

    assert.deepEqual(errors, []);
    console.log(
      "History search, filter, pagination, detail; inventory actions; kitchen transitions without reload; mobile layouts passed",
    );
  } finally {
    await browser.close();
  }
})().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
