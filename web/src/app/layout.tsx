import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "PrepFlow — Spaced-Repetition & Interview Practice",
  description:
    "SM-2 spaced-repetition flashcard study & progress analytics powered by Next.js, TypeScript, and FastAPI.",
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
