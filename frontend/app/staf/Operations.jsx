import InventoryPanel from "./InventoryPanel";
import OrderHistory from "./OrderHistory";
import { MembersDirectory, TablesDirectory } from "./OperationalDirectory";
import QrisSetup from "./QrisSetup";
import ChangePassword from "../ChangePassword";
import { useEffect, useState } from "react";
import { api, rp } from "../api";

function Action({
  title,
  path,
  refresh,
  children,
  label = "Simpan",
  method = "POST",
}) {
  const [busy, set] = useState(false),
    [message, say] = useState("");
  return (
    <form
      className="opsCard opsForm"
      onSubmit={async (e) => {
        e.preventDefault();
        const form = e.currentTarget;
        const values = Object.fromEntries(new FormData(form));
        set(true);
        say("");
        try {
          await api(
            typeof path === "function" ? path(values) : path,
            values,
            null,
            method,
          );
          form.reset();
          await refresh();
          say("Tersimpan.");
        } catch (err) {
          say(err.message);
        } finally {
          set(false);
        }
      }}
    >
      <h3>{title}</h3>
      {children}
      <button className="primary" disabled={busy}>
        {label}
      </button>
      {message && <p role="status">{message}</p>}
    </form>
  );
}
const field = (caption, name, type = "text", props = {}) => (
  <label>
    {caption}
    <input name={name} type={type} required {...props} />
  </label>
);
const select = (caption, name, items, initial) => (
  <label>
    {caption}
    <select name={name} required defaultValue={initial}>
      {items.map(([id, text]) => (
        <option key={id} value={id}>
          {text}
        </option>
      ))}
    </select>
  </label>
);
export default function Operations({
  user,
  onChange,
  historyOnly = false,
  onReceipt,
  onCheckout,
}) {
  const [data, set] = useState(),
    [catalog, setCatalog] = useState([]),
    [tab, pick] = useState(historyOnly ? "Riwayat" : "Member"),
    [error, fail] = useState("");
  const admin = ["admin", "owner"].includes(user.role);
  async function refresh() {
    const values = await api("operations");
    set(values);
    onChange?.();
  }
  useEffect(() => {
    refresh().catch((e) => fail(e.message));
    if (!historyOnly && admin) {
      api("menu", {})
        .then((x) => setCatalog(x.menu))
        .catch((e) => fail(e.message));
    }
    const timer = setInterval(
      () =>
        api("operations")
          .then(set)
          .catch(() => {}),
      10000,
    );
    return () => clearInterval(timer);
  }, []);
  if (!data) return <p>{error || "Memuat operasional…"}</p>;
  return (
    <div className="opsContent">
      {!historyOnly && (
        <nav className="operNav" aria-label="Menu operasional">
          {[
            "Member",
            "Meja QR",
            "Kas",
            "Akun",
            ...(admin ? ["Stok & resep", "Pembayaran", "Staf", "Log"] : []),
          ].map((x) => (
            <button key={x} aria-pressed={x === tab} onClick={() => pick(x)}>
              {x}
            </button>
          ))}
        </nav>
      )}
      {error && <p role="alert">{error}</p>}
      {tab === "Pembayaran" && admin && <QrisSetup onChange={onChange} />}
      {tab === "Akun" && <ChangePassword />}
      {tab === "Meja QR" && (
        <TablesDirectory
          data={data}
          Action={Action}
          field={field}
          select={select}
          refresh={refresh}
        />
      )}
      {tab === "Member" && (
        <MembersDirectory
          admin={admin}
          Action={Action}
          field={field}
          select={select}
        />
      )}
      {tab === "Kas" && (
        <>
          <div className="opsCard">
            Kas tercatat <b>{rp(data.cashTotal)}</b>
          </div>
          <Action title="Mutasi kas" path="operations/cash" refresh={refresh}>
            {select("Jenis", "kind", [
              ["in", "Kas masuk"],
              ["out", "Kas keluar"],
            ])}
            {field("Jumlah", "amount", "number", { min: 1, max: 100000000 })}
            {field("Alasan", "reason", "text", { maxLength: 200 })}
          </Action>
          {data.cash.map((m) => (
            <p key={m.id}>
              {m.created_at} · {m.reason} · {rp(m.amount)}
            </p>
          ))}
        </>
      )}
      {tab === "Stok & resep" && admin && (
        <InventoryPanel
          data={data}
          catalog={catalog}
          refresh={refresh}
          Action={Action}
          field={field}
          select={select}
        />
      )}
      {tab === "Staf" && admin && (
        <>
          <Action
            title="Buat akun staf"
            path="operations/user"
            refresh={refresh}
          >
            {field("Nama", "name")}
            {field("Email", "email", "email")}
            {field("Kata sandi", "password", "password", {
              minLength: 12,
              autoComplete: "new-password",
            })}
            {select("Peran", "role", [
              ["cashier", "Kasir"],
              ["kitchen", "Dapur"],
              ["admin", "Admin"],
            ])}
          </Action>
          {data.users.map((x) => (
            <p key={x.id}>
              {x.name} · {x.email} · {x.role}
            </p>
          ))}
        </>
      )}
      {tab === "Log" &&
        admin &&
        data.activity.map((x) => (
          <p key={x.id}>
            {x.created_at} · {x.actor} · {x.action} #{x.subject}{" "}
            {x.reason && "· " + x.reason}
          </p>
        ))}
      {tab === "Riwayat" && (
        <OrderHistory
          orders={data.history}
          admin={admin}
          onReceipt={onReceipt}
          onCheckout={onCheckout}
          refresh={refresh}
          Action={Action}
          field={field}
        />
      )}
    </div>
  );
}
