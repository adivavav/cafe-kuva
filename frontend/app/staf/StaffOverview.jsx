import { useState } from "react";
import {
  ArrowRight,
  ClipboardList,
  CookingPot,
  Bell,
  Clock3,
  ReceiptText,
} from "lucide-react";
import ShiftSales from "./ShiftSales";
import LiveSales from "./LiveSales";
import { rp } from "../api";
import { useLanguage } from "../language";

const stages = [
  ["Diterima", "Pesanan masuk", "New orders", ClipboardList],
  ["Diracik", "Sedang diproses", "Preparing", CookingPot],
  ["Siap", "Siap diambil", "Ready for pickup", Bell],
];

export default function StaffOverview({
  orders,
  waitingReceipt,
  shiftId,
  isCurrent,
  onQueue,
  onOpenOrder,
  onShift,
  onCounter,
  onRetry,
  admin,
}) {
  const { en, t } = useLanguage();
  const label = (id, english) => (en ? english : id);
  const [filter, setFilter] = useState(null);
  const visible = filter
    ? orders.filter((order) => order.status === filter)
    : orders.slice(0, 5);

  return (
    <div className="staffOverview">
      {!isCurrent && (
        <div className="overviewWarning">
          <span>
            {label(
              "Data terakhir ditampilkan. Koneksi sedang terganggu.",
              "Showing the last available data. Connection interrupted.",
            )}
          </span>
          <button type="button" onClick={onRetry}>
            {label("Coba lagi", "Retry")}
          </button>
        </div>
      )}
      {admin && shiftId != null && (
        <LiveSales key={shiftId} shiftId={shiftId} />
      )}
      <div className="overviewGrid">
        <section className="overviewPanel" aria-labelledby="overview-queue">
          <div className="overviewQueueHead">
            <h2 id="overview-queue">
              {label("Antrean berjalan", "Active queue")}
            </h2>
            <button type="button" onClick={onQueue}>
              {label("Buka antrean", "Open queue")}{" "}
              <ArrowRight size={15} aria-hidden="true" />
            </button>
          </div>
          <dl className="overviewStages">
            {stages.map(([status, name, english, Icon]) => (
              <div key={status}>
                <dt>
                  <button
                    type="button"
                    data-stage={status}
                    aria-pressed={filter === status}
                    onClick={() => setFilter(filter === status ? null : status)}
                  >
                    <Icon size={17} aria-hidden="true" />
                    {label(name, english)}
                  </button>
                </dt>
                <dd>
                  {orders.filter((order) => order.status === status).length}
                </dd>
              </div>
            ))}
          </dl>
          {filter && (
            <button
              className="clearQueueFilter"
              type="button"
              onClick={() => setFilter(null)}
            >
              {label("Hapus filter", "Clear filter")}
            </button>
          )}
          {visible.length ? (
            <div className="overviewOrderList">
              <h3>
                {filter ? t(filter) : label("Pesanan terlama", "Oldest orders")}
              </h3>
              <ul>
                {visible.map((order) => (
                  <li key={order.id}>
                    <button
                      type="button"
                      onClick={() => onOpenOrder(order.id)}
                      aria-label={
                        label("Buka pesanan", "Open order") + " #" + order.id
                      }
                    >
                      <span className="overviewOrderId">
                        <strong>#{order.id}</strong>
                        <span>
                          {(typeof order.items === "string"
                            ? JSON.parse(order.items)
                            : order.items
                          )
                            .map((item) => item.qty + " × " + t(item.name))
                            .join(", ")}
                        </span>
                        {order.pager_number && (
                          <span>Pager {order.pager_number}</span>
                        )}
                      </span>
                      <span className="overviewOrderState">
                        <span
                          className="overviewDot"
                          data-stage={order.status}
                          aria-hidden="true"
                        />
                        {t(order.status)}
                      </span>
                      <span className="overviewOrderAmount">
                        {rp(order.total)}
                      </span>
                      <ArrowRight size={16} aria-hidden="true" />
                    </button>
                  </li>
                ))}
              </ul>
            </div>
          ) : (
            <div className="overviewQueueEmpty">
              <span className="overviewEmptyIcon">
                <ClipboardList size={24} aria-hidden="true" />
              </span>
              <h3>
                {filter
                  ? label(
                      "Belum ada pesanan di tahap ini",
                      "No orders in this stage",
                    )
                  : label("Antrean kosong", "The queue is empty")}
              </h3>
              <p>
                {label(
                  "Pesanan yang sedang dikerjakan akan tampil di sini.",
                  "Orders being handled will appear here.",
                )}
              </p>
            </div>
          )}
        </section>
        <div className="overviewRegister">
          <section
            className="overviewPanel overviewRegisterPanel"
            aria-labelledby="overview-shift"
          >
            <h2 id="overview-shift">
              <Clock3 size={18} />
              {label("Shift kasir", "Register shift")}
            </h2>
            <p className="overviewShiftState">
              <span
                className="overviewDot"
                data-stage={shiftId ? "Siap" : "Diterima"}
                aria-hidden="true"
              />
              {shiftId
                ? label("Aktif", "Open") + " · #" + shiftId
                : label("Belum dibuka", "Closed")}
            </p>
            {!shiftId && (
              <p>
                {label(
                  "Buka shift sebelum menerima pembayaran.",
                  "Open a shift before taking payments.",
                )}
              </p>
            )}
            <button
              className={shiftId ? "" : "primary"}
              type="button"
              onClick={onShift}
            >
              {shiftId
                ? label("Kelola shift", "Manage shift")
                : label("Buka shift", "Open shift")}
            </button>
          </section>
          <section
            className="overviewPanel overviewRegisterPanel overviewReceipts"
            aria-labelledby="overview-receipts"
          >
            <h2 id="overview-receipts">
              <ReceiptText size={18} />
              {label("Nota kasir", "Counter receipts")}
            </h2>
            <p>
              {waitingReceipt
                ? label(
                    waitingReceipt + " nota belum diserahkan.",
                    waitingReceipt +
                      (waitingReceipt === 1
                        ? " receipt to hand over."
                        : " receipts to hand over."),
                  )
                : label(
                    "Semua nota sudah diserahkan.",
                    "All receipts have been handed over.",
                  )}
            </p>
            {!!waitingReceipt && (
              <button type="button" onClick={onCounter}>
                {label("Lanjutkan penyerahan nota", "Hand over receipts")}
              </button>
            )}
          </section>
        </div>
      </div>
      {admin && <ShiftSales shiftId={shiftId} en={en} onShift={onShift} />}
    </div>
  );
}
