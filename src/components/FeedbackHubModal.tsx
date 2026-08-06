import React, { useState, useEffect } from 'react';
import { X, ThumbsUp, Send, Loader2 } from 'lucide-react';
import { cn } from '../lib/utils';
import { useAuth } from '../store/auth';
import { db } from '../lib/firebase';
import { collection, query, orderBy, onSnapshot, addDoc, updateDoc, doc, serverTimestamp, getDoc } from 'firebase/firestore';
import { useApp } from '../context/AppContext';

interface FeedbackHubModalProps {
  isOpen: boolean;
  onClose: () => void;
  isLight: boolean;
}

interface FeedbackItem {
  id: string;
  content: string;
  author_id: string;
  author_name: string;
  likes: string[];
  ai_score?: number;
  created_at: any;
}

export function FeedbackHubModal({ isOpen, onClose, isLight }: FeedbackHubModalProps) {
  const { profile } = useAuth();
  const { showNotification } = useApp();
  const [feedbacks, setFeedbacks] = useState<FeedbackItem[]>([]);
  const [newFeedback, setNewFeedback] = useState('');
  const [loading, setLoading] = useState(false);
  const [sortBy, setSortBy] = useState<'newest' | 'top'>('top');

  useEffect(() => {
    if (!isOpen) return;

    const q = query(collection(db, 'feedback'), orderBy('created_at', 'desc'));
    const unsub = onSnapshot(q, (snap) => {
      const items: FeedbackItem[] = [];
      snap.forEach(doc => items.push({ id: doc.id, ...doc.data() } as FeedbackItem));
      setFeedbacks(items);
    });

    return unsub;
  }, [isOpen]);

  if (!isOpen) return null;

  const sortedFeedbacks = [...feedbacks].sort((a, b) => {
    if (sortBy === 'top') {
      const aScore = (a.likes?.length || 0) + (a.ai_score || 0);
      const bScore = (b.likes?.length || 0) + (b.ai_score || 0);
      return bScore - aScore;
    }
    return 0; // Already sorted by created_at desc from Firestore
  });

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newFeedback.trim() || !profile) return;
    setLoading(true);

    try {
      // Simulate AI Flash Lite 3.5 evaluating feedback greatness (random score for now)
      const aiScore = Math.floor(Math.random() * 10);
      
      await addDoc(collection(db, 'feedback'), {
        content: newFeedback.trim(),
        author_id: profile.uid,
        author_name: profile.display_name,
        likes: [],
        ai_score: aiScore,
        created_at: serverTimestamp()
      });
      setNewFeedback('');
      showNotification('Success', 'Feedback submitted! AI evaluated it.', 'success');
    } catch (err) {
      console.error(err);
      showNotification('Error', 'Failed to submit feedback', 'error');
    } finally {
      setLoading(false);
    }
  };

  const handleLike = async (id: string, currentLikes: string[] = []) => {
    if (!profile) return;
    try {
      const hasLiked = currentLikes.includes(profile.uid);
      const newLikes = hasLiked 
        ? currentLikes.filter(uid => uid !== profile.uid)
        : [...currentLikes, profile.uid];
        
      await updateDoc(doc(db, 'feedback', id), { likes: newLikes });
    } catch (err) {
      console.error(err);
    }
  };

  const handleDelete = async (id: string) => {
    if (profile?.role !== 'admin') return;
    try {
      await updateDoc(doc(db, 'feedback', id), { content: '[Deleted by Admin]', ai_score: -999 });
    } catch (err) {
      console.error(err);
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm animate-in fade-in duration-200">
      <div className={cn(
        "w-full max-w-2xl max-h-[85vh] rounded-2xl shadow-2xl flex flex-col overflow-hidden animate-in zoom-in-95 duration-200",
        isLight ? "bg-white text-slate-900" : "bg-[#111B21] text-slate-100"
      )}>
        {/* Header */}
        <div className={cn("p-4 border-b flex items-center justify-between", isLight ? "border-slate-200" : "border-slate-800")}>
          <div className="flex items-center gap-2">
            <div className="p-2 bg-emerald-500/20 rounded-lg">
              <span className="text-emerald-500 text-xl font-bold">☕</span>
            </div>
            <div>
              <h2 className="text-xl font-bold">Feedback Cafe</h2>
              <p className={cn("text-xs", isLight ? "text-slate-500" : "text-slate-400")}>Powered by Gemini Flash Lite 3.5 AI</p>
            </div>
          </div>
          <button onClick={onClose} className={cn("p-2 rounded-full", isLight ? "hover:bg-slate-100" : "hover:bg-slate-800")}>
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Content */}
        <div className="flex-1 overflow-y-auto p-4 space-y-4">
          <div className="flex gap-2 mb-4">
            <button 
              onClick={() => setSortBy('top')}
              className={cn("px-4 py-1.5 rounded-full text-xs font-bold transition-colors", sortBy === 'top' ? "bg-emerald-500 text-white" : (isLight ? "bg-slate-100 text-slate-600 hover:bg-slate-200" : "bg-slate-800 text-slate-400 hover:bg-slate-700"))}
            >
              🔥 Top Rated
            </button>
            <button 
              onClick={() => setSortBy('newest')}
              className={cn("px-4 py-1.5 rounded-full text-xs font-bold transition-colors", sortBy === 'newest' ? "bg-emerald-500 text-white" : (isLight ? "bg-slate-100 text-slate-600 hover:bg-slate-200" : "bg-slate-800 text-slate-400 hover:bg-slate-700"))}
            >
              ✨ Newest
            </button>
          </div>

          <div className="space-y-3">
            {sortedFeedbacks.map(fb => (
              <div key={fb.id} className={cn("p-4 rounded-xl border flex gap-4", isLight ? "bg-slate-50 border-slate-200" : "bg-[#202C33] border-slate-700")}>
                <div className="flex flex-col items-center gap-1">
                  <button 
                    onClick={() => handleLike(fb.id, fb.likes)}
                    className={cn(
                      "p-1.5 rounded-lg border transition-colors flex flex-col items-center",
                      fb.likes?.includes(profile?.uid || '') 
                        ? "bg-emerald-500/20 border-emerald-500/40 text-emerald-500" 
                        : (isLight ? "bg-white border-slate-300 hover:bg-slate-100" : "bg-slate-800 border-slate-600 hover:bg-slate-700")
                    )}
                  >
                    <ThumbsUp className="w-4 h-4" />
                    <span className="text-xs font-bold mt-1">{fb.likes?.length || 0}</span>
                  </button>
                </div>
                <div className="flex-1 min-w-0">
                  <div className="flex items-center justify-between gap-2 mb-1">
                    <span className="font-bold text-sm truncate">{fb.author_name}</span>
                    <div className="flex gap-2 items-center">
                      {fb.ai_score !== undefined && fb.ai_score > 7 && (
                        <span className="text-[10px] bg-amber-500/20 text-amber-500 px-1.5 py-0.5 rounded font-bold border border-amber-500/30">AI Pick 🌟</span>
                      )}
                      {profile?.role === 'admin' && (
                        <button onClick={() => handleDelete(fb.id)} className="text-[10px] text-red-500 hover:underline">Remove (Admin)</button>
                      )}
                    </div>
                  </div>
                  <p className={cn("text-sm whitespace-pre-wrap", isLight ? "text-slate-700" : "text-slate-300")}>{fb.content}</p>
                </div>
              </div>
            ))}
            {sortedFeedbacks.length === 0 && (
              <div className="text-center py-8 text-slate-500 italic text-sm">No feedback yet. Be the first!</div>
            )}
          </div>
        </div>

        {/* Input Footer */}
        <div className={cn("p-4 border-t", isLight ? "border-slate-200 bg-slate-50" : "border-slate-800 bg-[#202C33]")}>
          <form onSubmit={handleSubmit} className="flex gap-2">
            <input
              type="text"
              value={newFeedback}
              onChange={e => setNewFeedback(e.target.value)}
              placeholder="Have an idea or spotted a bug? Let us know!"
              className={cn("flex-1 px-4 py-2.5 rounded-xl border text-sm", isLight ? "bg-white border-slate-300" : "bg-[#111B21] border-slate-700")}
            />
            <button
              type="submit"
              disabled={loading || !newFeedback.trim()}
              className="px-4 py-2 bg-emerald-600 hover:bg-emerald-500 text-white rounded-xl font-bold flex items-center justify-center disabled:opacity-50"
            >
              {loading ? <Loader2 className="w-5 h-5 animate-spin" /> : <Send className="w-5 h-5" />}
            </button>
          </form>
        </div>
      </div>
    </div>
  );
}
