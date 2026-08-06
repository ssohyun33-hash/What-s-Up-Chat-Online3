/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useEffect, useState } from 'react';
import { useAuth } from './store/auth';
import { AuthView } from './components/Auth';
import { MainLayout } from './components/MainLayout';
import { Loader2, UserCircle2, GraduationCap } from 'lucide-react';

export default function App() {
  const { user, profile, loading, init, updateProfileData } = useAuth();
  const [selectingWorkspace, setSelectingWorkspace] = useState(true);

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

  if (selectingWorkspace && !profile.account_type) {
    return (
      <div className="min-h-screen bg-[#0F172A] flex items-center justify-center p-4">
        <div className="max-w-2xl w-full space-y-8 animate-in fade-in slide-in-from-bottom-4 duration-500">
          <div className="text-center space-y-2">
            <h1 className="text-3xl font-bold text-slate-100">Welcome, {profile.display_name}!</h1>
            <p className="text-slate-400">Please choose how you want to use What's Up Chat today.</p>
          </div>
          
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            <button
              onClick={async () => {
                try {
                  await updateProfileData({ account_type: 'personal' });
                } catch (e) {
                  console.error("Workspace selection error:", e);
                } finally {
                  setSelectingWorkspace(false);
                }
              }}
              className="bg-[#1E293B] hover:bg-[#273549] border border-slate-700 hover:border-emerald-500/50 p-8 rounded-3xl flex flex-col items-center text-center gap-4 transition-all hover:scale-105 shadow-xl group cursor-pointer"
            >
              <div className="w-20 h-20 rounded-2xl bg-emerald-500/10 flex items-center justify-center group-hover:bg-emerald-500/20 transition-colors">
                <UserCircle2 className="w-10 h-10 text-emerald-400" />
              </div>
              <div>
                <h3 className="text-xl font-bold text-slate-100 mb-2">Personal</h3>
                <p className="text-sm text-slate-400">Chat with friends, join public communities, and explore features privately.</p>
              </div>
            </button>

            <button
              onClick={async () => {
                try {
                  await updateProfileData({ account_type: 'school' });
                } catch (e) {
                  console.error("Workspace selection error:", e);
                } finally {
                  setSelectingWorkspace(false);
                }
              }}
              className="bg-[#1E293B] hover:bg-[#273549] border border-slate-700 hover:border-blue-500/50 p-8 rounded-3xl flex flex-col items-center text-center gap-4 transition-all hover:scale-105 shadow-xl group cursor-pointer"
            >
              <div className="w-20 h-20 rounded-2xl bg-blue-500/10 flex items-center justify-center group-hover:bg-blue-500/20 transition-colors">
                <GraduationCap className="w-10 h-10 text-blue-400" />
              </div>
              <div>
                <h3 className="text-xl font-bold text-slate-100 mb-2">School</h3>
                <p className="text-sm text-slate-400">Classrooms, attendance tracking, groups, and educational tools.</p>
              </div>
            </button>
          </div>
        </div>
      </div>
    );
  }

  // If School is selected but no role is defined yet, ask for role
  if (profile.account_type === 'school' && !profile.school_role) {
    return (
      <div className="min-h-screen bg-[#0F172A] flex items-center justify-center p-4">
        <div className="max-w-xl w-full space-y-8 animate-in fade-in slide-in-from-bottom-4 duration-500">
          <div className="text-center space-y-2">
            <h1 className="text-3xl font-bold text-slate-100">School Workspace</h1>
            <p className="text-slate-400">Are you a Teacher or a Student?</p>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <button
              onClick={async () => {
                try {
                  await updateProfileData({ school_role: 'teacher' });
                } catch (e) {
                  console.error(e);
                }
              }}
              className="bg-[#1E293B] hover:bg-slate-700 p-6 rounded-2xl border border-slate-700 text-slate-200 transition-colors font-bold text-lg cursor-pointer"
            >
              👩‍🏫 Teacher
            </button>
            <button
              onClick={async () => {
                try {
                  await updateProfileData({ school_role: 'student' });
                } catch (e) {
                  console.error(e);
                }
              }}
              className="bg-[#1E293B] hover:bg-slate-700 p-6 rounded-2xl border border-slate-700 text-slate-200 transition-colors font-bold text-lg cursor-pointer"
            >
              🎒 Student
            </button>
          </div>
          <button 
            onClick={async () => {
              try {
                await updateProfileData({ account_type: 'personal' });
              } catch (e) {
                console.error(e);
              }
            }}
            className="w-full text-center text-sm text-slate-500 hover:text-slate-300 pt-4 cursor-pointer"
          >
            ← Back to Personal Workspace
          </button>
        </div>
      </div>
    );
  }

  return <MainLayout />;
}

