import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Priora Mega Mart | Sri Lanka's Multi-Vendor Marketplace",
  description:
    "Shop fashion, electronics, shoes, beauty, home & kitchen from verified Sri Lankan sellers with Cash on Delivery and islandwide delivery.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en">
      <body className="min-h-screen flex flex-col bg-slate-50 text-slate-900 antialiased">
        {children}
      </body>
    </html>
  );
}
