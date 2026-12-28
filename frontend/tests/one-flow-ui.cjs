const { chromium } = require("@playwright/test"),
  assert = require("node:assert/strict"),
  errors = [];
(async () => {
  const b = await chromium.launch({ channel: "chrome", headless: true });
  try {
    const p = await b.newPage();
    p.setDefaultTimeout(16000);
    p.on("pageerror", (e) => errors.push(e.message));
    await p.addInitScript(() => {
      window.print = () => {
        document.documentElement.dataset.printed = "yes";
      };
    });
    await require("./isolate.cjs")(p);
    let writes = 0,
      handed = 0;
    const sale = {
      id: 8888,
      total: 18000,
      source: "counter",
      items: JSON.stringify([
        { name: "French Fries", qty: 1, price: 18000, options: {} },
      ]),
      status: "Menunggu nota",
      paid_at: "2026-12-25 10:00:00",
      payment_method: "cash",
      cash_received: 18000,
      receipt: "a".repeat(40),
    };
    await p.route("**/api/staff/orders", (r) => {
      writes++;
      const body = r.request().postDataJSON();
      assert.equal(body.method, "cash");
      assert.equal(body.total, 18000);
      return r.fulfill({ json: sale });
    });
    await p.route("**/api/staff/orders/8888/receipt", (r) =>
      r.fulfill({ json: sale }),
    );
    await p.route("**/api/staff/orders/8888/handover", (r) => {
      handed++;
      return r.fulfill({ json: { status: "Diterima" } });
    });
    const url = "http://127.0.0.1:3216/staf?view=counter";
    await p.goto(url);
    const d = p.getByRole("dialog");
    async function add() {
      await p.getByRole("button", { name: /French Fries/ }).click();
      await d.getByRole("button", { name: /Tambah ke pesanan/ }).click();
    }
    await add();
    await p.getByRole("button", { name: "Lanjut bayar" }).click();
    await d.getByRole("heading", { name: "Pembayaran", exact: true }).waitFor();
    assert.equal(writes, 0);
    await d.getByRole("button", { name: /Kembali/ }).click();
    await p.getByRole("button", { name: "Batalkan draf" }).click();
    assert.equal(writes, 0);
    await add();
    await p.getByRole("button", { name: "Lanjut bayar" }).click();
    await d.getByRole("button", { name: "Konfirmasi pembayaran" }).click();
    await d.getByRole("heading", { name: "Pembayaran berhasil" }).waitFor();
    assert.equal(writes, 1);
    assert.equal(handed, 0);
    await d.getByRole("button", { name: "Cetak", exact: true }).click();
    await p.locator("html[data-printed=yes]").waitFor({ state: "attached" });
    await d.getByRole("button", { name: "Nota diserahkan" }).click();
    await p.getByText(/Nota diserahkan dan pembayaran/).waitFor();
    assert.equal(handed, 1);
    assert.equal(p.url(), url);
    assert.equal(await p.getByRole("button", { name: /^Tagihan/ }).count(), 0);
    const pending = {
      ...sale,
      source: "qr",
      desk: 1,
      paid_at: null,
      food_order: true,
      status: "Menunggu pembayaran",
      payment_method: null,
    };
    let qrPaid = 0;
    await p.route("**/api/staff", (r) =>
      r.fulfill({
        json: {
          orders: handed === 2 ? [] : [pending],
          tables: [],
          active_shift_id: 1,
          qris_available: false,
        },
      }),
    );
    await p.route("**/api/staff/orders/8888/payment", (r) => {
      qrPaid++;
      assert.equal(r.request().postDataJSON().cash_received, 18000);
      return r.fulfill({ json: { ok: true } });
    });
    await p.goto("http://127.0.0.1:3216/staf?view=queue", {
      waitUntil: "domcontentloaded",
    });
    await p
      .locator(".staffRow")
      .filter({ hasText: "Menunggu pembayaran" })
      .click();
    assert.equal(await p.getByText("Mulai proses", { exact: true }).count(), 0);
    await p.getByRole("button", { name: "Bayar", exact: true }).click();
    await d.getByRole("button", { name: "Konfirmasi pembayaran" }).click();
    await d.getByRole("button", { name: "Nota diserahkan" }).click();
    await p.getByText(/Nota diserahkan dan pembayaran/).waitFor();
    assert.equal(qrPaid, 1);
    assert.equal(handed, 2);
    assert.deepEqual(errors, []);
    console.log(
      "Tidak ada order saat batal, pembayaran dan nota dalam satu tab, lalu serahkan nota.",
    );
  } finally {
    await b.close();
  }
})().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
