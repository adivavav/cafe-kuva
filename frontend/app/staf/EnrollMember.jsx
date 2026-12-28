import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { QRCodeSVG } from "qrcode.react";
import { api } from "../api";

export default function EnrollMember({ onClose, onCreated }) {
  const dialog = useRef(null),
    busy = useRef(false);
  const [saving, setSaving] = useState(false),
    [error, fail] = useState("");
  useEffect(() => {
    dialog.current?.showModal();
  }, []);
  async function submit(e) {
    e.preventDefault();
    e.stopPropagation();
    if (busy.current) return;
    const form = e.currentTarget;
    busy.current = true;
    setSaving(true);
    fail("");
    try {
      const result = await api(
        "staff/members",
        Object.fromEntries(new FormData(form)),
      );
      form.reset();
      onCreated(result.member);
    } catch (err) {
      fail(err.message);
    } finally {
      busy.current = false;
      setSaving(false);
    }
  }
  return createPortal(
    <dialog
      className="counterDialog"
      ref={dialog}
      aria-labelledby="enroll-title"
      onCancel={(e) => {
        if (saving) e.preventDefault();
        else onClose();
      }}
    >
      <div className="counterDialogHead">
        <h2 id="enroll-title">Daftar member</h2>
        <button type="button" disabled={saving} onClick={onClose}>
          ← Kembali
        </button>
      </div>
      <form onSubmit={submit}>
        <fieldset disabled={saving} className="counterChoice">
          <label className="counterField">
            Nama pelanggan
            <input name="name" required maxLength={100} autoComplete="off" />
          </label>
          <label className="counterField">
            Nomor HP pelanggan
            <input
              name="phone"
              type="tel"
              inputMode="tel"
              placeholder="08xxxxxxxxxx"
              required
              maxLength={32}
              autoComplete="off"
            />
          </label>
          {error && <p role="alert">{error}</p>}
          <button type="submit" className="solid">
            {saving ? "Mendaftarkan…" : "Daftar dan pilih member"}
          </button>
        </fieldset>
      </form>
      <details>
        <summary>Daftar mandiri untuk akses dasbor</summary>
        <QRCodeSVG
          value={location.origin + "/member?daftar=1"}
          size={130}
          marginSize={3}
        />
        <p>
          Jika pelanggan ingin masuk ke dasbor, gunakan QR ini untuk daftar
          mandiri sebelum kasir membuat member.
        </p>
      </details>
    </dialog>,
    document.body,
  );
}
