import React, { useState, useEffect } from 'react';
import { X, Gift, Sparkles, Zap, Shield, Heart } from 'lucide-react';
import { cn } from '../lib/utils';

export function PatchNotesModal({ isLight }: { isLight: boolean }) {
  const [isOpen, setIsOpen] = useState(false);
  const CURRENT_PATCH = 'v1.4.0';

  useEffect(() => {
    const lastSeen = localStorage.getItem('last_seen_patch');
    if (lastSeen !== CURRENT_PATCH) {
      setIsOpen(true);
    }
  }, []);

  const handleClose = () => {
    localStorage.setItem('last_seen_patch', CURRENT_PATCH);
    setIsOpen(false);
  };

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-[100] flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm animate-in fade-in duration-300">
      <div className={cn(
        "w-full max-w-md rounded-2xl shadow-2xl flex flex-col overflow-hidden animate-in zoom-in-95 duration-300",
        isLight ? "bg-white text-slate-900" : "bg-[#111B21] text-slate-100 border border-slate-700"
      )}>
        {/* Header Hero */}
        <div className="bg-emerald-600 p-6 relative overflow-hidden text-center text-white">
          <div className="absolute top-0 left-0 w-full h-full opacity-20 pointer-events-none bg-[url('https://static.whatsapp.net/rsrc.php/v3/yO/r/FSyIOvvSPeq.png')]" />
          <div className="relative z-10 flex flex-col items-center">
            <div className="w-16 h-16 bg-white/20 rounded-full flex items-center justify-center backdrop-blur-md mb-3 border border-white/30 shadow-lg">
              <Gift className="w-8 h-8 text-white drop-shadow-md" />
            </div>
            <h2 className="text-2xl font-bold tracking-tight">What's New!</h2>
            <p className="text-emerald-100 font-semibold text-sm">{CURRENT_PATCH} Patch Notes</p>
          </div>
        </div>

        {/* Content */}
        <div className="p-6 space-y-5 flex-1 overflow-y-auto max-h-[60vh]">
          
          <div className="flex gap-4">
            <div className="mt-0.5"><Sparkles className="w-5 h-5 text-purple-400" /></div>
            <div>
              <h3 className="font-bold text-sm">Feedback Cafe</h3>
              <p className={cn("text-xs mt-1 leading-relaxed", isLight ? "text-slate-600" : "text-slate-400")}>
                Share your ideas, upvote others, and let Gemini AI evaluate the top suggestions in our new Feedback Hub!
              </p>
            </div>
          </div>

          <div className="flex gap-4">
            <div className="mt-0.5"><Heart className="w-5 h-5 text-rose-400" /></div>
            <div>
              <h3 className="font-bold text-sm">Personalize Your Vibe</h3>
              <p className={cn("text-xs mt-1 leading-relaxed", isLight ? "text-slate-600" : "text-slate-400")}>
                Edit your profile to choose your own Accent Color (Blue, Purple, Pink, etc.), update your avatar via URL, add a Bio, and even embed your favorite Spotify playlist!
              </p>
            </div>
          </div>

          <div className="flex gap-4">
            <div className="mt-0.5"><Shield className="w-5 h-5 text-emerald-400" /></div>
            <div>
              <h3 className="font-bold text-sm">School Mode Upgrades</h3>
              <p className={cn("text-xs mt-1 leading-relaxed", isLight ? "text-slate-600" : "text-slate-400")}>
                School accounts can now bypass Classroom PINs automatically. Friend lists correctly show "Already Added", and the profanity filter now safely allows "시발점"!
              </p>
            </div>
          </div>

        </div>

        {/* Footer */}
        <div className={cn("p-4 border-t flex justify-end", isLight ? "border-slate-200 bg-slate-50" : "border-slate-800 bg-[#202C33]")}>
          <button
            onClick={handleClose}
            className="px-6 py-2.5 bg-emerald-600 hover:bg-emerald-500 text-white rounded-xl font-bold shadow-md transition-all active:scale-95 w-full sm:w-auto text-sm"
          >
            Awesome, let's go!
          </button>
        </div>
      </div>
    </div>
  );
}
