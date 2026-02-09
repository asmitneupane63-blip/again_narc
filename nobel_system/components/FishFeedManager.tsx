
import React, { useState, useMemo } from 'react';
import { useFarm } from '../context/FarmContext';
import { FishSession, Pond, FeedRecord, Group, EntityType, StockingEntry, MortalityRecord, DiseaseRecord } from '../types';
import { calculateTotalFeed, estimateCurrentBiomass, calculateTotalMortality } from '../utils/calculations';
import { ResponsiveContainer, PieChart, Pie, Cell, AreaChart, Area, XAxis, YAxis, CartesianGrid, Tooltip } from 'recharts';
import * as XLSX from 'xlsx';

const FishFeedManager: React.FC = () => {
  const { 
    sessions, feedRecords, mortalityRecords, diseaseRecords, 
    ponds, groups, inventory, addFeedRecord, updateFeedRecord, deleteFeedRecord,
    addMortalityRecord, updateMortalityRecord, deleteMortalityRecord, addDiseaseRecord, updateDiseaseRecord, deleteDiseaseRecord,
    updateSession, canDeleteOpsData
  } = useFarm();
  
  const [viewMode, setViewMode] = useState<'POND' | 'GROUP'>('POND');
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [isLogging, setIsLogging] = useState(false);
  const [editingRecord, setEditingRecord] = useState<FeedRecord | null>(null);
  
  // Health & Mortality Modal States
  const [isHealthModalOpen, setIsHealthModalOpen] = useState(false);
  const [healthLogType, setHealthLogType] = useState<'MORTALITY' | 'DISEASE'>('MORTALITY');
  const [editingHealthRecord, setEditingHealthRecord] = useState<any | null>(null);

  // Stocking Edit States
  const [isStockingModalOpen, setIsStockingModalOpen] = useState(false);
  const [editingStockEntry, setEditingStockEntry] = useState<{sessionId: string, entry: StockingEntry} | null>(null);

  const activeFishSessions = useMemo(() => 
    sessions.filter(s => 'stocking' in s && s.status === 'RUNNING') as FishSession[], 
    [sessions]
  );

  const pondGroups = useMemo(() => groups.filter(g => g.type === EntityType.POND), [groups]);

  useMemo(() => {
    if (!selectedId) {
      if (viewMode === 'POND' && ponds.length > 0) setSelectedId(ponds[0].id);
      else if (viewMode === 'GROUP' && pondGroups.length > 0) setSelectedId(pondGroups[0].id);
    }
  }, [viewMode, selectedId, ponds, pondGroups]);

  const activeSessionsInSelection = useMemo(() => {
    if (!selectedId) return [];
    if (viewMode === 'POND') return activeFishSessions.filter(s => s.targetId === selectedId);
    const group = pondGroups.find(g => g.id === selectedId);
    if (!group) return [];
    return activeFishSessions.filter(s => s.targetId === selectedId || group.assignedIds.includes(s.targetId));
  }, [selectedId, viewMode, activeFishSessions, pondGroups]);

  const filteredFeedRecords = useMemo(() => {
    const sessionIds = activeSessionsInSelection.map(s => s.id);
    return feedRecords
      .filter(r => sessionIds.includes(r.sessionId))
      .sort((a, b) => b.date.localeCompare(a.date));
  }, [feedRecords, activeSessionsInSelection]);

  const filteredHealthRecords = useMemo(() => {
    const sessionIds = activeSessionsInSelection.map(s => s.id);
    const mortalities = mortalityRecords.filter(r => sessionIds.includes(r.sessionId)).map(r => ({ ...r, type: 'MORTALITY' as const }));
    const diseases = diseaseRecords.filter(r => sessionIds.includes(r.sessionId)).map(r => ({ ...r, type: 'DISEASE' as const }));
    return [...mortalities, ...diseases].sort((a, b) => b.date.localeCompare(a.date));
  }, [mortalityRecords, diseaseRecords, activeSessionsInSelection]);

  const metrics = useMemo(() => {
    if (activeSessionsInSelection.length === 0) return null;
    let totalFeed = 0, totalInitialBiomass = 0, totalCurrentBiomass = 0, totalStocked = 0, totalMortality = 0, weightedExpectedFCR = 0;
    let totalExpectedHarvestWeight = 0;

    activeSessionsInSelection.forEach(session => {
      const feed = calculateTotalFeed(session.id, feedRecords);
      const mort = calculateTotalMortality(session.id, mortalityRecords);
      const biomass = estimateCurrentBiomass(session, feedRecords, mortalityRecords);
      const initial = session.stocking.reduce((sum, s) => sum + (s.quantityStocked * s.initialAvgWeight) / 1000, 0);
      const count = session.stocking.reduce((sum, s) => sum + s.quantityStocked, 0);
      const expHarvest = session.stocking.reduce((sum, s) => sum + (s.quantityStocked * s.expectedHarvestWeight) / 1000, 0);

      totalFeed += feed; 
      totalMortality += mort;
      totalInitialBiomass += initial; 
      totalCurrentBiomass += biomass; 
      totalStocked += count; 
      weightedExpectedFCR += session.expectedFCR * count;
      totalExpectedHarvestWeight += expHarvest;
    });

    const targetFCR = weightedExpectedFCR / totalStocked;
    const actualFCR = (totalCurrentBiomass - totalInitialBiomass) > 0 ? totalFeed / (totalCurrentBiomass - totalInitialBiomass) : 0;
    const surviving = Math.max(0, totalStocked - totalMortality);
    const avgWeight = surviving > 0 ? (totalCurrentBiomass * 1000) / surviving : 0;
    const fcrPerformance = actualFCR <= targetFCR ? 'GOOD' : 'POOR';
    const harvestReadiness = Math.min(100, (totalCurrentBiomass / totalExpectedHarvestWeight) * 100);
    const growthVelocity = totalFeed > 0 ? ((totalCurrentBiomass - totalInitialBiomass) / totalFeed) * 100 : 0;
    const mortalityRate = totalStocked > 0 ? (totalMortality / totalStocked) * 100 : 0;

    return { totalFeed, totalCurrentBiomass, totalStocked, totalMortality, surviving, actualFCR, targetFCR, avgWeight, fcrPerformance, harvestReadiness, growthVelocity, mortalityRate };
  }, [activeSessionsInSelection, feedRecords, mortalityRecords]);

  // Aggregate daily mortality for charting
  const mortalityChartData = useMemo(() => {
    const daily: Record<string, number> = {};
    filteredHealthRecords
      .filter(r => r.type === 'MORTALITY')
      .forEach((r: any) => {
        daily[r.date] = (daily[r.date] || 0) + r.quantity;
      });
    return Object.keys(daily).sort().map(date => ({ date, count: daily[date] }));
  }, [filteredHealthRecords]);

  const exportBatchReport = () => {
    if (!metrics) return;
    const data = filteredFeedRecords.map(r => ({
      Date: r.date,
      Type: 'FEEDING',
      'Resource Identity': r.feedType,
      'Quantity (KG)': r.quantity,
      'Protein %': r.proteinPercent
    }));

    const healthData = filteredHealthRecords.map((r: any) => ({
      Date: r.date,
      Type: r.type,
      'Resource Identity': r.type === 'MORTALITY' ? `Loss: ${r.quantity} Heads` : r.diseaseName,
      'Quantity (KG)': 0,
      'Protein %': 0
    }));

    const worksheet = XLSX.utils.json_to_sheet([...data, ...healthData]);
    const workbook = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(workbook, worksheet, "Batch_Matrix");
    XLSX.writeFile(workbook, `Aqua_Report_${new Date().toISOString().split('T')[0]}.xlsx`);
  };

  const handleLogFeed = (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const formData = new FormData(e.currentTarget);
    const invId = formData.get('inventoryItemId') as string;
    const qty = Number(formData.get('quantity'));
    
    if (invId) {
      const item = inventory.find(i => i.id === invId);
      if (item && item.quantity < qty) {
        alert(`Insufficient stock! Current available: ${item.quantity} ${item.unit}`);
        return;
      }
    }

    const data: FeedRecord = {
      id: editingRecord?.id || `fr-${Date.now()}`,
      sessionId: formData.get('sessionId') as string,
      date: formData.get('date') as string,
      feedType: formData.get('feedType') as string,
      quantity: qty,
      proteinPercent: Number(formData.get('protein')),
      inventoryItemId: invId || undefined,
    };

    if (editingRecord) updateFeedRecord(data);
    else addFeedRecord(data);
    setIsLogging(false);
    setEditingRecord(null);
  };

  const handleLogHealth = (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const formData = new FormData(e.currentTarget);
    const sessionId = formData.get('sessionId') as string;
    const date = formData.get('date') as string;

    if (healthLogType === 'MORTALITY') {
      const record: MortalityRecord = {
        id: editingHealthRecord?.id || `mort-${Date.now()}`,
        sessionId,
        date,
        quantity: Number(formData.get('quantity')),
        species: formData.get('species') as string,
        remarks: formData.get('remarks') as string,
      };
      if (editingHealthRecord) updateMortalityRecord(record);
      else addMortalityRecord(record);
    } else {
      const record: DiseaseRecord = {
        id: editingHealthRecord?.id || `dis-${Date.now()}`,
        sessionId,
        date,
        diseaseName: formData.get('diseaseName') as string,
        severity: formData.get('severity') as any,
        symptoms: formData.get('symptoms') as string,
        treatment: formData.get('treatment') as string,
        status: editingHealthRecord?.status || 'Active',
      };
      if (editingHealthRecord) updateDiseaseRecord(record);
      else addDiseaseRecord(record);
    }
    setIsHealthModalOpen(false);
    setEditingHealthRecord(null);
  };

  const handleDeleteHealthEntry = (record: any) => {
    if (!confirm('Permanently remove this biological record? Biomass will be recalibrated.')) return;
    if (record.type === 'MORTALITY') deleteMortalityRecord(record.id);
    else deleteDiseaseRecord(record.id);
  };

  const handleDeleteFeedEntry = (id: string) => {
    if (!confirm('Archive this feeding entry? Historical stock counts will NOT be restored automatically.')) return;
    deleteFeedRecord(id);
  };

  const handleUpdateStocking = (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (!editingStockEntry) return;

    const formData = new FormData(e.currentTarget);
    const session = activeFishSessions.find(s => s.id === editingStockEntry.sessionId);
    if (!session) return;

    const updatedEntry: StockingEntry = {
      ...editingStockEntry.entry,
      species: formData.get('species') as string,
      variety: formData.get('variety') as string,
      quantityStocked: Number(formData.get('quantityStocked')),
      initialAvgWeight: Number(formData.get('initialAvgWeight')),
      expectedHarvestWeight: Number(formData.get('expectedHarvestWeight')),
      fingerlingSize: formData.get('fingerlingSize') as string,
    };

    const updatedStocking = session.stocking.map(st => 
      st.id === updatedEntry.id ? updatedEntry : st
    );

    updateSession({ ...session, stocking: updatedStocking });
    setIsStockingModalOpen(false);
    setEditingStockEntry(null);
  };

  const fcrGaugeData = metrics ? [
    { name: 'Actual', value: metrics.actualFCR },
    { name: 'Remaining', value: Math.max(0, 3 - metrics.actualFCR) }
  ] : [];

  return (
    <div className="space-y-8 animate-in fade-in duration-500 pb-20">
      <div className="flex flex-col md:flex-row justify-between items-center gap-6">
        <div>
          <h1 className="text-3xl font-black text-slate-900 tracking-tighter leading-none uppercase italic">Aqua Monitoring</h1>
          <p className="text-[10px] font-black text-slate-400 mt-2 uppercase tracking-widest italic">Precision Growth Tracking & Biomass Calculation</p>
        </div>
        <div className="flex bg-slate-100 p-1.5 rounded-2xl shadow-inner border border-slate-200">
          <button onClick={() => {setViewMode('POND'); setSelectedId(null);}} className={`px-6 py-2.5 rounded-xl text-[10px] font-black uppercase transition-all ${viewMode === 'POND' ? 'bg-white shadow-xl text-blue-600 border border-slate-100' : 'text-slate-500 hover:text-slate-800'}`}>Individual Pond</button>
          <button onClick={() => {setViewMode('GROUP'); setSelectedId(null);}} className={`px-6 py-2.5 rounded-xl text-[10px] font-black uppercase transition-all ${viewMode === 'GROUP' ? 'bg-white shadow-xl text-blue-600 border border-slate-100' : 'text-slate-500'}`}>Batch Groups</button>
        </div>
      </div>

      <div className="flex gap-4 overflow-x-auto pb-4 custom-scrollbar">
        {(viewMode === 'POND' ? ponds : pondGroups).map(asset => (
          <button 
            key={asset.id} 
            onClick={() => setSelectedId(asset.id)} 
            className={`px-8 py-4 rounded-[1.8rem] border-2 transition-all min-w-[160px] text-center ${selectedId === asset.id ? 'bg-slate-950 border-slate-950 text-white shadow-2xl scale-[1.02]' : 'bg-white border-slate-100 text-slate-500 hover:border-blue-300 shadow-sm'}`}
          >
            <span className="text-[10px] font-black uppercase tracking-widest block mb-1 opacity-60 font-mono">{asset.code}</span>
            <span className="text-sm font-black uppercase italic">{asset.name}</span>
          </button>
        ))}
      </div>

      {metrics ? (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
          <div className="lg:col-span-8 space-y-8">
            {/* Actionable Biomass Card */}
            <div className="bg-white rounded-[3.5rem] p-12 border border-slate-200 shadow-xl relative overflow-hidden group">
               <div className="relative z-10">
                  <div className="flex flex-col xl:flex-row justify-between items-start gap-10">
                    <div className="flex-1">
                      <div className="flex items-center gap-3 mb-6">
                        <span className="w-10 h-10 rounded-2xl bg-blue-600 text-white flex items-center justify-center shadow-lg"><i className="fa-solid fa-weight-scale"></i></span>
                        <p className="text-blue-600 text-[11px] font-black uppercase tracking-[0.3em] italic">Current Standing Biomass</p>
                      </div>
                      <h3 className="text-7xl font-black text-slate-900 leading-none italic tracking-tighter mb-4">
                        {metrics.totalCurrentBiomass.toLocaleString(undefined, {minimumFractionDigits: 1, maximumFractionDigits: 1})}
                        <span className="text-2xl text-slate-300 font-bold uppercase ml-2 italic">KG</span>
                      </h3>
                      <div className="flex items-center gap-6 mt-8">
                        <div className="bg-emerald-50 px-5 py-2.5 rounded-2xl border border-emerald-100">
                          <p className="text-[9px] font-black text-emerald-600 uppercase tracking-widest mb-1">Growth Velocity</p>
                          <p className="text-lg font-black text-emerald-700 italic font-mono">+{metrics.growthVelocity.toFixed(1)}% <span className="text-[10px] opacity-60">gain/feed</span></p>
                        </div>
                        <div className="bg-blue-50 px-5 py-2.5 rounded-2xl border border-blue-100">
                          <p className="text-[9px] font-black text-blue-600 uppercase tracking-widest mb-1">Harvest Readiness</p>
                          <p className="text-lg font-black text-blue-700 italic font-mono">{metrics.harvestReadiness.toFixed(0)}% <span className="text-[10px] opacity-60">of target</span></p>
                        </div>
                        <div className={`px-5 py-2.5 rounded-2xl border ${metrics.mortalityRate > 5 ? 'bg-rose-50 border-rose-100 text-rose-700' : 'bg-slate-50 border-slate-100 text-slate-700'}`}>
                          <p className="text-[9px] font-black uppercase tracking-widest mb-1">Survivability</p>
                          <p className="text-lg font-black italic font-mono">{(100 - metrics.mortalityRate).toFixed(1)}%</p>
                        </div>
                      </div>
                    </div>
                    
                    <div className="xl:w-64 space-y-4">
                      <button onClick={() => { setEditingRecord(null); setIsLogging(true); }} className="w-full bg-slate-950 text-white p-6 rounded-[2rem] font-black uppercase text-[11px] tracking-widest shadow-2xl hover:bg-blue-600 transition-all active:scale-95 flex items-center justify-center gap-3 italic">
                         <i className="fa-solid fa-circle-plus text-lg"></i> Dispatch Feed
                      </button>
                      <button onClick={exportBatchReport} className="w-full bg-white border-2 border-slate-200 text-slate-900 p-6 rounded-[2rem] font-black uppercase text-[11px] tracking-widest shadow-lg hover:bg-emerald-50 transition-all active:scale-95 flex items-center justify-center gap-3 italic">
                         <i className="fa-solid fa-file-excel text-lg text-emerald-500"></i> Export Summary
                      </button>
                    </div>
                  </div>

                  <div className="grid grid-cols-2 md:grid-cols-4 gap-8 pt-12 mt-12 border-t border-slate-100">
                      <div><p className="text-slate-400 text-[10px] font-black uppercase tracking-widest mb-1 italic">Current Population</p><p className="text-3xl font-black text-slate-950 italic tracking-tighter">{metrics.surviving.toLocaleString()} <span className="text-[10px] text-slate-300">/ {metrics.totalStocked.toLocaleString()}</span></p></div>
                      <div><p className="text-slate-400 text-[10px] font-black uppercase tracking-widest mb-1 italic">Mean Body Mass</p><p className="text-3xl font-black text-blue-600 italic tracking-tighter">{metrics.avgWeight.toFixed(0)}g</p></div>
                      <div><p className="text-slate-400 text-[10px] font-black uppercase tracking-widest mb-1 italic">Actual FCR</p><p className="text-3xl font-black text-slate-950 italic tracking-tighter">{metrics.actualFCR.toFixed(2)}</p></div>
                      <div><p className="text-slate-400 text-[10px] font-black uppercase tracking-widest mb-1 italic text-rose-400">Cumulative Loss</p><p className="text-3xl font-black text-rose-500 italic tracking-tighter">{metrics.totalMortality.toLocaleString()}</p></div>
                  </div>
               </div>
               <div className="absolute top-[-10%] right-[-10%] w-96 h-96 bg-blue-500/5 blur-[120px] rounded-full group-hover:bg-blue-500/10 transition-all"></div>
            </div>

            {/* Mortality Trend Analytics */}
            <div className="bg-white rounded-[3.5rem] p-12 border border-slate-200 shadow-sm overflow-hidden">
               <div className="flex justify-between items-center mb-10">
                  <h4 className="text-[11px] font-black text-slate-400 uppercase tracking-[0.4em] italic">Mortality Dynamics & Critical Peaks</h4>
                  <div className="flex items-center gap-2">
                     <span className="w-3 h-3 bg-rose-500 rounded-full"></span>
                     <span className="text-[10px] font-black text-slate-500 uppercase tracking-widest italic">Loss Vector</span>
                  </div>
               </div>
               <div className="h-[250px] w-full">
                  {mortalityChartData.length > 1 ? (
                    <ResponsiveContainer width="100%" height="100%">
                      <AreaChart data={mortalityChartData}>
                        <defs>
                          <linearGradient id="colorLoss" x1="0" y1="0" x2="0" y2="1">
                            <stop offset="5%" stopColor="#f43f5e" stopOpacity={0.1}/>
                            <stop offset="95%" stopColor="#f43f5e" stopOpacity={0}/>
                          </linearGradient>
                        </defs>
                        <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#f1f5f9" />
                        <XAxis dataKey="date" hide />
                        <YAxis hide />
                        <Tooltip contentStyle={{ borderRadius: '1.5rem', border: 'none', boxShadow: '0 20px 25px -5px rgb(0 0 0 / 0.1)', fontSize: '10px', fontStyle: 'italic', fontWeight: 900 }} />
                        <Area type="monotone" dataKey="count" stroke="#f43f5e" strokeWidth={4} fillOpacity={1} fill="url(#colorLoss)" />
                      </AreaChart>
                    </ResponsiveContainer>
                  ) : (
                    <div className="h-full flex flex-col items-center justify-center text-slate-300 gap-4 grayscale opacity-40">
                       <i className="fa-solid fa-chart-line text-4xl"></i>
                       <p className="text-[10px] font-black uppercase">Insufficient Temporal Data</p>
                    </div>
                  )}
               </div>
            </div>
          </div>

          {/* Right Column Charts & Logs */}
          <div className="lg:col-span-4 space-y-8">
            <div className="bg-white rounded-[3.5rem] p-10 border border-slate-200 shadow-sm text-center relative overflow-hidden">
               <h4 className="text-[11px] font-black text-slate-400 uppercase tracking-[0.3em] mb-12 italic">FCR Efficiency Dashboard</h4>
               <div className="relative w-56 h-28 mx-auto">
                  <ResponsiveContainer width="100%" height="100%">
                    <PieChart>
                      <Pie data={fcrGaugeData} innerRadius={60} outerRadius={85} startAngle={180} endAngle={0} dataKey="value" stroke="none">
                        <Cell fill={metrics.fcrPerformance === 'GOOD' ? '#10b981' : '#f43f5e'} />
                        <Cell fill="#f1f5f9" />
                      </Pie>
                    </PieChart>
                  </ResponsiveContainer>
                  <div className="absolute inset-0 flex flex-col items-center justify-end pb-2">
                     <p className="text-4xl font-black text-slate-900 italic tracking-tighter leading-none">{metrics.actualFCR.toFixed(2)}</p>
                     <p className="text-[9px] font-black text-slate-400 uppercase tracking-widest mt-2">Conversion Index</p>
                  </div>
               </div>
               <div className={`mt-10 px-6 py-3 rounded-2xl inline-flex items-center gap-3 border transition-all ${metrics.fcrPerformance === 'GOOD' ? 'bg-emerald-50 text-emerald-600 border-emerald-100' : 'bg-rose-50 text-rose-600 border-rose-100'}`}>
                 <i className={`fa-solid ${metrics.fcrPerformance === 'GOOD' ? 'fa-bolt-lightning' : 'fa-triangle-exclamation'} text-sm`}></i>
                 <span className="text-[11px] font-black uppercase tracking-widest italic">{metrics.fcrPerformance} OPERATIONAL STATUS</span>
               </div>
            </div>

            {/* Health Log Sub-panel */}
            <div className="bg-rose-50 rounded-[3rem] p-8 border border-rose-100 shadow-sm">
              <div className="flex justify-between items-center mb-8 px-2">
                 <h4 className="text-[11px] font-black text-rose-600 uppercase tracking-[0.3em] italic">Bio-Security Log</h4>
                 <div className="flex gap-2">
                   <button onClick={() => { setEditingHealthRecord(null); setHealthLogType('MORTALITY'); setIsHealthModalOpen(true); }} className="w-8 h-8 rounded-xl bg-white text-rose-600 flex items-center justify-center shadow-sm hover:bg-rose-600 hover:text-white transition-all">
                      <i className="fa-solid fa-plus text-[10px]"></i>
                   </button>
                   <span className="bg-rose-100 text-rose-700 text-[9px] font-black px-3 py-1 rounded-full uppercase">{filteredHealthRecords.length} Events</span>
                 </div>
              </div>
              <div className="space-y-4 max-h-[450px] overflow-y-auto custom-scrollbar pr-2">
                {filteredHealthRecords.length === 0 ? (
                  <div className="py-20 text-center opacity-30 italic text-rose-400"><i className="fa-solid fa-shield-virus text-4xl mb-4 block"></i><p className="text-[10px] font-black uppercase">Environment Sterile</p></div>
                ) : filteredHealthRecords.map((record: any) => (
                    <div key={record.id} className="p-6 bg-white rounded-3xl border border-rose-100 group hover:shadow-lg transition-all relative overflow-hidden">
                      <div className="flex justify-between items-start mb-3 relative z-10">
                        <p className="text-[9px] font-black text-rose-400 font-mono italic uppercase">{record.date}</p>
                        <div className="flex gap-2">
                          <button onClick={() => { setEditingHealthRecord(record); setHealthLogType(record.type); setIsHealthModalOpen(true); }} className="text-slate-300 hover:text-blue-600 transition-colors p-1"><i className="fa-solid fa-pen text-[10px]"></i></button>
                          {canDeleteOpsData() && (
                            <button onClick={() => handleDeleteHealthEntry(record)} className="text-slate-300 hover:text-rose-600 transition-colors p-1"><i className="fa-solid fa-trash-can text-[10px]"></i></button>
                          )}
                          <p className={`text-[10px] font-black px-3 py-1 rounded-full uppercase ${record.type === 'MORTALITY' ? 'bg-rose-600 text-white' : 'bg-amber-500 text-white'}`}>
                            {record.type}
                          </p>
                        </div>
                      </div>
                      {record.type === 'MORTALITY' ? (
                        <p className="text-lg font-black text-slate-900 italic tracking-tight relative z-10">-{record.quantity} HEADS <span className="text-xs opacity-50">({record.species || 'GEN'})</span></p>
                      ) : (
                        <div>
                          <p className="text-sm font-black text-slate-950 uppercase italic leading-none">{record.diseaseName}</p>
                          <p className="text-[9px] font-black text-rose-500 uppercase mt-2">SEVERITY: {record.severity}</p>
                        </div>
                      )}
                      <p className="text-[10px] text-slate-400 italic mt-3 line-clamp-2 leading-relaxed">"{record.remarks || record.symptoms}"</p>
                    </div>
                  ))}
              </div>
            </div>

            <div className="bg-slate-950 rounded-[3rem] p-8 shadow-2xl">
              <div className="flex justify-between items-center mb-8 px-2">
                 <h4 className="text-[11px] font-black text-slate-500 uppercase tracking-[0.3em] italic">Consumption Log</h4>
                 <span className="bg-white/10 text-slate-400 text-[9px] font-black px-3 py-1 rounded-full uppercase">{filteredFeedRecords.length} Entries</span>
              </div>
              <div className="space-y-4 max-h-[450px] overflow-y-auto custom-scrollbar pr-2">
                {filteredFeedRecords.length === 0 ? (
                  <div className="py-20 text-center opacity-30 italic"><i className="fa-solid fa-satellite-dish text-4xl mb-4 block"></i><p className="text-[10px] font-black uppercase">Scanning Signals...</p></div>
                ) : filteredFeedRecords.slice(0, 15).map(record => (
                    <div key={record.id} className="p-6 bg-white/5 rounded-3xl border border-white/5 group hover:bg-white/10 transition-all relative overflow-hidden">
                      <div className="flex justify-between items-start mb-3 relative z-10">
                        <p className="text-[9px] font-black text-slate-500 font-mono italic uppercase">{record.date}</p>
                        <div className="flex gap-2">
                           <button onClick={() => { setEditingRecord(record); setIsLogging(true); }} className="text-slate-500 hover:text-emerald-400 transition-all"><i className="fa-solid fa-pen text-[10px]"></i></button>
                           {canDeleteOpsData() && (
                             <button onClick={() => handleDeleteFeedEntry(record.id)} className="text-slate-500 hover:text-rose-400 transition-all"><i className="fa-solid fa-trash text-[10px]"></i></button>
                           )}
                           <p className="text-lg font-black text-blue-400 font-mono italic">{record.quantity} kg</p>
                        </div>
                      </div>
                      <p className="text-[11px] font-black text-white truncate uppercase italic tracking-tight relative z-10">{record.feedType}</p>
                      <div className="flex items-center gap-3 mt-4 relative z-10">
                        <span className="text-[8px] font-black text-slate-400 uppercase bg-white/5 border border-white/5 px-2.5 py-1 rounded-lg italic">{record.proteinPercent}% PRO</span>
                      </div>
                    </div>
                  ))}
              </div>
            </div>
          </div>
        </div>
      ) : (
        <div className="bg-slate-50 border-[6px] border-dashed border-slate-200 py-48 rounded-[5rem] text-center flex flex-col items-center justify-center">
           <div className="w-24 h-24 bg-white rounded-[2.5rem] flex items-center justify-center shadow-sm mb-10 border border-slate-100">
              <i className="fa-solid fa-satellite-dish text-5xl text-slate-200 animate-pulse"></i>
           </div>
           <h4 className="text-3xl font-black text-slate-300 uppercase tracking-tighter italic">No Active Signal from Batch</h4>
           <p className="text-[11px] font-black text-slate-400 uppercase tracking-[0.4em] mt-6 italic">Select or Initialize a Growing Cycle to begin monitoring</p>
        </div>
      )}

      {/* Stocking Adjustment Modal */}
      {isStockingModalOpen && editingStockEntry && (
        <div className="fixed inset-0 z-[200] flex items-center justify-center p-4 bg-slate-950/95 backdrop-blur-2xl">
          <div className="bg-white w-full max-w-lg rounded-[4rem] shadow-2xl p-12 space-y-10 animate-in zoom-in-95 duration-300">
            <div className="flex justify-between items-center border-b border-slate-100 pb-8">
               <div>
                  <h4 className="text-3xl font-black text-blue-600 uppercase tracking-tighter italic">Stock Adjustment</h4>
                  <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest mt-2">Modifying Batch Specifications</p>
               </div>
               <button onClick={() => setIsStockingModalOpen(false)} className="w-14 h-14 rounded-2xl bg-slate-50 flex items-center justify-center text-slate-400 hover:text-rose-500 transition-all"><i className="fa-solid fa-xmark text-xl"></i></button>
            </div>
            <form onSubmit={handleUpdateStocking} className="space-y-6">
                <div className="grid grid-cols-2 gap-6">
                  <div className="space-y-2">
                    <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest ml-4 italic">Fish Species</label>
                    <input name="species" required defaultValue={editingStockEntry.entry.species} placeholder="E.G. CARP" className="w-full bg-slate-50 border-2 border-slate-100 p-5 rounded-[1.8rem] text-xs font-black uppercase outline-none focus:border-slate-950" />
                  </div>
                  <div className="space-y-2">
                    <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest ml-4 italic">Variety</label>
                    <input name="variety" required defaultValue={editingStockEntry.entry.variety} placeholder="E.G. LOCAL" className="w-full bg-slate-50 border-2 border-slate-100 p-5 rounded-[1.8rem] text-xs font-black uppercase outline-none focus:border-slate-950" />
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-6">
                  <div className="space-y-2">
                    <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest ml-4 italic">Quantity Stocked</label>
                    <input name="quantityStocked" type="number" required defaultValue={editingStockEntry.entry.quantityStocked} className="w-full bg-slate-50 border-2 border-slate-100 p-5 rounded-[1.8rem] text-xs font-black font-mono outline-none focus:border-slate-950" />
                  </div>
                  <div className="space-y-2">
                    <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest ml-4 italic">Avg Start Weight (g)</label>
                    <input name="initialAvgWeight" type="number" required defaultValue={editingStockEntry.entry.initialAvgWeight} className="w-full bg-slate-50 border-2 border-slate-100 p-5 rounded-[1.8rem] text-xs font-black font-mono outline-none focus:border-slate-950" />
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-6">
                  <div className="space-y-2">
                    <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest ml-4 italic">Target Harvest (g)</label>
                    <input name="expectedHarvestWeight" type="number" required defaultValue={editingStockEntry.entry.expectedHarvestWeight} className="w-full bg-slate-50 border-2 border-slate-100 p-5 rounded-[1.8rem] text-xs font-black font-mono outline-none focus:border-slate-950" />
                  </div>
                  <div className="space-y-2">
                    <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest ml-4 italic">Fingerling Size</label>
                    <input name="fingerlingSize" required defaultValue={editingStockEntry.entry.fingerlingSize} className="w-full bg-slate-50 border-2 border-slate-100 p-5 rounded-[1.8rem] text-xs font-black uppercase outline-none focus:border-slate-950" />
                  </div>
                </div>

                <button type="submit" className="w-full bg-blue-600 text-white py-6 rounded-[2rem] font-black uppercase tracking-[0.2em] shadow-2xl hover:bg-slate-950 transition-all italic active:scale-95">Re-Calibrate Stock Data</button>
            </form>
          </div>
        </div>
      )}

      {/* Health Event Logging Modal */}
      {isHealthModalOpen && (
        <div className="fixed inset-0 z-[200] flex items-center justify-center p-4 bg-slate-950/95 backdrop-blur-2xl">
          <div className="bg-white w-full max-w-lg rounded-[4rem] shadow-2xl p-12 space-y-10 animate-in zoom-in-95 duration-300 overflow-y-auto max-h-[90vh]">
            <div className="flex justify-between items-center border-b border-slate-100 pb-8">
               <div>
                  <h4 className="text-3xl font-black text-rose-600 uppercase tracking-tighter italic">{editingHealthRecord ? 'Modify Record' : 'Bio-Security Entry'}</h4>
                  <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest mt-2">Documenting Environment Stability & Losses</p>
               </div>
               <button onClick={() => { setIsHealthModalOpen(false); setEditingHealthRecord(null); }} className="w-14 h-14 rounded-2xl bg-slate-50 flex items-center justify-center text-slate-400 hover:text-rose-500 transition-all"><i className="fa-solid fa-xmark text-xl"></i></button>
            </div>
            
            {!editingHealthRecord && (
              <div className="flex bg-slate-100 p-1.5 rounded-2xl shadow-inner mb-6">
                <button onClick={() => setHealthLogType('MORTALITY')} className={`flex-1 py-3 rounded-xl text-[10px] font-black uppercase transition-all ${healthLogType === 'MORTALITY' ? 'bg-white shadow-xl text-rose-600' : 'text-slate-500'}`}>Mortality Log</button>
                <button onClick={() => setHealthLogType('DISEASE')} className={`flex-1 py-3 rounded-xl text-[10px] font-black uppercase transition-all ${healthLogType === 'DISEASE' ? 'bg-white shadow-xl text-amber-600' : 'text-slate-500'}`}>Disease Report</button>
              </div>
            )}

            <form onSubmit={handleLogHealth} className="space-y-6">
                <div className="space-y-2">
                  <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest ml-4 italic">Deployment Batch</label>
                  <select name="sessionId" required defaultValue={editingHealthRecord?.sessionId} className="w-full bg-slate-50 border-2 border-slate-100 p-5 rounded-[1.8rem] text-xs font-black uppercase appearance-none outline-none focus:border-slate-950">
                    <option value="">Choose target cycle...</option>
                    {activeSessionsInSelection.map(s => <option key={s.id} value={s.id}>Batch @ {ponds.find(p => p.id === s.targetId)?.name || 'Pond Center'}</option>)}
                  </select>
                </div>

                {healthLogType === 'MORTALITY' ? (
                  <>
                    <div className="grid grid-cols-2 gap-6">
                      <div className="space-y-2">
                        <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest ml-4 italic">Quantity (Heads)</label>
                        <input name="quantity" type="number" required defaultValue={editingHealthRecord?.quantity} placeholder="0" className="w-full bg-slate-50 border-2 border-slate-100 p-5 rounded-[1.8rem] text-sm font-black font-mono outline-none focus:border-slate-950" />
                      </div>
                      <div className="space-y-2">
                        <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest ml-4 italic">Species Variant</label>
                        <input name="species" defaultValue={editingHealthRecord?.species} placeholder="E.G. CARP" className="w-full bg-slate-50 border-2 border-slate-100 p-5 rounded-[1.8rem] text-xs font-black uppercase outline-none focus:border-slate-950" />
                      </div>
                    </div>
                    <div className="space-y-2">
                      <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest ml-4 italic">Observations / Reason</label>
                      <input name="remarks" required defaultValue={editingHealthRecord?.remarks} placeholder="E.G. PH FLUCTUATION / HANDLING" className="w-full bg-slate-50 border-2 border-slate-100 p-5 rounded-[1.8rem] text-xs font-black uppercase outline-none focus:border-slate-950" />
                    </div>
                  </>
                ) : (
                  <>
                    <div className="grid grid-cols-2 gap-6">
                      <div className="space-y-2">
                        <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest ml-4 italic">Disease Name</label>
                        <input name="diseaseName" required defaultValue={editingHealthRecord?.diseaseName} placeholder="E.G. FIN ROT" className="w-full bg-slate-50 border-2 border-slate-100 p-5 rounded-[1.8rem] text-xs font-black uppercase outline-none focus:border-slate-950" />
                      </div>
                      <div className="space-y-2">
                        <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest ml-4 italic">Severity Level</label>
                        <select name="severity" required defaultValue={editingHealthRecord?.severity} className="w-full bg-slate-50 border-2 border-slate-100 p-5 rounded-[1.8rem] text-xs font-black uppercase appearance-none outline-none focus:border-slate-950">
                          <option value="Minor">Minor</option>
                          <option value="Moderate">Moderate</option>
                          <option value="Severe">Severe</option>
                          <option value="Critical">Critical</option>
                        </select>
                      </div>
                    </div>
                    <div className="space-y-2">
                      <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest ml-4 italic">Symptoms Observation</label>
                      <input name="symptoms" required defaultValue={editingHealthRecord?.symptoms} placeholder="Describe behavior / appearance..." className="w-full bg-slate-50 border-2 border-slate-100 p-5 rounded-[1.8rem] text-xs font-black uppercase outline-none focus:border-slate-950" />
                    </div>
                    <div className="space-y-2">
                      <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest ml-4 italic">Treatment Protocol</label>
                      <input name="treatment" required defaultValue={editingHealthRecord?.treatment} placeholder="Medication / Water change..." className="w-full bg-slate-50 border-2 border-slate-100 p-5 rounded-[1.8rem] text-xs font-black uppercase outline-none focus:border-slate-950" />
                    </div>
                  </>
                )}

                <div className="space-y-2">
                    <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest ml-4 italic">Event Date</label>
                    <input name="date" type="date" required defaultValue={editingHealthRecord?.date || new Date().toISOString().split('T')[0]} className="w-full bg-slate-50 border-2 border-slate-100 p-5 rounded-[1.8rem] text-xs font-black font-mono outline-none focus:border-slate-950" />
                </div>

                <button type="submit" className={`w-full text-white py-6 rounded-[2rem] font-black uppercase tracking-[0.2em] shadow-2xl transition-all italic active:scale-95 ${healthLogType === 'MORTALITY' ? 'bg-rose-600 hover:bg-rose-700' : 'bg-amber-600 hover:bg-amber-700'}`}>Authorize Health Log</button>
            </form>
          </div>
        </div>
      )}

      {/* Daily Feed Dispatch Modal */}
      {isLogging && (
        <div className="fixed inset-0 z-[150] flex items-center justify-center p-4 bg-slate-950/95 backdrop-blur-md overflow-y-auto">
          <div className="bg-white w-full max-w-lg rounded-[4rem] shadow-2xl p-12 space-y-10 my-8 animate-in zoom-in-95 duration-300">
            <div className="flex justify-between items-center border-b border-slate-100 pb-8">
               <div>
                  <h4 className="text-3xl font-black text-slate-900 uppercase tracking-tighter italic">{editingRecord ? 'Modify Log' : 'Daily Feed Dispatch'}</h4>
                  <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest mt-2">Adjusting Stockroom & Maturation Curves</p>
               </div>
               <button onClick={() => { setIsLogging(false); setEditingRecord(null); }} className="w-14 h-14 rounded-2xl bg-slate-50 flex items-center justify-center text-slate-400 hover:text-rose-500 transition-all"><i className="fa-solid fa-xmark text-xl"></i></button>
            </div>
            <form onSubmit={handleLogFeed} className="space-y-6">
                <div className="space-y-2">
                  <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest ml-4 italic">Deployment Batch</label>
                  <select name="sessionId" required defaultValue={editingRecord?.sessionId} className="w-full bg-slate-50 border-2 border-slate-100 p-5 rounded-[1.8rem] text-xs font-black uppercase appearance-none outline-none focus:border-slate-950">
                    <option value="">Choose target cycle...</option>
                    {activeSessionsInSelection.map(s => <option key={s.id} value={s.id}>Batch @ {ponds.find(p => p.id === s.targetId)?.name || 'Pond Center'}</option>)}
                  </select>
                </div>

                <div className="space-y-2">
                  <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest ml-4 italic">Resource Source (Inventory Link)</label>
                  <select name="inventoryItemId" required defaultValue={editingRecord?.inventoryItemId} className="w-full bg-slate-50 border-2 border-slate-100 p-5 rounded-[1.8rem] text-xs font-black uppercase appearance-none outline-none focus:border-slate-950 ring-2 ring-emerald-500/10">
                     <option value="">-- No Ledger Deduction --</option>
                     {inventory.filter(i => i.category === 'Feed').map(item => (
                       <option key={item.id} value={item.id}>
                         {item.name} (Available: {item.quantity} {item.unit})
                       </option>
                     ))}
                  </select>
                </div>

                <div className="space-y-2">
                  <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest ml-4 italic">Payload Description</label>
                  <input name="feedType" required defaultValue={editingRecord?.feedType} placeholder="E.G. HIGH-PROTEIN NARC-STARTER" className="w-full bg-slate-50 border-2 border-slate-100 p-5 rounded-[1.8rem] text-xs font-black uppercase outline-none focus:border-slate-950" />
                </div>

                <div className="grid grid-cols-2 gap-6">
                  <div className="space-y-2">
                    <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest ml-4 italic">Payload Qty (KG)</label>
                    <input name="quantity" type="number" step="0.1" required defaultValue={editingRecord?.quantity} placeholder="0.0" className="w-full bg-slate-50 border-2 border-slate-100 p-5 rounded-[1.8rem] text-sm font-black font-mono outline-none focus:border-slate-950" />
                  </div>
                  <div className="space-y-2">
                    <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest ml-4 italic">Protein Value (%)</label>
                    <input name="protein" type="number" required defaultValue={editingRecord?.proteinPercent} placeholder="E.G. 32" className="w-full bg-slate-50 border-2 border-slate-100 p-5 rounded-[1.8rem] text-sm font-black font-mono outline-none focus:border-slate-950" />
                  </div>
                </div>
                
                <div className="space-y-2">
                    <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest ml-4 italic">Ingestion Date</label>
                    <input name="date" type="date" required defaultValue={editingRecord?.date || new Date().toISOString().split('T')[0]} className="w-full bg-slate-50 border-2 border-slate-100 p-5 rounded-[1.8rem] text-xs font-black font-mono outline-none focus:border-slate-950" />
                </div>

                <button type="submit" className="w-full bg-slate-950 text-white py-6 rounded-[2rem] font-black uppercase tracking-[0.2em] shadow-2xl hover:bg-blue-600 transition-all italic active:scale-95">Authorize Log Entry</button>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};

export default FishFeedManager;
