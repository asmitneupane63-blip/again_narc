
import React, { useState } from 'react';
import { useFarm } from '../context/FarmContext';

const Login: React.FC = () => {
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const { login } = useFarm();

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const success = login(username, password);
    if (!success) {
      setError('Invalid username or password credentials.');
    }
  };

  return (
    <div className="min-h-screen flex items-center justify-center bg-slate-950 px-4">
      {/* Background Decor */}
      <div className="fixed top-0 left-0 w-full h-full overflow-hidden pointer-events-none">
        <div className="absolute top-[-10%] right-[-10%] w-[40%] h-[40%] bg-emerald-500/10 blur-[120px] rounded-full"></div>
        <div className="absolute bottom-[-10%] left-[-10%] w-[40%] h-[40%] bg-blue-500/10 blur-[120px] rounded-full"></div>
      </div>

      <div className="w-full max-w-md relative z-10 animate-in fade-in zoom-in duration-700">
        <div className="bg-white rounded-[3rem] shadow-2xl overflow-hidden p-10 space-y-8 border border-slate-100">
          <div className="text-center space-y-4">
            <div className="inline-flex items-center justify-center w-20 h-20 bg-emerald-500 rounded-[2rem] text-white shadow-xl shadow-emerald-500/20 mb-2">
              <i className="fa-solid fa-wheat-awn text-3xl"></i>
            </div>
            <div>
              <h1 className="text-3xl font-black text-slate-900 tracking-tighter uppercase leading-none">NARC Farm-OS</h1>
              <p className="text-[10px] text-slate-400 font-black uppercase tracking-[0.2em] mt-2">Enterprise Resource Planning</p>
            </div>
          </div>

          <form onSubmit={handleSubmit} className="space-y-6">
            <div className="space-y-4">
              <div className="space-y-1">
                <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest ml-4">User Identity</label>
                <div className="relative">
                  <i className="fa-solid fa-user absolute left-5 top-1/2 -translate-y-1/2 text-slate-300"></i>
                  <input
                    type="text"
                    required
                    value={username}
                    onChange={(e) => setUsername(e.target.value)}
                    placeholder="Username"
                    className="w-full bg-slate-50 border-2 border-slate-100 p-4 pl-12 rounded-[1.5rem] text-sm font-bold focus:border-emerald-500 transition-all outline-none"
                  />
                </div>
              </div>

              <div className="space-y-1">
                <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest ml-4">Security Key</label>
                <div className="relative">
                  <i className="fa-solid fa-lock absolute left-5 top-1/2 -translate-y-1/2 text-slate-300"></i>
                  <input
                    type="password"
                    required
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="••••••••"
                    className="w-full bg-slate-50 border-2 border-slate-100 p-4 pl-12 rounded-[1.5rem] text-sm font-bold focus:border-emerald-500 transition-all outline-none"
                  />
                </div>
              </div>
            </div>

            {error && (
              <div className="bg-rose-50 border border-rose-100 p-4 rounded-2xl flex items-center gap-3 text-rose-600 animate-in shake duration-300">
                <i className="fa-solid fa-circle-exclamation text-sm"></i>
                <p className="text-[10px] font-black uppercase leading-tight">{error}</p>
              </div>
            )}

            <button
              type="submit"
              className="w-full bg-slate-900 text-white py-5 rounded-[1.5rem] font-black uppercase tracking-widest shadow-xl shadow-slate-900/20 hover:bg-emerald-600 transition-all active:scale-[0.98]"
            >
              Authenticate System
            </button>
          </form>

          <div className="text-center space-y-2">
            <p className="text-[10px] font-black text-slate-300 uppercase tracking-widest">
              Authorized Personnel Access Only
            </p>
            <div className="p-3 bg-slate-50 rounded-2xl">
              <p className="text-[9px] font-bold text-slate-400 mb-1">Testing Authority Levels:</p>
              <p className="text-[8px] text-slate-500 font-mono">ADMIN: admin / admin123</p>
              <p className="text-[8px] text-slate-500 font-mono">MANAGER: manager / manager123</p>
              <p className="text-[8px] text-slate-500 font-mono">SUPV: supervisor / supervisor123</p>
            </div>
          </div>
        </div>
        
        <div className="mt-8 text-center text-slate-500 font-black uppercase text-[10px] tracking-widest">
          &copy; 2025 Nobel Agriculture & Research Center
        </div>
      </div>
    </div>
  );
};

export default Login;
