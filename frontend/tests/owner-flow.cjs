const { chromium } = require("@playwright/test");
const assert = require("node:assert/strict");

(async () => {
  const browser = await chromium.launch({ channel: "chrome" });
  try {
    const page = await browser.newPage({
      viewport: { width: 390, height: 844 },
    });
    const errors = [];
    page.on("pageerror", (e) => errors.push(e.message));
    let unavailable = true;
    let role = "cashier",
      calls = 0;
    await page.route("**/api/**", async (route) => {
      const url = new URL(route.request().url());
      if (url.pathname === "/api/session")
        return route.fulfill({
          json: { user: { id: 1, name: "Demo", role }, csrf: "fixture" },
        });
      if (url.pathname !== "/api/owner/report") return route.abort();
      calls++;
      if (unavailable)
        return route.fulfill({
          status: 503,
          json: { message: "Laporan tidak tersedia" },
        });
      const dates = Object.fromEntries(url.searchParams);
      return route.fulfill({
        json: {
          dates,
          gross: 18000,
          net: 18000,
          previous: 0,
          count: 1,
          void: 0,
          missing: 1,
          profit: null,
          overhead: 0,
          wasteTotal: 0,
          wasteMissing: 0,
          cost: 0,
          products: { Kentang: 1 },
          daily: { [dates.from]: 18000 },
          hours: Array(24).fill(0),
          ingredients: [],
          activity: [],
          checks: [],
          ledger: [],
          expenses: [],
          orders: [],
          cashiers: [],
          shifts: [],
          menu: [],
          waste: [],
        },
      });
    });
    await page.goto("http://127.0.0.1:3216/owner", {
      waitUntil: "domcontentloaded",
    });
    await page.getByText(/tidak memiliki akses/).waitFor();
    assert.equal(calls, 0);
    role = "owner";
    await page.reload({ waitUntil: "domcontentloaded" });
    await page.locator(".owner [role=alert]").waitFor();
    const button = (name) => page.getByRole("button", { name, exact: true });
    unavailable = false;
    await button("Muat ulang").click();
    await page
      .locator(".oNotice")
      .filter({ hasText: "belum memiliki HPP" })
      .waitFor();
    await button("Gelap").click();
    assert.equal(
      await page.locator(".owner").getAttribute("data-dark"),
      "true",
    );
    for (const width of [320, 390, 1440]) {
      await page.setViewportSize({ width, height: 844 });
      for (const tab of await page.locator(".oTabs button").all()) {
        await tab.click();
        assert.equal(await tab.getAttribute("aria-current"), "page");
        assert(
          await page.evaluate(
            () => document.documentElement.scrollWidth <= innerWidth,
          ),
          width + " " + (await tab.getAttribute("aria-label")),
        );
      }
    }
    await button("Ringkasan").click();
    const request = page.waitForRequest((r) =>
      r.url().includes("/api/owner/report?"),
    );
    await page.locator("#ownerTools select").selectOption("1");
    const params = new URL((await request).url()).searchParams;
    assert(params.get("from") && params.get("from") === params.get("to"));
    for (const format of ["CSV", "Excel"]) {
      const download = page.waitForEvent("download");
      await button(format).click();
      const file = await download;
      const bytes = [];
      for await (const chunk of await file.createReadStream())
        bytes.push(chunk);
      const data = Buffer.concat(bytes);
      if (format === "CSV") {
        assert.match(data.toString(), /Kentang/);
        assert.match(data.toString(), /18000/);
      } else assert.equal(data.subarray(0, 2).toString(), "PK");
    }
    await page
      .locator(".oTools button:visible")
      .filter({ hasText: /^EN$/ })
      .first()
      .click();
    await page
      .locator(".oStats")
      .getByText("Net sales", { exact: true })
      .waitFor();
    assert.deepEqual(errors, []);
    console.log(
      "Owner access, retry, HPP, dark mode, navigation, filters, exports and language passed",
    );
  } finally {
    await browser.close();
  }
})().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
