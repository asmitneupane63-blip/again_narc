
import React from 'react';
import { useFarm } from '../context/FarmContext';

interface LayoutProps {
  children: React.ReactNode;
  activeTab: string;
  setActiveTab: (tab: string) => void;
}

const Layout: React.FC<LayoutProps> = ({ children, activeTab, setActiveTab }) => {
  const { logout, currentUser, fiscalYear, setFiscalYear } = useFarm();
  
  const navItems = [
    { id: 'dashboard', icon: 'fa-house-chimney', label: 'Home' },
    { id: 'farm-mgmt', icon: 'fa-seedling', label: 'Land & Fields' },
    { id: 'fish-mgmt', icon: 'fa-fish-fins', label: 'Ponds & Fish' },
    { id: 'inventory', icon: 'fa-boxes-stacked', label: 'Stock Room' },
    { id: 'sessions', icon: 'fa-clock-rotate-left', label: 'Growing Cycles' },
    { id: 'tasks', icon: 'fa-list-check', label: 'Work Log' },
    { id: 'hr', icon: 'fa-people-group', label: 'Team' },
    { id: 'finance', icon: 'fa-wallet', label: 'Money & Sales' },
  ];

  return (
    <div className="flex h-screen bg-[#F1F5F9] overflow-hidden font-sans antialiased text-slate-700">
      {/* Sidebar - Desktop */}
      <aside className="hidden md:flex flex-col w-64 bg-white border-r border-slate-200 shadow-sm">
        <div className="p-6 flex items-center gap-3">
          <div className="w-10 h-10 bg-emerald-500 rounded-xl flex items-center justify-center text-white shadow-lg">
            <i className="fa-solid fa-leaf text-lg"></i>
          </div>
          <div>
            <h1 className="font-extrabold text-lg text-slate-800 tracking-tight leading-none">NARC</h1>
            <p className="text-[10px] text-slate-400 font-bold uppercase tracking-widest mt-0.5">Farm Assistant</p>
          </div>
        </div>
        
        <nav className="flex-1 px-3 py-4 space-y-1 overflow-y-auto custom-scrollbar">
          {navItems.map((item) => (
            <button
              key={item.id}
              onClick={() => setActiveTab(item.id)}
              className={`w-full flex items-center gap-3 px-4 py-3.5 rounded-xl transition-all duration-200 group ${
                activeTab === item.id 
                ? 'bg-emerald-50 text-emerald-700 shadow-sm border border-emerald-100' 
                : 'text-slate-500 hover:bg-slate-50 hover:text-slate-800'
              }`}
            >
              <i className={`fa-solid ${item.icon} w-5 text-center text-sm ${activeTab === item.id ? 'text-emerald-600' : 'text-slate-300 group-hover:text-slate-500'}`}></i>
              <span className="font-bold text-xs">{item.label}</span>
            </button>
          ))}
        </nav>

        <div className="p-4 bg-slate-50 border-t border-slate-200">
          <div className="bg-white p-3 rounded-xl mb-3 border border-slate-200 shadow-sm">
            <div className="flex items-center gap-3">
              <div className="w-8 h-8 rounded-lg bg-emerald-100 text-emerald-600 flex items-center justify-center font-bold text-xs">
                {currentUser?.name?.charAt(0)}
              </div>
              <div className="truncate">
                <p className="text-xs font-bold text-slate-800 truncate">{currentUser?.name}</p>
                <p className="text-[9px] text-slate-400 font-bold uppercase">{currentUser?.role}</p>
              </div>
            </div>
          </div>
          <button 
            onClick={logout}
            className="w-full flex items-center justify-center gap-2 py-3 rounded-xl text-slate-400 hover:text-rose-600 hover:bg-rose-50 transition-all text-[10px] font-bold uppercase tracking-widest"
          >
            <i className="fa-solid fa-arrow-right-from-bracket"></i> Sign Out
          </button>
        </div>
      </aside>

      {/* Main Content */}
      <main className="flex-1 flex flex-col min-w-0 overflow-hidden relative">
        <header className="h-16 bg-white border-b border-slate-200 px-6 flex items-center justify-between z-40">
          <div className="flex items-center gap-4">
            <button className="md:hidden text-slate-400 p-2 hover:bg-slate-100 rounded-lg">
              <i className="fa-solid fa-bars"></i>
            </button>
            <h2 className="text-sm font-extrabold text-slate-800 uppercase tracking-tight">
              {navItems.find(i => i.id === activeTab)?.label}
            </h2>
          </div>
          <div className="flex items-center gap-6">
            <div className="flex items-center gap-3 px-4 py-1.5 bg-slate-100 rounded-xl border border-slate-200 shadow-inner">
               <span className="text-[9px] font-black text-slate-400 uppercase tracking-widest">Fiscal Year:</span>
               <select 
                value={fiscalYear} 
                onChange={(e) => setFiscalYear(e.target.value)}
                className="bg-transparent border-none text-[10px] font-black uppercase text-emerald-600 focus:ring-0 cursor-pointer p-0"
               >
                  <option value="2023-24">FY 2023-24</option>
                  <option value="2024-25">FY 2024-25</option>
                  <option value="2025-26">FY 2025-26</option>
               </select>
            </div>
            <div className="hidden lg:flex items-center gap-2 px-3 py-1.5 bg-emerald-50 text-emerald-700 rounded-full border border-emerald-100">
               <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse"></span>
               <span className="text-[9px] font-extrabold uppercase">Live Ops</span>
            </div>
          </div>
        </header>

        <div className="flex-1 overflow-y-auto p-6 md:p-8 space-y-8 custom-scrollbar">
          {children}
        </div>
      </main>
    </div>
  );
};

export default Layout;
