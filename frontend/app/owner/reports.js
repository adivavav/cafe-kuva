const methods = {
  cash: "Tunai",
  card: "Kartu",
  qris: "QRIS",
  deposit: "Saldo member",
};
const kinds = {
  sale: "Penjualan",
  refund: "Void",
  cash_in: "Kas masuk",
  cash_out: "Kas keluar",
  member_deposit: "Isi saldo",
};
const money = (n) => (n == null ? "Belum lengkap" : n);
export function tables(d, tr) {
  const cash = d.ledger
    .filter((r) => r.method === "cash")
    .reduce((v, r) => v + Number(r.total), 0);
  return [
    [
      "Laba rugi",
      ["Komponen", "Rupiah"],
      [
        [tr("Penjualan kotor"), d.gross],
        [tr("Void atas penjualan periode ini"), d.void],
        [tr("Penjualan bersih"), d.net],
        [tr("HPP resep"), tr(money(d.missing ? null : d.cost))],
        [tr("Laba kotor"), tr(money(d.missing ? null : d.net - d.cost))],
        [tr("Biaya operasional"), d.overhead],
        [tr("Bahan terbuang"), tr(money(d.wasteMissing ? null : d.wasteTotal))],
        [tr("Estimasi laba bersih"), tr(money(d.profit))],
      ],
    ],
    [
      "Arus kas & pembayaran",
      ["Jenis", "Metode", "Jumlah", "Rupiah"],
      [
        ...d.ledger.map((r) => [
          tr(kinds[r.kind] || r.kind),
          tr(methods[r.method] || r.method),
          r.qty,
          Number(r.total),
        ]),
        [tr("Perubahan kas fisik"), tr("Tunai"), "", cash],
      ],
    ],
    [
      "Biaya operasional",
      ["Tanggal", "Kategori", "Keterangan", "Rupiah"],
      d.expenses.map((r) => [r.day, tr(r.category), r.note, r.amount]),
    ],
    [
      "Transaksi",
      ["Nota", "Waktu WIB", "Metode", "Status", "Rupiah"],
      d.orders.map((r) => [
        "#" + r.id,
        r.paid_at,
        tr(methods[r.payment_method] || r.payment_method),
        tr(r.status),
        r.total,
      ]),
    ],
    [
      "Kinerja kasir",
      ["Nama", "Jenis", "Jumlah", "Rupiah"],
      d.cashiers.map((r) => [
        r.name,
        tr(kinds[r.kind]),
        r.qty,
        Number(r.total),
      ]),
    ],
    [
      "Tutup shift",
      ["Shift", "Waktu WIB", "Kas sistem", "Kas aktual", "Selisih"],
      d.shifts.map((r) => [
        "#" + r.id,
        r.closed_at,
        r.expected,
        r.counted_cash,
        r.difference,
      ]),
    ],
    [
      "Pembatalan & void",
      ["Waktu WIB", "Staf", "Tindakan", "Nota", "Alasan"],
      d.activity
        .filter((a) => ["order.cancel", "order.void"].includes(a.action))
        .map((a) => [
          a.created_at,
          a.name,
          a.action,
          "#" + a.subject,
          a.reason,
        ]),
    ],
    [
      "Log aktivitas",
      ["Waktu WIB", "Staf", "Tindakan", "Referensi", "Catatan"],
      d.activity.map((a) => [
        a.created_at,
        a.name,
        a.action,
        a.subject,
        a.reason,
      ]),
    ],
    [
      "Stok bahan saat ini",
      ["Bahan", "Stok", "Batas", "Harga beli", "Isi pembelian"],
      d.ingredients.map((i) => [
        i.name,
        i.stock + " " + i.unit,
        i.minimum ?? "—",
        i.price ?? "—",
        i.quantity ? i.quantity + " " + i.unit : "—",
      ]),
    ],
    [
      "HPP resep saat ini",
      ["Menu", "Rupiah"],
      d.menu.map((r) => [r.name, tr(money(r.cost))]),
    ],
    [
      "Bahan terbuang",
      ["Asal", "Referensi", "Alasan", "Rupiah"],
      d.waste.map((r) => [
        tr(r.kind === "waste" ? "Stok" : "Pesanan"),
        "#" + r.ref,
        r.note,
        tr(money(r.cost)),
      ]),
    ],
    ["Penjualan menu", ["Menu", "Terjual"], Object.entries(d.products)],
    ["Penjualan harian", ["Tanggal", "Rupiah"], Object.entries(d.daily)],
    [
      "Jam transaksi",
      ["Jam WIB", "Transaksi"],
      d.hours.map((n, h) => [String(h).padStart(2, "0") + ".00", n]),
    ],
    [
      "Rekonsiliasi harian",
      ["Tanggal", "Metode", "Sistem", "Aktual", "Selisih", "Bukti"],
      d.checks.map((r) => [
        r.day,
        tr(methods[r.method]),
        r.expected,
        r.actual ?? tr("Belum dicek"),
        r.actual === null ? "—" : r.actual - r.expected,
        r.note,
      ]),
    ],
  ].map(([title, head, rows]) => [tr(title), head.map(tr), rows]);
}
export async function download(d, format, tr) {
  const rows = [
    ["Cafe Kuva", d.dates.from, d.dates.to, "WIB"],
    [
      tr(
        "HPP sesuai resep yang tercatat saat pesan. Biaya sesuai input pemilik.",
      ),
    ],
    ...tables(d, tr).flatMap(([title, head, items]) => [
      [],
      [title],
      head,
      ...items,
    ]),
  ];
  let blob;
  if (format === "xlsx") {
    const { default: write } = await import("write-excel-file/universal");
    blob = await write(
      rows.map((row) =>
        row.map((value) => ({
          value: value ?? "",
          type: typeof value === "number" ? Number : String,
        })),
      ),
      {
        columns: [
          { width: 40 },
          { width: 26 },
          { width: 35 },
          { width: 24 },
          { width: 40 },
        ],
      },
    ).toBlob();
  } else {
    const quote = (value) => {
      let str = String(value ?? "");
      if (typeof value === "string" && /^[\s\u0000-\u001f]*[=+@-]/.test(str))
        str = "'" + str;
      return '"' + str.replaceAll('"', '""') + '"';
    };
    blob = new Blob(
      ["\uFEFF", rows.map((row) => row.map(quote).join(",")).join("\r\n")],
      { type: "text/csv;charset=utf-8" },
    );
  }
  const a = document.createElement("a");
  a.href = URL.createObjectURL(blob);
  a.download = "Kuva-" + d.dates.from + "-" + d.dates.to + "." + format;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 30000);
}
