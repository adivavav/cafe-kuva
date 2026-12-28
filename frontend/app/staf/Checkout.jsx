import { useEffect, useRef, useState } from "react";
import ReceiptPreview from "./ReceiptPreview";
import { api, rp } from "../api";

export default function Checkout({ order, qrisAvailable, onClose, onPaid, onDiscard }) {
  const dialog = useRef(null);
  const locked = useRef(false);
  const [paid, setPaid] = useState(
    order.status === "Menunggu nota" ? order : null,
  );
  const [preview, setPreview] = useState(
    order.status === "Menunggu nota" ? "paid" : null,
  );
  const [method, setMethod] = useState("cash");
  const [cash, setCash] = useState(String(order.total));
  const [confirmed, setConfirmed] = useState(false);
  const [pager, setPager] = useState("");
  const [error, fail] = useState("");
  const [busy, lock] = useState(false);
  const draft = !order.id;
  const needsHandover = paid?.status === "Menunggu nota";
  const waiting = draft || order.status === "Menunggu pembayaran";
  const canPay =
    method === "cash"
      ? cash !== "" && Number(cash) >= order.total
      : method === "qris"
        ? qrisAvailable && confirmed
        : method === "card"
          ? confirmed
          : true;
  useEffect(() => {
    dialog.current?.showModal();
  }, []);

  async function run(action) {
    if (locked.current) return;
    locked.current = true;
    lock(true);
    fail("");
    try {
      await action();
    } catch (err) {
      fail(err.message);
    } finally {
      locked.current = false;
      lock(false);
    }
  }
  async function submit(e) {
    e.preventDefault();
    if (!canPay) return;
    await run(async () => {
      const tender = {
        method,
        total: order.total,
        confirmed,
        cash_received: method === "cash" ? Number(cash) : null,
        pager_number:
          waiting && order.food_order && pager ? Number(pager) : null,
      };
      let sale;
      if (draft) {
        const { lines, food_order, ...payload } = order;
        sale = await api("staff/orders", { ...payload, ...tender });
      } else {
        await api("staff/orders/" + order.id + "/payment", tender);
        sale = await api("staff/orders/" + order.id + "/receipt");
      }
      setPaid(sale);
      setPreview("paid");
    });
  }
  function close() {
    if (locked.current) return;
    if (preview === "qris") {
      setPreview(null);
      return;
    }
    onClose(paid, draft);
  }
  function handover() {
    return run(async () => {
      const result = needsHandover
        ? await api("staff/orders/" + paid.id + "/handover", {})
        : paid;
      onPaid({ ...paid, status: result.status }, draft);
    });
  }
  const qrisDraft =
    draft && preview === "qris"
      ? {
          id: null,
          desk: 0,
          items: JSON.stringify(order.lines),
          total: order.total,
          status: "Draf",
          qris_available: qrisAvailable,
        }
      : undefined;

  return (
    <dialog
      className="counterDialog checkoutDialog"
      ref={dialog}
      aria-labelledby="checkout-title"
      onCancel={(e) => {
        e.preventDefault();
        close();
      }}
    >
      {preview ? (
        <>
          <h2 id="checkout-title">
            {preview === "qris" ? "Pembayaran QRIS" : "Pembayaran berhasil"}
          </h2>
          <ReceiptPreview
            id={paid?.id ?? order.id}
            draftReceipt={qrisDraft}
            qris={preview === "qris"}
            onBack={close}
          />
          {error && <p role="alert">{error}</p>}
          {preview === "paid" && (
            <div className="checkoutHandover">
              {needsHandover && (
                <p>
                  Cetak dan serahkan nota kepada pelanggan, lalu lanjutkan
                  pesanan.
                </p>
              )}
              <button
                type="button"
                className="solid counterSave"
                disabled={busy}
                onClick={handover}
              >
                {needsHandover ? "Nota diserahkan" : "Selesai"}
              </button>
            </div>
          )}
        </>
      ) : (
        <form onSubmit={submit}>
          <div className="counterDialogHead">
            <h2 id="checkout-title">
              {draft ? "Pembayaran" : `Pembayaran #${order.id}`}
            </h2>
            <button type="button" disabled={busy} onClick={close}>
              ← Kembali
            </button>
          </div>
          <div className="counterTotal">
            <b>Total</b>
            <b>{rp(order.total)}</b>
          </div>
          <fieldset disabled={busy} className="counterChoice">
            <legend>Metode pembayaran</legend>
            <div>
              {[
                ["cash", "Tunai"],
                ["qris", "QRIS"],
                ["card", "Kartu / EDC"],
                ...(order.member_id ? [["deposit", "Deposit"]] : []),
              ].map(([key, label]) => (
                <label key={key}>
                  <input
                    type="radio"
                    name="pay-method"
                    checked={key === method}
                    onChange={() => {
                      setMethod(key);
                      setConfirmed(false);
                      fail("");
                    }}
                  />
                  <span>{label}</span>
                </label>
              ))}
            </div>
          </fieldset>
          {method === "cash" && (
            <>
              <label className="counterField">
                Tunai diterima
                <input
                  type="number"
                  inputMode="numeric"
                  min={order.total}
                  max="1000000000"
                  value={cash}
                  onChange={(e) => setCash(e.target.value)}
                  required
                  disabled={busy}
                />
              </label>
              <p>
                Kembalian <b>{rp(Math.max(0, Number(cash) - order.total))}</b>
              </p>
            </>
          )}
          {method === "qris" &&
            (qrisAvailable ? (
              <>
                <p>
                  Tunjukkan QRIS kepada pelanggan untuk membayar sejumlah{" "}
                  {rp(order.total)}.
                </p>
                <button type="button" onClick={() => setPreview("qris")}>
                  Lihat QRIS
                </button>
                <label className="checkoutConfirm">
                  <input
                    type="checkbox"
                    checked={confirmed}
                    onChange={(e) => setConfirmed(e.target.checked)}
                    disabled={busy}
                  />
                  Pembayaran sudah diterima di aplikasi merchant
                </label>
              </>
            ) : (
              <p role="status">
                Unggah QRIS merchant di Operasional → Pembayaran.
              </p>
            ))}
          {method === "card" && (
            <>
              <p>Proses {rp(order.total)} di mesin EDC.</p>
              <label className="checkoutConfirm">
                <input
                  type="checkbox"
                  checked={confirmed}
                  onChange={(e) => setConfirmed(e.target.checked)}
                  disabled={busy}
                />
                Transaksi sudah disetujui di EDC
              </label>
            </>
          )}
          {waiting && Boolean(order.food_order) && (
            <label className="counterField">
              Nomor pager makanan (opsional)
              <input
                type="number"
                min="1"
                max="999"
                inputMode="numeric"
                value={pager}
                onChange={(e) => setPager(e.target.value)}
                disabled={busy}
              />
            </label>
          )}
          {error && <p role="alert">{error}</p>}
          <button
            type="submit"
            className="solid counterSave"
            disabled={busy || !canPay}
          >
            {busy ? "Mencatat pembayaran…" : "Konfirmasi pembayaran"}
          </button>
          {draft && !confirmed && (
            <button type="button" className="counterSave" disabled={busy} onClick={onDiscard}>
              Batalkan pesanan
            </button>
          )}
        </form>
      )}
    </dialog>
  );
}
