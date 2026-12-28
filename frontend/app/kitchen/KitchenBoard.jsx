import { useCallback, useEffect, useRef, useState } from "react";
import {
  Bell,
  Check,
  ClipboardList,
  CookingPot,
  RefreshCw,
  Timer,
} from "lucide-react";
import { api } from "../api";

import { useLanguage } from "../language";

const lanes = [
  {
    status: "Diterima",
    id: "received",
    name: "Pesanan masuk",
    english: "New orders",
    action: "Mulai proses",
    actionEn: "Start preparing",
    empty: "Belum ada pesanan masuk.",
    emptyEn: "No new orders.",
    Icon: ClipboardList,
  },
  {
    status: "Diracik",
    id: "preparing",
    name: "Sedang diproses",
    english: "Preparing",
    action: "Tandai siap",
    actionEn: "Mark ready",
    empty: "Belum ada pesanan diproses.",
    emptyEn: "No orders in preparation.",
    Icon: CookingPot,
  },
  {
    status: "Siap",
    id: "ready",
    name: "Siap diambil",
    english: "Ready for pickup",
    action: "Sudah diambil",
    actionEn: "Mark collected",
    empty: "Belum ada pesanan siap.",
    emptyEn: "No orders ready for pickup.",
    Icon: Check,
  },
];
const channelNames = {
  qr: ["QR meja", "Table QR"],
  web: ["Web", "Web"],
  counter: ["Kasir", "Counter"],
  grab: ["GrabFood", "GrabFood"],
  gofood: ["GoFood", "GoFood"],
  shopeefood: ["ShopeeFood", "ShopeeFood"],
};

function Ticket({ order, lane, now, pending, locked, advance }) {
  const { en, t, summary } = useLanguage();
  const source = channelNames[order.source]?.[Number(en)] ?? order.source;
  const minutes = Math.max(
    0,
    Math.floor(
      (now - Date.parse(order.queued_at.replace(" ", "T") + "Z")) / 60000,
    ),
  );
  const items = JSON.parse(order.items);
  return (
    <article
      className="kdsTicket"
      aria-label={(en ? "Order" : "Pesanan") + " #" + order.id}
    >
      <div className="kdsTicketTop">
        <div>
          <h3>#{order.id}</h3>
          <p>
            {source}
            {order.desk > 0 && order.source === "qr"
              ? " · " + t("Meja") + " " + order.desk
              : ""}
          </p>
        </div>
        {Number.isFinite(minutes) && (
          <span className="kdsAge">
            <Timer size={15} aria-hidden="true" />
            {minutes} {en ? "min" : "mnt"}
          </span>
        )}
      </div>
      <ul className="kdsLines">
        {items.map((item, index) => (
          <li key={index}>
            <span
              className="kdsQty"
              aria-label={item.qty + " " + (en ? "units" : "porsi")}
            >
              {item.qty}×
            </span>
            <div>
              <h4>{t(item.name)}</h4>
              {Object.keys(item.options).length > 0 && (
                <p>{summary(item.options)}</p>
              )}
              {item.note && (
                <p className="kdsNote">
                  <b>{en ? "Note" : "Catatan"}</b> {item.note}
                </p>
              )}
            </div>
          </li>
        ))}
      </ul>
      {order.pager_number !== null && order.pager_number !== undefined && (
        <div className="kdsPager">
          <Bell size={18} aria-hidden="true" />
          <b>Pager {order.pager_number}</b>
          {lane.id === "ready" && (
            <span>
              {en ? "Call from the pager base" : "Panggil lewat pemancar"}
            </span>
          )}
        </div>
      )}
      <button
        className="primary kdsAction"
        disabled={locked}
        onClick={() => advance(order)}
      >
        {pending
          ? en
            ? "Updating…"
            : "Memperbarui…"
          : en
            ? lane.actionEn
            : lane.action}
      </button>
    </article>
  );
}

