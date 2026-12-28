"use client";
import { useEffect, useState, useRef } from "react";
import {
  LayoutDashboard,
  Wallet,
  NotebookPen,
  Package,
  UsersRound,
  Menu,
  CalendarDays,
  ChevronDown,
  Sun,
  Moon,
  RefreshCw,
  ArrowUpRight,
  ReceiptText,
  ShoppingBag,
  ChartColumn,
} from "lucide-react";
import { api, rp } from "../api";
import { useAccount, AccountForm } from "../Account";
import { tables, download } from "./reports";
import "./owner.css";
import { LanguageSwitch } from "../language";
import { useOwnerLanguage } from "./locale";
import OwnerActions from "./OwnerActions";
import Reconcile from "./Reconcile";

const tabs = [
  ["Ringkasan", LayoutDashboard],
  ["Keuangan", Wallet],
  ["Catat biaya", NotebookPen],
  ["Stok & HPP", Package],
  ["Staf & aktivitas", UsersRound],
];
function periodLabel({ from, to }, en) {
  const fmt = new Intl.DateTimeFormat(en ? "en-GB" : "id-ID", {
    day: "numeric",
    month: "short",
    year: "numeric",
    timeZone: "UTC",
  });
  const a = new Date(from),
    b = new Date(to);
  return fmt.formatRange && a <= b
    ? fmt.formatRange(a, b)
    : fmt.format(a) + " – " + fmt.format(b);
}
const dateNow = () =>
  new Date().toLocaleDateString("sv-SE", { timeZone: "Asia/Jakarta" });
const shiftDate = (day, n) =>
  new Date(Date.parse(day) + n * 86400000).toISOString().slice(0, 10);
const money = (n) => (n === null ? "Belum lengkap" : rp(n));

