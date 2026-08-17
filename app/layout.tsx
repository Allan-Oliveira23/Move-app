import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Move — Meus treinos",
  description: "Organize seus treinos e acompanhe cada série."
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="pt-BR">
      <body>{children}</body>
    </html>
  );
}
