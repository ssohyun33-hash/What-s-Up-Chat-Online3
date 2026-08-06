import React, { useState } from 'react';
import { useAuth } from '../store/auth';
import { X, Users, Lock, UserPlus, Search, Trash2, Check, UserCheck } from 'lucide-react';
import { cn } from '../lib/utils';
import { addDoc, collection, getDocs, query, serverTimestamp, where } from 'firebase/firestore';
import { db } from '../lib/firebase';

interface CreateGroupModalProps {
  isOpen: boolean;
  onClose: () => void;
  isLight: boolean;
  onGroupCreated: (groupId: string, name: string) => void;
}

interface AddedUser {
  uid: string;
  email: string;
  name: string;
  photo_url: string;
}

export function CreateGroupModal({ isOpen, onClose, isLight, onGroupCreated }: CreateGroupModalProps) {
  const { profile } = useAuth();
  const [groupName, setGroupName] = useState('');
  const [memberInput, setMemberInput] = useState('');
  const [addedMembers, setAddedMembers] = useState<AddedUser[]>([]);
  const [searchError, setSearchError] = useState('');
  const [searching, setSearching] = useState(false);

  const [allowMessages, setAllowMessages] = useState(true);
  const [allowMedia, setAllowMedia] = useState(true);
  const [allowInvites, setAllowInvites] = useState(true);
  const [pinCode, setPinCode] = useState('');
  const [loading, setLoading] = useState(false);

  if (!isOpen || !profile) return null;

  const handleAddMember = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    const emailToFind = memberInput.trim().toLowerCase();
    if (!emailToFind) return;

    if (emailToFind === profile.email?.toLowerCase()) {
      setSearchError("You are already the group owner!");
      return;
    }

    if (addedMembers.some(m => m.email.toLowerCase() === emailToFind)) {
      setSearchError("This member is already added.");
      return;
    }

    setSearching(true);
    setSearchError('');

    try {
      const q = query(collection(db, 'users'), where('email', '==', emailToFind));
      const snap = await getDocs(q);

      if (!snap.empty) {
        const uDoc = snap.docs[0];
        const uData = uDoc.data();
        setAddedMembers(prev => [...prev, {
          uid: uDoc.id,
          email: uData.email || emailToFind,
          name: uData.display_name || emailToFind.split('@')[0],
          photo_url: uData.photo_url || `https://api.dicebear.com/7.x/avataaars/svg?seed=${uDoc.id}`
        }]);
      } else {
        // Allow adding by email address
        const fallbackUid = `user_${emailToFind.replace(/[^a-zA-Z0-9]/g, '_')}`;
        setAddedMembers(prev => [...prev, {
          uid: fallbackUid,
          email: emailToFind,
          name: emailToFind.split('@')[0],
          photo_url: `https://api.dicebear.com/7.x/avataaars/svg?seed=${emailToFind}`
        }]);
      }
      setMemberInput('');
    } catch (err) {
      console.error('Error finding user:', err);
      setSearchError('Error searching user.');
    } finally {
      setSearching(false);
    }
  };

  const handleRemoveMember = (uid: string) => {
    setAddedMembers(prev => prev.filter(m => m.uid !== uid));
  };

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!groupName.trim()) return;
    setLoading(true);

    try {
      const allMembers = Array.from(new Set([profile.uid, ...addedMembers.map(m => m.uid)]));
      const memberRoles: Record<string, "owner" | "admin" | "member"> = {
        [profile.uid]: 'owner'
      };
      
      addedMembers.forEach(m => {
        if (!memberRoles[m.uid]) {
          memberRoles[m.uid] = 'member';
        }
      });

      // Generate 8-digit permanent ID
      const chars = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789';
      let pid = '';
      for (let i = 0; i < 8; i++) {
        pid += chars.charAt(Math.floor(Math.random() * chars.length));
      }

      const docRef = await addDoc(collection(db, 'group_chats'), {
        group_id: `group_${Date.now()}_${Math.random().toString(36).substring(2,9)}`,
        permanent_id: pid,
        group_name: groupName.trim(),
        group_icon_url: `https://api.dicebear.com/7.x/identicon/svg?seed=${encodeURIComponent(groupName)}`,
        creator_uid: profile.uid,
        members: allMembers,
        member_roles: memberRoles,
        permissions: {
          allow_member_messages: allowMessages,
          allow_member_media: allowMedia,
          allow_member_invites: allowInvites
        },
        pin_code: pinCode.trim() || null,
        hamburger_sections: [
          { id: `sec_welcome_${Date.now()}`, title: '📢 Welcome & Rules', content: `Welcome to ${groupName.trim()}! Keep discussions respectful and enjoy chatting.` }
        ],
        created_at: serverTimestamp(),
        last_updated: serverTimestamp(),
        workspace: profile.account_type || 'personal'
      });

      setLoading(false);
      onGroupCreated(docRef.id, groupName.trim());
      onClose();
    } catch (err) {
      console.error('Failed to create group:', err);
      setLoading(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm animate-in fade-in duration-200 overflow-y-auto">
      <div className={cn(
        "w-full max-w-lg rounded-2xl shadow-2xl border flex flex-col overflow-hidden my-auto max-h-[90vh]",
        isLight ? "bg-white border-slate-200 text-slate-900" : "bg-[#1E293B] border-slate-700 text-slate-100"
      )}>
        <div className={cn("p-5 border-b flex items-center justify-between flex-shrink-0", isLight ? "border-slate-200" : "border-slate-700")}>
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-emerald-500/10 flex items-center justify-center text-emerald-400">
              <Users className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-lg font-bold">Create Custom Group Chat</h2>
              <p className={cn("text-xs", isLight ? "text-slate-500" : "text-slate-400")}>Set up a group channel & set member permissions</p>
            </div>
          </div>
          <button onClick={onClose} className="p-2 rounded-full hover:bg-slate-700 text-slate-400">
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleCreate} className="p-6 space-y-5 overflow-y-auto flex-1">
          <div>
            <label className="block text-xs font-semibold uppercase tracking-wider text-emerald-500 mb-1.5">Group Name</label>
            <input
              type="text"
              required
              placeholder="e.g. Dev Team, Gamers Hub, Study Circle..."
              value={groupName}
              onChange={(e) => setGroupName(e.target.value)}
              className={cn(
                "w-full px-4 py-2.5 rounded-xl border text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500",
                isLight ? "bg-slate-50 border-slate-300" : "bg-[#0F172A] border-slate-700"
              )}
            />
          </div>

          {/* Add Members (+ People) */}
          <div className="space-y-3">
            <label className="block text-xs font-semibold uppercase tracking-wider text-emerald-500 flex items-center justify-between">
              <span>Add Members (+ People)</span>
              <span className="text-[11px] text-slate-400 font-normal">({addedMembers.length + 1} members total)</span>
            </label>

            <div className="flex gap-2">
              <div className="relative flex-1">
                <input
                  type="email"
                  placeholder="Enter user Gmail / email address..."
                  value={memberInput}
                  onChange={(e) => setMemberInput(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') {
                      e.preventDefault();
                      handleAddMember();
                    }
                  }}
                  className={cn(
                    "w-full pl-9 pr-4 py-2.5 rounded-xl border text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500",
                    isLight ? "bg-slate-50 border-slate-300" : "bg-[#0F172A] border-slate-700"
                  )}
                />
                <Search className="w-4 h-4 text-slate-400 absolute left-3 top-3" />
              </div>
              <button
                type="button"
                onClick={() => handleAddMember()}
                disabled={searching || !memberInput.trim()}
                className="px-4 py-2.5 bg-emerald-600 hover:bg-emerald-500 text-white rounded-xl text-sm font-bold flex items-center gap-1.5 transition-all shadow-sm disabled:opacity-50"
              >
                <UserPlus className="w-4 h-4" /> + Add
              </button>
            </div>

            {searchError && (
              <p className="text-xs text-red-400">{searchError}</p>
            )}

            {/* Selected Members Chips */}
            <div className="space-y-2 max-h-36 overflow-y-auto pr-1">
              {/* Owner Chip */}
              <div className={cn("p-2 rounded-xl flex items-center justify-between text-xs border", isLight ? "bg-emerald-50 border-emerald-200" : "bg-emerald-950/30 border-emerald-800/40")}>
                <div className="flex items-center gap-2">
                  <img src={profile.photo_url} alt="" className="w-6 h-6 rounded-full object-cover" />
                  <span className="font-semibold">{profile.display_name || profile.email}</span>
                  <span className="text-[10px] bg-emerald-500/20 text-emerald-400 px-2 py-0.5 rounded font-bold">Group Creator</span>
                </div>
              </div>

              {/* Added Members */}
              {addedMembers.map((m) => (
                <div key={m.uid} className={cn("p-2 rounded-xl flex items-center justify-between text-xs border", isLight ? "bg-slate-100 border-slate-200" : "bg-[#0F172A] border-slate-700")}>
                  <div className="flex items-center gap-2">
                    <img src={m.photo_url} alt="" className="w-6 h-6 rounded-full object-cover" />
                    <div>
                      <div className="font-medium">{m.name}</div>
                      <div className="text-[10px] text-slate-400">{m.email}</div>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => handleRemoveMember(m.uid)}
                    className="p-1 text-slate-400 hover:text-red-400 rounded-lg hover:bg-slate-500/10 transition-colors"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>
              ))}
            </div>
          </div>

          {/* Optional PIN Code Protection */}
          <div className="p-3.5 rounded-xl border border-amber-500/30 bg-amber-500/5 space-y-2">
            <div className="text-xs font-bold text-amber-400 uppercase tracking-wider flex items-center gap-1.5">
              <Lock className="w-3.5 h-3.5" /> Room PIN Code Access (Optional)
            </div>
            <div className="text-[11px] text-slate-400">Set a 4-digit PIN code so users must enter the PIN to join this room</div>
            <input
              type="text"
              maxLength={10}
              placeholder="e.g. 1234 or SECRET (Leave blank for public)"
              value={pinCode}
              onChange={(e) => setPinCode(e.target.value)}
              className="w-full px-3.5 py-2 rounded-xl border border-slate-700 bg-[#0F172A] text-xs font-mono font-bold tracking-wider"
            />
          </div>

          <div className="space-y-3 pt-2">
            <div className="text-xs font-semibold uppercase tracking-wider text-emerald-500 flex items-center gap-1">
              <Lock className="w-3.5 h-3.5" /> Granular Group Permissions
            </div>
            
            <div className="flex items-center justify-between p-3 rounded-xl border border-slate-700/50 bg-slate-500/5">
              <span className="text-xs font-medium">Who can send messages?</span>
              <button
                type="button"
                onClick={() => setAllowMessages(!allowMessages)}
                className={cn(
                  "px-3 py-1 rounded-lg text-xs font-bold transition-all",
                  allowMessages ? "bg-emerald-500/20 text-emerald-400 border border-emerald-500/30" : "bg-red-500/20 text-red-400 border border-red-500/30"
                )}
              >
                {allowMessages ? "All Members" : "Admins Only"}
              </button>
            </div>

            <div className="flex items-center justify-between p-3 rounded-xl border border-slate-700/50 bg-slate-500/5">
              <span className="text-xs font-medium">Who can send photos / media?</span>
              <button
                type="button"
                onClick={() => setAllowMedia(!allowMedia)}
                className={cn(
                  "px-3 py-1 rounded-lg text-xs font-bold transition-all",
                  allowMedia ? "bg-emerald-500/20 text-emerald-400 border border-emerald-500/30" : "bg-red-500/20 text-red-400 border border-red-500/30"
                )}
              >
                {allowMedia ? "All Members" : "Admins Only"}
              </button>
            </div>

            <div className="flex items-center justify-between p-3 rounded-xl border border-slate-700/50 bg-slate-500/5">
              <span className="text-xs font-medium">Who can invite new members?</span>
              <button
                type="button"
                onClick={() => setAllowInvites(!allowInvites)}
                className={cn(
                  "px-3 py-1 rounded-lg text-xs font-bold transition-all",
                  allowInvites ? "bg-emerald-500/20 text-emerald-400 border border-emerald-500/30" : "bg-red-500/20 text-red-400 border border-red-500/30"
                )}
              >
                {allowInvites ? "All Members" : "Admins Only"}
              </button>
            </div>
          </div>

          <button
            type="submit"
            disabled={loading || !groupName.trim()}
            className="w-full py-3 bg-emerald-600 hover:bg-emerald-500 text-white font-bold rounded-xl text-sm transition-all shadow-md disabled:opacity-50 flex items-center justify-center gap-2"
          >
            <UserCheck className="w-4 h-4" />
            {loading ? "Creating Group..." : `Create Group Chat (${addedMembers.length + 1} Members)`}
          </button>
        </form>
      </div>
    </div>
  );
}
