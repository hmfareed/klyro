'use client';

import React, { useEffect, useState } from 'react';
import { CheckCircle2, XCircle } from 'lucide-react';

/**
 * Connected accounts (§9) vs social links (§8), made explicit:
 * a displayed URL never implies OAuth/API access.
 */
export function ConnectedAccountsCard() {
  const [accounts, setAccounts] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    async function load() {
      try {
        const res = await fetch('/api/v1/users/me/connected-accounts');
        const json = await res.json();
        if (res.ok) setAccounts(json.data || []);
      } finally {
        setLoading(false);
      }
    }
    load();
  }, []);

  return (
    <div className="bg-white border border-[#EDF1F7] rounded-2xl p-5">
      <h3 className="text-xs font-bold">Connected Accounts</h3>
      <p className="text-[11px] text-slate-400 mt-0.5 mb-3">OAuth/API access — different from profile link URLs.</p>
      {loading ? (
        <p className="text-[11px] text-slate-400">Loading…</p>
      ) : (
        <ul className="space-y-2">
          {accounts.map((a: any) => (
            <li key={a.provider} className="flex items-center justify-between text-xs">
              <span className="font-semibold capitalize">{a.label}</span>
              {a.connected ? (
                <span className="inline-flex items-center gap-1 text-[11px] font-bold text-emerald-600"><CheckCircle2 className="w-3.5 h-3.5" /> Connected</span>
              ) : (
                <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-slate-400"><XCircle className="w-3.5 h-3.5" /> Not connected</span>
              )}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
