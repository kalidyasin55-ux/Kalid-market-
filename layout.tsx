import type { Metadata } from 'next';
import './globals.css';
import Navbar from '@/components/Navbar';
import GeminiSupportWidget from '@/components/GeminiSupportWidget';

export const metadata: Metadata = {
  title: 'KALID MARKETPLACE | Verified Social Media & Digital Asset Escrow',
  description: 'Buy and sell TikTok, YouTube, Instagram, and Telegram accounts safely with built-in Escrow and Gemini AI protection.',
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body className="min-h-screen flex flex-col bg-slate-950 text-slate-100 antialiased">
        <Navbar />
        <main className="flex-1">{children}</main>
        <footer className="border-t border-slate-800/80 bg-slate-950 py-8 text-center text-xs text-slate-500">
          © {new Date().getFullYear()} KALID MARKETPLACE. Protected by Atomic Escrow & Google Gemini AI.
        </footer>
        <GeminiSupportWidget />
      </body>
    </html>
  );
}
