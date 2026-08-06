import React, { useState } from 'react';
import { signInWithPopup } from 'firebase/auth';
import { auth, googleProvider } from '../lib/firebase';
import { useAuth } from '../store/auth';
import { Loader2, UserCheck, UserCircle2, GraduationCap } from 'lucide-react';
import { cn } from '../lib/utils';

type AuthMode = 'initial' | 'choose_workspace';

export function AuthView() {
  const { loginAsGuest } = useAuth();
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [authMode, setAuthMode] = useState<AuthMode>('initial');

  const handleSignIn = async (accountType?: 'personal' | 'school') => {
    setLoading(true);
    setError('');
    
    if (accountType) {
      sessionStorage.setItem('pending_account_type', accountType);
    } else {
      sessionStorage.removeItem('pending_account_type');
    }

    try {
      await signInWithPopup(auth, googleProvider);
    } catch (err: any) {
      setError(err.message || 'Authentication canceled. Please try signing in again.');
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#0F172A] flex items-center justify-center p-4 relative overflow-hidden">
      {/* Background decoration */}
      <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[800px] h-[800px] bg-emerald-500/10 rounded-full blur-[120px] pointer-events-none" />
      
      <div className="max-w-md w-full bg-[#1E293B] rounded-2xl shadow-2xl overflow-hidden border border-slate-700/50 relative z-10">
        <div className="p-8 text-center space-y-8">
          <div className="space-y-4">
            <div className="flex justify-center">
              <div className="w-16 h-16 rounded-2xl bg-gradient-to-br from-[#25D366] to-[#128C7E] flex items-center justify-center text-white shadow-lg shadow-emerald-500/20">
                <svg viewBox="0 0 24 24" fill="none" className="w-8 h-8" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                  <path d="M21 11.5a8.38 8.38 0 0 1-.9 3.8 8.5 8.5 0 0 1-7.6 4.7 8.38 8.38 0 0 1-3.8-.9L3 21l1.9-5.7a8.38 8.38 0 0 1-.9-3.8 8.5 8.5 0 0 1 4.7-7.6 8.38 8.38 0 0 1 3.8-.9h.5a8.48 8.48 0 0 1 8 8v.5z"></path>
                </svg>
              </div>
            </div>
            <div>
              <h1 className="text-3xl font-bold text-slate-100">
                What's Up Chat
              </h1>
              <p className="text-slate-400 mt-2">Connect with everyone, everywhere.</p>
            </div>
          </div>

          {error && (
            <div className="bg-red-500/10 border border-red-500/20 text-red-400 p-3 rounded-lg text-sm">
              {error}
            </div>
          )}

          {authMode === 'initial' ? (
            <div className="space-y-4 animate-in fade-in zoom-in-95 duration-300">
              <button
                onClick={() => handleSignIn()}
                disabled={loading}
                className={cn(
                  "w-full flex items-center justify-center gap-3 py-3 px-4 bg-slate-50 text-slate-900 rounded-xl font-medium transition-all shadow-md",
                  "hover:bg-white focus:ring-4 focus:ring-slate-500/20 disabled:opacity-50 disabled:cursor-not-allowed"
                )}
              >
                {loading ? (
                  <Loader2 className="w-5 h-5 animate-spin text-slate-500" />
                ) : (
                  <>
                    <svg className="w-5 h-5" viewBox="0 0 24 24">
                      <path d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z" fill="#4285F4"/>
                      <path d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z" fill="#34A853"/>
                      <path d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z" fill="#FBBC05"/>
                      <path d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z" fill="#EA4335"/>
                    </svg>
                    Log In
                  </>
                )}
              </button>
              
              <button
                onClick={() => setAuthMode('choose_workspace')}
                disabled={loading}
                className={cn(
                  "w-full flex items-center justify-center gap-3 py-3 px-4 bg-emerald-500 text-white rounded-xl font-bold transition-all shadow-md",
                  "hover:bg-emerald-400 focus:ring-4 focus:ring-emerald-500/20 disabled:opacity-50 disabled:cursor-not-allowed"
                )}
              >
                Sign Up
              </button>

              <div className="relative flex py-1 items-center">
                <div className="flex-grow border-t border-slate-700"></div>
                <span className="flex-shrink mx-4 text-xs font-bold text-slate-500 uppercase tracking-widest">or</span>
                <div className="flex-grow border-t border-slate-700"></div>
              </div>

              <button
                onClick={() => loginAsGuest()}
                className="w-full py-3 px-4 bg-slate-800 hover:bg-slate-700 text-slate-300 border border-slate-700 rounded-xl font-bold text-sm transition-all flex items-center justify-center gap-2 active:scale-98 shadow-sm"
              >
                <UserCheck className="w-4 h-4" />
                Guest Mode (Test Mode)
              </button>
              <p className="text-[11px] text-slate-400">Guest mode allows instant access to Public Chat with zero sign-up required.</p>
            </div>
          ) : (
            <div className="space-y-4 animate-in fade-in slide-in-from-right-4 duration-300">
              <h2 className="text-lg font-bold text-slate-200">Choose Account Type</h2>
              <div className="grid grid-cols-1 gap-4">
                <button
                  onClick={() => handleSignIn('personal')}
                  disabled={loading}
                  className="bg-slate-800 hover:bg-slate-700 border border-slate-700 hover:border-emerald-500/50 p-4 rounded-xl flex items-center text-left gap-4 transition-all group"
                >
                  <div className="w-12 h-12 rounded-full bg-emerald-500/10 flex items-center justify-center group-hover:bg-emerald-500/20 text-emerald-400">
                    <UserCircle2 className="w-6 h-6" />
                  </div>
                  <div>
                    <h3 className="font-bold text-slate-100">Personal Account</h3>
                    <p className="text-xs text-slate-400">Chat with friends and communities</p>
                  </div>
                </button>

                <button
                  onClick={() => handleSignIn('school')}
                  disabled={loading}
                  className="bg-slate-800 hover:bg-slate-700 border border-slate-700 hover:border-blue-500/50 p-4 rounded-xl flex items-center text-left gap-4 transition-all group"
                >
                  <div className="w-12 h-12 rounded-full bg-blue-500/10 flex items-center justify-center group-hover:bg-blue-500/20 text-blue-400">
                    <GraduationCap className="w-6 h-6" />
                  </div>
                  <div>
                    <h3 className="font-bold text-slate-100">School Account</h3>
                    <p className="text-xs text-slate-400">Classrooms and educational tools</p>
                  </div>
                </button>
              </div>
              <button 
                onClick={() => setAuthMode('initial')}
                className="text-sm text-slate-500 hover:text-slate-300 mt-4"
                disabled={loading}
              >
                ← Back
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
