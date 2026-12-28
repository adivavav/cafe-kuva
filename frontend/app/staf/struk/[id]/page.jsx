"use client";
import { useEffect, useRef, useState } from "react";
import ReceiptPaper from "../../ReceiptPaper";
import { useParams } from "next/navigation";
import { api } from "../../../api";

export default function Receipt() {
  const { id } = useParams();
  const [order, load] = useState(null);
  const [error, fail] = useState("");
  const [size, setSize] = useState("80");
  const [mode, setMode] = useState(null);
  const paper = useRef(null);
  const printed = useRef(false);
  useEffect(() => {
    const query = new URLSearchParams(location.search);
    setMode({
      qris: query.get("qris") === "1",
      print: query.get("print") === "1",
      origin: location.origin,
    });
    api("staff/orders/" + encodeURIComponent(id) + "/receipt")
      .then(load)
      .catch((e) => fail(e.message));
  }, [id]);
  const payable =
    order && !order.paid_at && !["Batal", "Void"].includes(order.status);
  const qris = Boolean(mode?.qris && payable && order.qris_available);
  useEffect(() => {
    if (!order || !mode?.print || printed.current || (mode.qris && !qris))
      return;
    let active = true;
    Promise.all(
      [...paper.current.querySelectorAll("img")].map((img) => img.decode()),
    )
      .then(() => {
        if (active && !printed.current) {
          printed.current = true;
          window.print();
        }
      })
      .catch(() => {
        if (active)
          fail("Gambar struk belum dimuat. Muat ulang sebelum mencetak.");
      });
    return () => {
      active = false;
    };
  }, [order, mode, qris]);
  return (
    <div className="ops receiptPage">
      <div className="receiptTools">
        <a href="/staf?view=counter">Kembali ke kasir</a>
        <label>
          Lebar kertas{" "}
          <select value={size} onChange={(e) => setSize(e.target.value)}>
            <option value="58">58 mm</option>
            <option value="80">80 mm</option>
          </select>
        </label>
        <button
          className="solid"
          disabled={!order || (mode?.qris && !qris)}
          onClick={() => print()}
        >
          Cetak
        </button>
      </div>
      {error && <p role="alert">{error}</p>}
      {order && mode?.qris && !qris && (
        <p role="alert">Tagihan QRIS tidak tersedia untuk pesanan ini.</p>
      )}
      {order && (
        <ReceiptPaper
          order={order}
          size={size}
          qris={qris}
          origin={mode?.origin}
          paper={paper}
        />
      )}
    </div>
  );
}
