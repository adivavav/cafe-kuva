"use client";
import { useEffect, useState } from "react";
import { api } from "../api";
import { Brand } from "../Brand";

export default function Pickup() {
  const [order, show] = useState(null),
    [error, fail] = useState("");
  useEffect(() => {
    const receipt = new URLSearchParams(location.hash.slice(1)).get("kode");
    if (!/^[a-zA-Z0-9]{40}$/.test(receipt || "")) {
      fail("Pindai kode ambil pesanan pada struk.");
      return;
    }
    let active = true;
    async function refresh() {
      try {
        const result = await api("status", { receipt });
        if (active) {
          show(result);
          fail("");
        }
      } catch {
        if (active)
          fail(
            "Status belum dapat dimuat. Periksa koneksi dan kode pada struk.",
          );
      }
    }
    refresh();
    const timer = setInterval(refresh, 5000);
    return () => {
      active = false;
      clearInterval(timer);
    };
  }, []);
  return (
    <main className="ops pickupStatus">
      <article className="opsCard">
        <Brand />
        <h1>{order ? "Pesanan #" + order.id : "Ambil pesanan"}</h1>
        {order && (
          <div aria-live="polite">
            <h2>{order.status === "Siap" ? "Siap diambil" : order.status}</h2>
            {order.status === "Siap" && (
              <p>
                Ambil pesanan di konter pengambilan. Sebutkan nomor pesanan
                {order.pager_number
                  ? " dan kembalikan pager " + order.pager_number
                  : ""}
                .
              </p>
            )}
            {["Diterima", "Diracik"].includes(order.status) && (
              <p>Tunggu sampai pesanan siap diambil.</p>
            )}
          </div>
        )}
        {error && <p role="alert">{error}</p>}
        {!order && !error && <p>Memuat status pesanan…</p>}
      </article>
    </main>
  );
}
