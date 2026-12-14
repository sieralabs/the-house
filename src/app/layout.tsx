import { Bricolage_Grotesque, Inter, JetBrains_Mono } from "next/font/google";
import "./globals.css";

const dispFont = Bricolage_Grotesque({
  subsets: ["latin"],
  weight: ["500", "600", "700", "800"],
  variable: "--font-disp",
});

const sansFont = Inter({
  subsets: ["latin"],
  weight: ["400", "500", "600", "700"],
  variable: "--font-sans",
});

const monoFont = JetBrains_Mono({
  subsets: ["latin"],
  weight: ["400", "500", "600", "700"],
  variable: "--font-mono",
});

export const metadata = {
  title: "The House",
  description:
    "Which Solana wallets keep winning — and were you their exit liquidity?",
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html
      lang="en"
      className={`${dispFont.variable} ${sansFont.variable} ${monoFont.variable}`}
      style={{
        backgroundColor: "#120e0b",
        color: "#f7f1e8",
        colorScheme: "dark",
      }}
    >
      <head>
        <meta name="color-scheme" content="dark" />
        <meta name="theme-color" content="#120e0b" />
        <style>{`html,body{background-color:#120e0b;color:#f7f1e8;color-scheme:dark;}`}</style>
      </head>
      <body style={{ backgroundColor: "#120e0b", color: "#f7f1e8" }}>
        {children}
      </body>
    </html>
  );
}
