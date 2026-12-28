"use client";

import { useEffect, useRef, useState } from "react";
import {
  ClipboardList,
  History,
  Settings2,
  Plus,
  QrCode,
  CookingPot,
  Clock3,
  LayoutDashboard,
  Sun,
  Moon,
} from "lucide-react";
import { QRCodeSVG } from "qrcode.react";
import { AccountForm, useAccount } from "../Account";
import { api, rp } from "../api";
import { LanguageSwitch, useLanguage } from "../language";
import ReceiptPreview from "./ReceiptPreview";
import Checkout from "./Checkout";
import CounterForm from "./CounterForm";
import Shift from "./Shift";
import Operations from "./Operations";
import StaffOverview from "./StaffOverview";
import KitchenBoard from "../kitchen/KitchenBoard";

const nextStatus = { Diterima: "Diracik", Diracik: "Siap", Siap: "Selesai" };
const sources = {
  qr: "QR meja",
  web: "Web",
  counter: "Kasir",
  grab: "GrabFood",
  gofood: "GoFood",
  shopeefood: "ShopeeFood",
};

function OrderList({
  orders,
  refresh,
  onNew,
  onCheckout,
  onReceipt,
  initialOrder,
}) {
  const { t, en, summary } = useLanguage();
  const [selected, select] = useState(initialOrder);
  const [busy, setBusy] = useState(false);
  const [error, fail] = useState("");
  const order = orders.find((o) => o.id === selected);
  const place = (o) =>
    o.source === "qr" && o.desk
      ? t("Meja") + " " + o.desk
      : en
        ? "Counter pickup"
        : "Ambil di konter";
  const payment = (o) =>
    o.paid_at ? (en ? "Paid" : "Lunas") : en ? "Unpaid" : "Belum lunas";
  async function act(path, body, method) {
    setBusy(true);
    fail("");
    try {
      await api(path, body, null, method);
      await refresh();
    } catch (err) {
      fail(err.message);
    } finally {
      setBusy(false);
    }
  }
  if (!orders.length)
    return (
      <div className="staffEmpty">
        <ClipboardList size={25} />
        <h2>{en ? "No active orders" : "Belum ada pesanan aktif"}</h2>
        <button className="solid" onClick={onNew}>
          <Plus size={16} />
          {en ? "New order" : "Pesanan baru"}
        </button>
      </div>
    );
  return (
    <div className="staffOrders">
      <div className="staffList" aria-label="Antrean">
        <div className="staffListHead" aria-hidden="true">
          <span>{en ? "Order" : "Pesanan"}</span>
          <span>Status</span>
          <span>Total</span>
        </div>
        {orders.map((o) => (
          <button
            key={o.id}
            type="button"
            className="staffRow"
            aria-expanded={selected === o.id}
            onClick={() => {
              select(selected === o.id ? null : o.id);
              fail("");
            }}
          >
            <span>
              <b>
                #{o.id} · {place(o)}
              </b>
              <small>
                {sources[o.source] ?? o.source}
                {o.external_ref ? " · " + o.external_ref : ""}
              </small>
            </span>
            <span className="staffOrderState">
              <b>{t(o.status)}</b>
              <small className={o.paid_at ? "" : "staffUnpaid"}>
                {payment(o)}
              </small>
            </span>
            <span className="staffTotal">{rp(o.total)}</span>
          </button>
        ))}
      </div>
      {order && (
        <article className="staffDetail">
          <div className="staffDetailHead">
            <h2>
              #{order.id} · {place(order)}
            </h2>
            <button type="button" onClick={() => select(null)}>
              {en ? "Close" : "Tutup"}
            </button>
          </div>
          <ul>
            {JSON.parse(order.items).map((x, i) => (
              <li key={i}>
                <b>
                  {x.qty} × {t(x.name)}
                </b>
                <small>{summary(x.options)}</small>
                {x.note && <small className="kitchenNote">{x.note}</small>}
              </li>
            ))}
          </ul>
          <button type="button" onClick={() => onReceipt(order.id)}>
            {en ? "View receipt" : "Lihat struk"}
          </button>
          <p className="staffDetailTotal">
            <span>Total</span>
            <b>{rp(order.total)}</b>
          </p>
          {order.paid_at && (
            <p>
              {payment(order)} · {order.payment_method?.toUpperCase()}
            </p>
          )}
          {error && <p role="alert">{t(error)}</p>}
          {!order.paid_at && (
            <button className="solid" onClick={() => onCheckout(order)}>
              {en ? "Pay" : "Bayar"}
            </button>
          )}
          {order.paid_at && nextStatus[order.status] && (
            <button
              disabled={busy}
              onClick={() =>
                act("staff/" + order.id, { status: order.status }, "PATCH")
              }
            >
              {
                {
                  Diterima: en ? "Start preparing" : "Mulai proses",
                  Diracik: en ? "Mark ready" : "Tandai siap",
                  Siap: en ? "Mark collected" : "Sudah diambil",
                }[order.status]
              }
            </button>
          )}
          {!order.paid_at && (
            <details className="opsDanger">
              <summary>{en ? "Cancel order" : "Batalkan pesanan"}</summary>
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  act("staff/orders/" + order.id + "/cancel", {
                    reason: new FormData(e.currentTarget).get("reason"),
                  });
                }}
              >
                <input
                  name="reason"
                  aria-label={en ? "Cancellation reason" : "Alasan pembatalan"}
                  placeholder={en ? "Cancellation reason" : "Alasan pembatalan"}
                  required
                  maxLength={250}
                />
                <button disabled={busy}>
                  {en ? "Confirm cancellation" : "Konfirmasi batal"}
                </button>
              </form>
            </details>
          )}
        </article>
      )}
    </div>
  );
}

