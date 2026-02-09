
import React, { useState } from 'react';
import { mockPlots, mockPonds, mockGroups } from '../store';
import { EntityType, Plot, Pond, Group } from '../types';

const FarmAssets: React.FC = () => {
  const [activeView, setActiveView] = useState<EntityType>(EntityType.PLOT);

  const renderPlotCard = (plot: Plot) => (
    <div key={plot.id} className="bg-white p-6 rounded-2xl border border-slate-200 shadow-sm hover:border-emerald-300 transition-all">
      <div className="flex justify-between items-start mb-4">
        <div className="bg-emerald-50 text-emerald-600 px-3 py-1 rounded-lg text-xs font-black font-mono">
          {plot.code}
        </div>
        <span className={`px-2 py-0.5 rounded text-[10px] font-black uppercase ${plot.status === 'Active' ? 'bg-emerald-100 text-emerald-700' : 'bg-slate-100 text-slate-500'}`}>
          {plot.status}
        </span>
      </div>
      <h4 className="text-lg font-black text-slate-800 mb-1">{plot.name}</h4>
      <p className="text-xs text-slate-400 font-medium mb-4 flex items-center gap-1">
        <i className="fa-solid fa-location-dot"></i> {plot.location}
      </p>
      
      <div className="grid grid-cols-2 gap-3 py-4 border-t border-slate-50">
        <div>
          <p className="text-[10px] text-slate-400 uppercase font-black tracking-wider">Area</p>
          <p className="text-sm font-bold text-slate-700">{plot.areaBigha} B, {plot.areaKattha} K</p>
        </div>
        <div>
          <p className="text-[10px] text-slate-400 uppercase font-black tracking-wider">Soil Type</p>
          <p className="text-sm font-bold text-slate-700">{plot.soilType}</p>
        </div>
        <div>
          <p className="text-[10px] text-slate-400 uppercase font-black tracking-wider">Irrigation</p>
          <p className="text-sm font-bold text-slate-700">{plot.irrigationType}</p>
        </div>
        <div>
          <p className="text-[10px] text-slate-400 uppercase font-black tracking-wider">Group</p>
          <p className="text-sm font-bold text-slate-700 truncate">
            {mockGroups.find(g => g.id === plot.groupId)?.name || 'Unassigned'}
          </p>
        </div>
      </div>
      
      <button className="w-full mt-4 bg-slate-50 hover:bg-emerald-50 text-slate-600 hover:text-emerald-700 py-2 rounded-xl text-xs font-black uppercase transition-all">
        Edit Plot Data
      </button>
    </div>
  );

  const renderPondCard = (pond: Pond) => (
    <div key={pond.id} className="bg-white p-6 rounded-2xl border border-slate-200 shadow-sm hover:border-blue-300 transition-all">
      <div className="flex justify-between items-start mb-4">
        <div className="bg-blue-50 text-blue-600 px-3 py-1 rounded-lg text-xs font-black font-mono">
          {pond.code}
        </div>
        <span className={`px-2 py-0.5 rounded text-[10px] font-black uppercase ${pond.status === 'Stocked' ? 'bg-blue-100 text-blue-700' : 'bg-slate-100 text-slate-500'}`}>
          {pond.status}
        </span>
      </div>
      <h4 className="text-lg font-black text-slate-800 mb-1">{pond.name}</h4>
      <p className="text-xs text-slate-400 font-medium mb-4 flex items-center gap-1">
        <i className="fa-solid fa-location-dot"></i> {pond.location}
      </p>
      
      <div className="grid grid-cols-2 gap-3 py-4 border-t border-slate-50">
        <div>
          <p className="text-[10px] text-slate-400 uppercase font-black tracking-wider">Area</p>
          <p className="text-sm font-bold text-slate-700">{pond.areaKattha} K / {pond.areaSqM} m²</p>
        </div>
        <div>
          <p className="text-[10px] text-slate-400 uppercase font-black tracking-wider">Water Source</p>
          <p className="text-sm font-bold text-slate-700">{pond.waterSource}</p>
        </div>
        <div>
          <p className="text-[10px] text-slate-400 uppercase font-black tracking-wider">Avg Depth</p>
          <p className="text-sm font-bold text-slate-700">{pond.avgDepth} m</p>
        </div>
        <div>
          <p className="text-[10px] text-slate-400 uppercase font-black tracking-wider">Group</p>
          <p className="text-sm font-bold text-slate-700 truncate">
            {mockGroups.find(g => g.id === pond.groupId)?.name || 'Unassigned'}
          </p>
        </div>
      </div>
      
      <button className="w-full mt-4 bg-slate-50 hover:bg-blue-50 text-slate-600 hover:text-blue-700 py-2 rounded-xl text-xs font-black uppercase transition-all">
        Edit Pond Data
      </button>
    </div>
  );

  return (
    <div className="space-y-8">
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
        <div>
          <h3 className="text-2xl font-black text-slate-800 tracking-tight">Agricultural Assets</h3>
          <p className="text-slate-500 text-sm font-medium">Official Plot and Pond Inventory Management</p>
        </div>
        <div className="flex items-center gap-2 bg-slate-200/50 p-1 rounded-xl">
          <button 
            onClick={() => setActiveView(EntityType.PLOT)}
            className={`px-5 py-2 rounded-lg text-xs font-black uppercase transition-all ${activeView === EntityType.PLOT ? 'bg-white shadow-sm text-emerald-600' : 'text-slate-500 hover:text-slate-800'}`}
          >
            <i className="fa-solid fa-seedling mr-2"></i> Plots
          </button>
          <button 
            onClick={() => setActiveView(EntityType.POND)}
            className={`px-5 py-2 rounded-lg text-xs font-black uppercase transition-all ${activeView === EntityType.POND ? 'bg-white shadow-sm text-blue-600' : 'text-slate-500 hover:text-slate-800'}`}
          >
            <i className="fa-solid fa-water mr-2"></i> Ponds
          </button>
        </div>
      </div>

      {/* Group Summary Row */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
        {mockGroups.filter(g => g.type === activeView).map(group => (
          <div key={group.id} className="bg-slate-900 text-white p-6 rounded-3xl relative overflow-hidden group">
            <div className="absolute -right-4 -bottom-4 opacity-10 text-8xl group-hover:scale-110 transition-transform">
              <i className={activeView === EntityType.PLOT ? 'fa-solid fa-boxes-stacked' : 'fa-solid fa-droplet'}></i>
            </div>
            <p className="text-[10px] font-black uppercase tracking-widest text-slate-400 mb-1">Group Inventory</p>
            <h4 className="text-xl font-black mb-4">{group.name}</h4>
            <div className="flex items-center justify-between py-3 border-t border-slate-800">
              <div>
                <p className="text-xs text-slate-500 font-bold uppercase">Units</p>
                <p className="text-lg font-black">{group.assignedIds.length}</p>
              </div>
              <button className="bg-white/10 hover:bg-white/20 p-2 rounded-lg transition-colors">
                <i className="fa-solid fa-chevron-right"></i>
              </button>
            </div>
          </div>
        ))}
        <button className="border-2 border-dashed border-slate-200 rounded-3xl flex flex-col items-center justify-center p-6 text-slate-400 hover:border-emerald-300 hover:text-emerald-500 transition-all min-h-[160px]">
          <i className="fa-solid fa-folder-plus text-3xl mb-2"></i>
          <span className="font-black text-[10px] uppercase tracking-widest">Create New Group</span>
        </button>
      </div>

      {/* Cards Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-6">
        {activeView === EntityType.PLOT 
          ? mockPlots.map(renderPlotCard)
          : mockPonds.map(renderPondCard)
        }
        <button className="border-2 border-dashed border-slate-200 rounded-2xl flex flex-col items-center justify-center p-6 text-slate-400 hover:border-emerald-300 hover:text-emerald-500 transition-all min-h-[200px]">
          <i className="fa-solid fa-plus-circle text-4xl mb-3"></i>
          <span className="font-black text-xs uppercase tracking-widest">
            {activeView === EntityType.PLOT ? 'Register New Plot' : 'Construct New Pond'}
          </span>
        </button>
      </div>
    </div>
  );
};

export default FarmAssets;
