
import React, { useState, useMemo, useEffect } from 'react';
import { useFarm } from '../context/FarmContext';
import { Party, Expense, Sale, SessionStatus } from '../types';
import * as XLSX from 'xlsx';

const PartyAccounts: React.FC = () => {
  const { 
    parties, expenses, sales, plots, ponds, groups, sessions, inventory,
    addParty, updateParty, deleteParty, addExpense, updateExpense, deleteExpense, addSale, updateSale, deleteSale,
    canDeleteMasterData, canDeleteOpsData
  } = useFarm();

  const [selectedPartyId, setSelectedPartyId] = useState<string | null>(null);
  const [isPartyModalOpen, setIsPartyModalOpen] = useState(false);
  const [editingParty, setEditingParty] = useState<Party | null>(null);
  const [isTransactionModalOpen, setIsTransactionModalOpen] = useState(false);
  const [txType, setTxType] = useState<'DEBIT' | 'CREDIT'>('DEBIT');
  const [editingTx, setEditingTx] = useState<any>(null);
  
  const [isDirty, setIsDirty] = useState(false);

  useEffect(() => {
    const handleBeforeUnload = (e: BeforeUnloadEvent) => {
      if (isDirty) {
        e.preventDefault();
        e.returnValue = '';
      }
    };
    window.addEventListener('beforeunload', handleBeforeUnload);
    return () => window.removeEventListener('beforeunload', handleBeforeUnload);
  }, [isDirty]);

  const selectedParty = useMemo(() => parties.find(p => p.id === selectedPartyId), [parties, selectedPartyId]);

  const partyTransactions = useMemo(() => {
    if (!selectedPartyId) return [];
    
    const pExpenses = expenses.filter(e => e.partyId === selectedPartyId).map(e => ({
      ...e,
      type: 'DEBIT' as const,
      label: e.category,
      total: e.amount
    }));

    const pSales = sales.filter(s => s.partyId === selectedPartyId).map(s => ({
      ...s,
      type: 'CREDIT' as const,
      label: `Sale: ${s.variety}`,
      total: s.total
    }));

    return [...pExpenses, ...pSales].sort((a, b) => b.date.localeCompare(a.date));
  }, [selectedPartyId, expenses, sales]);

  const partyBalance = useMemo(() => {
    return partyTransactions.reduce((sum, tx) => tx.type === 'CREDIT' ? sum + tx.total : sum - tx.total, 0);
  }, [partyTransactions]);

  const exportToExcel = () => {
    if (!selectedParty) return;
    // Fix: cast tx to any because the union of Expense and Sale derivatives lacks shared category/remarks properties
    const worksheet = XLSX.utils.json_to_sheet(partyTransactions.map((tx: any) => ({
      Date: tx.date,
      Description: tx.label,
      Category: tx.category || 'Sale',
      Type: tx.type,
      Amount: tx.total,
      Remarks: tx.remarks || ''
    })));
    const workbook = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(workbook, worksheet, "Party_Statement");
    XLSX.writeFile(workbook, `Statement_${selectedParty.name.replace(/\s+/g, '_')}.xlsx`);
  };

  const handlePartySave = (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const formData = new FormData(e.currentTarget);
    const data: Party = {
      id: editingParty?.id || `party-${Date.now()}`,
      name: formData.get('name') as string,
      type: formData.get('type') as any,
      contact: formData.get('contact') as string,
      address: formData.get('address') as string,
    };
    if (editingParty) updateParty(data);
    else addParty(data);
    setIsPartyModalOpen(false);
    setIsDirty(false);
  };

  const handleTransactionSave = (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (!selectedPartyId) return;

    const formData = new FormData(e.currentTarget);
    const assetId = formData.get('assetId') as string;
    
    const activeSession = sessions.find(s => s.targetId === assetId && s.status === SessionStatus.RUNNING);

    if (txType === 'DEBIT') {
      const exp: Expense = {
        id: editingTx?.id || `ex-${Date.now()}`,
        date: formData.get('date') as string,
        category: formData.get('category') as any,
        amount: Number(formData.get('amount')),
        quantity: Number(formData.get('quantity')),
        unit: formData.get('unit') as string,
        location: formData.get('location') as string,
        remarks: formData.get('remarks') as string,
        partyId: selectedPartyId,
        inventoryItemId: formData.get('inventoryItemId') as string || undefined,
        linkedId: editingTx?.linkedId || activeSession?.id || assetId,
      };
      if (editingTx) updateExpense(exp);
      else addExpense(exp);
    } else {
      const sale: Sale = {
        id: editingTx?.id || `s-${Date.now()}`,
        date: formData.get('date') as string,
        type: (formData.get('type') as any) || 'Fish', 
        variety: formData.get('variety') as string,
        quantity: Number(formData.get('quantity')),
        rate: Number(formData.get('rate')),
        total: Number(formData.get('quantity')) * Number(formData.get('rate')),
        buyer: selectedParty?.name || 'Party',
        partyId: selectedPartyId,
        sessionId: editingTx?.sessionId || activeSession?.id || assetId,
      };
      if (editingTx) updateSale(sale);
      else addSale(sale);
    }
    setIsTransactionModalOpen(false);
    setEditingTx(null);
    setIsDirty(false);
  };

  const handleEditTx = (tx: any) => {
    setTxType(tx.type);
    setEditingTx(tx);
    setIsTransactionModalOpen(true);
    setIsDirty(false);
  };

  const handleDeleteTx = (tx: any) => {
    if (!confirm('Are you sure you want to delete this transaction from the statement?')) return;
    if (tx.type === 'DEBIT') deleteExpense(tx.id);
    else deleteSale(tx.id);
  };

  const handleDeleteParty = () => {
    if (!selectedPartyId) return;
    if (partyTransactions.length > 0) {
      alert("Cannot delete party with existing transaction history. Clear history first.");
      return;
    }
    if (confirm(`Permanently remove ${selectedParty?.name} from identity registry?`)) {
      deleteParty(selectedPartyId);
      setSelectedPartyId(null);
    }
  };

  return (
    <div className="space-y-8 animate-in fade-in duration-500">
      <div className="bg-slate-900 rounded-[3rem] p-10 text-white shadow-2xl relative overflow-hidden">
        <div className="relative z-10 flex flex-col md:flex-row justify-between items-center gap-10">
          <div>
            <h1 className="text-4xl font-black tracking-tighter uppercase leading-none">Party Account System</h1>
            <p className="text-slate-500 text-xs font-black uppercase tracking-[0.2em] mt-3">Vendor & Buyer Ledger Management</p>
          </div>
          <button 
            onClick={() => { setEditingParty(null); setIsPartyModalOpen(true); setIsDirty(false); }}
            className="bg-emerald-500 hover:bg-emerald-600 text-white px-8 py-4 rounded-2xl font-black uppercase text-[10px] tracking-widest shadow-xl transition-all active:scale-95 italic"
          >
            <i className="fa-solid fa-user-plus mr-2"></i> Register New Party
          </button>
        </div>
        <div className="absolute top-0 right-0 w-96 h-96 bg-blue-500/10 blur-[120px] rounded-full"></div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-4 gap-8">
        <div className="lg:col-span-1 space-y-4">
          <div className="bg-white rounded-[2rem] border border-slate-200 shadow-sm overflow-hidden flex flex-col h-[600px]">
            <div className="p-6 border-b border-slate-100 bg-slate-50/50">
              <h4 className="text-[10px] font-black text-slate-500 uppercase tracking-widest">Party Directory</h4>
            </div>
            <div className="flex-1 overflow-y-auto p-4 space-y-2 custom-scrollbar">
              {parties.map(p => (
                <button
                  key={p.id}
                  onClick={() => setSelectedPartyId(p.id)}
                  className={`w-full text-left p-4 rounded-2xl border-2 transition-all flex justify-between items-center ${
                    selectedPartyId === p.id ? 'bg-slate-900 border-slate-900 text-white shadow-xl scale-[1.02]' : 'bg-white border-slate-50 hover:border-slate-200'
                  }`}
                >
                  <div>
                    <h5 className="font-black text-sm tracking-tight truncate">{p.name}</h5>
                    <p className={`text-[9px] font-black uppercase ${selectedPartyId === p.id ? 'text-slate-400' : 'text-slate-400'}`}>{p.type}</p>
                  </div>
                  <i className="fa-solid fa-chevron-right text-[10px]"></i>
                </button>
              ))}
            </div>
          </div>
        </div>

        <div className="lg:col-span-3">
          {selectedParty ? (
            <div className="space-y-6">
              <div className="bg-white p-8 rounded-[2.5rem] border border-slate-200 shadow-sm">
                <div className="flex justify-between items-start mb-8">
                  <div>
                    <div className="flex items-center gap-2 mb-2">
                      <span className="text-[10px] font-black text-emerald-600 uppercase tracking-widest bg-emerald-50 px-3 py-1 rounded-full">{selectedParty.type}</span>
                      {canDeleteMasterData() && (
                        <button onClick={handleDeleteParty} className="text-rose-400 hover:text-rose-600 p-1 transition-colors"><i className="fa-solid fa-trash-can text-xs"></i></button>
                      )}
                    </div>
                    <h3 className="text-3xl font-black text-slate-900 tracking-tighter uppercase leading-none">{selectedParty.name}</h3>
                    <p className="text-[10px] text-slate-400 font-black mt-2 uppercase tracking-widest italic"><i className="fa-solid fa-location-dot mr-2 text-emerald-500"></i> {selectedParty.address || 'Address unlisted'} • <i className="fa-solid fa-phone ml-2 mr-2 text-blue-500"></i> {selectedParty.contact}</p>
                  </div>
                  <div className="text-right">
                    <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest mb-1 italic">Statement Balance</p>
                    <p className={`text-4xl font-black italic tracking-tighter ${partyBalance >= 0 ? 'text-emerald-500' : 'text-rose-500'}`}>
                      Rs {Math.abs(partyBalance).toLocaleString()}
                      <span className="text-xs ml-2 uppercase opacity-40">{partyBalance >= 0 ? 'Cr' : 'Dr'}</span>
                    </p>
                  </div>
                </div>

                <div className="flex flex-wrap gap-4">
                  <button 
                    onClick={() => { setTxType('DEBIT'); setEditingTx(null); setIsTransactionModalOpen(true); setIsDirty(false); }}
                    className="flex-1 bg-rose-600 text-white py-5 rounded-2xl font-black uppercase text-[10px] tracking-widest hover:bg-slate-950 transition-all shadow-xl shadow-rose-900/10 italic"
                  >
                    <i className="fa-solid fa-minus-circle mr-2"></i> Log Purchase
                  </button>
                  <button 
                    onClick={() => { setTxType('CREDIT'); setEditingTx(null); setIsTransactionModalOpen(true); setIsDirty(false); }}
                    className="flex-1 bg-emerald-600 text-white py-5 rounded-2xl font-black uppercase text-[10px] tracking-widest hover:bg-slate-950 transition-all shadow-xl shadow-emerald-900/10 italic"
                  >
                    <i className="fa-solid fa-plus-circle mr-2"></i> Log Sale
                  </button>
                  <button 
                    onClick={exportToExcel}
                    className="bg-slate-950 text-white px-8 py-5 rounded-2xl font-black uppercase text-[10px] tracking-widest hover:bg-emerald-600 transition-all shadow-xl italic flex items-center gap-2"
                  >
                    <i className="fa-solid fa-file-excel"></i> Export Account
                  </button>
                </div>
              </div>

              <div className="bg-white rounded-[3rem] border border-slate-200 overflow-hidden shadow-sm">
                <table className="w-full text-left">
                  <thead className="bg-slate-50">
                    <tr className="text-[9px] font-black text-slate-400 uppercase tracking-widest">
                      <th className="px-8 py-4">Date</th>
                      <th className="px-8 py-4">Description / Linked Target</th>
                      <th className="px-8 py-4 text-right">Debit (-)</th>
                      <th className="px-8 py-4 text-right">Credit (+)</th>
                      <th className="px-8 py-4 text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {partyTransactions.length === 0 ? (
                      <tr>
                        <td colSpan={5} className="p-32 text-center text-slate-300 font-black uppercase tracking-widest text-[10px] italic">
                           <i className="fa-solid fa-cloud-sun text-5xl block mb-6 opacity-20"></i>
                           Zero transaction artifacts found for this identity
                        </td>
                      </tr>
                    ) : (
                      partyTransactions.map((tx: any) => {
                        const linkedGroup = groups.find(g => g.id === tx.linkedId || g.id === tx.sessionId);
                        const linkedIndividual = plots.find(p => p.id === tx.linkedId || p.id === tx.sessionId) || 
                                              ponds.find(p => p.id === tx.linkedId || p.id === tx.sessionId);
                        const session = sessions.find(s => s.id === tx.linkedId || s.id === tx.sessionId);
                        
                        let targetLabel = 'General Overhead';
                        if (linkedGroup) targetLabel = `Cluster: ${linkedGroup.name}`;
                        else if (linkedIndividual) targetLabel = linkedIndividual.name;
                        else if (session) {
                          const sAsset = ponds.find(p => p.id === session.targetId) || plots.find(p => p.id === session.targetId) || groups.find(g => g.id === session.targetId);
                          targetLabel = sAsset ? `Session @ ${sAsset.name}` : 'Active Session';
                        }

                        return (
                          <tr key={tx.id} className="hover:bg-slate-50 transition-colors group">
                            <td className="px-8 py-6 text-[11px] font-black text-slate-500 font-mono italic">{tx.date}</td>
                            <td className="px-8 py-6">
                              <p className="text-sm font-black text-slate-800 tracking-tight uppercase italic leading-none">{tx.label}</p>
                              <div className="flex items-center gap-2 mt-3">
                                <span className={`text-[8px] font-black px-2 py-0.5 rounded-xl border uppercase tracking-widest ${linkedGroup ? 'bg-indigo-50 text-indigo-600 border-indigo-100' : 'bg-slate-100 text-slate-500 border-slate-200'}`}>
                                  {targetLabel}
                                </span>
                                {tx.remarks && <span className="text-[9px] text-slate-400 italic font-medium ml-2">"{tx.remarks}"</span>}
                              </div>
                            </td>
                            <td className="px-8 py-6 text-right font-black text-rose-500 text-sm font-mono">
                              {tx.type === 'DEBIT' ? `Rs ${tx.total.toLocaleString()}` : '-'}
                            </td>
                            <td className="px-8 py-6 text-right font-black text-emerald-500 text-sm font-mono">
                              {tx.type === 'CREDIT' ? `Rs ${tx.total.toLocaleString()}` : '-'}
                            </td>
                            <td className="px-8 py-6 text-right opacity-0 group-hover:opacity-100 transition-opacity">
                              <div className="flex justify-end gap-2">
                                <button onClick={() => handleEditTx(tx)} className="w-8 h-8 rounded-xl bg-slate-100 text-slate-400 hover:bg-blue-600 hover:text-white transition-all flex items-center justify-center text-[10px] shadow-sm"><i className="fa-solid fa-pen"></i></button>
                                {canDeleteOpsData() && (
                                  <button onClick={() => handleDeleteTx(tx)} className="w-8 h-8 rounded-xl bg-slate-100 text-slate-400 hover:bg-rose-500 hover:text-white transition-all flex items-center justify-center text-[10px] shadow-sm"><i className="fa-solid fa-trash"></i></button>
                                )}
                              </div>
                            </td>
                          </tr>
                        );
                      })
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          ) : (
            <div className="bg-slate-50 border-[6px] border-dashed border-slate-200 p-40 rounded-[4rem] text-center flex flex-col items-center justify-center grayscale opacity-50">
              <div className="w-24 h-24 bg-white rounded-3xl flex items-center justify-center shadow-sm mb-10 border border-slate-100">
                <i className="fa-solid fa-address-book text-5xl text-slate-200"></i>
              </div>
              <h4 className="text-2xl font-black text-slate-300 uppercase tracking-tighter italic">Ledger Focus Unselected</h4>
              <p className="text-[10px] font-black text-slate-400 uppercase tracking-[0.3em] mt-4 italic">Select a financial partner to initialize audit terminal</p>
            </div>
          )}
        </div>
      </div>

      {/* Transaction Entry Modal */}
      {isTransactionModalOpen && (
        <div className="fixed inset-0 z-[100] flex items-center justify-center p-4 bg-slate-950/80 backdrop-blur-md overflow-y-auto">
          <div className="bg-white w-full max-w-lg rounded-[4rem] shadow-2xl p-12 space-y-10 my-8 animate-in zoom-in-95 duration-300">
            <div className="flex justify-between items-start">
               <div>
                  <h4 className={`text-3xl font-black uppercase tracking-tighter italic ${txType === 'DEBIT' ? 'text-rose-600' : 'text-emerald-600'}`}>
                    {editingTx ? 'Adjust Ledger' : `Authorize ${txType}`}
                  </h4>
                  <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest mt-2">Posting to {selectedParty?.name}</p>
               </div>
               {isDirty && <span className="bg-amber-100 text-amber-700 text-[8px] font-black px-3 py-1 rounded-full uppercase ml-4">Modified</span>}
            </div>
            <form onSubmit={handleTransactionSave} onChange={() => setIsDirty(true)} className="space-y-6">
              <div className="space-y-1">
                <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest ml-4">Cost/Revenue Target Asset</label>
                <select name="assetId" required defaultValue={editingTx?.linkedId || editingTx?.sessionId || ''} className="w-full bg-slate-50 border-2 border-slate-100 p-5 rounded-2xl text-xs font-black uppercase outline-none focus:border-slate-950">
                  <option value="">Select Plot, Pond or Cluster...</option>
                  <optgroup label="Clusters / Groups">
                    {groups.map(g => <option key={g.id} value={g.id}>Group: {g.name}</option>)}
                  </optgroup>
                  <optgroup label="Plots (Land Units)">
                    {plots.map(p => <option key={p.id} value={p.id}>{p.code} - {p.name}</option>)}
                  </optgroup>
                  <optgroup label="Ponds (Water Units)">
                    {ponds.map(p => <option key={p.id} value={p.id}>{p.code} - {p.name}</option>)}
                  </optgroup>
                </select>
              </div>

              {txType === 'DEBIT' ? (
                <div className="space-y-6">
                  <div className="space-y-1">
                    <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest ml-4">Resource Catalog Link</label>
                    <select name="inventoryItemId" defaultValue={editingTx?.inventoryItemId} className="w-full bg-slate-50 border-2 border-slate-100 p-5 rounded-2xl text-xs font-black uppercase appearance-none outline-none focus:border-emerald-500">
                       <option value="">-- Create Generic Record --</option>
                       {inventory.filter(i => i.category !== 'Equipment').map(item => <option key={item.id} value={item.id}>{item.name} ({item.quantity} {item.unit} in stock)</option>)}
                    </select>
                  </div>
                  <div className="grid grid-cols-2 gap-4">
                    <div className="space-y-1">
                      <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest ml-4">Category</label>
                      <select name="category" required defaultValue={editingTx?.category} className="w-full bg-slate-50 border-2 border-slate-100 p-5 rounded-2xl text-xs font-black uppercase outline-none">
                        <option value="Feed">Feed</option>
                        <option value="Seed">Seed</option>
                        <option value="Fertilizer">Fertilizer</option>
                        <option value="Medicine">Medicine</option>
                        <option value="Labour">Labour</option>
                        <option value="Other">Miscellaneous</option>
                      </select>
                    </div>
                    <div className="space-y-1">
                      <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest ml-4">Amount (Rs)</label>
                      <input name="amount" type="number" required defaultValue={editingTx?.amount} placeholder="0.00" className="w-full bg-slate-50 border-2 border-slate-100 p-5 rounded-2xl text-sm font-black font-mono focus:border-rose-500" />
                    </div>
                  </div>
                  <div className="grid grid-cols-2 gap-4">
                    <div className="space-y-1">
                      <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest ml-4">Qty</label>
                      <input name="quantity" type="number" step="0.1" required defaultValue={editingTx?.quantity} placeholder="0.0" className="w-full bg-slate-50 border-2 border-slate-100 p-5 rounded-2xl text-sm font-black font-mono" />
                    </div>
                    <div className="space-y-1">
                      <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest ml-4">Unit</label>
                      <input name="unit" defaultValue={editingTx?.unit || 'kg'} placeholder="e.g. bags" className="w-full bg-slate-50 border-2 border-slate-100 p-5 rounded-2xl text-[10px] font-black uppercase focus:border-slate-950" />
                    </div>
                  </div>
                </div>
              ) : (
                <div className="space-y-6">
                  <div className="space-y-1">
                    <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest ml-4">Product Variant</label>
                    <input name="variety" required defaultValue={editingTx?.variety} placeholder="E.G. CARP / BASMATI" className="w-full bg-slate-50 border-2 border-slate-100 p-5 rounded-2xl text-xs font-black uppercase outline-none focus:border-emerald-600" />
                  </div>
                  <div className="grid grid-cols-2 gap-4">
                    <div className="space-y-1">
                      <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest ml-4">Sales Qty</label>
                      <input name="quantity" type="number" step="0.1" required defaultValue={editingTx?.quantity} placeholder="0.0" className="w-full bg-slate-50 border-2 border-slate-100 p-5 rounded-2xl text-sm font-black font-mono focus:border-emerald-600" />
                    </div>
                    <div className="space-y-1">
                      <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest ml-4">Rate (Rs)</label>
                      <input name="rate" type="number" step="0.1" required defaultValue={editingTx?.rate} placeholder="0.0" className="w-full bg-slate-50 border-2 border-slate-100 p-5 rounded-2xl text-sm font-black font-mono focus:border-emerald-600" />
                    </div>
                  </div>
                </div>
              )}

              <div className="space-y-4 pt-4">
                <input name="remarks" defaultValue={editingTx?.remarks} placeholder="INTERNAL PARTICULARS / NOTES..." className="w-full bg-slate-50 border-2 border-slate-100 p-5 rounded-2xl text-[10px] font-black uppercase outline-none focus:border-slate-950" />
                <input name="date" type="date" required defaultValue={editingTx?.date || new Date().toISOString().split('T')[0]} className="w-full bg-slate-50 border-2 border-slate-100 p-5 rounded-2xl text-xs font-black font-mono outline-none" />
              </div>
              
              <button type="submit" className={`w-full py-6 rounded-3xl font-black uppercase text-[11px] tracking-widest text-white shadow-2xl italic transition-all active:scale-95 ${txType === 'DEBIT' ? 'bg-rose-600 hover:bg-slate-950' : 'bg-emerald-600 hover:bg-slate-950'}`}>
                {editingTx ? 'Update Authentication' : 'Authorize Payload'}
              </button>
              <button type="button" onClick={() => { 
                if (isDirty && !confirm('Discard session data?')) return;
                setIsTransactionModalOpen(false);
                setEditingTx(null);
                setIsDirty(false);
              }} className="w-full text-slate-300 font-black uppercase text-[10px] tracking-widest transition-all hover:text-slate-900">Abort Dispatch</button>
            </form>
          </div>
        </div>
      )}

      {isPartyModalOpen && (
        <div className="fixed inset-0 z-[100] flex items-center justify-center p-4 bg-slate-950/80 backdrop-blur-md">
          <div className="bg-white w-full max-w-lg rounded-[4rem] shadow-2xl p-12 space-y-10 animate-in zoom-in-95 duration-300">
            <h4 className="text-3xl font-black text-slate-900 uppercase tracking-tighter italic">Partner Registry</h4>
            <form onSubmit={handlePartySave} onChange={() => setIsDirty(true)} className="space-y-6">
              <input name="name" defaultValue={editingParty?.name} required placeholder="LEGAL BUSINESS NAME" className="w-full bg-slate-50 border-2 border-slate-100 p-5 rounded-3xl text-sm font-black uppercase outline-none focus:border-slate-950" />
              <div className="grid grid-cols-2 gap-6">
                <select name="type" defaultValue={editingParty?.type || 'VENDOR'} className="w-full bg-slate-50 border-2 border-slate-100 p-5 rounded-3xl text-xs font-black uppercase appearance-none outline-none">
                  <option value="VENDOR">Vendor / Supplier</option>
                  <option value="BUYER">Buyer / Client</option>
                  <option value="BOTH">Dual Role</option>
                </select>
                <input name="contact" defaultValue={editingParty?.contact} required placeholder="PHONE CONTACT" className="w-full bg-slate-50 border-2 border-slate-100 p-5 rounded-3xl text-sm font-black font-mono" />
              </div>
              <input name="address" defaultValue={editingParty?.address} placeholder="OPERATIONAL HEADQUARTERS / LOCATION" className="w-full bg-slate-50 border-2 border-slate-100 p-5 rounded-3xl text-sm font-black uppercase" />
              <button type="submit" className="w-full bg-slate-900 text-white py-6 rounded-3xl font-black uppercase tracking-[0.2em] shadow-2xl hover:bg-emerald-600 transition-all italic">Commit Identity</button>
              <button type="button" onClick={() => { 
                if (isDirty && !confirm('Discard edits?')) return;
                setIsPartyModalOpen(false); 
                setEditingParty(null); 
                setIsDirty(false);
              }} className="w-full text-slate-300 font-black uppercase text-[10px] tracking-widest hover:text-slate-900 transition-all">Cancel</button>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};

export default PartyAccounts;
