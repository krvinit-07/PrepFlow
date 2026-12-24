import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "PrepFlow — SM-2 Spaced-Repetition Studio",
  description:
    "Focused interview flashcard studio powered by SM-2 spaced repetition, Next.js, and FastAPI.",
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
