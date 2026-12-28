import { LanguageProvider } from "./language";
import "./style.css";
export const metadata = {
  manifest: "/manifest.webmanifest",
  title: "Cafe Kuva • Menu",
};
export default function Layout({ children }) {
  return (
    <html lang="id">
      <body>
        <LanguageProvider>{children}</LanguageProvider>
      </body>
    </html>
  );
}
