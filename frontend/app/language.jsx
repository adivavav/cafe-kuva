"use client";
import { createContext, useContext, useEffect, useState } from "react";
const Language = createContext(null);
const english = {
  "Menyiapkan menu…": "Loading menu…",
  Lewati: "Skip",
  Kurangi: "Decrease quantity",
  Tambah: "Add",
  Pesanan: "Orders",
  Meja: "Table",
  Pratinjau: "Preview",
  Keranjang: "Cart",
  "Kategori menu": "Menu categories",
  "Makanan Berat": "Mains",
  Snack: "Snacks",
  Dessert: "Desserts",
  Sebelumnya: "Previous item",
  Berikutnya: "Next item",
  "Geser untuk memilih": "Swipe to browse",
  "Pilihan sajian": "Meal options",
  "Racik sendiri": "Make it yours",
  "Status pesanan": "Order status",
  Tutup: "Close",
  Ukuran: "Size",
  Susu: "Milk",
  "Full cream": "Whole milk",
  Es: "Ice",
  Normal: "Regular",
  Sedikit: "Less",
  Tanpa: "None",
  Gula: "Sweetness",
  Ekstra: "Extras",
  Krim: "Cream",
  Porsi: "Portion",
  Reguler: "Regular",
  Besar: "Large",
  Saus: "Sauce",
  Tomat: "Ketchup",
  Sambal: "Chili sauce",
  Bumbu: "Seasoning",
  Keju: "Cheese",
  Pedas: "Spicy",
  "Tidak pedas": "Mild",
  Sedang: "Medium",
  "Keju ekstra": "Extra cheese",
  "Telur tambahan": "Extra egg",
  Standar: "Plain",
  Cokelat: "Chocolate",
  Tambahan: "Add-on",
  "Es krim vanila": "Vanilla ice cream",
  "Brownies Cokelat": "Chocolate Brownie",
  "Chicken Popcorn": "Popcorn Chicken",
  "Nasi Goreng": "Fried Rice",
  "Keranjang masih kosong.": "Your cart is empty.",
  "Tambah menu lain": "Add another item",
  "Bayar di kasir": "Pay at the counter",
  "Pindai QR meja untuk mengirim pesanan.":
    "Scan the QR code at your table to place an order.",
  "Mengirim…": "Sending…",
  Pesan: "Place order",
  "Pesanan terakhir": "Latest order",
  "Belum ada pesanan.": "No orders yet.",
  "Menunggu pembayaran": "Awaiting payment",
  "Menunggu nota": "Awaiting receipt",
  Diterima: "Received",
  Diracik: "Preparing",
  Siap: "Ready",
  Selesai: "Completed",
  "Kembali ke atas": "Back to top",
  "Lihat menu": "View menu",
  "Cerita Cafe Kuva": "Our story",
  "Email buletin": "Newsletter email",
  "Email kamu": "Your email",
  "Ikuti kabar menu": "Get menu updates",
  "Email tersimpan untuk kabar menu.": "You’re on the list for menu updates.",
  "Kunci staf": "Staff key",
  Masuk: "Sign in",
  Keluar: "Sign out",
  "QR meja": "Table QR codes",
  Cetak: "Print",
  "Belum ada pesanan aktif.": "No active orders.",
  "Ubah ke": "Mark as",
  Staf: "Staff",
  "QR tidak valid. Pindai ulang kode di meja.":
    "Invalid QR code. Scan the code at your table again.",
  "Menu tidak tersedia.": "Item unavailable.",
  "Pilihan tidak sesuai menu.": "Check the options for this item.",
  "Pilihan tidak valid.": "Invalid selection.",
  "Harga berubah. Muat ulang menu.": "Prices have changed. Reload the menu.",
  "Kunci staf salah.": "Incorrect staff key.",
  "Server belum tersedia. Coba lagi.": "Server unavailable. Please try again.",
};
const indonesian = {
  Coffee: "Kopi",
  "Non-Coffee": "Nonkopi",
  Snack: "Camilan",
  Dessert: "Pencuci Mulut",
  Original: "Asli",
  Topping: "Taburan",
  "Full cream": "Full cream",
  "Failed to fetch": "Koneksi gagal. Coba lagi.",
  "Too Many Attempts.": "Terlalu banyak percobaan. Coba lagi nanti.",
  Forbidden: "Akses ditolak.",
  "Server Error": "Terjadi kesalahan. Coba lagi.",
};
export const details = [
  [
    "Earthy & smooth",
    "Matcha whisked with cold milk and finished with a light layer of cream.",
  ],
  ["Toasted caramel", "Espresso with toasted caramel and foamed milk."],
  [
    "Strawberries & cream",
    "Fresh strawberries blended with vanilla cream and milk.",
  ],
  [
    "Tropical mango",
    "Sweet mango blended with vanilla cream and chunks of fruit.",
  ],
  [
    "A hint of lavender",
    "Blueberries and cream with a delicate lavender finish.",
  ],
  [
    "Dark chocolate",
    "Espresso and dark chocolate topped with chocolate curls.",
  ],
  [
    "Golden & crisp",
    "Crisp fries tossed with parsley and served with your choice of dip.",
  ],
  [
    "Bite-sized crunch",
    "Bite-sized pieces of crispy chicken with dipping sauce.",
  ],
  ["Sweet onion", "Sweet onion rings in a crisp golden coating."],
  [
    "From the wok",
    "Chicken fried rice with a sunny-side-up egg, cucumber and crackers.",
  ],
  [
    "Panko crunch",
    "Panko-crusted chicken with steamed rice, katsu sauce and salad.",
  ],
  [
    "Classic tomato sauce",
    "Spaghetti with a tomato and beef sauce and grated cheese.",
  ],
  [
    "Crackly crust",
    "A warm chocolate brownie with a thin, crisp crust. Add a scoop of vanilla ice cream if you like.",
  ],
  [
    "Sweet & tangy",
    "Creamy cheesecake with blueberry compote and a biscuit crust.",
  ],
  [
    "Berries & cream",
    "Belgian waffle with sliced strawberries and whipped cream.",
  ],
];
export function LanguageProvider({ children }) {
  const [lang, set] = useState("id");
  useEffect(() => {
    try {
      if (localStorage.getItem("sip.language") === "en") set("en");
    } catch {}
  }, []);
  useEffect(() => {
    document.documentElement.lang = lang;
  }, [lang]);
  function change(value) {
    set(value);
    try {
      localStorage.setItem("sip.language", value);
    } catch {}
  }
  const en = lang === "en";
  const dict = en ? english : indonesian;
  const t = (value) => (Object.hasOwn(dict, value) ? dict[value] : value);
  const label = (k, v) =>
    en && k === "Es" && v === "Tanpa"
      ? "No ice"
      : en && k === "Pedas" && v === "Tidak pedas"
        ? "Not spicy"
        : t(v);
  const group = (k) => (en && k === "Pedas" ? "Spice level" : t(k));
  const summary = (options) =>
    Object.entries(options)
      .map(([k, v]) => {
        if (k === "Ukuran") return group(k) + " " + v;
        if (k === "Es")
          return en
            ? { Normal: "Regular ice", Sedikit: "Less ice", Tanpa: "No ice" }[v]
            : { Normal: "Es normal", Sedikit: "Sedikit es", Tanpa: "Tanpa es" }[
                v
              ];
        if (k === "Gula") return en ? v + " sugar" : "Gula " + v;
        if (k === "Susu")
          return en
            ? v === "Full cream"
              ? "Whole milk"
              : v + " milk"
            : "Susu " + v;
        if (k === "Porsi")
          return en ? t(v) + " portion" : "Porsi " + v.toLowerCase();
        if (v === "Tanpa") return en ? "No extras" : "Tanpa tambahan";
        return label(k, v);
      })
      .join(" · ");
  return (
    <Language.Provider value={{ lang, en, change, t, group, label, summary }}>
      {children}
    </Language.Provider>
  );
}
export const useLanguage = () => useContext(Language);
export function LanguageSwitch() {
  const { lang, en, change } = useLanguage();
  return (
    <div
      className="language"
      role="group"
      aria-label={en ? "Language" : "Bahasa"}
    >
      {["id", "en"].map((code) => (
        <button
          type="button"
          key={code}
          lang={code}
          title={code === "id" ? "Bahasa Indonesia" : "English"}
          aria-label={code === "id" ? "Bahasa Indonesia" : "English"}
          aria-pressed={lang === code}
          onClick={() => change(code)}
        >
          {code.toUpperCase()}
        </button>
      ))}
    </div>
  );
}
