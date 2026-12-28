import { useEffect, useState } from "react";
import { RefreshCw, Coffee, ChartPie, ShoppingBasket } from "lucide-react";
import { api, rp } from "../api";
import { basePhoto } from "../Serving";
import { useLanguage } from "../language";
import "./live.css";

function CoffeeArt() {
  return (
    <svg
      className="coffeeArt"
      aria-hidden="true"
      viewBox="0 0 168 140"
      fill="none"
      stroke="currentColor"
      strokeWidth="2.2"
      strokeLinecap="round"
    >
      <ellipse cx="84" cy="110" rx="71" ry="16" fill="#436ad2" />
      <ellipse cx="84" cy="108" rx="54" ry="10" />
      <path
        d="M126 60 C168 45 160 94 119 90 L120 82 C147 82 151 57 126 69Z"
        fill="#fff2d1"
      />
      <path d="M29 52 Q30 108 75 110 Q126 114 129 52" fill="#fff2d1" />
      <ellipse cx="79" cy="52" rx="50" ry="17" fill="#fef3d9" />
      <ellipse
        cx="79"
        cy="54"
        rx="43"
        ry="12"
        fill="#985738"
        stroke="#70462e"
      />
      <path
        d="M59 53 Q64 46 80 54 Q93 46 101 53 Q97 58 80 62 Q63 58 59 53"
        fill="#fff2d1"
      />
      <path d="M68 29 C57 18 79 17 68 6 M82 28 C70 15 94 15 83 3 M95 30 Q91 25 98 18" />
      <path d="M39 72 Q46 93 66 100 M104 95 Q114 88 116 80" stroke="#be9160" />
      <g transform="translate(30 117) rotate(24)" fill="#925739">
        <ellipse rx="12" ry="7" />
        <path d="M-10 0 Q-5 -4 0 0 T10 0" />
      </g>
      <g transform="translate(130 121) rotate(-30)" fill="#925739">
        <ellipse rx="11" ry="6" />
        <path d="M-9 0 Q-4 -4 0 0 T9 0" />
      </g>
    </svg>
  );
}

export default function LiveSales({ shiftId }) {
  const { en, t } = useLanguage();
  const l = (id, eng) => (en ? eng : id);
  const [data, setData] = useState(null);
  const [error, setError] = useState(false);
  const [revision, retry] = useState(0);
  useEffect(() => {
    let cancelled = false,
      timer;
    async function read() {
      try {
        const report = await api("staff/overview");
        if (!cancelled) {
          setData(report);
          setError(false);
        }
      } catch {
        if (!cancelled) setError(true);
      } finally {
        if (!cancelled) timer = setTimeout(read, 30000);
      }
    }
    read();
    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [shiftId, revision]);
  if (error)
    return (
      <div className="overviewWarning" role="status">
        {l("Rekap belum tersedia.", "Sales unavailable.")}
        <button onClick={() => retry((x) => x + 1)}>
          <RefreshCw size={14} /> {l("Muat rekap", "Reload sales")}
        </button>
      </div>
    );
  if (!data)
    return <div role="status">{l("Memuat penjualan…", "Loading sales…")}</div>;
  if (!data.shift) return null;
  const sales = data.entries.filter((e) => e.kind === "sale");
  const gross = sales.reduce((s, e) => s + Number(e.total), 0);
  const count = sales.reduce((s, e) => s + Number(e.entries), 0);
  const net = data.entries.reduce((s, e) => s + Number(e.total), 0);
  const methods = {
    cash: [l("Tunai", "Cash"), "#487af2"],
    card: [l("Kartu", "Card"), "#52c6ce"],
    qris: ["QRIS", "#ac8df3"],
    deposit: ["Deposit", "#e9a744"],
  };
  let offset = 0;
  const segments = sales.map((e) => {
    const [name, color] = methods[e.method] ?? [e.method, "#869399"];
    const start = offset;
    offset += gross ? (Number(e.total) / gross) * 100 : 0;
    return {
      name,
      color,
      total: e.total,
      arc: color + " " + start + "% " + offset + "%",
    };
  });
  return (
    <div className="liveSales">
      <div className="salesHero">
        <CoffeeArt />
        <div>
          {l("Penjualan bersih", "Net sales")} · Shift #{data.shift.id}
        </div>
        <b>
          {net < 0 ? "−" : ""}
          {rp(Math.abs(net))}
        </b>
        <div className="salesFigures">
          <span>
            {l("Penjualan kotor", "Gross sales")}
            <b>{rp(gross)}</b>
          </span>
          <span>
            Void<b>{rp(gross - net)}</b>
          </span>
        </div>
      </div>
      <div className="salesBox">
        <h2>
          <ChartPie size={18} />
          {l("Pembayaran masuk", "Payments received")}
        </h2>
        <div className="paymentSplit">
          <div
            className="paymentRing"
            style={{
              background: gross
                ? "conic-gradient(" + segments.map((s) => s.arc).join(",") + ")"
                : "#edf1f3",
            }}
          >
            <span>
              <b>{count}</b>
              {l("transaksi", count === 1 ? "payment" : "payments")}
            </span>
          </div>
          <div>
            {segments.map((s) => (
              <div className="paymentLine" key={s.name}>
                <span>
                  <i style={{ background: s.color }} />
                  {s.name}
                </span>
                <b>{rp(s.total)}</b>
              </div>
            ))}
            {!count && l("Belum ada pembayaran.", "No payments yet.")}
          </div>
        </div>
      </div>
      <div className="salesBox">
        <h2>
          <ShoppingBasket size={18} />
          {l("Menu terlaris", "Top sellers")}
        </h2>
        {data.products.map((p) => (
          <div key={p.name} className="soldMenu">
            {p.id != null ? (
              <img src={basePhoto(p.id)} width="38" height="38" alt="" />
            ) : (
              <Coffee size={20} />
            )}
            <span>{t(p.name)}</span>
            <b>× {p.qty}</b>
          </div>
        ))}
        {!data.products.length && (
          <p>
            {l(
              "Belum ada menu terjual di shift ini.",
              "No items sold this shift.",
            )}
          </p>
        )}
      </div>
    </div>
  );
}
