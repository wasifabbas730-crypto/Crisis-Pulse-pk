import type { Metadata } from "next";
import "leaflet/dist/leaflet.css";
import "./globals.css";

export const metadata: Metadata = {
  title: "CrisisPulse — Gemini Community Dispatch Agent",
  description:
    "Autonomous Gemini API mutual-aid dispatch agent turning chaotic crisis reports into coordinated neighborhood relief.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en">
      <body className="min-h-screen bg-civic-canvas font-sans text-civic-ink antialiased">
        {children}
      </body>
    </html>
  );
}
