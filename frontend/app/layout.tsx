import type { Metadata } from "next";
import { AppLayout } from "@/components/app-layout";
import "./globals.css";

export const metadata: Metadata = {
  title: "OrbitFlow",
  description: "Temporal-backed AI workflow for wakeful order monitoring.",
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en">
      <body className="font-[var(--font-body)] text-ink antialiased">
        <AppLayout>{children}</AppLayout>
      </body>
    </html>
  );
}
