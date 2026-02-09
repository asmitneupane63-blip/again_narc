
import React, { useState, useMemo, useRef } from 'react';
import { useFarm } from '../context/FarmContext';
import { TaskStatus, Task, SessionStatus, InventoryItem } from '../types';
import * as XLSX from 'xlsx';

type ViewMode = 'KANBAN' | 'AGENDA' | 'ASSET';

interface ExcelTaskRow {
  Activity: string;
  'Asset Code': string;
  'Start Date': string;
  'End Date'?: string;
  Assignee: string;
}

const TaskBoard: React.FC = () => {
  const { tasks, sessions, plots, ponds, inventory, addTask, updateTask, updateTaskStatus, deleteTask, canDeleteOpsData } = useFarm();
  const [viewMode, setViewMode] = useState<ViewMode>('KANBAN');
  const [isExcelModalOpen, setIsExcelModalOpen] = useState(false);
  const [isTaskModalOpen, setIsTaskModalOpen] = useState(false);
  const [editingTask, setEditingTask] = useState<Task | null>(null);
  const [excelPreview, setExcelPreview] = useState<(ExcelTaskRow & { isValid: boolean, sessionId?: string, targetId?: string })[]>([]);
  const fileInputRef = useRef<HTMLInputElement>(null);

  // Stats Logic
  const metrics = useMemo(() => {
    const overdue = tasks.filter(t => t.status === TaskStatus.OVERDUE).length;
    const pending = tasks.filter(t => t.status === TaskStatus.PENDING).length;
    const completed = tasks.filter(t => t.status === TaskStatus.COMPLETED).length;
    const total = tasks.length;
    const efficiency = total > 0 ? Math.round((completed / total) * 100) : 0;

    return { total, pending, overdue, efficiency };
  }, [tasks]);

  const handleExcelUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = (evt) => {
      const bstr = evt.target?.result;
      const wb = XLSX.read(bstr, { type: 'binary' });
      const ws = wb.Sheets[wb.SheetNames[0]];
      const data = XLSX.utils.sheet_to_json<ExcelTaskRow>(ws);

      const processed = data.map(row => {
        const code = String(row['Asset Code']).trim().toUpperCase();
        const asset = plots.find(p => p.code.toUpperCase() === code) || ponds.find(p => p.code.toUpperCase() === code);
        const activeSess = sessions.find(s => s.targetId === asset?.id && s.status === SessionStatus.RUNNING);

        return {
          ...row,
          isValid: !!activeSess,
          sessionId: activeSess?.id,
          targetId: asset?.id
        };
      });

      setExcelPreview(processed);
      setIsExcelModalOpen(true);
    };
    reader.readAsBinaryString(file);
    if (fileInputRef.current) fileInputRef.current.value = '';
  };

  const commitImport = () => {
    const valid = excelPreview.filter(p => p.isValid);
    valid.forEach((row, idx) => {
      addTask({
        id: `task-bulk-${Date.now()}-${idx}`,
        sessionId: row.sessionId!,
        targetId: row.targetId!,
        name: row.Activity,
        startDate: String(row['Start Date']),
        endDate: String(row['End Date'] || row['Start Date']),
        assignedTo: row.Assignee || 'Staff',
        status: TaskStatus.PENDING
      });
    });
    setIsExcelModalOpen(false);
    setExcelPreview([]);
  };

  const handleSaveTask = (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const formData = new FormData(e.currentTarget);
    const targetId = formData.get('targetId') as string;
    const session = sessions.find(s => s.targetId === targetId && s.status === SessionStatus.RUNNING);
    
    const consumptionItemId = formData.get('consumptionItemId') as string;
    const consumptionQty = Number(formData.get('consumptionQty'));

    const taskData: Task = {
      id: editingTask?.id || `task-${Date.now()}`,
      sessionId: session?.id || 'GLOBAL',
      targetId: targetId,
      name: formData.get('name') as string,
      startDate: formData.get('startDate') as string,
      endDate: formData.get('endDate') as string,
      assignedTo: formData.get('assignedTo') as string,
      status: editingTask?.status || TaskStatus.PENDING,
      consumption: (consumptionItemId && consumptionQty > 0) ? {
        itemId: consumptionItemId,
        quantity: consumptionQty
      } : undefined
    };

    if (editingTask) updateTask(taskData);
    else addTask(taskData);
    
    setIsTaskModalOpen(false);
    setEditingTask(null);
  };

  return (
    <div className="space-y-8 animate-in fade-in duration-700 pb-24">
      {/* Header Command Strip */}
      <div className="bg-slate-950 rounded-[3.5rem] p-10 text-white shadow-2xl relative overflow-hidden">
        <div className="relative z-10 flex flex-col lg:flex-row justify-between items-center gap-10">
          <div>
            <h3 className="text-4xl font-black uppercase tracking-tighter italic leading-none">Operations Command</h3>
            <p className="text-slate-500 text-[10px] font-black uppercase tracking-[0.4em] mt-3 italic">Strategy Execution & Fleet Scheduling</p>
          </div>
          
          <div className="flex flex-wrap gap-4 items-center">
            <div className="flex gap-2 mr-6 border-r border-white/10 pr-6">
              <div className="text-center px-4">
                <p className="text-[9px] font-black text-slate-500 uppercase mb-1">Queue</p>
                <p className="text-xl font-black">{metrics.pending}</p>
              </div>
              <div className="text-center px-4">
                <p className="text-[9px] font-black text-rose-500 uppercase mb-1">Overdue</p>
                <p className="text-xl font-black text-rose-500">{metrics.overdue}</p>
              </div>
              <div className="text-center px-4">
                <p className="text-[9px] font-black text-emerald-400 uppercase mb-1">Score</p>
                <p className="text-xl font-black text-emerald-400">{metrics.efficiency}%</p>
              </div>
            </div>

            <div className="flex gap-3">
              <button 
                onClick={() => { setEditingTask(null); setIsTaskModalOpen(true); }}
                className="bg-white text-slate-950 hover:bg-emerald-50 px-8 py-4 rounded-2xl font-black uppercase text-[10px] tracking-widest transition-all shadow-xl active:scale-95 italic"
              >
                <i className="fa-solid fa-plus-circle mr-2 text-emerald-500"></i> Manual Dispatch
              </button>
              <input type="file" ref={fileInputRef} onChange={handleExcelUpload} className="hidden" accept=".xlsx, .xls" />
              <button 
                onClick={() => fileInputRef.current?.click()}
                className="bg-emerald-500 hover:bg-emerald-600 text-white px-8 py-4 rounded-2xl font-black uppercase text-[10px] tracking-widest transition-all shadow-xl shadow-emerald-500/20 active:scale-95 italic"
              >
                <i className="fa-solid fa-file-excel mr-2"></i> Upload Matrix
              </button>
            </div>
          </div>
        </div>
        <div className="absolute right-[-5%] top-[-10%] w-96 h-96 bg-emerald-500/5 blur-[120px] rounded-full"></div>
      </div>

      {/* View Switcher Bar */}
      <div className="flex flex-col md:flex-row justify-between items-center gap-6 bg-white p-6 rounded-[2.5rem] border border-slate-200 shadow-sm">
        <div className="flex bg-slate-100 p-1.5 rounded-2xl border border-slate-200">
          {[
            { id: 'KANBAN', label: 'Kanban board', icon: 'fa-columns' },
            { id: 'AGENDA', label: 'Daily Agenda', icon: 'fa-calendar-day' },
            { id: 'ASSET', label: 'Asset Matrix', icon: 'fa-box-open' }
          ].map((v) => (
            <button 
              key={v.id}
              onClick={() => setViewMode(v.id as ViewMode)}
              className={`px-8 py-2.5 rounded-xl text-[10px] font-black uppercase transition-all flex items-center gap-2 ${viewMode === v.id ? 'bg-white shadow-xl text-slate-900 border border-slate-200' : 'text-slate-500 hover:text-slate-800'}`}
            >
              <i className={`fa-solid ${v.icon}`}></i>
              {v.label}
            </button>
          ))}
        </div>
      </div>

      {/* Content Engine */}
      <div className="animate-in fade-in duration-700">
        {viewMode === 'KANBAN' && <KanbanView tasks={tasks} onEdit={(t: Task) => { setEditingTask(t); setIsTaskModalOpen(true); }} />}
        {viewMode === 'AGENDA' && <AgendaView tasks={tasks} onEdit={(t: Task) => { setEditingTask(t); setIsTaskModalOpen(true); }} />}
        {viewMode === 'ASSET' && <AssetView tasks={tasks} plots={plots} ponds={ponds} onEdit={(t: Task) => { setEditingTask(t); setIsTaskModalOpen(true); }} />}
      </div>

      {/* Manual Task Modal */}
      {isTaskModalOpen && (
        <div className="fixed inset-0 z-[250] flex items-center justify-center p-4 bg-slate-950/90 backdrop-blur-xl">
           <div className="bg-white w-full max-w-2xl rounded-[4rem] shadow-2xl p-12 space-y-10 animate-in zoom-in-95 duration-300">
              <div className="flex justify-between items-center border-b border-slate-100 pb-8">
                 <div>
                    <h4 className="text-3xl font-black text-slate-950 uppercase italic tracking-tighter">{editingTask ? 'Modify Operation' : 'Schedule Dispatch'}</h4>
                    <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest mt-3">Defining Operational Protocol & Assets</p>
                 </div>
                 <button onClick={() => setIsTaskModalOpen(false)} className="w-16 h-16 rounded-[2rem] bg-slate-50 flex items-center justify-center text-slate-400 hover:text-rose-500 transition-all shadow-sm">
                    <i className="fa-solid fa-xmark text-2xl"></i>
                 </button>
              </div>
              <form onSubmit={handleSaveTask} className="space-y-6">
                 <div className="grid grid-cols-2 gap-6">
                    <div className="space-y-2">
                      <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest ml-4">Target Asset</label>
                      <select name="targetId" required defaultValue={editingTask?.targetId} className="w-full bg-slate-50 border-2 border-slate-100 p-5 rounded-[1.8rem] text-xs font-black uppercase outline-none focus:border-slate-950 appearance-none">
                         <option value="">Choose Site...</option>
                         <optgroup label="Plots">
                            {plots.map(p => <option key={p.id} value={p.id}>{p.code} - {p.name}</option>)}
                         </optgroup>
                         <optgroup label="Ponds">
                            {ponds.map(p => <option key={p.id} value={p.id}>{p.code} - {p.name}</option>)}
                         </optgroup>
                      </select>
                    </div>
                    <div className="space-y-2">
                      <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest ml-4">Activity Name</label>
                      <input name="name" required defaultValue={editingTask?.name} placeholder="e.g. Fertilizer App" className="w-full bg-slate-50 border-2 border-slate-100 p-5 rounded-[1.8rem] text-xs font-black uppercase outline-none focus:border-slate-950" />
                    </div>
                 </div>

                 <div className="grid grid-cols-2 gap-6">
                    <div className="space-y-2">
                      <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest ml-4">Assigned Operator</label>
                      <input name="assignedTo" required defaultValue={editingTask?.assignedTo} placeholder="Personnel Name" className="w-full bg-slate-50 border-2 border-slate-100 p-5 rounded-[1.8rem] text-xs font-black uppercase outline-none focus:border-slate-950" />
                    </div>
                    <div className="space-y-2 bg-slate-50/50 p-4 rounded-3xl border border-slate-100">
                       <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest ml-2 mb-2 block">Material Logistics</label>
                       <div className="flex gap-2">
                         <select name="consumptionItemId" defaultValue={editingTask?.consumption?.itemId} className="flex-1 bg-white border-2 border-slate-100 p-4 rounded-2xl text-[10px] font-black uppercase outline-none focus:border-emerald-500 appearance-none ring-1 ring-emerald-500/5">
                            <option value="">-- No Stock Use --</option>
                            {inventory.filter(i => ['Fertilizer', 'Seed', 'Feed', 'Consumable', 'Medicine'].includes(i.category)).map(i => (
                               <option key={i.id} value={i.id}>{i.name} ({i.quantity} {i.unit})</option>
                            ))}
                         </select>
                         <input name="consumptionQty" type="number" step="0.01" min="0" defaultValue={editingTask?.consumption?.quantity} placeholder="Qty" className="w-20 bg-white border-2 border-slate-100 p-4 rounded-2xl text-[10px] font-black font-mono outline-none focus:border-emerald-500" />
                       </div>
                       <p className="text-[8px] font-black text-emerald-600 uppercase mt-2 ml-2 italic tracking-tighter">* Inventory deducted only upon completion</p>
                    </div>
                 </div>

                 <div className="grid grid-cols-2 gap-6">
                    <div className="space-y-2">
                      <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest ml-4">Window Start</label>
                      <input name="startDate" type="date" required defaultValue={editingTask?.startDate || new Date().toISOString().split('T')[0]} className="w-full bg-slate-50 border-2 border-slate-100 p-5 rounded-[1.8rem] text-xs font-black font-mono" />
                    </div>
                    <div className="space-y-2">
                      <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest ml-4">Window End</label>
                      <input name="endDate" type="date" required defaultValue={editingTask?.endDate || new Date().toISOString().split('T')[0]} className="w-full bg-slate-50 border-2 border-slate-100 p-5 rounded-[1.8rem] text-xs font-black font-mono" />
                    </div>
                 </div>

                 <button type="submit" className="w-full bg-slate-950 text-white py-6 rounded-[2rem] font-black uppercase tracking-widest shadow-2xl hover:bg-emerald-600 transition-all italic active:scale-95">Authorize Operation</button>
              </form>
           </div>
        </div>
      )}

      {/* Excel Ingestion Terminal */}
      {isExcelModalOpen && (
        <div className="fixed inset-0 z-[200] flex items-center justify-center p-4 bg-slate-950/95 backdrop-blur-2xl">
           <div className="bg-white w-full max-w-6xl rounded-[4rem] shadow-2xl flex flex-col max-h-[90vh] overflow-hidden animate-in zoom-in-95 duration-300">
              <div className="p-12 border-b border-slate-100 flex justify-between items-center bg-slate-50/30">
                 <div>
                    <h4 className="text-3xl font-black text-slate-950 uppercase italic tracking-tighter">Ingestion Terminal</h4>
                    <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest mt-2">Verifying operational payload against active sessions</p>
                 </div>
                 <button onClick={() => setIsExcelModalOpen(false)} className="w-16 h-16 rounded-[2rem] bg-slate-100 text-slate-400 hover:text-rose-500 transition-all flex items-center justify-center">
                    <i className="fa-solid fa-xmark text-2xl"></i>
                 </button>
              </div>
              <div className="flex-1 overflow-y-auto p-8">
                <table className="w-full text-left">
                  <thead className="sticky top-0 bg-white z-10 border-b-2 border-slate-950">
                    <tr className="text-[10px] font-black text-slate-500 uppercase tracking-widest">
                      <th className="px-8 py-4">Status</th>
                      <th className="px-8 py-4">Activity</th>
                      <th className="px-8 py-4">Asset Code</th>
                      <th className="px-8 py-4">Window</th>
                      <th className="px-8 py-4">Operator</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {excelPreview.map((row, idx) => (
                      <tr key={idx} className={`text-xs ${!row.isValid ? 'bg-rose-50/50' : 'hover:bg-slate-50/50'} transition-colors`}>
                        <td className="px-8 py-6">
                          {row.isValid ? (
                            <span className="text-emerald-500 font-black uppercase text-[9px] flex items-center gap-2">
                               <i className="fa-solid fa-circle-check"></i> Validated
                            </span>
                          ) : (
                            <span className="text-rose-500 font-black uppercase text-[9px] flex items-center gap-2">
                               <i className="fa-solid fa-triangle-exclamation"></i> Orphan
                            </span>
                          )}
                        </td>
                        <td className="px-8 py-6 font-black text-slate-950 uppercase italic">{row.Activity}</td>
                        <td className="px-8 py-6 font-mono text-slate-500">{row['Asset Code']}</td>
                        <td className="px-8 py-6 font-mono">{row['Start Date']} → {row['End Date'] || '---'}</td>
                        <td className="px-8 py-6 italic font-bold">{row.Assignee}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              <div className="p-12 bg-slate-950 text-white flex justify-between items-center rounded-b-[4rem]">
                <p className="text-[10px] font-black text-slate-500 uppercase tracking-widest italic">
                  Total Payload: {excelPreview.length} | Ready: {excelPreview.filter(p=>p.isValid).length}
                </p>
                <div className="flex gap-4">
                   <button onClick={() => setIsExcelModalOpen(false)} className="px-10 py-5 rounded-2xl text-[10px] font-black text-slate-400 uppercase tracking-widest">Abort</button>
                   <button 
                     onClick={commitImport}
                     disabled={excelPreview.filter(p=>p.isValid).length === 0}
                     className="bg-emerald-500 text-white px-12 py-5 rounded-[2rem] font-black uppercase text-[11px] tracking-widest shadow-2xl shadow-emerald-500/20 hover:bg-emerald-600 transition-all disabled:opacity-30 italic"
                   >
                     Authorize Bulk Ingestion
                   </button>
                </div>
              </div>
           </div>
        </div>
      )}
    </div>
  );
};

// --- View Sub-Components ---

const KanbanView = ({ tasks, onEdit }: any) => {
  const { updateTaskStatus, deleteTask, canDeleteOpsData, plots, ponds, inventory } = useFarm();
  
  const columns = [
    { status: TaskStatus.PENDING, label: 'Pending queue', icon: 'fa-clock' },
    { status: TaskStatus.OVERDUE, label: 'Past deadline', icon: 'fa-fire-extinguisher' },
    { status: TaskStatus.COMPLETED, label: 'Execution log', icon: 'fa-check-double' }
  ];

  return (
    <div className="grid grid-cols-1 lg:grid-cols-3 gap-8 items-start">
      {columns.map(col => (
        <div key={col.status} className="bg-slate-100/50 rounded-[2.5rem] p-6 min-h-[600px] border-2 border-dashed border-slate-200">
           <div className="flex justify-between items-center mb-6 px-4">
              <h5 className="text-[11px] font-black text-slate-950 uppercase italic tracking-tighter flex items-center gap-2">
                 <i className={`fa-solid ${col.icon} ${col.status === TaskStatus.OVERDUE ? 'text-rose-500' : 'text-slate-400'}`}></i>
                 {col.label}
              </h5>
              <span className="bg-white px-3 py-1 rounded-lg text-[10px] font-black border border-slate-200 shadow-sm">
                {tasks.filter(t => t.status === col.status).length}
              </span>
           </div>
           <div className="space-y-4">
             {tasks.filter(t => t.status === col.status).map(task => (
                <TaskCard 
                  key={task.id} 
                  task={task} 
                  onComplete={() => updateTaskStatus(task.id, TaskStatus.COMPLETED)}
                  onEdit={() => onEdit(task)}
                  onDelete={() => confirm('Archive this record?') && deleteTask(task.id)}
                  canDelete={canDeleteOpsData()}
                  asset={plots.find(p => p.id === task.targetId) || ponds.find(p => p.id === task.targetId)}
                  inventory={inventory}
                />
             ))}
           </div>
        </div>
      ))}
    </div>
  );
};

const AgendaView = ({ tasks, onEdit }: any) => {
  const { plots, ponds, updateTaskStatus, deleteTask, canDeleteOpsData, inventory } = useFarm();
  const sortedDates = useMemo(() => {
    const groups: Record<string, Task[]> = {};
    tasks.forEach(t => {
      const d = t.startDate;
      if (!groups[d]) groups[d] = [];
      groups[d].push(t);
    });
    return Object.keys(groups).sort((a, b) => b.localeCompare(a)).map(d => ({ date: d, items: groups[d] }));
  }, [tasks]);

  return (
    <div className="max-w-4xl mx-auto space-y-12">
      {sortedDates.map(group => (
        <div key={group.date} className="relative pl-12 border-l-2 border-slate-100">
           <div className="absolute left-[-9px] top-0 w-4 h-4 rounded-full bg-slate-950 border-4 border-white shadow-sm"></div>
           <h4 className="text-xl font-black text-slate-950 uppercase italic tracking-tighter mb-6 font-mono">{group.date}</h4>
           <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              {group.items.map(task => (
                 <TaskCard 
                   key={task.id} 
                   task={task} 
                   compact
                   onComplete={() => updateTaskStatus(task.id, TaskStatus.COMPLETED)}
                   onEdit={() => onEdit(task)}
                   onDelete={() => confirm('Archive this record?') && deleteTask(task.id)}
                   canDelete={canDeleteOpsData()}
                   asset={plots.find(p => p.id === task.targetId) || ponds.find(p => p.id === task.targetId)}
                   inventory={inventory}
                 />
              ))}
           </div>
        </div>
      ))}
    </div>
  );
};

const AssetView = ({ tasks, plots, ponds, onEdit }: any) => {
  const { updateTaskStatus, deleteTask, canDeleteOpsData, inventory } = useFarm();
  const allAssets = [...plots, ...ponds];
  
  return (
    <div className="space-y-10">
      {allAssets.map(asset => {
        const assetTasks = tasks.filter(t => t.targetId === asset.id);
        if (assetTasks.length === 0) return null;

        return (
          <div key={asset.id} className="bg-white rounded-[3rem] border border-slate-200 overflow-hidden shadow-sm">
             <div className="p-8 border-b border-slate-100 bg-slate-50/50 flex justify-between items-center">
                <div className="flex items-center gap-4">
                   <span className="bg-slate-950 text-white px-4 py-1.5 rounded-xl font-mono text-[10px] font-black uppercase">{asset.code}</span>
                   <h4 className="text-xl font-black text-slate-950 uppercase italic tracking-tighter">{asset.name}</h4>
                </div>
                <span className="text-[10px] font-black text-slate-400 uppercase tracking-widest">{assetTasks.length} Operations</span>
             </div>
             <div className="p-8 grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-6">
                {assetTasks.map(task => (
                   <TaskCard 
                     key={task.id} 
                     task={task} 
                     asset={asset}
                     onComplete={() => updateTaskStatus(task.id, TaskStatus.COMPLETED)}
                     onEdit={() => onEdit(task)}
                     onDelete={() => confirm('Archive this record?') && deleteTask(task.id)}
                     canDelete={canDeleteOpsData()}
                     inventory={inventory}
                   />
                ))}
             </div>
          </div>
        );
      })}
    </div>
  );
};

const TaskCard = ({ task, onComplete, onEdit, onDelete, canDelete, asset, inventory, compact = false }: any) => {
  const isCompleted = task.status === TaskStatus.COMPLETED;
  const isOverdue = task.status === TaskStatus.OVERDUE;
  const linkedItem = inventory?.find((i: any) => i.id === task.consumption?.itemId);

  return (
    <div className={`bg-white rounded-[2rem] border-2 transition-all p-8 relative overflow-hidden group ${
      isCompleted ? 'border-emerald-100 opacity-60' : isOverdue ? 'border-rose-100 shadow-rose-200/20' : 'border-slate-50 shadow-sm'
    }`}>
      <div className="flex justify-between items-start mb-6">
        <span className="bg-slate-100 text-slate-500 text-[8px] font-black px-3 py-1 rounded-lg uppercase tracking-widest font-mono">
           {asset?.code || 'GEN-OPS'}
        </span>
        <div className="flex gap-2">
           {!isCompleted && onComplete && (
             <button onClick={onComplete} className="w-8 h-8 rounded-xl bg-emerald-600 text-white flex items-center justify-center text-[10px] shadow-lg hover:bg-slate-950 transition-all" title="Mark as Finished & Deduct Inventory">
                <i className="fa-solid fa-check"></i>
             </button>
           )}
           <button onClick={onEdit} className="w-8 h-8 rounded-xl bg-slate-50 text-slate-400 hover:bg-blue-600 hover:text-white transition-all flex items-center justify-center text-[10px]">
              <i className="fa-solid fa-pen"></i>
           </button>
           {canDelete && onDelete && (
             <button onClick={onDelete} className="w-8 h-8 rounded-xl bg-slate-50 text-slate-400 hover:bg-rose-500 hover:text-white transition-all flex items-center justify-center text-[10px]">
                <i className="fa-solid fa-trash"></i>
             </button>
           )}
        </div>
      </div>
      
      <h5 className={`text-lg font-black tracking-tighter leading-tight uppercase italic ${isCompleted ? 'text-slate-400 line-through' : 'text-slate-950'}`}>
        {task.name}
      </h5>

      {task.consumption && (
        <div className="mt-4 flex flex-wrap gap-2">
          <span className="inline-flex items-center px-3 py-1.5 rounded-xl bg-emerald-50 border border-emerald-100 text-emerald-700 text-[9px] font-black uppercase italic shadow-sm">
            <i className="fa-solid fa-flask-vial mr-2"></i> 
            {task.consumption.quantity} {linkedItem?.unit || 'Units'} {linkedItem?.name ? `of ${linkedItem.name}` : ''}
          </span>
          {isCompleted && (
            <span className="inline-flex items-center px-3 py-1.5 rounded-xl bg-slate-100 text-slate-500 text-[8px] font-black uppercase">
               <i className="fa-solid fa-check-double mr-1"></i> Stock Updated
            </span>
          )}
        </div>
      )}
      
      <div className="mt-8 pt-6 border-t border-slate-50 flex justify-between items-center">
         <div className="flex items-center gap-3">
            <div className="w-8 h-8 rounded-full bg-slate-50 flex items-center justify-center text-[10px] font-black text-slate-400 border border-slate-100">
               {task.assignedTo?.charAt(0) || 'S'}
            </div>
            <span className="text-[9px] font-black text-slate-500 uppercase tracking-widest">{task.assignedTo || 'Staff'}</span>
         </div>
         <span className="text-[9px] font-black text-slate-400 font-mono italic">{task.startDate}</span>
      </div>
    </div>
  );
};

export default TaskBoard;
