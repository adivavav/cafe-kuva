import { useEffect, useState } from "react";
import { ArrowRight } from "lucide-react";
import { api, rp } from "../api";

function summarize(shift) {
  const { totals } = JSON.parse(shift.summary);
  const amount = totals
    .filter(({ kind }) => kind === "sale" || kind === "refund")
    .reduce((sum, row) => sum + Number(row.total), 0);
  return {
    id: shift.id,
    date: new Date(shift.closed_at.replace(" ", "T") + "Z"),
    amount,
  };
}

export default function ShiftSales({ shiftId, en, onShift }) {
  const [rows, setRows] = useState(null);
  useEffect(() => {
    let current = true;
    api("staff/shift")
      .then(({ history }) => {
        if (current) setRows(history.slice(0, 5).map(summarize));
      })
      .catch(() => {
        if (current) setRows(false);
      });
    return () => {
      current = false;
    };
  }, [shiftId]);

  if (rows === null || rows.length === 0) return null;
  const peak = Math.max(1, ...(rows || []).map((row) => Math.abs(row.amount)));
  const label = (id, english) => (en ? english : id);
  return (
    <section
      className="overviewPanel shiftSales"
      aria-labelledby="sales-heading"
    >
      <div className="overviewQueueHead">
        <h2 id="sales-heading">
          {label("Penjualan bersih per shift", "Net sales per shift")}
        </h2>
        <button type="button" onClick={onShift}>
          {label("Lihat rekap", "View reports")}{" "}
          <ArrowRight size={15} aria-hidden="true" />
        </button>
      </div>
      {rows?.length ? (
        <>
          <p>
            {label(
              "Hingga 5 shift terakhir yang sudah ditutup, setelah dikurangi transaksi void.",
              "Up to 5 recently closed shifts, after voids.",
            )}
          </p>
          <ul>
            {rows.map(({ id, date, amount }) => (
              <li key={id}>
                <span>
                  #{id} ·{" "}
                  {date.toLocaleDateString(en ? "en-GB" : "id-ID", {
                    day: "numeric",
                    month: "short",
                  })}
                </span>
                <div aria-hidden="true">
                  <div
                    data-negative={amount < 0}
                    style={{ width: (Math.abs(amount) / peak) * 100 + "%" }}
                  />
                </div>
                <b>
                  {amount < 0 && "−"}
                  {rp(Math.abs(amount))}
                </b>
              </li>
            ))}
          </ul>
        </>
      ) : (
        <p role="status">
          {rows === null
            ? label("Memuat rekap…", "Loading reports…")
            : rows === false
              ? label(
                  "Gagal memuat penjualan. Buka rekap untuk mencoba lagi.",
                  "Could not load sales. Open reports to retry.",
                )
              : label(
                  "Penjualan akan muncul setelah shift pertama ditutup.",
                  "Sales will appear when the first shift closes.",
                )}
        </p>
      )}
    </section>
  );
}
