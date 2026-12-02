'use client';

import React, { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { createClient } from '@/lib/supabase/client';
import type { Listing } from '@/types/marketplace';
import {
  Search, Sparkles, Users, TrendingUp, CheckCircle, ShoppingBag, MessageCircle, Filter
} from 'lucide-react';

const PLATFORMS = ['All', 'TikTok', 'Instagram', 'YouTube', 'Telegram', 'Facebook', 'X', 'Snapchat'];

export default function MarketplacePage() {
  const supabase = createClient();
  const router = useRouter();

  const [listings, setListings] = useState<Listing[]>([]);
  const [loading, setLoading] = useState(true);
  const [platform, setPlatform] = useState('All');
  const [searchQuery, setSearchQuery] = useState('');
  const [maxPrice, setMaxPrice] = useState<number | ''>('');
  const [aiAdvice, setAiAdvice] = useState<string | null>(null);
  const [aiSearching, setAiSearching] = useState(false);
  const [buyingId, setBuyingId] = useState<string | null>(null);

  useEffect(() => {
    fetchListings();
  }, []);

  async function fetchListings() {
    setLoading(true);
    const { data } = await supabase
      .from('listings')
      .select('*, profiles(full_name, is_verified)')
      .eq('status', 'active')
      .order('created_at', { ascending: false });

    setListings((data as Listing[]) || []);
    setLoading(false);
  }

  async function handleAiSmartSearch(e: React.FormEvent) {
    e.preventDefault();
    if (!searchQuery.trim()) return;
    setAiSearching(true);
    setAiAdvice(null);

    try {
      const res = await fetch('/api/ai', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'smart_search',
          payload: { query: searchQuery },
        }),
      });
      const data = await res.json();
      if (data.result) {
        if (data.result.platform && PLATFORMS.includes(data.result.platform)) {
          setPlatform(data.result.platform);
        }
        if (data.result.maxPrice) {
          setMaxPrice(Number(data.result.maxPrice));
        }
        if (data.result.advice) {
          setAiAdvice(data.result.advice);
        }
      }
    } finally {
      setAiSearching(false);
    }
  }

  async function handleBuyEscrow(listing: Listing) {
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) {
      router.push('/auth?redirect=/marketplace');
      return;
    }

    if (!confirm(`Lock ${listing.price.toLocaleString()} ${listing.currency} in Escrow to buy "${listing.title}"?`)) {
      return;
    }

    setBuyingId(listing.id);
    const { data, error } = await supabase.rpc('create_escrow_order', {
      p_listing_id: listing.id,
    });

    setBuyingId(null);
    if (error) {
      alert(error.message);
      return;
    }
    alert('Escrow order created! Redirecting to your orders & chat.');
    router.push('/dashboard?tab=orders');
  }

  async function handleStartChat(listing: Listing) {
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) {
      router.push('/auth?redirect=/marketplace');
      return;
    }
    if (user.id === listing.seller_id) {
      alert('This is your own listing.');
      return;
    }

    const { data: existing } = await supabase
      .from('conversations')
      .select('id')
      .eq('listing_id', listing.id)
      .eq('buyer_id', user.id)
      .maybeSingle();

    if (existing) {
      router.push(`/messages?id=${existing.id}`);
      return;
    }

    const { data: created, error } = await supabase
      .from('conversations')
      .insert({
        listing_id: listing.id,
        buyer_id: user.id,
        seller_id: listing.seller_id,
      })
      .select('id')
      .single();

    if (error) {
      alert(error.message);
      return;
    }
    router.push(`/messages?id=${created.id}`);
  }

  const filteredListings = listings.filter((item) => {
    if (platform !== 'All' && item.platform !== platform) return false;
    if (maxPrice !== '' && item.price > Number(maxPrice)) return false;
    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase();
      const match =
        item.title.toLowerCase().includes(q) ||
        item.description.toLowerCase().includes(q) ||
        item.category.toLowerCase().includes(q) ||
        item.platform.toLowerCase().includes(q);
      if (!match && !aiAdvice) return false;
    }
    return true;
  });

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10 space-y-8">
      {/* Header & AI Search */}
      <div className="space-y-4">
        <h1 className="text-3xl font-bold text-white">Social Media Marketplace</h1>
        <p className="text-slate-400 text-sm">
          Browse verified social media accounts. Use Gemini AI Search to describe what you want in English or Amharic.
        </p>

        <form onSubmit={handleAiSmartSearch} className="flex flex-col sm:flex-row gap-3">
          <div className="relative flex-1">
            <Search className="w-4 h-4 text-slate-400 absolute left-4 top-3.5" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder='Try: "Monetized YouTube or TikTok under 25,000 ETB"'
              className="w-full bg-slate-900 border border-slate-700 rounded-xl pl-11 pr-4 py-3 text-sm text-white focus:outline-none focus:border-blue-500"
            />
          </div>
          <button
            type="submit"
            disabled={aiSearching}
            className="px-5 py-3 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white text-sm font-semibold flex items-center justify-center gap-2 transition"
          >
            <Sparkles className="w-4 h-4" />
            {aiSearching ? 'AI Filtering...' : 'AI Smart Search'}
          </button>
        </form>

        {aiAdvice && (
          <div className="p-4 rounded-xl bg-indigo-950/60 border border-indigo-500/40 text-indigo-200 text-sm flex items-start gap-3">
            <Sparkles className="w-5 h-5 text-indigo-400 shrink-0 mt-0.5" />
            <div>
              <span className="font-semibold text-white">Gemini Search Assistant: </span>
              {aiAdvice}
            </div>
          </div>
        )}
      </div>

      {/* Platform & Price Filters */}
      <div className="flex flex-wrap items-center justify-between gap-4 pb-4 border-b border-slate-800">
        <div className="flex flex-wrap gap-2">
          {PLATFORMS.map((p) => (
            <button
              key={p}
              onClick={() => setPlatform(p)}
              className={`px-3.5 py-1.5 rounded-lg text-xs font-semibold transition ${
                platform === p
                  ? 'bg-blue-600 text-white'
                  : 'bg-slate-900 text-slate-300 border border-slate-800 hover:border-slate-700'
              }`}
            >
              {p}
            </button>
          ))}
        </div>

        <div className="flex items-center gap-2">
          <Filter className="w-4 h-4 text-slate-400" />
          <input
            type="number"
            value={maxPrice}
            onChange={(e) => setMaxPrice(e.target.value ? Number(e.target.value) : '')}
            placeholder="Max Price (ETB)"
            className="w-40 bg-slate-900 border border-slate-800 rounded-lg px-3 py-1.5 text-xs text-white"
          />
          {(platform !== 'All' || maxPrice !== '' || searchQuery) && (
            <button
              onClick={() => {
                setPlatform('All');
                setMaxPrice('');
                setSearchQuery('');
                setAiAdvice(null);
              }}
              className="text-xs text-blue-400 hover:underline"
            >
              Reset
            </button>
          )}
        </div>
      </div>

      {/* Listings Grid */}
      {loading ? (
        <div className="text-center py-16 text-slate-400">Loading active marketplace listings...</div>
      ) : filteredListings.length === 0 ? (
        <div className="text-center py-16 bg-slate-900/50 border border-slate-800 rounded-2xl space-y-2">
          <p className="text-slate-300 font-medium">No matching active listings found.</p>
          <p className="text-xs text-slate-500">Create a listing in your Seller Dashboard or reset filters.</p>
        </div>
      ) : (
        <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-6">
          {filteredListings.map((item) => (
            <div
              key={item.id}
              className="bg-slate-900 border border-slate-800 rounded-2xl p-6 flex flex-col justify-between space-y-5 hover:border-slate-700 transition"
            >
              <div className="space-y-3">
                <div className="flex items-center justify-between">
                  <span className="px-2.5 py-1 rounded-md bg-blue-500/15 text-blue-400 text-xs font-bold">
                    {item.platform}
                  </span>
                  {item.monetized && (
                    <span className="px-2.5 py-1 rounded-md bg-emerald-500/15 text-emerald-400 text-xs font-semibold flex items-center gap-1">
                      <CheckCircle className="w-3.5 h-3.5" /> Monetized
                    </span>
                  )}
                </div>

                <h2 className="text-lg font-bold text-white line-clamp-1">{item.title}</h2>
                <p className="text-xs text-slate-400 line-clamp-3 leading-relaxed">{item.description}</p>

                <div className="grid grid-cols-2 gap-2 pt-2 text-xs">
                  <div className="p-2.5 rounded-xl bg-slate-950 border border-slate-800">
                    <div className="text-slate-500 flex items-center gap-1">
                      <Users className="w-3.5 h-3.5" /> Followers
                    </div>
                    <div className="font-bold text-white mt-0.5">
                      {item.followers_count.toLocaleString()}
                    </div>
                  </div>
                  <div className="p-2.5 rounded-xl bg-slate-950 border border-slate-800">
                    <div className="text-slate-500 flex items-center gap-1">
                      <TrendingUp className="w-3.5 h-3.5" /> Engagement
                    </div>
                    <div className="font-bold text-white mt-0.5">{item.engagement_rate}%</div>
                  </div>
                </div>
              </div>

              <div className="pt-4 border-t border-slate-800 space-y-3">
                <div className="flex items-baseline justify-between">
                  <span className="text-xs text-slate-400">Escrow Price</span>
                  <span className="text-xl font-extrabold text-emerald-400">
                    {item.price.toLocaleString()} {item.currency}
                  </span>
                </div>

                <div className="grid grid-cols-2 gap-2">
                  <button
                    onClick={() => handleStartChat(item)}
                    className="py-2.5 px-3 rounded-xl bg-slate-800 hover:bg-slate-700 text-white text-xs font-semibold flex items-center justify-center gap-1.5 transition"
                  >
                    <MessageCircle className="w-4 h-4" /> Chat Seller
                  </button>
                  <button
                    onClick={() => handleBuyEscrow(item)}
                    disabled={buyingId === item.id}
                    className="py-2.5 px-3 rounded-xl bg-blue-600 hover:bg-blue-500 disabled:opacity-50 text-white text-xs font-semibold flex items-center justify-center gap-1.5 transition"
                  >
                    <ShoppingBag className="w-4 h-4" />
                    {buyingId === item.id ? 'Locking...' : 'Buy with Escrow'}
                  </button>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
