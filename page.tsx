import Link from 'next/link';
import { ShieldCheck, Sparkles, Lock, MessageSquare, ArrowRight, CheckCircle2, Wallet } from 'lucide-react';

export default function HomePage() {
  return (
    <div className="space-y-20 pb-20">
      {/* Hero */}
      <section className="relative overflow-hidden pt-16 pb-20 px-4 sm:px-6 lg:px-8 border-b border-slate-800/70 bg-gradient-to-b from-slate-900 to-slate-950">
        <div className="max-w-6xl mx-auto text-center space-y-6">
          <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-blue-500/10 border border-blue-500/30 text-blue-300 text-xs font-medium">
            <Sparkles className="w-3.5 h-3.5" />
            Ethiopia&apos;s #1 AI-Powered Social Media Escrow Marketplace
          </div>
          <h1 className="text-4xl sm:text-6xl font-extrabold tracking-tight text-white leading-tight">
            Buy &amp; Sell Verified Social Accounts <br className="hidden sm:block" />
            <span className="text-transparent bg-clip-text bg-gradient-to-r from-blue-400 to-emerald-400">
              With 100% Escrow Protection
            </span>
          </h1>
          <p className="max-w-2xl mx-auto text-slate-400 text-base sm:text-lg">
            Trade TikTok, YouTube, Instagram, and Telegram channels securely. Funds remain locked in
            atomic escrow until account ownership is verified, backed by real-time chat and bilingual Gemini AI support.
          </p>
          <div className="flex flex-wrap items-center justify-center gap-4 pt-4">
            <Link
              href="/marketplace"
              className="px-7 py-3.5 rounded-xl bg-blue-600 hover:bg-blue-500 text-white font-semibold flex items-center gap-2 transition"
            >
              Explore Marketplace <ArrowRight className="w-4 h-4" />
            </Link>
            <Link
              href="/dashboard?tab=listings"
              className="px-7 py-3.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-white font-semibold border border-slate-700 transition"
            >
              List an Account
            </Link>
          </div>
        </div>
      </section>

      {/* Core Pillars */}
      <section className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="grid md:grid-cols-3 gap-6">
          <div className="p-6 rounded-2xl bg-slate-900 border border-slate-800 space-y-3">
            <div className="w-11 h-11 rounded-xl bg-emerald-500/15 text-emerald-400 flex items-center justify-center">
              <Lock className="w-6 h-6" />
            </div>
            <h3 className="text-lg font-bold text-white">Atomic Escrow Vault</h3>
            <p className="text-sm text-slate-400 leading-relaxed">
              Buyer deposits via Telebirr, CBE, or Chapa are held safely in database-enforced escrow until login credentials and recovery emails are confirmed.
            </p>
          </div>

          <div className="p-6 rounded-2xl bg-slate-900 border border-slate-800 space-y-3">
            <div className="w-11 h-11 rounded-xl bg-blue-500/15 text-blue-400 flex items-center justify-center">
              <Sparkles className="w-6 h-6" />
            </div>
            <h3 className="text-lg font-bold text-white">Google Gemini AI Assistant</h3>
            <p className="text-sm text-slate-400 leading-relaxed">
              Smart natural-language search, AI-generated listing copy, dispute resolution summaries, and 24/7 customer support in Amharic &amp; English.
            </p>
          </div>

          <div className="p-6 rounded-2xl bg-slate-900 border border-slate-800 space-y-3">
            <div className="w-11 h-11 rounded-xl bg-purple-500/15 text-purple-400 flex items-center justify-center">
              <MessageSquare className="w-6 h-6" />
            </div>
            <h3 className="text-lg font-bold text-white">Moderated Real-Time Chat</h3>
            <p className="text-sm text-slate-400 leading-relaxed">
              Direct buyer-seller negotiation rooms powered by Supabase Realtime with instant Super Admin mediation and dispute escalation.
            </p>
          </div>
        </div>
      </section>

      {/* How It Works */}
      <section className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="p-8 rounded-3xl bg-slate-900/70 border border-slate-800 space-y-6">
          <h2 className="text-2xl font-bold text-white text-center">How Kalid Escrow Works</h2>
          <div className="grid sm:grid-cols-4 gap-4 text-sm">
            {[
              { step: '01', title: 'Fund Wallet', desc: 'Deposit ETB via Telebirr, CBE, or Chapa.' },
              { step: '02', title: 'Lock Escrow', desc: 'Purchase a listing; funds lock in escrow.' },
              { step: '03', title: 'Verify Account', desc: 'Seller transfers login & recovery email in chat.' },
              { step: '04', title: 'Release Funds', desc: 'Buyer confirms receipt; seller gets paid instantly.' },
            ].map((item) => (
              <div key={item.step} className="p-4 rounded-xl bg-slate-950 border border-slate-800 space-y-1.5">
                <span className="text-xs font-bold text-blue-400">STEP {item.step}</span>
                <div className="font-semibold text-white flex items-center gap-1.5">
                  <CheckCircle2 className="w-4 h-4 text-emerald-400" /> {item.title}
                </div>
                <p className="text-slate-400 text-xs">{item.desc}</p>
              </div>
            ))}
          </div>
        </div>
      </section>
    </div>
  );
}
