
import React, { useState, useMemo } from 'react';
import { useFarm } from '../context/FarmContext';
import { EntityType, Plot, Group, DiseaseRecord, SessionStatus, Sale } from '../types';
import { calculateEntityExpenses, calculateEntitySales } from '../utils/calculations';

const FarmManagement: React.FC = () => {
  const { 
    plots, groups, expenses, sales, sessions, diseaseRecords, parties,
    selectedAssetIds, toggleSelectedAsset, clearSelection,
    addPlot, updatePlot, deletePlot, addGroup, updateGroup, deleteGroup,
    addDiseaseRecord, updateDiseaseRecord, deleteDiseaseRecord,
    addSale, canDeleteMasterData, canDeleteOpsData
  } = useFarm();
  
  const [viewMode, setViewMode] = useState<'groups' | 'individual'>('groups');
  const [selectedPlotId, setSelectedPlotId] = useState<string | null>(null);
  const plotGroups = groups.filter(g => g.type === EntityType.PLOT);

  // Modal States
  const [isPlotModalOpen, setIsPlotModalOpen] = useState(false);
  const [isGroupModalOpen, setIsGroupModalOpen] = useState(false);
  const [isHealthModalOpen, setIsHealthModalOpen] = useState(false);
  const [isSaleModalOpen, setIsSaleModalOpen] = useState(false);
  
  const [editingPlot, setEditingPlot] = useState<Plot | null>(null);
  const [editingGroup, setEditingGroup] = useState<Group | null>(null);
  const [editingHealthRecord, setEditingHealthRecord] = useState<DiseaseRecord | null>(null);
  const [saleTarget, setSaleTarget] = useState<{id: string, name: string, type: 'PLOT' | 'GROUP'} | null>(null);

  const plotHealthHistory = useMemo(() => {
    if (!selectedPlotId) return [];
    const activeSessions = sessions.filter(s => s.targetId === selectedPlotId);
    const sessionIds = activeSessions.map(s => s.id);
    return diseaseRecords.filter(r => sessionIds.includes(r.sessionId)).sort((a, b) => b.date.localeCompare(a.date));
  }, [selectedPlotId, sessions, diseaseRecords]);

  const handlePlotSubmit = (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const formData = new FormData(e.currentTarget);
    const plotData: Plot = {
      id: editingPlot?.id || `plot-${Date.now()}`,
      code: formData.get('code') as string,
      name: formData.get('name') as string,
      location: formData.get('location') as string,
      areaBigha: Number(formData.get('areaBigha')),
      areaKattha: Number(formData.get('areaKattha')),
      soilType: formData.get('soilType') as string,
      irrigationType: formData.get('irrigationType') as string,
      status: editingPlot?.status || 'Idle',
      groupId: formData.get('groupId') as string || undefined,
    };

    if (editingPlot) updatePlot(plotData);
    else addPlot(plotData);
    setIsPlotModalOpen(false);
    setEditingPlot(null);
  };

  const handleSaleSubmit = (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (!saleTarget) return;
    const formData = new FormData(e.currentTarget);
    const qty = Number(formData.get('quantity'));
    const rate = Number(formData.get('rate'));

    const saleData: Sale = {
      id: `s-${Date.now()}`,
      date: formData.get('date') as string,
      type: 'Crop',
      variety: formData.get('variety') as string,
      quantity: qty,
      rate: rate,
      total: qty * rate,
      buyer: formData.get('buyer') as string,
      partyId: formData.get('partyId') as string || undefined,
      sessionId: saleTarget.id, // Linking directly to asset ID
    };

    addSale(saleData);
    setIsSaleModalOpen(false);
    setSaleTarget(null);
  };

  const handleHealthSubmit = (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const formData = new FormData(e.currentTarget);
    const sessionId = formData.get('sessionId') as string;
    
    const record: DiseaseRecord = {
      id: editingHealthRecord?.id || `dis-${Date.now()}`,
      sessionId,
      date: formData.get('date') as string,
      diseaseName: formData.get('diseaseName') as string,
      severity: formData.get('severity') as any,
      symptoms: formData.get('symptoms') as string,
      treatment: formData.get('treatment') as string,
      status: editingHealthRecord?.status || 'Active',
    };
    if (editingHealthRecord) updateDiseaseRecord(record);
    else addDiseaseRecord(record);
    setIsHealthModalOpen(false);
    setEditingHealthRecord(null);
  };

  const handleGroupSubmit = (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const formData = new FormData(e.currentTarget);
    const selectedPlotIds = Array.from(formData.getAll('assignedIds')) as string[];
    
    const groupData: Group = {
      id: editingGroup?.id || `group-${Date.now()}`,
      name: formData.get('name') as string,
      type: EntityType.PLOT,
      assignedIds: selectedPlotIds,
      notes: formData.get('notes') as string,
    };

    if (editingGroup) updateGroup(groupData);
    else addGroup(groupData);
    setIsGroupModalOpen(false);
    setEditingGroup(null);
  };

  const handleDeletePlot = (id: string) => {
    if (confirm('Permanently delete this plot from database?')) deletePlot(id);
  };

  const renderPlotCard = (plot: Plot, compact = false) => {
    const isSelected = selectedAssetIds.includes(plot.id);
    const hasActiveSession = sessions.some(s => s.targetId === plot.id && s.status === SessionStatus.RUNNING);

    return (
      <div 
        key={plot.id} 
        onClick={() => setSelectedPlotId(plot.id)}
        className={`bg-white rounded-[2rem] border-2 transition-all group relative overflow-hidden cursor-pointer ${
          selectedPlotId === plot.id ? 'border-emerald-600 ring-4 ring-emerald-50' : 'border-slate-100 shadow-sm hover:border-emerald-200'
        } ${compact ? 'p-4' : 'p-6'}`}
      >
        <button 
          onClick={(e) => { e.stopPropagation(); toggleSelectedAsset(plot.id); }}
          className={`absolute top-4 left-4 w-6 h-6 rounded-full border-2 flex items-center justify-center transition-all z-10 ${
            isSelected ? 'bg-emerald-500 border-emerald-500 text-white' : 'bg-white border-slate-200 text-transparent hover:border-emerald-400'
          }`}
        >
          <i className="fa-solid fa-check text-[10px]"></i>
        </button>

        <div className="flex justify-between items-start mb-4 ml-8">
          <div className="bg-emerald-50 text-emerald-600 px-3 py-1 rounded-xl text-[10px] font-black font-mono">
            {plot.code}
          </div>
          <div className="flex gap-1">
            <button 
              onClick={(e) => { e.stopPropagation(); setSaleTarget({id: plot.id, name: plot.name, type: 'PLOT'}); setIsSaleModalOpen(true); }}
              className="w-8 h-8 rounded-full bg-emerald-50 text-emerald-600 hover:bg-emerald-600 hover:text-white transition-all flex items-center justify-center text-[10px]"
              title="Post Sale"
            >
              <i className="fa-solid fa-cart-plus"></i>
            </button>
            <button 
              onClick={(e) => { e.stopPropagation(); setEditingPlot(plot); setIsPlotModalOpen(true); }}
              className="w-8 h-8 rounded-full bg-slate-50 text-slate-400 hover:bg-slate-900 hover:text-white transition-all flex items-center justify-center text-[10px]"
            >
              <i className="fa-solid fa-pen"></i>
            </button>
            {canDeleteMasterData() && (
              <button 
                onClick={(e) => { e.stopPropagation(); handleDeletePlot(plot.id); }}
                className="w-8 h-8 rounded-full bg-slate-50 text-slate-400 hover:bg-rose-500 hover:text-white transition-all flex items-center justify-center text-[10px]"
              >
                <i className="fa-solid fa-trash-can"></i>
              </button>
            )}
          </div>
        </div>
        <h4 className={`${compact ? 'text-sm' : 'text-lg'} font-black text-slate-800 mb-1 tracking-tight uppercase italic`}>{plot.name}</h4>
        
        <div className={`grid ${compact ? 'grid-cols-1' : 'grid-cols-2'} gap-3 py-4 border-t border-slate-50`}>
          <div><p className="text-[9px] text-slate-400 uppercase font-black tracking-wider">Area</p><p className="text-xs font-bold text-slate-700">{plot.areaBigha}B, {plot.areaKattha}K</p></div>
          <div><p className="text-[9px] text-slate-400 uppercase font-black tracking-wider">Soil / Irri</p><p className="text-xs font-bold text-slate-700 truncate">{plot.soilType} / {plot.irrigationType}</p></div>
        </div>
      </div>
    );
  };

  const renderGroupSection = (group: Group) => {
    const assignedPlots = plots.filter(p => group.assignedIds.includes(p.id));
    const groupCost = assignedPlots.reduce((sum, p) => sum + calculateEntityExpenses(p.id, expenses, sessions), 0);
    const groupSale = assignedPlots.reduce((sum, p) => sum + calculateEntitySales(p.id, sales, sessions), 0);
    const groupProfit = groupSale - groupCost;

    return (
      <div key={group.id} className="space-y-4">
        <div className="bg-slate-900 text-white p-6 rounded-[2.5rem] relative overflow-hidden shadow-xl shadow-slate-900/10">
          <div className="flex justify-between items-center mb-6">
            <div>
              <p className="text-[10px] font-black uppercase tracking-widest text-emerald-400 mb-1 italic">Land Asset Group</p>
              <div className="flex items-center gap-4">
                <h4 className="text-2xl font-black tracking-tight uppercase italic">{group.name}</h4>
                <div className="flex gap-2">
                  <button onClick={() => { setSaleTarget({id: group.id, name: group.name, type: 'GROUP'}); setIsSaleModalOpen(true); }} className="w-8 h-8 rounded-full bg-emerald-500/20 text-emerald-400 hover:bg-emerald-500 hover:text-white transition-all flex items-center justify-center text-[10px]" title="Post Cluster Sale"><i className="fa-solid fa-cart-shopping"></i></button>
                  <button onClick={() => { setEditingGroup(group); setIsGroupModalOpen(true); }} className="w-8 h-8 rounded-full bg-white/10 text-white/60 hover:bg-emerald-500 hover:text-white transition-all flex items-center justify-center text-[10px]"><i className="fa-solid fa-pen"></i></button>
                  {canDeleteMasterData() && (
                    <button onClick={() => confirm('Delete group?') && deleteGroup(group.id)} className="w-8 h-8 rounded-full bg-white/10 text-white/60 hover:bg-rose-500 hover:text-white transition-all flex items-center justify-center text-[10px]"><i className="fa-solid fa-trash-can"></i></button>
                  )}
                </div>
              </div>
            </div>
            <div className={`px-4 py-2 rounded-2xl text-right border ${groupProfit >= 0 ? 'border-emerald-500/30' : 'border-rose-500/30'}`}>
              <p className="text-[9px] text-slate-400 font-black uppercase">Net Valuation</p>
              <p className={`text-lg font-black ${groupProfit >= 0 ? 'text-emerald-400' : 'text-rose-400'}`}>Rs {groupProfit.toLocaleString()}</p>
            </div>
          </div>
          <div className="flex items-center gap-6 text-[10px] font-black text-slate-500 uppercase tracking-widest">
            <span><i className="fa-solid fa-layer-group text-emerald-500 mr-2"></i>{assignedPlots.length} Plots</span>
            <span className="truncate max-w-xs italic font-medium opacity-60"><i className="fa-solid fa-info-circle text-emerald-500 mr-2"></i>{group.notes || 'No operational notes'}</span>
          </div>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4 pl-4 border-l-4 border-emerald-100">
          {assignedPlots.map(plot => renderPlotCard(plot, true))}
        </div>
      </div>
    );
  };

  const activePlotSession = useMemo(() => 
    sessions.find(s => s.targetId === selectedPlotId && s.status === SessionStatus.RUNNING),
    [selectedPlotId, sessions]
  );

  return (
    <div className="space-y-8 animate-in fade-in duration-500 pb-20">
      <div className="flex justify-between items-center bg-slate-900 rounded-[3rem] p-10 text-white shadow-2xl relative overflow-hidden">
        <div className="relative z-10">
          <h3 className="text-4xl font-black text-white tracking-tighter uppercase italic leading-none">Plot Master Terminal</h3>
          <p className="text-slate-500 text-[10px] font-black uppercase tracking-[0.4em] mt-3 italic">Geo-Spatial Inventory & Agronomy Records</p>
        </div>
        <div className="relative z-10 flex gap-4">
           <button onClick={() => { setEditingGroup(null); setIsGroupModalOpen(true); }} className="bg-white/10 hover:bg-white/20 text-white px-8 py-4 rounded-2xl text-[10px] font-black uppercase tracking-widest flex items-center gap-3 transition-all active:scale-95 italic">
            <i className="fa-solid fa-folder-plus text-emerald-400"></i> Cluster Entry
          </button>
          <button onClick={() => { setEditingPlot(null); setIsPlotModalOpen(true); }} className="bg-emerald-500 hover:bg-emerald-600 text-white px-8 py-4 rounded-2xl text-[10px] font-black uppercase tracking-widest flex items-center gap-3 shadow-xl shadow-emerald-500/20 transition-all active:scale-95 italic">
            <i className="fa-solid fa-plus-circle"></i> Register Unit
          </button>
        </div>
        <div className="absolute right-[-10%] top-[-20%] w-96 h-96 bg-emerald-500/10 blur-[150px] rounded-full"></div>
      </div>

      <div className="flex bg-slate-200/50 p-1.5 rounded-[1.8rem] border border-slate-200 w-fit">
        <button onClick={() => { setViewMode('groups'); setSelectedPlotId(null); }} className={`px-10 py-3 rounded-[1.4rem] text-[10px] font-black uppercase transition-all ${viewMode === 'groups' ? 'bg-white shadow-md text-emerald-600' : 'text-slate-500'}`}>Clustered Blocks</button>
        <button onClick={() => { setViewMode('individual'); setSelectedPlotId(null); }} className={`px-10 py-3 rounded-[1.4rem] text-[10px] font-black uppercase transition-all ${viewMode === 'individual' ? 'bg-white shadow-md text-emerald-600' : 'text-slate-500'}`}>Individual Units</button>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-10">
        <div className={`space-y-12 ${selectedPlotId ? 'lg:col-span-8' : 'lg:col-span-12'}`}>
          {viewMode === 'groups' ? plotGroups.map(renderGroupSection) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-6">
              {plots.map(plot => renderPlotCard(plot))}
            </div>
          )}
        </div>

        {selectedPlotId && (
          <div className="lg:col-span-4 space-y-8 animate-in slide-in-from-right-8 duration-500">
             <div className="bg-white p-8 rounded-[3.5rem] border border-slate-200 shadow-xl relative overflow-hidden">
                <div className="flex justify-between items-start mb-10">
                   <div>
                      <h4 className="text-2xl font-black text-slate-950 uppercase italic tracking-tighter leading-none">{plots.find(p=>p.id===selectedPlotId)?.name}</h4>
                      <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest mt-2 font-mono">{plots.find(p=>p.id===selectedPlotId)?.code}</p>
                   </div>
                   <button onClick={() => setSelectedPlotId(null)} className="text-slate-300 hover:text-rose-500 transition-colors"><i className="fa-solid fa-circle-xmark text-xl"></i></button>
                </div>

                <div className="space-y-6">
                   <div className="bg-emerald-50 border border-emerald-100 p-8 rounded-[2.5rem] mb-6">
                      <h5 className="text-[11px] font-black text-emerald-600 uppercase tracking-widest italic mb-6">Quick Finance</h5>
                      <button 
                        onClick={() => { setSaleTarget({id: selectedPlotId, name: plots.find(p=>p.id===selectedPlotId)?.name || 'Plot', type: 'PLOT'}); setIsSaleModalOpen(true); }}
                        className="w-full bg-emerald-600 text-white py-4 rounded-2xl font-black text-[10px] uppercase tracking-widest shadow-lg hover:bg-slate-950 transition-all active:scale-95 italic"
                      >
                         <i className="fa-solid fa-money-bill-trend-up mr-2"></i> Post Harvest Sale
                      </button>
                   </div>

                   <div className="bg-rose-50 border border-rose-100 p-8 rounded-[2.5rem]">
                      <div className="flex justify-between items-center mb-6">
                         <h5 className="text-[11px] font-black text-rose-600 uppercase tracking-widest italic">Agronomy Health & Pest Log</h5>
                         {activePlotSession ? (
                           <button onClick={() => { setEditingHealthRecord(null); setIsHealthModalOpen(true); }} className="bg-rose-600 text-white w-10 h-10 rounded-2xl flex items-center justify-center shadow-lg shadow-rose-900/10 hover:bg-slate-950 transition-all"><i className="fa-solid fa-plus"></i></button>
                         ) : (
                           <span className="text-[8px] font-black text-rose-300 uppercase italic">No Active Batch</span>
                         )}
                      </div>
                      
                      <div className="space-y-4 max-h-[350px] overflow-y-auto custom-scrollbar pr-2">
                        {plotHealthHistory.length === 0 ? (
                          <div className="py-16 text-center opacity-30 text-rose-400 italic">
                             <i className="fa-solid fa-leaf text-4xl block mb-4"></i>
                             <p className="text-[9px] font-black uppercase">Scanning for Infestations...</p>
                          </div>
                        ) : plotHealthHistory.map(record => (
                          <div key={record.id} className="p-5 bg-white rounded-2xl border border-rose-100 group relative">
                             <div className="flex justify-between items-start mb-2">
                                <span className="text-[9px] font-black text-slate-400 font-mono italic uppercase">{record.date}</span>
                                <div className="flex gap-2 items-center">
                                   <button onClick={() => { setEditingHealthRecord(record); setIsHealthModalOpen(true); }} className="text-slate-300 hover:text-emerald-600 transition-colors p-1"><i className="fa-solid fa-pen text-[10px]"></i></button>
                                   <span className={`px-2 py-0.5 rounded text-[8px] font-black uppercase ${record.severity === 'Critical' ? 'bg-rose-600 text-white animate-pulse' : 'bg-amber-100 text-amber-700'}`}>{record.severity}</span>
                                   {canDeleteOpsData() && (
                                     <button onClick={() => deleteDiseaseRecord(record.id)} className="text-slate-200 hover:text-rose-500 transition-colors"><i className="fa-solid fa-trash text-[10px]"></i></button>
                                   )}
                                </div>
                             </div>
                             <p className="text-sm font-black text-slate-900 uppercase italic">{record.diseaseName}</p>
                             <div className="mt-3 pt-3 border-t border-slate-50 space-y-2">
                                <p className="text-[9px] font-bold text-slate-500 leading-tight">SYMPTOMS: <span className="text-slate-400 font-medium italic">"{record.symptoms}"</span></p>
                                <p className="text-[9px] font-bold text-emerald-600 leading-tight uppercase">PROTOCOL: <span className="font-black italic">{record.treatment}</span></p>
                             </div>
                          </div>
                        ))}
                      </div>
                   </div>
                </div>
             </div>
          </div>
        )}
      </div>

      {/* Product Sale Modal */}
      {isSaleModalOpen && saleTarget && (
        <div className="fixed inset-0 z-[200] flex items-center justify-center p-4 bg-slate-950/80 backdrop-blur-md">
          <div className="bg-white w-full max-w-xl rounded-[4rem] shadow-2xl p-12 space-y-10 animate-in zoom-in-95 duration-300 overflow-y-auto max-h-[90vh]">
            <div className="flex justify-between items-start border-b border-slate-100 pb-8">
               <div>
                  <h4 className="text-3xl font-black text-emerald-600 uppercase italic tracking-tighter">Harvest Revenue</h4>
                  <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest mt-2 italic">Linking Sale to {saleTarget.type}: {saleTarget.name}</p>
               </div>
               <button onClick={() => { setIsSaleModalOpen(false); setSaleTarget(null); }} className="w-14 h-14 rounded-2xl bg-slate-50 flex items-center justify-center text-slate-400 hover:text-rose-500 transition-all shadow-sm"><i className="fa-solid fa-xmark text-xl"></i></button>
            </div>
            <form onSubmit={handleSaleSubmit} className="space-y-6">
                <div className="grid grid-cols-2 gap-6">
                  <div className="space-y-1">
                    <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest ml-6 italic">Crop Variant</label>
                    <input name="variety" required placeholder="E.G. BASMATI" className="w-full bg-slate-50 border-2 border-slate-100 p-5 rounded-[1.8rem] text-xs font-black uppercase outline-none focus:border-emerald-600 transition-all" />
                  </div>
                  <div className="space-y-1">
                    <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest ml-6 italic">Buyer / Market</label>
                    <input name="buyer" required placeholder="WHOLESALE HUB" className="w-full bg-slate-50 border-2 border-slate-100 p-5 rounded-[1.8rem] text-xs font-black uppercase outline-none focus:border-emerald-600 transition-all" />
                  </div>
                </div>
                <div className="grid grid-cols-2 gap-6">
                  <div className="space-y-1">
                    <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest ml-6 italic">Metric Quantity (KG)</label>
                    <input name="quantity" type="number" step="0.1" required placeholder="0.0" className="w-full bg-slate-50 border-2 border-slate-100 p-5 rounded-[1.8rem] text-sm font-black font-mono focus:border-emerald-600 outline-none" />
                  </div>
                  <div className="space-y-1">
                    <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest ml-6 italic">Price Per KG (RS)</label>
                    <input name="rate" type="number" step="0.1" required placeholder="0.0" className="w-full bg-slate-50 border-2 border-slate-100 p-5 rounded-[1.8rem] text-sm font-black font-mono focus:border-emerald-600 outline-none" />
                  </div>
                </div>
                <div className="space-y-1">
                  <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest ml-6 italic">Fiscal Partner</label>
                  <select name="partyId" className="w-full bg-slate-50 border-2 border-slate-100 p-5 rounded-[1.8rem] text-xs font-black uppercase appearance-none outline-none focus:border-emerald-600 transition-all">
                    <option value="">Choose Registry Buyer...</option>
                    {parties.filter(p => p.type !== 'VENDOR').map(p => <option key={p.id} value={p.id}>{p.name}</option>)}
                  </select>
                </div>
                <div className="space-y-1">
                  <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest ml-6 italic">Execution Date</label>
                  <input name="date" type="date" required defaultValue={new Date().toISOString().split('T')[0]} className="w-full bg-slate-50 border-2 border-slate-100 p-5 rounded-[1.8rem] text-xs font-black font-mono outline-none" />
                </div>
                <button type="submit" className="w-full bg-emerald-600 text-white py-6 rounded-3xl font-black uppercase tracking-[0.2em] shadow-2xl hover:bg-slate-950 transition-all italic active:scale-95">Post Sale to Ledger</button>
            </form>
          </div>
        </div>
      )}

      {/* Existing modals below... */}
      {/* Health Event Logging Modal */}
      {isHealthModalOpen && (
        <div className="fixed inset-0 z-[150] flex items-center justify-center p-4 bg-slate-950/80 backdrop-blur-md overflow-y-auto">
          <div className="bg-white w-full max-w-lg rounded-[4rem] shadow-2xl p-12 space-y-10 my-8 animate-in zoom-in-95 duration-300">
            <div className="flex justify-between items-center border-b border-slate-100 pb-8">
               <div>
                  <h4 className="text-3xl font-black text-rose-600 uppercase tracking-tighter italic">{editingHealthRecord ? 'Refine Infestation' : 'Infestation Audit'}</h4>
                  <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest mt-2">Documenting Crop Stress & Mitigation</p>
               </div>
               <button onClick={() => { setIsHealthModalOpen(false); setEditingHealthRecord(null); }} className="w-14 h-14 rounded-2xl bg-slate-50 flex items-center justify-center text-slate-400 hover:text-rose-500 transition-all"><i className="fa-solid fa-xmark text-xl"></i></button>
            </div>
            
            <form onSubmit={handleHealthSubmit} className="space-y-6">
                <div className="space-y-2">
                  <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest ml-4 italic">Deployment Context</label>
                  <select name="sessionId" required defaultValue={editingHealthRecord?.sessionId} className="w-full bg-slate-50 border-2 border-slate-100 p-5 rounded-[1.8rem] text-xs font-black uppercase appearance-none outline-none focus:border-slate-950">
                    {sessions.filter(s => s.targetId === selectedPlotId && s.status === SessionStatus.RUNNING).map(s => <option key={s.id} value={s.id}>Batch ID: {s.id.split('-').pop()}</option>)}
                  </select>
                </div>

                <div className="grid grid-cols-2 gap-6">
                  <div className="space-y-2">
                    <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest ml-4 italic">Pest/Pathogen Identity</label>
                    <input name="diseaseName" required defaultValue={editingHealthRecord?.diseaseName} placeholder="E.G. STEM BORER" className="w-full bg-slate-50 border-2 border-slate-100 p-5 rounded-[1.8rem] text-xs font-black uppercase outline-none focus:border-slate-950" />
                  </div>
                  <div className="space-y-2">
                    <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest ml-4 italic">Severity Assessment</label>
                    <select name="severity" required defaultValue={editingHealthRecord?.severity} className="w-full bg-slate-50 border-2 border-slate-100 p-5 rounded-[1.8rem] text-xs font-black uppercase appearance-none outline-none focus:border-slate-950">
                      <option value="Minor">Minor Trace</option>
                      <option value="Moderate">Local Outbreak</option>
                      <option value="Severe">Systemic Infestation</option>
                      <option value="Critical">Crop Failure Risk</option>
                    </select>
                  </div>
                </div>

                <div className="space-y-2">
                  <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest ml-4 italic">Visual Symptomatology</label>
                  <input name="symptoms" required defaultValue={editingHealthRecord?.symptoms} placeholder="Describe leaf color, patterns, etc..." className="w-full bg-slate-50 border-2 border-slate-100 p-5 rounded-[1.8rem] text-xs font-black uppercase outline-none focus:border-slate-950" />
                </div>
                <div className="space-y-2">
                  <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest ml-4 italic">Remediation Protocol</label>
                  <input name="treatment" required defaultValue={editingHealthRecord?.treatment} placeholder="E.G. APPLICATION OF BIO-NEEM" className="w-full bg-slate-50 border-2 border-slate-100 p-5 rounded-[1.8rem] text-xs font-black uppercase outline-none focus:border-slate-950" />
                </div>

                <div className="space-y-2">
                    <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest ml-4 italic">Detection Date</label>
                    <input name="date" type="date" required defaultValue={editingHealthRecord?.date || new Date().toISOString().split('T')[0]} className="w-full bg-slate-50 border-2 border-slate-100 p-5 rounded-[1.8rem] text-xs font-black font-mono outline-none focus:border-slate-950" />
                </div>

                <button type="submit" className="w-full bg-rose-600 text-white py-6 rounded-[2rem] font-black uppercase tracking-[0.2em] shadow-2xl hover:bg-slate-950 transition-all italic active:scale-95">Authorize Biological Entry</button>
            </form>
          </div>
        </div>
      )}

      {/* Plot Creation Modal */}
      {isPlotModalOpen && (
        <div className="fixed inset-0 z-[100] flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-sm">
          <div className="bg-white w-full max-w-xl rounded-[3rem] shadow-2xl p-10 space-y-8 animate-in zoom-in-95 duration-300">
            <h4 className="text-2xl font-black text-slate-900 uppercase italic tracking-tighter border-b border-slate-100 pb-6">{editingPlot ? 'Refine Unit Matrix' : 'Geo-spatial Registration'}</h4>
            <form onSubmit={handlePlotSubmit} className="space-y-5">
              <div className="grid grid-cols-2 gap-4">
                <input name="code" defaultValue={editingPlot?.code} required placeholder="Asset Code" className="w-full bg-slate-50 border-2 border-slate-100 p-4 rounded-2xl text-sm font-black uppercase" />
                <input name="name" defaultValue={editingPlot?.name} required placeholder="Unit Name" className="w-full bg-slate-50 border-2 border-slate-100 p-4 rounded-2xl text-sm font-black uppercase" />
              </div>
              <input name="location" defaultValue={editingPlot?.location} required placeholder="GPS / Location Block" className="w-full bg-slate-50 border-2 border-slate-100 p-4 rounded-2xl text-sm font-black uppercase" />
              <div className="grid grid-cols-2 gap-4">
                <input name="areaBigha" type="number" defaultValue={editingPlot?.areaBigha} required placeholder="Bigha Value" className="w-full bg-slate-50 border-2 border-slate-100 p-4 rounded-2xl text-sm font-black font-mono" />
                <input name="areaKattha" type="number" defaultValue={editingPlot?.areaKattha} required placeholder="Kattha Value" className="w-full bg-slate-50 border-2 border-slate-100 p-4 rounded-2xl text-sm font-black font-mono" />
              </div>
              <div className="grid grid-cols-2 gap-4">
                <select name="soilType" defaultValue={editingPlot?.soilType} className="w-full bg-slate-50 border-2 border-slate-100 p-4 rounded-2xl text-xs font-black uppercase appearance-none">
                  <option value="Loamy">Loamy Mix</option>
                  <option value="Clayey">Clayey Dense</option>
                  <option value="Sandy">Sandy Pervious</option>
                </select>
                <select name="irrigationType" defaultValue={editingPlot?.irrigationType} className="w-full bg-slate-50 border-2 border-slate-100 p-4 rounded-2xl text-xs font-black uppercase appearance-none">
                  <option value="Drip">Drip Precision</option>
                  <option value="Flood">Flood Gate</option>
                  <option value="Sprinkler">Sprinkler Array</option>
                </select>
              </div>
              <button type="submit" className="w-full bg-slate-950 text-white py-5 rounded-2xl font-black uppercase tracking-widest hover:bg-emerald-600 transition-all italic shadow-xl">Commit Asset</button>
              <button type="button" onClick={() => { setIsPlotModalOpen(false); setEditingPlot(null); }} className="w-full text-slate-300 font-black uppercase text-[10px] tracking-widest hover:text-slate-900 transition-all">Cancel Dispatch</button>
            </form>
          </div>
        </div>
      )}

      {/* Cluster Group Modal */}
      {isGroupModalOpen && (
        <div className="fixed inset-0 z-[100] flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-sm">
          <div className="bg-white w-full max-w-2xl rounded-[3rem] shadow-2xl p-10 space-y-8 animate-in zoom-in-95 duration-300">
            <h4 className="text-2xl font-black text-slate-900 uppercase italic tracking-tighter border-b border-slate-100 pb-6">{editingGroup ? 'Modify Block Parameters' : 'Establish Cluster'}</h4>
            <form onSubmit={handleGroupSubmit} className="space-y-6">
              <input name="name" defaultValue={editingGroup?.name} required placeholder="Block/Cluster Title" className="w-full bg-slate-50 border-2 border-slate-100 p-4 rounded-2xl text-sm font-black uppercase outline-none focus:border-slate-900" />
              <textarea name="notes" defaultValue={editingGroup?.notes} placeholder="Operational protocols/notes for this block..." className="w-full bg-slate-50 border-2 border-slate-100 p-4 rounded-2xl text-sm font-black uppercase h-24 resize-none italic"></textarea>
              <div className="space-y-3">
                <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest ml-1 italic">Assign Units to Block</label>
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 max-h-48 overflow-y-auto pr-2 custom-scrollbar">
                  {plots.map(p => (
                    <label key={p.id} className="flex items-center gap-3 p-4 bg-slate-50 rounded-2xl cursor-pointer border-2 border-transparent hover:border-emerald-200 transition-all has-[:checked]:border-emerald-500 has-[:checked]:bg-emerald-50 group">
                      <input type="checkbox" name="assignedIds" value={p.id} defaultChecked={editingGroup?.assignedIds.includes(p.id)} className="hidden" />
                      <div className="flex flex-col">
                        <span className="text-[10px] font-black text-slate-900 leading-tight uppercase font-mono">{p.code}</span>
                        <span className="text-[9px] text-slate-400 font-bold truncate uppercase">{p.name}</span>
                      </div>
                    </label>
                  ))}
                </div>
              </div>
              <button type="submit" className="w-full bg-emerald-600 text-white py-5 rounded-2xl font-black uppercase tracking-widest hover:bg-slate-950 shadow-xl italic transition-all">Authorize Cluster</button>
              <button type="button" onClick={() => { setIsGroupModalOpen(false); setEditingGroup(null); }} className="w-full text-slate-300 font-black uppercase text-[10px] tracking-widest hover:text-slate-900">Abort Establish</button>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};

export default FarmManagement;
