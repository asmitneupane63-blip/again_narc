
import React, { useMemo, useRef } from 'react';
import { AreaChart, Area, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer } from 'recharts';
import { useFarm } from '../context/FarmContext';
import { TaskStatus, SessionStatus } from '../types';

const Dashboard: React.FC = () => {
  const { 
    sessions, tasks, expenses, sales, plots, ponds, currentUser, 
    exportSystemData, importSystemData 
  } = useFarm();
  
  const fileInputRef = useRef<HTMLInputElement>(null);
  
  const activeSessions = sessions.filter(s => s.status === SessionStatus.RUNNING);
  const overdueTasks = tasks.filter(t => t.status === TaskStatus.OVERDUE);
  const totalExpenses = expenses.reduce((sum, e) => sum + e.amount, 0);
  const totalSales = sales.reduce((sum, s) => sum + s.total, 0);
  const profit = totalSales - totalExpenses;

  const alerts = useMemo(() => {
    const list: { id: string, type: 'CRITICAL' | 'WARNING' | 'INFO', message: string, module: string }[] = [];
    if (overdueTasks.length > 0) list.push({ id: 'a1', type: 'CRITICAL', message: `You have ${overdueTasks.length} jobs past their deadline.`, module: 'Work Log' });
    activeSessions.forEach(s => {
      const start = new Date(s.startDate);
      const today = new Date();
      const diff = Math.floor((today.getTime() - start.getTime()) / (1000 * 3600 * 24));
      if (diff > 100) {
        const label = 'varieties' in s ? s.varieties[0]?.variety : s.stocking[0]?.variety;
        list.push({ id: `s-${s.id}`, type: 'WARNING', message: `${label} batch is nearing harvest window.`, module: 'Cycles' });
      }
    });
    return list;
  }, [overdueTasks, activeSessions]);

  const stats = [
    { label: 'Asset Capacity', val: `${Math.round((activeSessions.length / (plots.length + ponds.length || 1)) * 100)}%`, icon: 'fa-map-location-dot', color: 'text-emerald-600', bg: 'bg-emerald-50' },
    { label: 'Active Fleets', val: activeSessions.length, icon: 'fa-rotate-right', color: 'text-purple-600', bg: 'bg-purple-50' },
    { label: 'Health Status', val: 'Optimal', icon: 'fa-shield-heart', color: 'text-blue-600', bg: 'bg-blue-50' },
    { label: 'ROI Index', val: profit > 0 ? '+ High' : 'Neutral', icon: 'fa-chart-line', color: 'text-amber-600', bg: 'bg-amber-50' },
  ];

  const handleImport = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      const success = await importSystemData(file);
      if (success) alert("System database restored successfully.");
      else alert("Invalid backup file format.");
    }
  };

  return (
    <div className="space-y-8 animate-in fade-in duration-500 pb-20">
      {/* Welcome & Data Terminal Header */}
      <div className="bg-white rounded-[3.5rem] p-10 shadow-sm border border-slate-200 flex flex-col xl:flex-row justify-between items-center gap-10 overflow-hidden relative">
        <div className="relative z-10 text-center xl:text-left space-y-4">
          <h1 className="text-4xl font-black text-slate-900 tracking-tighter italic">Welcome, {currentUser?.name}</h1>
          <p className="text-slate-500 text-sm font-medium">Operational metrics and system integrity for the NARC fleet.</p>
          
          <div className="flex flex-wrap justify-center xl:justify-start gap-4 mt-6">
            <div className="bg-slate-950 px-6 py-3 rounded-2xl border border-white/10 shadow-xl">
              <p className="text-[9px] font-black text-slate-500 uppercase tracking-widest mb-1">Center Net Profit</p>
              <p className="text-2xl font-black text-emerald-400 italic font-mono">Rs {profit.toLocaleString()}</p>
            </div>
            <div className="bg-slate-50 px-6 py-3 rounded-2xl border border-slate-200">
              <p className="text-[9px] font-black text-slate-400 uppercase tracking-widest mb-1">Gross Yield</p>
              <p className="text-2xl font-black text-slate-800 italic font-mono">Rs {totalSales.toLocaleString()}</p>
            </div>
          </div>
        </div>

        {/* Cloud/Offline Sync Utility */}
        <div className="bg-slate-50 p-8 rounded-[2.5rem] border border-slate-200 w-full xl:w-auto min-w-[320px] shadow-inner text-center xl:text-left">
           <h4 className="text-[10px] font-black text-slate-400 uppercase tracking-[0.3em] mb-6 flex items-center justify-center xl:justify-start gap-2 italic">
             <i className="fa-solid fa-cloud-arrow-up text-emerald-500"></i> Universal Data Terminal
           </h4>
           <div className="flex flex-col gap-3">
              <button 
                onClick={exportSystemData}
                className="bg-white hover:bg-emerald-50 text-slate-900 border-2 border-slate-100 px-8 py-3.5 rounded-2xl font-black uppercase text-[10px] tracking-widest transition-all shadow-sm flex items-center justify-center gap-3 italic"
              >
                <i className="fa-solid fa-download text-emerald-500"></i> Cloud-Ready Export (.json)
              </button>
              <input type="file" ref={fileInputRef} onChange={handleImport} accept=".json" className="hidden" />
              <button 
                onClick={() => fileInputRef.current?.click()}
                className="bg-slate-200/50 hover:bg-slate-200 text-slate-500 px-8 py-3.5 rounded-2xl font-black uppercase text-[10px] tracking-widest transition-all flex items-center justify-center gap-3 italic"
              >
                <i className="fa-solid fa-upload"></i> Restore System Data
              </button>
           </div>
           <p className="text-[8px] font-black text-slate-400 uppercase tracking-widest mt-4 text-center">Save exported file to Drive/Dropbox for safe keeping</p>
        </div>
      </div>

      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        {stats.map((s, idx) => (
          <div key={idx} className="bg-white p-6 rounded-[2rem] border border-slate-200 shadow-sm hover:shadow-lg transition-all group">
            <div className={`w-12 h-12 ${s.bg} ${s.color} rounded-2xl flex items-center justify-center mb-4 shadow-sm`}>
              <i className={`fa-solid ${s.icon}`}></i>
            </div>
            <p className="text-slate-400 text-[10px] font-black uppercase tracking-widest mb-1 italic">{s.label}</p>
            <h3 className="text-2xl font-black text-slate-900 italic tracking-tighter">{s.val}</h3>
          </div>
        ))}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
        <div className="lg:col-span-2 bg-white p-10 rounded-[3rem] border border-slate-200 shadow-sm">
          <div className="mb-10 flex justify-between items-end">
            <div>
              <h4 className="text-sm font-black text-slate-900 uppercase italic">Fleet Financial Momentum</h4>
              <p className="text-[10px] text-slate-400 mt-1 uppercase tracking-widest italic">Consolidated Inflow vs Outflow</p>
            </div>
            <span className="bg-emerald-50 text-emerald-600 px-4 py-1 rounded-full text-[9px] font-black uppercase tracking-widest border border-emerald-100 italic">Live Analytics</span>
          </div>
          <div className="h-[300px]">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={[{n:'P1',d:400,c:240}, {n:'P2',d:300,c:139}, {n:'P3',d:200,c:980}, {n:'P4',d:278,c:390}]}>
                <defs>
                  <linearGradient id="colorCredit" x1="0" y1="0" x2="0" y2="1"><stop offset="5%" stopColor="#10b981" stopOpacity={0.1}/><stop offset="95%" stopColor="#10b981" stopOpacity={0}/></linearGradient>
                  <linearGradient id="colorDebit" x1="0" y1="0" x2="0" y2="1"><stop offset="5%" stopColor="#ef4444" stopOpacity={0.1}/><stop offset="95%" stopColor="#ef4444" stopOpacity={0}/></linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#f1f5f9" />
                <XAxis dataKey="n" tick={{fontSize: 10, fontWeight: 900}} axisLine={false} tickLine={false} />
                <Tooltip contentStyle={{ borderRadius: '24px', border: 'none', boxShadow: '0 20px 25px -5px rgb(0 0 0 / 0.1)', fontStyle: 'italic', fontWeight: 900 }} />
                <Area type="monotone" dataKey="c" name="Money In" stroke="#10b981" fillOpacity={1} fill="url(#colorCredit)" strokeWidth={4} />
                <Area type="monotone" dataKey="d" name="Money Out" stroke="#ef4444" fillOpacity={1} fill="url(#colorDebit)" strokeWidth={4} />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="bg-white p-10 rounded-[3rem] border border-slate-200 shadow-sm flex flex-col">
          <h4 className="text-sm font-black text-slate-900 uppercase italic mb-8 flex items-center gap-2">
            <i className="fa-solid fa-bolt text-amber-500"></i> Critical Dispatch
          </h4>
          <div className="space-y-4 flex-1 overflow-y-auto custom-scrollbar pr-1">
            {alerts.length === 0 ? (
              <div className="h-full flex flex-col items-center justify-center opacity-20 text-center grayscale">
                <i className="fa-solid fa-satellite-dish text-6xl mb-6"></i>
                <p className="text-[10px] font-black uppercase tracking-widest">Scanning fleet signals...</p>
              </div>
            ) : alerts.map(a => (
              <div key={a.id} className="p-6 bg-slate-50 rounded-[1.8rem] border-l-4 border-rose-500 group hover:bg-slate-100 transition-all shadow-sm">
                <p className="text-[9px] font-black text-rose-500 uppercase tracking-widest mb-1 italic">{a.module}</p>
                <p className="text-xs font-black text-slate-800 leading-tight italic">{a.message}</p>
              </div>
            ))}
          </div>
          <button className="w-full mt-8 py-5 bg-slate-950 text-white rounded-2xl text-[10px] font-black uppercase tracking-widest hover:bg-emerald-600 transition-all italic">
            Acknowledge All
          </button>
        </div>
      </div>
    </div>
  );
};

export default Dashboard;