function Table({ data: [title, head, rows], print = false }) {
  const { tr } = useOwnerLanguage();
  const [limit, more] = useState(15);
  return (
    <div className="oBox oTable">
      <h2>{title}</h2>
      {!rows.length ? (
        <p>{tr("Belum ada data.")}</p>
      ) : (
        <>
          <div className="oScroll">
            <table>
              <thead>
                <tr>
                  {head.map((s) => (
                    <th key={s}>{s}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {rows.slice(0, print ? rows.length : limit).map((row, i) => (
                  <tr key={i}>
                    {row.map((s, j) => (
                      <td key={j}>
                        {typeof s === "number" &&
                        [
                          "Rupiah",
                          "IDR",
                          "Expected cash",
                          "Counted cash",
                          "Difference",
                          "Purchase price",
                          "Kas sistem",
                          "Kas aktual",
                          "Selisih",
                          "Harga beli",
                        ].includes(head[j])
                          ? rp(s)
                          : (s ?? "—")}
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          {!print && rows.length > limit && (
            <button onClick={() => more(limit + 30)}>
              {tr("Tampilkan lagi")}
            </button>
          )}
        </>
      )}
    </div>
  );
}

function Summary({ d, go }) {
  const { en, tr } = useOwnerLanguage();
  const [hour, setHour] = useState(false);
  const points = hour
    ? d.hours.map((n, h) => [String(h).padStart(2, "0") + ".00", n])
    : Object.entries(d.daily);
  const peak = Math.max(1, ...points.map((p) => p[1]));
  const [focus, choose] = useState(null);
  const top = Object.entries(d.products)
    .filter((p) => p[1] > 0)
    .slice(0, 5);
  const selected = points[focus] || points.find((p) => p[1] === peak);
  const low = d.ingredients.filter((i) => i.stock <= (i.minimum ?? 0));
  return (
    <>
      <div className="oStats">
        {[
          [
            "Penjualan bersih",
            rp(d.net),
            d.previous
              ? (((d.net - d.previous) * 100) / d.previous).toFixed(1) +
                (en ? "% vs. previous period" : "% dari periode sebelumnya")
              : (en ? "Previous period " : "Periode sebelumnya ") + rp(0),
            Wallet,
          ],
          ["Transaksi", d.count, "Sudah dibayar, di luar void", ReceiptText],
          [
            "Rata-rata belanja",
            d.count ? rp(Math.round(d.net / d.count)) : "—",
            "Per transaksi",
            ShoppingBag,
          ],
          [
            "Est. laba bersih",
            tr(money(d.profit)),
            d.profit === null
              ? "Periksa HPP dan bahan terbuang"
              : "Sesuai biaya tercatat",
            ChartColumn,
          ],
        ].map(([key, v, caption, Icon]) => (
          <div key={key} className="oBox">
            <div>
              <Icon size={18} />
              {tr(key)}
            </div>
            <b>{v}</b>
            <small>{tr(caption)}</small>
          </div>
        ))}
      </div>
      <div className="oSplit">
        <div className="oBox">
          <div className="oLine">
            <h2>{tr(hour ? "Jam ramai · WIB" : "Penjualan harian")}</h2>
            <button
              onClick={() => {
                setHour(!hour);
                choose(null);
              }}
            >
              {tr(hour ? "Lihat omzet" : "Lihat jam ramai")}
            </button>
          </div>
          <p aria-live="polite">
            {selected
              ? selected[0] +
                " · " +
                (hour
                  ? selected[1] +
                    (en
                      ? selected[1] === 1
                        ? " transaction"
                        : " transactions"
                      : " transaksi")
                  : rp(selected[1]))
              : tr("Belum ada penjualan")}
          </p>
          <div className="oPlot" data-month={points.length <= 31}>
            {points.map(([x, n], i) => (
              <button
                type="button"
                key={x}
                title={x + " · " + (hour ? n : rp(n))}
                onMouseMove={() => choose(i)}
                onFocus={() => choose(i)}
                onClick={() => choose(i)}
                aria-label={x + " " + n}
                data-active={selected?.[0] === x}
              >
                <i style={{ height: n ? (n / peak) * 100 + "%" : "2px" }} />
                <span>
                  {points.length < 12 || i % Math.ceil(points.length / 8) === 0
                    ? hour
                      ? x.slice(0, 2)
                      : x.slice(8)
                    : ""}
                </span>
              </button>
            ))}
          </div>
        </div>
        <div className="oBox">
          <h2>{tr("Menu terlaris")}</h2>
          {top.map(([name, n]) => (
            <div className="oRank" key={name}>
              <div className="oLine">
                {name}
                <b>
                  {n} {en ? "sold" : "terjual"}
                </b>
              </div>
              <div>
                <i style={{ width: (n / top[0][1]) * 100 + "%" }} />
              </div>
            </div>
          ))}
          {!top.length && <p>{tr("Belum ada menu terjual.")}</p>}
          <button onClick={() => go(1)}>
            {tr("Semua menu")}
            <ArrowUpRight size={16} />
          </button>
        </div>
      </div>
      <div className="oSplit">
        <Table data={tables(d, tr)[1]} />
        <div className="oBox">
          <h2>{tr("Perlu diperiksa")}</h2>
          <button onClick={() => go(3)}>
            {low.length}{" "}
            {en
              ? low.length === 1
                ? "ingredient at minimum stock"
                : "ingredients at minimum stock"
              : "bahan di batas minimum"}
          </button>
          <p>
            {low.map((i) => i.name).join(", ") ||
              tr("Tidak ada peringatan stok.")}
          </p>
          <button onClick={() => go(4)}>
            {d.shifts.filter((s) => s.difference !== 0).length}{" "}
            {en ? "shifts with cash discrepancies" : "shift dengan selisih kas"}
          </button>
        </div>
      </div>
    </>
  );
}

function Entry({ d, price, onSaved }) {
  const { en, tr } = useOwnerLanguage();
  const [id, pick] = useState("");
  const [busy, lock] = useState(false),
    [msg, say] = useState("");
  const key = useRef(null);
  const item = d.ingredients.find((i) => String(i.id) === id);
  if (price && !d.ingredients.length)
    return (
      <div className="oBox">
        <p>
          {en ? "First, add ingredients under " : "Tambahkan bahan di "}
          <a href="/staf?view=operations">
            {en ? "Operations → Stock & recipes" : "Operasional → Stok & resep"}
          </a>
          .
        </p>
      </div>
    );
  return (
    <form
      className="oBox"
      onSubmit={async (e) => {
        e.preventDefault();
        const form = e.currentTarget;
        lock(true);
        say("");
        try {
          const body = Object.fromEntries(new FormData(form));
          if (!price) {
            key.current ??= crypto.randomUUID();
            body.request_id = key.current;
          }
          await api(price ? "owner/price" : "owner/expense", body);
          form.reset();
          pick("");
          key.current = null;
          say("Tersimpan.");
          onSaved();
        } catch (err) {
          say(err.message);
        } finally {
          lock(false);
        }
      }}
    >
      <h2>
        {tr(price ? "Harga beli & batas stok" : "Tambah biaya operasional")}
      </h2>
      <p>
        {price
          ? tr(
              "Harga berlaku untuk pesanan dan waste berikutnya. Atur takaran melalui Stok & resep di halaman staf.",
            )
          : tr(
              "Catat biaya satu kali. Kas keluar di POS hanya mencatat pergerakan uang. Jangan masukkan pembelian bahan yang sudah masuk HPP.",
            )}
      </p>
      <div className="oFields">
        {price ? (
          <>
            <label>
              {tr("Bahan")}
              <select
                name="ingredient_id"
                required
                value={id}
                onChange={(e) => pick(e.target.value)}
              >
                <option value="">{tr("Pilih bahan")}</option>
                {d.ingredients.map((i) => (
                  <option key={i.id} value={i.id}>
                    {i.name}
                  </option>
                ))}
              </select>
            </label>
            <label>
              {tr("Harga beli (Rp)")}
              <input
                key={"p" + id}
                name="price"
                type="number"
                min="1"
                required
                defaultValue={item?.price ?? ""}
              />
            </label>
            <label>
              {tr("Isi pembelian")} ({item?.unit || tr("satuan")})
              <input
                key={"q" + id}
                name="quantity"
                type="number"
                min="1"
                required
                defaultValue={item?.quantity ?? ""}
              />
            </label>
            <label>
              {tr("Stok minimum")}
              <input
                key={"m" + id}
                name="minimum"
                type="number"
                min="0"
                required
                defaultValue={item?.minimum ?? 0}
              />
            </label>
          </>
        ) : (
          <>
            <label>
              {tr("Tanggal")}
              <input
                type="date"
                name="day"
                defaultValue={d.dates.to}
                max={dateNow()}
                required
              />
            </label>
            <label>
              {tr("Kategori")}
              <select name="category">
                {[
                  "Gaji",
                  "Sewa",
                  "Listrik",
                  "Air",
                  "Internet",
                  "Perawatan",
                  "Pajak",
                  "Lainnya",
                ].map((s) => (
                  <option key={s} value={s}>
                    {tr(s)}
                  </option>
                ))}
              </select>
            </label>
            <label>
              {tr("Nominal (Rp)")}
              <input
                type="number"
                name="amount"
                required
                min="1"
                max="1000000000"
              />
            </label>
            <label>
              {tr("Keterangan")}
              <input name="note" required maxLength={180} />
            </label>
          </>
        )}
        <button className="oPrimary" disabled={busy}>
          {tr(price ? "Simpan harga" : "Simpan biaya")}
        </button>
      </div>
      <span role="status">{tr(msg)}</span>
    </form>
  );
}

function Dashboard({ logout }) {
  const { en, tr } = useOwnerLanguage();
  const today = dateNow();
  const dialog = useRef(null);
  const [tools, showTools] = useState(false);
  function go(i) {
    selectTab(i);
    showTools(false);
    window.scrollTo(0, 0);
  }
  const [tab, selectTab] = useState(0),
    [period, setPeriod] = useState({
      from: today.slice(0, 8) + "01",
      to: today,
    }),
    [d, set] = useState(null),
    [error, fail] = useState(""),
    [tick, refresh] = useState(0),
    [dark, theme] = useState(false);
  useEffect(() => {
    try {
      theme(
        (localStorage.getItem("kuva.staff.theme") ??
          (matchMedia("(prefers-color-scheme:dark)").matches
            ? "dark"
            : "light")) === "dark",
      );
    } catch {}
  }, []);
  useEffect(() => {
    let active = true,
      timer;
    async function load() {
      try {
        const result = await api("owner/report?" + new URLSearchParams(period));
        if (active) {
          set(result);
          fail("");
        }
      } catch (e) {
        if (active) {
          set(null);
          fail(e.message);
        }
      } finally {
        if (active) timer = setTimeout(load, 60000);
      }
    }
    load();
    return () => {
      active = false;
      clearTimeout(timer);
    };
  }, [period, tick]);
  const data = d && tables(d, tr);
  function filter(next) {
    showTools(false);
    set(null);
    fail("");
    setPeriod(next);
  }
  return (
    <div className="owner" data-dark={dark}>
      <div
        className="oRail"
        role="navigation"
        aria-label={tr("Navigasi pemilik")}
      >
        <div className="oLogo">
          <img width="42" height="42" src="/kuva.webp" alt="Cafe Kuva" />
          {tr("Pemilik")}
        </div>
        <div className="oTabs">
          {tabs.map(([name, Icon], i) => (
            <button
              key={name}
              aria-label={tr(name)}
              aria-current={i === tab ? "page" : undefined}
              onClick={() => go(i)}
            >
              <Icon size={20} />
              <span className="oWide">{tr(name)}</span>
              <span className="oShort">
                {tr(["Beranda", "Keuangan", "Biaya", "Stok", "Staf"][i])}
              </span>
            </button>
          ))}
        </div>
        <OwnerActions logout={logout} dialog={dialog} />
      </div>
      <div className="oBody">
        <div className="oLine">
          <h1>{tr(tab === 0 ? "Ringkasan bisnis" : tabs[tab][0])}</h1>
          <div className="oTools">
            <div className="oWide">
              <LanguageSwitch />
            </div>
            <button
              aria-label={tr(dark ? "Terang" : "Gelap")}
              onClick={() => {
                theme(!dark);
                try {
                  localStorage.setItem(
                    "kuva.staff.theme",
                    dark ? "light" : "dark",
                  );
                } catch {}
              }}
            >
              {dark ? <Sun size={16} /> : <Moon size={16} />}
              <span className="oWide">{tr(dark ? "Terang" : "Gelap")}</span>
            </button>
            <button
              aria-label={tr("Muat ulang")}
              onClick={() => refresh(tick + 1)}
            >
              <RefreshCw size={16} />
            </button>
            <button
              className="oShort"
              aria-label={tr("Menu pemilik")}
              onClick={() => dialog.current.showModal()}
            >
              <Menu size={19} />
            </button>
          </div>
        </div>
        <button
          className="oShort oPeriod"
          aria-expanded={tools}
          aria-controls="ownerTools"
          onClick={() => showTools(!tools)}
        >
          <CalendarDays size={17} />
          {periodLabel(period, en)}
          <span>{tr("Filter & ekspor")}</span>
          <ChevronDown size={16} />
        </button>
        <div id="ownerTools" className="oLine" data-open={tools}>
          <form
            key={period.from + period.to}
            className="oTools"
            onSubmit={(e) => {
              e.preventDefault();
              filter(Object.fromEntries(new FormData(e.currentTarget)));
            }}
          >
            <select
              aria-label={tr("Periode")}
              value=""
              onChange={(e) =>
                filter({
                  from:
                    e.target.value === "month"
                      ? today.slice(0, 8) + "01"
                      : shiftDate(today, 1 - Number(e.target.value)),
                  to: today,
                })
              }
            >
              <option value="" disabled>
                {tr("Pilih periode")}
              </option>
              <option value="1">{tr("Hari ini")}</option>
              <option value="7">{tr("7 hari terakhir")}</option>
              <option value="month">{tr("Bulan ini")}</option>
              <option value="30">{tr("30 hari terakhir")}</option>
            </select>
            <input
              aria-label={tr("Mulai")}
              type="date"
              name="from"
              defaultValue={period.from}
              max={today}
              required
            />
            –
            <input
              aria-label={tr("Sampai")}
              type="date"
              name="to"
              defaultValue={period.to}
              max={today}
              required
            />
            <button>{tr("Terapkan")}</button>
          </form>
          {d && (
            <div className="oTools">
              {["xlsx", "csv"].map((fmt) => (
                <button
                  key={fmt}
                  onClick={() =>
                    download(d, fmt, tr).catch(() =>
                      fail("Ekspor gagal. Coba ulang."),
                    )
                  }
                >
                  {fmt === "xlsx" ? "Excel" : "CSV"}
                </button>
              ))}
              <button className="oPrimary" onClick={() => window.print()}>
                {tr("Cetak / PDF")}
              </button>
            </div>
          )}
        </div>
        {error && <p role="alert">{tr(error)}</p>}
        {!d && !error && <p>{tr("Memuat laporan…")}</p>}
        {d && (
          <>
            <small>
              <span className="oWide">
                {tr("Periode")} {d.dates.from} {en ? "to" : "hingga"}{" "}
                {d.dates.to} WIB ·{" "}
              </span>
              {tr("Diperbarui setiap menit")}
            </small>
            {(d.missing > 0 || d.wasteMissing > 0) && (
              <div className="oNotice">
                {d.missing > 0 &&
                  d.missing +
                    (en
                      ? d.missing === 1
                        ? " transaction has no recorded cost. "
                        : " transactions have no recorded cost. "
                      : " transaksi belum memiliki HPP. ")}
                {d.wasteMissing > 0 &&
                  d.wasteMissing +
                    (en
                      ? " waste records lack cost data. "
                      : " catatan bahan terbuang belum memiliki biaya. ")}
                {tr("Laba bersih belum dapat dihitung.")}
              </div>
            )}
            {tab === 0 && <Summary d={d} go={go} />}
            {tab === 1 && (
              <p>
                {en
                  ? "Sales use payment dates and exclude voided receipts. Cash flow follows the dates of payments and refunds. Profit estimates use base recipes and recorded expenses."
                  : "Penjualan mengikuti tanggal pembayaran dan mengecualikan nota void. Arus kas mengikuti waktu uang masuk atau dikembalikan. Estimasi laba memakai resep dasar dan biaya yang dicatat."}
              </p>
            )}
            {(tab === 2 || tab === 3) && (
              <Entry
                key={tab}
                d={d}
                price={tab === 3}
                onSaved={() => refresh(tick + 1)}
              />
            )}
            {tab === 1 && (
              <>
                <Reconcile data={d} onSaved={() => refresh(tick + 1)} />
                <Table data={data[14]} />
              </>
            )}
            {tab === 3 && (
              <Reconcile history data={d} onSaved={() => refresh(tick + 1)} />
            )}
            {[[], [0, 1, 2, 3, 11, 12, 13], [2], [8, 9, 10], [4, 5, 6, 7]][
              tab
            ].map((i) => (
              <Table key={i} data={data[i]} />
            ))}
          </>
        )}
      </div>
      {d && (
        <div className="oPrint">
          <h1>{tr("Cafe Kuva · Laporan pemilik")}</h1>
          <p>
            {d.dates.from} – {d.dates.to} WIB ·{" "}
            {en
              ? "Estimates based on recipes and recorded expenses."
              : "Estimasi berdasarkan resep dan biaya tercatat."}
          </p>
          {data.map((row) => (
            <Table key={row[0]} data={row} print />
          ))}
        </div>
      )}
    </div>
  );
}

export default function Owner() {
  const { en, tr } = useOwnerLanguage();
  const { user, set, logout, error, retrySession } = useAccount();
  useEffect(() => {
    document.title = en ? "Cafe Kuva · Owner" : "Cafe Kuva · Pemilik";
  }, [en]);
  if (user?.role === "owner") return <Dashboard logout={logout} />;
  if (user === undefined) {
    return (
      <div className="ownerPending">
        <img
          src="/kuva-192.png"
          alt="Cafe Kuva"
          width="76"
          height="76"
          fetchPriority="high"
        />
        {error ? (
          <div role="alert">
            <p>
              {en
                ? "Could not verify your session. Check your connection."
                : "Sesi belum bisa diperiksa. Cek koneksi internet."}
            </p>
            <button onClick={retrySession}>{en ? "Retry" : "Coba lagi"}</button>
          </div>
        ) : (
          <div
            role="status"
            aria-label={en ? "Checking session" : "Memeriksa sesi"}
          />
        )}
      </div>
    );
  }
  return (
    <div className="ops ownerLogin">
      <div>
        <LanguageSwitch />
        <h1>Owner · Cafe Kuva</h1>
        {user ? (
          <>
            <p>{tr("Akun ini tidak memiliki akses ke laporan pemilik.")}</p>
            <button onClick={logout}>{tr("Keluar dan ganti akun")}</button>
          </>
        ) : (
          <AccountForm onLogin={set} english={en} />
        )}
      </div>
    </div>
  );
}