function ReceiptDialog({ id, onClose }) {
  const dialog = useRef(null);
  useEffect(() => {
    dialog.current?.showModal();
  }, []);
  return (
    <dialog
      className="counterDialog checkoutDialog"
      ref={dialog}
      onCancel={onClose}
      aria-label="Pratinjau struk"
    >
      <ReceiptPreview id={id} onBack={onClose} />
    </dialog>
  );
}

export default function Staff() {
  const { user, set, logout, error: sessionError } = useAccount();
  const { en, t } = useLanguage();
  const beforeKitchen = useRef("overview");
  const [receipt, setReceipt] = useState(null);
  const [dark, setDark] = useState(false);
  useEffect(() => {
    let choice;
    try {
      choice = localStorage.getItem("kuva.staff.theme");
    } catch {}
    setDark(
      choice
        ? choice === "dark"
        : window.matchMedia("(prefers-color-scheme: dark)").matches,
    );
  }, []);
  function changeTheme() {
    setDark(!dark);
    try {
      localStorage.setItem("kuva.staff.theme", dark ? "light" : "dark");
    } catch {}
  }
  const [checkout, setCheckout] = useState(null);
  const [counterVersion, bumpCounter] = useState(0);
  const [lastReceipt, setLastReceipt] = useState(null);
  const [initialOrder, setInitialOrder] = useState(null);
  const [view, setView] = useState("overview"),
    [data, load] = useState(null),
    [error, fail] = useState(""),
    [notice, notify] = useState("");
  const [posRequested, setPosRequested] = useState(false);
  const openOwner = user?.role === "owner" && !posRequested;
  useEffect(() => {
    if (openOwner) window.location.replace("/owner");
  }, [openOwner]);
  const allowed =
    !openOwner && ["admin", "owner", "cashier"].includes(user?.role);
  async function refresh() {
    try {
      load(await api("staff"));
      fail("");
    } catch (err) {
      fail(err.message);
    }
  }
  useEffect(() => {
    if (!allowed) return;
    refresh();
    const timer = setInterval(refresh, 6000);
    return () => clearInterval(timer);
  }, [allowed, user?.id]);
  useEffect(() => {
    const initialView = new URLSearchParams(window.location.search).get("view");
    if (
      [
        "shift",
        "counter",
        "history",
        "kitchen",
        "queue",
        "operations",
      ].includes(initialView)
    ) {
      setPosRequested(true);
      setView(initialView);
    }
  }, []);
  if (openOwner)
    return (
      <div className="ops" role="status">
        {en ? "Opening business reports…" : "Membuka laporan bisnis…"}
      </div>
    );
  if (user === undefined)
    return <div className="ops">{sessionError || "Memuat sesi…"}</div>;
  if (!user)
    return (
      <div className="ops">
        <AccountForm
          onLogin={(account) => {
            if (account.role === "owner") setPosRequested(false);
            set(account);
          }}
        />
      </div>
    );
  if (!allowed)
    return (
      <div className="ops">
        <p>
          {user.role === "kitchen" ? (
            <a href="/kitchen">Buka layar dapur</a>
          ) : (
            "Akun ini tidak memiliki akses staf."
          )}
        </p>
        <button onClick={logout}>Keluar</button>
      </div>
    );

  const active =
    data?.orders.filter(
      (o) =>
        o.status === "Menunggu pembayaran" ||
        Object.hasOwn(nextStatus, o.status),
    ) ?? [];
  const waitingReceipt =
    data?.orders.filter((o) => o.status === "Menunggu nota") ?? [];
  const nav = [
    ["overview", en ? "Overview" : "Ringkasan", LayoutDashboard],
    [
      "queue",
      en ? "Queue" : "Antrean",
      ClipboardList,
      data ? active.length : undefined,
    ],
    ["history", en ? "History" : "Riwayat", History],
    ["shift", en ? "Shift" : "Shift kasir", Clock3],
    ["operations", en ? "Operations" : "Operasional", Settings2],
    ["kitchen", en ? "Kitchen" : "Dapur", CookingPot],
    ["qr", en ? "Table QR" : "QR meja", QrCode],
  ];
  const title =
    view === "counter"
      ? en
        ? "New order"
        : "Pesanan baru"
      : nav.find(([id]) => id === view)?.[1];
  const isKitchen = view === "kitchen";
  const workView = isKitchen ? beforeKitchen.current : view;
  return (
    <div className="staff ops staffShell" data-theme={dark ? "dark" : "light"}>
      <div className="staffSidebar">
        <img
          className="staffLogo"
          src="/kuva.webp"
          alt="Cafe Kuva"
          width="40"
          height="40"
        />
        <nav aria-label={en ? "Staff navigation" : "Navigasi staf"}>
          <button
            className="solid staffNew"
            aria-pressed={view === "counter"}
            onClick={() => setView("counter")}
          >
            <Plus size={18} />
            {en ? "New order" : "Pesanan baru"}
          </button>
          {nav.map(([id, label, Icon, count]) => (
            <button
              key={id}
              aria-current={view === id ? "page" : undefined}
              onClick={() => {
                if (id === "kitchen" && !isKitchen)
                  beforeKitchen.current = view;
                if (id === "queue" && !isKitchen && view !== "queue")
                  setInitialOrder(null);
                setView(id);
              }}
            >
              <Icon size={18} />
              {label}
              {count !== undefined && (
                <span className="staffCount">{count}</span>
              )}
            </button>
          ))}
        </nav>
      </div>
      <main className="staffWorkspace">
        <div className="staffTop">
          <h1>{title}</h1>
          <div className="staffAccount">
            <button
              className="themeSwitch"
              type="button"
              onClick={changeTheme}
              aria-label={
                dark
                  ? en
                    ? "Light mode"
                    : "Mode terang"
                  : en
                    ? "Dark mode"
                    : "Mode gelap"
              }
            >
              {dark ? <Sun size={17} /> : <Moon size={17} />}
              <span>
                {dark ? (en ? "Light" : "Terang") : en ? "Dark" : "Gelap"}
              </span>
            </button>
            <LanguageSwitch />
            {user.role === "owner" ? (
              <a className="businessLink" href="/owner">
                <LayoutDashboard size={16} />
                {en ? "Business reports" : "Laporan bisnis"}
              </a>
            ) : (
              <span>{user.name}</span>
            )}
            <button
              onClick={async () => {
                try {
                  await logout();
                  load(null);
                  setCheckout(null);
                  setLastReceipt(null);
                  setReceipt(null);
                  setInitialOrder(null);
                  setView("overview");
                  notify("");
                } catch (e) {
                  fail(e.message);
                }
              }}
            >
              {t("Keluar")}
            </button>
          </div>
        </div>
        {error && <p role="alert">{t(error)}</p>}
        <div hidden={isKitchen}>
          {notice && <p role="status">{notice}</p>}
          {lastReceipt && (
            <p>
              <button type="button" onClick={() => setReceipt(lastReceipt)}>
                Lihat struk #{lastReceipt}
              </button>
            </p>
          )}
          {data && (workView === "queue" || workView === "counter") && (
            <div className="staffShiftStatus">
              <Clock3 size={18} aria-hidden="true" />
              <span>
                <b>
                  {data.active_shift_id
                    ? (en ? "Shift open" : "Shift aktif") +
                      " #" +
                      data.active_shift_id
                    : en
                      ? "Register shift closed"
                      : "Shift kasir belum dibuka"}
                </b>
                {!data.active_shift_id && (
                  <small>
                    {en
                      ? "Open a shift before recording payments."
                      : "Buka shift sebelum mencatat pembayaran."}
                  </small>
                )}
              </span>
              <button
                type="button"
                className={data.active_shift_id ? "" : "solid"}
                onClick={() => setView("shift")}
              >
                {data.active_shift_id
                  ? en
                    ? "Manage shift"
                    : "Kelola shift"
                  : en
                    ? "Open shift"
                    : "Buka shift"}
              </button>
            </div>
          )}
          {!data && !error && (
            <p>{en ? "Loading orders…" : "Memuat pesanan…"}</p>
          )}
          {workView === "overview" && !data && error && (
            <button type="button" onClick={refresh}>
              {en ? "Retry" : "Coba lagi"}
            </button>
          )}
          {data && workView === "overview" && (
            <StaffOverview
              admin={["admin", "owner"].includes(user.role)}
              orders={active}
              waitingReceipt={waitingReceipt.length}
              shiftId={data.active_shift_id}
              isCurrent={!error}
              onQueue={() => {
                setInitialOrder(null);
                setView("queue");
              }}
              onOpenOrder={(id) => {
                setInitialOrder(id);
                setView("queue");
              }}
              onShift={() => setView("shift")}
              onCounter={() => setView("counter")}
              onRetry={refresh}
            />
          )}
          {data && workView === "queue" && (
            <OrderList
              key="queue"
              onCheckout={setCheckout}
              onReceipt={setReceipt}
              orders={active}
              initialOrder={initialOrder}
              refresh={refresh}
              onNew={() => setView("counter")}
            />
          )}
          {data && workView === "counter" && waitingReceipt.length > 0 && (
            <div className="opsCard">
              <h2>Nota belum diserahkan</h2>
              {waitingReceipt.map((order) => (
                <button
                  type="button"
                  key={order.id}
                  onClick={() => setCheckout(order)}
                >
                  Lanjutkan #{order.id} · {rp(order.total)}
                </button>
              ))}
            </div>
          )}
          {data && workView === "counter" && (
            <CounterForm key={counterVersion} onCheckout={setCheckout} />
          )}
          {data && (workView === "history" || workView === "operations") && (
            <Operations
              key={workView}
              user={user}
              onChange={refresh}
              historyOnly={workView === "history"}
              onReceipt={setReceipt}
              onCheckout={setCheckout}
            />
          )}
          {workView === "shift" && <Shift onChange={refresh} />}
          {data && workView === "qr" && (
            <>
              <div className="staffQrBar">
                <p>
                  {en
                    ? "Put a QR code on each table so customers can open the menu."
                    : "Letakkan kode QR di tiap meja agar pelanggan bisa membuka menu."}
                </p>
                <button onClick={() => print()}>
                  {en ? "Print table QR codes" : "Cetak QR meja"}
                </button>
              </div>
              <div className="grid staffQr">
                {data.tables.map((token, j) => (
                  <a
                    key={j}
                    href={
                      location.origin + "/#table=" + (j + 1) + "&token=" + token
                    }
                    target="_blank"
                    rel="noopener"
                  >
                    <QRCodeSVG
                      value={
                        location.origin +
                        "/#table=" +
                        (j + 1) +
                        "&token=" +
                        token
                      }
                      size={154}
                      marginSize={3}
                    />
                    <h3>
                      {t("Meja")} {j + 1}
                    </h3>
                  </a>
                ))}
              </div>
            </>
          )}
        </div>
        {isKitchen && <KitchenBoard onChange={refresh} />}
        {checkout && data && (
          <Checkout
            order={checkout}
            qrisAvailable={data.qris_available}
            onDiscard={() => {
              setCheckout(null);
              bumpCounter((n) => n + 1);
              notify("Draf pesanan dibatalkan.");
            }}
            onClose={(sale, draft) => {
              setCheckout(null);
              if (sale) {
                if (draft) bumpCounter((n) => n + 1);
                setLastReceipt(sale.id);
                if (sale.status === "Menunggu nota")
                  notify(
                    "Pembayaran tercatat. Lanjutkan penyerahan nota dari Pesanan baru.",
                  );
                refresh();
              }
            }}
            onPaid={(sale, draft) => {
              setCheckout(null);
              if (draft) bumpCounter((n) => n + 1);
              setLastReceipt(sale.id);
              notify(
                sale.status === "Selesai"
                  ? "Nota diserahkan dan pesanan selesai."
                  : "Nota diserahkan dan pembayaran tercatat.",
              );
              refresh();
            }}
          />
        )}
        {receipt && (
          <ReceiptDialog id={receipt} onClose={() => setReceipt(null)} />
        )}
      </main>
    </div>
  );
}
