import type { Metadata } from "next";
import "./globals.css";
export const metadata: Metadata = {
  title: "Entre Laços · Amigo Secreto",
  description:
    "Um Natal com mais carinho e boas surpresas. Organize o amigo secreto da família.",
};
export default function Layout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="pt-BR">
      <body>{children}</body>
    </html>
  );
}
