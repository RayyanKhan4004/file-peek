import type { Metadata } from "next";
import Link from "next/link";
import { version } from "../../package.json";
import "./globals.css";

export const metadata: Metadata = {
  title: { default: "File Peek", template: "%s | File Peek" },
  description:
    "Open ZIP archives, browse folders, and preview documents in your browser.",
  icons: {
    icon: "/file-peek-icon.png",
    apple: "/file-peek-icon.png",
  },
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en">
      <body>
        {children}
        <footer className="site-footer">
          <nav aria-label="File Peek information">
            <Link href="/">File Peek</Link>
            <Link href="/whats-new/">What’s new · v{version}</Link>
            <Link href="/zip-rules/">ZIP rules</Link>
            <Link href="/privacy/">Privacy</Link>
          </nav>
        </footer>
      </body>
    </html>
  );
}
