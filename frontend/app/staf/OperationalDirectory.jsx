import { useState } from "react";
import { useMemberSearch, showPhone } from "./memberSearch";
import { rp } from "../api";
import EnrollMember from "./EnrollMember";

const states = { open: "Tersedia", reserved: "Reservasi", closed: "Ditutup" };

export function TablesDirectory({ data, Action, field, select, refresh }) {
  const [selected, pick] = useState(null);
  const table = data.tables.find((x) => x.id === selected);
  const active = data.activeByTable ?? {};
  return (
    <div className="operDirectory">
      <div className="operIntro">
        <div>
          <h2>Meja QR</h2>
          <p>Atur nama meja dan ketersediaan pemesanan QR.</p>
        </div>
        <span>
          {data.tables.filter((x) => x.state === "open").length} /{" "}
          {data.tables.length} tersedia
        </span>
      </div>
      <div className="operSplit">
        <div className="operRows">
          <div className="operTableRow operHead">
            <span>Meja</span>
            <span>Status</span>
            <span>Pesanan aktif</span>
          </div>
          {data.tables.map((row) => (
            <button
              key={row.id}
              type="button"
              className="operTableRow"
              aria-expanded={selected === row.id}
              onClick={() => pick(selected === row.id ? null : row.id)}
            >
              <b>{row.label}</b>
              <span className={"operState " + row.state}>
                {states[row.state]}
              </span>
              <span>{active[row.id] ?? 0}</span>
            </button>
          ))}
        </div>
        {table && (
          <div className="operDetail">
            <button
              type="button"
              className="operClose"
              onClick={() => pick(null)}
            >
              Tutup
            </button>
            <Action
              title={"Edit " + table.label}
              key={table.id + "-" + table.label + "-" + table.state}
              path={"operations/table/" + table.id}
              refresh={refresh}
            >
              {field("Nama meja", "label", "text", {
                defaultValue: table.label,
                maxLength: 60,
              })}
              {select("Status", "state", Object.entries(states), table.state)}
            </Action>
          </div>
        )}
      </div>
    </div>
  );
}

export function MembersDirectory({ admin, Action, field, select }) {
  const [selected, pick] = useState(null),
    [enroll, setEnroll] = useState(false);
  const search = useMemberSearch({ browse: true, interval: 6000 });
  const member = search.result?.data.find((x) => x.id === selected);
  return (
    <div className="operDirectory">
      <div className="operIntro">
        <div>
          <h2>Member & poin</h2>
          <p>Setiap Rp10.000 dalam satu pesanan lunas menghasilkan 1 poin.</p>
        </div>
        <button type="button" className="solid" onClick={() => setEnroll(true)}>
          Daftar member
        </button>
      </div>
      <label className="operSearch">
        Cari member
        <input
          type="search"
          placeholder="Nama atau nomor HP"
          value={search.query}
          onChange={(e) => {
            pick(null);
            search.change(e.target.value);
          }}
          maxLength={100}
        />
      </label>
      {search.error && <p role="alert">{search.error}</p>}
      {search.loading && <p role="status">Memuat member…</p>}
      <div className="operSplit">
        <div className="operRows">
          <div className="operMemberRow operHead">
            <span>Nama dan nomor HP</span>
            <span>Poin</span>
            <span>Deposit</span>
          </div>
          {search.result?.data.map((row) => (
            <button
              key={row.id}
              type="button"
              className="operMemberRow"
              aria-expanded={selected === row.id}
              onClick={() => pick(selected === row.id ? null : row.id)}
            >
              <span>
                <b>{row.name}</b>
                <small>{showPhone(row.phone)}</small>
              </span>
              <b>{row.points}</b>
              <span>{rp(row.balance)}</span>
            </button>
          ))}
          {search.result?.data.length === 0 && (
            <p className="operEmpty">Member tidak ditemukan.</p>
          )}
        </div>
        {member && (
          <div className="operDetail">
            <button
              type="button"
              className="operClose"
              onClick={() => pick(null)}
            >
              Tutup
            </button>
            {!member.phone && admin && (
              <Action
                title="Tautkan nomor HP"
                path={"staff/members/" + member.id + "/phone"}
                method="PATCH"
                refresh={search.refresh}
              >
                <p>
                  Verifikasi pemilik akun sebelum menautkan nomor. Poin dan
                  deposit lama tetap tersimpan.
                </p>
                {field("Nomor HP", "phone", "tel", {
                  maxLength: 32,
                  placeholder: "08xxxxxxxxxx",
                })}
              </Action>
            )}
            <Action
              title={"Deposit · " + member.name}
              path={"operations/deposit/" + member.id}
              refresh={search.refresh}
              label="Catat deposit"
            >
              <p>
                Saldo {rp(member.balance)} · {member.points} poin
              </p>
              {field("Jumlah deposit", "amount", "number", {
                min: 1,
                max: 10000000,
              })}
              {select("Metode", "method", [
                ["cash", "Tunai"],
                ["qris", "QRIS"],
                ["card", "Kartu"],
              ])}
            </Action>
          </div>
        )}
      </div>
      {search.result?.last_page > 1 && (
        <div className="memberPagination">
          <button
            type="button"
            disabled={search.page <= 1}
            onClick={() => {
              pick(null);
              search.setPage(search.page - 1);
            }}
          >
            Sebelumnya
          </button>
          <small>
            {search.page} / {search.result.last_page}
          </small>
          <button
            type="button"
            disabled={search.page >= search.result.last_page}
            onClick={() => {
              pick(null);
              search.setPage(search.page + 1);
            }}
          >
            Berikutnya
          </button>
        </div>
      )}
      {enroll && (
        <EnrollMember
          onClose={() => setEnroll(false)}
          onCreated={(row) => {
            setEnroll(false);
            search.change(row.phone);
            pick(row.id);
          }}
        />
      )}
    </div>
  );
}
