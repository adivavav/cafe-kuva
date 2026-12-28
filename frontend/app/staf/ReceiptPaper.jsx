import { QRCodeSVG } from "qrcode.react";
import { Brand } from "../Brand";
import { rp } from "../api";

export default function ReceiptPaper({ order, size, qris, origin, paper }) {
  return (
    <article
      className="receiptPaper"
      ref={paper}
      style={{ "--receipt-width": Number(size) - 6 + "mm" }}
    >
      <Brand />
      <h1>
        {order.status === "Void"
          ? "Struk void"
          : order.status === "Batal"
            ? "Pesanan batal"
            : order.paid_at
              ? "Struk pembayaran"
              : qris
                ? "Tagihan QRIS"
                : "Tagihan"}
      </h1>
      <p>
        {order.id ? "#" + order.id + " · " : ""}
        {order.desk ? "Meja " + order.desk : "Ambil di konter"}
        <br />
        {order.paid_at ?? order.created_at}
      </p>
      <ul>
        {JSON.parse(order.items).map((x, i) => (
          <li key={i}>
            <div>
              <span>
                {x.qty} × {x.name}
              </span>
              <b>{rp(x.qty * x.price)}</b>
            </div>
            <small>{Object.values(x.options).join(" · ")}</small>
            {x.note && <small>Catatan: {x.note}</small>}
          </li>
        ))}
      </ul>
      <p className="receiptTotal">
        <span>Total</span>
        <b>{rp(order.total)}</b>
      </p>
      {order.cash_received !== null && order.paid_at && (
        <>
          <p className="receiptTotal">
            <span>Tunai diterima</span>
            <b>{rp(order.cash_received)}</b>
          </p>
          <p className="receiptTotal">
            <span>Kembalian</span>
            <b>{rp(order.cash_received - order.total)}</b>
          </p>
        </>
      )}
      {qris && (
        <>
          <img
            className="receiptQris"
            src="/api/staff/qris"
            alt="Kode QRIS merchant Cafe Kuva"
          />
          <p>
            Masukkan nominal {rp(order.total)}. Tunjukkan bukti pembayaran ke
            kasir.
          </p>
        </>
      )}
      <p>
        {order.status === "Void" || order.status === "Batal"
          ? order.status
          : order.paid_at
            ? "Lunas · " + order.payment_method.toUpperCase()
            : "Belum lunas"}
      </p>
      {order.source === "counter" &&
        order.paid_at &&
        !["Batal", "Void", "Selesai"].includes(order.status) &&
        origin && (
          <div className="receiptPickup">
            {order.pager_number && (
              <p>
                <b>Pager {order.pager_number}</b>
              </p>
            )}
            <QRCodeSVG
              value={origin + "/ambil#kode=" + order.receipt}
              size={121}
              marginSize={4}
            />
            <p>
              Pindai untuk cek status. Ambil sendiri di konter saat pesanan
              siap.
            </p>
          </div>
        )}
      {order.source === "counter" &&
        order.paid_at &&
        order.status === "Selesai" && <p>Sudah diambil</p>}
    </article>
  );
}
