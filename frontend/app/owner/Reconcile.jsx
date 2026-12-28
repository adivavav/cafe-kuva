import { useOwnerLanguage } from "./locale";
import { useState } from "react";
import { api, rp } from "../api";
export default function Reconcile({ data, onSaved, history = false }) {
  const { tr } = useOwnerLanguage();
  const [msg, say] = useState("");
  const [busy, lock] = useState(false);
  const missing = data.orders.filter(
    (o) => o.amount == null && !["Void", "Batal"].includes(o.status),
  );
  if (history && !missing.length) return null;
  return (
    <form
      className="oBox"
      onSubmit={async (e) => {
        e.preventDefault();
        const form = e.currentTarget;
        lock(true);
        say("");
        try {
          await api(
            history ? "owner/cost" : "owner/check",
            Object.fromEntries(new FormData(form)),
          );
          form.reset();
          say("Tersimpan.");
          onSaved();
        } catch (err) {
          say(err.message);
        } finally {
          lock(false);
        }
      }}
    >
      <h2>
        {tr(
          history
            ? "Lengkapi HPP transaksi lama"
            : "Cocokkan penerimaan harian",
        )}
      </h2>
      <p>
        {history
          ? tr(
              "Masukkan total biaya bahan satu nota berdasarkan catatan asli. Setelah disimpan, HPP dikunci.",
            )
          : tr(
              "Masukkan penjualan setelah void, sebelum potongan layanan. Pisahkan isi saldo dan kas lainnya. Menyimpan ulang tanggal dan metode yang sama memperbarui angka aktual.",
            )}
      </p>
      <div className="oFields">
        {history ? (
          <>
            <label>
              {tr("Nota")}
              <select name="id" required>
                <option value="">{tr("Pilih nota")}</option>
                {missing.map((o) => (
                  <option key={o.id} value={o.id}>
                    #{o.id} · {o.paid_at} · {rp(o.total)}
                  </option>
                ))}
              </select>
            </label>
            <label>
              {tr("Total HPP (Rp)")}
              <input
                name="amount"
                required
                type="number"
                min="1"
                max="1000000000"
              />
            </label>
          </>
        ) : (
          <>
            <label>
              {tr("Tanggal")}
              <input
                type="date"
                name="day"
                required
                defaultValue={data.dates.to}
                min={data.dates.from}
                max={data.dates.to}
              />
            </label>
            <label>
              {tr("Metode")}
              <select name="method">
                <option value="cash">{tr("Tunai")}</option>
                <option value="qris">QRIS</option>
                <option value="card">{tr("Kartu")}</option>
              </select>
            </label>
            <label>
              {tr("Aktual (Rp)")}
              <input type="number" name="actual" required />
            </label>
          </>
        )}
        <label>
          {tr("Sumber bukti")}
          <input
            name="note"
            maxLength="120"
            required
            placeholder={tr(history ? "Catatan dapur" : "Rekap kasir / bank")}
          />
        </label>
        <button disabled={busy} className="oPrimary">
          {tr(history ? "Simpan HPP" : "Simpan aktual")}
        </button>
      </div>
      <span role="status">{tr(msg)}</span>
    </form>
  );
}
