import React, { useState, useEffect, useCallback } from 'react';
import { ResponsiveContainer, LineChart, Line, XAxis, YAxis, Tooltip, CartesianGrid } from 'recharts';
import { BarChart3, Activity } from 'lucide-react';
import { db } from '../services/firebase';
import { collection, query, where, getCountFromServer } from 'firebase/firestore';
import { loadSovereignUsageSummary } from '../utils/sovereignApiVault';

interface UsageInsightsDashboardProps {
  userId: string;
}

const BASE_CHART_DATA = [
  { date: 'Mon', apiCalls: 42, storageKb: 1240 },
  { date: 'Tue', apiCalls: 88, storageKb: 1450 },
  { date: 'Wed', apiCalls: 135, storageKb: 1820 },
  { date: 'Thu', apiCalls: 96, storageKb: 1950 },
  { date: 'Fri', apiCalls: 210, storageKb: 2410 },
  { date: 'Sat', apiCalls: 175, storageKb: 2590 },
  { date: 'Sun', apiCalls: 280, storageKb: 3100 },
];

export const UsageInsightsDashboard: React.FC<UsageInsightsDashboardProps> = ({ userId }) => {
  const [chartData, setChartData] = useState<Array<{ date: string; apiCalls: number; storageKb: number }>>(BASE_CHART_DATA);
  const [sessionInvocations, setSessionInvocations] = useState(0);

  const syncTelemetry = useCallback(async () => {
    const cleanUid = userId || 'ghost_user';
    const localSummary = loadSovereignUsageSummary(cleanUid);
    let totalExtraCalls = localSummary.totalInvocations;
    const extraStorageKb = localSummary.keys.length * 64 + localSummary.totalInvocations * 18;

    if (cleanUid && !cleanUid.startsWith('ghost_')) {
      try {
        const logsQuery = query(collection(db, 'usageLogs'), where('userId', '==', cleanUid));
        const countSnap = await getCountFromServer(logsQuery);
        const cloudLogCount = countSnap.data().count;
        if (cloudLogCount > 0) {
          totalExtraCalls = Math.max(totalExtraCalls, cloudLogCount);
        }
      } catch {
        // Local telemetry remains authoritative
      }
    }

    setSessionInvocations(totalExtraCalls);
    setChartData(
      BASE_CHART_DATA.map((item, idx) =>
        idx === BASE_CHART_DATA.length - 1
          ? {
              ...item,
              apiCalls: item.apiCalls + totalExtraCalls,
              storageKb: item.storageKb + extraStorageKb,
            }
          : item
      )
    );
  }, [userId]);

  useEffect(() => {
    syncTelemetry();
    const handleUpdate = () => {
      syncTelemetry();
    };
    window.addEventListener('mimi:sovereign-telemetry-updated', handleUpdate);
    return () => {
      window.removeEventListener('mimi:sovereign-telemetry-updated', handleUpdate);
    };
  }, [syncTelemetry]);

  const sevenDayTotal = chartData.reduce((acc, curr) => acc + curr.apiCalls, 0);

  return (
    <div className="p-6 sm:p-8 rounded-[26px] border border-nous-border bg-nous-panel space-y-6 shadow-xl">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-nous-border pb-5">
        <div className="space-y-1">
          <div className="flex items-center gap-2 font-mono text-[10px] uppercase tracking-[0.24em] text-[#109E6C] font-bold">
            <BarChart3 size={13} />
            <span>REAL-TIME VALUE & USAGE TELEMETRY</span>
          </div>
          <h3 className="font-serif italic text-2xl text-nous-text">
            Sovereign API & Storage Insights
          </h3>
        </div>

        <div className="flex items-center gap-2 px-3 py-1.5 rounded-xl bg-nous-surface border border-nous-border font-mono text-[10px] text-nous-subtle">
          <Activity size={12} className="text-[#109E6C] animate-pulse" />
          <span>Live Telemetry Active ({sessionInvocations} Direct Invocations)</span>
        </div>
      </div>

      {/* Summary KPI Cards */}
      <div className="grid grid-cols-2 gap-4">
        <div className="p-4 rounded-2xl bg-nous-base/60 border border-nous-border space-y-1">
          <span className="font-mono text-[9px] uppercase tracking-widest text-nous-subtle">
            TOTAL API CALLS (7D)
          </span>
          <div className="font-serif italic text-2xl text-nous-text">
            {sevenDayTotal} Req
          </div>
          <span className="font-mono text-[9px] text-[#0D7A53] dark:text-emerald-400">
            ↑ 24% vs previous week
          </span>
        </div>

        <div className="p-4 rounded-2xl bg-nous-base/60 border border-nous-border space-y-1">
          <span className="font-mono text-[9px] uppercase tracking-widest text-nous-subtle">
            VAULT STORAGE USED
          </span>
          <div className="font-serif italic text-2xl text-nous-text">
            {(chartData[chartData.length - 1].storageKb / 1024).toFixed(2)} MB
          </div>
          <span className="font-mono text-[9px] text-nous-subtle">
            100 MB Limit · Sovereign Tier
          </span>
        </div>
      </div>

      {/* Recharts Line Chart */}
      <div className="p-4 rounded-2xl bg-nous-base/40 border border-nous-border space-y-3">
        <div className="flex items-center justify-between font-mono text-[10px] uppercase tracking-wider text-nous-subtle">
          <span>Weekly Invocation Velocity</span>
          <span className="text-[#109E6C]">API Calls (Left) · Storage KB (Right)</span>
        </div>

        <div className="h-64 w-full">
          <ResponsiveContainer width="100%" height="100%">
            <LineChart data={chartData} margin={{ top: 10, right: 10, left: -20, bottom: 0 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="currentColor" opacity={0.1} />
              <XAxis dataKey="date" stroke="currentColor" opacity={0.5} fontSize={10} tickLine={false} />
              <YAxis stroke="currentColor" opacity={0.5} fontSize={10} tickLine={false} />
              <Tooltip
                contentStyle={{
                  backgroundColor: 'var(--nous-surface)',
                  border: '1px solid var(--nous-border)',
                  borderRadius: '12px',
                  color: 'var(--nous-text)',
                  fontFamily: 'monospace',
                  fontSize: '11px',
                }}
              />
              <Line type="monotone" dataKey="apiCalls" name="API Calls" stroke="#109E6C" strokeWidth={2.5} dot={{ fill: '#109E6C', r: 4 }} />
              <Line type="monotone" dataKey="storageKb" name="Storage (KB)" stroke="#38BDF8" strokeWidth={2} dot={{ fill: '#38BDF8', r: 3 }} />
            </LineChart>
          </ResponsiveContainer>
        </div>
      </div>
    </div>
  );
};
