'use client';

import React, { useEffect, useState } from 'react';
import { createClient } from '@/lib/supabase/client';
import type { Conversation, Dispute, Profile, WalletTransaction } from '@/types/marketplace';
import {
  ShieldAlert, MessageSquare, AlertTriangle, Wallet, Users, FileText, Sparkles, Send, Check, X
} from 'lucide-react';

export default function SuperAdminPage() {
  const supabase = createClient();

  const [tab, setTab] = useState<'conversations' | 'disputes' | 'finance' | 'users' | 'audit'>('conversations');
  const [conversations, setConversations] = useState<Conversation[]>([]);
  const [disputes, setDisputes] = useState<Dispute[]>([]);
  const [transactions, setTransactions] = useState<WalletTransaction[]>([]);
  const [users, setUsers] = useState<Profile[]>([]);
  const [auditLogs, setAuditLogs] = useState<any[]>([]);

  // Chat Intervention State
  const [activeConvId, setActiveConvId] = useState<string | null>(null);
  const [convMessages, setConvMessages] = useState<any[]>([]);
  const [interventionText, setInterventionText] = useState('');

  // Gemini AI Dispute Summary State
  const [aiSummarizingId, setAiSummarizingId] = useState<string | null>(null);
  const [aiSummaries, setAiSummaries] = useState<Record<string, string>>({});

  useEffect(() => {
    loadAdminData();
  }, []);

  async function loadAdminData() {
    const [cRes, dRes, tRes, uRes, aRes] = await Promise.all([
      supabase.from('conversations').select('*, listings(title, platform)').order('last_message_at', { ascending: false }),
      supabase.from('disputes').select('*').order('created_at', { ascending: false }),
      supabase.from('wallet_transactions').select('*').order('created_at', { ascending: false }),
      supabase.from('profiles').select('*').order('created_at', { ascending: false }),
      supabase.from('audit_logs').select('*').order('created_at', { ascending: false }).limit(50),
    ]);

    setConversations((cRes.data as Conversation[]) || []);
    setDisputes((dRes.data as Dispute[]) || []);
    setTransactions((tRes.data as WalletTransaction[]) || []);
    setUsers((uRes.data as Profile[]) || []);
    setAuditLogs(aRes.data || []);
  }

  async function inspectConversation(convId: string) {
    setActiveConvId(convId);
    const { data } = await supabase
      .from('messages')
      .select('*')
      .eq('conversation_id', convId)
      .order('created_at', { ascending: true });
    setConvMessages(data || []);
  }

  async function sendAdminIntervention(e: React.FormEvent) {
    e.preventDefault();
    if (!activeConvId || !interventionText.trim()) return;

    const res = await fetch('/api/admin/action', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        action: 'intervene_chat',
        payload: { conversation_id: activeConvId, content: interventionText.trim() },
      }),
    });
    if (res.ok) {
      setInterventionText('');
      inspectConversation(activeConvId);
      loadAdminData();
    } else {
      const err = await res.json();
      alert(err.error || 'Failed to intervene');
    }
  }

  async function summarizeDisputeWithGemini(dispute: Dispute) {
    setAiSummarizingId(dispute.id);
    try {
      const { data: msgs } = await supabase
        .from('messages')
        .select('sender_role, content')
        .eq('conversation_id', dispute.conversation_id || '')
        .order('created_at', { ascending: true });

      const transcript = (msgs || []).map((m) => `[${m.sender_role}]: ${m.content}`).join('\n');

      const res = await fetch('/api/ai', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'admin_summarize_dispute',
          payload: { reason: dispute.reason, transcript },
        }),
      });
      const data = await res.json();
      if (data.reply) {
        setAiSummaries((prev) => ({ ...prev, [dispute.id]: data.reply }));
      }
    } finally {
      setAiSummarizingId(null);
    }
  }

  async function resolveDispute(dispute: Dispute, decision: 'resolved_buyer' | 'resolved_seller') {
    const notes = prompt(`Enter resolution notes for ${decision}:`) || '';
    const res = await fetch('/api/admin/action', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        action: 'resolve_dispute',
        payload: {
          dispute_id: dispute.id,
          order_id: dispute.order_id,
          decision,
          resolution_notes: notes,
          ai_summary: aiSummaries[dispute.id] || dispute.ai_summary || '',
        },
      }),
    });
    if (res.ok) {
      alert('Dispute resolved and logged.');
      loadAdminData();
    }
  }

  async function processWalletTx(txId: string, decision: 'approved' | 'rejected') {
    const notes = prompt(`Admin notes for ${decision}:`) || '';
    const { error } = await supabase.rpc('admin_process_transaction', {
      p_tx_id: txId,
      p_decision: decision,
      p_notes: notes,
    });
    if (error) alert(error.message);
    else loadAdminData();
  }

  async function updateRole(target: Profile, newRole: Profile['role']) {
    const res = await fetch('/api/admin/action', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        action: 'update_user_role',
        payload: {
          target_user_id: target.id,
          role: newRole,
          is_suspended: target.is_suspended,
          is_verified: target.is_verified,
          permissions: target.permissions,
        },
      }),
    });
    if (res.ok) loadAdminData();
    else {
      const err = await res.json();
      alert(err.error);
    }
  }

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10 space-y-8">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h1 className="text-3xl font-bold text-white flex items-center gap-2.5">
            <ShieldAlert className="w-8 h-8 text-red-400" /> Super Admin Control Center
          </h1>
          <p className="text-sm text-slate-400">
            Live conversation surveillance, chat intervention, AI dispute mediation, financial approvals, and audit trails.
          </p>
        </div>
      </div>

      {/* Navigation Tabs */}
      <div className="flex flex-wrap gap-2 bg-slate-900 p-2 rounded-2xl border border-slate-800">
        {[
          { id: 'conversations', label: `All Conversations (${conversations.length})`, icon: MessageSquare },
          { id: 'disputes', label: `Disputes (${disputes.length})`, icon: AlertTriangle },
          { id: 'finance', label: `Deposits & Withdrawals (${transactions.filter((t) => t.status === 'pending').length} Pending)`, icon: Wallet },
          { id: 'users', label: `Users & Roles (${users.length})`, icon: Users },
          { id: 'audit', label: `Audit Logs (${auditLogs.length})`, icon: FileText },
        ].map((item) => {
          const Icon = item.icon;
          return (
            <button
              key={item.id}
              onClick={() => setTab(item.id as typeof tab)}
              className={`px-4 py-2 rounded-xl text-xs font-semibold flex items-center gap-2 transition ${
                tab === item.id ? 'bg-blue-600 text-white' : 'text-slate-400 hover:text-white'
              }`}
            >
              <Icon className="w-4 h-4" /> {item.label}
            </button>
          );
        })}
      </div>

      {/* 1. ALL CONVERSATIONS MONITORING & ADMIN INTERVENTION */}
      {tab === 'conversations' && (
        <div className="grid lg:grid-cols-3 gap-6">
          <div className="bg-slate-900 border border-slate-800 rounded-2xl p-4 space-y-2">
            <h2 className="font-bold text-white text-sm pb-2 border-b border-slate-800">All Marketplace Chats</h2>
            {conversations.map((c) => (
              <button
                key={c.id}
                onClick={() => inspectConversation(c.id)}
                className={`w-full text-left p-3 rounded-xl border transition ${
                  activeConvId === c.id ? 'bg-blue-600/20 border-blue-500/40' : 'border-transparent hover:bg-slate-800'
                }`}
              >
                <div className="text-xs font-bold text-blue-400">
                  {c.listings?.platform || 'Listing'} • {c.status.toUpperCase()}
                </div>
                <div className="text-sm text-white font-medium truncate">
                  {c.listings?.title || c.id.slice(0, 8)}
                </div>
              </button>
            ))}
          </div>

          <div className="lg:col-span-2 bg-slate-900 border border-slate-800 rounded-2xl p-5 flex flex-col justify-between min-h-[450px]">
            {!activeConvId ? (
              <div className="text-slate-400 text-sm m-auto">Select any conversation on the left to monitor or intervene.</div>
            ) : (
              <>
                <div className="space-y-3 overflow-y-auto max-h-[360px] mb-4">
                  {convMessages.map((m) => (
                    <div
                      key={m.id}
                      className={`p-3 rounded-xl text-xs ${
                        m.is_admin_intervention
                          ? 'bg-red-950 border border-red-500/50 text-red-200'
                          : 'bg-slate-950 border border-slate-800 text-slate-200'
                      }`}
                    >
                      <div className="font-bold text-slate-400 mb-1">
                        Role: {m.sender_role.toUpperCase()} • {new Date(m.created_at).toLocaleTimeString()}
                      </div>
                      {m.content}
                    </div>
                  ))}
                </div>

                <form onSubmit={sendAdminIntervention} className="flex gap-2 pt-3 border-t border-slate-800">
                  <input
                    type="text"
                    value={interventionText}
                    onChange={(e) => setInterventionText(e.target.value)}
                    placeholder="Send official Super Admin intervention message into this chat..."
                    className="flex-1 bg-slate-950 border border-red-500/40 rounded-xl px-4 py-2.5 text-sm text-white"
                  />
                  <button
                    type="submit"
                    className="px-4 py-2.5 rounded-xl bg-red-600 hover:bg-red-500 text-white text-xs font-bold flex items-center gap-1.5"
                  >
                    <Send className="w-4 h-4" /> Intervene
                  </button>
                </form>
              </>
            )}
          </div>
        </div>
      )}

      {/* 2. DISPUTE MANAGEMENT + GEMINI AI CASE SUMMARIZER */}
      {tab === 'disputes' && (
        <div className="space-y-4">
          {disputes.map((d) => (
            <div key={d.id} className="p-6 bg-slate-900 border border-slate-800 rounded-2xl space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-4">
                <div>
                  <span className="px-2.5 py-0.5 rounded bg-red-500/20 text-red-300 text-xs font-bold uppercase">
                    {d.status}
                  </span>
                  <h3 className="text-lg font-bold text-white mt-1">Order #{d.order_id.slice(0, 8)}</h3>
                  <p className="text-sm text-slate-300 mt-1">Reason: {d.reason}</p>
                </div>

                <div className="flex flex-wrap gap-2">
                  <button
                    onClick={() => summarizeDisputeWithGemini(d)}
                    disabled={aiSummarizingId === d.id}
                    className="px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-semibold flex items-center gap-1.5"
                  >
                    <Sparkles className="w-4 h-4" />
                    {aiSummarizingId === d.id ? 'Gemini Analyzing...' : 'AI Summarize Case'}
                  </button>
                  {d.status === 'open' && (
                    <>
                      <button
                        onClick={() => resolveDispute(d, 'resolved_buyer')}
                        className="px-3.5 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-xs font-semibold text-white"
                      >
                        Refund Buyer
                      </button>
                      <button
                        onClick={() => resolveDispute(d, 'resolved_seller')}
                        className="px-3.5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-xs font-semibold text-white"
                      >
                        Release to Seller
                      </button>
                    </>
                  )}
                </div>
              </div>

              {(aiSummaries[d.id] || d.ai_summary) && (
                <div className="p-4 rounded-xl bg-indigo-950/50 border border-indigo-500/40 text-xs text-indigo-100 whitespace-pre-wrap leading-relaxed">
                  <div className="font-bold text-indigo-300 mb-1 flex items-center gap-1.5">
                    <Sparkles className="w-4 h-4" /> Gemini AI Dispute Analysis
                  </div>
                  {aiSummaries[d.id] || d.ai_summary}
                </div>
              )}
            </div>
          ))}
        </div>
      )}

      {/* 3. FINANCIAL APPROVALS (DEPOSITS & WITHDRAWALS) */}
      {tab === 'finance' && (
        <div className="bg-slate-900 border border-slate-800 rounded-2xl overflow-hidden">
          <table className="w-full text-left text-sm">
            <thead className="bg-slate-950 text-slate-400 text-xs uppercase">
              <tr>
                <th className="p-4">Type</th>
                <th className="p-4">Amount</th>
                <th className="p-4">Method &amp; Ref</th>
                <th className="p-4">Status</th>
                <th className="p-4 text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800">
              {transactions.map((tx) => (
                <tr key={tx.id}>
                  <td className="p-4 font-semibold capitalize text-white">{tx.type.replace('_', ' ')}</td>
                  <td className="p-4 font-bold text-emerald-400">{tx.amount.toLocaleString()} ETB</td>
                  <td className="p-4 text-xs text-slate-300">
                    {tx.payment_method} • <span className="font-mono">{tx.reference_code}</span>
                  </td>
                  <td className="p-4 text-xs uppercase font-bold text-amber-400">{tx.status}</td>
                  <td className="p-4 text-right space-x-2">
                    {tx.status === 'pending' && (
                      <>
                        <button
                          onClick={() => processWalletTx(tx.id, 'approved')}
                          className="p-2 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white"
                          title="Approve"
                        >
                          <Check className="w-4 h-4" />
                        </button>
                        <button
                          onClick={() => processWalletTx(tx.id, 'rejected')}
                          className="p-2 rounded-lg bg-red-600 hover:bg-red-500 text-white"
                          title="Reject"
                        >
                          <X className="w-4 h-4" />
                        </button>
                      </>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {/* 4. USER MANAGEMENT & RBAC ROLES */}
      {tab === 'users' && (
        <div className="bg-slate-900 border border-slate-800 rounded-2xl overflow-hidden">
          <table className="w-full text-left text-sm">
            <thead className="bg-slate-950 text-slate-400 text-xs uppercase">
              <tr>
                <th className="p-4">User</th>
                <th className="p-4">Role</th>
                <th className="p-4">Status</th>
                <th className="p-4 text-right">Assign Role</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800">
              {users.map((u) => (
                <tr key={u.id}>
                  <td className="p-4">
                    <div className="font-semibold text-white">{u.full_name}</div>
                    <div className="text-xs text-slate-400">{u.email}</div>
                  </td>
                  <td className="p-4 text-xs uppercase font-bold text-blue-400">{u.role}</td>
                  <td className="p-4 text-xs">{u.is_suspended ? 'Suspended' : 'Active'}</td>
                  <td className="p-4 text-right">
                    <select
                      value={u.role}
                      onChange={(e) => updateRole(u, e.target.value as Profile['role'])}
                      className="bg-slate-950 border border-slate-700 rounded-lg px-2.5 py-1.5 text-xs text-white"
                    >
                      {['user', 'seller', 'moderator', 'admin', 'super_admin'].map((r) => (
                        <option key={r} value={r}>{r}</option>
                      ))}
                    </select>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {/* 5. IMMUTABLE AUDIT LOGS */}
      {tab === 'audit' && (
        <div className="bg-slate-900 border border-slate-800 rounded-2xl p-5 space-y-2">
          {auditLogs.map((log) => (
            <div key={log.id} className="p-3 rounded-xl bg-slate-950 border border-slate-800 text-xs flex flex-wrap justify-between gap-2">
              <div>
                <span className="font-bold text-blue-400">{log.action}</span> on{' '}
                <span className="font-mono text-slate-300">{log.target_table}</span> ({log.target_id})
              </div>
              <div className="text-slate-500">{new Date(log.created_at).toLocaleString()}</div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
