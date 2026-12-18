import React, { useMemo, useState } from 'react';
import { CheckCircle2, Clock, FileText, Search, XCircle } from 'lucide-react';
import { formatNaira } from '../data/catalog';
import type { TransactionRecord } from '../types';
import { NetworkBadge } from './NetworkBadge';

interface HistoryViewProps {
  transactions: TransactionRecord[];
  loading: boolean;
  onSelectTransaction: (tx: TransactionRecord) => void;
}

type FilterType = 'all' | 'data' | 'airtime' | 'bills' | 'funding' | 'exam';

export function HistoryView({ transactions, loading, onSelectTransaction }: HistoryViewProps) {
  const [filter, setFilter] = useState<FilterType>('all');
  const [queryText, setQueryText] = useState('');

  const filtered = useMemo(() => {
    const q = queryText.trim().toLowerCase();
    return transactions.filter((tx) => {
      const matchesType =
        filter === 'all'
          ? true
          : filter === 'bills'
            ? tx.type === 'cable' || tx.type === 'electricity'
            : filter === 'funding'
              ? tx.type === 'funding' || tx.type === 'referral_bonus' || tx.type === 'airtime_to_cash'
              : tx.type === filter;
      if (!matchesType) return false;
      if (!q) return true;
      return (
        tx.planName.toLowerCase().includes(q) ||
        tx.recipient.toLowerCase().includes(q) ||
        tx.reference.toLowerCase().includes(q) ||
        tx.provider.toLowerCase().includes(q)
      );
    });
  }, [transactions, filter, queryText]);

  const formatTime = (tx: TransactionRecord) => {
    if (tx.createdAt && typeof tx.createdAt.toDate === 'function') {
      return tx.createdAt.toDate().toLocaleString('en-NG', {
        month: 'short',
        day: 'numeric',
        hour: '2-digit',
        minute: '2-digit',
      });
    }
    return 'Just now';
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h2 className="text-lg font-bold text-slate-900 dark:text-white">Transaction History</h2>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Tap any transaction to view, download PNG, or print an official receipt
          </p>
        </div>

        <div className="relative w-full sm:w-72">
          <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            type="search"
            value={queryText}
            onChange={(e) => setQueryText(e.target.value)}
            placeholder="Search phone, plan, or ref..."
            className="w-full min-h-[44px] pl-10 pr-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 text-sm text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-emerald-500"
          />
        </div>
      </div>

      {/* Interactive Filter Tabs */}
      <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
        {(
          [
            ['all', 'All'],
            ['data', 'Data'],
            ['airtime', 'Airtime'],
            ['bills', 'Cable & Power'],
            ['exam', 'Exam PINs'],
            ['funding', 'Funding'],
          ] as [FilterType, string][]
        ).map(([id, label]) => (
          <button
            key={id}
            type="button"
            onClick={() => setFilter(id)}
            className={`min-h-[40px] px-3.5 rounded-xl text-xs font-semibold whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
              filter === id
                ? 'bg-slate-900 dark:bg-emerald-600 text-white'
                : 'bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800'
            }`}
          >
            {label}
          </button>
        ))}
      </div>

      <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 overflow-hidden">
        {loading ? (
          <div className="p-8 space-y-4">
            {[1, 2, 3].map((n) => (
              <div key={n} className="h-14 rounded-xl bg-slate-100 dark:bg-slate-800/70" />
            ))}
          </div>
        ) : filtered.length === 0 ? (
          <div className="p-12 text-center">
            <div className="w-12 h-12 rounded-2xl bg-slate-100 dark:bg-slate-800 text-slate-400 flex items-center justify-center mx-auto mb-3">
              <FileText className="w-6 h-6" />
            </div>
            <p className="text-sm font-semibold text-slate-900 dark:text-white">No transactions found</p>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
              {queryText
                ? 'Try clearing your search query or switching category filters.'
                : 'Your wallet funding, data bundles, and utility bill receipts will appear here.'}
            </p>
          </div>
        ) : (
          <div className="divide-y divide-slate-100 dark:divide-slate-800">
            {filtered.map((tx) => {
              const isCredit =
                tx.type === 'funding' || tx.type === 'referral_bonus' || tx.type === 'airtime_to_cash';
              return (
                <button
                  key={tx.id}
                  type="button"
                  onClick={() => onSelectTransaction(tx)}
                  className="w-full px-4 sm:px-5 py-3.5 flex items-center justify-between gap-4 hover:bg-slate-50 dark:hover:bg-slate-800/50 text-left transition-colors cursor-pointer"
                >
                  <div className="flex items-center gap-3.5 min-w-0">
                    <NetworkBadge provider={tx.provider} type={tx.type} size="sm" />
                    <div className="min-w-0">
                      <div className="text-sm font-semibold text-slate-900 dark:text-white truncate">
                        {tx.planName}
                      </div>
                      <div className="flex items-center gap-2 text-xs text-slate-500 dark:text-slate-400 mt-0.5 truncate">
                        <span className="font-mono tabular-nums">{tx.recipient}</span>
                        <span aria-hidden="true">·</span>
                        <span>{formatTime(tx)}</span>
                      </div>
                    </div>
                  </div>

                  <div className="text-right shrink-0">
                    <div
                      className={`text-sm font-bold font-mono tabular-nums ${
                        isCredit
                          ? 'text-emerald-600 dark:text-emerald-400'
                          : 'text-slate-900 dark:text-white'
                      }`}
                    >
                      {isCredit ? '+' : '-'}
                      {formatNaira(tx.netAmount)}
                    </div>
                    <div className="mt-0.5 inline-flex items-center gap-1 text-[11px] font-medium">
                      {tx.status === 'success' ? (
                        <span className="inline-flex items-center gap-1 text-emerald-600 dark:text-emerald-400">
                          <CheckCircle2 className="w-3.5 h-3.5" />
                          Success
                        </span>
                      ) : tx.status === 'pending' ? (
                        <span className="inline-flex items-center gap-1 text-amber-600 dark:text-amber-400">
                          <Clock className="w-3.5 h-3.5" />
                          Pending
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1 text-rose-600 dark:text-rose-400">
                          <XCircle className="w-3.5 h-3.5" />
                          Failed
                        </span>
                      )}
                    </div>
                  </div>
                </button>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
