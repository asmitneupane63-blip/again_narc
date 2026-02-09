
import React, { useState } from 'react';
import PondManagement from './PondManagement';
import FishFeedManager from './FishFeedManager';

const FishManagement: React.FC = () => {
  const [subTab, setSubTab] = useState<'monitor' | 'registry'>('monitor');

  return (
    <div className="space-y-8 animate-in fade-in duration-500 pb-12">
      {/* Sub Navigation */}
      <div className="flex justify-between items-center bg-white p-4 rounded-[2rem] border border-slate-200 shadow-sm">
        <div className="flex gap-2">
          <button 
            onClick={() => setSubTab('monitor')}
            className={`px-8 py-3 rounded-xl text-xs font-black uppercase tracking-widest transition-all flex items-center gap-2 ${
              subTab === 'monitor' 
              ? 'bg-blue-600 text-white shadow-lg shadow-blue-200 scale-105' 
              : 'text-slate-400 hover:bg-slate-50'
            }`}
          >
            <i className="fa-solid fa-chart-line"></i> Check Growth & Feed
          </button>
          <button 
            onClick={() => setSubTab('registry')}
            className={`px-8 py-3 rounded-xl text-xs font-black uppercase tracking-widest transition-all flex items-center gap-2 ${
              subTab === 'registry' 
              ? 'bg-blue-600 text-white shadow-lg shadow-blue-200 scale-105' 
              : 'text-slate-400 hover:bg-slate-50'
            }`}
          >
            <i className="fa-solid fa-water"></i> Pond Directory
          </button>
        </div>
        <div className="hidden md:flex items-center gap-3 px-4 py-2 bg-blue-50 rounded-xl border border-blue-100">
          <i className="fa-solid fa-circle-info text-blue-500"></i>
          <p className="text-[10px] font-bold text-blue-700 uppercase tracking-tight">
            {subTab === 'monitor' ? 'Viewing live growth stats' : 'Manage your physical pond assets'}
          </p>
        </div>
      </div>

      {/* View Content */}
      <div className="animate-in fade-in slide-in-from-top-4 duration-500">
        {subTab === 'monitor' ? <FishFeedManager /> : <PondManagement />}
      </div>
    </div>
  );
};

export default FishManagement;
