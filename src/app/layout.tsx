import "./globals.css";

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
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
