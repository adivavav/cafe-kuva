"use client";
import { useState } from "react";
import { api } from "./api";
export default function ChangePassword() {
  const [message, set] = useState(""),
    [busy, lock] = useState(false);
  return (
    <details className="opsCard">
      <summary>Ganti kata sandi</summary>
      <form
        className="opsForm"
        onSubmit={async (e) => {
          e.preventDefault();
          const form = e.currentTarget;
          const data = Object.fromEntries(new FormData(form));
          lock(true);
          set("");
          try {
            await api("session/password", data);
            form.reset();
            set("Kata sandi diperbarui.");
          } catch (err) {
            set(err.message);
          } finally {
            lock(false);
          }
        }}
      >
        <label>
          Kata sandi saat ini
          <input
            name="current"
            type="password"
            autoComplete="current-password"
            maxLength={128}
            required
          />
        </label>
        <label>
          Kata sandi baru
          <input
            name="password"
            type="password"
            autoComplete="new-password"
            minLength={12}
            maxLength={72}
            required
          />
        </label>
        <button className="primary" disabled={busy}>
          Simpan kata sandi
        </button>
        {message && <p role="status">{message}</p>}
      </form>
    </details>
  );
}