export default function KitchenBoard({ onChange }) {
  const { en } = useLanguage();
  const [orders, load] = useState(null),
    [issue, fail] = useState(""),
    [actionError, failAction] = useState("");
  const [pending, setPending] = useState(null),
    [synced, setSynced] = useState(null),
    [now, setNow] = useState(Date.now);
  const [mobile, setMobile] = useState("received");
  const requestVersion = useRef(0),
    mutation = useRef(false);

  const refresh = useCallback(async () => {
    if (mutation.current) return;
    const version = ++requestVersion.current;
    try {
      const data = await api("kitchen");
      if (version === requestVersion.current) {
        load(data.orders);
        setSynced(Date.now());
        fail("");
      }
    } catch (e) {
      if (version === requestVersion.current) fail(e.message);
    }
  }, []);

  useEffect(() => {
    refresh();
    const refreshTimer = setInterval(refresh, 5000);
    const clock = setInterval(() => setNow(Date.now()), 15000);
    return () => {
      requestVersion.current++;
      clearInterval(refreshTimer);
      clearInterval(clock);
    };
  }, [refresh]);

  async function advance(order) {
    if (mutation.current) return;
    mutation.current = true;
    const version = ++requestVersion.current;
    setPending(order.id);
    failAction("");
    let failed = false;
    try {
      await api("staff/" + order.id, { status: order.status }, null, "PATCH");
      if (version !== requestVersion.current) return;
      const current = lanes.findIndex((lane) => lane.status === order.status);
      const next = lanes[current + 1]?.status;
      load((items) =>
        next
          ? items.map((item) =>
              item.id === order.id ? { ...item, status: next } : item,
            )
          : items.filter((item) => item.id !== order.id),
      );
      setSynced(Date.now());
      fail("");
      onChange?.();
    } catch (error) {
      failed = true;
      if (version === requestVersion.current) failAction(error.message);
    } finally {
      mutation.current = false;
      if (version === requestVersion.current) {
        setPending(null);
        if (failed) refresh();
      }
    }
  }

  const grouped = lanes.map((lane) => ({
    ...lane,
    orders: (orders ?? []).filter((order) => order.status === lane.status),
  }));
  return (
    <section
      className="kds kdsDisplay"
      aria-label={en ? "Kitchen orders" : "Pesanan dapur"}
    >
      <div className="kdsToolbar">
        <div className="kdsConnection" role="status">
          <span
            className={issue ? "isOffline" : synced ? "isLive" : ""}
            aria-hidden="true"
          />
          {issue
            ? en
              ? "Connection interrupted"
              : "Koneksi terganggu"
            : synced
              ? (en ? "Updated at " : "Diperbarui pukul ") +
                new Date(synced).toLocaleTimeString(en ? "en-GB" : "id-ID", {
                  hour: "2-digit",
                  minute: "2-digit",
                  second: "2-digit",
                })
              : en
                ? "Connecting…"
                : "Menghubungkan…"}
        </div>
        <button type="button" onClick={refresh} disabled={pending !== null}>
          <RefreshCw size={16} aria-hidden="true" />
          {en ? "Refresh" : "Muat ulang"}
        </button>
      </div>
      {(issue || actionError) && (
        <p className="kdsError" role="alert">
          {actionError || issue}
        </p>
      )}
      <nav
        className="kdsTabs"
        aria-label={en ? "Order status" : "Status pesanan"}
      >
        {grouped.map((lane) => (
          <button
            type="button"
            key={lane.id}
            aria-pressed={mobile === lane.id}
            onClick={() => setMobile(lane.id)}
          >
            {en ? lane.english : lane.name} <span>{lane.orders.length}</span>
          </button>
        ))}
      </nav>
      <div className="kdsBoard">
        {grouped.map((lane) => (
          <section
            key={lane.id}
            className={"kdsLane " + lane.id}
            data-selected={mobile === lane.id}
            aria-labelledby={"kds-" + lane.id}
          >
            <div className="kdsLaneHead">
              <lane.Icon size={19} aria-hidden="true" />
              <h2 id={"kds-" + lane.id}>{en ? lane.english : lane.name}</h2>
              <span>{lane.orders.length}</span>
            </div>
            <div className="kdsLaneBody">
              {lane.orders.length > 0 ? (
                lane.orders.map((order) => (
                  <Ticket
                    key={order.id}
                    order={order}
                    lane={lane}
                    now={now}
                    pending={pending === order.id}
                    locked={pending !== null}
                    advance={advance}
                  />
                ))
              ) : (
                <p className="kdsEmpty">
                  {orders === null
                    ? en
                      ? "Loading orders…"
                      : "Memuat pesanan…"
                    : en
                      ? lane.emptyEn
                      : lane.empty}
                </p>
              )}
            </div>
          </section>
        ))}
      </div>
    </section>
  );
}
