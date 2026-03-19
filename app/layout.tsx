import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "GetUp TikTok Agent",
  description: "Autonomous self-improving TikTok marketing agent for GetUp",
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en">
      <body className="antialiased">{children}</body>
    </html>
  );
}
