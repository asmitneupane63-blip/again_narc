
import React, { createContext, useContext, useState, useEffect } from 'react';
import { 
  Plot, Pond, Group, CropSession, FishSession, Task, 
  Employee, Attendance, Expense, Sale, FeedRecord,
  SessionStatus, TaskStatus, EntityType, User, InventoryItem, Party,
  MortalityRecord, DiseaseRecord
} from '../types';
import { 
  mockPlots, mockPonds, mockGroups, mockSessions, 
  mockTasks, mockEmployees, mockAttendance, 
  mockExpenses, mockSales, mockFeedRecords 
} from '../store';

interface FarmContextType {
  plots: Plot[];
  ponds: Pond[];
  groups: Group[];
  sessions: (CropSession | FishSession)[];
  tasks: Task[];
  employees: Employee[];
  attendance: Attendance[];
  expenses: Expense[];
  sales: Sale[];
  feedRecords: FeedRecord[];
  mortalityRecords: MortalityRecord[];
  diseaseRecords: DiseaseRecord[];
  inventory: InventoryItem[];
  parties: Party[];
  currentUser: User | null;
  fiscalYear: string;
  setFiscalYear: (year: string) => void;
  selectedAssetIds: string[];
  toggleSelectedAsset: (id: string) => void;
  clearSelection: () => void;
  login: (username: string, password: string) => boolean;
  logout: () => void;

  // Data Persistence
  exportSystemData: () => void;
  importSystemData: (file: File) => Promise<boolean>;

  // Asset CRUD
  addPlot: (plot: Plot) => void;
  updatePlot: (plot: Plot) => void;
  deletePlot: (id: string) => void;
  addPond: (pond: Pond) => void;
  updatePond: (pond: Pond) => void;
  deletePond: (id: string) => void;
  addGroup: (group: Group) => void;
  updateGroup: (group: Group) => void;
  deleteGroup: (id: string) => void;

  // Session & Task CRUD
  addSession: (session: CropSession | FishSession) => void;
  updateSession: (session: CropSession | FishSession) => void;
  deleteSession: (id: string) => void;
  addTask: (task: Task) => void;
  updateTask: (task: Task) => void;
  deleteTask: (id: string) => void;
  updateTaskStatus: (taskId: string, status: TaskStatus) => void;

  // Finance CRUD
  addExpense: (expense: Expense) => void;
  updateExpense: (expense: Expense) => void;
  deleteExpense: (id: string) => void;
  addSale: (sale: Sale) => void;
  updateSale: (sale: Sale) => void;
  deleteSale: (id: string) => void;

  // Biological CRUD
  addFeedRecord: (record: FeedRecord) => void;
  updateFeedRecord: (record: FeedRecord) => void;
  deleteFeedRecord: (id: string) => void;
  addMortalityRecord: (record: MortalityRecord) => void;
  updateMortalityRecord: (record: MortalityRecord) => void;
  deleteMortalityRecord: (id: string) => void;
  addDiseaseRecord: (record: DiseaseRecord) => void;
  updateDiseaseRecord: (record: DiseaseRecord) => void;
  deleteDiseaseRecord: (id: string) => void;

  // HR & Inventory CRUD
  addEmployee: (employee: Employee) => void;
  updateEmployee: (employee: Employee) => void;
  deleteEmployee: (id: string) => void;
  markAttendance: (attendance: Attendance) => void;
  deleteAttendance: (id: string) => void;
  addInventoryItem: (item: InventoryItem) => void;
  updateInventoryItem: (item: InventoryItem) => void;
  deleteInventoryItem: (id: string) => void;
  addParty: (party: Party) => void;
  updateParty: (party: Party) => void;
  deleteParty: (id: string) => void;

  canDeleteMasterData: () => boolean;
  canDeleteOpsData: () => boolean;
}

const FarmContext = createContext<FarmContextType | undefined>(undefined);

