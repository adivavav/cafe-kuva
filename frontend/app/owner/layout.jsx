export const metadata = {
  title: "Cafe Kuva · Pemilik",
  manifest: "/owner.webmanifest",
  appleWebApp: {
    capable: true,
    title: "Kuva Owner",
    statusBarStyle: "default",
  },
  icons: { apple: "/kuva-192.png" },
};
export const viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
  themeColor: "#122c5a",
};
export default function Layout({ children }) {
  return children;
}
