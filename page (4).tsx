'use client';

import React, { useEffect, useState } from 'react';
import { createClient } from '@/lib/supabase/client';
import type { Listing, Order, Profile } from '@/types/marketplace';
import {
  PlusCircle, Sparkles, Package, Store, Bell, CheckCircle, AlertTriangle, Trash2
} from 'lucide-react';

export default function DashboardPage() {
  const supabase = createClient();

  const [profile, setProfile] = useState<Profile | null>(null);
  const [tab, setTab] = useState<'orders' | 'listings' | 'notifications'>('orders');
  const [myListings, setMyListings] = useState<Listing[]>([]);
  const [orders, setOrders] = useState<Order[]>([]);
  const [notifications, setNotifications] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);

  // Create Listing Form State
  const [title, setTitle] = useState('');
  const [platform, setPlatform] = useState<Listing['platform']>('TikTok');
  const [category, setCategory] = useState('Entertainment');
  const [followers, setFollowers] = useState(10000);
  const [engagementRate, setEngagementRate] = useState(4.5);
  const [monetized, setMonetized] = useState(false);
  const [price, setPrice] = useState(15000);
  const [description, setDescription] = useState('');
  const [aiGenerating, setAiGenerating] = useState(false);
  const [creatingListing, setCreatingListing] = useState(false);

  useEffect(() => {
    loadDashboard();
  }, []);

  async function loadDashboard() {
    setLoading(true);
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) return;

    const { data: prof } = await supabase.from('profiles').select('*').eq('id', user.id).single();
    if (prof) setProfile(prof as Profile);

    const { data: lData } = await supabase
      .from('listings')
      .select('*')
      .eq('seller_id', user.id)
      .order('created_at', { ascending: false });
    setMyListings((lData as Listing[]) || []);

    const { data: oData } = await supabase
      .from('orders')
      .select('*, listings(title, platform)')
      .or(`buyer_id.eq.${user.id},seller_id.eq.${user.id}`)
      .order('created_at', { ascending: false });
    setOrders((oData as Order[]) || []);

    const { data: nData } = await supabase
      .from('notifications')
      .select('*')
      .eq('user_id', user.id)
      .order('created_at', { ascending: false });
    setNotifications(nData || []);

    setLoading(false);
  }

  async function generateAiDescription() {
    if (!title.trim()) {
      alert('Please enter a listing title first.');
      return;
    }
    setAiGenerating(true);
    try {
      const res = await fetch('/api/ai', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'generate_listing_description',
          language: profile?.preferred_language || 'en',
          payload: { title, platform, category, followers, engagementRate, monetized },
        }),
      });
      const data = await res.json();
      if (data.reply) setDescription(data.reply);
      else if (data.error) alert(data.error);
    } finally {
      setAiGenerating(false);
    }
  }

  async function handleCreateListing(e: React.FormEvent) {
    e.preventDefault();
    if (!profile) return;
    setCreatingListing(true);

    const { error } = await supabase.from('listings').insert({
      seller_id: profile.id,
      title,
      description,
      platform,
      category,
      followers_count: followers,
      engagement_rate: engagementRate,
      monetized,
      price,
      status: 'active',
    });

    setCreatingListing(false);
    if (error) {
      alert(error.message);
      return;
    }
    setTitle('');
    setDescription('');
    loadDashboard();
  }

  async function handleDeleteListing(id: string) {
    if (!confirm('Delete this listing?')) return;
    await supabase.from('listings').delete().eq('id', id);
    loadDashboard();
  }

  async function handleReleaseEscrow(orderId: string) {
    if (!confirm('Confirm you received full account ownership? Escrow funds will be released to the seller immediately.')) {
      return;
    }
    const { error } = await supabase.rpc('release_escrow_order', { p_order_id: orderId });
    if (error) alert(error.message);
    else {
      alert('Escrow released! Transaction completed.');
      loadDashboard();
    }
  }

  async function handleOpenDispute(order: Order) {
    const reason = prompt('Describe the issue with this order to escalate to Super Admin:');
    if (!reason || !profile) return;

    await supabase.from('orders').update({ status: 'disputed' }).eq('id', order.id);
    const { error } = await supabase.from('disputes').insert({
      order_id: order.id,
      opened_by: profile.id,
      reason,
      status: 'open',
    });

    if (error) alert(error.message);
    else {
      alert('Dispute opened! A Super Admin will review the case.');
      loadDashboard();
    }
  }

  if (loading) {
    return <div className="max-w-6xl mx-auto p-10 text-slate-400">Loading dashboard...</div>;
  }

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10 space-y-8">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-3xl font-bold text-white">Buyer &amp; Seller Dashboard</h1>
          <p className="text-sm text-slate-400">Manage escrow orders, publish social listings, and track alerts.</p>
        </div>

        <div className="flex gap-2 bg-slate-900 p-1.5 rounded-xl border border-slate-800">
          <button
            onClick={() => setTab('orders')}
            className={`px-4 py-2 rounded-lg text-xs font-semibold flex items-center gap-1.5 ${
              tab === 'orders' ? 'bg-blue-600 text-white' : 'text-slate-400 hover:text-white'
            }`}
          >
            <Package className="w-4 h-4" /> Escrow Orders ({orders.length})
          </button>
          <button
            onClick={() => setTab('listings')}
            className={`px-4 py-2 rounded-lg text-xs font-semibold flex items-center gap-1.5 ${
              tab === 'listings' ? 'bg-blue-600 text-white' : 'text-slate-400 hover:text-white'
            }`}
          >
            <Store className="w-4 h-4" /> My Listings ({myListings.length})
          </button>
          <button
            onClick={() => setTab('notifications')}
            className={`px-4 py-2 rounded-lg text-xs font-semibold flex items-center gap-1.5 ${
              tab === 'notifications' ? 'bg-blue-600 text-white' : 'text-slate-400 hover:text-white'
            }`}
          >
            <Bell className="w-4 h-4" /> Alerts ({notifications.length})
          </button>
        </div>
      </div>

      {/* TAB 1: ORDERS */}
      {tab === 'orders' && (
        <div className="space-y-4">
          {orders.length === 0 ? (
            <div className="p-10 text-center bg-slate-900 border border-slate-800 rounded-2xl text-slate-400 text-sm">
              No escrow orders yet. Visit the Marketplace to buy or sell an account.
            </div>
          ) : (
            orders.map((order) => {
              const isBuyer = order.buyer_id === profile?.id;
              return (
                <div
                  key={order.id}
                  className="p-6 bg-slate-900 border border-slate-800 rounded-2xl flex flex-col sm:flex-row sm:items-center justify-between gap-4"
                >
                  <div className="space-y-1">
                    <div className="flex items-center gap-2">
                      <span className="px-2.5 py-0.5 rounded bg-slate-800 text-xs font-bold text-blue-400">
                        {isBuyer ? 'BUYING' : 'SELLING'}
                      </span>
                      <span className="px-2.5 py-0.5 rounded bg-amber-500/15 text-amber-300 text-xs font-semibold uppercase">
                        {order.status.replace('_', ' ')}
                      </span>
                    </div>
                    <h3 className="text-lg font-bold text-white">
                      {order.listings?.title || `Order #${order.id.slice(0, 8)}`}
                    </h3>
                    <p className="text-xs text-slate-400">
                      Amount: <strong className="text-white">{order.amount.toLocaleString()} ETB</strong> • Platform Fee: {order.platform_fee} ETB
                    </p>
                  </div>

                  <div className="flex flex-wrap gap-2">
                    {isBuyer && ['escrow_held', 'credentials_delivered'].includes(order.status) && (
                      <button
                        onClick={() => handleReleaseEscrow(order.id)}
                        className="px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-semibold flex items-center gap-1.5"
                      >
                        <CheckCircle className="w-4 h-4" /> Confirm &amp; Release Escrow
                      </button>
                    )}
                    {['escrow_held', 'credentials_delivered'].includes(order.status) && (
                      <button
                        onClick={() => handleOpenDispute(order)}
                        className="px-4 py-2 rounded-xl bg-red-500/15 hover:bg-red-500/25 text-red-300 border border-red-500/30 text-xs font-semibold flex items-center gap-1.5"
                      >
                        <AlertTriangle className="w-4 h-4" /> Open Dispute
                      </button>
                    )}
                  </div>
                </div>
              );
            })
          )}
        </div>
      )}

      {/* TAB 2: LISTINGS MANAGEMENT + GEMINI AI COPYWRITER */}
      {tab === 'listings' && (
        <div className="grid lg:grid-cols-3 gap-8">
          <form
            onSubmit={handleCreateListing}
            className="lg:col-span-1 bg-slate-900 border border-slate-800 rounded-2xl p-6 space-y-4 h-fit"
          >
            <h2 className="text-lg font-bold text-white flex items-center gap-2">
              <PlusCircle className="w-5 h-5 text-blue-400" /> Create New Listing
            </h2>

            <div>
              <label className="block text-xs text-slate-400 mb-1">Listing Title</label>
              <input
                type="text"
                required
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="e.g., 120K Ethiopian Comedy TikTok Account"
                className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3.5 py-2 text-sm text-white"
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs text-slate-400 mb-1">Platform</label>
                <select
                  value={platform}
                  onChange={(e) => setPlatform(e.target.value as Listing['platform'])}
                  className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-sm text-white"
                >
                  {['TikTok', 'Instagram', 'YouTube', 'Telegram', 'Facebook', 'X', 'Snapchat'].map((p) => (
                    <option key={p} value={p}>{p}</option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs text-slate-400 mb-1">Price (ETB)</label>
                <input
                  type="number"
                  required
                  min={100}
                  value={price}
                  onChange={(e) => setPrice(Number(e.target.value))}
                  className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-sm text-white"
                />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs text-slate-400 mb-1">Followers</label>
                <input
                  type="number"
                  required
                  value={followers}
                  onChange={(e) => setFollowers(Number(e.target.value))}
                  className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-sm text-white"
                />
              </div>
              <div>
                <label className="block text-xs text-slate-400 mb-1">Engagement %</label>
                <input
                  type="number"
                  step="0.1"
                  value={engagementRate}
                  onChange={(e) => setEngagementRate(Number(e.target.value))}
                  className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-sm text-white"
                />
              </div>
            </div>

            <label className="flex items-center gap-2 text-xs text-slate-300 cursor-pointer">
              <input
                type="checkbox"
                checked={monetized}
                onChange={(e) => setMonetized(e.target.checked)}
                className="rounded"
              />
              Account is Monetized / Creator Fund Eligible
            </label>

            <div>
              <div className="flex items-center justify-between mb-1">
                <label className="text-xs text-slate-400">Description</label>
                <button
                  type="button"
                  onClick={generateAiDescription}
                  disabled={aiGenerating}
                  className="text-xs text-indigo-400 hover:text-indigo-300 font-semibold flex items-center gap-1"
                >
                  <Sparkles className="w-3.5 h-3.5" />
                  {aiGenerating ? 'Writing...' : 'Generate with Gemini AI'}
                </button>
              </div>
              <textarea
                rows={4}
                required
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="Describe audience demographics, niche, and transfer details..."
                className="w-full bg-slate-950 border border-slate-800 rounded-xl p-3 text-sm text-white"
              />
            </div>

            <button
              type="submit"
              disabled={creatingListing}
              className="w-full py-2.5 rounded-xl bg-blue-600 hover:bg-blue-500 font-semibold text-sm text-white"
            >
              {creatingListing ? 'Publishing...' : 'Publish Listing'}
            </button>
          </form>

          <div className="lg:col-span-2 space-y-4">
            <h2 className="text-lg font-bold text-white">Your Published Listings</h2>
            {myListings.length === 0 ? (
              <div className="p-8 bg-slate-900 border border-slate-800 rounded-2xl text-sm text-slate-400">
                You have not created any listings yet.
              </div>
            ) : (
              myListings.map((item) => (
                <div
                  key={item.id}
                  className="p-5 bg-slate-900 border border-slate-800 rounded-2xl flex items-center justify-between gap-4"
                >
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="text-xs font-bold text-blue-400">{item.platform}</span>
                      <span className="text-xs uppercase px-2 py-0.5 rounded bg-slate-800 text-slate-300">
                        {item.status}
                      </span>
                    </div>
                    <h3 className="font-bold text-white mt-1">{item.title}</h3>
                    <p className="text-xs text-slate-400 mt-0.5">
                      {item.followers_count.toLocaleString()} followers • {item.price.toLocaleString()} ETB
                    </p>
                  </div>
                  <button
                    onClick={() => handleDeleteListing(item.id)}
                    className="p-2 text-slate-400 hover:text-red-400 rounded-lg"
                    title="Delete Listing"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              ))
            )}
          </div>
        </div>
      )}

      {/* TAB 3: NOTIFICATIONS */}
      {tab === 'notifications' && (
        <div className="space-y-3">
          {notifications.length === 0 ? (
            <div className="p-8 bg-slate-900 border border-slate-800 rounded-2xl text-sm text-slate-400">
              No notifications yet.
            </div>
          ) : (
            notifications.map((n) => (
              <div key={n.id} className="p-4 bg-slate-900 border border-slate-800 rounded-xl">
                <div className="font-semibold text-sm text-white">{n.title}</div>
                <div className="text-xs text-slate-400 mt-1">{n.body}</div>
              </div>
            ))
          )}
        </div>
      )}
    </div>
  );
}
