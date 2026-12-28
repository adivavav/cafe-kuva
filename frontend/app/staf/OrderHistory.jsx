import { Fragment, useState } from "react";
import { ChevronDown, ChevronUp } from "lucide-react";
import { rp } from "../api";
import { useLanguage } from "../language";

const sources = {
  qr: "QR meja",
  counter: "Kasir",
  web: "Web",
  grab: "GrabFood",
  gofood: "GoFood",
  shopeefood: "ShopeeFood",
};
const methods = {
  cash: "Tunai",
  qris: "QRIS",
  card: "Kartu",
  deposit: "Deposit",
  external: "Mitra",
};
const translated = {
  "QR meja": "Table QR",
  Kasir: "Counter",
  Tunai: "Cash",
  Kartu: "Card",
  Mitra: "Partner",
  "Menunggu pembayaran": "Awaiting payment",
  "Menunggu nota": "Receipt pending",
  Batal: "Cancelled",
};
const pageSize = 15;

export default function OrderHistory({
  orders,
  admin,
  onReceipt,
  onCheckout,
  refresh,
  Action,
  field,
}) {
  const { en, t } = useLanguage();
  const label = (id, english) => (en ? english : id);
  const translate = (value) => (en ? (translated[value] ?? t(value)) : value);
  const date = new Intl.DateTimeFormat(en ? "en-GB" : "id-ID", {
    dateStyle: "short",
    timeStyle: "short",
  });
  const [query, setQuery] = useState("");
  const [filter, setFilter] = useState("all");
  const [offset, setOffset] = useState(0);
  const [selected, setSelected] = useState(null);
  const search = query.trim().replace(/^#/, "").toLowerCase();
  const filtered = orders.filter((order) => {
    const cancelled = ["Batal", "Void"].includes(order.status);
    const state = cancelled ? "cancelled" : order.paid_at ? "paid" : "unpaid";
    return (
      (filter === "all" || state === filter) &&
      (!search ||
        String(order.id).includes(search) ||
        order.external_ref?.toLowerCase().includes(search))
    );
  });
  const start = filtered.length > offset ? offset : 0;
  const visible = filtered.slice(start, start + pageSize);
  const resetList = () => {
    setOffset(0);
    setSelected(null);
  };

  return (
    <section
      className="staffLedger historyLedger"
      aria-label={label("Riwayat pesanan", "Order history")}
    >
      <div className="historyTools">
        <label>
          {label("Cari pesanan", "Find an order")}
          <input
            type="search"
            placeholder={label(
              "Nomor pesanan atau referensi",
              "Order number or reference",
            )}
            value={query}
            onChange={(e) => {
              setQuery(e.target.value);
              resetList();
            }}
          />
        </label>
        <label>
          {label("Status pembayaran", "Payment status")}
          <select
            value={filter}
            onChange={(e) => {
              setFilter(e.target.value);
              resetList();
            }}
          >
            <option value="all">{label("Semua status", "All statuses")}</option>
            <option value="paid">{label("Lunas", "Paid")}</option>
            <option value="unpaid">{label("Belum lunas", "Unpaid")}</option>
            <option value="cancelled">
              {label("Dibatalkan / Void", "Cancelled / Void")}
            </option>
          </select>
        </label>
      </div>
      {visible.length ? (
        <div className="staffLedgerScroll">
          <table aria-label={label("Daftar pesanan", "Orders")}>
            <thead>
              <tr>
                <th scope="col">{label("Pesanan", "Order")}</th>
                <th scope="col">{label("Status", "Status")}</th>
                <th scope="col" className="historyPayment">
                  {label("Pembayaran", "Payment")}
                </th>
                <th scope="col" className="ledgerAmount">
                  {label("Total", "Total")}
                </th>
              </tr>
            </thead>
            <tbody>
              {visible.map((order) => {
                const open = selected === order.id;
                const cancelled = ["Batal", "Void"].includes(order.status);
                const canPay =
                  !cancelled &&
                  (!order.paid_at || order.status === "Menunggu nota");
                const canCancel =
                  order.status === "Menunggu pembayaran" && !order.paid_at;
                const canVoid =
                  admin && order.paid_at && order.status !== "Void";
                const payment = cancelled
                  ? translate(order.status)
                  : label(
                      order.paid_at ? "Lunas" : "Belum lunas",
                      order.paid_at ? "Paid" : "Unpaid",
                    );
                const source = translate(sources[order.source] ?? order.source);
                return (
                  <Fragment key={order.id}>
                    <tr className={open ? "historySelected" : undefined}>
                      <th scope="row">
                        <button
                          type="button"
                          className="historyOrder"
                          aria-expanded={open}
                          aria-label={
                            label("Rincian pesanan", "Order details") +
                            " #" +
                            order.id
                          }
                          onClick={() => setSelected(open ? null : order.id)}
                        >
                          #{order.id}{" "}
                          {open ? (
                            <ChevronUp size={14} aria-hidden="true" />
                          ) : (
                            <ChevronDown size={14} aria-hidden="true" />
                          )}
                        </button>
                        <span className="historySource">
                          {source}
                          {order.source === "qr" && order.desk > 0
                            ? " · " + t("Meja") + " " + order.desk
                            : ""}
                        </span>
                      </th>
                      <td>
                        <span
                          className="historyStatus"
                          data-tone={
                            cancelled
                              ? "cancelled"
                              : order.status === "Selesai"
                                ? "complete"
                                : "open"
                          }
                        >
                          {translate(order.status)}
                        </span>
                      </td>
                      <td className="historyPayment">
                        {payment}
                        {order.payment_method && (
                          <small>
                            {translate(
                              methods[order.payment_method] ??
                                order.payment_method,
                            )}
                          </small>
                        )}
                        {order.paid_at && (
                          <small>
                            {date.format(
                              new Date(order.paid_at.replace(" ", "T") + "Z"),
                            )}
                          </small>
                        )}
                      </td>
                      <td className="ledgerAmount">{rp(order.total)}</td>
                    </tr>
                    {open && (
                      <tr>
                        <td colSpan={4} className="historyDetail">
                          <p>
                            {payment}
                            {order.external_ref
                              ? " · " +
                                label("Referensi", "Reference") +
                                " " +
                                order.external_ref
                              : ""}
                          </p>
                          <div className="historyActions">
                            <button
                              type="button"
                              onClick={() => onReceipt(order.id)}
                            >
                              {label("Lihat struk", "View receipt")}
                            </button>
                            {canPay && (
                              <button
                                type="button"
                                className="primary"
                                onClick={() => onCheckout?.(order)}
                              >
                                {order.paid_at
                                  ? label("Serahkan nota", "Hand over receipt")
                                  : label("Bayar", "Take payment")}
                              </button>
                            )}
                          </div>
                          {(canCancel || canVoid) && (
                            <details
                              key={canCancel ? "cancel" : "void"}
                              className="opsDanger"
                            >
                              <summary>
                                {canCancel
                                  ? label(
                                      "Batalkan pesanan",
                                      "Cancel order",
                                    )
                                  : label("Void pembayaran", "Void payment")}
                              </summary>
                              <Action
                                title={
                                  canCancel
                                    ? label(
                                        "Alasan pembatalan",
                                        "Cancellation reason",
                                      )
                                    : label("Alasan void", "Void reason")
                                }
                                path={
                                  "staff/orders/" +
                                  order.id +
                                  (canCancel ? "/cancel" : "/void")
                                }
                                refresh={refresh}
                                label={
                                  canCancel
                                    ? label(
                                        "Konfirmasi batal",
                                        "Confirm cancellation",
                                      )
                                    : label("Konfirmasi void", "Confirm void")
                                }
                              >
                                {field(
                                  label("Alasan", "Reason"),
                                  "reason",
                                  "text",
                                  { maxLength: 250 },
                                )}
                                {canVoid && (
                                  <p>
                                    {label(
                                      "Untuk pembayaran eksternal, proses pengembalian dana di penyedia pembayaran terlebih dahulu.",
                                      "For external payments, process the refund with the payment provider first.",
                                    )}
                                  </p>
                                )}
                              </Action>
                            </details>
                          )}
                        </td>
                      </tr>
                    )}
                  </Fragment>
                );
              })}
            </tbody>
          </table>
        </div>
      ) : (
        <p className="staffLedgerEmpty">
          {orders.length
            ? label("Tidak ada pesanan yang cocok.", "No matching orders.")
            : label("Belum ada riwayat pesanan.", "No orders yet.")}
        </p>
      )}
      {!!filtered.length && (
        <footer className="historyPages">
          <span>
            {start + 1}–{start + visible.length} {label("dari", "of")}{" "}
            {filtered.length} {label("pesanan terbaru", "recent orders")}
          </span>
          {filtered.length > pageSize && (
            <div>
              <button
                type="button"
                disabled={!start}
                onClick={() => {
                  setOffset(start - pageSize);
                  setSelected(null);
                }}
              >
                {label("Sebelumnya", "Previous")}
              </button>
              <button
                type="button"
                disabled={start + pageSize >= filtered.length}
                onClick={() => {
                  setOffset(start + pageSize);
                  setSelected(null);
                }}
              >
                {label("Berikutnya", "Next")}
              </button>
            </div>
          )}
        </footer>
      )}
    </section>
  );
}
