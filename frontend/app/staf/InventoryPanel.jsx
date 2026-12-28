import { useState } from "react";

const units = [
  ["g", "Gram (g)"],
  ["ml", "Mililiter (ml)"],
  ["pcs", "Buah (pcs)"],
];

const movementNames = {
  restock: "Stok masuk",
  waste: "Bahan terbuang",
  order: "Pemakaian pesanan",
  return: "Stok dikembalikan",
  order_waste: "Terbuang (sudah dipotong)",
};

const tabs = ["Stok bahan", "Resep menu", "Riwayat stok"];
const number = new Intl.NumberFormat("id-ID");
const date = new Intl.DateTimeFormat("id-ID", {
  dateStyle: "medium",
  timeStyle: "short",
});

function InventoryList({ title, headers, empty, rows }) {
  return (
    <section className="staffLedger">
      <h3>{title}</h3>
      {rows.length ? (
        <div className="staffLedgerScroll" tabIndex={0} aria-label={title}>
          <table aria-label={title}>
            <thead>
              <tr>
                {headers.map((heading) => (
                  <th key={heading} scope="col">
                    {heading}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>{rows}</tbody>
          </table>
        </div>
      ) : (
        <p className="staffLedgerEmpty">{empty}</p>
      )}
    </section>
  );
}

export default function InventoryPanel({
  data,
  catalog,
  refresh,
  Action,
  field,
  select,
}) {
  const [tab, setTab] = useState(tabs[0]);
  const [stockForm, setStockForm] = useState(null);
  const { ingredients, recipes, stock } = data;
  const ingredientsById = new Map(ingredients.map((item) => [item.id, item]));
  const choices = [
    ["", "Pilih bahan"],
    ...ingredients.map((item) => [item.id, item.name + " (" + item.unit + ")"]),
  ];
  const goTo = (next) => {
    setTab(next);
    setStockForm(null);
  };
  const stockAction = stockForm === "record" && ingredients.length > 0;

  return (
    <section className="inventoryPanel">
      <header className="inventoryIntro">
        <h2>Stok &amp; resep</h2>
        <p>
          Daftarkan bahan, catat stok masuk, lalu tentukan takaran per porsi.
          Stok berkurang otomatis saat pesanan memakai resep yang tersimpan.
        </p>
        <nav aria-label="Bagian stok dan resep" className="inventoryTabs">
          {tabs.map((item) => (
            <button
              type="button"
              key={item}
              aria-pressed={tab === item}
              onClick={() => goTo(item)}
            >
              {item}
            </button>
          ))}
        </nav>
      </header>

      {tab === "Stok bahan" && (
        <>
          {!!ingredients.length && (
            <div className="inventoryActions">
              <button
                type="button"
                className={stockAction ? "" : "primary"}
                aria-expanded={!ingredients.length || stockForm === "add"}
                onClick={() => setStockForm(stockForm === "add" ? null : "add")}
              >
                Tambah bahan
              </button>
              <button
                type="button"
                aria-expanded={stockAction}
                onClick={() => setStockForm(stockAction ? null : "record")}
              >
                Catat stok masuk / terbuang
              </button>
            </div>
          )}
          <div className="inventoryWorkspace">
            <InventoryList
              title="Stok saat ini"
              headers={["Bahan", "Stok tersedia"]}
              empty="Belum ada bahan. Tambah bahan pertama, lalu catat jumlah stok masuknya."
              rows={ingredients.map((item) => (
                <tr key={item.id}>
                  <th scope="row">{item.name}</th>
                  <td className="ledgerAmount">
                    {number.format(item.stock)} {item.unit}
                  </td>
                </tr>
              ))}
            />
            {(!ingredients.length || stockForm === "add") && (
              <Action
                key="ingredient"
                title="Tambah bahan baru"
                path="operations/ingredient"
                refresh={async () => {
                  await refresh();
                  setStockForm("record");
                }}
                label="Simpan bahan"
              >
                {field("Nama bahan", "name", "text", {
                  placeholder: "Contoh: Susu segar",
                  maxLength: 100,
                })}
                {select("Satuan stok", "unit", units)}
                <p className="inventoryHelp">
                  Bahan baru dimulai dari stok 0. Catat stok masuk setelah bahan
                  disimpan.
                </p>
              </Action>
            )}
            {stockAction && (
              <Action
                key="stock"
                title="Catat perubahan stok"
                path="operations/stock"
                refresh={refresh}
                label="Simpan perubahan"
              >
                {select("Bahan dan satuan", "ingredient_id", choices)}
                {select("Jenis perubahan", "kind", [
                  ["restock", "Stok masuk (+)"],
                  ["waste", "Bahan terbuang (−)"],
                ])}
                {field("Jumlah sesuai satuan bahan", "amount", "number", {
                  min: 1,
                  max: 1000000,
                })}
                {field("Catatan", "note", "text", {
                  maxLength: 200,
                  placeholder: "Contoh: Pembelian dari pemasok",
                })}
              </Action>
            )}
          </div>
        </>
      )}

      {tab === "Resep menu" && (
        <div className="inventoryWorkspace">
          <InventoryList
            title="Takaran bahan per porsi"
            headers={["Menu", "Bahan", "Per porsi"]}
            empty="Belum ada resep. Simpan takaran setiap bahan yang dipakai dalam satu porsi menu."
            rows={recipes.map((recipe) => {
              const ingredient = ingredientsById.get(recipe.ingredient_id);
              return (
                <tr key={recipe.product_id + "-" + recipe.ingredient_id}>
                  <th scope="row">
                    {catalog[recipe.product_id]?.[0] ??
                      "Menu #" + recipe.product_id}
                  </th>
                  <td>
                    {ingredient?.name ?? "Bahan #" + recipe.ingredient_id}
                  </td>
                  <td className="ledgerAmount">
                    {number.format(recipe.amount)} {ingredient?.unit}
                  </td>
                </tr>
              );
            })}
          />
          {!!ingredients.length && !!catalog.length && (
            <Action
              title="Atur takaran bahan"
              path="operations/recipe"
              refresh={refresh}
              label="Simpan takaran"
            >
              {select("Menu", "product_id", [
                ["", "Pilih menu"],
                ...catalog.map((item, index) => [index, item[0]]),
              ])}
              {select("Bahan dan satuan", "ingredient_id", choices)}
              {field("Jumlah per porsi", "amount", "number", {
                min: 0,
                max: 10000,
                placeholder: "Contoh: 150",
              })}
              <p className="inventoryHelp">
                Menyimpan takaran untuk pasangan menu dan bahan yang sama akan
                memperbarui resepnya. Isi 0 untuk menghapus bahan dari resep.
              </p>
            </Action>
          )}
          {!ingredients.length && (
            <div className="staffLedger inventoryPrompt">
              <p>Tambah bahan dulu agar bisa dipilih saat menyusun resep.</p>
              <button type="button" onClick={() => goTo("Stok bahan")}>
                Ke stok bahan
              </button>
            </div>
          )}
        </div>
      )}

      {tab === "Riwayat stok" && (
        <InventoryList
          title="Perubahan stok terakhir"
          headers={["Waktu", "Bahan", "Jenis", "Perubahan", "Catatan"]}
          empty="Belum ada perubahan stok. Stok masuk, bahan terbuang, dan pemakaian dari pesanan akan tercatat di sini."
          rows={stock.map((move) => {
            const ingredient = ingredientsById.get(move.ingredient_id);
            return (
              <tr key={move.id}>
                <td>
                  {date.format(
                    new Date(move.created_at.replace(" ", "T") + "Z"),
                  )}
                </td>
                <th scope="row">
                  {ingredient?.name ?? "Bahan #" + move.ingredient_id}
                </th>
                <td>{movementNames[move.kind] ?? move.kind}</td>
                <td className="ledgerAmount">
                  {move.amount > 0 ? "+" : ""}
                  {number.format(
                    move.kind === "order_waste"
                      ? Math.abs(move.amount)
                      : move.amount,
                  )}{" "}
                  {ingredient?.unit}
                </td>
                <td>
                  {move.note ||
                    (move.order_id ? "Pesanan #" + move.order_id : "—")}
                </td>
              </tr>
            );
          })}
        />
      )}
    </section>
  );
}
