import { useEffect, useRef, useState } from "react";
import { Minus, Plus, Search, ShoppingBasket, X } from "lucide-react";
import { api, rp } from "../api";
import CounterMember from "./CounterMember";
import { CupLabel } from "../Brand";
import { useLanguage } from "../language";
import { Serving, basePhoto } from "../Serving";

function uuid() {
  if (crypto.randomUUID) return crypto.randomUUID();
  const bytes = crypto.getRandomValues(new Uint8Array(16));
  bytes[6] = (bytes[6] & 15) | 64;
  bytes[8] = (bytes[8] & 63) | 128;
  const hex = Array.from(bytes, (b) => b.toString(16).padStart(2, "0")).join(
    "",
  );
  return [
    hex.slice(0, 8),
    hex.slice(8, 12),
    hex.slice(12, 16),
    hex.slice(16, 20),
    hex.slice(20),
  ].join("-");
}

function ProductPhoto({ id }) {
  return (
    <span className="counterPhoto">
      <span className="counterPhotoFrame">
        <img
          src={basePhoto(id)}
          alt=""
          loading="lazy"
          width="180"
          height="180"
        />
        <CupLabel i={id} />
      </span>
    </span>
  );
}

function defaultOptions(choices) {
  return Object.fromEntries(
    Object.entries(choices).map(([key, values]) => [
      key,
      key === "Ukuran" ? "M" : key === "Gula" ? "100%" : Object.keys(values)[0],
    ]),
  );
}

function unitPrice(base, choices, options) {
  return (
    base +
    Object.entries(options).reduce(
      (sum, [key, value]) => sum + choices[key][value],
      0,
    )
  );
}

function ItemEditor({ draft, catalog, onSave, onClose }) {
  const { t, en, group, label } = useLanguage();
  const [options, setOptions] = useState(draft.options);
  const [quantity, setQuantity] = useState(draft.qty);
  const [note, setNote] = useState(draft.note);
  const dialog = useRef(null);
  const [name, base] = catalog.menu[draft.id];
  const choices = catalog.custom[draft.id];
  const price = unitPrice(base, choices, options);
  useEffect(() => {
    dialog.current?.showModal();
  }, []);
  return (
    <dialog
      className="counterDialog"
      ref={dialog}
      aria-labelledby="counter-item-title"
      onCancel={onClose}
    >
      <form
        onSubmit={(event) => {
          event.preventDefault();
          onSave({
            ...draft,
            options,
            qty: quantity,
            price,
            note: note.trim(),
          });
        }}
      >
        <div className="counterDialogHead">
          <Serving mini i={draft.id} name={t(name)} options={options} />
          <h2 id="counter-item-title">{t(name)}</h2>
          <button
            type="button"
            aria-label={en ? "Close" : "Tutup"}
            onClick={onClose}
          >
            <X size={20} />
          </button>
        </div>
        {Object.entries(choices).map(([key, values]) => (
          <fieldset className="counterChoice" key={key}>
            <legend>{group(key)}</legend>
            <div>
              {Object.entries(values).map(([value, cost]) => (
                <label key={value}>
                  <input
                    type="radio"
                    name={key}
                    value={value}
                    checked={options[key] === value}
                    onChange={() => setOptions({ ...options, [key]: value })}
                  />
                  <span>
                    {label(key, value)}
                    {cost > 0 && <small> +{rp(cost)}</small>}
                  </span>
                </label>
              ))}
            </div>
          </fieldset>
        ))}
        <label className="counterNote">
          {en ? "Kitchen note (optional)" : "Catatan dapur (opsional)"}
          <input
            value={note}
            maxLength={160}
            placeholder={
              en ? "For example, sauce on the side" : "Contoh: saus dipisah"
            }
            onChange={(e) => setNote(e.target.value)}
          />
        </label>
        <div className="counterDialogActions">
          <div
            className="counterQuantity"
            role="group"
            aria-label={en ? "Quantity" : "Jumlah"}
          >
            <button
              type="button"
              aria-label={en ? "Decrease quantity" : "Kurangi jumlah"}
              disabled={quantity <= 1}
              onClick={() => setQuantity(quantity - 1)}
            >
              <Minus size={17} />
            </button>
            <output aria-live="polite">{quantity}</output>
            <button
              type="button"
              aria-label={en ? "Increase quantity" : "Tambah jumlah"}
              disabled={quantity >= 20}
              onClick={() => setQuantity(quantity + 1)}
            >
              <Plus size={17} />
            </button>
          </div>
          <button className="solid" type="submit">
            {draft.lineId
              ? en
                ? "Save item"
                : "Simpan item"
              : en
                ? "Add to order"
                : "Tambah ke pesanan"}{" "}
            · {rp(quantity * price)}
          </button>
        </div>
      </form>
    </dialog>
  );
}

