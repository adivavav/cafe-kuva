import { useEffect, useState } from "react";
import { api, rp } from "../api";

const methods = {
  cash: "Tunai",
  qris: "QRIS",
  card: "Kartu",
  deposit: "Deposit",
};
const kinds = {
  sale: "Penjualan",
  refund: "Void",
  cash_in: "Kas masuk",
  cash_out: "Kas keluar",
  member_deposit: "Isi deposit",
};
function Report({ shift }) {
  const report = JSON.parse(shift.summary);
  function download() {
    const rows = [
      ["Shift", shift.id],
      ["Dibuka", shift.opened_at],
      ["Ditutup", shift.closed_at],
      ["Modal awal", shift.opening_cash],
      ["Kas dihitung", shift.counted_cash],
      ["Kas sistem", report.expected_cash],
      ["Selisih", report.difference],
      [],
      ["Jenis", "Metode", "Transaksi", "Jumlah"],
      ...report.totals.map((x) => [
        kinds[x.kind],
        methods[x.method],
        x.entries,
        x.total,
      ]),
    ];
    const url = URL.createObjectURL(
      new Blob([rows.map((x) => x.join(",")).join("\r\n")], {
        type: "text/csv;charset=utf-8",
      }),
    );
    const link = document.createElement("a");
    link.href = url;
    link.download = "cafe-kuva-shift-" + shift.id + ".csv";
    link.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }
  return (
    <details className="opsCard">
      <summary>
        Shift #{shift.id} · {shift.closed_at}
      </summary>
      <dl className="shiftTotals">
        <div>
          <dt>Modal awal</dt>
          <dd>{rp(shift.opening_cash)}</dd>
        </div>
        <div>
          <dt>Kas dihitung</dt>
          <dd>{rp(shift.counted_cash)}</dd>
        </div>
        <div>
          <dt>Kas sistem</dt>
          <dd>{rp(report.expected_cash)}</dd>
        </div>
        <div>
          <dt>Selisih</dt>
          <dd>{rp(report.difference)}</dd>
        </div>
      </dl>
      <ul>
        {report.totals.map((x) => (
          <li key={x.kind + x.method}>
            {kinds[x.kind]} · {methods[x.method]} · {x.entries} transaksi ·{" "}
            {rp(x.total)}
          </li>
        ))}
      </ul>
      <button onClick={download}>Unduh CSV</button>
    </details>
  );
}

export default function Shift({ onChange }) {
  const [data, set] = useState(null),
    [error, fail] = useState(""),
    [busy, lock] = useState(false);
  useEffect(() => {
    api("staff/shift")
      .then(set)
      .catch((e) => fail(e.message));
  }, []);
  const active = data?.active;
  async function submit(e) {
    e.preventDefault();
    const form = e.currentTarget;
    const amount = Number(new FormData(form).get("cash"));
    lock(true);
    fail("");
    try {
      set(
        await api(
          active ? "staff/shift/" + active.id + "/close" : "staff/shift",
          active ? { counted_cash: amount } : { opening_cash: amount },
        ),
      );
      form.reset();
      onChange?.();
    } catch (e) {
      fail(e.message);
    } finally {
      lock(false);
    }
  }
  return (
    <div className="shiftPanel">
      {error && <p role="alert">{error}</p>}
      {data && (
        <>
          <form className="opsCard opsForm" onSubmit={submit}>
            <h2>{active ? "Tutup shift #" + active.id : "Buka shift kasir"}</h2>
            {active && (
              <p>
                Dibuka {active.opened_at} · Modal awal {rp(active.opening_cash)}
              </p>
            )}
            <label>
              {active ? "Uang tunai yang dihitung" : "Modal awal tunai"}
              <input
                name="cash"
                type="number"
                min="0"
                max="1000000000"
                required
                inputMode="numeric"
              />
            </label>
            <button className="solid" disabled={busy}>
              {active ? "Tutup dan lihat rekap" : "Buka shift"}
            </button>
          </form>
          <h2>Riwayat shift</h2>
          {data.history.length ? (
            data.history.map((shift) => <Report key={shift.id} shift={shift} />)
          ) : (
            <p>Belum ada shift yang ditutup.</p>
          )}
        </>
      )}
    </div>
  );
}
