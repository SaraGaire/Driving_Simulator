import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Lara Dashboard",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body className="bg-[#F4F5F7] text-[#0B0F14] antialiased">{children}</body>
    </html>
  );
}
