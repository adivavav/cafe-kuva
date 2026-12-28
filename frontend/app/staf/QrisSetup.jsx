import { useState } from "react";
import { api } from "../api";

export default function QrisSetup({ onChange }) {
  const [message, set] = useState(""),
    [busy, lock] = useState(false);
  return (
    <form
      className="opsCard opsForm"
      onSubmit={async (e) => {
        e.preventDefault();
        const form = e.currentTarget;
        lock(true);
        set("");
        try {
          await api("staff/qris", new FormData(form));
          form.reset();
          set("QRIS merchant tersimpan.");
          onChange?.();
        } catch (err) {
          set(err.message);
        } finally {
          lock(false);
        }
      }}
    >
      <h2>QRIS merchant</h2>
      <p>
        Unggah gambar PNG kode QRIS statis resmi dari penyedia pembayaran Cafe
        Kuva. Kode dicetak di tagihan QRIS.
      </p>
      <label>
        Gambar QRIS
        <input name="image" type="file" accept="image/png" required />
      </label>
      <button className="solid" disabled={busy}>
        Simpan QRIS
      </button>
      {message && <p role="status">{message}</p>}
    </form>
  );
}
