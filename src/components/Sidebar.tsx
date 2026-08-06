import React, { useState, useEffect } from 'react';
import { useAuth } from '../store/auth';
import { useApp } from '../context/AppContext';
import { LanguageSelector } from './LanguageSelector';
import { Search, Users, MessageSquare, Plus, LogOut, Settings, ShieldAlert, ShoppingBag, Bot, UserCheck, Check, X, Ban, Sparkles, Lock, Key, Globe } from 'lucide-react';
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
  onOpenFeedback: () => void;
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
  onOpenFeedback,
  onOpenAdmin,
  onOpenEmoticons,
  onOpenCreateGroup,
  onOpenUserProfile
}: SidebarProps) {
  const { profile, updateProfileData } = useAuth();
  const { showNotification, t } = useApp();
  const [searchQuery, setSearchQuery] = useState('');
  const [directChats, setDirectChats] = useState<DirectChat[]>([]);
  const [groupChats, setGroupChats] = useState<GroupChat[]>([]);
  const [friendRequests, setFriendRequests] = useState<FriendRequest[]>([]);
  const [addFriendEmail, setAddFriendEmail] = useState('');
  const [showAddFriend, setShowAddFriend] = useState(false);
  const [addFriendMsg, setAddFriendMsg] = useState('');

  // Join Room with PIN Modal state
  const [showJoinPinModal, setShowJoinPinModal] = useState(false);
  const [joinRoomName, setJoinRoomName] = useState('');
  const [joinPinInput, setJoinPinInput] = useState('');
  const [joinPinError, setJoinPinError] = useState('');
  const [joinPinLoading, setJoinPinLoading] = useState(false);

  const handleJoinWithPin = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!profile || !joinRoomName.trim()) return;

    setJoinPinLoading(true);
    setJoinPinError('');

    try {
      // Find group chat by name or doc ID
      const allGroupsSnap = await getDocs(collection(db, 'group_chats'));
      let targetDoc: any = null;

      allGroupsSnap.forEach((d) => {
        const data = d.data();
        if (
          d.id === joinRoomName.trim() ||
          data.group_id === joinRoomName.trim() ||
          data.permanent_id === joinRoomName.trim().toUpperCase() ||
          data.group_name?.toLowerCase() === joinRoomName.trim().toLowerCase()
        ) {
          targetDoc = { id: d.id, ...data };
        }
      });

      if (!targetDoc) {
        setJoinPinError('Room not found. Check the room name or ID.');
        setJoinPinLoading(false);
        return;
      }

      if ((targetDoc.workspace || 'personal') !== (profile.account_type || 'personal')) {
        setJoinPinError(`This room is in a different workspace (${targetDoc.workspace || 'personal'}). Switch accounts to join.`);
        setJoinPinLoading(false);
        return;
      }

      // Check PIN (Bypass for school accounts)
      if (profile.account_type !== 'school' && targetDoc.pin_code && targetDoc.pin_code !== joinPinInput.trim()) {
        setJoinPinError('Incorrect Room PIN Code!');
        setJoinPinLoading(false);
        return;
      }

      // Add user to members
      const updatedMembers = Array.from(new Set([...(targetDoc.members || []), profile.uid]));
      await updateDoc(doc(db, 'group_chats', targetDoc.id), {
        members: updatedMembers,
        [`member_roles.${profile.uid}`]: targetDoc.creator_uid === profile.uid ? 'owner' : (targetDoc.member_roles?.[profile.uid] || 'member'),
        last_updated: serverTimestamp()
      });

      setJoinRoomName('');
      setJoinPinInput('');
      setShowJoinPinModal(false);
      onSelectGroup(targetDoc.id, targetDoc.group_name);
    } catch (err: any) {
      console.error('Error joining room with PIN:', err);
      setJoinPinError(err.message || 'Failed to join room');
    } finally {
      setJoinPinLoading(false);
    }
  };

  // Listen to user's direct chats
  useEffect(() => {
    if (!profile) return;
    const q = query(
      collection(db, 'direct_chats'),
      where('participants', 'array-contains', profile.uid)
    );
    const unsub = onSnapshot(q, (snapshot) => {
      const chats: DirectChat[] = [];
      const currentWorkspace = profile.account_type || 'personal';
      snapshot.forEach((d) => {
        const data = { id: d.id, ...d.data() } as DirectChat;
        if ((data.workspace || 'personal') === currentWorkspace) {
          chats.push(data);
        }
      });
      setDirectChats(chats);
    }, (err) => {
      console.warn("Direct chats snapshot error caught:", err);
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
      const currentWorkspace = profile.account_type || 'personal';
      snapshot.forEach((d) => {
        const data = { id: d.id, ...d.data() } as GroupChat;
        if ((data.workspace || 'personal') === currentWorkspace) {
          groups.push(data);
        }
      });
      setGroupChats(groups);
    }, (err) => {
      console.warn("Group chats snapshot error caught:", err);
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
      const currentWorkspace = profile.account_type || 'personal';
      snapshot.forEach((d) => {
        const data = { id: d.id, ...d.data() } as FriendRequest;
        if ((data.workspace || 'personal') === currentWorkspace) {
          reqs.push(data);
        }
      });
      setFriendRequests(reqs);
    }, (err) => {
      console.warn("Friend requests snapshot error caught:", err);
    });
    return unsub;
  }, [profile]);

  const handleAddFriendSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!addFriendEmail.trim() || !profile) return;
    try {
      const searchTerm = addFriendEmail.trim();
      let targetUser: UserProfile | null = null;
      
      // Check email first
      let q = query(collection(db, 'users'), where('email', '==', searchTerm));
      let snap = await getDocs(q);
      
      if (snap.empty) {
        // Try permanent_id
        q = query(collection(db, 'users'), where('permanent_id', '==', searchTerm.toUpperCase()));
        snap = await getDocs(q);
      }

      if (snap.empty) {
        setAddFriendMsg('User not found.');
        return;
      }
      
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
          updated_at: serverTimestamp(),
          workspace: profile.account_type || 'personal'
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
        last_updated: serverTimestamp(),
        workspace: profile.account_type || 'personal'
      }, { merge: true });
    } catch (e) {
      console.error(e);
    }
  };

  const handleDeclineRequest = async (reqId?: string) => {
    if (!reqId) return;
    await deleteDoc(doc(db, 'friend_requests', reqId));
  };

  const [profileMenuOpen, setProfileMenuOpen] = useState(false);

  return (
    <div className={cn(
      "w-80 flex-shrink-0 flex flex-col border-r h-full overflow-hidden",
      isLight ? "bg-white border-slate-200 text-slate-900" : "bg-[#111B21] border-slate-800 text-slate-100"
    )}>
      {/* Top Profile Header */}
      <div className={cn("p-3.5 flex items-center justify-between border-b gap-2 relative", isLight ? "border-slate-200" : "border-slate-800")}>
        <div className="relative flex-1 min-w-0">
          <button 
            onClick={() => setProfileMenuOpen(!profileMenuOpen)}
            className="flex items-center gap-2.5 text-left hover:opacity-80 transition-opacity w-full"
          >
            <img src={profile?.photo_url || 'https://api.dicebear.com/7.x/avataaars/svg?seed=fallback'} alt="Profile" className="w-9 h-9 rounded-full border border-emerald-500/40 object-cover flex-shrink-0" />
            <div className="min-w-0 flex-1">
              <div className="font-semibold text-xs truncate">{profile?.display_name}</div>
              <div className="text-[11px] text-amber-400 font-bold flex items-center gap-0.5 truncate">
                <span>💎</span>
                <span>{profile?.gems_balance === 999999999999 ? '∞' : (profile?.gems_balance ?? 100).toLocaleString()}</span>
              </div>
            </div>
          </button>
          
          {profileMenuOpen && (
            <div className={cn(
              "absolute left-0 top-full mt-2 w-48 rounded-xl shadow-xl border z-50 overflow-hidden py-1",
              isLight ? "bg-white border-slate-200 text-slate-800" : "bg-[#1E293B] border-slate-700 text-slate-200"
            )}>
              <button
                onClick={() => {
                  setProfileMenuOpen(false);
                  if (profile) onOpenUserProfile(profile);
                }}
                className="w-full text-left px-4 py-2 text-sm hover:bg-emerald-500/20 flex items-center gap-2 transition-colors"
              >
                <UserCheck className="w-4 h-4" /> View Profile
              </button>
              
              <button
                onClick={async () => {
                  setProfileMenuOpen(false);
                  if (!profile) return;
                  const newType = profile.account_type === 'school' ? 'personal' : 'school';
                  try {
                    await updateDoc(doc(db, 'users', profile.uid), { account_type: newType });
                    if (updateProfileData) {
                       updateProfileData({ account_type: newType });
                    }
                  } catch (e) {
                     console.error("Failed to switch account type", e);
                  }
                }}
                className="w-full text-left px-4 py-2 text-sm hover:bg-emerald-500/20 flex items-center gap-2 transition-colors"
              >
                <Users className="w-4 h-4" /> 
                {profile?.account_type === 'school' ? "Change to Personal" : "Change to School"}
              </button>
            </div>
          )}
        </div>

        <div className="flex items-center gap-1 flex-shrink-0">
          <LanguageSelector compact={true} />

          {profile?.role === 'admin' && (
            <button
              onClick={onOpenAdmin}
              title="Admin Control Dashboard"
              className="p-1.5 rounded-full hover:bg-amber-500/20 text-amber-400 transition-colors"
            >
              <ShieldAlert className="w-4 h-4" />
            </button>
          )}
          <button
            onClick={() => {
              if (profile?.is_guest) {
                showNotification("Guest Mode Notice", "Sticker Marketplace is unavailable for guest test accounts.", "warning");
                return;
              }
              onOpenEmoticons();
            }}
            title={profile?.is_guest ? "Shop disabled in Guest Mode" : t('marketplace')}
            className={cn(
              "p-1.5 rounded-full transition-colors relative",
              isLight ? "hover:bg-slate-100 text-slate-600" : "hover:bg-slate-800 text-slate-300",
              profile?.is_guest && "opacity-50 cursor-not-allowed"
            )}
          >
            <ShoppingBag className="w-4 h-4" />
          </button>
          <button
            onClick={onOpenSettings}
            title={t('settings')}
            className={cn("p-1.5 rounded-full transition-colors", isLight ? "hover:bg-slate-100 text-slate-600" : "hover:bg-slate-800 text-slate-300")}
          >
            <Settings className="w-4 h-4" />
          </button>

          <button
            onClick={() => auth.signOut()}
            title="Sign Out"
            className={cn("p-1.5 rounded-full transition-colors", isLight ? "hover:bg-slate-100 text-slate-600" : "hover:bg-slate-800 text-slate-300")}
          >
            <LogOut className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* Search Bar */}
      <div className="p-3">
        <div className={cn("flex items-center gap-2 px-3.5 py-2 rounded-xl border text-sm", isLight ? "bg-slate-100 border-slate-200 text-slate-700" : "bg-[#202C33] border-slate-800 text-slate-300")}>
          <Search className="w-4 h-4 flex-shrink-0 text-slate-400" />
          <input
            type="text"
            placeholder={t('search_chats')}
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="bg-transparent border-none focus:outline-none w-full text-xs placeholder-slate-500"
          />
        </div>
      </div>

      {/* Navigation List */}
      <div className="flex-1 overflow-y-auto px-3 space-y-4">
        {/* Public Channels (Hidden in School Mode) */}
        {profile?.account_type !== 'school' && (
          <div>
            <div className={cn("text-[11px] font-bold tracking-wider uppercase mb-1.5 px-2", isLight ? "text-slate-500" : "text-slate-400")}>
              {t('public_channels')}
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
                <div className="font-semibold text-sm truncate">{t('public_community_stream')}</div>
                <div className={cn("text-xs truncate", isLight ? "text-slate-500" : "text-slate-400")}>{t('public_community_desc')}</div>
              </div>
            </button>
          </div>
        )}

        {/* Direct Messages & Alex AI */}
        <div>
          <div className="flex items-center justify-between mb-1.5 px-2">
            <span className={cn("text-[11px] font-bold tracking-wider uppercase flex items-center gap-1", isLight ? "text-slate-500" : "text-slate-400")}>
              {t('direct_messages')} {profile?.is_guest && <span className="text-[9px] px-1.5 py-0.2 rounded bg-amber-500/20 text-amber-400">{t('locked_in_guest')}</span>}
            </span>
            {!profile?.is_guest && (
              <button
                onClick={() => setShowAddFriend(!showAddFriend)}
                className={cn("p-1 rounded-md transition-colors", isLight ? "hover:bg-slate-200 text-slate-600" : "hover:bg-slate-800 text-slate-400")}
                title={t('add_friend')}
              >
                <Plus className="w-4 h-4" />
              </button>
            )}
          </div>

          {showAddFriend && (
            <div className={cn("mb-3 p-2.5 rounded-xl border space-y-2", isLight ? "bg-slate-50 border-slate-200" : "bg-[#1E293B] border-slate-700")}>
              <form onSubmit={handleAddFriendSubmit} className="space-y-2">
                <input
                  type="text"
                  placeholder={profile?.account_type === 'school' ? "Enter Student ID or Email" : t('friend_email_ph')}
                  value={addFriendEmail}
                  onChange={(e) => setAddFriendEmail(e.target.value)}
                  className={cn("w-full px-3 py-1.5 rounded-lg border text-xs", isLight ? "bg-white border-slate-300 text-slate-800" : "bg-[#0F172A] border-slate-700 text-white")}
                />
                <button type="submit" className="w-full py-1.5 bg-emerald-600 hover:bg-emerald-500 text-white rounded-lg text-xs font-bold transition-colors">
                  {t('send_friend_req')}
                </button>
              </form>
              <div className="flex items-center gap-2">
                <div className="h-px bg-slate-500/30 flex-1"></div>
                <span className="text-[9px] font-bold text-slate-500 uppercase">OR</span>
                <div className="h-px bg-slate-500/30 flex-1"></div>
              </div>
              <button 
                type="button"
                onClick={() => {
                  const id = prompt("Simulate scanning a QR Code. Enter the User ID or Room ID:");
                  if (id) {
                    setAddFriendEmail(id);
                  }
                }}
                className="w-full py-1.5 bg-blue-600/20 text-blue-400 hover:bg-blue-600/30 border border-blue-500/30 rounded-lg text-xs font-bold flex items-center justify-center gap-1.5 transition-colors"
              >
                <span className="text-sm">📷</span> Scan QR Code
              </button>
              {addFriendMsg && <div className="text-[10px] text-emerald-400 text-center font-semibold pt-1">{addFriendMsg}</div>}
            </div>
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
              {profile?.account_type === 'school' ? 'Classrooms / Groups' : t('group_chats')}
            </span>
            <div className="flex items-center gap-1">
              <button
                onClick={() => setShowJoinPinModal(true)}
                className="px-2 py-0.5 rounded-md bg-amber-500/20 text-amber-400 border border-amber-500/30 text-[10px] font-bold flex items-center gap-1 hover:bg-amber-500/30 transition-all"
                title={t('join_pin')}
              >
                <Key className="w-3 h-3 text-amber-400" /> {t('join_pin')}
              </button>
              <button
                onClick={onOpenCreateGroup}
                className={cn("p-1 rounded-md transition-colors flex items-center gap-1 text-[10px] font-bold px-2", isLight ? "hover:bg-slate-200 text-slate-600" : "hover:bg-slate-800 text-slate-400")}
                title={profile?.account_type === 'school' ? 'Create Room/Class' : t('create_group')}
              >
                <Plus className="w-3 h-3" />
                {profile?.account_type === 'school' ? 'New' : ''}
              </button>
            </div>
          </div>

          {/* Join Room with PIN Modal */}
          {showJoinPinModal && (
            <div className="mb-3 p-3 rounded-xl border border-amber-500/30 bg-amber-500/10 space-y-2 animate-in fade-in duration-200">
              <div className="flex items-center justify-between">
                <div className="text-xs font-bold text-amber-400 flex items-center gap-1">
                  <Key className="w-3.5 h-3.5" /> {t('join_pin')}
                </div>
                <button onClick={() => setShowJoinPinModal(false)} className="text-slate-400 hover:text-white">
                  <X className="w-3.5 h-3.5" />
                </button>
              </div>
              <form onSubmit={handleJoinWithPin} className="space-y-2">
                <input
                  type="text"
                  placeholder={t('room_name_id')}
                  value={joinRoomName}
                  onChange={(e) => setJoinRoomName(e.target.value)}
                  className="w-full px-2.5 py-1.5 rounded-lg border border-slate-700 bg-[#0F172A] text-xs text-white"
                />
                {profile?.account_type !== 'school' && (
                  <input
                    type="text"
                    placeholder={t('enter_pin')}
                    value={joinPinInput}
                    onChange={(e) => setJoinPinInput(e.target.value)}
                    className="w-full px-2.5 py-1.5 rounded-lg border border-slate-700 bg-[#0F172A] text-xs font-mono font-bold text-amber-300"
                  />
                )}
                <button
                  type="submit"
                  disabled={joinPinLoading || !joinRoomName.trim()}
                  className="w-full py-1.5 bg-amber-600 hover:bg-amber-500 text-white font-bold rounded-lg text-xs flex items-center justify-center gap-1 disabled:opacity-50"
                >
                  <Key className="w-3.5 h-3.5" />
                  {joinPinLoading ? "..." : (profile?.account_type === 'school' ? 'Join Classroom' : t('unlock_join'))}
                </button>
                <button 
                  type="button"
                  onClick={() => {
                    const id = prompt("Simulate scanning a Room QR Code. Enter Room ID:");
                    if (id) {
                      setJoinRoomName(id);
                    }
                  }}
                  className="w-full py-1.5 bg-amber-600/20 text-amber-400 hover:bg-amber-600/30 border border-amber-500/30 rounded-lg text-xs font-bold flex items-center justify-center gap-1.5 transition-colors mt-1"
                >
                  <span className="text-sm">📷</span> Scan Room QR
                </button>
                {joinPinError && (
                  <p className="text-[10px] font-semibold text-red-400">{joinPinError}</p>
                )}
              </form>
            </div>
          )}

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
                <div className="font-semibold text-sm truncate flex items-center gap-1.5">
                  <span className="truncate">{group.group_name}</span>
                  {group.pin_code && (
                    <span className="px-1.5 py-0.2 rounded text-[9px] font-bold bg-amber-500/20 text-amber-400 border border-amber-500/30 flex items-center gap-0.5 flex-shrink-0">
                      <Lock className="w-2.5 h-2.5" /> PIN
                    </span>
                  )}
                </div>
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
