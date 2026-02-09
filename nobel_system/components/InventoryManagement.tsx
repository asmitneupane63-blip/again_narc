
import React, { useState, useMemo } from 'react';
import { useFarm } from '../context/FarmContext';
import { InventoryItem } from '../types';
import * as XLSX from 'xlsx';

const InventoryManagement: React.FC = () => {
  const { inventory, expenses, tasks, feedRecords, plots, ponds, sessions, addInventoryItem, updateInventoryItem, deleteInventoryItem, canDeleteOpsData } = useFarm();
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingItem, setEditingItem] = useState<InventoryItem | null>(null);
  const [searchTerm, setSearchTerm] = useState('');
  const [filterCategory, setFilterCategory] = useState<string>('ALL');
  const [selectedStatementItem, setSelectedStatementItem] = useState<InventoryItem | null>(null);

  const filteredInventory = useMemo(() => {
    return inventory.filter(item => {
      const matchesSearch = item.name.toLowerCase().includes(searchTerm.toLowerCase());
      const matchesCategory = filterCategory === 'ALL' || item.category === filterCategory;
      return matchesSearch && matchesCategory;
    });
  }, [inventory, searchTerm, filterCategory]);

  const getProductStatement = (itemId: string) => {
    const item = inventory.find(i => i.id === itemId);
    if (!item) return [];

    const ins = expenses.filter(e => e.inventoryItemId === itemId).map(e => ({
      date: e.date, type: 'PURCHASE', qty: e.quantity || 0, ref: e.remarks || 'Stock Restock', target: 'Warehouse Main', flow: 'IN'
    }));

    const taskOuts = tasks.filter(t => t.consumption?.itemId === itemId).map(t => {
      const asset = plots.find(p => p.id === t.targetId) || ponds.find(p => p.id === t.targetId);
      return { date: t.startDate, type: 'WORK USE', qty: t.consumption?.quantity || 0, ref: t.name, target: asset?.name || 'Asset Site', flow: 'OUT' };
    });

    const feedOuts = feedRecords.filter(f => f.inventoryItemId === itemId).map(f => {
      const sess = sessions.find(s => s.id === f.sessionId);
      const pond = ponds.find(p => p.id === sess?.targetId);
      return { date: f.date, type: 'FEEDING', qty: f.quantity, ref: f.feedType, target: pond?.name || 'Aqua Block', flow: 'OUT' };
    });

    return [...ins, ...taskOuts, ...feedOuts].sort((a, b) => b.date.localeCompare(a.date));
  };

  const exportAuditLog = () => {
    if (!selectedStatementItem) return;
    const logs = getProductStatement(selectedStatementItem.id);
    const worksheet = XLSX.utils.json_to_sheet(logs.map(l => ({
      Date: l.date,
      Operation: l.type,
      Description: l.ref,
      Destination: l.target,
      Direction: l.flow,
      Quantity: l.qty,
      Unit: selectedStatementItem.unit
    })));
    const workbook = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(workbook, worksheet, "Audit_Log");
    XLSX.writeFile(workbook, `Audit_${selectedStatementItem.name.replace(/\s+/g, '_')}.xlsx`);
  };

  const handleSave = (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const formData = new FormData(e.currentTarget);
    const itemData: InventoryItem = {
      id: editingItem?.id || `inv-${Date.now()}`,
      name: formData.get('name') as string,
      category: formData.get('category') as any,
      quantity: Number(formData.get('quantity')),
      unit: formData.get('unit') as string,
      minThreshold: Number(formData.get('minThreshold')),
      lastRestocked: formData.get('lastRestocked') as string,
      location: formData.get('location') as string,
    };
    if (editingItem) updateInventoryItem(itemData); else addInventoryItem(itemData);
    setIsModalOpen(false); setEditingItem(null);
  };

  const handleDelete = (id: string) => {
    if (confirm('Permanently remove this item from inventory? This will break linked operation statements.')) {
      deleteInventoryItem(id);
    }
  };

  return (
    <div className="space-y-10 animate-in fade-in duration-700 pb-20">
      <div className="bg-slate-950 rounded-[3.5rem] p-12 text-white shadow-2xl relative overflow-hidden">
        <div className="relative z-10 flex flex-col md:flex-row justify-between items-center gap-10">
          <div>
            <h1 className="text-5xl font-black tracking-tighter uppercase italic leading-none">Resource Warehouse</h1>
            <p className="text-slate-500 text-[10px] font-black uppercase tracking-[0.4em] mt-4">Master Asset & Consumable Control Terminal</p>
          </div>
          <button 
            onClick={() => { setEditingItem(null); setIsModalOpen(true); }}
            className="bg-emerald-500 hover:bg-emerald-600 text-white px-10 py-5 rounded-[2rem] font-black uppercase text-[11px] tracking-widest shadow-2xl shadow-emerald-500/20 transition-all active:scale-95 italic"
          >
            Launch Item Entry
          </button>
        </div>
        <div className="absolute right-0 top-0 w-96 h-96 bg-blue-600/10 blur-[150px] rounded-full translate-x-1/2 -translate-y-1/2"></div>
      </div>

      <div className="flex flex-col lg:flex-row gap-6 items-center justify-between">
        <div className="relative w-full lg:w-[450px]">
          <i className="fa-solid fa-magnifying-glass absolute left-6 top-1/2 -translate-y-1/2 text-slate-300"></i>
          <input 
            type="text" placeholder="Trace item by identity..." value={searchTerm} onChange={(e) => setSearchTerm(e.target.value)}
            className="w-full bg-white border-2 border-slate-100 p-5 pl-14 rounded-[2rem] text-sm font-black uppercase shadow-sm outline-none focus:border-emerald-500 transition-all"
          />
        </div>
        <div className="flex bg-slate-200/50 p-1.5 rounded-[2rem] border border-slate-200 overflow-x-auto custom-scrollbar whitespace-nowrap">
          {['ALL', 'Equipment', 'Feed', 'Seed', 'Fertilizer'].map(cat => (
            <button 
              key={cat} onClick={() => setFilterCategory(cat.toUpperCase() === 'ALL' ? 'ALL' : cat)}
              className={`px-8 py-3.5 rounded-[1.5rem] text-[10px] font-black uppercase transition-all ${filterCategory === cat ? 'bg-white shadow-xl text-emerald-600' : 'text-slate-500 hover:text-slate-900'}`}
            >
              {cat}
            </button>
          ))}
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-8">
        {filteredInventory.map(item => {
          const isLow = item.quantity <= item.minThreshold;
          return (
            <div key={item.id} className="bg-white rounded-[3.5rem] p-10 border-2 border-slate-100 shadow-sm hover:border-emerald-200 transition-all group relative">
              <div className="flex justify-between items-start mb-8">
                <div className={`w-16 h-16 rounded-[1.8rem] flex items-center justify-center text-2xl ${isLow ? 'bg-rose-50 text-rose-500' : 'bg-slate-50 text-slate-800'}`}>
                  <i className={`fa-solid ${item.category === 'Equipment' ? 'fa-bolt' : 'fa-box'}`}></i>
                </div>
                <div className="flex gap-2 opacity-0 group-hover:opacity-100 transition-opacity">
                  <button onClick={() => setSelectedStatementItem(item)} className="w-10 h-10 rounded-2xl bg-slate-50 text-slate-400 hover:bg-blue-600 hover:text-white transition-all flex items-center justify-center"><i className="fa-solid fa-list-ul text-xs"></i></button>
                  <button onClick={() => { setEditingItem(item); setIsModalOpen(true); }} className="w-10 h-10 rounded-2xl bg-slate-50 text-slate-400 hover:bg-emerald-600 hover:text-white transition-all flex items-center justify-center"><i className="fa-solid fa-pen text-xs"></i></button>
                  {canDeleteOpsData() && (
                    <button onClick={() => handleDelete(item.id)} className="w-10 h-10 rounded-2xl bg-slate-50 text-slate-400 hover:bg-rose-500 hover:text-white transition-all flex items-center justify-center"><i className="fa-solid fa-trash-can text-xs"></i></button>
                  )}
                </div>
              </div>
              
              <div className="space-y-1 mb-8">
                <p className="text-[10px] font-black text-slate-400 uppercase tracking-[0.2em]">{item.category}</p>
                <h4 className="text-2xl font-black text-slate-900 tracking-tighter uppercase italic truncate">{item.name}</h4>
                <p className="text-[10px] font-black text-slate-400 uppercase flex items-center gap-2"><i className="fa-solid fa-location-dot text-emerald-500"></i> {item.location}</p>
              </div>

              <div className="grid grid-cols-2 gap-6 pt-8 border-t border-slate-50">
                <div>
                  <p className="text-[9px] font-black text-slate-400 uppercase mb-2 italic">Book Balance</p>
                  <p className={`text-3xl font-black font-mono ${isLow ? 'text-rose-500' : 'text-slate-900'}`}>{item.quantity}<span className="text-xs ml-1 uppercase">{item.unit}</span></p>
                </div>
                <div className="text-right">
                  <p className="text-[9px] font-black text-slate-400 uppercase mb-2 italic">Threshold</p>
                  <p className="text-lg font-black font-mono text-slate-500">{item.minThreshold}</p>
                </div>
              </div>
            </div>
          );
        })}
      </div>

      {selectedStatementItem && (
        <div className="fixed inset-0 z-[120] flex items-center justify-center p-4 bg-slate-950/90 backdrop-blur-xl">
           <div className="bg-white w-full max-w-5xl rounded-[4rem] shadow-2xl flex flex-col max-h-[85vh] overflow-hidden animate-in slide-in-from-bottom-10 duration-500">
              <div className="p-12 border-b border-slate-100 flex justify-between items-center bg-slate-50/50">
                 <div>
                    <span className="text-[11px] font-black text-blue-600 uppercase tracking-[0.4em]">Audit Statement</span>
                    <h3 className="text-4xl font-black text-slate-950 tracking-tighter uppercase italic mt-2">{selectedStatementItem.name}</h3>
                 </div>
                 <div className="flex gap-4 items-center">
                    <button onClick={exportAuditLog} className="bg-emerald-600 text-white px-8 py-4 rounded-2xl font-black uppercase text-[10px] tracking-widest shadow-xl flex items-center gap-2 hover:bg-slate-900 transition-all italic">
                       <i className="fa-solid fa-file-excel"></i> Export Log
                    </button>
                    <button onClick={() => setSelectedStatementItem(null)} className="w-16 h-16 rounded-[2rem] bg-white border border-slate-200 flex items-center justify-center text-slate-400 hover:text-rose-500 transition-all shadow-sm">
                       <i className="fa-solid fa-xmark text-2xl"></i>
                    </button>
                 </div>
              </div>
              <div className="flex-1 overflow-y-auto p-12 custom-scrollbar">
                 <table className="w-full text-left">
                    <thead>
                       <tr className="text-[10px] font-black text-slate-400 uppercase tracking-widest border-b border-slate-100">
                          <th className="pb-8">Timestamp</th>
                          <th className="pb-8">Operation Type</th>
                          <th className="pb-8">Particulars</th>
                          <th className="pb-8">Dest / Link</th>
                          <th className="pb-8 text-right">Adjustment ({selectedStatementItem.unit})</th>
                       </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-50 font-medium">
                       {getProductStatement(selectedStatementItem.id).map((row, idx) => (
                         <tr key={idx} className="hover:bg-slate-50 transition-colors group">
                            <td className="py-8 text-[11px] font-black text-slate-500 font-mono italic">{row.date}</td>
                            <td className="py-8"><span className={`text-[10px] font-black uppercase px-3 py-1.5 rounded-xl border ${row.flow === 'IN' ? 'bg-emerald-50 text-emerald-600 border-emerald-100' : 'bg-rose-50 text-rose-600 border-rose-100'}`}>{row.type}</span></td>
                            <td className="py-8 text-xs font-black text-slate-800 uppercase tracking-tight italic">{row.ref}</td>
                            <td className="py-8 text-xs font-black text-slate-400 uppercase italic tracking-widest">{row.target}</td>
                            <td className={`py-8 text-right font-black text-lg font-mono ${row.flow === 'IN' ? 'text-emerald-600' : 'text-rose-600'}`}>{row.flow === 'IN' ? '+' : '-'}{row.qty}</td>
                         </tr>
                       ))}
                    </tbody>
                 </table>
              </div>
              <div className="p-10 bg-slate-950 text-white rounded-b-[4rem] flex justify-between items-center px-16">
                 <div className="flex gap-16">
                    <div><p className="text-[10px] font-black text-slate-500 uppercase mb-1 italic tracking-widest">Aggregate Inflow</p><p className="text-2xl font-black text-emerald-400 font-mono">+{getProductStatement(selectedStatementItem.id).filter(r=>r.flow==='IN').reduce((a,b)=>a+b.qty,0)}</p></div>
                    <div><p className="text-[10px] font-black text-slate-500 uppercase mb-1 italic tracking-widest">Aggregate Outflow</p><p className="text-2xl font-black text-rose-400 font-mono">-{getProductStatement(selectedStatementItem.id).filter(r=>r.flow==='OUT').reduce((a,b)=>a+b.qty,0)}</p></div>
                 </div>
                 <div className="text-right">
                    <p className="text-[10px] font-black text-slate-500 uppercase mb-1 italic tracking-widest">Current Book Val</p>
                    <p className="text-4xl font-black text-white font-mono italic">{selectedStatementItem.quantity} {selectedStatementItem.unit}</p>
                 </div>
              </div>
           </div>
        </div>
      )}
      
      {isModalOpen && (
        <div className="fixed inset-0 z-[100] flex items-center justify-center p-4 bg-slate-950/80 backdrop-blur-md">
          <div className="bg-white w-full max-w-xl rounded-[3rem] shadow-2xl p-12 space-y-10 animate-in zoom-in-95 duration-300 overflow-y-auto max-h-[90vh]">
            <div className="flex justify-between items-start">
               <div><h4 className="text-2xl font-black text-slate-900 uppercase italic tracking-tighter">{editingItem ? 'Modify Item' : 'New Stock Entry'}</h4><p className="text-[10px] font-black text-slate-400 uppercase tracking-widest mt-1">Register Material in Warehouse</p></div>
               <button onClick={() => setIsModalOpen(false)} className="text-slate-400 hover:text-rose-500 transition-colors"><i className="fa-solid fa-xmark text-xl"></i></button>
            </div>
            <form onSubmit={handleSave} className="space-y-6">
              <div className="space-y-4">
                <input name="name" required defaultValue={editingItem?.name} placeholder="ITEM IDENTITY..." className="w-full bg-slate-50 border-2 border-slate-100 p-5 rounded-2xl text-sm font-black uppercase outline-none focus:border-slate-950" />
                <div className="grid grid-cols-2 gap-4">
                   <select name="category" required defaultValue={editingItem?.category || 'Consumable'} className="w-full bg-slate-50 border-2 border-slate-100 p-5 rounded-2xl text-[11px] font-black uppercase appearance-none outline-none">
                      <option value="Feed">Feed</option>
                      <option value="Seed">Seed</option>
                      <option value="Fertilizer">Fertilizer</option>
                      <option value="Medicine">Medicine</option>
                      <option value="Equipment">Equipment</option>
                      <option value="Consumable">Other Consumable</option>
                   </select>
                   <input name="unit" required defaultValue={editingItem?.unit || 'kg'} placeholder="UNIT (KG/UNIT)" className="w-full bg-slate-50 border-2 border-slate-100 p-5 rounded-2xl text-sm font-black uppercase outline-none" />
                </div>
                <div className="grid grid-cols-2 gap-4">
                   <input name="quantity" type="number" step="0.1" required defaultValue={editingItem?.quantity || 0} placeholder="INITIAL QTY" className="w-full bg-slate-50 border-2 border-slate-100 p-5 rounded-2xl text-sm font-black font-mono focus:border-slate-950" />
                   <input name="minThreshold" type="number" step="0.1" required defaultValue={editingItem?.minThreshold || 10} placeholder="MIN THRESHOLD" className="w-full bg-slate-50 border-2 border-slate-100 p-5 rounded-2xl text-sm font-black font-mono focus:border-slate-950" />
                </div>
                <input name="location" required defaultValue={editingItem?.location} placeholder="STORAGE LOCATION..." className="w-full bg-slate-50 border-2 border-slate-100 p-5 rounded-2xl text-sm font-black uppercase outline-none" />
                <input name="lastRestocked" type="date" required defaultValue={editingItem?.lastRestocked || new Date().toISOString().split('T')[0]} className="w-full bg-slate-50 border-2 border-slate-100 p-5 rounded-2xl text-xs font-black font-mono outline-none" />
              </div>
              <button type="submit" className="w-full bg-slate-950 text-white py-6 rounded-2xl font-black uppercase tracking-[0.2em] shadow-2xl hover:bg-emerald-600 transition-all italic active:scale-95">Commit to Registry</button>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};

export default InventoryManagement;
