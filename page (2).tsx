'use client';

import React, { useEffect, useState } from 'react';
import { createClient } from '@/lib/supabase/client';
import type { Conversation, Message } from '@/types/marketplace';
import { Send, ShieldAlert } from 'lucide-react';

export default function MessagesPage() {
  const supabase = createClient();

  const [userId, setUserId] = useState<string | null>(null);
  const [conversations, setConversations] = useState<Conversation[]>([]);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [messages, setMessages] = useState<Message[]>([]);
  const [newMessage, setNewMessage] = useState('');

  useEffect(() => {
    initChat();
  }, []);

  useEffect(() => {
    if (!selectedId) return;
    loadMessages(selectedId);

    const channel = supabase
      .channel(`room-${selectedId}`)
      .on(
        'postgres_changes',
        { event: 'INSERT', schema: 'public', table: 'messages', filter: `conversation_id=eq.${selectedId}` },
        (payload) => {
          setMessages((prev) => [...prev, payload.new as Message]);
        }
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, [selectedId]);

  async function initChat() {
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) return;
    setUserId(user.id);

    const { data } = await supabase
      .from('conversations')
      .select('*, listings(title, platform)')
      .order('last_message_at', { ascending: false });

    const convs = (data as Conversation[]) || [];
    setConversations(convs);
    if (convs.length > 0) setSelectedId(convs[0].id);
  }

  async function loadMessages(convId: string) {
    const { data } = await supabase
      .from('messages')
      .select('*')
      .eq('conversation_id', convId)
      .order('created_at', { ascending: true });
    setMessages((data as Message[]) || []);
  }

  async function handleSend(e: React.FormEvent) {
    e.preventDefault();
    if (!newMessage.trim() || !selectedId || !userId) return;

    const text = newMessage.trim();
    setNewMessage('');

    await supabase.from('messages').insert({
      conversation_id: selectedId,
      sender_id: userId,
      sender_role: 'user',
      content: text,
    });
  }

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
      <div className="grid md:grid-cols-3 bg-slate-900 border border-slate-800 rounded-2xl overflow-hidden min-h-[600px]">
        {/* Conversation List */}
        <div className="border-r border-slate-800 p-4 space-y-2">
          <h2 className="font-bold text-white px-2 pb-2 border-b border-slate-800">Trade Rooms</h2>
          {conversations.length === 0 ? (
            <p className="text-xs text-slate-400 p-2">No active conversations yet.</p>
          ) : (
            conversations.map((c) => (
              <button
                key={c.id}
                onClick={() => setSelectedId(c.id)}
                className={`w-full text-left p-3 rounded-xl transition ${
                  selectedId === c.id ? 'bg-blue-600/20 border border-blue-500/40' : 'hover:bg-slate-800'
                }`}
              >
                <div className="text-xs font-bold text-blue-400">
                  {c.listings?.platform || 'Trade'} {c.admin_intervened && '• Admin Active'}
                </div>
                <div className="text-sm font-semibold text-white truncate">
                  {c.listings?.title || `Room #${c.id.slice(0, 8)}`}
                </div>
              </button>
            ))
          )}
        </div>

        {/* Active Chat */}
        <div className="md:col-span-2 flex flex-col">
          <div className="flex-1 p-5 space-y-3 overflow-y-auto max-h-[500px]">
            {messages.map((m) => {
              const isMe = m.sender_id === userId;
              const isAdmin = m.is_admin_intervention || m.sender_role === 'admin';
              const isSystem = m.sender_role === 'system';

              if (isSystem) {
                return (
                  <div key={m.id} className="text-center text-xs text-amber-300 bg-amber-500/10 py-2 px-4 rounded-xl">
                    {m.content}
                  </div>
                );
              }

              return (
                <div
                  key={m.id}
                  className={`max-w-[80%] p-3.5 rounded-2xl text-sm ${
                    isAdmin
                      ? 'bg-red-950/80 border border-red-500/50 text-red-100 mx-auto'
                      : isMe
                      ? 'bg-blue-600 text-white ml-auto'
                      : 'bg-slate-800 text-slate-100 mr-auto'
                  }`}
                >
                  {isAdmin && (
                    <div className="text-[11px] font-bold text-red-400 flex items-center gap-1 mb-1">
                      <ShieldAlert className="w-3.5 h-3.5" /> SUPER ADMIN MODERATOR
                    </div>
                  )}
                  {m.content}
                </div>
              );
            })}
          </div>

          {selectedId && (
            <form onSubmit={handleSend} className="p-4 border-t border-slate-800 flex gap-2 bg-slate-950">
              <input
                type="text"
                value={newMessage}
                onChange={(e) => setNewMessage(e.target.value)}
                placeholder="Write a message (Never share passwords before escrow is locked)..."
                className="flex-1 bg-slate-900 border border-slate-700 rounded-xl px-4 py-2.5 text-sm text-white"
              />
              <button type="submit" className="px-4 py-2.5 bg-blue-600 hover:bg-blue-500 rounded-xl text-white">
                <Send className="w-4 h-4" />
              </button>
            </form>
          )}
        </div>
      </div>
    </div>
  );
}
