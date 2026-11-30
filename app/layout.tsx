import type { Metadata } from "next";
import "./globals.css";
export const metadata: Metadata = {
  title: "Amigo Secreto",
  description:
    "Participantes, sorteio e listas de presentes.",
};
export default function Layout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="pt-BR">
      <body>{children}</body>
    </html>
  );
}
