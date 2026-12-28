import { useState } from "react";
import { useLanguage } from "../language";
import EnrollMember from "./EnrollMember";
import { showPhone, useMemberSearch } from "./memberSearch";

export default function CounterMember({
  member,
  onSelect,
  enabled,
  setEnabled,
  busy,
}) {
  const { en } = useLanguage();
  const [enrolling, setEnrolling] = useState(false);
  const search = useMemberSearch({ enabled: enabled && !member });
  return (
    <fieldset className="counterChoice counterMember" disabled={busy}>
      <legend>{en ? "Customer" : "Pelanggan"}</legend>
      <div>
        {[
          [false, en ? "Non-member" : "Nonmember"],
          [true, "Member"],
        ].map(([value, label]) => (
          <label key={label}>
            <input
              type="radio"
              name="memberMode"
              checked={enabled === value}
              onChange={() => {
                setEnabled(value);
                if (!value) {
                  onSelect(null);
                  search.change("");
                }
              }}
            />
            <span>{label}</span>
          </label>
        ))}
      </div>
      {enabled &&
        (member ? (
          <div className="counterMemberSelected">
            <div>
              <b>{member.name}</b>
              <small>
                {showPhone(member.phone)} · {member.points ?? 0}{" "}
                {en ? "points" : "poin"}
              </small>
            </div>
            <button
              type="button"
              onClick={() => {
                onSelect(null);
                search.change("");
              }}
            >
              {en ? "Change" : "Ganti"}
            </button>
          </div>
        ) : (
          <div className="counterMemberLookup">
            <label className="counterField">
              {en ? "Search member" : "Cari member"}
              <input
                type="search"
                placeholder={
                  en ? "Name or mobile number" : "Nama atau nomor HP"
                }
                value={search.query}
                onChange={(e) => search.change(e.target.value)}
                maxLength={100}
              />
            </label>
            {search.error && <p role="alert">{search.error}</p>}
            {search.loading && (
              <small role="status">{en ? "Searching…" : "Mencari…"}</small>
            )}
            {search.result &&
              (search.result.data.length ? (
                <ul className="counterMemberResults">
                  {search.result.data.map((row) => (
                    <li key={row.id}>
                      <button type="button" onClick={() => onSelect(row)}>
                        <b>{row.name}</b>
                        <small>{showPhone(row.phone)}</small>
                      </button>
                    </li>
                  ))}
                </ul>
              ) : (
                <small>
                  {en ? "No member found." : "Member tidak ditemukan."}
                </small>
              ))}
            {search.result?.last_page > 1 && (
              <div className="memberPagination">
                <button
                  type="button"
                  disabled={search.page <= 1}
                  onClick={() => search.setPage(search.page - 1)}
                >
                  ‹
                </button>
                <small>
                  {search.page} / {search.result.last_page}
                </small>
                <button
                  type="button"
                  disabled={search.page >= search.result.last_page}
                  onClick={() => search.setPage(search.page + 1)}
                >
                  ›
                </button>
              </div>
            )}
            <button type="button" onClick={() => setEnrolling(true)}>
              {en ? "Register member" : "Daftar member"}
            </button>
          </div>
        ))}
      {enrolling && (
        <EnrollMember
          onClose={() => setEnrolling(false)}
          onCreated={(row) => {
            onSelect(row);
            setEnrolling(false);
          }}
        />
      )}
    </fieldset>
  );
}
