
import React, { useState } from 'react';
import { useFarm } from '../context/FarmContext';
import { EntityType, Pond, Group, Sale } from '../types';
import { calculateEntityExpenses, calculateEntitySales } from '../utils/calculations';

const PondManagement: React.FC = () => {
  const { 
    ponds, groups, expenses, sales, sessions, parties,
    selectedAssetIds, toggleSelectedAsset, clearSelection,
    addPond, updatePond, deletePond, addGroup, updateGroup, deleteGroup,
    addSale, canDeleteMasterData 
  } = useFarm();
  
  const [viewMode, setViewMode] = useState<'groups' | 'individual'>('groups');
  const pondGroups = groups.filter(g => g.type === EntityType.POND);

  // Modal States
  const [isPondModalOpen, setIsPondModalOpen] = useState(false);
  const [isGroupModalOpen, setIsGroupModalOpen] = useState(false);
  const [isSaleModalOpen, setIsSaleModalOpen] = useState(false);
  
  const [editingPond, setEditingPond] = useState<Pond | null>(null);
  const [editingGroup, setEditingGroup] = useState<Group | null>(null);
  const [saleTarget, setSaleTarget] = useState<{id: string, name: string, type: 'POND' | 'GROUP'} | null>(null);

  const handlePondSubmit = (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const formData = new FormData(e.currentTarget);
    const pondData: Pond = {
      id: editingPond?.id || `pond-${Date.now()}`,
      code: formData.get('code') as string,
      name: formData.get('name') as string,
      location: formData.get('location') as string,
      areaKattha: Number(formData.get('areaKattha')),
      areaSqM: Number(formData.get('areaSqM')),
      waterSource: formData.get('waterSource') as string,
      avgDepth: Number(formData.get('avgDepth')),
      status: editingPond?.status || 'Idle',
      groupId: formData.get('groupId') as string || undefined,
    };

    if (editingPond) updatePond(pondData); else addPond(pondData);
    setIsPondModalOpen(false);
    setEditingPond(null);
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
      type: 'Fish',
      variety: formData.get('variety') as string,
      quantity: qty,
      rate: rate,
      total: qty * rate,
      buyer: formData.get('buyer') as string,
      partyId: formData.get('partyId') as string || undefined,
      sessionId: saleTarget.id,
    };

    addSale(saleData);
    setIsSaleModalOpen(false);
    setSaleTarget(null);
  };

  const handleGroupSubmit = (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const formData = new FormData(e.currentTarget);
    const selectedPondIds = Array.from(formData.getAll('assignedIds')) as string[];
    
    const groupData: Group = {
      id: editingGroup?.id || `group-${Date.now()}`,
      name: formData.get('name') as string,
      type: EntityType.POND,
      assignedIds: selectedPondIds,
      notes: formData.get('notes') as string,
    };

    if (editingGroup) updateGroup(groupData); else addGroup(groupData);
    setIsGroupModalOpen(false);
    setEditingGroup(null);
  };

  const handleDeletePond = (id: string) => {
    if (confirm('Permanently delete this pond from database?')) deletePond(id);
  };

  const renderPondCard = (pond: Pond, compact = false) => {
    const isSelected = selectedAssetIds.includes(pond.id);

    return (
      <div 
        key={pond.id} 
        className={`bg-white rounded-[2rem] border-2 transition-all group relative overflow-hidden ${
          isSelected ? 'border-blue-500 shadow-md ring-4 ring-blue-50' : 'border-slate-100 shadow-sm hover:border-blue-200'
        } ${compact ? 'p-4' : 'p-6'}`}
      >
        <button 
          onClick={() => toggleSelectedAsset(pond.id)}
          className={`absolute top-4 left-4 w-6 h-6 rounded-full border-2 flex items-center justify-center transition-all z-10 ${
            isSelected ? 'bg-blue-500 border-blue-500 text-white' : 'bg-white border-slate-200 text-transparent hover:border-blue-400'
          }`}
        >
          <i className="fa-solid fa-check text-[10px]"></i>
        </button>

        <div className="flex justify-between items-start mb-4 ml-8">
          <div className="bg-blue-50 text-blue-600 px-3 py-1 rounded-xl text-[10px] font-black font-mono">
            {pond.code}
          </div>
          <div className="flex gap-1">
            <button 
              onClick={() => { setSaleTarget({id: pond.id, name: pond.name, type: 'POND'}); setIsSaleModalOpen(true); }}
              className="w-8 h-8 rounded-full bg-blue-50 text-blue-600 hover:bg-blue-600 hover:text-white transition-all flex items-center justify-center text-[10px]"
              title="Post Sale"
            >
              <i className="fa-solid fa-cart-plus"></i>
            </button>
            <button 
              onClick={() => { setEditingPond(pond); setIsPondModalOpen(true); }}
              className="w-8 h-8 rounded-full bg-slate-50 text-slate-400 hover:bg-slate-900 hover:text-white transition-all flex items-center justify-center text-[10px]"
            >
              <i className="fa-solid fa-pen"></i>
            </button>
            {canDeleteMasterData() && (
              <button 
                onClick={() => handleDeletePond(pond.id)}
                className="w-8 h-8 rounded-full bg-slate-50 text-slate-400 hover:bg-rose-500 hover:text-white transition-all flex items-center justify-center text-[10px]"
              >
                <i className="fa-solid fa-trash-can"></i>
              </button>
            )}
          </div>
        </div>
        <h4 className={`${compact ? 'text-sm' : 'text-lg'} font-black text-slate-800 mb-1 tracking-tight`}>{pond.name}</h4>
        
        <div className={`grid ${compact ? 'grid-cols-1' : 'grid-cols-2'} gap-3 py-4 border-t border-slate-50`}>
          <div>
            <p className="text-[9px] text-slate-400 uppercase font-black tracking-wider">Area</p>
            <p className="text-xs font-bold text-slate-700">{pond.areaKattha}K / {pond.areaSqM}m²</p>
          </div>
          <div>
            <p className="text-[9px] text-slate-400 uppercase font-black tracking-wider">Source/Depth</p>
            <p className="text-xs font-bold text-slate-700 truncate">{pond.waterSource} / {pond.avgDepth}m</p>
          </div>
        </div>
      </div>
    );
  };

  const renderGroupSection = (group: Group) => {
    const assignedPonds = ponds.filter(p => group.assignedIds.includes(p.id));
    const groupCost = assignedPonds.reduce((sum, p) => sum + calculateEntityExpenses(p.id, expenses, sessions), 0);
    const groupSale = assignedPonds.reduce((sum, p) => sum + calculateEntitySales(p.id, sales, sessions), 0);
    const groupProfit = groupSale - groupCost;

    return (
      <div key={group.id} className="space-y-4">
        <div className="bg-slate-900 text-white p-6 rounded-[2.5rem] relative overflow-hidden shadow-xl shadow-slate-900/10">
          <div className="flex justify-between items-center mb-6">
            <div>
              <p className="text-[10px] font-black uppercase tracking-widest text-blue-400 mb-1">Aquaculture Cluster</p>
              <div className="flex items-center gap-4">
                <h4 className="text-2xl font-black tracking-tight">{group.name}</h4>
                <div className="flex gap-2">
                  <button onClick={() => { setSaleTarget({id: group.id, name: group.name, type: 'GROUP'}); setIsSaleModalOpen(true); }} className="w-8 h-8 rounded-full bg-blue-500/20 text-blue-400 hover:bg-blue-500 hover:text-white transition-all flex items-center justify-center text-[10px]" title="Post Cluster Sale"><i className="fa-solid fa-cart-shopping"></i></button>
                  <button 
                    onClick={() => { setEditingGroup(group); setIsGroupModalOpen(true); }}
                    className="w-8 h-8 rounded-full bg-white/10 text-white/60 hover:bg-blue-500 hover:text-white transition-all flex items-center justify-center text-[10px]"
                  >
                    <i className="fa-solid fa-pen"></i>
                  </button>
                  {canDeleteMasterData() && (
                    <button 
                      onClick={() => confirm('Delete cluster?') && deleteGroup(group.id)}
                      className="w-8 h-8 rounded-full bg-white/10 text-white/60 hover:bg-rose-500 hover:text-white transition-all flex items-center justify-center text-[10px]"
                    >
                      <i className="fa-solid fa-trash-can"></i>
                    </button>
                  )}
                </div>
              </div>
            </div>
            <div className={`px-4 py-2 rounded-2xl text-right border ${groupProfit >= 0 ? 'border-emerald-500/30' : 'border-rose-500/30'}`}>
              <p className="text-[9px] text-slate-400 font-black uppercase">Aggregate Profit</p>
              <p className={`text-lg font-black ${groupProfit >= 0 ? 'text-emerald-400' : 'text-rose-400'}`}>Rs {groupProfit.toLocaleString()}</p>
            </div>
          </div>
          <div className="flex items-center gap-6 text-[10px] font-black text-slate-500 uppercase tracking-widest">
            <span><i className="fa-solid fa-water text-blue-500 mr-2"></i>{assignedPonds.length} Water Assets</span>
            <span className="truncate max-w-xs italic"><i className="fa-solid fa-info-circle text-blue-500 mr-2"></i>{group.notes || 'No notes'}</span>
          </div>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4 pl-4 border-l-4 border-blue-100">
          {assignedPonds.length === 0 ? (
            <div className="col-span-full py-8 text-center text-slate-300 font-black uppercase tracking-widest text-[10px]">No ponds in this group</div>
          ) : assignedPonds.map(pond => renderPondCard(pond, true))}
        </div>
      </div>
    );
  };

  return (
    <div className="space-y-8 animate-in fade-in duration-500 pb-12">
      {isPondModalOpen && (
        <div className="fixed inset-0 z-[100] flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-sm">
          <div className="bg-white w-full max-w-xl rounded-[2.5rem] shadow-2xl p-8 space-y-6">
            <h4 className="text-xl font-black text-slate-900 uppercase">{editingPond ? 'Edit Pond' : 'New Pond'}</h4>
            <form onSubmit={handlePondSubmit} className="space-y-4">
              <div className="grid grid-cols-2 gap-4">
                <input name="code" defaultValue={editingPond?.code} required placeholder="Code" className="w-full bg-slate-50 border-2 border-slate-100 p-4 rounded-2xl text-sm font-bold" />
                <input name="name" defaultValue={editingPond?.name} required placeholder="Name" className="w-full bg-slate-50 border-2 border-slate-100 p-4 rounded-2xl text-sm font-bold" />
              </div>
              <input name="location" defaultValue={editingPond?.location} required placeholder="Location" className="w-full bg-slate-50 border-2 border-slate-100 p-4 rounded-2xl text-sm font-bold" />
              <div className="grid grid-cols-2 gap-4">
                <input name="areaKattha" type="number" defaultValue={editingPond?.areaKattha} required placeholder="Kattha" className="w-full bg-slate-50 border-2 border-slate-100 p-4 rounded-2xl text-sm font-bold" />
                <input name="areaSqM" type="number" defaultValue={editingPond?.areaSqM} required placeholder="Sq Meters" className="w-full bg-slate-50 border-2 border-slate-100 p-4 rounded-2xl text-sm font-bold" />
              </div>
              <div className="grid grid-cols-2 gap-4">
                <select name="waterSource" defaultValue={editingPond?.waterSource} className="w-full bg-slate-50 border-2 border-slate-100 p-4 rounded-2xl text-sm font-bold">
                  <option value="Borewell">Borewell</option>
                  <option value="Canal">Canal</option>
                  <option value="River">River</option>
                </select>
                <input name="avgDepth" type="number" step="0.1" defaultValue={editingPond?.avgDepth} required placeholder="Avg Depth (m)" className="w-full bg-slate-50 border-2 border-slate-100 p-4 rounded-2xl text-sm font-bold" />
              </div>
              <button type="submit" className="w-full bg-slate-900 text-white py-4 rounded-2xl font-black uppercase">Confirm</button>
              <button type="button" onClick={() => setIsPondModalOpen(false)} className="w-full text-slate-400 font-black uppercase text-xs">Cancel</button>
            </form>
          </div>
        </div>
      )}

      {isSaleModalOpen && saleTarget && (
        <div className="fixed inset-0 z-[200] flex items-center justify-center p-4 bg-slate-950/80 backdrop-blur-md">
          <div className="bg-white w-full max-w-xl rounded-[4rem] shadow-2xl p-12 space-y-10 animate-in zoom-in-95 duration-300 overflow-y-auto max-h-[90vh]">
            <div className="flex justify-between items-start border-b border-slate-100 pb-8">
               <div>
                  <h4 className="text-3xl font-black text-blue-600 uppercase italic tracking-tighter">Aquaculture Sale</h4>
                  <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest mt-2 italic">Linking Sale to {saleTarget.type}: {saleTarget.name}</p>
               </div>
               <button onClick={() => { setIsSaleModalOpen(false); setSaleTarget(null); }} className="w-14 h-14 rounded-2xl bg-slate-50 flex items-center justify-center text-slate-400 hover:text-rose-500 transition-all shadow-sm"><i className="fa-solid fa-xmark text-xl"></i></button>
            </div>
            <form onSubmit={handleSaleSubmit} className="space-y-6">
                <div className="grid grid-cols-2 gap-6">
                  <div className="space-y-1">
                    <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest ml-6 italic">Fish Species</label>
                    <input name="variety" required placeholder="E.G. CARP" className="w-full bg-slate-50 border-2 border-slate-100 p-5 rounded-[1.8rem] text-xs font-black uppercase outline-none focus:border-blue-600 transition-all" />
                  </div>
                  <div className="space-y-1">
                    <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest ml-6 italic">Wholesale Buyer</label>
                    <input name="buyer" required placeholder="MARKET AGENT" className="w-full bg-slate-50 border-2 border-slate-100 p-5 rounded-[1.8rem] text-xs font-black uppercase outline-none focus:border-blue-600 transition-all" />
                  </div>
                </div>
                <div className="grid grid-cols-2 gap-6">
                  <div className="space-y-1">
                    <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest ml-6 italic">Harvest Weight (KG)</label>
                    <input name="quantity" type="number" step="0.1" required placeholder="0.0" className="w-full bg-slate-50 border-2 border-slate-100 p-5 rounded-[1.8rem] text-sm font-black font-mono focus:border-blue-600 outline-none" />
                  </div>
                  <div className="space-y-1">
                    <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest ml-6 italic">Price Per KG (RS)</label>
                    <input name="rate" type="number" step="0.1" required placeholder="0.0" className="w-full bg-slate-50 border-2 border-slate-100 p-5 rounded-[1.8rem] text-sm font-black font-mono focus:border-blue-600 outline-none" />
                  </div>
                </div>
                <div className="space-y-1">
                  <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest ml-6 italic">Registry Link</label>
                  <select name="partyId" className="w-full bg-slate-50 border-2 border-slate-100 p-5 rounded-[1.8rem] text-xs font-black uppercase appearance-none outline-none focus:border-blue-600 transition-all">
                    <option value="">General Buyer...</option>
                    {parties.filter(p => p.type !== 'VENDOR').map(p => <option key={p.id} value={p.id}>{p.name}</option>)}
                  </select>
                </div>
                <input name="date" type="date" required defaultValue={new Date().toISOString().split('T')[0]} className="w-full bg-slate-50 border-2 border-slate-100 p-5 rounded-[1.8rem] text-xs font-black font-mono outline-none" />
                <button type="submit" className="w-full bg-blue-600 text-white py-6 rounded-3xl font-black uppercase tracking-[0.2em] shadow-2xl hover:bg-slate-950 transition-all italic active:scale-95">Authorize Credit Statement</button>
            </form>
          </div>
        </div>
      )}

      {isGroupModalOpen && (
        <div className="fixed inset-0 z-[100] flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-sm">
          <div className="bg-white w-full max-w-2xl rounded-[2.5rem] shadow-2xl p-8 space-y-6">
            <h4 className="text-xl font-black text-slate-900 uppercase">{editingGroup ? 'Edit Cluster' : 'New Cluster'}</h4>
            <form onSubmit={handleGroupSubmit} className="space-y-6">
              <input name="name" defaultValue={editingGroup?.name} required placeholder="Cluster Title" className="w-full bg-slate-50 border-2 border-slate-100 p-4 rounded-2xl text-sm font-bold" />
              <textarea name="notes" defaultValue={editingGroup?.notes} placeholder="Notes..." className="w-full bg-slate-50 border-2 border-slate-100 p-4 rounded-2xl text-sm font-bold h-24 resize-none"></textarea>
              <div className="space-y-1">
                <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest ml-1">Assign Ponds</label>
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-2 mt-2 max-h-48 overflow-y-auto pr-2 custom-scrollbar">
                  {ponds.map(p => (
                    <label key={p.id} className="flex items-center gap-2 p-3 bg-slate-50 rounded-xl cursor-pointer border-2 border-transparent has-[:checked]:border-blue-500 has-[:checked]:bg-blue-50">
                      <input type="checkbox" name="assignedIds" value={p.id} defaultChecked={editingGroup?.assignedIds.includes(p.id)} className="hidden" />
                      <div className="flex flex-col">
                        <span className="text-[10px] font-black text-slate-900 leading-tight">{p.code}</span>
                        <span className="text-[9px] text-slate-400 font-bold truncate">{p.name}</span>
                      </div>
                    </label>
                  ))}
                </div>
              </div>
              <button type="submit" className="w-full bg-blue-600 text-white py-4 rounded-2xl font-black uppercase">Confirm</button>
              <button type="button" onClick={() => setIsGroupModalOpen(false)} className="w-full text-slate-400 font-black uppercase text-xs">Cancel</button>
            </form>
          </div>
        </div>
      )}

      <div className="flex justify-between items-center">
        <h3 className="text-2xl font-black text-slate-800 tracking-tight uppercase">Pond Master Database</h3>
        <div className="flex gap-2">
           <button onClick={() => { setEditingGroup(null); setIsGroupModalOpen(true); }} className="bg-slate-900 text-white px-5 py-2.5 rounded-xl text-[10px] font-black uppercase tracking-widest flex items-center gap-2 shadow-lg">
            <i className="fa-solid fa-folder-plus"></i> New Cluster
          </button>
          <button onClick={() => { setEditingPond(null); setIsPondModalOpen(true); }} className="bg-blue-600 text-white px-5 py-2.5 rounded-xl text-[10px] font-black uppercase tracking-widest flex items-center gap-2 shadow-lg">
            <i className="fa-solid fa-plus-circle"></i> Register Pond
          </button>
        </div>
      </div>

      <div className="flex bg-slate-200/50 p-1 rounded-2xl w-fit">
        <button onClick={() => setViewMode('groups')} className={`px-6 py-2 rounded-xl text-[10px] font-black uppercase transition-all ${viewMode === 'groups' ? 'bg-white shadow-md text-blue-600' : 'text-slate-500'}`}>Groups</button>
        <button onClick={() => setViewMode('individual')} className={`px-6 py-2 rounded-xl text-[10px] font-black uppercase transition-all ${viewMode === 'individual' ? 'bg-white shadow-md text-blue-600' : 'text-slate-500'}`}>All Units</button>
      </div>

      <div className="space-y-12">
        {viewMode === 'groups' ? pondGroups.map(renderGroupSection) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
            {ponds.map(pond => renderPondCard(pond))}
          </div>
        )}
      </div>
    </div>
  );
};

export default PondManagement;
