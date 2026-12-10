import type { Metadata, Viewport } from "next";
import "./globals.css";
import { Providers } from "@/components/layout/providers";

export const metadata: Metadata = {
  title: "Yankees Projects — Operations Portal",
  description: "Centralised enquiry qualification, allocation and project management. Demonstration system powered by Lumina Tech.",
  robots: { index: false, follow: false },
};

export const viewport: Viewport = {
  themeColor: "#14284B",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en-ZA" className="h-full">
      <body className="h-full">
        <Providers>{children}</Providers>
      </body>
    </html>
  );
}
