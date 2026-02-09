
import React, { useState, useMemo, useEffect } from 'react';
import { useFarm } from '../context/FarmContext';
import { Expense, Sale, SessionStatus } from '../types';
import { getAccountTransactions } from '../utils/calculations';
import PartyAccounts from './PartyAccounts';
import * as XLSX from 'xlsx';

const FinanceLedger: React.FC = () => {
  const { 
    plots, ponds, groups, expenses, sales, sessions, parties, inventory,
    addExpense, updateExpense, deleteExpense,
    addSale, updateSale, deleteSale, canDeleteOpsData
  } = useFarm();
  
  const [activeTab, setActiveTab] = useState<'COMPANY' | 'PARTIES' | 'GROUPS' | 'PLOTS' | 'PONDS' | 'PRODUCTS'>('COMPANY');
  const [selectedAccountId, setSelectedAccountId] = useState<string | null>(null);
  const [selectedProduct, setSelectedProduct] = useState<string | null>(null);
  
  const [isExpenseModalOpen, setIsExpenseModalOpen] = useState(false);
  const [editingExpense, setEditingExpense] = useState<Expense | null>(null);
  const [isSaleModalOpen, setIsSaleModalOpen] = useState(false);
  const [editingSale, setEditingSale] = useState<Sale | null>(null);
  
  const [isDirty, setIsDirty] = useState(false);

  const accounts = useMemo(() => {
    if (activeTab === 'PLOTS') return plots.map(p => ({ id: p.id, name: p.name, code: p.code, type: 'PLOT' }));
    if (activeTab === 'PONDS') return ponds.map(p => ({ id: p.id, name: p.name, code: p.code, type: 'POND' }));
    if (activeTab === 'GROUPS') return groups.map(g => ({ id: g.id, name: g.name, code: g.type, type: 'GROUP' }));
    return [];
  }, [activeTab, plots, ponds, groups]);

  // Extract unique products/varieties from both sales and expenses
  const productList = useMemo(() => {
    const saleProducts = Array.from(new Set(sales.map(s => s.variety.toUpperCase())));
    const expenseCats = Array.from(new Set(expenses.map(e => e.category.toUpperCase())));
    return [...new Set([...saleProducts, ...expenseCats])].sort();
  }, [sales, expenses]);

  const selectedAccount = useMemo(() => accounts.find(a => a.id === selectedAccountId), [selectedAccountId, accounts]);

  const companyStatement = useMemo(() => {
    const allExpenses = expenses.map(e => ({
      ...e, type: 'DEBIT' as const, amount: e.amount, remarks: e.remarks,
      source: plots.find(p => p.id === e.linkedId)?.name || 
              ponds.find(p => p.id === e.linkedId)?.name || 
              groups.find(g => g.id === e.linkedId)?.name || 
              "General Overhead",
      partyName: parties.find(p => p.id === e.partyId)?.name || "N/A"
    }));
    const allSales = sales.map(s => {
      const assetSource = plots.find(p => p.id === s.sessionId) || 
                          ponds.find(p => p.id === s.sessionId) || 
                          groups.find(g => g.id === s.sessionId);
      const sessionSource = sessions.find(sess => sess.id === s.sessionId);
      
      return {
        ...s, type: 'CREDIT' as const, amount: s.total, remarks: `Sale: ${s.variety} to ${s.buyer}`,
        source: assetSource ? assetSource.name : 
                sessionSource ? `Session: ${sessionSource.id.split('-').pop()}` : 
                "Harvest Value",
        partyName: parties.find(p => p.id === s.partyId)?.name || s.buyer
      };
    });
    return [...allExpenses, ...allSales].sort((a, b) => b.date.localeCompare(a.date));
  }, [expenses, sales, plots, ponds, groups, sessions, parties]);

  const productStatement = useMemo(() => {
    if (!selectedProduct) return [];
    return companyStatement.filter(t => 
      ((t as any).variety?.toUpperCase() === selectedProduct) || 
      ((t as any).category?.toUpperCase() === selectedProduct)
    );
  }, [selectedProduct, companyStatement]);

  const stats = useMemo(() => {
    const totalOut = expenses.reduce((s, e) => s + e.amount, 0);
    const totalIn = sales.reduce((s, e) => s + e.total, 0);
    return { totalIn, totalOut, net: totalIn - totalOut };
  }, [expenses, sales]);

  const ledger = useMemo(() => {
    if (!selectedAccountId) return [];
    return getAccountTransactions(selectedAccountId, expenses, sales, sessions);
  }, [selectedAccountId, expenses, sales, sessions]);

  const handlePostExpense = (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const formData = new FormData(e.currentTarget);
    const accId = formData.get('accountId') as string;
    const activeSession = sessions.find(s => s.targetId === accId && s.status === SessionStatus.RUNNING);

    const data: Expense = {
      id: editingExpense?.id || `ex-${Date.now()}`,
      date: formData.get('date') as string,
      category: formData.get('category') as any,
      amount: Number(formData.get('amount')),
      quantity: Number(formData.get('quantity') || 0),
      remarks: formData.get('remarks') as string,
      partyId: formData.get('partyId') as string || undefined,
      linkedId: editingExpense?.linkedId || activeSession?.id || accId,
    };

    if (editingExpense) updateExpense(data); else addExpense(data);
    setIsExpenseModalOpen(false); setEditingExpense(null); setIsDirty(false);
  };

  const handlePostSale = (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const formData = new FormData(e.currentTarget);
    const accId = formData.get('accountId') as string;
    const qty = Number(formData.get('quantity'));
    const rate = Number(formData.get('rate'));

    const data: Sale = {
      id: editingSale?.id || `s-${Date.now()}`,
      date: formData.get('date') as string,
      type: formData.get('type') as any,
      variety: formData.get('variety') as string,
      quantity: qty,
      rate: rate,
      total: qty * rate,
      buyer: formData.get('buyer') as string,
      partyId: formData.get('partyId') as string || undefined,
      sessionId: editingSale?.sessionId || accId,
    };

    if (editingSale) updateSale(data); else addSale(data);
    setIsSaleModalOpen(false); setEditingSale(null); setIsDirty(false);
  };

  const handleEditEntry = (t: any) => {
    if (t.type === 'DEBIT') {
      const orig = expenses.find(e => e.id === t.id);
      if (orig) { setEditingExpense(orig); setIsExpenseModalOpen(true); }
    } else {
      const orig = sales.find(s => s.id === t.id);
      if (orig) { setEditingSale(orig); setIsSaleModalOpen(true); }
    }
  };

  const handleDeleteEntry = (t: any) => {
    if (!confirm('Permanently delete this financial entry? Balance will be recalibrated.')) return;
    if (t.type === 'DEBIT') deleteExpense(t.id);
    else deleteSale(t.id);
  };

  return (
    <div className="space-y-10 animate-in fade-in duration-500 pb-16">
      <div className="flex flex-col md:flex-row justify-between items-center gap-8 border-b border-slate-200 pb-8">
        <div>
          <h3 className="text-4xl font-black text-slate-800 tracking-tighter uppercase italic leading-none">Fiscal Control Terminal</h3>
          <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest mt-4 italic">Audited Cashflow & Asset Valuations</p>
        </div>
        <div className="flex bg-slate-200/50 p-1.5 rounded-2xl shadow-inner border border-slate-200 overflow-x-auto custom-scrollbar">
          {['COMPANY', 'PARTIES', 'PRODUCTS', 'GROUPS', 'PLOTS', 'PONDS'].map((tab) => (
            <button 
              key={tab}
              onClick={() => { setActiveTab(tab as any); setSelectedAccountId(null); setSelectedProduct(null); }}
              className={`px-8 py-3 rounded-xl text-[10px] font-black uppercase transition-all whitespace-nowrap ${activeTab === tab ? 'bg-white shadow-xl text-emerald-600 border border-slate-100' : 'text-slate-500 hover:text-slate-800'}`}
            >
              {tab === 'COMPANY' ? 'Fleet Master' : tab}
            </button>
          ))}
        </div>
      </div>

      {activeTab === 'COMPANY' && (
        <div className="space-y-10 animate-in slide-in-from-bottom-4 duration-500">
          <div className="grid grid-cols-1 md:grid-cols-3 gap-8">
            <div className="bg-slate-950 text-white p-10 rounded-[3rem] shadow-2xl relative overflow-hidden group">
               <div className="relative z-10">
                  <p className="text-[10px] font-black text-slate-500 uppercase tracking-widest mb-2">Net Corporate Value</p>
                  <h4 className={`text-5xl font-black tracking-tighter italic ${stats.net >= 0 ? 'text-emerald-400' : 'text-rose-400'}`}>
                    Rs {stats.net.toLocaleString()}
                  </h4>
               </div>
               <i className="fa-solid fa-building-columns absolute right-[-10px] bottom-[-10px] text-9xl text-white/5 group-hover:scale-110 transition-transform"></i>
            </div>
            <div className="bg-white p-10 rounded-[3rem] border border-slate-200 shadow-sm">
               <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest mb-2">Aggregate Inflow</p>
               <h4 className="text-4xl font-black text-emerald-600 italic">Rs {stats.totalIn.toLocaleString()}</h4>
            </div>
            <div className="bg-white p-10 rounded-[3rem] border border-slate-200 shadow-sm">
               <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest mb-2">Aggregate Outflow</p>
               <h4 className="text-4xl font-black text-rose-600 italic">Rs {stats.totalOut.toLocaleString()}</h4>
            </div>
          </div>

          <div className="bg-white rounded-[3.5rem] border border-slate-200 overflow-hidden shadow-sm">
            <div className="p-10 border-b border-slate-100 flex justify-between items-center bg-slate-50/30">
              <h4 className="text-xs font-black text-slate-800 uppercase tracking-widest italic flex items-center gap-3">
                 <i className="fa-solid fa-list-check text-emerald-500"></i> Corporate Master Ledger
              </h4>
            </div>
            <div className="overflow-x-auto">
               <table className="w-full text-left">
                  <thead>
                     <tr className="bg-slate-50 text-[9px] font-black text-slate-400 uppercase tracking-[0.2em] border-b border-slate-100">
                        <th className="px-10 py-6">Timestamp</th>
                        <th className="px-10 py-6">Context / Source</th>
                        <th className="px-10 py-6 text-right">Debit (-)</th>
                        <th className="px-10 py-6 text-right">Credit (+)</th>
                        <th className="px-10 py-6 text-right">Action</th>
                     </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                     {companyStatement.map(t => (
                       <tr key={t.id} className="hover:bg-slate-50 transition-colors group">
                          <td className="px-10 py-8 text-[11px] font-black text-slate-400 font-mono italic uppercase">{t.date}</td>
                          <td className="px-10 py-8">
                             <p className="text-sm font-black text-slate-900 uppercase italic tracking-tight">{t.remarks}</p>
                             <p className="text-[9px] text-slate-400 font-black uppercase mt-1.5 tracking-widest flex items-center gap-2 opacity-60">
                                <span className="w-1.5 h-1.5 rounded-full bg-emerald-500"></span> {t.source} • {(t as any).category || 'Sale'}
                             </p>
                          </td>
                          <td className="px-10 py-8 text-right font-black text-rose-500 text-sm font-mono">{t.type === 'DEBIT' ? `Rs ${t.amount.toLocaleString()}` : '-'}</td>
                          <td className="px-10 py-8 text-right font-black text-emerald-600 text-sm font-mono">{t.type === 'CREDIT' ? `Rs ${t.amount.toLocaleString()}` : '-'}</td>
                          <td className="px-10 py-8 text-right opacity-0 group-hover:opacity-100 transition-all">
                             <div className="flex justify-end gap-2">
                                <button onClick={() => handleEditEntry(t)} className="w-10 h-10 rounded-2xl bg-white border border-slate-200 text-slate-400 hover:bg-blue-600 hover:text-white transition-all flex items-center justify-center text-[10px] shadow-sm"><i className="fa-solid fa-pen"></i></button>
                                {canDeleteOpsData() && (
                                  <button onClick={() => handleDeleteEntry(t)} className="w-10 h-10 rounded-2xl bg-white border border-slate-200 text-slate-400 hover:bg-rose-500 hover:text-white transition-all flex items-center justify-center text-[10px] shadow-sm"><i className="fa-solid fa-trash-can"></i></button>
                                )}
                             </div>
                          </td>
                       </tr>
                     ))}
                  </tbody>
               </table>
            </div>
          </div>
        </div>
      )}

      {activeTab === 'PARTIES' && <PartyAccounts />}

      {activeTab === 'PRODUCTS' && (
        <div className="grid grid-cols-1 lg:grid-cols-4 gap-10 animate-in fade-in duration-500">
           <div className="lg:col-span-1 space-y-3 max-h-[700px] overflow-y-auto custom-scrollbar pr-3">
            {productList.map(prod => (
              <button
                key={prod}
                onClick={() => setSelectedProduct(prod)}
                className={`w-full text-left p-8 rounded-[2.5rem] border-2 transition-all duration-300 ${selectedProduct === prod ? 'bg-slate-900 border-slate-900 shadow-2xl text-white scale-[1.02]' : 'bg-white border-slate-100 hover:border-emerald-200 shadow-sm'}`}
              >
                <h5 className="font-black text-base tracking-tight uppercase leading-none italic">{prod}</h5>
                <p className="text-[9px] font-black text-slate-400 uppercase tracking-widest mt-3 opacity-60">
                   {companyStatement.filter(t => ((t as any).variety?.toUpperCase() === prod) || ((t as any).category?.toUpperCase() === prod)).length} Operations
                </p>
              </button>
            ))}
          </div>

          <div className="lg:col-span-3 space-y-8">
            {selectedProduct ? (
              <div className="space-y-8">
                <div className="bg-white p-12 rounded-[3.5rem] border border-slate-200 shadow-sm flex flex-col md:flex-row justify-between items-center gap-10">
                  <div className="relative z-10">
                    <h4 className="text-4xl font-black text-slate-950 tracking-tighter uppercase leading-none italic">{selectedProduct}</h4>
                    <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest mt-6 flex items-center gap-2">
                      <span className="w-2 h-2 rounded-full bg-emerald-500"></span> Unit Performance Log
                    </p>
                  </div>
                  <div className="text-right">
                    <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest mb-1 italic">Product Delta</p>
                    <p className={`text-4xl font-black italic tracking-tighter ${productStatement.reduce((s,t) => t.type === 'CREDIT' ? s + t.amount : s - t.amount, 0) >= 0 ? 'text-emerald-500' : 'text-rose-500'}`}>
                      Rs {Math.abs(productStatement.reduce((s,t) => t.type === 'CREDIT' ? s + t.amount : s - t.amount, 0)).toLocaleString()}
                    </p>
                  </div>
                </div>

                <div className="bg-white rounded-[3.5rem] border border-slate-200 overflow-hidden shadow-sm">
                  <div className="overflow-x-auto">
                    <table className="w-full text-left">
                      <thead>
                        <tr className="bg-slate-50/50 text-[9px] font-black text-slate-400 uppercase tracking-[0.2em] border-b border-slate-100">
                          <th className="px-10 py-6">Date</th>
                          <th className="px-10 py-6">Identity Breakdown</th>
                          <th className="px-10 py-6 text-right">Debit (-)</th>
                          <th className="px-10 py-6 text-right">Credit (+)</th>
                          <th className="px-10 py-6 text-right">Action</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100 font-medium">
                        {productStatement.map((t: any) => (
                          <tr key={t.id} className="hover:bg-slate-50/80 transition-colors group">
                            <td className="px-10 py-8 text-[11px] font-black text-slate-500 font-mono italic">{t.date}</td>
                            <td className="px-10 py-8">
                              <p className="text-sm font-black text-slate-800 uppercase tracking-tight italic leading-none">{t.remarks || t.category}</p>
                              <div className="flex flex-wrap items-center gap-3 mt-4">
                                <span className="bg-slate-950 text-white text-[8px] font-black px-3 py-1 rounded-xl uppercase tracking-widest">
                                   <i className="fa-solid fa-location-dot mr-1 text-emerald-400"></i> {t.source}
                                </span>
                                <span className="bg-slate-100 text-slate-600 text-[8px] font-black px-3 py-1 rounded-xl uppercase tracking-widest border border-slate-200">
                                   <i className="fa-solid fa-user-tie mr-1 text-blue-500"></i> {t.partyName}
                                </span>
                              </div>
                            </td>
                            <td className="px-10 py-8 text-sm font-black text-rose-500 text-right font-mono">{t.type === 'DEBIT' ? `Rs ${t.amount.toLocaleString()}` : '-'}</td>
                            <td className="px-10 py-8 text-sm font-black text-emerald-600 text-right font-mono">{t.type === 'CREDIT' ? `Rs ${t.amount.toLocaleString()}` : '-'}</td>
                            <td className="px-10 py-8 text-right opacity-0 group-hover:opacity-100 transition-all">
                               <div className="flex justify-end gap-2">
                                  <button onClick={() => handleEditEntry(t)} className="w-10 h-10 rounded-2xl bg-white border border-slate-200 text-slate-400 hover:bg-blue-600 hover:text-white transition-all flex items-center justify-center text-[10px] shadow-sm"><i className="fa-solid fa-pen"></i></button>
                                  {canDeleteOpsData() && (
                                    <button onClick={() => handleDeleteEntry(t)} className="w-10 h-10 rounded-2xl bg-white border border-slate-200 text-slate-400 hover:bg-rose-500 hover:text-white transition-all flex items-center justify-center text-[10px] shadow-sm"><i className="fa-solid fa-trash-can"></i></button>
                                  )}
                               </div>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              </div>
            ) : (
              <div className="bg-slate-50 border-[6px] border-dashed border-slate-200 p-48 rounded-[5rem] text-center grayscale opacity-40">
                 <div className="w-24 h-24 bg-white rounded-[2.5rem] flex items-center justify-center mx-auto mb-10 shadow-sm">
                    <i className="fa-solid fa-boxes-stacked text-5xl text-slate-200"></i>
                 </div>
                 <h4 className="text-3xl font-black text-slate-300 uppercase tracking-tighter italic">Product Signal Unselected</h4>
                 <p className="text-[10px] font-black text-slate-400 uppercase tracking-[0.3em] mt-6 italic">Choose a product from the matrix to trace its fiscal lifecycle</p>
              </div>
            )}
          </div>
        </div>
      )}

      {(activeTab === 'PLOTS' || activeTab === 'PONDS' || activeTab === 'GROUPS') && (
        <div className="grid grid-cols-1 lg:grid-cols-4 gap-10 animate-in fade-in duration-500">
          <div className="lg:col-span-1 space-y-3 max-h-[700px] overflow-y-auto custom-scrollbar pr-3">
            {accounts.map(acc => (
              <button
                key={acc.id}
                onClick={() => setSelectedAccountId(acc.id)}
                className={`w-full text-left p-8 rounded-[2.5rem] border-2 transition-all duration-300 ${selectedAccountId === acc.id ? 'bg-slate-900 border-slate-900 shadow-2xl text-white scale-[1.02]' : 'bg-white border-slate-100 hover:border-emerald-200 shadow-sm'}`}
              >
                <div className="flex justify-between items-start mb-3">
                  <span className="text-[10px] font-black uppercase tracking-widest opacity-60 font-mono">{acc.code}</span>
                </div>
                <h5 className="font-black text-base tracking-tight uppercase leading-none italic">{acc.name}</h5>
              </button>
            ))}
          </div>

          <div className="lg:col-span-3 space-y-8">
            {selectedAccount ? (
              <div className="space-y-8">
                <div className="bg-white p-12 rounded-[3.5rem] border border-slate-200 shadow-sm flex flex-col md:flex-row justify-between items-center gap-10">
                  <div className="relative z-10">
                    <h4 className="text-4xl font-black text-slate-950 tracking-tighter uppercase leading-none italic">{selectedAccount.name}</h4>
                    <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest mt-6 flex items-center gap-2">
                      <span className="w-2 h-2 rounded-full bg-emerald-500"></span> Asset Ledger Summary
                    </p>
                  </div>
                  <div className="flex gap-4">
                    <button onClick={() => { setEditingExpense(null); setIsExpenseModalOpen(true); }} className="bg-rose-600 text-white px-8 py-5 rounded-2xl text-[10px] font-black uppercase tracking-widest shadow-xl shadow-rose-900/10 hover:bg-rose-700 transition-all active:scale-95 italic">Log Expense</button>
                    <button onClick={() => { setEditingSale(null); setIsSaleModalOpen(true); }} className="bg-emerald-600 text-white px-8 py-5 rounded-2xl text-[10px] font-black uppercase tracking-widest shadow-xl shadow-emerald-900/10 hover:bg-emerald-700 transition-all active:scale-95 italic">Record Sale</button>
                  </div>
                </div>

                <div className="bg-white rounded-[3.5rem] border border-slate-200 overflow-hidden shadow-sm">
                  <div className="overflow-x-auto">
                    <table className="w-full text-left">
                      <thead>
                        <tr className="bg-slate-50/50 text-[9px] font-black text-slate-400 uppercase tracking-[0.2em] border-b border-slate-100">
                          <th className="px-10 py-6">Date</th>
                          <th className="px-10 py-6">Particulars</th>
                          <th className="px-10 py-6 text-right">Debit (-)</th>
                          <th className="px-10 py-6 text-right">Credit (+)</th>
                          <th className="px-10 py-6 text-right">Ops</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100 font-medium">
                        {ledger.map((t: any) => (
                          <tr key={t.id} className="hover:bg-slate-50/80 transition-colors group">
                            <td className="px-10 py-8 text-[11px] font-black text-slate-500 font-mono italic">{t.date}</td>
                            <td className="px-10 py-8">
                              <p className="text-sm font-black text-slate-800 uppercase tracking-tight italic leading-none">{t.remarks || t.category}</p>
                              <span className="bg-slate-100 text-slate-500 text-[8px] font-black px-2 py-0.5 rounded uppercase mt-2 inline-block">{t.category || 'Sale'}</span>
                            </td>
                            <td className="px-10 py-8 text-sm font-black text-rose-500 text-right font-mono">{t.type === 'DEBIT' ? `Rs ${t.amount.toLocaleString()}` : '-'}</td>
                            <td className="px-10 py-8 text-sm font-black text-emerald-600 text-right font-mono">{t.type === 'CREDIT' ? `Rs ${t.amount.toLocaleString()}` : '-'}</td>
                            <td className="px-10 py-8 text-right opacity-0 group-hover:opacity-100 transition-all">
                               <div className="flex justify-end gap-2">
                                  <button onClick={() => handleEditEntry(t)} className="w-10 h-10 rounded-2xl bg-white border border-slate-200 text-slate-400 hover:bg-blue-600 hover:text-white transition-all flex items-center justify-center text-[10px] shadow-sm"><i className="fa-solid fa-pen"></i></button>
                                  {canDeleteOpsData() && (
                                    <button onClick={() => handleDeleteEntry(t)} className="w-10 h-10 rounded-2xl bg-white border border-slate-200 text-slate-400 hover:bg-rose-500 hover:text-white transition-all flex items-center justify-center text-[10px] shadow-sm"><i className="fa-solid fa-trash-can"></i></button>
                                  )}
                               </div>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              </div>
            ) : (
              <div className="bg-slate-50 border-[6px] border-dashed border-slate-200 p-48 rounded-[5rem] text-center grayscale opacity-40">
                 <div className="w-24 h-24 bg-white rounded-[2.5rem] flex items-center justify-center mx-auto mb-10 shadow-sm">
                    <i className="fa-solid fa-book-open text-5xl text-slate-200"></i>
                 </div>
                 <h4 className="text-3xl font-black text-slate-300 uppercase tracking-tighter italic">Selection Required</h4>
                 <p className="text-[10px] font-black text-slate-400 uppercase tracking-[0.3em] mt-6 italic">Select an asset from the list to initialize the terminal</p>
              </div>
            )}
          </div>
        </div>
      )}

      {/* Unified Financial Modals */}
      {isExpenseModalOpen && (
        <div className="fixed inset-0 z-[100] flex items-center justify-center p-4 bg-slate-950/80 backdrop-blur-md">
          <div className="bg-white w-full max-w-xl rounded-[4rem] shadow-2xl p-12 space-y-10 animate-in zoom-in-95 duration-300 overflow-y-auto max-h-[90vh]">
            <div className="flex justify-between items-start border-b border-slate-100 pb-8">
               <div><h4 className="text-3xl font-black text-slate-950 uppercase italic tracking-tighter leading-none">{editingExpense ? 'Modify Entry' : 'Log Spending'}</h4><p className="text-[10px] font-black text-slate-400 uppercase tracking-widest mt-3 italic">Resource Allocation Dispatch</p></div>
               <button onClick={() => { setIsExpenseModalOpen(false); setEditingExpense(null); }} className="w-14 h-14 rounded-2xl bg-slate-50 flex items-center justify-center text-slate-400 hover:text-rose-500 transition-all shadow-sm"><i className="fa-solid fa-xmark text-xl"></i></button>
            </div>
            <form onSubmit={handlePostExpense} onChange={()=>setIsDirty(true)} className="space-y-6">
                <select name="accountId" required defaultValue={editingExpense?.linkedId || selectedAccountId || ''} className="w-full bg-slate-50 border-2 border-slate-100 p-5 rounded-[1.8rem] text-xs font-black uppercase outline-none focus:border-slate-950">
                  <option value="">Target Asset...</option>
                  {plots.concat(ponds as any).map(a => <option key={a.id} value={a.id}>{a.code} - {a.name}</option>)}
                </select>
                <div className="grid grid-cols-2 gap-6">
                  <input name="amount" type="number" required defaultValue={editingExpense?.amount} placeholder="Sum (Rs)" className="w-full bg-slate-50 border-2 border-slate-100 p-5 rounded-[1.8rem] text-sm font-black font-mono focus:border-rose-500 outline-none" />
                  <select name="category" required defaultValue={editingExpense?.category || 'Labour'} className="w-full bg-slate-50 border-2 border-slate-100 p-5 rounded-[1.8rem] text-xs font-black uppercase outline-none">
                    <option value="Labour">Labour</option>
                    <option value="Feed">Feed</option>
                    <option value="Fertilizer">Fertilizer</option>
                    <option value="Medicine">Medicine</option>
                    <option value="Fuel">Fuel</option>
                    <option value="Seed">Seed</option>
                    <option value="Other">Other</option>
                  </select>
                </div>
                <div className="space-y-1">
                  <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest ml-6 italic">Financial Partner</label>
                  <select name="partyId" defaultValue={editingExpense?.partyId} className="w-full bg-slate-50 border-2 border-slate-100 p-5 rounded-[1.8rem] text-xs font-black uppercase appearance-none outline-none focus:border-slate-950">
                    <option value="">General Expense...</option>
                    {parties.filter(p => p.type !== 'BUYER').map(p => <option key={p.id} value={p.id}>{p.name}</option>)}
                  </select>
                </div>
                <input name="remarks" required defaultValue={editingExpense?.remarks} placeholder="Details / Description..." className="w-full bg-slate-50 border-2 border-slate-100 p-5 rounded-[1.8rem] text-xs font-black uppercase outline-none focus:border-slate-950" />
                <input name="date" type="date" required defaultValue={editingExpense?.date || new Date().toISOString().split('T')[0]} className="w-full bg-slate-50 border-2 border-slate-100 p-5 rounded-[1.8rem] text-xs font-black font-mono outline-none" />
                <button type="submit" className="w-full bg-slate-950 text-white py-6 rounded-3xl font-black uppercase tracking-[0.2em] shadow-2xl hover:bg-rose-600 transition-all italic active:scale-95">Authorize Transaction</button>
            </form>
          </div>
        </div>
      )}

      {isSaleModalOpen && (
        <div className="fixed inset-0 z-[100] flex items-center justify-center p-4 bg-slate-950/80 backdrop-blur-md">
          <div className="bg-white w-full max-w-xl rounded-[4rem] shadow-2xl p-12 space-y-10 animate-in zoom-in-95 duration-300 overflow-y-auto max-h-[90vh]">
            <div className="flex justify-between items-start border-b border-slate-100 pb-8">
               <div><h4 className="text-3xl font-black text-emerald-600 uppercase italic tracking-tighter leading-none">{editingSale ? 'Update Sale' : 'Post Revenue'}</h4><p className="text-[10px] font-black text-slate-400 uppercase tracking-widest mt-3 italic">Credit Authorization Terminal</p></div>
               <button onClick={() => { setIsSaleModalOpen(false); setEditingSale(null); }} className="w-14 h-14 rounded-2xl bg-slate-50 flex items-center justify-center text-slate-400 hover:text-rose-500 transition-all shadow-sm"><i className="fa-solid fa-xmark text-xl"></i></button>
            </div>
            <form onSubmit={handlePostSale} onChange={()=>setIsDirty(true)} className="space-y-6">
                <select name="accountId" required defaultValue={editingSale?.sessionId || selectedAccountId || ''} className="w-full bg-slate-50 border-2 border-slate-100 p-5 rounded-[1.8rem] text-xs font-black uppercase outline-none focus:border-slate-950">
                  <option value="">Origin Point...</option>
                  {plots.concat(ponds as any).map(a => <option key={a.id} value={a.id}>{a.code} - {a.name}</option>)}
                </select>
                <div className="grid grid-cols-2 gap-6">
                  <input name="variety" required defaultValue={editingSale?.variety} placeholder="Variety / Brand" className="w-full bg-slate-50 border-2 border-slate-100 p-5 rounded-[1.8rem] text-xs font-black uppercase outline-none focus:border-slate-950" />
                  <div className="space-y-1">
                    <select name="partyId" defaultValue={editingSale?.partyId} className="w-full bg-slate-50 border-2 border-slate-100 p-5 rounded-[1.8rem] text-xs font-black uppercase appearance-none outline-none">
                      <option value="">Buyer from Registry...</option>
                      {parties.filter(p => p.type !== 'VENDOR').map(p => <option key={p.id} value={p.id}>{p.name}</option>)}
                    </select>
                  </div>
                </div>
                <div className="grid grid-cols-2 gap-6">
                  <input name="quantity" type="number" step="0.1" required defaultValue={editingSale?.quantity} placeholder="Qty" className="w-full bg-slate-50 border-2 border-slate-100 p-5 rounded-[1.8rem] text-sm font-black font-mono focus:border-emerald-500 outline-none" />
                  <input name="rate" type="number" step="0.1" required defaultValue={editingSale?.rate} placeholder="Rate (Rs)" className="w-full bg-slate-50 border-2 border-slate-100 p-5 rounded-[1.8rem] text-sm font-black font-mono focus:border-emerald-500 outline-none" />
                </div>
                <input name="buyer" required defaultValue={editingSale?.buyer} placeholder="Buyer Identity (Manual)..." className="w-full bg-slate-50 border-2 border-slate-100 p-5 rounded-[1.8rem] text-xs font-black uppercase outline-none focus:border-slate-950" />
                <input name="date" type="date" required defaultValue={editingSale?.date || new Date().toISOString().split('T')[0]} className="w-full bg-slate-50 border-2 border-slate-100 p-5 rounded-[1.8rem] text-xs font-black font-mono outline-none" />
                <button type="submit" className="w-full bg-emerald-600 text-white py-6 rounded-3xl font-black uppercase tracking-[0.2em] shadow-2xl hover:bg-slate-950 transition-all italic active:scale-95">Post Harvest Credit</button>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};

export default FinanceLedger;
