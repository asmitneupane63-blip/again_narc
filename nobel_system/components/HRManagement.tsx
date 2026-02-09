
import React, { useState, useMemo } from 'react';
import { useFarm } from '../context/FarmContext';
import { Employee, Attendance, Expense } from '../types';

const HRManagement: React.FC = () => {
  const { 
    employees, attendance, plots, ponds, 
    addEmployee, updateEmployee, deleteEmployee, 
    markAttendance, deleteAttendance, addExpense,
    fiscalYear, canDeleteMasterData, canDeleteOpsData 
  } = useFarm();

  const [activeSubTab, setActiveSubTab] = useState<'sheet' | 'payroll' | 'directory' | 'attendance'>('sheet');
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingEmployee, setEditingEmployee] = useState<Employee | null>(null);
  
  const [sheetYear, setSheetYear] = useState(new Date().getFullYear());
  const [sheetMonth, setSheetMonth] = useState(new Date().getMonth());
  const [selectedDailyDate, setSelectedDailyDate] = useState(new Date().toISOString().split('T')[0]);

  const [payingEmployee, setPayingEmployee] = useState<Employee | null>(null);
  const [paymentAmount, setPaymentAmount] = useState<number>(0);

  const monthName = useMemo(() => new Intl.DateTimeFormat('en-US', { month: 'long' }).format(new Date(sheetYear, sheetMonth)), [sheetYear, sheetMonth]);
  const daysInMonth = useMemo(() => new Date(sheetYear, sheetMonth + 1, 0).getDate(), [sheetYear, sheetMonth]);

  const calculatePayMetrics = (emp: Employee) => {
    const periodRecords = attendance.filter(a => {
      const d = new Date(a.date);
      return a.employeeId === emp.id && d.getMonth() === sheetMonth && d.getFullYear() === sheetYear;
    });
    const present = periodRecords.filter(r => r.status === 'Present').length;
    const half = periodRecords.filter(r => r.status === 'Half Day').length;
    const absent = periodRecords.filter(r => r.status === 'Absent').length;
    const effectiveDays = present + (half * 0.5);
    const baseDailyRate = emp.workType === 'Daily' ? emp.salary : emp.salary / daysInMonth;
    const netPay = effectiveDays * baseDailyRate;

    return { present, half, absent, effectiveDays, baseDailyRate, netPay };
  };

  const handlePersonnelSubmit = (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const formData = new FormData(e.currentTarget);
    const empData: Employee = {
      id: editingEmployee?.id || `emp-${Date.now()}`,
      name: formData.get('name') as string,
      role: formData.get('role') as string,
      salary: Number(formData.get('salary')),
      workType: formData.get('workType') as any,
    };
    if (editingEmployee) updateEmployee(empData); else addEmployee(empData);
    setIsModalOpen(false); setEditingEmployee(null);
  };

  const toggleAttendanceStatus = (empId: string, date: string, current?: string) => {
    const statuses: any[] = ['Present', 'Absent', 'Half Day', undefined];
    const currentIndex = statuses.indexOf(current);
    const nextStatus = statuses[(currentIndex + 1) % statuses.length];

    if (!nextStatus) {
      const existing = attendance.find(a => a.employeeId === empId && a.date === date);
      if (existing) deleteAttendance(existing.id);
    } else {
      markAttendance({ id: `att-${Date.now()}`, date, employeeId: empId, status: nextStatus });
    }
  };

  const handleDisbursePayment = (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (!payingEmployee) return;
    const formData = new FormData(e.currentTarget);
    addExpense({
      id: `pay-${Date.now()}`,
      date: new Date().toISOString().split('T')[0],
      category: 'Labour',
      amount: paymentAmount,
      linkedId: (formData.get('targetAssetId') as string) || undefined,
      remarks: (formData.get('remarks') as string)
    });
    setPayingEmployee(null);
  };

  return (
    <div className="space-y-10 animate-in fade-in duration-500 pb-16">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-8 border-b border-slate-200 pb-8">
        <div>
          <h3 className="text-4xl font-black text-slate-900 tracking-tighter uppercase italic leading-none">Personnel Command</h3>
          <p className="text-slate-400 text-[10px] font-black uppercase tracking-[0.4em] mt-4 italic">HR Matrix & Automated Payroll Settlement</p>
        </div>
        <div className="flex bg-slate-200/50 p-1.5 rounded-2xl border border-slate-200 shadow-inner">
          {[
            { id: 'sheet', label: 'Presence Matrix', icon: 'fa-table-cells' },
            { id: 'payroll', label: 'Payroll Audit', icon: 'fa-file-invoice-dollar' },
            { id: 'directory', label: 'Roster', icon: 'fa-address-book' }
          ].map(tab => (
            <button 
              key={tab.id}
              onClick={() => setActiveSubTab(tab.id as any)}
              className={`px-8 py-3 rounded-xl text-[10px] font-black uppercase transition-all whitespace-nowrap flex items-center gap-3 ${activeSubTab === tab.id ? 'bg-white shadow-xl text-slate-900 border border-slate-200' : 'text-slate-500 hover:text-slate-800'}`}
            >
              <i className={`fa-solid ${tab.icon}`}></i>
              <span className="hidden lg:inline">{tab.label}</span>
            </button>
          ))}
        </div>
      </div>

      {activeSubTab === 'sheet' && (
        <div className="space-y-8 animate-in slide-in-from-bottom-8 duration-500">
          <div className="flex justify-between items-center bg-white p-8 rounded-[3rem] border border-slate-200 shadow-sm">
             <div className="flex items-center gap-10">
                <div className="flex flex-col">
                   <span className="text-[9px] font-black text-slate-400 uppercase tracking-widest mb-2">Matrix Cycle</span>
                   <div className="flex items-center gap-3">
                      <select value={sheetMonth} onChange={(e) => setSheetMonth(Number(e.target.value))} className="bg-slate-100 border-none rounded-xl text-xs font-black uppercase text-slate-800 px-5 py-2.5 outline-none appearance-none">
                         {Array.from({ length: 12 }).map((_, i) => <option key={i} value={i}>{new Intl.DateTimeFormat('en-US', { month: 'long' }).format(new Date(2000, i))}</option>)}
                      </select>
                      <select value={sheetYear} onChange={(e) => setSheetYear(Number(e.target.value))} className="bg-slate-100 border-none rounded-xl text-xs font-black uppercase text-slate-800 px-5 py-2.5 outline-none appearance-none">
                         {[2023, 2024, 2025, 2026].map(y => <option key={y} value={y}>{y}</option>)}
                      </select>
                   </div>
                </div>
                <div className="h-12 w-px bg-slate-100"></div>
                <div className="flex flex-col">
                   <span className="text-[9px] font-black text-slate-400 uppercase tracking-widest mb-2">Presence Key</span>
                   <div className="flex items-center gap-4">
                      <div className="flex items-center gap-2"><span className="w-3 h-3 rounded-full bg-emerald-500"></span><span className="text-[9px] font-black text-slate-500 uppercase">Present</span></div>
                      <div className="flex items-center gap-2"><span className="w-3 h-3 rounded-full bg-rose-500"></span><span className="text-[9px] font-black text-slate-500 uppercase">Absent</span></div>
                      <div className="flex items-center gap-2"><span className="w-3 h-3 rounded-full bg-amber-500"></span><span className="text-[9px] font-black text-slate-500 uppercase">Half-Day</span></div>
                   </div>
                </div>
             </div>
             <button onClick={() => window.print()} className="w-14 h-14 rounded-2xl bg-slate-950 text-white flex items-center justify-center shadow-2xl hover:bg-emerald-600 transition-all"><i className="fa-solid fa-print"></i></button>
          </div>

          <div className="bg-white rounded-[3.5rem] border border-slate-200 shadow-sm overflow-hidden">
            <div className="overflow-x-auto custom-scrollbar">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="text-[8px] font-black text-slate-400 uppercase tracking-[0.2em] bg-slate-50/50">
                    <th className="px-10 py-6 sticky left-0 bg-white z-20 border-r border-slate-50 min-w-[220px]">Roster Identity</th>
                    {Array.from({ length: daysInMonth }).map((_, i) => (
                      <th key={i} className="px-1 py-6 text-center border-r border-slate-50/20">{i + 1}</th>
                    ))}
                    <th className="px-6 py-6 text-center bg-slate-900 text-white italic">Units</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-50">
                  {employees.map(emp => {
                    const { effectiveDays } = calculatePayMetrics(emp);
                    return (
                      <tr key={emp.id} className="hover:bg-slate-50/80 group transition-all">
                        <td className="px-10 py-6 font-black text-slate-900 text-xs sticky left-0 bg-white group-hover:bg-slate-50 z-10 border-r border-slate-50 shadow-[8px_0_15px_-5px_rgba(0,0,0,0.03)] uppercase italic">
                          {emp.name}
                          <p className="text-[8px] text-slate-400 font-bold uppercase tracking-widest mt-1 opacity-60 font-sans">{emp.role}</p>
                        </td>
                        {Array.from({ length: daysInMonth }).map((_, i) => {
                          const dateStr = `${sheetYear}-${String(sheetMonth + 1).padStart(2, '0')}-${String(i + 1).padStart(2, '0')}`;
                          const att = attendance.find(a => a.employeeId === emp.id && a.date === dateStr);
                          return (
                            <td key={i} className="px-1.5 py-4 border-r border-slate-50/30">
                              <button 
                                onClick={() => toggleAttendanceStatus(emp.id, dateStr, att?.status)}
                                className={`w-8 h-8 rounded-xl flex items-center justify-center text-[9px] font-black transition-all border-2 mx-auto ${
                                  att?.status === 'Present' ? 'bg-emerald-500 border-emerald-500 text-white' :
                                  att?.status === 'Absent' ? 'bg-rose-500 border-rose-500 text-white' :
                                  att?.status === 'Half Day' ? 'bg-amber-500 border-amber-500 text-white' :
                                  'bg-slate-50 border-slate-50 text-transparent hover:border-slate-300'
                                }`}
                              >
                                {att?.status?.charAt(0) || '.'}
                              </button>
                            </td>
                          );
                        })}
                        <td className="px-6 py-6 text-center text-xs font-black text-slate-950 bg-slate-50 italic">{effectiveDays}</td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
            <div className="p-12 bg-slate-950 text-white rounded-b-[3.5rem] flex items-center justify-between px-16">
               <div className="text-[10px] font-black text-slate-500 uppercase tracking-[0.4em] flex items-center gap-4">
                  <i className="fa-solid fa-bolt-lightning text-amber-500 animate-pulse"></i> Matrix is Live & Audit-Ready
               </div>
               <div className="text-right">
                  <p className="text-[10px] font-black text-slate-500 uppercase mb-2">Aggregate Operational Load</p>
                  <p className="text-4xl font-black italic tracking-tighter font-mono">
                    {employees.reduce((acc, emp) => acc + calculatePayMetrics(emp).effectiveDays, 0)} <span className="text-sm opacity-40">MAN-DAYS</span>
                  </p>
               </div>
            </div>
          </div>
        </div>
      )}

      {activeSubTab === 'payroll' && (
        <div className="animate-in fade-in slide-in-from-right-10 duration-500 space-y-10">
          <div className="bg-white rounded-[3.5rem] border border-slate-200 shadow-sm overflow-hidden">
            <div className="p-12 border-b border-slate-100 bg-slate-50/50 flex flex-col md:flex-row justify-between items-center gap-8">
               <div>
                  <h4 className="text-3xl font-black text-slate-900 uppercase italic tracking-tighter leading-none">Net Disbursal Registry</h4>
                  <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest mt-4">Verified Liabilities for {monthName} {sheetYear}</p>
               </div>
               <div className="bg-slate-950 text-white px-12 py-6 rounded-[3rem] text-right shadow-2xl">
                  <p className="text-[9px] font-black text-slate-500 uppercase tracking-widest mb-1">Center Liability</p>
                  <p className="text-4xl font-black font-mono tracking-tighter italic">Rs {Math.round(employees.reduce((s, e) => s + calculatePayMetrics(e).netPay, 0)).toLocaleString()}</p>
               </div>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-left">
                <thead>
                  <tr className="bg-slate-50 text-[9px] font-black text-slate-400 uppercase tracking-[0.2em] border-b border-slate-100">
                    <th className="px-12 py-6">Roster Profile</th>
                    <th className="px-12 py-6">Load Metrics</th>
                    <th className="px-12 py-6 text-right">Daily Yield Value</th>
                    <th className="px-12 py-6 text-right">Net Payable</th>
                    <th className="px-12 py-6 text-right">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {employees.map(emp => {
                    const metrics = calculatePayMetrics(emp);
                    return (
                      <tr key={emp.id} className="hover:bg-slate-50/80 transition-all group">
                        <td className="px-12 py-10">
                           <p className="font-black text-slate-900 text-base uppercase italic leading-none">{emp.name}</p>
                           <p className="text-[9px] text-slate-400 font-black uppercase tracking-widest mt-3 opacity-60">{emp.role} • <span className="text-emerald-600 font-bold">{emp.workType} Model</span></p>
                        </td>
                        <td className="px-12 py-10">
                           <div className="flex gap-10">
                              <div className="flex flex-col"><span className="text-base font-black text-slate-900 font-mono italic">{metrics.effectiveDays}</span><span className="text-[8px] text-slate-400 uppercase font-black mt-1">Days</span></div>
                              <div className="flex flex-col"><span className="text-base font-black text-rose-500 font-mono italic">{metrics.absent}</span><span className="text-[8px] text-rose-300 uppercase font-black mt-1">Gaps</span></div>
                           </div>
                        </td>
                        <td className="px-12 py-10 text-right text-xs font-bold text-slate-300 font-mono italic">
                          Rs {Math.round(metrics.baseDailyRate).toLocaleString()}
                        </td>
                        <td className="px-12 py-10 text-right font-black text-slate-950 text-2xl font-mono tracking-tighter italic">
                          Rs {Math.round(metrics.netPay).toLocaleString()}
                        </td>
                        <td className="px-12 py-10 text-right">
                           <button 
                             onClick={() => { setPayingEmployee(emp); setPaymentAmount(Math.round(metrics.netPay)); }}
                             className="bg-emerald-600 text-white text-[10px] font-black uppercase px-8 py-4 rounded-2xl shadow-xl hover:bg-slate-950 transition-all italic active:scale-95 ml-auto"
                           >
                              Initialize Settlement
                           </button>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* Disbursal Modal */}
      {payingEmployee && (
        <div className="fixed inset-0 z-[150] flex items-center justify-center p-4 bg-slate-950/95 backdrop-blur-2xl">
          <div className="bg-white w-full max-w-md rounded-[4rem] shadow-2xl p-12 space-y-10 animate-in zoom-in-95 duration-300">
            <div className="text-center">
              <div className="w-24 h-24 bg-emerald-50 text-emerald-600 rounded-[2.5rem] flex items-center justify-center mx-auto mb-10 text-5xl shadow-inner">
                <i className="fa-solid fa-receipt"></i>
              </div>
              <h4 className="text-3xl font-black text-slate-950 uppercase italic tracking-tighter leading-none">Fiscal Audit</h4>
              <p className="text-slate-400 text-[10px] font-black uppercase tracking-[0.4em] mt-4">Authorized disbursal for {payingEmployee.name}</p>
            </div>

            <form onSubmit={handleDisbursePayment} className="space-y-8">
              <div className="bg-slate-50 p-12 rounded-[3rem] border border-slate-100 flex flex-col items-center shadow-inner relative overflow-hidden">
                <span className="text-[10px] font-black text-slate-400 uppercase tracking-widest mb-2 relative z-10">Calculated Man-Yield</span>
                <span className="text-5xl font-black text-slate-950 font-mono tracking-tighter italic relative z-10">Rs {paymentAmount.toLocaleString()}</span>
                <div className="absolute top-[-20%] left-[-20%] w-64 h-64 bg-emerald-400/5 blur-[80px] rounded-full"></div>
              </div>

              <div className="space-y-6">
                <div className="space-y-2">
                  <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest ml-6 italic">Cost Profit Center</label>
                  <select name="targetAssetId" required className="w-full bg-slate-50 border-2 border-slate-100 p-5 rounded-[1.8rem] text-xs font-black uppercase appearance-none focus:border-slate-950 outline-none transition-all">
                    <option value="">Consolidated Overheads</option>
                    {plots.concat(ponds as any).map(a => <option key={a.id} value={a.id}>{a.code} - {a.name}</option>)}
                  </select>
                </div>
                <div className="space-y-2">
                  <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest ml-6 italic">Ledger Identity</label>
                  <input name="remarks" required defaultValue={`SALARY: ${payingEmployee.name} | ${monthName} ${sheetYear}`} className="w-full bg-slate-50 border-2 border-slate-100 p-5 rounded-[1.8rem] text-xs font-black uppercase focus:border-slate-950 outline-none" />
                </div>
              </div>

              <div className="pt-4 space-y-4">
                 <button type="submit" className="w-full bg-slate-950 text-white py-6 rounded-[2rem] font-black uppercase tracking-[0.3em] shadow-2xl hover:bg-emerald-600 transition-all italic active:scale-95">Post Transaction</button>
                 <button type="button" onClick={() => setPayingEmployee(null)} className="w-full text-slate-300 font-black uppercase text-[10px] tracking-widest hover:text-rose-500">Discard Dispatch</button>
              </div>
            </form>
          </div>
        </div>
      )}

      {activeSubTab === 'directory' && (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-8 animate-in fade-in duration-500">
          {employees.map(emp => (
            <div key={emp.id} className="bg-white p-12 rounded-[3.5rem] border border-slate-200 shadow-sm hover:border-emerald-300 transition-all group relative overflow-hidden">
              <div className="flex items-start justify-between mb-10">
                <div className="w-20 h-20 rounded-[2.2rem] bg-slate-100 flex items-center justify-center text-slate-500 font-black text-3xl group-hover:bg-slate-950 group-hover:text-white transition-all duration-700">
                  {emp.name.charAt(0)}
                </div>
                <div className="flex gap-2">
                   <button onClick={() => { setEditingEmployee(emp); setIsModalOpen(true); }} className="w-12 h-12 rounded-2xl bg-white border border-slate-100 text-slate-400 hover:bg-blue-600 hover:text-white transition-all flex items-center justify-center text-xs shadow-sm"><i className="fa-solid fa-pen-nib"></i></button>
                   {canDeleteMasterData() && <button onClick={() => confirm(`Archive ${emp.name} from roster?`) && deleteEmployee(emp.id)} className="w-12 h-12 rounded-2xl bg-white border border-slate-100 text-slate-400 hover:bg-rose-500 hover:text-white transition-all flex items-center justify-center text-xs shadow-sm"><i className="fa-solid fa-trash-can"></i></button>}
                </div>
              </div>
              <h4 className="text-3xl font-black text-slate-900 tracking-tighter leading-none mb-3 uppercase italic">{emp.name}</h4>
              <div className="flex items-center gap-4">
                 <p className="text-[11px] text-emerald-600 font-black uppercase tracking-widest italic">{emp.role}</p>
                 <span className={`text-[9px] font-black px-4 py-1 rounded-full uppercase italic border ${emp.workType === 'Monthly' ? 'bg-indigo-50 text-indigo-700 border-indigo-100' : 'bg-orange-50 text-orange-700 border-orange-100'}`}>
                    {emp.workType} Model
                  </span>
              </div>
              <div className="mt-12 pt-10 border-t border-slate-50 flex justify-between items-center">
                 <span className="text-[10px] font-black text-slate-400 uppercase tracking-widest italic">Base Contract</span>
                 <span className="text-3xl font-black text-slate-950 font-mono tracking-tighter italic">Rs {emp.salary.toLocaleString()}</span>
              </div>
              <div className="absolute right-[-20%] bottom-[-20%] w-64 h-64 bg-emerald-500/5 blur-[100px] rounded-full group-hover:bg-emerald-500/10 transition-all"></div>
            </div>
          ))}
          <button onClick={() => { setEditingEmployee(null); setIsModalOpen(true); }} className="border-4 border-dashed border-slate-100 rounded-[3.5rem] p-16 flex flex-col items-center justify-center text-slate-200 hover:border-emerald-200 hover:text-emerald-500 transition-all group min-h-[340px]">
            <i className="fa-solid fa-user-plus text-6xl mb-8 group-hover:scale-110 transition-transform"></i>
            <span className="font-black text-xs uppercase tracking-[0.5em] italic">Register Fleet Member</span>
          </button>
        </div>
      )}

      {isModalOpen && (
        <div className="fixed inset-0 z-[150] flex items-center justify-center p-4 bg-slate-950/90 backdrop-blur-xl">
          <div className="bg-white w-full max-w-xl rounded-[4rem] shadow-2xl p-12 space-y-12 animate-in zoom-in-95 duration-300">
            <div className="flex justify-between items-center border-b border-slate-100 pb-8">
              <h4 className="text-4xl font-black text-slate-950 uppercase italic tracking-tighter leading-none">{editingEmployee ? 'Refine Profile' : 'Staff Onboarding'}</h4>
              <button onClick={() => { setIsModalOpen(false); setEditingEmployee(null); }} className="w-14 h-14 rounded-2xl bg-slate-50 flex items-center justify-center text-slate-400 hover:text-rose-500 transition-all shadow-sm"><i className="fa-solid fa-xmark text-xl"></i></button>
            </div>
            <form onSubmit={handlePersonnelSubmit} className="space-y-10">
              <div className="space-y-2">
                <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest ml-6 italic">Personnel Identity</label>
                <input name="name" defaultValue={editingEmployee?.name} type="text" required placeholder="Legal Name..." className="w-full bg-slate-50 border-2 border-slate-100 p-6 rounded-3xl text-sm font-black uppercase outline-none focus:border-slate-900 transition-all" />
              </div>
              <div className="grid grid-cols-2 gap-8">
                <div className="space-y-2">
                  <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest ml-6 italic">Operating Role</label>
                  <input name="role" defaultValue={editingEmployee?.role} type="text" required placeholder="e.g. Supervisor" className="w-full bg-slate-50 border-2 border-slate-100 p-6 rounded-3xl text-sm font-black uppercase outline-none focus:border-slate-900 transition-all" />
                </div>
                <div className="space-y-2">
                  <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest ml-6 italic">Load Model</label>
                  <select name="workType" defaultValue={editingEmployee?.workType} className="w-full bg-slate-50 border-2 border-slate-100 p-6 rounded-3xl text-sm font-black uppercase appearance-none outline-none focus:border-slate-900 transition-all">
                    <option value="Monthly">Retainer</option>
                    <option value="Daily">Daily Load</option>
                  </select>
                </div>
              </div>
              <div className="space-y-2">
                <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest ml-6 italic">Base Remuneration (Rs)</label>
                <input name="salary" defaultValue={editingEmployee?.salary} type="number" required placeholder="0.00" className="w-full bg-slate-50 border-2 border-slate-100 p-6 rounded-3xl text-sm font-black font-mono focus:border-slate-900 outline-none" />
              </div>
              <button type="submit" className="w-full bg-slate-950 text-white py-7 rounded-3xl font-black uppercase tracking-[0.5em] shadow-2xl italic active:scale-95 transition-all">
                Authorize Identity
              </button>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};

export default HRManagement;
