import React, { useState, useEffect } from 'react';
import { useAuth } from '../store/auth';
import { Search, Users, MessageSquare, Plus, LogOut, Settings, ShieldAlert, ShoppingBag, Bot, UserCheck, Check, X, Ban, Sparkles } from 'lucide-react';
import { auth, db } from '../lib/firebase';
import { collection, query, where, onSnapshot, getDocs, doc, setDoc, updateDoc, deleteDoc, addDoc, serverTimestamp } from 'firebase/firestore';
import { DirectChat, GroupChat, FriendRequest, UserProfile } from '../types';
import { cn } from '../lib/utils';

interface SidebarProps {
  isLight: boolean;
  activeChatType: 'public' | 'direct' | 'group';
  activeChatId: string;
  onSelectPublic: () => void;
  onSelectDirect: (chatId: string, name: string, photo: string, email: string) => void;
  onSelectGroup: (groupId: string, name: string) => void;
  onOpenSettings: () => void;
  onOpenAdmin: () => void;
  onOpenEmoticons: () => void;
  onOpenCreateGroup: () => void;
  onOpenUserProfile: (user: UserProfile) => void;
}

export function Sidebar({
  isLight,
  activeChatType,
  activeChatId,
  onSelectPublic,
  onSelectDirect,
  onSelectGroup,
  onOpenSettings,
  onOpenAdmin,
  onOpenEmoticons,
  onOpenCreateGroup,
  onOpenUserProfile
}: SidebarProps) {
  const { profile } = useAuth();
  const [searchQuery, setSearchQuery] = useState('');
  const [directChats, setDirectChats] = useState<DirectChat[]>([]);
  const [groupChats, setGroupChats] = useState<GroupChat[]>([]);
  const [friendRequests, setFriendRequests] = useState<FriendRequest[]>([]);
  const [addFriendEmail, setAddFriendEmail] = useState('');
  const [showAddFriend, setShowAddFriend] = useState(false);
  const [addFriendMsg, setAddFriendMsg] = useState('');

  // Listen to user's direct chats
  useEffect(() => {
    if (!profile) return;
    const q = query(
      collection(db, 'direct_chats'),
      where('participants', 'array-contains', profile.uid)
    );
    const unsub = onSnapshot(q, (snapshot) => {
      const chats: DirectChat[] = [];
      snapshot.forEach((d) => chats.push({ id: d.id, ...d.data() } as DirectChat));
      setDirectChats(chats);
    });
    return unsub;
  }, [profile]);

  // Listen to group chats
  useEffect(() => {
    if (!profile) return;
    const q = query(
      collection(db, 'group_chats'),
      where('members', 'array-contains', profile.uid)
    );
    const unsub = onSnapshot(q, (snapshot) => {
      const groups: GroupChat[] = [];
      snapshot.forEach((d) => groups.push({ id: d.id, ...d.data() } as GroupChat));
      setGroupChats(groups);
    });
    return unsub;
  }, [profile]);

  // Listen to incoming friend requests
  useEffect(() => {
    if (!profile) return;
    const q = query(
      collection(db, 'friend_requests'),
      where('receiver_uid', '==', profile.uid),
      where('status', '==', 'pending')
    );
    const unsub = onSnapshot(q, (snapshot) => {
      const reqs: FriendRequest[] = [];
      snapshot.forEach((d) => reqs.push({ id: d.id, ...d.data() } as FriendRequest));
      setFriendRequests(reqs);
    });
    return unsub;
  }, [profile]);

  const handleAddFriendSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!addFriendEmail.trim() || !profile) return;
    try {
      const q = query(collection(db, 'users'), where('email', '==', addFriendEmail.trim()));
      const snap = await getDocs(q);
      if (snap.empty) {
        setAddFriendMsg('User not found.');
        return;
      }
      let targetUser: UserProfile | null = null;
      snap.forEach(d => { targetUser = d.data() as UserProfile; });
      if (targetUser) {
        await addDoc(collection(db, 'friend_requests'), {
          request_id: `${profile.uid}_${(targetUser as UserProfile).uid}`,
          sender_uid: profile.uid,
          sender_email: profile.email,
          sender_name: profile.display_name,
          sender_photo_url: profile.photo_url,
          receiver_uid: (targetUser as UserProfile).uid,
          receiver_email: (targetUser as UserProfile).email,
          status: 'pending',
          updated_at: serverTimestamp()
        });
        setAddFriendMsg('Friend request sent!');
        setAddFriendEmail('');
        setTimeout(() => setAddFriendMsg(''), 3000);
      }
    } catch (e: any) {
      setAddFriendMsg(e.message);
    }
  };

  const handleAcceptRequest = async (req: FriendRequest) => {
    if (!req.id || !profile) return;
    try {
      await updateDoc(doc(db, 'friend_requests', req.id), { status: 'accepted' });
      // Create direct chat automatically
      const chatId = profile.uid < req.sender_uid ? `${profile.uid}_${req.sender_uid}` : `${req.sender_uid}_${profile.uid}`;
      await setDoc(doc(db, 'direct_chats', chatId), {
        chat_id: chatId,
        participants: [profile.uid, req.sender_uid],
        participant_data: {
          [profile.uid]: { name: profile.display_name, photo_url: profile.photo_url, email: profile.email },
          [req.sender_uid]: { name: req.sender_name, photo_url: req.sender_photo_url, email: req.sender_email }
        },
        last_updated: serverTimestamp()
      }, { merge: true });
    } catch (e) {
      console.error(e);
    }
  };

  const handleDeclineRequest = async (reqId?: string) => {
    if (!reqId) return;
    await deleteDoc(doc(db, 'friend_requests', reqId));
  };

  return (
    <div className={cn(
      "w-80 flex-shrink-0 flex flex-col border-r h-full overflow-hidden",
      isLight ? "bg-white border-slate-200 text-slate-900" : "bg-[#111B21] border-slate-800 text-slate-100"
    )}>
      {/* Top Profile Header */}
      <div className={cn("p-4 flex items-center justify-between border-b", isLight ? "border-slate-200" : "border-slate-800")}>
        <button 
          onClick={() => profile && onOpenUserProfile(profile)}
          className="flex items-center gap-3 text-left hover:opacity-80 transition-opacity"
        >
          <img src={profile?.photo_url || 'https://api.dicebear.com/7.x/avataaars/svg?seed=fallback'} alt="Profile" className="w-10 h-10 rounded-full border border-emerald-500/40 object-cover" />
          <div>
            <div className="font-semibold text-sm truncate max-w-[120px]">{profile?.display_name}</div>
            <div className="text-xs text-amber-400 font-bold flex items-center gap-1">
              <span>💎</span>
              {profile?.gems_balance === 999999999999 ? '∞' : (profile?.gems_balance ?? 100).toLocaleString()}
            </div>
          </div>
        </button>

        <div className="flex items-center gap-1">
          {profile?.role === 'admin' && (
            <button
              onClick={onOpenAdmin}
              title="Admin Control Dashboard"
              className="p-2 rounded-full hover:bg-amber-500/20 text-amber-400 transition-colors"
            >
              <ShieldAlert className="w-5 h-5" />
            </button>
          )}
          <button
            onClick={onOpenEmoticons}
            title="Sticker Marketplace"
            className={cn("p-2 rounded-full transition-colors", isLight ? "hover:bg-slate-100 text-slate-600" : "hover:bg-slate-800 text-slate-300")}
          >
            <ShoppingBag className="w-5 h-5" />
          </button>
          <button
            onClick={onOpenSettings}
            title="Settings"
            className={cn("p-2 rounded-full transition-colors", isLight ? "hover:bg-slate-100 text-slate-600" : "hover:bg-slate-800 text-slate-300")}
          >
            <Settings className="w-5 h-5" />
          </button>
          <button
            onClick={() => auth.signOut()}
            title="Sign Out"
            className={cn("p-2 rounded-full transition-colors", isLight ? "hover:bg-slate-100 text-slate-600" : "hover:bg-slate-800 text-slate-300")}
          >
            <LogOut className="w-5 h-5" />
          </button>
        </div>
      </div>

      {/* Search Bar */}
      <div className="p-3">
        <div className={cn("flex items-center gap-2 px-3.5 py-2 rounded-xl border text-sm", isLight ? "bg-slate-100 border-slate-200 text-slate-700" : "bg-[#202C33] border-slate-800 text-slate-300")}>
          <Search className="w-4 h-4 flex-shrink-0 text-slate-400" />
          <input
            type="text"
            placeholder="Search channels & friends..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="bg-transparent border-none focus:outline-none w-full text-xs placeholder-slate-500"
          />
        </div>
      </div>

      {/* Navigation List */}
      <div className="flex-1 overflow-y-auto px-3 space-y-4">
        {/* Public Channels */}
        <div>
          <div className={cn("text-[11px] font-bold tracking-wider uppercase mb-1.5 px-2", isLight ? "text-slate-500" : "text-slate-400")}>
            PUBLIC CHANNELS
          </div>
          <button
            onClick={onSelectPublic}
            className={cn(
              "w-full flex items-center gap-3 p-3 rounded-xl transition-all border",
              activeChatType === 'public'
                ? "bg-emerald-500/10 border-emerald-500/40 text-emerald-400 font-semibold"
                : (isLight ? "bg-white border-slate-200 hover:bg-slate-50 text-slate-800" : "bg-[#111B21] border-slate-800/80 hover:bg-[#202C33] text-slate-200")
            )}
          >
            <div className="w-10 h-10 rounded-full bg-emerald-500 flex items-center justify-center text-white font-bold text-lg flex-shrink-0 shadow-sm">
              #
            </div>
            <div className="flex-1 text-left min-w-0">
              <div className="font-semibold text-sm truncate"># Public Community Stream</div>
              <div className={cn("text-xs truncate", isLight ? "text-slate-500" : "text-slate-400")}>Live stream & gem tipping</div>
            </div>
          </button>
        </div>

        {/* Direct Messages & Alex AI */}
        <div>
          <div className="flex items-center justify-between mb-1.5 px-2">
            <span className={cn("text-[11px] font-bold tracking-wider uppercase", isLight ? "text-slate-500" : "text-slate-400")}>
              DIRECT MESSAGES
            </span>
            <button
              onClick={() => setShowAddFriend(!showAddFriend)}
              className={cn("p-1 rounded-md transition-colors", isLight ? "hover:bg-slate-200 text-slate-600" : "hover:bg-slate-800 text-slate-400")}
              title="Add Friend by Email"
            >
              <Plus className="w-4 h-4" />
            </button>
          </div>

          {showAddFriend && (
            <form onSubmit={handleAddFriendSubmit} className="mb-3 p-2.5 rounded-xl border border-slate-700 bg-[#1E293B] space-y-2">
              <input
                type="email"
                placeholder="Friend's email address..."
                value={addFriendEmail}
                onChange={(e) => setAddFriendEmail(e.target.value)}
                className="w-full px-3 py-1.5 rounded-lg border border-slate-700 bg-[#0F172A] text-xs text-white"
              />
              <button type="submit" className="w-full py-1 bg-emerald-600 hover:bg-emerald-500 text-white rounded-lg text-xs font-bold">
                Send Friend Request
              </button>
              {addFriendMsg && <div className="text-[10px] text-emerald-400">{addFriendMsg}</div>}
            </form>
          )}

          {/* Alex System AI (Built-in Gemini Assistant) */}
          <button
            onClick={async () => {
              if (profile) {
                const chatId = `${profile.uid}_alex`;
                try {
                  await setDoc(doc(db, 'direct_chats', chatId), {
                    chat_id: chatId,
                    participants: [profile.uid, 'alex_ai'],
                    participant_data: {
                      [profile.uid]: { name: profile.display_name, photo_url: profile.photo_url, email: profile.email },
                      'alex_ai': { name: 'Alex System AI', photo_url: 'https://api.dicebear.com/7.x/bottts/svg?seed=AlexAI', email: 'alex@gemini.ai' }
                    },
                    last_updated: serverTimestamp()
                  }, { merge: true });
                } catch (err) {
                  console.error("Failed to initialize Alex chat", err);
                }
              }
              onSelectDirect('alex_system_ai', 'Alex System AI', 'https://api.dicebear.com/7.x/bottts/svg?seed=AlexAI', 'alex@gemini.ai');
            }}
            className={cn(
              "w-full flex items-center gap-3 p-2.5 rounded-xl transition-all border mb-1.5",
              activeChatType === 'direct' && activeChatId === 'alex_system_ai'
                ? "bg-cyan-500/10 border-cyan-500/40 text-cyan-400 font-semibold"
                : (isLight ? "bg-slate-50 border-slate-200 hover:bg-slate-100" : "bg-[#1E293B]/60 border-slate-800 hover:bg-[#202C33]")
            )}
          >
            <div className="relative flex-shrink-0">
              <div className="w-10 h-10 rounded-full bg-gradient-to-br from-cyan-500 to-blue-600 flex items-center justify-center text-white shadow-md">
                <Bot className="w-5 h-5" />
              </div>
              <span className="absolute -bottom-0.5 -right-0.5 w-3.5 h-3.5 bg-cyan-400 border-2 border-[#111B21] rounded-full"></span>
            </div>
            <div className="flex-1 text-left min-w-0">
              <div className="flex items-center justify-between">
                <span className="font-semibold text-sm truncate flex items-center gap-1">
                  Alex System
                  <span className="px-1.5 py-0.2 rounded text-[9px] font-bold bg-cyan-500/20 text-cyan-400 border border-cyan-500/30">AI</span>
                </span>
              </div>
              <div className={cn("text-xs truncate", isLight ? "text-slate-500" : "text-slate-400")}>Gemini 3.5 Flash Lite Assistant</div>
            </div>
          </button>

          {/* Friend Direct Chats */}
          {directChats
            .filter((chat) => !chat.participants.includes('alex_ai'))
            .map((chat) => {
            const otherUid = chat.participants.find((p) => p !== profile?.uid) || '';
            const otherData = chat.participant_data?.[otherUid] || { name: 'Friend', photo_url: '', email: '' };
            return (
              <button
                key={chat.id}
                onClick={() => onSelectDirect(chat.id, otherData.name, otherData.photo_url, otherData.email)}
                className={cn(
                  "w-full flex items-center gap-3 p-2.5 rounded-xl transition-all border mb-1.5",
                  activeChatType === 'direct' && activeChatId === chat.id
                    ? "bg-emerald-500/10 border-emerald-500/40 text-emerald-400 font-semibold"
                    : (isLight ? "hover:bg-slate-50 border-transparent" : "hover:bg-[#202C33] border-transparent")
                )}
              >
                <img src={otherData.photo_url || 'https://api.dicebear.com/7.x/avataaars/svg?seed=fallback'} alt="" className="w-10 h-10 rounded-full object-cover" />
                <div className="flex-1 text-left min-w-0">
                  <div className="font-semibold text-sm truncate">{otherData.name}</div>
                  <div className={cn("text-xs truncate", isLight ? "text-slate-500" : "text-slate-400")}>{otherData.email}</div>
                </div>
              </button>
            );
          })}
        </div>

        {/* Custom Group Chats */}
        <div>
          <div className="flex items-center justify-between mb-1.5 px-2">
            <span className={cn("text-[11px] font-bold tracking-wider uppercase", isLight ? "text-slate-500" : "text-slate-400")}>
              GROUP CHATS
            </span>
            <button
              onClick={onOpenCreateGroup}
              className={cn("p-1 rounded-md transition-colors", isLight ? "hover:bg-slate-200 text-slate-600" : "hover:bg-slate-800 text-slate-400")}
              title="Create Custom Group Chat"
            >
              <Plus className="w-4 h-4" />
            </button>
          </div>

          {groupChats.map((group) => (
            <button
              key={group.id}
              onClick={() => onSelectGroup(group.id, group.group_name)}
              className={cn(
                "w-full flex items-center gap-3 p-2.5 rounded-xl transition-all border mb-1.5",
                activeChatType === 'group' && activeChatId === group.id
                  ? "bg-emerald-500/10 border-emerald-500/40 text-emerald-400 font-semibold"
                  : (isLight ? "hover:bg-slate-50 border-transparent" : "hover:bg-[#202C33] border-transparent")
              )}
            >
              <div className="w-10 h-10 rounded-full bg-slate-700 flex items-center justify-center text-white font-bold flex-shrink-0">
                <Users className="w-5 h-5 text-emerald-400" />
              </div>
              <div className="flex-1 text-left min-w-0">
                <div className="font-semibold text-sm truncate">{group.group_name}</div>
                <div className={cn("text-xs truncate", isLight ? "text-slate-500" : "text-slate-400")}>{group.members.length} members</div>
              </div>
            </button>
          ))}
        </div>

        {/* Incoming Friend Requests */}
        {friendRequests.length > 0 && (
          <div className="p-3 rounded-xl border border-amber-500/30 bg-amber-500/5 space-y-2">
            <div className="text-xs font-bold text-amber-400 uppercase tracking-wider flex items-center gap-1.5">
              <UserCheck className="w-4 h-4" /> Friend Requests ({friendRequests.length})
            </div>
            {friendRequests.map((req) => (
              <div key={req.id} className="p-2 rounded-lg bg-[#1E293B] border border-slate-700 flex items-center justify-between text-xs">
                <span className="font-semibold truncate max-w-[120px]">{req.sender_name}</span>
                <div className="flex items-center gap-1">
                  <button onClick={() => handleAcceptRequest(req)} className="p-1 rounded bg-emerald-600 text-white hover:bg-emerald-500">
                    <Check className="w-3.5 h-3.5" />
                  </button>
                  <button onClick={() => handleDeclineRequest(req.id)} className="p-1 rounded bg-red-600 text-white hover:bg-red-500">
                    <X className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
