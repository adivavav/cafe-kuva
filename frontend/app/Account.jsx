"use client";
import { useEffect, useState } from "react";
import { api } from "./api";
export function useAccount() {
  const [user, set] = useState(undefined),
    [error, fail] = useState("");
  const [attempt, retry] = useState(0);
  useEffect(() => {
    const controller = new AbortController();
    let disposed = false;
    const timer = setTimeout(() => controller.abort(), 10000);
    // Skip the discarded mount when React replays effects in development.
    queueMicrotask(async () => {
      if (disposed) return;
      try {
        const session = await api("session", undefined, controller);
        if (session.user === undefined) throw Error("Sesi tidak tersedia.");
        if (!disposed) set(session.user);
      } catch (e) {
        if (!disposed)
          fail(controller.signal.aborted ? "Waktu tunggu habis." : e.message);
      } finally {
        clearTimeout(timer);
      }
    });
    return () => {
      disposed = true;
      clearTimeout(timer);
      controller.abort();
    };
  }, [attempt]);
  return {
    user,
    error,
    retrySession: () => {
      fail("");
      retry((n) => n + 1);
    },
    set,
    logout: async () => {
      await api("session/logout", {});
      set(null);
    },
  };
}
export function AccountForm({ onLogin, member = false, english = false }) {
  const [register, toggle] = useState(false),
    [busy, lock] = useState(false),
    [error, fail] = useState("");
  useEffect(() => {
    if (member && new URLSearchParams(location.search).get("daftar") === "1")
      toggle(true);
  }, [member]);
  return (
    <form
      className="accountForm"
      onSubmit={async (e) => {
        e.preventDefault();
        fail("");
        lock(true);
        try {
          const d = await api(
            register ? "session/register" : "session/login",
            Object.fromEntries(new FormData(e.currentTarget)),
          );
          onLogin(d.user);
        } catch (err) {
          fail(err.message);
        } finally {
          lock(false);
        }
      }}
    >
      <h2>
        {register
          ? "Daftar member"
          : member
            ? "Masuk member"
            : english
              ? "Owner sign-in"
              : "Masuk staf"}
      </h2>
      {register && (
        <label>
          Nama
          <input name="name" autoComplete="name" required maxLength={100} />
        </label>
      )}
      <label>
        {member ? "Nomor HP" : "Email"}
        <input
          name={member ? "phone" : "email"}
          type={member ? "tel" : "email"}
          inputMode={member ? "tel" : undefined}
          autoComplete="username"
          required
          maxLength={member ? 32 : 254}
        />
      </label>
      <label>
        {english ? "Password" : "Kata sandi"}
        <input
          name="password"
          type="password"
          autoComplete={register ? "new-password" : "current-password"}
          required
          minLength={register ? 12 : undefined}
          maxLength={128}
        />
      </label>
      {error && (
        <p role="alert">
          {english && error === "Identitas atau kata sandi salah."
            ? "Incorrect email or password."
            : error}
        </p>
      )}
      <button className="primary" disabled={busy}>
        {register ? "Daftar" : english ? "Sign in" : "Masuk"}
      </button>
      {member && (
        <button
          type="button"
          onClick={() => {
            toggle(!register);
            fail("");
          }}
        >
          {register ? "Sudah punya akun" : "Daftar member"}
        </button>
      )}
    </form>
  );
}
