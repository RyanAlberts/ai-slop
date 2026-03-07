import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "AI Slop",
  description: "Spot slop. Any URL.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
