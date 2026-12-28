"use client";
import { useEffect, useState } from "react";
import { api, rp } from "../api";
import { useAccount, AccountForm } from "../Account";
export default function Member() {
  const { user, set, logout, error } = useAccount();
  const [data, load] = useState(null),
    [issue, fail] = useState("");
  useEffect(() => {
    if (user?.role !== "member") return;
    const read = () =>
      api("member")
        .then(load)
        .catch((e) => fail(e.message));
    read();
    const timer = setInterval(read, 8000);
    return () => clearInterval(timer);
  }, [user]);
  return (
    <main className="ops">
      <div className="opsBar">
        <h1>Member Cafe Kuva</h1>
        <a href="/">Menu</a>
        {user && <button onClick={logout}>Keluar</button>}
      </div>
      {error && <p>{error}</p>}
      {issue && <p>{issue}</p>}
      {user === null && <AccountForm onLogin={set} member />}
      {user?.role === "member" && data && (
        <>
          <p>
            {user.name} · +{user.phone}
          </p>
          <div className="opsStats">
            <div className="opsCard">
              Saldo deposit <b>{rp(data.account?.balance ?? 0)}</b>
            </div>
            <div className="opsCard">
              Poin loyalitas <b>{data.account?.points ?? 0}</b>
            </div>
          </div>
          <h2>Riwayat pesanan</h2>
          {data.orders.map((o) => (
            <p key={o.id}>
              #{o.id} · {o.status} · {rp(o.total)}
            </p>
          ))}
          <h2>Mutasi saldo dan poin</h2>
          {data.ledger.map((l) => (
            <p key={l.id}>
              {
                { deposit: "Isi saldo", sale: "Pembelian", void: "Pembatalan" }[
                  l.action
                ]
              }{" "}
              · {rp(l.balance_delta)} · {l.points_delta} poin
            </p>
          ))}
        </>
      )}
      {user && user.role !== "member" && (
        <p>Gunakan akun member untuk melihat saldo dan poin.</p>
      )}
    </main>
  );
}
