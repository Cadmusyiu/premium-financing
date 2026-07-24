import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Premium Financing Illustration",
  description: "Insurance premium financing return illustration for brokers",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body className="font-sans antialiased">{children}</body>
    </html>
  );
}
