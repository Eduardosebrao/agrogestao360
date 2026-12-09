import type { Metadata, Viewport } from "next";
import { Inter } from "next/font/google";
import { Toaster } from "sonner";
import "./globals.css";

const inter = Inter({ variable: "--font-inter", subsets: ["latin"] });

export const metadata: Metadata = {
  title: { default: "AgroGestão 360", template: "%s · AgroGestão 360" },
  description: "Gestão agropecuária: rebanho, pesagens, sanidade e confinamento.",
  robots: { index: false, follow: false },
};

export const viewport: Viewport = { themeColor: "#1f5c3d" };

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="pt-BR" className={`${inter.variable} h-full antialiased`}>
      <body className="min-h-full">
        {children}
        <Toaster richColors position="top-right" closeButton />
      </body>
    </html>
  );
}
