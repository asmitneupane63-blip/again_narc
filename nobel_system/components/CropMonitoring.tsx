
import React, { useState, useMemo } from 'react';
import { useFarm } from '../context/FarmContext';
import { SessionStatus, CropSession, TaskStatus } from '../types';

const CropMonitoring: React.FC = () => {
  const { sessions, plots, sales, expenses, tasks, addSession, updateTaskStatus } = useFarm();
  const [isCreating, setIsCreating] = useState(false);
  const [filter, setFilter] = useState<'ALL' | 'ACTIVE' | 'HARVESTED'>('ALL');
  const [selectedSessionId, setSelectedSessionId] = useState<string | null>(null);

  const cropSessions = useMemo(() => 
    sessions.filter(s => 'varieties' in s) as CropSession[], 
    [sessions]
  );

  const stats = useMemo(() => {
    const active = cropSessions.filter(s => s.status === SessionStatus.RUNNING);
    // Fix: Property 'areaCovered' does not exist on type 'CropSession'. Sum from varieties array.
    const totalArea = active.reduce((sum, s) => sum + s.varieties.reduce((acc, v) => acc + v.areaCovered, 0), 0);
    const totalSales = sales.filter(s => s.type === 'Crop');
    const totalHarvestedQty = totalSales.reduce((sum, s) => sum + s.quantity, 0);
    const totalRevenue = totalSales.reduce((sum, s) => sum + s.total, 0);
    const avgRate = totalHarvestedQty > 0 ? totalRevenue / totalHarvestedQty : 0;

    return { totalArea, totalHarvestedQty, totalRevenue, avgRate, activeCount: active.length };
  }, [cropSessions, sales]);

  const filteredSessions = useMemo(() => {
    if (filter === 'ACTIVE') return cropSessions.filter(s => s.status === SessionStatus.RUNNING);
    if (filter === 'HARVESTED') return cropSessions.filter(s => sales.some(sale => sale.sessionId === s.id));
    return cropSessions;
  }, [cropSessions, filter, sales]);

  const selectedSession = useMemo(() => 
    cropSessions.find(s => s.id === selectedSessionId), 
    [cropSessions, selectedSessionId]
  );

  const [formData, setFormData] = useState<any>({
    targetId: '',
    cropType: '',
    variety: '',
    area: 0,
    expectedYield: 0,
    startDate: new Date().toISOString().split('T')[0],
  });

  const handleCreate = (e: React.FormEvent) => {
    e.preventDefault();
    const id = `sess-${Date.now()}`;
    // Fix: Object literal may only specify known properties, and 'cropType' does not exist in type 'CropSession'.
    // Restructure to use varieties array as per CropSession interface.
    const newSession: CropSession = {
      id,
      targetId: formData.targetId,
      season: 'Kharif 2024',
      startDate: formData.startDate,
      expectedEndDate: '2024-11-30',
      status: SessionStatus.RUNNING,
      varieties: [
        {
          id: `v-${Date.now()}`,
          cropType: formData.cropType,
          variety: formData.variety,
          seedType: 'High-Yield',
          areaCovered: Number(formData.area),
          expectedYield: Number(formData.expectedYield),
        }
      ]
    };
    addSession(newSession);
    setIsCreating(false);
  };

  const renderSessionDashboard = (session: CropSession) => {
    const targetPlot = plots.find(p => p.id === session.targetId);
    const sessionSales = sales.filter(s => s.sessionId === session.id);
    const sessionExpenses = expenses.filter(e => e.linkedId === session.id);
    const sessionTasks = tasks.filter(t => t.sessionId === session.id);
    
    const harvestedQty = sessionSales.reduce((sum, s) => sum + s.quantity, 0);
    const totalRevenue = sessionSales.reduce((sum, s) => sum + s.total, 0);
    const totalCost = sessionExpenses.reduce((sum, e) => sum + e.amount, 0);
    const profit = totalRevenue - totalCost;

    const completedTasks = sessionTasks.filter(t => t.status === TaskStatus.COMPLETED).length;
    const taskProgress = sessionTasks.length > 0 ? (completedTasks / sessionTasks.length) * 100 : 0;

    return (
      <div className="space-y-8 animate-in slide-in-from-right duration-500">
        <div className="flex items-center gap-4">
          <button 
            onClick={() => setSelectedSessionId(null)}
            className="w-12 h-12 rounded-2xl bg-white border border-slate-200 flex items-center justify-center text-slate-400 hover:text-emerald-600 hover:border-emerald-200 transition-all shadow-sm"
          >
            <i className="fa-solid fa-arrow-left"></i>
          </button>
          <div>
            <h3 className="text-2xl font-black text-slate-800 tracking-tight uppercase">Session Insights</h3>
            {/* Fix: Property 'cropType' and 'variety' do not exist on type 'CropSession'. Access via varieties array. */}
            <p className="text-slate-500 text-[10px] font-black uppercase tracking-widest">
              {session.varieties[0]?.cropType} - {session.varieties[0]?.variety} @ {targetPlot?.name || 'Block'}
            </p>
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          {/* Main Financial Card */}
          <div className="lg:col-span-2 bg-slate-900 rounded-[2.5rem] p-8 text-white relative overflow-hidden shadow-2xl">
            <div className="relative z-10 flex flex-col justify-between h-full">
              <div className="flex justify-between items-start mb-12">
                <div>
                  <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest mb-1">Production ROI</p>
                  <h4 className={`text-4xl font-black ${profit >= 0 ? 'text-emerald-400' : 'text-rose-400'}`}>
                    Rs {profit.toLocaleString()}
                  </h4>
                </div>
                <div className="text-right">
                  <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest mb-1">Cycle Efficiency</p>
                  <p className="text-xl font-black text-emerald-400">High</p>
                </div>
              </div>
              
              <div className="grid grid-cols-3 gap-8 pt-8 border-t border-white/10">
                <div>
                  <p className="text-[9px] font-black text-slate-500 uppercase tracking-widest mb-1">Total Sales</p>
                  <p className="text-lg font-black text-white">Rs {totalRevenue.toLocaleString()}</p>
                </div>
                <div>
                  <p className="text-[9px] font-black text-slate-500 uppercase tracking-widest mb-1">Direct Cost</p>
                  <p className="text-lg font-black text-white">Rs {totalCost.toLocaleString()}</p>
                </div>
                <div>
                  <p className="text-[9px] font-black text-slate-500 uppercase tracking-widest mb-1">Yield/Bigha</p>
                  {/* Fix: Property 'areaCovered' does not exist on type 'CropSession'. Sum from varieties array. */}
                  <p className="text-lg font-black text-white">
                    {(harvestedQty / (session.varieties.reduce((acc, v) => acc + v.areaCovered, 0) || 1)).toFixed(0)} <span className="text-[10px] text-slate-500">KG</span>
                  </p>
                </div>
              </div>
            </div>
            <div className="absolute top-0 right-0 w-64 h-64 bg-emerald-500/10 blur-[100px] rounded-full"></div>
          </div>

          {/* Operational Progress */}
          <div className="bg-white rounded-[2.5rem] border border-slate-200 p-8 shadow-sm flex flex-col justify-between">
            <div>
              <h5 className="text-[10px] font-black text-slate-400 uppercase tracking-widest mb-6">Task Execution</h5>
              <div className="flex items-end justify-between mb-4">
                <span className="text-4xl font-black text-slate-800">{taskProgress.toFixed(0)}%</span>
                <span className="text-[10px] font-black text-emerald-600 uppercase mb-2">In Schedule</span>
              </div>
              <div className="h-3 w-full bg-slate-100 rounded-full overflow-hidden">
                <div className="h-full bg-emerald-500" style={{width: `${taskProgress}%`}}></div>
              </div>
            </div>
            <div className="pt-6 mt-6 border-t border-slate-50 space-y-3">
              <div className="flex justify-between text-[10px] font-black uppercase text-slate-400">
                <span>Completed</span>
                <span className="text-slate-800">{completedTasks} Tasks</span>
              </div>
              <div className="flex justify-between text-[10px] font-black uppercase text-slate-400">
                <span>Total Planned</span>
                <span className="text-slate-800">{sessionTasks.length} Tasks</span>
              </div>
            </div>
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
          {/* Task Log for this session */}
          <div className="bg-white rounded-[2.5rem] border border-slate-200 shadow-sm overflow-hidden flex flex-col">
            <div className="p-6 border-b border-slate-100 bg-slate-50/50 flex justify-between items-center">
              <h5 className="text-[10px] font-black text-slate-500 uppercase tracking-widest">Active Task Sheet</h5>
              <button className="text-[10px] font-black text-emerald-600 uppercase">View All</button>
            </div>
            <div className="p-4 space-y-3 flex-1 overflow-y-auto max-h-[400px]">
              {sessionTasks.length === 0 ? (
                <div className="py-20 text-center text-slate-300 font-black uppercase text-[10px] tracking-widest">No Tasks Registered</div>
              ) : (
                sessionTasks.map(task => (
                  <div key={task.id} className="p-4 rounded-2xl bg-slate-50 border border-slate-100 flex items-center justify-between group hover:border-emerald-200 transition-all">
                    <div className="flex items-center gap-4">
                      <div className={`w-10 h-10 rounded-xl flex items-center justify-center text-xs ${task.status === TaskStatus.COMPLETED ? 'bg-emerald-100 text-emerald-600' : 'bg-white text-slate-400'}`}>
                        <i className={`fa-solid ${task.status === TaskStatus.COMPLETED ? 'fa-check-circle' : 'fa-circle-notch'}`}></i>
                      </div>
                      <div>
                        <p className="text-sm font-black text-slate-800">{task.name}</p>
                        {/* Changed task.plannedDate to task.startDate */}
                        <p className="text-[9px] text-slate-400 font-bold uppercase tracking-widest">Due: {task.startDate} • {task.assignedTo}</p>
                      </div>
                    </div>
                    {task.status !== TaskStatus.COMPLETED && (
                      <button 
                        onClick={() => updateTaskStatus(task.id, TaskStatus.COMPLETED)}
                        className="opacity-0 group-hover:opacity-100 bg-emerald-600 text-white p-2 rounded-lg text-[10px] transition-all"
                      >
                        <i className="fa-solid fa-check"></i>
                      </button>
                    )}
                  </div>
                ))
              )}
            </div>
          </div>

          {/* Ledger / Expense Breakdown */}
          <div className="bg-white rounded-[2.5rem] border border-slate-200 shadow-sm overflow-hidden flex flex-col">
            <div className="p-6 border-b border-slate-100 bg-slate-50/50 flex justify-between items-center">
              <h5 className="text-[10px] font-black text-slate-500 uppercase tracking-widest">Session Ledger</h5>
              <span className="text-[10px] font-black text-slate-400 uppercase">{sessionExpenses.length} Entries</span>
            </div>
            <div className="p-4 space-y-3 flex-1 overflow-y-auto max-h-[400px]">
              {sessionExpenses.length === 0 ? (
                <div className="py-20 text-center text-slate-300 font-black uppercase text-[10px] tracking-widest">No Expenses Logged</div>
              ) : (
                sessionExpenses.map(expense => (
                  <div key={expense.id} className="p-4 rounded-2xl bg-slate-50 border border-slate-100 flex items-center justify-between">
                    <div className="flex items-center gap-4">
                      <div className="w-10 h-10 rounded-xl bg-white flex items-center justify-center text-xs text-rose-500 border border-rose-50">
                        <i className="fa-solid fa-receipt"></i>
                      </div>
                      <div>
                        <p className="text-sm font-black text-slate-800">{expense.category}</p>
                        <p className="text-[9px] text-slate-400 font-bold uppercase tracking-widest">{expense.date} • {expense.remarks}</p>
                      </div>
                    </div>
                    <p className="text-sm font-black text-rose-500">-Rs {expense.amount.toLocaleString()}</p>
                  </div>
                ))
              )}
              {sessionSales.map(sale => (
                <div key={sale.id} className="p-4 rounded-2xl bg-emerald-50 border border-emerald-100 flex items-center justify-between">
                  <div className="flex items-center gap-4">
                    <div className="w-10 h-10 rounded-xl bg-white flex items-center justify-center text-xs text-emerald-600">
                      <i className="fa-solid fa-money-bill-trend-up"></i>
                    </div>
                    <div>
                      <p className="text-sm font-black text-emerald-800">Harvest Sale</p>
                      <p className="text-[9px] text-emerald-600 font-bold uppercase tracking-widest">{sale.date} • {sale.buyer}</p>
                    </div>
                  </div>
                  <p className="text-sm font-black text-emerald-600">+Rs {sale.total.toLocaleString()}</p>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    );
  };

  if (selectedSessionId && selectedSession) {
    return renderSessionDashboard(selectedSession);
  }

  return (
    <div className="space-y-8 animate-in fade-in duration-500">
      {/* Header & Stats */}
      <div className="flex flex-col lg:flex-row gap-6 items-stretch">
        <div className="bg-slate-900 rounded-[2.5rem] p-8 text-white flex-1 flex flex-col justify-between shadow-xl shadow-slate-900/10">
          <div>
            <div className="flex justify-between items-start mb-6">
              <h3 className="text-3xl font-black tracking-tighter uppercase leading-none">Crop Monitoring<br/><span className="text-emerald-400">Command Center</span></h3>
              <div className="bg-emerald-500/20 text-emerald-400 px-4 py-1.5 rounded-2xl text-[10px] font-black uppercase tracking-widest border border-emerald-500/30">
                Live Analysis
              </div>
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-6">
              <div>
                <p className="text-[9px] font-black text-slate-500 uppercase tracking-widest mb-1">Active Land</p>
                <p className="text-xl font-black text-white">{stats.totalArea} <span className="text-[10px] text-slate-500 font-bold uppercase">Bigha</span></p>
              </div>
              <div>
                <p className="text-[9px] font-black text-slate-500 uppercase tracking-widest mb-1">Harvested</p>
                <p className="text-xl font-black text-white">{stats.totalHarvestedQty.toLocaleString()} <span className="text-[10px] text-slate-500 font-bold uppercase">KG</span></p>
              </div>
              <div>
                <p className="text-[9px] font-black text-slate-500 uppercase tracking-widest mb-1">Avg Rate</p>
                <p className="text-xl font-black text-emerald-400">Rs {stats.avgRate.toFixed(1)}</p>
              </div>
              <div>
                <p className="text-[9px] font-black text-slate-500 uppercase tracking-widest mb-1">Revenue</p>
                <p className="text-xl font-black text-white">Rs {(stats.totalRevenue / 1000).toFixed(1)}K</p>
              </div>
            </div>
          </div>
          <div className="flex gap-3 mt-8">
            <button onClick={() => setIsCreating(true)} className="flex-1 bg-emerald-500 hover:bg-emerald-600 text-white font-black uppercase text-[10px] tracking-widest py-4 rounded-2xl transition-all shadow-lg shadow-emerald-500/20 active:scale-95">
              <i className="fa-solid fa-plus-circle mr-2"></i> Launch New Cycle
            </button>
          </div>
        </div>

        <div className="hidden xl:flex flex-col gap-4 w-80">
          <div className="bg-white p-6 rounded-[2rem] border border-slate-200 shadow-sm flex-1">
            <h5 className="text-[10px] font-black text-slate-400 uppercase tracking-widest mb-4">Yield Efficiency</h5>
            <div className="flex items-end gap-2 mb-2">
               <span className="text-3xl font-black text-slate-800">1.8</span>
               <span className="text-[10px] font-black text-slate-400 uppercase mb-1.5">Tons/Bigha</span>
            </div>
            <p className="text-[9px] text-emerald-600 font-black uppercase">+12% vs Prev Season</p>
          </div>
          <div className="bg-emerald-50 p-6 rounded-[2rem] border border-emerald-100 shadow-sm flex-1">
            <h5 className="text-[10px] font-black text-emerald-700 uppercase tracking-widest mb-4">Task Completion</h5>
            <div className="h-2 w-full bg-emerald-200 rounded-full overflow-hidden">
               <div className="h-full bg-emerald-600" style={{width: '85%'}}></div>
            </div>
            <p className="text-[10px] font-black text-emerald-700 mt-2 uppercase">85% On-Schedule</p>
          </div>
        </div>
      </div>

      {/* Filters */}
      <div className="flex bg-slate-200/50 p-1 rounded-2xl w-fit">
        {['ALL', 'ACTIVE', 'HARVESTED'].map((f) => (
          <button 
            key={f}
            onClick={() => setFilter(f as any)}
            className={`px-6 py-2.5 rounded-xl text-[10px] font-black uppercase transition-all ${filter === f ? 'bg-white shadow-md text-emerald-600' : 'text-slate-500 hover:text-slate-800'}`}
          >
            {f} Cycles
          </button>
        ))}
      </div>

      {/* Grid */}
      <div className="grid grid-cols-1 xl:grid-cols-2 gap-8">
        {filteredSessions.map((session) => {
          const targetPlot = plots.find(p => p.id === session.targetId);
          const sessionSales = sales.filter(s => s.sessionId === session.id);
          const harvestedQty = sessionSales.reduce((sum, s) => sum + s.quantity, 0);
          const sessionRevenue = sessionSales.reduce((sum, s) => sum + s.total, 0);
          const isHarvested = harvestedQty > 0;
          
          const start = new Date(session.startDate);
          const today = new Date();
          const diffDays = Math.floor((today.getTime() - start.getTime()) / (1000 * 3600 * 24));
          const maturityPercent = Math.min(100, Math.max(0, (diffDays / 120) * 100));

          return (
            <div key={session.id} className="bg-white rounded-[2.5rem] border border-slate-200 overflow-hidden shadow-sm group hover:border-emerald-200 transition-all flex flex-col md:flex-row">
              <div className="md:w-64 bg-slate-50 p-8 border-r border-slate-100 flex flex-col justify-between">
                <div>
                  {/* Fix: Property 'cropType' does not exist on type 'CropSession'. Access via varieties array. */}
                  <div className="bg-emerald-100 text-emerald-700 px-3 py-1 rounded-xl text-[9px] font-black uppercase tracking-widest inline-block mb-4">
                    {session.varieties[0]?.cropType}
                  </div>
                  {/* Fix: Property 'variety' does not exist on type 'CropSession'. Access via varieties array. */}
                  <h4 className="text-xl font-black text-slate-800 tracking-tight leading-none mb-1">{session.varieties[0]?.variety}</h4>
                  <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest mb-6">{targetPlot?.name || 'Block Asset'}</p>
                </div>
                
                <div className="space-y-4">
                  <div className="flex items-center gap-3">
                    <div className="w-10 h-10 rounded-xl bg-white border border-slate-200 flex items-center justify-center text-slate-400">
                      <i className="fa-solid fa-calendar-check"></i>
                    </div>
                    <div>
                      <p className="text-[8px] font-black text-slate-400 uppercase">Commenced</p>
                      <p className="text-[11px] font-bold text-slate-800">{session.startDate}</p>
                    </div>
                  </div>
                  <div className="flex items-center gap-3">
                    <div className="w-10 h-10 rounded-xl bg-white border border-slate-200 flex items-center justify-center text-slate-400">
                      <i className="fa-solid fa-mountain-sun"></i>
                    </div>
                    <div>
                      <p className="text-[8px] font-black text-slate-400 uppercase">Season</p>
                      <p className="text-[11px] font-bold text-slate-800">{session.season}</p>
                    </div>
                  </div>
                </div>
              </div>

              <div className="flex-1 p-8 space-y-8">
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-6">
                  <div>
                    <p className="text-[9px] font-black text-slate-400 uppercase tracking-widest mb-1">Target Yield</p>
                    {/* Fix: Property 'expectedYield' does not exist on type 'CropSession'. Sum from varieties array. */}
                    <p className="text-lg font-black text-slate-800">
                      {session.varieties.reduce((acc, v) => acc + v.expectedYield, 0).toLocaleString()} <span className="text-[9px] text-slate-400 font-bold uppercase">KG</span>
                    </p>
                  </div>
                  <div>
                    <p className="text-[9px] font-black text-slate-400 uppercase tracking-widest mb-1">Cultivated Area</p>
                    {/* Fix: Property 'areaCovered' does not exist on type 'CropSession'. Sum from varieties array. */}
                    <p className="text-lg font-black text-slate-800">
                      {session.varieties.reduce((acc, v) => acc + v.areaCovered, 0)} <span className="text-[9px] text-slate-400 font-bold uppercase">Bigha</span>
                    </p>
                  </div>
                  <div>
                    <p className="text-[9px] font-black text-slate-400 uppercase tracking-widest mb-1">Projected ROI</p>
                    <p className="text-lg font-black text-emerald-600">High</p>
                  </div>
                </div>

                <div className="p-6 bg-slate-50 rounded-[2rem] border border-slate-100">
                  <div className="flex justify-between items-center mb-4">
                    <h5 className="text-[10px] font-black text-slate-500 uppercase tracking-widest">Growth Progress</h5>
                    <span className="text-[10px] font-black text-emerald-600 uppercase">{maturityPercent.toFixed(0)}% Mature</span>
                  </div>
                  <div className="h-3 w-full bg-slate-200 rounded-full overflow-hidden">
                    <div className="h-full bg-emerald-500 relative" style={{width: `${maturityPercent}%`}}>
                       <div className="absolute inset-0 bg-white/20 animate-pulse"></div>
                    </div>
                  </div>
                </div>

                <div className="flex justify-between items-center gap-4">
                  {isHarvested ? (
                    <div className="flex-1 p-4 bg-emerald-600 rounded-2xl text-white shadow-lg shadow-emerald-200 flex items-center justify-between">
                       <div className="flex items-center gap-3">
                          <i className="fa-solid fa-cart-shopping"></i>
                          <p className="text-sm font-black">{harvestedQty.toLocaleString()} KG SOLD</p>
                       </div>
                    </div>
                  ) : (
                    <div className="flex-1"></div>
                  )}
                  <button 
                    onClick={() => setSelectedSessionId(session.id)}
                    className="bg-slate-900 text-white px-6 py-4 rounded-2xl text-[10px] font-black uppercase tracking-widest hover:bg-emerald-600 transition-all shadow-xl shadow-slate-900/10 active:scale-95 whitespace-nowrap"
                  >
                    Open Dashboard
                  </button>
                </div>
              </div>
            </div>
          );
        })}
      </div>

      {isCreating && (
        <div className="fixed inset-0 z-[100] flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-sm">
          <div className="bg-white w-full max-w-xl rounded-[2.5rem] shadow-2xl p-8 space-y-6">
            <div className="flex justify-between items-center">
              <h4 className="text-xl font-black text-slate-900 uppercase">Initialize Crop Cycle</h4>
              <button onClick={() => setIsCreating(false)} className="text-slate-400 hover:text-rose-500"><i className="fa-solid fa-xmark text-xl"></i></button>
            </div>
            <form onSubmit={handleCreate} className="space-y-4">
              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-1">
                  <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest ml-1">Target Plot</label>
                  <select required value={formData.targetId} onChange={e => setFormData({...formData, targetId: e.target.value})} className="w-full bg-slate-50 border-2 border-slate-100 p-4 rounded-2xl text-sm font-bold">
                    <option value="">Select Plot</option>
                    {plots.filter(p => p.status === 'Idle').map(p => <option key={p.id} value={p.id}>{p.code} - {p.name}</option>)}
                  </select>
                </div>
                <div className="space-y-1">
                  <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest ml-1">Crop Type</label>
                  <input type="text" required placeholder="e.g. Paddy" onChange={e => setFormData({...formData, cropType: e.target.value})} className="w-full bg-slate-50 border-2 border-slate-100 p-4 rounded-2xl text-sm font-bold" />
                </div>
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-1">
                  <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest ml-1">Variety</label>
                  <input type="text" required placeholder="e.g. Sabitri" onChange={e => setFormData({...formData, variety: e.target.value})} className="w-full bg-slate-50 border-2 border-slate-100 p-4 rounded-2xl text-sm font-bold" />
                </div>
                <div className="space-y-1">
                  <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest ml-1">Cultivated Area (Bigha)</label>
                  <input type="number" required placeholder="0.0" step="0.1" onChange={e => setFormData({...formData, area: e.target.value})} className="w-full bg-slate-50 border-2 border-slate-100 p-4 rounded-2xl text-sm font-bold" />
                </div>
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-1">
                  <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest ml-1">Expected Yield (KG)</label>
                  <input type="number" required placeholder="Expected Qty" onChange={e => setFormData({...formData, expectedYield: e.target.value})} className="w-full bg-slate-50 border-2 border-slate-100 p-4 rounded-2xl text-sm font-bold" />
                </div>
                <div className="space-y-1">
                  <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest ml-1">Start Date</label>
                  <input type="date" required defaultValue={new Date().toISOString().split('T')[0]} onChange={e => setFormData({...formData, startDate: e.target.value})} className="w-full bg-slate-50 border-2 border-slate-100 p-4 rounded-2xl text-sm font-bold" />
                </div>
              </div>
              <button type="submit" className="w-full bg-slate-900 text-white py-4 rounded-2xl font-black uppercase tracking-widest shadow-xl shadow-slate-900/10 hover:bg-emerald-600 transition-all">Launch Production</button>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};

export default CropMonitoring;
