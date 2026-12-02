import type { Metadata } from "next";
import "./globals.css";
import { Analytics } from "@vercel/analytics/next";

export const metadata: Metadata = {
  title: "CUWatch — Solana Performance Intelligence",
  description:
      "Open-source compute benchmarking and regression detection for Solana programs.",
};

export default function RootLayout({
                                     children,

                                   }: Readonly<{
  children: React.ReactNode;

}>) {
  return (
      <html lang="en">
      <body>
      {children}
      {children}
      <Analytics />
      </body>
      </html>
  );
}