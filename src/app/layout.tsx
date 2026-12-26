import type { Metadata } from "next";
import { Newsreader, Plus_Jakarta_Sans, Varela_Round } from "next/font/google";
import { Footer } from "@/components/Footer";
import { Header } from "@/components/Header";
import { LanguageProvider } from "@/components/LanguageProvider";
import "./globals.css";

const sans = Plus_Jakarta_Sans({
  subsets: ["latin", "latin-ext"],
  variable: "--font-sans",
  display: "swap",
});

const serif = Newsreader({
  subsets: ["latin", "latin-ext"],
  variable: "--font-serif",
  display: "swap",
});

const wordmark = Varela_Round({
  weight: "400",
  subsets: ["latin"],
  variable: "--font-wordmark",
  display: "swap",
});

export const metadata: Metadata = {
  title: "Olly — Ihr stiller Helfer für Online-Compliance",
  description:
    "Olly beobachtet deutsche Online-Shops auf Widerrufsbutton, Impressum, Cookies, Barrierefreiheit, tote Links und Layout-Änderungen.",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="de" className={`${sans.variable} ${serif.variable} ${wordmark.variable}`}>
      <head>
        <meta property="og:title" content="Olly" />
        <meta property="og:image" content="/og.jpg" />
        <meta property="og:image:type" content="image/jpeg" />
        <meta property="og:image:width" content="1200" />
        <meta property="og:image:height" content="630" />
        <meta name="twitter:card" content="summary_large_image" />
      </head>
      <body>
        <LanguageProvider>
          <Header />
          <main className="wrap main">{children}</main>
          <Footer />
        </LanguageProvider>
      </body>
    </html>
  );
}
