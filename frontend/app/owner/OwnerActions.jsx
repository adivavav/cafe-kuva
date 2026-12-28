"use client";
import { useEffect, useRef, useState } from "react";
import { LanguageSwitch } from "../language";
import { useOwnerLanguage } from "./locale";
import { Download, Store, LogOut, X } from "lucide-react";

export default function OwnerActions({ logout, dialog }) {
  const { tr, en } = useOwnerLanguage();
  const [prompt, setPrompt] = useState(null);
  const [installed, setInstalled] = useState(false);
  const help = useRef(null);
  useEffect(() => {
    const ready = (e) => {
      e.preventDefault();
      setPrompt(e);
    };
    const done = () => setInstalled(true);
    setInstalled(
      window.matchMedia("(display-mode: standalone)").matches ||
        !!navigator.standalone,
    );
    window.addEventListener("beforeinstallprompt", ready);
    window.addEventListener("appinstalled", done);
    return () => {
      window.removeEventListener("beforeinstallprompt", ready);
      window.removeEventListener("appinstalled", done);
    };
  }, []);
  async function install() {
    dialog.current.close();
    if (prompt) {
      setPrompt(null);
      try {
        await prompt.prompt();
        return;
      } catch {}
    }
    help.current.showModal();
  }
  const actions = (
    <>
      <a href="/staf?view=counter">
        <Store size={18} />
        {tr("Buka POS")}
      </a>
      {!installed && (
        <button onClick={install}>
          <Download size={18} />
          {tr("Pasang aplikasi")}
        </button>
      )}
      <button onClick={logout}>
        <LogOut size={18} />
        {tr("Keluar")}
      </button>
    </>
  );
  return (
    <>
      <div className="oDesktopActions">{actions}</div>
      <dialog ref={dialog} aria-label={tr("Menu pemilik")} className="oSheet">
        <div className="oLine">
          <h2>{tr("Menu pemilik")}</h2>
          <button
            aria-label={tr("Tutup")}
            onClick={() => dialog.current.close()}
          >
            <X size={18} />
          </button>
        </div>
        <div className="oLine">
          <b>{en ? "Language" : "Bahasa"}</b>
          <LanguageSwitch />
        </div>
        {actions}
      </dialog>
      <dialog ref={help} aria-label={tr("Pasang aplikasi")} className="oSheet">
        <div className="oLine">
          <h2>{tr("Pasang aplikasi")}</h2>
          <button aria-label={tr("Tutup")} onClick={() => help.current.close()}>
            <X size={18} />
          </button>
        </div>
        {en ? (
          <>
            <p>
              <b>iPhone or iPad</b> · In Safari, tap Share, then Add to Home
              Screen. Enable Open as Web App if available.
            </p>
            <p>
              <b>Android</b> · In Chrome, select Add to Home screen, then
              Install or Create shortcut.
            </p>
            <p>
              Reports require internet access and an owner account. On your
              phone, use the café’s HTTPS address.
            </p>
          </>
        ) : (
          <>
            <p>
              <b>iPhone atau iPad</b> · Buka halaman ini di Safari, pilih
              Bagikan, lalu Tambah ke Layar Utama. Aktifkan Buka sebagai App
              jika tersedia.
            </p>
            <p>
              <b>Android</b> · Di menu Chrome, pilih Tambahkan ke layar utama
              lalu Instal atau Buat pintasan.
            </p>
            <p>
              Laporan memerlukan internet dan akun pemilik. Gunakan alamat HTTPS
              kafe saat membuka dari HP.
            </p>
          </>
        )}
      </dialog>
    </>
  );
}