export const FarmProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [currentUser, setCurrentUser] = useState<User | null>(() => {
    const saved = localStorage.getItem('narc_user');
    return saved ? JSON.parse(saved) : null;
  });

  const [fiscalYear, setFiscalYear] = useState<string>(() => localStorage.getItem('narc_fy') || '2024-25');
  
  const load = (key: string, def: any) => {
    const s = localStorage.getItem(key);
    return s ? JSON.parse(s) : def;
  };

  const [plots, setPlots] = useState<Plot[]>(() => load('narc_plots', mockPlots));
  const [ponds, setPonds] = useState<Pond[]>(() => load('narc_ponds', mockPonds));
  const [groups, setGroups] = useState<Group[]>(() => load('narc_groups', mockGroups));
  const [sessions, setSessions] = useState<(CropSession | FishSession)[]>(() => load('narc_sessions', mockSessions));
  const [tasks, setTasks] = useState<Task[]>(() => load('narc_tasks', mockTasks));
  const [employees, setEmployees] = useState<Employee[]>(() => load('narc_employees', mockEmployees));
  const [attendance, setAttendance] = useState<Attendance[]>(() => load('narc_attendance', mockAttendance));
  const [expenses, setExpenses] = useState<Expense[]>(() => load('narc_expenses', mockExpenses));
  const [sales, setSales] = useState<Sale[]>(() => load('narc_sales', mockSales));
  const [feedRecords, setFeedRecords] = useState<FeedRecord[]>(() => load('narc_feed_records', mockFeedRecords));
  const [mortalityRecords, setMortalityRecords] = useState<MortalityRecord[]>(() => load('narc_mortality_records', []));
  const [diseaseRecords, setDiseaseRecords] = useState<DiseaseRecord[]>(() => load('narc_disease_records', []));
  const [inventory, setInventory] = useState<InventoryItem[]>(() => load('narc_inventory', []));
  const [parties, setParties] = useState<Party[]>(() => load('narc_parties', []));
  const [selectedAssetIds, setSelectedAssetIds] = useState<string[]>([]);

  useEffect(() => {
    localStorage.setItem('narc_fy', fiscalYear);
    localStorage.setItem('narc_plots', JSON.stringify(plots));
    localStorage.setItem('narc_ponds', JSON.stringify(ponds));
    localStorage.setItem('narc_groups', JSON.stringify(groups));
    localStorage.setItem('narc_sessions', JSON.stringify(sessions));
    localStorage.setItem('narc_tasks', JSON.stringify(tasks));
    localStorage.setItem('narc_expenses', JSON.stringify(expenses));
    localStorage.setItem('narc_sales', JSON.stringify(sales));
    localStorage.setItem('narc_feed_records', JSON.stringify(feedRecords));
    localStorage.setItem('narc_mortality_records', JSON.stringify(mortalityRecords));
    localStorage.setItem('narc_disease_records', JSON.stringify(diseaseRecords));
    localStorage.setItem('narc_employees', JSON.stringify(employees));
    localStorage.setItem('narc_attendance', JSON.stringify(attendance));
    localStorage.setItem('narc_inventory', JSON.stringify(inventory));
    localStorage.setItem('narc_parties', JSON.stringify(parties));
  }, [fiscalYear, plots, ponds, groups, sessions, tasks, expenses, sales, feedRecords, mortalityRecords, diseaseRecords, employees, attendance, inventory, parties]);

  const canDeleteMasterData = () => currentUser?.role === 'ADMIN';
  const canDeleteOpsData = () => currentUser?.role === 'ADMIN' || currentUser?.role === 'MANAGER';

  const login = (username: string, password: string): boolean => {
    if (password === `${username}123`) {
      const user: User = { 
        id: `u-${Date.now()}`, 
        username, 
        role: username === 'admin' ? 'ADMIN' : username === 'manager' ? 'MANAGER' : 'SUPERVISOR', 
        name: username.toUpperCase() 
      };
      setCurrentUser(user);
      localStorage.setItem('narc_user', JSON.stringify(user));
      return true;
    }
    return false;
  };

  const logout = () => { setCurrentUser(null); localStorage.removeItem('narc_user'); };
  const toggleSelectedAsset = (id: string) => setSelectedAssetIds(prev => prev.includes(id) ? prev.filter(i => i !== id) : [...prev, id]);
  const clearSelection = () => setSelectedAssetIds([]);

  // Integrated CRUD Operations
  const addPlot = (p: Plot) => setPlots(prev => [...prev, p]);
  const updatePlot = (p: Plot) => setPlots(prev => prev.map(i => i.id === p.id ? p : i));
  const deletePlot = (id: string) => setPlots(prev => prev.filter(i => i.id !== id));

  const addPond = (p: Pond) => setPonds(prev => [...prev, p]);
  const updatePond = (p: Pond) => setPonds(prev => prev.map(i => i.id === p.id ? p : i));
  const deletePond = (id: string) => setPonds(prev => prev.filter(i => i.id !== id));

  const addGroup = (g: Group) => setGroups(prev => [...prev, g]);
  const updateGroup = (g: Group) => setGroups(prev => prev.map(i => i.id === g.id ? g : i));
  const deleteGroup = (id: string) => setGroups(prev => prev.filter(i => i.id !== id));

  const addSession = (s: any) => setSessions(prev => [s, ...prev]);
  const updateSession = (s: any) => setSessions(prev => prev.map(i => i.id === s.id ? s : i));
  const deleteSession = (id: string) => setSessions(prev => prev.filter(i => i.id !== id));

  const addTask = (t: Task) => setTasks(prev => [t, ...prev]);
  const updateTask = (t: Task) => setTasks(prev => prev.map(i => i.id === t.id ? t : i));
  const deleteTask = (id: string) => {
    const task = tasks.find(t => t.id === id);
    if (task?.status === TaskStatus.COMPLETED && task.consumption) {
      // Re-add stock if a completed task is deleted
      setInventory(prev => prev.map(i => i.id === task.consumption?.itemId ? { ...i, quantity: i.quantity + task.consumption.quantity } : i));
    }
    setTasks(prev => prev.filter(i => i.id !== id));
  };
  
  const updateTaskStatus = (taskId: string, status: TaskStatus) => {
    setTasks(prev => prev.map(t => {
      if (t.id === taskId) {
        const isCompleting = status === TaskStatus.COMPLETED && t.status !== TaskStatus.COMPLETED;
        if (isCompleting && t.consumption) {
          setInventory(inv => inv.map(i => i.id === t.consumption?.itemId ? { ...i, quantity: Math.max(0, i.quantity - t.consumption.quantity) } : i));
        }
        return { ...t, status, completionDate: isCompleting ? new Date().toISOString().split('T')[0] : t.completionDate };
      }
      return t;
    }));
  };

  const addExpense = (e: Expense) => setExpenses(prev => [e, ...prev]);
  const updateExpense = (e: Expense) => setExpenses(prev => prev.map(i => i.id === e.id ? e : i));
  const deleteExpense = (id: string) => setExpenses(prev => prev.filter(i => i.id !== id));

  const addSale = (s: Sale) => setSales(prev => [s, ...prev]);
  const updateSale = (s: Sale) => setSales(prev => prev.map(i => i.id === s.id ? s : i));
  const deleteSale = (id: string) => setSales(prev => prev.filter(i => i.id !== id));

  const addFeedRecord = (r: FeedRecord) => {
    setFeedRecords(prev => [r, ...prev]);
    if (r.inventoryItemId) setInventory(prev => prev.map(i => i.id === r.inventoryItemId ? { ...i, quantity: Math.max(0, i.quantity - r.quantity) } : i));
  };
  const updateFeedRecord = (r: FeedRecord) => setFeedRecords(prev => prev.map(i => i.id === r.id ? r : i));
  const deleteFeedRecord = (id: string) => setFeedRecords(prev => prev.filter(i => i.id !== id));

  const addMortalityRecord = (r: MortalityRecord) => setMortalityRecords(prev => [r, ...prev]);
  const updateMortalityRecord = (r: MortalityRecord) => setMortalityRecords(prev => prev.map(i => i.id === r.id ? r : i));
  const deleteMortalityRecord = (id: string) => setMortalityRecords(prev => prev.filter(i => i.id !== id));

  const addDiseaseRecord = (r: DiseaseRecord) => setDiseaseRecords(prev => [r, ...prev]);
  const updateDiseaseRecord = (r: DiseaseRecord) => setDiseaseRecords(prev => prev.map(i => i.id === r.id ? r : i));
  const deleteDiseaseRecord = (id: string) => setDiseaseRecords(prev => prev.filter(i => i.id !== id));

  const addEmployee = (e: Employee) => setEmployees(prev => [...prev, e]);
  const updateEmployee = (e: Employee) => setEmployees(prev => prev.map(i => i.id === e.id ? e : i));
  const deleteEmployee = (id: string) => setEmployees(prev => prev.filter(i => i.id !== id));

  const markAttendance = (a: Attendance) => setAttendance(prev => {
    const idx = prev.findIndex(item => item.employeeId === a.employeeId && item.date === a.date);
    if (idx > -1) { const next = [...prev]; next[idx] = a; return next; }
    return [a, ...prev];
  });
  const deleteAttendance = (id: string) => setAttendance(prev => prev.filter(i => i.id !== id));

  const addInventoryItem = (i: InventoryItem) => setInventory(prev => [i, ...prev]);
  const updateInventoryItem = (i: InventoryItem) => setInventory(prev => prev.map(item => item.id === i.id ? i : item));
  const deleteInventoryItem = (id: string) => setInventory(prev => prev.filter(i => i.id !== id));

  const addParty = (p: Party) => setParties(prev => [p, ...prev]);
  const updateParty = (p: Party) => setParties(prev => prev.map(i => i.id === p.id ? p : i));
  const deleteParty = (id: string) => setParties(prev => prev.filter(i => i.id !== id));

  const exportSystemData = () => {
    const data = { plots, ponds, groups, sessions, tasks, employees, attendance, expenses, sales, feedRecords, mortalityRecords, diseaseRecords, inventory, parties };
    const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `NARC_BACKUP_${new Date().toISOString().split('T')[0]}.json`;
    link.click();
  };

  const importSystemData = async (file: File) => {
    try {
      const text = await file.text();
      const data = JSON.parse(text);
      if (data.plots) {
        setPlots(data.plots); setPonds(data.ponds); setGroups(data.groups); setSessions(data.sessions);
        setTasks(data.tasks); setExpenses(data.expenses); setSales(data.sales);
        setEmployees(data.employees); setAttendance(data.attendance); setInventory(data.inventory);
        setParties(data.parties); setFeedRecords(data.feedRecords || []);
        setMortalityRecords(data.mortalityRecords || []); setDiseaseRecords(data.diseaseRecords || []);
        return true;
      }
      return false;
    } catch { return false; }
  };

  return (
    <FarmContext.Provider value={{
      plots, ponds, groups, sessions, tasks, employees, attendance, expenses, sales, feedRecords, mortalityRecords, diseaseRecords, inventory, parties, currentUser,
      fiscalYear, setFiscalYear, selectedAssetIds, toggleSelectedAsset, clearSelection, login, logout,
      exportSystemData, importSystemData,
      addPlot, updatePlot, deletePlot, addPond, updatePond, deletePond, addGroup, updateGroup, deleteGroup,
      addSession, updateSession, deleteSession, addTask, updateTask, deleteTask, updateTaskStatus, 
      addExpense, updateExpense, deleteExpense, addSale, updateSale, deleteSale, addFeedRecord, updateFeedRecord, deleteFeedRecord, 
      addMortalityRecord, updateMortalityRecord, deleteMortalityRecord, addDiseaseRecord, updateDiseaseRecord, deleteDiseaseRecord,
      addEmployee, updateEmployee, deleteEmployee, markAttendance, deleteAttendance,
      addInventoryItem, updateInventoryItem, deleteInventoryItem, addParty, updateParty, deleteParty,
      canDeleteMasterData, canDeleteOpsData
    }}>
      {children}
    </FarmContext.Provider>
  );
};

export const useFarm = () => {
  const context = useContext(FarmContext);
  if (!context) throw new Error('useFarm must be used within a FarmProvider');
  return context;
};
