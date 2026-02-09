
import React, { useState, useMemo } from 'react';
import { useFarm } from '../context/FarmContext';
import { SessionStatus, CropSession, FishSession, TaskStatus, EntityType, MortalityRecord, DiseaseRecord, Expense, Sale } from '../types';
import * as XLSX from 'xlsx';

const Sessions: React.FC = () => {
  const { 
    sessions, plots, ponds, groups, sales, expenses, tasks, inventory,
    mortalityRecords, diseaseRecords,
    addSession, updateSession, deleteSession, addMortalityRecord, updateMortalityRecord, deleteMortalityRecord, addDiseaseRecord, updateDiseaseRecord, deleteDiseaseRecord,
    updateExpense, deleteExpense, updateSale, deleteSale,
    canDeleteOpsData 
  } = useFarm();
  
  const [isCreating, setIsCreating] = useState(false);
  const [editingSession, setEditingSession] = useState<CropSession | FishSession | null>(null);
  const [filter, setFilter] = useState<'ALL' | 'ACTIVE' | 'COMPLETED'>('ALL');
  const [selectedSessionId, setSelectedSessionId] = useState<string | null>(null);
  const [sessionType, setSessionType] = useState<'CROP' | 'FISH'>('CROP');
  const [varietiesList, setVarietiesList] = useState<any[]>([]);
  const [formMeta, setFormMeta] = useState({ targetId: '', startDate: new Date().toISOString().split('T')[0], expectedEndDate: '' });
  
  // Dashboard Sub-Tabs
  const [activeDashTab, setActiveDashTab] = useState<'overview' | 'health' | 'ledger'>('overview');
  const [isHealthModalOpen, setIsHealthModalOpen] = useState(false);
  const [healthType, setHealthType] = useState<'MORTALITY' | 'DISEASE'>('MORTALITY');
  const [editingHealthEntry, setEditingHealthEntry] = useState<any | null>(null);

  const stats = useMemo(() => {
    const active = sessions.filter(s => s.status === SessionStatus.RUNNING);
    return { activeCount: active.length, totalCycles: sessions.length };
  }, [sessions]);

  const filteredSessions = useMemo(() => {
    if (filter === 'ACTIVE') return sessions.filter(s => s.status === SessionStatus.RUNNING);
    if (filter === 'COMPLETED') return sessions.filter(s => s.status === SessionStatus.COMPLETED);
    return sessions;
  }, [sessions, filter]);

  const selectedSession = useMemo(() => sessions.find(s => s.id === selectedSessionId), [sessions, selectedSessionId]);

  const sessionHealthLogs = useMemo(() => {
    if (!selectedSessionId) return [];
    const morts = mortalityRecords.filter(r => r.sessionId === selectedSessionId).map(r => ({ ...r, entryType: 'MORTALITY' as const }));
    const diss = diseaseRecords.filter(r => r.sessionId === selectedSessionId).map(r => ({ ...r, entryType: 'DISEASE' as const }));
    return [...morts, ...diss].sort((a, b) => b.date.localeCompare(a.date));
  }, [selectedSessionId, mortalityRecords, diseaseRecords]);

  const exportCycleToExcel = () => {
    if (!selectedSession) return;
    const worksheet = XLSX.utils.json_to_sheet([{
      'Session ID': selectedSession.id,
      'Start Date': selectedSession.startDate,
      'Status': selectedSession.status,
      'Health Events': sessionHealthLogs.length
    }]);
    const workbook = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(workbook, worksheet, "Cycle_Summary");
    XLSX.writeFile(workbook, `Cycle_${selectedSession.id}.xlsx`);
  };

  const handleAddVarietyRow = () => {
    if (sessionType === 'CROP') {
      setVarietiesList([...varietiesList, { id: `v-${Date.now()}`, cropType: '', variety: '', seedType: 'High-Yield', areaCovered: 0, expectedYield: 0 }]);
    } else {
      setVarietiesList([...varietiesList, { id: `st-${Date.now()}`, species: '', variety: '', fingerlingSize: '3 inch', quantityStocked: 0, initialAvgWeight: 0, expectedHarvestWeight: 1000 }]);
    }
  };

  const handleRemoveVarietyRow = (id: string) => setVarietiesList(varietiesList.filter(v => v.id !== id));
  const updateVarietyField = (id: string, field: string, value: any) => setVarietiesList(varietiesList.map(v => v.id === id ? { ...v, [field]: value } : v));

  const handleOpenCreate = () => {
    setEditingSession(null); setSessionType('CROP'); setVarietiesList([]); 
    setFormMeta({ targetId: '', startDate: new Date().toISOString().split('T')[0], expectedEndDate: '' });
    setIsCreating(true);
  };

  const handleOpenEdit = (session: CropSession | FishSession) => {
    setEditingSession(session);
    const isFish = 'stocking' in session;
    setSessionType(isFish ? 'FISH' : 'CROP');
    setFormMeta({ targetId: session.targetId, startDate: session.startDate, expectedEndDate: isFish ? (session as FishSession).expectedHarvestDate : (session as CropSession).expectedEndDate });
    setVarietiesList(isFish ? (session as FishSession).stocking : (session as CropSession).varieties);
    setIsCreating(true);
  };

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    if (sessionType === 'CROP') {
      const data: CropSession = { id: editingSession?.id || `sess-${Date.now()}`, targetId: formMeta.targetId, season: 'Season 2024', startDate: formMeta.startDate, expectedEndDate: formMeta.expectedEndDate, status: editingSession?.status || SessionStatus.RUNNING, varieties: varietiesList };
      if (editingSession) updateSession(data); else addSession(data);
    } else {
      const data: FishSession = { id: editingSession?.id || `sess-${Date.now()}`, targetId: formMeta.targetId, startDate: formMeta.startDate, expectedHarvestDate: formMeta.expectedEndDate, expectedFCR: 1.5, expectedSurvival: 90, status: editingSession?.status || SessionStatus.RUNNING, stocking: varietiesList };
      if (editingSession) updateSession(data); else addSession(data);
    }
    setIsCreating(false);
  };

  const handleHealthLogSubmit = (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (!selectedSessionId) return;
    const formData = new FormData(e.currentTarget);
    const date = formData.get('date') as string;

    if (healthType === 'MORTALITY') {
      const rec: MortalityRecord = {
        id: editingHealthEntry?.id || `mort-${Date.now()}`,
        sessionId: selectedSessionId,
        date,
        quantity: Number(formData.get('quantity')),
        remarks: formData.get('remarks') as string,
        species: formData.get('species') as string || undefined
      };
      if (editingHealthEntry) updateMortalityRecord(rec);
      else addMortalityRecord(rec);
    } else {
      const rec: DiseaseRecord = {
        id: editingHealthEntry?.id || `dis-${Date.now()}`,
        sessionId: selectedSessionId,
        date,
        diseaseName: formData.get('diseaseName') as string,
        severity: formData.get('severity') as any,
        symptoms: formData.get('symptoms') as string,
        treatment: formData.get('treatment') as string,
        status: editingHealthEntry?.status || 'Active'
      };
      if (editingHealthEntry) updateDiseaseRecord(rec);
      else addDiseaseRecord(rec);
    }
    setIsHealthModalOpen(false);
    setEditingHealthEntry(null);
  };

  const handleDeleteBioRecord = (entry: any) => {
    if (!confirm('Permanently remove biological record?')) return;
    if (entry.entryType === 'MORTALITY') deleteMortalityRecord(entry.id);
    else deleteDiseaseRecord(entry.id);
  };

  if (selectedSessionId && selectedSession) {
    const isFish = 'stocking' in selectedSession;
    const targetAsset = isFish ? ponds.find(p => p.id === selectedSession.targetId) : plots.find(p => p.id === selectedSession.targetId);
    const sessionExpenses = expenses.filter(e => e.linkedId === selectedSession.id);
    const sessionSales = sales.filter(s => s.sessionId === selectedSession.id);
    const totalCost = sessionExpenses.reduce((a, b) => a + b.amount, 0);
    const totalRevenue = sessionSales.reduce((a, b) => a + b.total, 0);

    return (
      <div className="space-y-10 animate-in slide-in-from-right duration-700 pb-20">
        <div className="flex flex-col md:flex-row justify-between items-center gap-6">
          <div className="flex items-center gap-6">
            <button onClick={() => setSelectedSessionId(null)} className="w-14 h-14 rounded-2xl bg-white border border-slate-200 flex items-center justify-center text-slate-400 hover:text-emerald-600 transition-all shadow-sm">
              <i className="fa-solid fa-arrow-left text-lg"></i>
            </button>
            <div>
              <h3 className="text-3xl font-black text-slate-900 tracking-tighter uppercase italic leading-none">Cycle Command Dashboard</h3>
              <p className="text-slate-500 text-[10px] font-black uppercase tracking-[0.3em] mt-3">Production Analytics for {targetAsset?.name}</p>
            </div>
          </div>
          <div className="flex gap-4">
             <button onClick={exportCycleToExcel} className="px-8 py-4 rounded-2xl bg-slate-950 text-white font-black text-[10px] uppercase tracking-widest shadow-xl hover:bg-emerald-600 transition-all flex items-center gap-2 italic">
               <i className="fa-solid fa-file-excel"></i> Export Report
             </button>
             <button onClick={() => handleOpenEdit(selectedSession)} className="px-8 py-4 rounded-2xl bg-white border-2 border-slate-100 text-slate-600 font-black text-[10px] uppercase tracking-widest hover:border-emerald-500 transition-all italic">Edit Config</button>
          </div>
        </div>

        <div className="flex bg-slate-200/50 p-1.5 rounded-[2rem] border border-slate-200 w-fit shadow-inner mb-6">
            {['overview', 'health', 'ledger'].map(t => (
               <button key={t} onClick={() => setActiveDashTab(t as any)} className={`px-10 py-3 rounded-[1.5rem] text-[10px] font-black uppercase transition-all ${activeDashTab === t ? 'bg-white shadow-xl text-emerald-600 border border-slate-100' : 'text-slate-500'}`}>{t}</button>
            ))}
        </div>

        {activeDashTab === 'overview' && (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-10">
            <div className="lg:col-span-8 space-y-10">
              <div className="bg-slate-950 rounded-[4rem] p-12 text-white relative overflow-hidden shadow-2xl">
                 <div className="relative z-10 flex flex-col md:flex-row justify-between gap-12">
                    <div className="flex-1">
                      <p className="text-[11px] font-black text-emerald-400 uppercase tracking-[0.4em] mb-4">Financial Delta</p>
                      <h4 className={`text-6xl font-black tracking-tighter italic leading-none ${(totalRevenue - totalCost) >= 0 ? 'text-white' : 'text-rose-400'}`}>
                        Rs {(totalRevenue - totalCost).toLocaleString()}
                      </h4>
                      <p className="text-slate-500 text-[10px] font-black uppercase mt-6 flex items-center gap-2 italic">
                        <span className="w-2 h-2 rounded-full bg-emerald-500"></span> Realized Operating Profit
                      </p>
                    </div>
                    <div className="grid grid-cols-2 gap-8 md:w-80">
                       <div><p className="text-slate-500 text-[9px] font-black uppercase mb-1">Gross Inflow</p><p className="text-xl font-black text-emerald-400 font-mono">Rs {totalRevenue.toLocaleString()}</p></div>
                       <div><p className="text-slate-500 text-[9px] font-black uppercase mb-1">Gross Outflow</p><p className="text-xl font-black text-rose-400 font-mono">Rs {totalCost.toLocaleString()}</p></div>
                    </div>
                 </div>
                 <div className="absolute right-[-10%] bottom-[-20%] opacity-5 text-[200px] font-black leading-none italic pointer-events-none uppercase">ROI</div>
              </div>

              <div className="bg-white rounded-[3.5rem] p-10 border-2 border-slate-100 shadow-sm">
                 <h4 className="text-[11px] font-black text-slate-400 uppercase tracking-widest mb-10 italic">Variety Inventory & Stocking Status</h4>
                 <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                    {isFish ? (selectedSession as FishSession).stocking.map(st => (
                      <div key={st.id} className="p-8 bg-slate-50 border-2 border-slate-100 rounded-[2.5rem] hover:border-blue-300 transition-all group">
                         <div className="flex justify-between items-start mb-6">
                            <span className="text-[10px] font-black text-blue-600 uppercase bg-blue-100/50 px-4 py-1 rounded-full">{st.species}</span>
                            <i className="fa-solid fa-fish-fins text-slate-200 text-xl group-hover:text-blue-500 transition-colors"></i>
                         </div>
                         <h5 className="text-2xl font-black text-slate-900 tracking-tight uppercase italic leading-none mb-2">{st.variety}</h5>
                         <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest">Size: {st.fingerlingSize}</p>
                         <div className="mt-10 grid grid-cols-2 gap-8 border-t border-slate-100 pt-6">
                            <div><p className="text-[9px] font-black text-slate-400 uppercase italic">Quantity</p><p className="text-xl font-black text-slate-800 font-mono tracking-tighter">{st.quantityStocked.toLocaleString()}</p></div>
                            <div className="text-right"><p className="text-[9px] font-black text-slate-400 uppercase italic">Avg Weight</p><p className="text-xl font-black text-slate-800 font-mono tracking-tighter">{st.initialAvgWeight}g</p></div>
                         </div>
                      </div>
                    )) : (selectedSession as CropSession).varieties.map(v => (
                      <div key={v.id} className="p-8 bg-slate-50 border-2 border-slate-100 rounded-[2.5rem] hover:border-emerald-300 transition-all group">
                         <div className="flex justify-between items-start mb-6">
                            <span className="text-[10px] font-black text-emerald-600 uppercase bg-emerald-100/50 px-4 py-1 rounded-full">{v.cropType}</span>
                            <i className="fa-solid fa-leaf text-slate-200 text-xl group-hover:text-emerald-500 transition-colors"></i>
                         </div>
                         <h5 className="text-2xl font-black text-slate-900 tracking-tight uppercase italic leading-none mb-2">{v.variety}</h5>
                         <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest">Seeds: {v.seedType}</p>
                         <div className="mt-10 grid grid-cols-2 gap-8 border-t border-slate-100 pt-6">
                            <div><p className="text-[9px] font-black text-slate-400 uppercase italic">Area Covered</p><p className="text-xl font-black text-slate-800 font-mono tracking-tighter">{v.areaCovered} Bigha</p></div>
                            <div className="text-right"><p className="text-[9px] font-black text-slate-400 uppercase italic">Est. Yield</p><p className="text-xl font-black text-slate-800 font-mono tracking-tighter">{v.expectedYield.toLocaleString()}kg</p></div>
                         </div>
                      </div>
                    ))}
                 </div>
              </div>
            </div>

            <div className="lg:col-span-4 space-y-10">
              <div className="bg-white rounded-[3.5rem] p-10 border-2 border-slate-100 shadow-sm">
                 <h4 className="text-[11px] font-black text-slate-400 uppercase tracking-widest mb-8 italic">Timeline Progress</h4>
                 <div className="space-y-8">
                    <div>
                      <div className="flex justify-between items-center mb-3">
                         <span className="text-[10px] font-black text-slate-500 uppercase tracking-widest">Operational Health</span>
                         <span className="text-[10px] font-black text-emerald-600 uppercase">Optimal</span>
                      </div>
                      <div className="h-3 w-full bg-slate-100 rounded-full overflow-hidden border border-slate-50 shadow-inner">
                         <div className="h-full bg-emerald-500 relative" style={{width: '72%'}}><div className="absolute inset-0 bg-white/20 animate-pulse"></div></div>
                      </div>
                    </div>
                    <div className="space-y-4 pt-4 border-t border-slate-50">
                       <div className="flex items-center gap-4">
                          <div className="w-10 h-10 rounded-xl bg-slate-50 flex items-center justify-center text-slate-400 border border-slate-100"><i className="fa-solid fa-flag-checkered text-xs"></i></div>
                          <div><p className="text-[9px] font-black text-slate-400 uppercase italic">Commenced</p><p className="text-xs font-black text-slate-800 font-mono">{selectedSession.startDate}</p></div>
                       </div>
                       <div className="flex items-center gap-4">
                          <div className="w-10 h-10 rounded-xl bg-slate-50 flex items-center justify-center text-slate-400 border border-slate-100"><i className="fa-solid fa-calendar-star text-xs"></i></div>
                          <div><p className="text-[9px] font-black text-slate-400 uppercase italic">Target Harvest</p><p className="text-xs font-black text-slate-800 font-mono">{isFish ? (selectedSession as FishSession).expectedHarvestDate : (selectedSession as CropSession).expectedEndDate}</p></div>
                       </div>
                    </div>
                 </div>
              </div>
              
              <div className="bg-white rounded-[3.5rem] p-10 border-2 border-slate-100 shadow-sm">
                 <h4 className="text-[11px] font-black text-slate-400 uppercase tracking-widest mb-8 italic">Production Notes</h4>
                 <p className="text-xs text-slate-500 leading-relaxed font-medium italic">"System data verified for harvest projection. All logistical inputs matched to inventory registry. Health reports remain within tolerance limits."</p>
              </div>
            </div>
          </div>
        )}

        {activeDashTab === 'health' && (
          <div className="space-y-8 animate-in slide-in-from-bottom-8 duration-500">
             <div className="bg-white p-10 rounded-[3.5rem] border border-slate-200 shadow-sm flex flex-col md:flex-row justify-between items-center gap-8">
                <div>
                   <h4 className="text-3xl font-black text-slate-900 tracking-tighter uppercase italic leading-none">Biological Logs</h4>
                   <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest mt-3 italic">Traceability of Mortality & Disease Incidents</p>
                </div>
                <button onClick={() => { setEditingHealthEntry(null); setHealthType('MORTALITY'); setIsHealthModalOpen(true); }} className="bg-rose-600 text-white px-8 py-5 rounded-2xl font-black uppercase text-[10px] tracking-widest shadow-xl shadow-rose-900/10 hover:bg-slate-950 transition-all active:scale-95 flex items-center gap-2 italic">
                   <i className="fa-solid fa-virus-covid text-lg"></i> Log Health Incident
                </button>
             </div>

             <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
               {sessionHealthLogs.length === 0 ? (
                 <div className="col-span-full py-40 text-center bg-slate-50 border-4 border-dashed border-slate-200 rounded-[4rem] grayscale opacity-40">
                    <i className="fa-solid fa-shield-virus text-6xl mb-6"></i>
                    <h4 className="text-xl font-black text-slate-300 uppercase tracking-widest">Environment Secure</h4>
                    <p className="text-[10px] font-black text-slate-400 uppercase tracking-[0.3em] mt-3 italic">No pathological or mortality signals reported</p>
                 </div>
               ) : sessionHealthLogs.map((log: any) => (
                 <div key={log.id} className="bg-white p-8 rounded-[2.5rem] border-2 border-slate-100 shadow-sm hover:border-rose-200 transition-all relative overflow-hidden group">
                    <div className="flex justify-between items-start mb-6">
                       <span className="text-[11px] font-black text-slate-400 font-mono italic">{log.date}</span>
                       <div className="flex gap-2">
                          <button onClick={() => { setEditingHealthEntry(log); setHealthType(log.entryType); setIsHealthModalOpen(true); }} className="text-slate-300 hover:text-blue-600 transition-colors"><i className="fa-solid fa-pen text-[10px]"></i></button>
                          <button onClick={() => handleDeleteBioRecord(log)} className="text-slate-300 hover:text-rose-600 transition-colors"><i className="fa-solid fa-trash text-[10px]"></i></button>
                          <span className={`px-4 py-1 rounded-xl text-[10px] font-black uppercase tracking-widest shadow-sm ${log.entryType === 'MORTALITY' ? 'bg-rose-600 text-white' : 'bg-amber-500 text-white'}`}>{log.entryType}</span>
                       </div>
                    </div>
                    {log.entryType === 'MORTALITY' ? (
                       <div>
                          <p className="text-3xl font-black text-slate-900 italic tracking-tighter mb-2">-{log.quantity} <span className="text-[10px] text-slate-400 uppercase italic">Units</span></p>
                          <p className="text-[10px] font-black text-rose-500 uppercase tracking-widest">{log.species || 'General Population'}</p>
                          <p className="text-xs text-slate-500 font-medium italic mt-6 border-t border-slate-50 pt-4">"{log.remarks}"</p>
                       </div>
                    ) : (
                       <div>
                          <p className="text-2xl font-black text-slate-900 italic tracking-tighter mb-1 uppercase">{log.diseaseName}</p>
                          <p className={`text-[10px] font-black uppercase tracking-widest ${log.severity === 'Critical' ? 'text-rose-600' : 'text-amber-600'}`}>Severity: {log.severity}</p>
                          <div className="mt-6 space-y-4 border-t border-slate-50 pt-4">
                             <div><p className="text-[9px] font-black text-slate-400 uppercase tracking-widest mb-1 italic">Symptoms</p><p className="text-xs font-bold text-slate-600">{log.symptoms}</p></div>
                             <div><p className="text-[9px] font-black text-slate-400 uppercase tracking-widest mb-1 italic">Treatment</p><p className="text-xs font-bold text-emerald-600">{log.treatment}</p></div>
                          </div>
                       </div>
                    )}
                    <div className="absolute top-[-10px] right-[-10px] w-24 h-24 bg-rose-500/5 rounded-full blur-3xl group-hover:bg-rose-500/10 transition-all"></div>
                 </div>
               ))}
             </div>
          </div>
        )}

        {activeDashTab === 'ledger' && (
          <div className="bg-white rounded-[3rem] border border-slate-200 overflow-hidden shadow-sm animate-in slide-in-from-bottom-8 duration-500">
             <table className="w-full text-left">
                <thead>
                   <tr className="bg-slate-50 text-[9px] font-black text-slate-400 uppercase tracking-widest">
                      <th className="px-10 py-6">Timestamp</th>
                      <th className="px-10 py-6">Particulars</th>
                      <th className="px-10 py-6 text-right">Debit (-)</th>
                      <th className="px-10 py-6 text-right">Credit (+)</th>
                      <th className="px-10 py-6 text-right">Actions</th>
                   </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                   {sessionExpenses.map(e => (
                     <tr key={e.id} className="hover:bg-slate-50 transition-colors group">
                        <td className="px-10 py-6 text-[11px] font-black text-slate-500 font-mono italic">{e.date}</td>
                        <td className="px-10 py-6"><p className="text-sm font-black text-slate-800 uppercase tracking-tighter leading-none italic">{e.category}</p><p className="text-[9px] font-black text-slate-400 mt-2 uppercase tracking-widest">Ref: {e.remarks}</p></td>
                        <td className="px-10 py-6 text-right font-black text-rose-500 text-sm font-mono">Rs {e.amount.toLocaleString()}</td>
                        <td className="px-10 py-6 text-right font-black text-slate-200 text-sm font-mono">-</td>
                        <td className="px-10 py-6 text-right opacity-0 group-hover:opacity-100 transition-all">
                           <div className="flex justify-end gap-2">
                              <button onClick={() => alert('Navigate to Money & Sales tab to edit specific global ledger entries.')} className="text-slate-400 hover:text-blue-600"><i className="fa-solid fa-up-right-from-square text-[10px]"></i></button>
                              {canDeleteOpsData() && <button onClick={() => deleteExpense(e.id)} className="text-slate-400 hover:text-rose-500"><i className="fa-solid fa-trash text-[10px]"></i></button>}
                           </div>
                        </td>
                     </tr>
                   ))}
                   {sessionSales.map(s => (
                     <tr key={s.id} className="hover:bg-slate-50 transition-colors group">
                        <td className="px-10 py-6 text-[11px] font-black text-slate-500 font-mono italic">{s.date}</td>
                        <td className="px-10 py-6"><p className="text-sm font-black text-slate-800 uppercase tracking-tighter leading-none italic">Sale: {s.variety}</p><p className="text-[9px] font-black text-slate-400 mt-2 uppercase tracking-widest">Buyer: {s.buyer}</p></td>
                        <td className="px-10 py-6 text-right font-black text-slate-200 text-sm font-mono">-</td>
                        <td className="px-10 py-6 text-right font-black text-emerald-600 text-sm font-mono">Rs {s.total.toLocaleString()}</td>
                        <td className="px-10 py-6 text-right opacity-0 group-hover:opacity-100 transition-all">
                           <div className="flex justify-end gap-2">
                              <button onClick={() => alert('Navigate to Money & Sales tab to edit specific global ledger entries.')} className="text-slate-400 hover:text-blue-600"><i className="fa-solid fa-up-right-from-square text-[10px]"></i></button>
                              {canDeleteOpsData() && <button onClick={() => deleteSale(s.id)} className="text-slate-400 hover:text-rose-500"><i className="fa-solid fa-trash text-[10px]"></i></button>}
                           </div>
                        </td>
                     </tr>
                   ))}
                </tbody>
             </table>
          </div>
        )}
      </div>
    );
  }

  return (
    <div className="space-y-10 animate-in fade-in duration-700">
      <div className="bg-slate-950 rounded-[4rem] p-12 text-white flex flex-col md:flex-row justify-between items-center shadow-2xl relative overflow-hidden">
        <div className="relative z-10">
           <h1 className="text-5xl font-black tracking-tighter uppercase italic leading-none">Cycles Terminal</h1>
           <p className="text-slate-500 text-[10px] font-black uppercase tracking-[0.4em] mt-5 italic">Active Batch Management & Life-Cycle Control</p>
        </div>
        <button onClick={handleOpenCreate} className="relative z-10 bg-emerald-500 hover:bg-emerald-600 text-white font-black uppercase text-[11px] tracking-widest py-6 px-12 rounded-[2rem] shadow-2xl transition-all active:scale-95 italic">
          Launch New Batch
        </button>
        <div className="absolute right-0 top-0 w-96 h-96 bg-emerald-600/5 blur-[150px] rounded-full translate-x-1/2 -translate-y-1/2"></div>
      </div>

      <div className="flex justify-between items-center">
        <div className="flex bg-slate-200/50 p-1.5 rounded-[2rem] border border-slate-200 shadow-inner overflow-x-auto custom-scrollbar">
          {['ALL', 'ACTIVE', 'COMPLETED'].map((f) => (
            <button key={f} onClick={() => setFilter(f as any)} className={`px-10 py-3 rounded-[1.5rem] text-[10px] font-black uppercase transition-all whitespace-nowrap ${filter === f ? 'bg-white shadow-xl text-emerald-600 border border-slate-100' : 'text-slate-500 hover:text-slate-800'}`}>{f}</button>
          ))}
        </div>
        <div className="hidden lg:flex items-center gap-6">
           <div className="text-right">
              <p className="text-[9px] font-black text-slate-400 uppercase tracking-widest italic">Active Fleet</p>
              <p className="text-2xl font-black text-slate-900 italic tracking-tighter leading-none mt-1">{stats.activeCount} <span className="text-[10px] text-slate-300">/ {stats.totalCycles}</span></p>
           </div>
        </div>
      </div>

      <div className="grid grid-cols-1 xl:grid-cols-2 gap-10">
        {filteredSessions.map((session) => {
          const isFish = 'stocking' in session;
          const target = isFish ? ponds.find(p => p.id === session.targetId) : plots.find(p => p.id === session.targetId);
          return (
            <div key={session.id} className="bg-white rounded-[3.5rem] border-2 border-slate-100 overflow-hidden shadow-sm hover:border-emerald-200 transition-all duration-500 flex flex-col md:flex-row group">
              <div className={`md:w-80 p-12 flex flex-col justify-between transition-colors ${isFish ? 'bg-blue-50/50' : 'bg-emerald-50/50'}`}>
                <div>
                   <div className={`px-4 py-1.5 rounded-xl text-[10px] font-black uppercase tracking-widest inline-block mb-6 shadow-sm ${isFish ? 'bg-blue-600 text-white' : 'bg-emerald-600 text-white'}`}>{isFish ? 'Aqua Cycle' : 'Agri Cycle'}</div>
                   <h4 className="text-3xl font-black text-slate-950 tracking-tighter italic leading-none mb-2">{isFish ? (session as FishSession).stocking.length : (session as CropSession).varieties.length} Stockings</h4>
                   <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest italic">{target?.name || 'Asset Site'}</p>
                </div>
                <div className="pt-10"><p className="text-[9px] font-black text-slate-400 uppercase mb-1 italic">Commenced</p><p className="text-lg font-black text-slate-900 font-mono tracking-tighter italic">{session.startDate}</p></div>
              </div>
              <div className="flex-1 p-12 flex flex-col justify-between">
                <div className="flex justify-between items-start">
                   <div><p className="text-[9px] font-black text-slate-400 uppercase tracking-widest italic">Operational State</p><p className="text-[11px] font-black text-emerald-600 uppercase italic tracking-widest mt-1">{session.status}</p></div>
                   <div className="flex gap-2">
                     <button onClick={() => handleOpenEdit(session)} className="w-10 h-10 rounded-2xl bg-slate-50 border border-slate-100 text-slate-400 hover:bg-emerald-600 hover:text-white transition-all shadow-sm flex items-center justify-center"><i className="fa-solid fa-pen text-xs"></i></button>
                     {canDeleteOpsData() && <button onClick={() => confirm('Permanently delete production cycle?') && deleteSession(session.id)} className="w-10 h-10 rounded-2xl bg-slate-50 border border-slate-100 text-slate-400 hover:bg-rose-500 hover:text-white transition-all shadow-sm flex items-center justify-center"><i className="fa-solid fa-trash text-xs"></i></button>}
                   </div>
                </div>
                <button onClick={() => setSelectedSessionId(session.id)} className="w-full mt-10 bg-slate-950 text-white py-6 rounded-3xl text-[11px] font-black uppercase tracking-[0.2em] hover:bg-emerald-600 transition-all shadow-2xl italic group-hover:scale-[1.02] active:scale-95">Access Terminal</button>
              </div>
            </div>
          );
        })}
      </div>

      {/* Create Cycle Modal */}
      {isCreating && (
        <div className="fixed inset-0 z-[120] flex items-center justify-center p-4 bg-slate-950/80 backdrop-blur-md overflow-y-auto">
          <div className="bg-white w-full max-w-5xl rounded-[4rem] shadow-2xl p-12 space-y-10 my-10 animate-in zoom-in-95 duration-300">
            <div className="flex justify-between items-start border-b border-slate-100 pb-8">
               <div><h4 className="text-4xl font-black text-slate-950 uppercase italic tracking-tighter">{editingSession ? 'Adjust Cycle Config' : 'Initialize Batch'}</h4><p className="text-[10px] font-black text-slate-400 uppercase tracking-widest mt-3 italic">Define Master Parameters for Production Batch</p></div>
               <button onClick={() => setIsCreating(false)} className="w-14 h-14 rounded-2xl bg-slate-50 flex items-center justify-center text-slate-400 hover:text-rose-500 transition-all shadow-sm"><i className="fa-solid fa-xmark text-xl"></i></button>
            </div>
            
            {!editingSession && (
              <div className="flex bg-slate-100 p-2 rounded-[2rem] w-fit shadow-inner">
                <button onClick={() => { setSessionType('CROP'); setVarietiesList([]); }} className={`px-12 py-4 text-[10px] font-black uppercase rounded-[1.5rem] transition-all ${sessionType === 'CROP' ? 'bg-white shadow-xl text-emerald-600' : 'text-slate-500'}`}>Land Asset</button>
                <button onClick={() => { setSessionType('FISH'); setVarietiesList([]); }} className={`px-12 py-4 text-[10px] font-black uppercase rounded-[1.5rem] transition-all ${sessionType === 'FISH' ? 'bg-white shadow-xl text-blue-600' : 'text-slate-500'}`}>Water Asset</button>
              </div>
            )}

            <form onSubmit={handleSave} className="space-y-10">
              <div className="grid grid-cols-1 md:grid-cols-3 gap-8">
                <div className="space-y-2">
                  <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest ml-4 italic">Deployment Site</label>
                  <select required disabled={!!editingSession} value={formMeta.targetId} onChange={e => setFormMeta({...formMeta, targetId: e.target.value})} className="w-full bg-slate-50 border-2 border-slate-100 p-5 rounded-2xl text-sm font-black uppercase appearance-none outline-none focus:border-slate-950">
                    <option value="">Select Asset...</option>
                    {sessionType === 'CROP' ? plots.map(p => <option key={p.id} value={p.id}>{p.code} - {p.name}</option>) : ponds.map(p => <option key={p.id} value={p.id}>{p.code} - {p.name}</option>)}
                  </select>
                </div>
                <div className="space-y-2"><label className="text-[10px] font-black text-slate-400 uppercase tracking-widest ml-4 italic">Launch Date</label><input type="date" required value={formMeta.startDate} onChange={e => setFormMeta({...formMeta, startDate: e.target.value})} className="w-full bg-slate-50 border-2 border-slate-100 p-5 rounded-2xl text-sm font-black font-mono outline-none focus:border-slate-950" /></div>
                <div className="space-y-2"><label className="text-[10px] font-black text-slate-400 uppercase tracking-widest ml-4 italic">Target Window</label><input type="date" value={formMeta.expectedEndDate} onChange={e => setFormMeta({...formMeta, expectedEndDate: e.target.value})} className="w-full bg-slate-50 border-2 border-slate-100 p-5 rounded-2xl text-sm font-black font-mono outline-none focus:border-slate-950" /></div>
              </div>

              <div className="space-y-6 bg-slate-50/50 p-10 rounded-[3rem] border border-slate-100 shadow-inner">
                <div className="flex justify-between items-center mb-8"><h5 className="text-[11px] font-black text-slate-500 uppercase tracking-widest italic">Stocking Specifications Matrix</h5><button type="button" onClick={handleAddVarietyRow} className="text-[10px] font-black text-white bg-slate-900 px-8 py-3 rounded-2xl shadow-xl hover:bg-emerald-600 transition-all italic">+ Add Stocking Variant</button></div>
                <div className="space-y-4">
                  {varietiesList.map((v) => (
                    <div key={v.id} className="grid grid-cols-12 gap-4 p-6 bg-white rounded-[2rem] border-2 border-slate-100 items-end shadow-sm animate-in slide-in-from-left-4 duration-300">
                      {sessionType === 'FISH' ? (
                        <>
                          <div className="col-span-2"><label className="text-[8px] font-black text-slate-400 uppercase mb-1 block italic">Species</label><input type="text" placeholder="E.G. CARP" className="w-full bg-slate-50 p-3 rounded-xl text-xs font-black uppercase border" value={v.species} onChange={(e) => updateVarietyField(v.id, 'species', e.target.value)} required /></div>
                          <div className="col-span-2"><label className="text-[8px] font-black text-slate-400 uppercase mb-1 block italic">Variety</label><input type="text" placeholder="E.G. LOCAL" className="w-full bg-slate-50 p-3 rounded-xl text-xs font-black uppercase border" value={v.variety} onChange={(e) => updateVarietyField(v.id, 'variety', e.target.value)} required /></div>
                          <div className="col-span-2"><label className="text-[8px] font-black text-slate-400 uppercase mb-1 block italic">Qty (Heads)</label><input type="number" className="w-full bg-slate-50 p-3 rounded-xl text-xs font-black font-mono border" value={v.quantityStocked} onChange={(e) => updateVarietyField(v.id, 'quantityStocked', Number(e.target.value))} required /></div>
                          <div className="col-span-2"><label className="text-[8px] font-black text-slate-400 uppercase mb-1 block italic">Initial (g)</label><input type="number" className="w-full bg-slate-50 p-3 rounded-xl text-xs font-black font-mono border" value={v.initialAvgWeight} onChange={(e) => updateVarietyField(v.id, 'initialAvgWeight', Number(e.target.value))} required /></div>
                          <div className="col-span-2"><label className="text-[8px] font-black text-slate-400 uppercase mb-1 block italic">Target (g)</label><input type="number" className="w-full bg-slate-50 p-3 rounded-xl text-xs font-black font-mono border" value={v.expectedHarvestWeight} onChange={(e) => updateVarietyField(v.id, 'expectedHarvestWeight', Number(e.target.value))} required /></div>
                          <div className="col-span-1"><label className="text-[8px] font-black text-slate-400 uppercase mb-1 block italic">Size</label><input type="text" placeholder="3IN" className="w-full bg-slate-50 p-3 rounded-xl text-xs font-black uppercase border" value={v.fingerlingSize} onChange={(e) => updateVarietyField(v.id, 'fingerlingSize', e.target.value)} required /></div>
                        </>
                      ) : (
                        <>
                          <div className="col-span-4"><label className="text-[8px] font-black text-slate-400 uppercase mb-1 block italic">Crop Type</label><input type="text" placeholder="E.G. PADDY" className="w-full bg-slate-50 p-3 rounded-xl text-xs font-black uppercase border" value={v.cropType} onChange={(e) => updateVarietyField(v.id, 'cropType', e.target.value)} required /></div>
                          <div className="col-span-4"><label className="text-[8px] font-black text-slate-400 uppercase mb-1 block italic">Variety</label><input type="text" placeholder="E.G. SABITRI" className="w-full bg-slate-50 p-3 rounded-xl text-xs font-black uppercase border" value={v.variety} onChange={(e) => updateVarietyField(v.id, 'variety', e.target.value)} required /></div>
                          <div className="col-span-2"><label className="text-[8px] font-black text-slate-400 uppercase mb-1 block italic">Area (Bigha)</label><input type="number" className="w-full bg-slate-50 p-3 rounded-xl text-xs font-black font-mono border" value={v.areaCovered} onChange={(e) => updateVarietyField(v.id, 'areaCovered', Number(e.target.value))} required /></div>
                          <div className="col-span-1"><label className="text-[8px] font-black text-slate-400 uppercase mb-1 block italic">Est (kg)</label><input type="number" className="w-full bg-slate-50 p-3 rounded-xl text-xs font-black font-mono border" value={v.expectedYield} onChange={(e) => updateVarietyField(v.id, 'expectedYield', Number(e.target.value))} required /></div>
                        </>
                      )}
                      <div className="col-span-1"><button type="button" onClick={() => handleRemoveVarietyRow(v.id)} className="w-full bg-rose-50 text-rose-500 p-3 rounded-xl text-[10px] font-black hover:bg-rose-500 hover:text-white transition-all"><i className="fa-solid fa-trash-can"></i></button></div>
                    </div>
                  ))}
                  {varietiesList.length === 0 && <div className="text-center py-10 text-slate-300 font-black uppercase text-xs italic">Initialize matrix by adding stocking rows</div>}
                </div>
              </div>
              <div className="pt-6 space-y-4">
                <button type="submit" className="w-full bg-slate-950 text-white py-6 rounded-[2rem] font-black uppercase tracking-[0.2em] shadow-2xl hover:bg-emerald-600 transition-all italic active:scale-95">Authorize Production Session</button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Health Event Log Modal (For Sessions) */}
      {isHealthModalOpen && (
        <div className="fixed inset-0 z-[200] flex items-center justify-center p-4 bg-slate-950/95 backdrop-blur-2xl">
          <div className="bg-white w-full max-w-lg rounded-[4rem] shadow-2xl p-12 space-y-10 animate-in zoom-in-95 duration-300 overflow-y-auto max-h-[90vh]">
            <div className="flex justify-between items-center border-b border-slate-100 pb-8">
               <div>
                  <h4 className="text-3xl font-black text-rose-600 uppercase tracking-tighter italic">{editingHealthEntry ? 'Refine Record' : 'Bio-Security Entry'}</h4>
                  <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest mt-2 italic">Session: {selectedSession?.id}</p>
               </div>
               <button onClick={() => { setIsHealthModalOpen(false); setEditingHealthEntry(null); }} className="w-14 h-14 rounded-2xl bg-slate-50 flex items-center justify-center text-slate-400 hover:text-rose-500 transition-all"><i className="fa-solid fa-xmark text-xl"></i></button>
            </div>
            
            {!editingHealthEntry && (
              <div className="flex bg-slate-100 p-1.5 rounded-2xl shadow-inner mb-6">
                <button onClick={() => setHealthType('MORTALITY')} className={`flex-1 py-3 rounded-xl text-[10px] font-black uppercase transition-all ${healthType === 'MORTALITY' ? 'bg-white shadow-xl text-rose-600' : 'text-slate-500'}`}>Mortality</button>
                <button onClick={() => setHealthType('DISEASE')} className={`flex-1 py-3 rounded-xl text-[10px] font-black uppercase transition-all ${healthType === 'DISEASE' ? 'bg-white shadow-xl text-amber-600' : 'text-slate-500'}`}>Disease</button>
              </div>
            )}

            <form onSubmit={handleHealthLogSubmit} className="space-y-6">
                {healthType === 'MORTALITY' ? (
                  <>
                    <div className="grid grid-cols-2 gap-6">
                      <div className="space-y-2">
                        <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest ml-4 italic">Units Lost</label>
                        <input name="quantity" type="number" required defaultValue={editingHealthEntry?.quantity} placeholder="0" className="w-full bg-slate-50 border-2 border-slate-100 p-5 rounded-[1.8rem] text-sm font-black font-mono outline-none" />
                      </div>
                      <div className="space-y-2">
                        <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest ml-4 italic">Variant Link</label>
                        <input name="species" defaultValue={editingHealthEntry?.species} placeholder="E.G. CARP / PADDY" className="w-full bg-slate-50 border-2 border-slate-100 p-5 rounded-[1.8rem] text-xs font-black uppercase outline-none" />
                      </div>
                    </div>
                    <div className="space-y-2">
                      <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest ml-4 italic">Reason / Observations</label>
                      <input name="remarks" required defaultValue={editingHealthEntry?.remarks} placeholder="E.G. HEAT STRESS / PESTS" className="w-full bg-slate-50 border-2 border-slate-100 p-5 rounded-[1.8rem] text-xs font-black uppercase outline-none" />
                    </div>
                  </>
                ) : (
                  <>
                    <div className="grid grid-cols-2 gap-6">
                      <div className="space-y-2">
                        <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest ml-4 italic">Infestation/Pathogen</label>
                        <input name="diseaseName" required defaultValue={editingHealthEntry?.diseaseName} placeholder="E.G. BLIGHT / FUNGAL" className="w-full bg-slate-50 border-2 border-slate-100 p-5 rounded-[1.8rem] text-xs font-black uppercase outline-none" />
                      </div>
                      <div className="space-y-2">
                        <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest ml-4 italic">Criticality</label>
                        <select name="severity" required defaultValue={editingHealthEntry?.severity} className="w-full bg-slate-50 border-2 border-slate-100 p-5 rounded-[1.8rem] text-xs font-black uppercase appearance-none outline-none">
                          <option value="Minor">Minor</option>
                          <option value="Moderate">Moderate</option>
                          <option value="Severe">Severe</option>
                          <option value="Critical">Critical</option>
                        </select>
                      </div>
                    </div>
                    <div className="space-y-2">
                      <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest ml-4 italic">Visible Symptoms</label>
                      <input name="symptoms" required defaultValue={editingHealthEntry?.symptoms} placeholder="Describe appearance..." className="w-full bg-slate-50 border-2 border-slate-100 p-5 rounded-[1.8rem] text-xs font-black uppercase outline-none" />
                    </div>
                    <div className="space-y-2">
                      <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest ml-4 italic">Remediation Action</label>
                      <input name="treatment" required defaultValue={editingHealthEntry?.treatment} placeholder="Applied pesticide / drug..." className="w-full bg-slate-50 border-2 border-slate-100 p-5 rounded-[1.8rem] text-xs font-black uppercase outline-none" />
                    </div>
                  </>
                )}

                <div className="space-y-4 pt-4 border-t border-slate-100">
                    <input name="date" type="date" required defaultValue={editingHealthEntry?.date || new Date().toISOString().split('T')[0]} className="w-full bg-slate-50 border-2 border-slate-100 p-5 rounded-[1.8rem] text-xs font-black font-mono outline-none" />
                </div>

                <button type="submit" className={`w-full text-white py-6 rounded-[2rem] font-black uppercase tracking-[0.2em] shadow-2xl transition-all italic active:scale-95 ${healthType === 'MORTALITY' ? 'bg-rose-600 hover:bg-slate-900' : 'bg-amber-600 hover:bg-slate-900'}`}>Authorize Biological Entry</button>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};

export default Sessions;
