'use client';

import React, { useState } from 'react';
import { Bot, Send, X, Sparkles, HelpCircle, Globe } from 'lucide-react';

interface ChatMsg {
  role: 'user' | 'assistant';
  text: string;
}

const FAQ_PROMPTS = {
  en: [
    'How does escrow protect buyers & sellers?',
    'How do I deposit via Telebirr or CBE?',
    'What are the steps to transfer a TikTok/YouTube account?',
  ],
  am: [
    'ኤስክሮ (Escrow) ገዥና ሻጭን እንዴት ይጠብቃል?',
    'በቴሌብር ወይም በንግድ ባንክ እንዴት ገንዘብ ማስገባት እችላለሁ?',
    'የቲክቶክ ወይም ዩቲዩብ አካውንት እንዴት በሰላም ይተላለፋል?',
  ],
};

export default function GeminiSupportWidget() {
  const [open, setOpen] = useState(false);
  const [lang, setLang] = useState<'en' | 'am'>('en');
  const [input, setInput] = useState('');
  const [loading, setLoading] = useState(false);
  const [messages, setMessages] = useState<ChatMsg[]>([
    {
      role: 'assistant',
      text: 'Selam! 👋 I am the Kalid Marketplace AI Assistant powered by Google Gemini. Ask me anything about buying, selling, escrow protection, or payments in English or አማርኛ!',
    },
  ]);

  async function askGemini(questionText?: string) {
    const q = (questionText ?? input).trim();
    if (!q || loading) return;

    setMessages((prev) => [...prev, { role: 'user', text: q }]);
    setInput('');
    setLoading(true);

    try {
      const res = await fetch('/api/ai', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'support_assistant',
          language: lang,
          payload: { message: q },
        }),
      });
      const data = await res.json();
      setMessages((prev) => [
        ...prev,
        {
          role: 'assistant',
          text: data.reply || data.error || 'Sorry, I could not process that request right now.',
        },
      ]);
    } catch {
      setMessages((prev) => [
        ...prev,
        { role: 'assistant', text: 'Network error connecting to AI Support.' },
      ]);
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="fixed bottom-5 right-5 z-50">
      {open ? (
        <div className="w-[360px] sm:w-[400px] bg-slate-900 border border-slate-700 rounded-2xl shadow-2xl overflow-hidden flex flex-col max-h-[560px]">
          {/* Header */}
          <div className="bg-gradient-to-r from-blue-700 to-indigo-700 p-4 text-white flex items-center justify-between">
            <div className="flex items-center gap-2.5">
              <div className="w-9 h-9 rounded-full bg-white/15 flex items-center justify-center">
                <Bot className="w-5 h-5" />
              </div>
              <div>
                <div className="font-semibold text-sm flex items-center gap-1.5">
                  Kalid AI Help Center <Sparkles className="w-3.5 h-3.5 text-amber-300" />
                </div>
                <div className="text-[11px] text-blue-100">Powered by Google Gemini • EN / አማርኛ</div>
              </div>
            </div>
            <div className="flex items-center gap-1.5">
              <button
                onClick={() => setLang(lang === 'en' ? 'am' : 'en')}
                className="px-2 py-1 rounded bg-white/15 hover:bg-white/25 text-xs font-medium flex items-center gap-1"
                title="Switch Language"
              >
                <Globe className="w-3.5 h-3.5" />
                {lang === 'en' ? 'አማርኛ' : 'EN'}
              </button>
              <button onClick={() => setOpen(false)} className="p-1 hover:bg-white/15 rounded-lg">
                <X className="w-5 h-5" />
              </button>
            </div>
          </div>

          {/* Quick FAQs */}
          <div className="bg-slate-800/80 px-3 py-2 border-b border-slate-700/80 flex gap-1.5 overflow-x-auto">
            {FAQ_PROMPTS[lang].map((faq, idx) => (
              <button
                key={idx}
                onClick={() => askGemini(faq)}
                className="shrink-0 text-[11px] bg-slate-700 hover:bg-slate-600 text-slate-200 px-2.5 py-1 rounded-full flex items-center gap-1"
              >
                <HelpCircle className="w-3 h-3 text-blue-400" />
                {faq.slice(0, 32)}...
              </button>
            ))}
          </div>

          {/* Messages */}
          <div className="p-4 space-y-3 overflow-y-auto flex-1 text-sm">
            {messages.map((m, idx) => (
              <div
                key={idx}
                className={`p-3 rounded-xl leading-relaxed whitespace-pre-wrap ${
                  m.role === 'user'
                    ? 'bg-blue-600 text-white ml-8'
                    : 'bg-slate-800 text-slate-100 mr-6 border border-slate-700'
                }`}
              >
                {m.text}
              </div>
            ))}
            {loading && (
              <div className="bg-slate-800 text-slate-400 p-3 rounded-xl mr-8 text-xs animate-pulse">
                Gemini AI is thinking...
              </div>
            )}
          </div>

          {/* Input */}
          <form
            onSubmit={(e) => {
              e.preventDefault();
              askGemini();
            }}
            className="p-3 bg-slate-950 border-t border-slate-800 flex gap-2"
          >
            <input
              type="text"
              value={input}
              onChange={(e) => setInput(e.target.value)}
              placeholder={lang === 'am' ? 'ጥያቄዎን እዚህ ይጻፉ...' : 'Ask about escrow, fees, accounts...'}
              className="flex-1 bg-slate-900 border border-slate-700 rounded-xl px-3.5 py-2 text-sm text-white placeholder-slate-400 focus:outline-none focus:border-blue-500"
            />
            <button
              type="submit"
              disabled={loading}
              className="bg-blue-600 hover:bg-blue-500 disabled:opacity-50 text-white p-2.5 rounded-xl"
            >
              <Send className="w-4 h-4" />
            </button>
          </form>
        </div>
      ) : (
        <button
          onClick={() => setOpen(true)}
          className="flex items-center gap-2.5 bg-blue-600 hover:bg-blue-500 text-white font-semibold px-4 py-3.5 rounded-full shadow-xl transition transform hover:scale-105"
        >
          <Bot className="w-5 h-5" />
          <span className="text-sm">AI Support (EN / አማርኛ)</span>
        </button>
      )}
    </div>
  );
}
