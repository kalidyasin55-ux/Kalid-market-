'use client';

import React, { useEffect, useState } from 'react';
import { createClient } from '@/lib/supabase/client';
import type { Wallet, WalletTransaction } from '@/types/marketplace';
import { Wallet as WalletIcon, ArrowDownCircle, ArrowUpCircle, Lock } from 'lucide-react';

export default function WalletPage() {
  const supabase = createClient();

  const [wallet, setWallet] = useState<Wallet | null>(null);
  const [transactions, setTransactions] = useState<WalletTransaction[]>([]);
  const [txType, setTxType] = useState<'deposit' | 'withdrawal'>('deposit');
  const [amount, setAmount] = useState(1000);
  const [paymentMethod, setPaymentMethod] = useState('Telebirr');
  const [referenceCode, setReferenceCode] = useState('');
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    loadWallet();
  }, []);

  async function loadWallet() {
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) return;

    const { data: wData } = await supabase.from('wallets').select('*').eq('user_id', user.id).single();
    if (wData) setWallet(wData as Wallet);

    const { data: txData } = await supabase
      .from('wallet_transactions')
      .select('*')
      .eq('user_id', user.id)
      .order('created_at', { ascending: false });
    setTransactions((txData as WalletTransaction[]) || []);
  }

  async function handleSubmitTx(e: React.FormEvent) {
    e.preventDefault();
    if (!wallet) return;
    if (txType === 'withdrawal' && amount > wallet.available_balance) {
      alert('Insufficient available balance.');
      return;
    }

    setSubmitting(true);
    const { error } = await supabase.from('wallet_transactions').insert({
      wallet_id: wallet.id,
      user_id: wallet.user_id,
      type: txType,
      amount,
      status: 'pending',
      payment_method: paymentMethod,
      reference_code: referenceCode,
    });

    setSubmitting(false);
    if (error) {
      alert(error.message);
      return;
    }

    setReferenceCode('');
    alert(`${txType === 'deposit' ? 'Deposit' : 'Withdrawal'} request submitted for admin verification.`);
    loadWallet();
  }

  return (
    <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-10 space-y-8">
      <h1 className="text-3xl font-bold text-white">Wallet &amp; Financial Ledger</h1>

      {/* Balances */}
      <div className="grid sm:grid-cols-2 gap-6">
        <div className="p-6 rounded-2xl bg-gradient-to-br from-blue-900/50 to-slate-900 border border-blue-500/30 space-y-2">
          <div className="flex items-center gap-2 text-blue-300 text-sm font-medium">
            <WalletIcon className="w-5 h-5" /> Available Balance
          </div>
          <div className="text-3xl font-extrabold text-white">
            {(wallet?.available_balance ?? 0).toLocaleString()} <span className="text-base font-normal text-slate-400">ETB</span>
          </div>
          <p className="text-xs text-slate-400">Ready for instant escrow purchases or withdrawal</p>
        </div>

        <div className="p-6 rounded-2xl bg-slate-900 border border-slate-800 space-y-2">
          <div className="flex items-center gap-2 text-amber-400 text-sm font-medium">
            <Lock className="w-5 h-5" /> Locked in Escrow
          </div>
          <div className="text-3xl font-extrabold text-white">
            {(wallet?.escrow_balance ?? 0).toLocaleString()} <span className="text-base font-normal text-slate-400">ETB</span>
          </div>
          <p className="text-xs text-slate-400">Held safely during active account transfers</p>
        </div>
      </div>

      {/* Deposit / Withdraw Form & History */}
      <div className="grid lg:grid-cols-3 gap-8">
        <form onSubmit={handleSubmitTx} className="bg-slate-900 border border-slate-800 rounded-2xl p-6 space-y-4 h-fit">
          <div className="grid grid-cols-2 gap-2 bg-slate-950 p-1 rounded-xl border border-slate-800">
            <button
              type="button"
              onClick={() => setTxType('deposit')}
              className={`py-2 rounded-lg text-xs font-semibold flex items-center justify-center gap-1.5 ${
                txType === 'deposit' ? 'bg-emerald-600 text-white' : 'text-slate-400'
              }`}
            >
              <ArrowDownCircle className="w-4 h-4" /> Deposit
            </button>
            <button
              type="button"
              onClick={() => setTxType('withdrawal')}
              className={`py-2 rounded-lg text-xs font-semibold flex items-center justify-center gap-1.5 ${
                txType === 'withdrawal' ? 'bg-blue-600 text-white' : 'text-slate-400'
              }`}
            >
              <ArrowUpCircle className="w-4 h-4" /> Withdraw
            </button>
          </div>

          <div>
            <label className="block text-xs text-slate-400 mb-1">Amount (ETB)</label>
            <input
              type="number"
              required
              min={50}
              value={amount}
              onChange={(e) => setAmount(Number(e.target.value))}
              className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3.5 py-2.5 text-sm text-white"
            />
          </div>

          <div>
            <label className="block text-xs text-slate-400 mb-1">Payment Method</label>
            <select
              value={paymentMethod}
              onChange={(e) => setPaymentMethod(e.target.value)}
              className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3.5 py-2.5 text-sm text-white"
            >
              <option value="Telebirr">Telebirr</option>
              <option value="CBE">Commercial Bank of Ethiopia (CBE)</option>
              <option value="Chapa">Chapa</option>
              <option value="Bank Transfer">Abyssinia / Awash Bank</option>
            </select>
          </div>

          <div>
            <label className="block text-xs text-slate-400 mb-1">
              {txType === 'deposit' ? 'Transaction Reference / Receipt ID' : 'Destination Account / Phone Number'}
            </label>
            <input
              type="text"
              required
              value={referenceCode}
              onChange={(e) => setReferenceCode(e.target.value)}
              placeholder={txType === 'deposit' ? 'e.g., FT26330XYZ' : 'e.g., 0911223344'}
              className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3.5 py-2.5 text-sm text-white"
            />
          </div>

          <button
            type="submit"
            disabled={submitting}
            className="w-full py-3 rounded-xl bg-blue-600 hover:bg-blue-500 font-semibold text-sm text-white"
          >
            {submitting ? 'Submitting...' : `Submit ${txType === 'deposit' ? 'Deposit' : 'Withdrawal'} Request`}
          </button>
        </form>

        <div className="lg:col-span-2 bg-slate-900 border border-slate-800 rounded-2xl p-6 space-y-4">
          <h2 className="text-lg font-bold text-white">Transaction History</h2>
          {transactions.length === 0 ? (
            <p className="text-sm text-slate-400">No wallet transactions recorded yet.</p>
          ) : (
            <div className="divide-y divide-slate-800">
              {transactions.map((tx) => (
                <div key={tx.id} className="py-3.5 flex items-center justify-between text-sm">
                  <div>
                    <div className="font-semibold text-white capitalize">
                      {tx.type.replace('_', ' ')} • {tx.payment_method || 'Escrow'}
                    </div>
                    <div className="text-xs text-slate-400">
                      Ref: {tx.reference_code || 'N/A'} • {new Date(tx.created_at).toLocaleDateString()}
                    </div>
                  </div>
                  <div className="text-right">
                    <div className="font-bold text-white">{tx.amount.toLocaleString()} ETB</div>
                    <span
                      className={`text-[11px] uppercase font-semibold ${
                        tx.status === 'completed'
                          ? 'text-emerald-400'
                          : tx.status === 'rejected'
                          ? 'text-red-400'
                          : 'text-amber-400'
                      }`}
                    >
                      {tx.status}
                    </span>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
