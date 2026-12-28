import { useEffect, useRef, useState } from "react";
import { api } from "../api";
import ReceiptPaper from "./ReceiptPaper";

export default function ReceiptPreview({
  id,
  draftReceipt,
  qris = false,
  onBack,
}) {
  const [order, load] = useState(draftReceipt ?? null),
    [error, fail] = useState(""),
    [size, setSize] = useState("80");
  const [printing, setPrinting] = useState(false);
  const paper = useRef(null);
  useEffect(() => {
    if (draftReceipt) return;
    let current = true;
    api("staff/orders/" + id + "/receipt")
      .then((result) => {
        if (current) load(result);
      })
      .catch((e) => {
        if (current) fail(e.message);
      });
    return () => {
      current = false;
    };
  }, [id, draftReceipt]);
  const available =
    order &&
    (!qris ||
      (order.qris_available &&
        !order.paid_at &&
        !["Batal", "Void"].includes(order.status)));
  async function printReceipt() {
    if (!available || printing) return;
    setPrinting(true);
    fail("");
    try {
      await Promise.all(
        [...paper.current.querySelectorAll("img")].map((img) => img.decode()),
      );
      window.print();
    } catch {
      fail("Struk belum siap dicetak. Coba lagi.");
    } finally {
      setPrinting(false);
    }
  }
  return (
    <div className="staffReceiptPreview">
      <div className="receiptTools">
        <button type="button" onClick={onBack}>
          ← Kembali
        </button>
        <label>
          Lebar kertas{" "}
          <select value={size} onChange={(e) => setSize(e.target.value)}>
            <option value="58">58 mm</option>
            <option value="80">80 mm</option>
          </select>
        </label>
        <button
          type="button"
          className="solid"
          disabled={!available || printing}
          onClick={printReceipt}
        >
          Cetak
        </button>
      </div>
      {error && <p role="alert">{error}</p>}
      {!order && !error && <p>Memuat struk…</p>}
      {order && !available && (
        <p role="alert">Tagihan QRIS tidak tersedia untuk pesanan ini.</p>
      )}
      {available && (
        <ReceiptPaper
          order={order}
          qris={qris}
          size={size}
          origin={location.origin}
          paper={paper}
        />
      )}
    </div>
  );
}
