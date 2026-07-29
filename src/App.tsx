/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useEffect } from 'react';
import { useAuth } from './store/auth';
import { AuthView } from './components/Auth';
import { MainLayout } from './components/MainLayout';
import { Loader2 } from 'lucide-react';

export default function App() {
  const { user, profile, loading, init } = useAuth();

  useEffect(() => {
    init();
  }, [init]);

  if (loading) {
    return (
      <div className="min-h-screen bg-[#0B141A] flex flex-col items-center justify-center space-y-4">
        <div className="w-16 h-16 rounded-2xl bg-gradient-to-br from-[#25D366] to-[#128C7E] flex items-center justify-center text-white shadow-lg animate-pulse">
          <svg viewBox="0 0 24 24" fill="none" className="w-8 h-8" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
            <path d="M21 11.5a8.38 8.38 0 0 1-.9 3.8 8.5 8.5 0 0 1-7.6 4.7 8.38 8.38 0 0 1-3.8-.9L3 21l1.9-5.7a8.38 8.38 0 0 1-.9-3.8 8.5 8.5 0 0 1 4.7-7.6 8.38 8.38 0 0 1 3.8-.9h.5a8.48 8.48 0 0 1 8 8v.5z"></path>
          </svg>
        </div>
        <Loader2 className="w-6 h-6 text-[#25D366] animate-spin" />
      </div>
    );
  }

  if (!user || !profile) {
    return <AuthView />;
  }

  if (profile.is_banned) {
    return (
      <div className="min-h-screen bg-[#0B141A] text-slate-100 flex items-center justify-center p-4">
        <div className="max-w-2xl w-full bg-[#1E293B] rounded-2xl overflow-hidden border border-red-500/30">
          <div className="bg-red-500/10 p-6 border-b border-red-500/20 flex items-center gap-4">
            <div className="w-12 h-12 rounded-full bg-red-500/20 flex items-center justify-center flex-shrink-0">
              <span className="text-2xl">⛔</span>
            </div>
            <div>
              <h2 className="text-xl font-bold text-red-400">ACCOUNT SUSPENDED</h2>
              <p className="text-slate-400 text-sm">Your account has been permanently suspended for violating community rules.</p>
            </div>
          </div>
          <div className="p-6">
            <p className="mb-4 font-medium text-slate-300">APPEAL SUBMISSION:</p>
            <p className="text-sm text-slate-400 mb-2">Please state your explanation below for administrative review:</p>
            <textarea 
              className="w-full bg-[#0F172A] border border-slate-700 rounded-xl p-4 text-slate-200 focus:outline-none focus:border-[#25D366] focus:ring-1 focus:ring-[#25D366] resize-none h-32"
              placeholder="Type your appeal explanation here..."
            />
            <button className="mt-4 w-full bg-slate-700 hover:bg-slate-600 text-white font-medium py-3 rounded-xl transition-colors">
              SUBMIT APPEAL TO ADMINS
            </button>
          </div>
        </div>
      </div>
    );
  }

  return <MainLayout />;
}

