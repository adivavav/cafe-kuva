"use client";

import { ArrowLeft } from "lucide-react";
import Link from "next/link";
import { useState } from "react";
import { useAccount, AccountForm } from "../Account";
import { useLanguage, LanguageSwitch } from "../language";
import KitchenBoard from "./KitchenBoard";

export default function Kitchen() {
  const { en } = useLanguage();
  const { user, set, error, logout } = useAccount();
  const [logoutError, setLogoutError] = useState("");
  if (user === undefined)
    return (
      <main className="ops">
        <p>{error || (en ? "Loading session…" : "Memuat sesi…")}</p>
      </main>
    );
  if (!user)
    return (
      <main className="ops">
        <AccountForm onLogin={set} />
      </main>
    );
  const allowed = ["owner", "admin", "cashier", "kitchen"].includes(user.role);

  return (
    <main className="ops kds">
      <header className="kdsTop">
        <div className="kdsIdentity">
          <img
            className="kdsLogo"
            src="/kuva.webp"
            alt="Cafe Kuva"
            width="36"
            height="36"
          />
          <h1>{en ? "Kitchen display" : "Layar dapur"}</h1>
        </div>
        <div className="kdsControls">
          <LanguageSwitch />
          {allowed && user.role !== "kitchen" && (
            <Link className="kdsBack" href="/staf?view=counter">
              <ArrowLeft size={16} aria-hidden="true" />{" "}
              {en ? "Back" : "Kembali"}
            </Link>
          )}
          <button
            type="button"
            onClick={async () => {
              try {
                await logout();
              } catch (e) {
                setLogoutError(e.message);
              }
            }}
          >
            {en ? "Sign out" : "Keluar"}
          </button>
        </div>
      </header>
      {logoutError && (
        <p role="alert" className="kdsError">
          {logoutError}
        </p>
      )}
      {allowed ? (
        <KitchenBoard key={user.id} />
      ) : (
        <p>
          {en
            ? "This account has no kitchen access."
            : "Akun ini tidak memiliki akses dapur."}
        </p>
      )}
    </main>
  );
}
