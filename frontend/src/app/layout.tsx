import type { Metadata } from "next";
import "./globals.css";
import { Providers } from "@/components/providers";

export const metadata: Metadata = {
  title: "PowerCut Invoice — Zambian Business Continuity Invoicing Platform",
  description:
    "Keep invoicing operations moving during power outages and internet interruptions through accessible USSD, SMS notifications, and queued synchronisation.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en">
      <body className="font-sans antialiased bg-surface-bg text-ink">
        <Providers>{children}</Providers>
      </body>
    </html>
  );
}
