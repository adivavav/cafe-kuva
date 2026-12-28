"use client";
import { useEffect, useState, useRef } from "react";
import {
  ShoppingBag,
  ArrowLeft,
  ArrowRight,
  X,
  Minus,
  Plus,
} from "lucide-react";
import { useLanguage, LanguageSwitch, details } from "./language";
import { api, rp } from "./api";
import { Brand, CupLabel } from "./Brand";
import { ProductImage, Serving, basePhoto } from "./Serving";
import { palette, useMotion } from "./motion";
function Photo({ i, eager }) {
  return (
    <span className="photo thumb">
      <ProductImage
        mini
        src={basePhoto(i)}
        loading={eager ? "eager" : "lazy"}
      />
      <CupLabel i={i} />
    </span>
  );
}
function Counter({ n, set }) {
  const { t } = useLanguage();
  return (
    <div className="counter">
      <button aria-label={t("Kurangi")} onClick={() => set(n - 1)}>
        <Minus size={15} />
      </button>
      {n}
      <button
        aria-label={t("Tambah")}
        disabled={n >= 20}
        onClick={() => set(n + 1)}
      >
        <Plus size={15} />
      </button>
    </div>
  );
}
export default function Menu() {
  const { en, t, label: choiceLabel, group, summary } = useLanguage();
  const [data, load] = useState(),
    [i, pick] = useState(2),
    [opts, choose] = useState({}),
    [qty, count] = useState(1),
    [cart, save] = useState([]),
    [panel, show] = useState(""),
    [error, warn] = useState(""),
    [busy, lock] = useState(false),
    [order, track] = useState();
  const [pickup, setPickup] = useState(false);
  const [attempt, retry] = useState(0);
  const [rich, setRich] = useState(false);
  const [quiet, setQuiet] = useState(false);
  const category = Object.keys(data?.groups || {}).find((k) =>
    data.groups[k].includes(i),
  );
  const ids = data?.groups[category] || [];
  const menuOrder = Object.values(data?.groups || {}).flat();
  const { stageRef, sceneRef, select, step } = useMotion(
    !!data,
    ids,
    menuOrder,
    i,
    (j) => {
      pick(j);
      choose({});
      count(1);
    },
    quiet,
  );
  useEffect(() => {
    const motion = window.matchMedia("(prefers-reduced-motion: reduce)");
    const desktop = window.matchMedia("(min-width: 920px) and (pointer: fine)");
    const connection = navigator.connection;
    const update = () => {
      setQuiet(motion.matches || Boolean(connection?.saveData));
      setRich(desktop.matches && !motion.matches && !connection?.saveData);
    };
    update();
    for (const media of [motion, desktop]) {
      if (media.addEventListener) media.addEventListener("change", update);
      else media.addListener(update);
    }
    connection?.addEventListener?.("change", update);
    return () => {
      for (const media of [motion, desktop]) {
        if (media.removeEventListener)
          media.removeEventListener("change", update);
        else media.removeListener(update);
      }
      connection?.removeEventListener?.("change", update);
    };
  }, []);
  const key = useRef(),
    dialog = useRef(),
    categoryBar = useRef();
  useEffect(() => {
    const bar = categoryBar.current;
    const active = bar?.querySelector('[aria-pressed="true"]');
    if (!active || bar.scrollWidth <= bar.clientWidth) return;
    const button = active.getBoundingClientRect();
    const track = bar.getBoundingClientRect();
    const inset = 12;
    if (button.left < track.left + inset)
      bar.scrollLeft -= track.left + inset - button.left;
    else if (button.right > track.right - inset)
      bar.scrollLeft += button.right - (track.right - inset);
  }, [category, en]);
  useEffect(() => {
    let active = true;
    api("menu", Object.fromEntries(new URLSearchParams(location.hash.slice(1))))
      .then((d) => {
        if (!active) return;
        try {
          const bag = JSON.parse(localStorage.getItem("bag" + d.table) || "[]");
          if (Array.isArray(bag))
            save(
              bag.filter(
                (entry) => d.menu[entry?.id] && entry.options && entry.qty > 0,
              ),
            );
        } catch {}
        load(d);
        try {
          const receipt = sessionStorage.getItem("sip" + d.table);
          if (receipt)
            api("status", { receipt })
              .then((o) => {
                if (active) track({ ...o, receipt });
              })
              .catch(() => {});
        } catch {}
      })
      .catch((e) => {
        if (active) warn(e.message);
      });
    return () => {
      active = false;
    };
  }, [attempt]);
  const receipt = order?.receipt;
  const cancelled = ["Batal", "Void"].includes(order?.status);
  const completed =
    cancelled || (order?.status === "Selesai" && Boolean(order.paid_at));
  useEffect(() => {
    if (!receipt || completed) return;
    let active = true;
    let checking = false;
    async function refreshStatus() {
      if (document.hidden || checking) return;
      checking = true;
      try {
        const result = await api("status", { receipt });
        if (active) track({ ...result, receipt });
      } catch {
      } finally {
        checking = false;
      }
    }
    const timer = setInterval(refreshStatus, 5000);
    document.addEventListener("visibilitychange", refreshStatus);
    return () => {
      active = false;
      clearInterval(timer);
      document.removeEventListener("visibilitychange", refreshStatus);
    };
  }, [receipt, completed]);
  useEffect(() => {
    const node = dialog.current;
    if (!node) return;
    if (panel) {
      if (node.open) return;
      if (typeof node.showModal === "function") node.showModal();
      else {
        node.classList.add("menuDialogFallback");
        node.setAttribute("open", "");
        node.querySelector("button")?.focus();
      }
    } else if (typeof node.close === "function" && node.open) node.close();
    else node.removeAttribute("open");
  }, [panel]);
  if (!data)
    return (
      <main className="menuLoad">
        <Brand compact />
        <p role={error ? "alert" : "status"}>
          {t(error || "Menyiapkan menu…")}
        </p>
        {error && (
          <button
            type="button"
            onClick={() => {
              warn("");
              retry((n) => n + 1);
            }}
          >
            {en ? "Try again" : "Coba lagi"}
          </button>
        )}
      </main>
    );
  const { menu: catalog, custom, groups, table } = data,
    choices = custom[i],
    menu = catalog.map(([n, p, d], j) => [
      t(n),
      p,
      en ? (details[j]?.[1] ?? d) : d,
    ]),
    [name, base, desc] = menu[i],
    [bg, accent, light] = palette[i];
  const options = Object.fromEntries(
    Object.entries(choices).map(([k, v]) => [
      k,
      opts[k] ??
        (k === "Ukuran" ? "M" : k === "Gula" ? "100%" : Object.keys(v)[0]),
    ]),
  );
  const dish = i >= 6;
  const price =
    base + Object.entries(options).reduce((s, [k, v]) => s + choices[k][v], 0);
  const total = cart.reduce((s, x) => s + x.qty * x.price, 0);
  function update(items) {
    key.current = null;
    save(items);
    try {
      localStorage.setItem("bag" + table, JSON.stringify(items));
    } catch {}
    warn("");
  }
  async function submit() {
    lock(true);
    warn("");
    try {
      key.current ??=
        crypto.randomUUID?.() ||
        "xxxxxxxx-xxxx-4xxx-8xxx-xxxxxxxxxxxx".replace(/x/g, () =>
          (crypto.getRandomValues(new Uint8Array(1))[0] % 16).toString(16),
        );
      const o = await api("orders", {
        online: !table && pickup,
        table,
        token: new URLSearchParams(location.hash.slice(1)).get("token"),
        items: cart,
        key: key.current,
        total,
      });
      track(o);
      update([]);
      show("Status pesanan");
      try {
        sessionStorage.setItem("sip" + table, o.receipt);
      } catch {}
    } catch (e) {
      warn(e.message);
    } finally {
      lock(false);
    }
  }
  return (
    <main
      className="customerMenu"
      data-quiet={quiet}
      style={{ "--bg": bg, "--a": accent, "--light": light }}
    >
      <header>
        <Brand compact />
        <div className="menuHeaderActions">
          <LanguageSwitch />
          <div className="menuDeskCart">
            <span className="deskLabel">
              {table ? t("Meja") + " " + table : t("Pratinjau")}
            </span>
            <button
              className="solid"
              aria-label={t("Keranjang")}
              onClick={() => show("Keranjang")}
            >
              <ShoppingBag size={17} /> {cart.reduce((s, x) => s + x.qty, 0)}
            </button>
          </div>
        </div>
        <nav aria-label={en ? "Menu navigation" : "Navigasi menu"}>
          <button onClick={() => show("Menu")}>Menu</button>
          <button onClick={() => show("Status pesanan")}>{t("Pesanan")}</button>
        </nav>
      </header>
      <div
        className="categories"
        ref={categoryBar}
        role="group"
        aria-label={t("Kategori menu")}
      >
        {Object.entries(groups).map(([label, list]) => (
          <button
            key={t(label)}
            aria-pressed={label === category}
            onClick={() => {
              if (label !== category) select(list[0]);
            }}
          >
            {t(label)}
          </button>
        ))}
      </div>
      <section className={dish ? "dish" : "drink"}>
        <article>
          <h1>{name}</h1>
          <p>{desc}</p>
          <b>{rp(price)}</b>
        </article>
        <div className="stage" ref={stageRef}>
          <div className="scene" ref={sceneRef}>
            <div className="hero">
              <Serving i={i} name={name} options={options} />
            </div>
            {!dish &&
              ["food" + i * 2, "food" + (i * 2 + 1), "cut" + i].map(
                (asset, j) => (
                  <div className={"particle p" + j} key={j}>
                    <img
                      draggable="false"
                      alt=""
                      decoding="async"
                      fetchPriority="low"
                      src={(rich ? "/" : "/menu-detail/") + asset + ".webp"}
                    />
                  </div>
                ),
              )}
          </div>
          <div className="slider">
            <button aria-label={t("Sebelumnya")} onClick={() => step(-1)}>
              <ArrowLeft />
            </button>
            <div className="menuThumbnails">
              {ids.map((j) => (
                <button
                  key={menu[j][0]}
                  className={i === j ? "active" : ""}
                  aria-label={menu[j][0]}
                  aria-pressed={i === j}
                  style={{ "--thumb-tint": palette[j][0] }}
                  onClick={() => select(j)}
                >
                  <Photo i={j} eager />
                </button>
              ))}
            </div>
            <button aria-label={t("Berikutnya")} onClick={() => step(1)}>
              <ArrowRight />
            </button>
          </div>
        </div>
        <aside>
          <div className="customOptions">
            <div className="customHeader">
              <h3>{en ? "Customize your order" : "Sesuaikan pesanan"}</h3>
              <div className="miniPreview">
                <Serving mini i={i} options={options} name={name} />
                <div>
                  <strong>{name}</strong>
                  <b aria-live="polite">{rp(price * qty)}</b>
                </div>
              </div>
            </div>
            {Object.entries(choices).map(([k, v]) => (
              <div className="group" key={k}>
                <small>{group(k)}</small>
                <div>
                  {Object.entries(v).map(([label, cost]) => (
                    <button
                      key={t(label)}
                      aria-pressed={options[k] === label}
                      onClick={() => choose({ ...opts, [k]: label })}
                    >
                      {choiceLabel(k, label)}
                      {!!cost && (
                        <span className="menuOptionPrice"> +{rp(cost)}</span>
                      )}
                    </button>
                  ))}
                </div>
              </div>
            ))}
          </div>
          <footer>
            <Counter n={qty} set={(v) => count(Math.max(1, v))} />
            <button
              className="solid"
              disabled={cart.length >= 30}
              onClick={() => {
                update([...cart, { id: i, qty, options, price }]);
                show("Keranjang");
              }}
            >
              {t("Tambah")} · {rp(qty * price)}
            </button>
          </footer>
        </aside>
      </section>
      <dialog
        ref={dialog}
        aria-label={t(panel)}
        onCancel={(e) => (busy ? e.preventDefault() : show(""))}
      >
        <h3>
          {t(panel)}
          <button
            aria-label={t("Tutup")}
            disabled={busy}
            onClick={() => show("")}
          >
            <X />
          </button>
        </h3>
        {panel === "Menu" &&
          Object.entries(groups).map(([label, list]) => (
            <div key={t(label)} className="sublist">
              <small>{t(label)}</small>
              {list.map((j) => (
                <button
                  className="row"
                  key={j}
                  onClick={() => {
                    window.scrollTo(0, 0);
                    select(j);
                    show("");
                  }}
                >
                  <Photo i={j} />
                  {menu[j][0]} <b>{rp(menu[j][1])}</b>
                </button>
              ))}
            </div>
          ))}
        {panel === "Keranjang" && (
          <>
            {cart.length === 0
              ? t("Keranjang masih kosong.")
              : cart.map((x, j) => (
                  <div className="line" key={j}>
                    <Serving
                      mini
                      i={x.id}
                      name={menu[x.id][0]}
                      options={x.options}
                    />
                    <b>
                      {menu[x.id][0]} · {rp(x.price * x.qty)}
                    </b>
                    <p>{summary(x.options)}</p>
                    <Counter
                      n={x.qty}
                      set={(v) => {
                        if (!busy)
                          update(
                            cart
                              .map((y, l) => (j === l ? { ...y, qty: v } : y))
                              .filter((y) => y.qty),
                          );
                      }}
                    />
                  </div>
                ))}
            <button className="more" onClick={() => show("Menu")}>
              + {t("Tambah menu lain")}
            </button>
            <p>Subtotal {rp(total)}</p>
            {!table && (
              <label>
                <input
                  type="checkbox"
                  checked={pickup}
                  onChange={(e) => setPickup(e.target.checked)}
                />
                {en ? "Order for pickup" : "Pesan untuk diambil di kafe"}
              </label>
            )}
            <p>
              {table
                ? t("Meja") + " " + table + " · " + t("Bayar di kasir")
                : en
                  ? "Pickup at the cafe"
                  : "Ambil di kafe"}
            </p>
            {error && <p role="alert">{t(error)}</p>}
            <button
              className="solid"
              disabled={(!table && !pickup) || !cart.length || busy}
              onClick={submit}
            >
              {busy ? t("Mengirim…") : t("Pesan") + " · " + rp(total)}
            </button>
          </>
        )}
        {panel === "Status pesanan" &&
          (order ? (
            <>
              <p>
                {t("Pesanan terakhir")} #{order.id} ·{" "}
                {table
                  ? t("Meja") + " " + table
                  : en
                    ? "Pickup"
                    : "Ambil di kafe"}
              </p>
              <h2>
                {cancelled
                  ? en
                    ? "Order cancelled"
                    : "Pesanan dibatalkan"
                  : t(order.status)}
              </h2>
              {rp(order.total)}
              {!cancelled && (
                <>
                  {" "}
                  ·{" "}
                  {order.paid_at
                    ? en
                      ? "Paid"
                      : "Lunas"
                    : t("Bayar di kasir")}
                </>
              )}
            </>
          ) : (
            t("Belum ada pesanan.")
          ))}
      </dialog>
    </main>
  );
}
