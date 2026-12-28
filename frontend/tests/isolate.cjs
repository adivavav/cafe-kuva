module.exports = async function isolate(page) {
  const response = await page.request.post("http://127.0.0.1:3216/api/menu", {
    data: {},
  });
  if (!response.ok()) throw new Error("Menu unavailable");
  const menu = await response.json();
  await page.route("**/api/**", async (r) => {
    const path = new URL(r.request().url()).pathname;
    if (path === "/api/menu") {
      return r.fulfill({
        json: {
          ...menu,
          table: r.request().postDataJSON()?.table ? 1 : null,
        },
      });
    }
    if (path === "/api/session")
      return r.fulfill({
        json: { user: { role: "admin", name: "Demo", id: 1 }, csrf: "fixture" },
      });
    if (path === "/api/staff")
      return r.fulfill({
        json: {
          orders: [],
          tables: [],
          active_shift_id: 1,
          qris_available: false,
        },
      });
    if (path === "/api/staff/members/search")
      return r.fulfill({ json: { data: [], total: 0 } });
    return r.fulfill({ status: 404, json: { message: "No test fixture" } });
  });
};