export default function CounterForm({ onCheckout }) {
  const { t, en, summary } = useLanguage();
  const msg = (id, eng) => (en ? eng : id);
  const [catalog, setCatalog] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [category, setCategory] = useState("");
  const [search, setSearch] = useState("");
  const [draft, setDraft] = useState(null);
  const [items, setItems] = useState([]);
  const [isMember, setIsMember] = useState(false);
  const [member, setMember] = useState(null);
  const [channel, setChannel] = useState("counter");
  const [external, setExternal] = useState("");
  const submission = useRef(null);
  const cart = useRef(null);

  async function load() {
    setLoading(true);
    setError("");
    try {
      setCatalog(await api("menu", {}));
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }
  useEffect(() => {
    load();
  }, []);

  if (!catalog)
    return (
      <div className="opsCard">
        {loading ? (
          <p>{msg("Memuat katalog kasir…", "Loading cashier catalog…")}</p>
        ) : (
          <>
            <p role="alert">{t(error)}</p>
            <button onClick={load}>{msg("Coba lagi", "Try again")}</button>
          </>
        )}
      </div>
    );

  const total = items.reduce((sum, item) => sum + item.qty * item.price, 0);
  const count = items.reduce((sum, item) => sum + item.qty, 0);
  const orderReady =
    items.length > 0 &&
    (!isMember || member) &&
    (channel === "counter" || external.trim());
  const query = search.toLocaleLowerCase().trim();
  const ids = (
    category ? catalog.groups[category] : Object.values(catalog.groups).flat()
  ).filter((id) =>
    [catalog.menu[id][0], t(catalog.menu[id][0])].some((name) =>
      name.toLocaleLowerCase().includes(query),
    ),
  );

  function choose(id) {
    const defaults = defaultOptions(catalog.custom[id]);
    setDraft({ id, options: defaults, qty: 1, note: "" });
  }
  function saveItem(line) {
    setItems((current) =>
      line.lineId
        ? current.map((item) => (item.lineId === line.lineId ? line : item))
        : [...current, { ...line, lineId: uuid() }],
    );
    setDraft(null);
    setError("");
  }
  function submit(event) {
    event.preventDefault();
    if (!orderReady) return;
    setError("");
    const body = {
      member_id: isMember ? member?.id : null,
      channel,
      external_ref: channel === "counter" ? null : external.trim(),
      items: items.map(({ id, qty, options, note }) => ({
        id,
        qty,
        options,
        note,
      })),
      total,
    };
    const signature = JSON.stringify(body);
    if (submission.current?.signature !== signature)
      submission.current = { signature, key: uuid() };
    onCheckout({
      ...body,
      key: submission.current.key,
      food_order: items.some((item) => item.id >= 6),
      lines: items.map(({ id, qty, options, price, note }) => ({
        name: catalog.menu[id][0],
        qty,
        options,
        price,
        note,
      })),
    });
  }

  return (
    <div className="counterLayout">
      <div className="counterCatalog">
        <div className="counterCatalogHead">
          <h2>{msg("Pilih menu", "Choose items")}</h2>
          <label className="counterSearch">
            <Search size={17} aria-hidden="true" />
            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              aria-label={msg("Cari menu", "Search menu")}
              placeholder={msg("Cari nama menu", "Search by name")}
            />
          </label>
        </div>
        <div
          className="counterCategories"
          aria-label={msg("Kategori menu", "Menu categories")}
        >
          {["", ...Object.keys(catalog.groups)].map((key) => (
            <button
              key={key}
              type="button"
              aria-pressed={category === key}
              onClick={() => setCategory(key)}
            >
              {key ? t(key) : msg("Semua", "All")}
            </button>
          ))}
        </div>
        {ids.length ? (
          <div className="counterProducts">
            {ids.map((id) => (
              <button
                type="button"
                className="counterProduct"
                key={id}
                disabled={items.length >= 30}
                onClick={() => choose(id)}
              >
                <ProductPhoto id={id} />
                <span className="counterProductInfo">
                  <b>{t(catalog.menu[id][0])}</b>
                  <span>
                    {rp(
                      unitPrice(
                        catalog.menu[id][1],
                        catalog.custom[id],
                        defaultOptions(catalog.custom[id]),
                      ),
                    )}
                  </span>
                </span>
              </button>
            ))}
          </div>
        ) : (
          <p>
            {msg(
              "Menu tidak ditemukan. Coba kata pencarian lain.",
              "No items found. Try a different search.",
            )}
          </p>
        )}
        {items.length >= 30 && (
          <p role="status">
            {msg(
              "Batas pesanan 30 baris. Edit atau hapus item di keranjang.",
              "This order has reached 30 lines. Edit or remove a cart item.",
            )}
          </p>
        )}
      </div>
      <form className="counterCart" ref={cart} onSubmit={submit}>
        <fieldset>
          <div className="counterCartHead">
            <ShoppingBasket size={21} aria-hidden="true" />
            <h2>{msg("Pesanan", "Order")}</h2>
            <span aria-live="polite">{count} item</span>
          </div>
          {items.length > 0 ? (
            <ul className="counterCartItems">
              {items.map((item) => (
                <li key={item.lineId}>
                  <div>
                    <b>
                      {item.qty} × {t(catalog.menu[item.id][0])}
                    </b>
                    <span>{rp(item.qty * item.price)}</span>
                  </div>
                  <small>{summary(item.options)}</small>
                  {item.note && (
                    <small className="kitchenNote">{item.note}</small>
                  )}
                  <div className="counterLineActions">
                    <button type="button" onClick={() => setDraft(item)}>
                      {msg("Edit", "Edit")}
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        setItems(
                          items.filter((other) => other.lineId !== item.lineId),
                        )
                      }
                    >
                      {msg("Hapus", "Remove")}
                    </button>
                  </div>
                </li>
              ))}
            </ul>
          ) : (
            <p className="counterCartEmpty">
              {msg(
                "Pilih menu untuk menambahkan item.",
                "Choose an item to start the order.",
              )}
            </p>
          )}

          <p className="counterFulfillment">
            <b>{msg("Ambil di konter", "Pickup at the counter")}</b>
          </p>
          <CounterMember
            member={member}
            onSelect={setMember}
            enabled={isMember}
            setEnabled={setIsMember}
          />
          <details
            className="counterMore"
            open={channel === "counter" ? undefined : true}
          >
            <summary>{msg("Pesanan mitra", "Delivery partners")}</summary>
            <label className="counterField">
              {msg("Sumber pesanan", "Order source")}
              <select
                value={channel}
                onChange={(e) => {
                  setChannel(e.target.value);
                  setExternal("");
                }}
              >
                <option value="counter">{msg("Kasir", "Counter")}</option>
                <option value="grab">GrabFood</option>
                <option value="gofood">GoFood</option>
                <option value="shopeefood">ShopeeFood</option>
              </select>
            </label>
            {channel !== "counter" && (
              <label className="counterField">
                {msg("Nomor pesanan mitra", "Partner order number")}
                <input
                  required
                  value={external}
                  onChange={(e) => setExternal(e.target.value)}
                  maxLength={100}
                />
              </label>
            )}
          </details>
          <div className="counterTotal">
            <b>Total</b>
            <b>{rp(total)}</b>
          </div>
          {error && <p role="alert">{t(error)}</p>}
          <button
            type="submit"
            className="solid counterSave"
            disabled={!orderReady}
          >
            {msg("Lanjut bayar", "Continue to payment")}
          </button>
          {items.length > 0 && (
            <button
              type="button"
              className="counterSave"
              onClick={() => {
                setItems([]);
                setMember(null);
                setIsMember(false);
                submission.current = null;
              }}
            >
              {msg("Batalkan draf", "Discard draft")}
            </button>
          )}
        </fieldset>
      </form>
      {items.length > 0 && (
        <button
          type="button"
          className="solid counterJump"
          onClick={() => cart.current?.scrollIntoView({ block: "start" })}
        >
          <ShoppingBasket size={18} />
          {msg("Lihat pesanan", "View order")} · {count} · {rp(total)}
        </button>
      )}
      {draft && (
        <ItemEditor
          draft={draft}
          catalog={catalog}
          onSave={saveItem}
          onClose={() => setDraft(null)}
        />
      )}
    </div>
  );
}
