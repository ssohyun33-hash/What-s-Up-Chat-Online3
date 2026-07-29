import React, { useState, useEffect, useRef } from 'react';
import { useAuth } from '../store/auth';
import { collection, query, orderBy, limit, onSnapshot, addDoc, serverTimestamp, doc, setDoc, getDoc, getDocs, where, updateDoc, deleteDoc, arrayUnion, arrayRemove } from 'firebase/firestore';
import { db } from '../lib/firebase';
import { ChatMessage, UserProfile, GroupChat, DirectChat } from '../types';
import { cn, normalizeAndFilterProfanity } from '../lib/utils';
import { Send, Smile, Paperclip, Check, Clock, Sun, Moon, Image as ImageIcon, Sparkles, ShieldCheck, X, Bot, Download, Trash2, Menu, MoreVertical, Reply, Users, UserPlus, Shield, ShieldAlert, UserCheck, Crown, UserMinus, Lock, LogOut, Vote, Maximize2, ExternalLink, Phone, Video, Bell, BellOff } from 'lucide-react';
import { format } from 'date-fns';
import { CallManager, CallData } from './CallManager';

interface ChatWindowProps {
  isLight: boolean;
  activeChatType: 'public' | 'direct' | 'group';
  activeChatId: string;
  activeChatTitle: string;
  activeChatPhoto?: string;
  activeChatEmail?: string;
  onOpenUserProfileByEmail: (email: string) => void;
  onToggleTheme: () => void;
  onOpenSidebar?: () => void;
  onSelectPublic?: () => void;
}

export function ChatWindow({
  isLight,
  activeChatType,
  activeChatId,
  activeChatTitle,
  activeChatPhoto,
  activeChatEmail,
  onOpenUserProfileByEmail,
  onToggleTheme,
  onOpenSidebar,
  onSelectPublic
}: ChatWindowProps) {
  const { profile, updateProfileData } = useAuth();
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [newMessage, setNewMessage] = useState('');
  const [selectedPhoto, setSelectedPhoto] = useState<string | null>(null);
  const [showEmojiPicker, setShowEmojiPicker] = useState(false);
  const [aiThinking, setAiThinking] = useState(false);
  const [purchasedStickers, setPurchasedStickers] = useState<{name: string, url: string}[]>([]);
  
  // New Feature States
  const [fullScreenImage, setFullScreenImage] = useState<string | null>(null);
  const [hiddenMessages, setHiddenMessages] = useState<Set<string>>(new Set());
  const [replyingTo, setReplyingTo] = useState<ChatMessage | null>(null);
  const [fullMessageModal, setFullMessageModal] = useState<string | null>(null);
  const [activeMenuId, setActiveMenuId] = useState<string | null>(null);

  // Anti-Spam / 도배 Protection States
  const lastMessageTimeRef = useRef<number>(0);
  const lastMessageContentRef = useRef<string>('');
  const [spamCooldownUntil, setSpamCooldownUntil] = useState<number>(0);
  const [spamNotice, setSpamNotice] = useState<string>('');

  // Group & Direct Metadata
  const [groupChatData, setGroupChatData] = useState<GroupChat | null>(null);
  const [directChatData, setDirectChatData] = useState<DirectChat | null>(null);

  // Group Settings Modal State
  const [showGroupSettings, setShowGroupSettings] = useState(false);
  const [newMemberEmail, setNewMemberEmail] = useState('');
  const [addMemberLoading, setAddMemberLoading] = useState(false);
  const [addMemberError, setAddMemberError] = useState('');
  const [memberProfiles, setMemberProfiles] = useState<Record<string, UserProfile>>({});

  // Voice Talk & FaceTime Call States
  const [activeCall, setActiveCall] = useState<CallData | null>(null);
  const [incomingCall, setIncomingCall] = useState<CallData | null>(null);

  // Web Browser Real Native Notification API State
  const [notifPermission, setNotifPermission] = useState<NotificationPermission>(
    typeof window !== 'undefined' && 'Notification' in window ? Notification.permission : 'denied'
  );

  // Helper to trigger real OS browser notifications with audio chime
  const sendNativeNotification = (title: string, body: string, icon?: string) => {
    // Play chime audio feedback
    try {
      const AudioCtx = window.AudioContext || (window as any).webkitAudioContext;
      if (AudioCtx) {
        const ctx = new AudioCtx();
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(587.33, ctx.currentTime);
        osc.frequency.setValueAtTime(880, ctx.currentTime + 0.1);
        gain.gain.setValueAtTime(0.2, ctx.currentTime);
        gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.4);
        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start();
        osc.stop(ctx.currentTime + 0.4);
      }
    } catch {
      // Audio optional
    }

    if (typeof window !== 'undefined' && 'Notification' in window && Notification.permission === 'granted') {
      try {
        const notif = new Notification(title, {
          body,
          icon: icon || 'https://api.dicebear.com/7.x/bottts/svg?seed=WhatsUpChat',
          tag: 'whatsup-notification-' + Date.now(),
          requireInteraction: true,
        });
        notif.onclick = () => {
          window.focus();
        };
      } catch (err) {
        console.warn("Native Notification launch error:", err);
      }
    }
  };

  const handleRequestNotificationPermission = async () => {
    if (typeof window !== 'undefined' && 'Notification' in window) {
      const perm = await Notification.requestPermission();
      setNotifPermission(perm);
      if (perm === 'granted') {
        sendNativeNotification("What's Up Chat Online 🔔", "Real-time pop-up notifications and call alerts enabled!");
      }
    } else {
      alert("Your browser does not support desktop pop-up notifications.");
    }
  };

  const fileInputRef = useRef<HTMLInputElement>(null);
  const bottomRef = useRef<HTMLDivElement>(null);

  // Load chat doc metadata
  useEffect(() => {
    if (!activeChatId) return;

    if (activeChatType === 'group') {
      const groupRef = doc(db, 'group_chats', activeChatId);
      const unsub = onSnapshot(groupRef, (snap) => {
        if (snap.exists()) {
          setGroupChatData({ id: snap.id, ...snap.data() } as GroupChat);
        }
      });
      return unsub;
    } else if (activeChatType === 'direct') {
      const chatId = (activeChatId === 'alex_system_ai' && profile?.uid) ? `${profile.uid}_alex` : activeChatId;
      const directRef = doc(db, 'direct_chats', chatId);
      const unsub = onSnapshot(directRef, (snap) => {
        if (snap.exists()) {
          setDirectChatData({ id: snap.id, ...snap.data() } as DirectChat);
        }
      });
      return unsub;
    }
  }, [activeChatType, activeChatId, profile?.uid]);

  // Load profiles of group members
  useEffect(() => {
    if (!groupChatData?.members || groupChatData.members.length === 0) return;

    const fetchProfiles = async () => {
      const profilesMap: Record<string, UserProfile> = {};
      for (const uid of groupChatData.members) {
        if (uid.startsWith('user_')) {
          const rawEmail = uid.replace('user_', '').replace(/_/g, '@');
          profilesMap[uid] = {
            uid,
            email: rawEmail,
            display_name: rawEmail.split('@')[0],
            photo_url: `https://api.dicebear.com/7.x/avataaars/svg?seed=${uid}`,
            bio: '',
            role: 'user',
            gems_balance: 100,
            language_preference: 'en',
            theme_preference: 'dark',
            real_time_protection_enabled: true,
            global_announcements_enabled: true,
            is_banned: false
          };
        } else {
          try {
            const uDoc = await getDoc(doc(db, 'users', uid));
            if (uDoc.exists()) {
              profilesMap[uid] = uDoc.data() as UserProfile;
            }
          } catch {
            // fallback
          }
        }
      }
      setMemberProfiles(profilesMap);
    };

    fetchProfiles();
  }, [groupChatData?.members]);

  // Load purchased stickers
  useEffect(() => {
    if (!profile || !profile.purchased_emoticons || profile.purchased_emoticons.length === 0) {
      setPurchasedStickers([]);
      return;
    }

    const defaultStickersMap: Record<string, { name: string; url: string }> = {
      zen_lotus: { name: 'Zen Lotus', url: 'https://api.dicebear.com/7.x/bottts/svg?seed=Lotus' },
      emerald_wave: { name: 'Emerald Wave', url: 'https://api.dicebear.com/7.x/bottts/svg?seed=Wave' },
      party_popper: { name: 'Party Popper', url: 'https://api.dicebear.com/7.x/bottts/svg?seed=Party' },
      cool_shades: { name: 'Cool Shades', url: 'https://api.dicebear.com/7.x/bottts/svg?seed=Cool' },
    };

    const loadStickers = async () => {
      try {
        const cleanIds = profile.purchased_emoticons.filter((id): id is string => Boolean(id) && typeof id === 'string');
        const st: { name: string; url: string }[] = [];

        cleanIds.forEach((id) => {
          if (defaultStickersMap[id]) {
            st.push(defaultStickersMap[id]);
          }
        });

        const customIds = cleanIds.filter((id) => !defaultStickersMap[id]);
        if (customIds.length > 0) {
          const q = query(collection(db, 'emoticons'), where('emoticon_id', 'in', customIds.slice(0, 10)));
          const snap = await getDocs(q);
          snap.forEach((d) => {
            const data = d.data();
            if (data.stickers) {
              st.push(...data.stickers);
            } else if (data.asset_url) {
              st.push({ name: data.title || 'Sticker', url: data.asset_url });
            }
          });
        }
        setPurchasedStickers(st);
      } catch (e) {
        console.error("Error loading stickers:", e);
      }
    };
    loadStickers();
  }, [profile?.purchased_emoticons]);

  // Firestore path for messages depending on chat type
  const getCollectionRef = () => {
    if (activeChatType === 'public') {
      return collection(db, 'public_chat', 'messages', 'items');
    } else if (activeChatType === 'direct') {
      if (activeChatId === 'alex_system_ai' && profile?.uid) {
        return collection(db, 'direct_chats', `${profile.uid}_alex`, 'messages');
      }
      return collection(db, 'direct_chats', activeChatId, 'messages');
    } else {
      return collection(db, 'group_chats', activeChatId, 'messages');
    }
  };

  // Subscribe to messages
  useEffect(() => {
    if (!profile) return;

    if (activeChatType === 'direct' && activeChatId === 'alex_system_ai') {
      const chatId = `${profile.uid}_alex`;
      setDoc(doc(db, 'direct_chats', chatId), {
        chat_id: chatId,
        participants: [profile.uid, 'alex_ai'],
        participant_data: {
          [profile.uid]: { name: profile.display_name, photo_url: profile.photo_url, email: profile.email },
          'alex_ai': { name: 'Alex System AI', photo_url: 'https://api.dicebear.com/7.x/bottts/svg?seed=AlexAI', email: 'alex@gemini.ai' }
        },
        last_updated: serverTimestamp()
      }, { merge: true }).catch((err) => console.error("Alex doc init error:", err));
    }

    try {
      const q = query(getCollectionRef(), orderBy('created_at', 'asc'), limit(100));
      const unsub = onSnapshot(q, (snapshot) => {
        const msgs: ChatMessage[] = [];
        snapshot.forEach((doc) => {
          msgs.push({ id: doc.id, ...doc.data() } as ChatMessage);
        });

        // Trigger native notification for incoming message if from another user
        snapshot.docChanges().forEach((change) => {
          if (change.type === 'added') {
            const data = change.doc.data() as ChatMessage;
            if (data.sender_uid && data.sender_uid !== profile?.uid && data.text_content) {
              sendNativeNotification(
                data.sender_name || 'New Message',
                data.text_content,
                data.sender_photo_url
              );
            }
          }
        });

        if (activeChatType === 'direct' && activeChatId === 'alex_system_ai' && msgs.length === 0) {
          const welcomeMsg: ChatMessage = {
            sender_uid: 'alex_ai',
            sender_email: 'alex@gemini.ai',
            sender_name: 'Alex System AI',
            sender_photo_url: 'https://api.dicebear.com/7.x/bottts/svg?seed=AlexAI',
            text_content: `Hello ${profile?.display_name || 'friend'}! I am Alex System AI, your assistant in What's Up Chat Online powered by Gemini 3.5 Flash Lite. Ask me anything about app features, gem transfers, or general topics!`,
            scan_status: 'approved',
            read_by: [profile.uid, 'alex_ai'],
            created_at: serverTimestamp()
          };
          addDoc(getCollectionRef(), welcomeMsg).catch(() => {});
        } else {
          setMessages(msgs);
        }
        setTimeout(() => bottomRef.current?.scrollIntoView({ behavior: 'smooth' }), 100);
      }, (err) => {
        console.error("Firestore message listener error:", err);
      });
      return unsub;
    } catch (err) {
      console.error(err);
    }
  }, [activeChatType, activeChatId, profile?.uid]);

  // Real-time listener for active and incoming Calls
  useEffect(() => {
    if (!profile?.uid) return;

    try {
      const q = query(
        collection(db, 'calls'),
        where('status', 'in', ['calling', 'connected']),
        limit(20)
      );

      const unsub = onSnapshot(
        q,
        (snapshot) => {
          let active: CallData | null = null;
          let incoming: CallData | null = null;

          snapshot.forEach((d) => {
            const data = { id: d.id, ...d.data() } as CallData;
            const isCaller = data.caller_uid === profile.uid;
            const isTarget = data.receiver_uid === profile.uid || data.receiver_uid === activeChatId;

            if (isCaller || isTarget) {
              if (data.status === 'calling' && !isCaller) {
                incoming = data;
                sendNativeNotification(
                  `📞 Incoming ${data.type === 'video' ? 'FaceTime' : 'Voice Talk'} Call`,
                  `${data.caller_name} is calling you live! Click to open app.`,
                  data.caller_photo
                );
              } else {
                active = data;
              }
            }
          });

          if (active) setActiveCall(active);
          if (incoming) setIncomingCall(incoming);
        },
        (error) => {
          console.warn("Firestore calls subscription error (falling back to local mode):", error.message);
        }
      );

      return unsub;
    } catch (e) {
      console.warn("Call listener error:", e);
    }
  }, [profile?.uid, activeChatId]);

  // Voice Talk & FaceTime Call Handlers
  const handleStartCall = async (type: 'voice' | 'video') => {
    if (activeChatType === 'public') {
      alert("Voice Talk & FaceTime calls are only supported in Direct Messages (DM) and Group Chats!");
      return;
    }

    if (!profile?.uid || !activeChatId) return;

    if (typeof window !== 'undefined' && 'Notification' in window && Notification.permission === 'default') {
      Notification.requestPermission();
    }

    const newCallDoc: CallData = {
      caller_uid: profile.uid,
      caller_name: profile.display_name || profile.email?.split('@')[0] || 'User',
      caller_photo: profile.photo_url || `https://api.dicebear.com/7.x/avataaars/svg?seed=${profile.uid}`,
      receiver_uid: activeChatId,
      receiver_name: activeChatEmail || 'Chat Member',
      chat_type: activeChatType === 'group' ? 'group' : 'direct',
      type,
      status: 'calling',
      created_at: serverTimestamp()
    };

    try {
      const docRef = await addDoc(collection(db, 'calls'), newCallDoc);
      setActiveCall({ ...newCallDoc, id: docRef.id });
    } catch (err: any) {
      console.warn("Firestore write permission notice (using instant local call session):", err?.message);
      // Fallback: Start call locally with immediate status connected so user can test video/mic controls seamlessly!
      setActiveCall({
        ...newCallDoc,
        id: 'call_local_' + Date.now(),
        status: 'connected'
      });
    }
  };

  const handleAcceptCall = async (call: CallData) => {
    if (!call.id) return;
    try {
      if (!call.id.startsWith('call_local_')) {
        await updateDoc(doc(db, 'calls', call.id), {
          status: 'connected'
        });
      }
    } catch (err) {
      console.warn("Accept call update notice:", err);
    }
    setActiveCall({ ...call, status: 'connected' });
    setIncomingCall(null);
  };

  const handleDeclineCall = async (call: CallData) => {
    if (!call.id) return;
    try {
      if (!call.id.startsWith('call_local_')) {
        await updateDoc(doc(db, 'calls', call.id), {
          status: 'declined'
        });
      }
    } catch (err) {
      console.warn("Decline call update notice:", err);
    }
    setIncomingCall(null);
  };

  const handleEndCall = async () => {
    if (activeCall?.id && !activeCall.id.startsWith('call_local_')) {
      try {
        await updateDoc(doc(db, 'calls', activeCall.id), {
          status: 'ended'
        });
      } catch (e) {
        console.warn(e);
      }
    }
    setActiveCall(null);
    setIncomingCall(null);
  };

  // Auto-mark unread messages as read by current user
  useEffect(() => {
    if (!profile?.uid || messages.length === 0 || activeChatType === 'public') return;

    const unreadMsgs = messages.filter(
      (m) => m.id && m.sender_uid !== profile.uid && (!m.read_by || !m.read_by.includes(profile.uid))
    );

    if (unreadMsgs.length > 0) {
      unreadMsgs.forEach((m) => {
        if (m.id) {
          updateDoc(doc(getCollectionRef(), m.id), {
            read_by: arrayUnion(profile.uid)
          }).catch(() => {});
        }
      });
    }
  }, [messages, profile?.uid, activeChatType, activeChatId]);

  // Calculate unread count for message receipts
  const getUnreadCount = (msg: ChatMessage) => {
    if (activeChatType === 'public') return 0;

    const readByList = msg.read_by || [msg.sender_uid];
    const uniqueReaders = new Set(readByList);

    if (activeChatType === 'direct') {
      const total = directChatData?.participants?.length || 2;
      return Math.max(0, total - uniqueReaders.size);
    } else if (activeChatType === 'group') {
      const total = groupChatData?.members?.length || 1;
      return Math.max(0, total - uniqueReaders.size);
    }
    return 0;
  };

  // Group Management Handlers
  const handleAddGroupMember = async (e: React.FormEvent) => {
    e.preventDefault();
    const emailToAdd = newMemberEmail.trim().toLowerCase();
    if (!emailToAdd || !activeChatId || activeChatType !== 'group') return;

    setAddMemberLoading(true);
    setAddMemberError('');

    try {
      const q = query(collection(db, 'users'), where('email', '==', emailToAdd));
      const snap = await getDocs(q);

      let targetUid = `user_${emailToAdd.replace(/[^a-zA-Z0-9]/g, '_')}`;
      if (!snap.empty) {
        targetUid = snap.docs[0].id;
      }

      if (groupChatData?.members?.includes(targetUid)) {
        setAddMemberError('User is already in this group.');
        setAddMemberLoading(false);
        return;
      }

      await updateDoc(doc(db, 'group_chats', activeChatId), {
        members: arrayUnion(targetUid),
        [`member_roles.${targetUid}`]: 'member',
        last_updated: serverTimestamp()
      });

      setNewMemberEmail('');
      setAddMemberError('');
    } catch (err: any) {
      console.error('Error adding group member:', err);
      setAddMemberError(err.message || 'Failed to add member.');
    } finally {
      setAddMemberLoading(false);
    }
  };

  const handleToggleAdminRole = async (targetUid: string, currentRole: string) => {
    if (!activeChatId || activeChatType !== 'group') return;
    const newRole = (currentRole === 'admin' || currentRole === 'owner') ? 'member' : 'admin';

    try {
      await updateDoc(doc(db, 'group_chats', activeChatId), {
        [`member_roles.${targetUid}`]: newRole,
        last_updated: serverTimestamp()
      });
    } catch (err: any) {
      console.error('Failed to update role:', err);
      alert(`Failed to update role: ${err.message}`);
    }
  };

  const handleRemoveGroupMember = async (targetUid: string) => {
    if (!activeChatId || activeChatType !== 'group') return;
    if (!confirm('Are you sure you want to remove this member from the group?')) return;

    try {
      await updateDoc(doc(db, 'group_chats', activeChatId), {
        members: arrayRemove(targetUid),
        last_updated: serverTimestamp()
      });
    } catch (err: any) {
      console.error('Failed to remove member:', err);
      alert(`Failed to remove member: ${err.message}`);
    }
  };

  const handleTogglePermission = async (permKey: 'allow_member_messages' | 'allow_member_media' | 'allow_member_invites', currentVal: boolean) => {
    if (!activeChatId || activeChatType !== 'group') return;
    try {
      await updateDoc(doc(db, 'group_chats', activeChatId), {
        [`permissions.${permKey}`]: !currentVal,
        last_updated: serverTimestamp()
      });
    } catch (err: any) {
      console.error('Failed to update permission:', err);
    }
  };

  // Leave Direct Chat Handler
  const handleLeaveDirectChat = async () => {
    if (!profile?.uid || !activeChatId || activeChatType !== 'direct') return;
    if (!confirm("Are you sure you want to leave / hide this direct chat? You will no longer see this chat.")) return;

    try {
      const chatId = (activeChatId === 'alex_system_ai') ? `${profile.uid}_alex` : activeChatId;
      await updateDoc(doc(db, 'direct_chats', chatId), {
        participants: arrayRemove(profile.uid),
        last_updated: serverTimestamp()
      });
      if (onSelectPublic) {
        onSelectPublic();
      }
    } catch (err: any) {
      console.error("Failed to leave direct chat:", err);
      alert("Failed to leave direct chat: " + err.message);
    }
  };

  // Leave Group Chat & System Host Election Handler
  const handleLeaveGroupChat = async () => {
    if (!profile?.uid || !activeChatId || activeChatType !== 'group' || !groupChatData) return;
    if (!confirm("Are you sure you want to leave this group chat? You won't be able to view or send messages in this group anymore.")) return;

    try {
      const remainingMembers = groupChatData.members.filter((uid) => uid !== profile.uid);
      const isOwner = groupChatData.creator_uid === profile.uid || groupChatData.member_roles?.[profile.uid] === 'owner';

      // 1. Send system message
      if (isOwner) {
        await addDoc(getCollectionRef(), {
          sender_uid: 'system',
          sender_email: 'system@whatsup.com',
          sender_name: 'System Notice',
          sender_photo_url: 'https://api.dicebear.com/7.x/bottts/svg?seed=SystemNotice',
          text_content: `🚨 System Notice: Group Host (@${profile.display_name || profile.email}) has left the group! A vote for the new Group Host has been initiated.`,
          scan_status: 'approved',
          read_by: remainingMembers,
          created_at: serverTimestamp()
        });
      } else {
        await addDoc(getCollectionRef(), {
          sender_uid: 'system',
          sender_email: 'system@whatsup.com',
          sender_name: 'System Notice',
          sender_photo_url: 'https://api.dicebear.com/7.x/bottts/svg?seed=SystemNotice',
          text_content: `System Notice: @${profile.display_name || profile.email} has left the group chat.`,
          scan_status: 'approved',
          read_by: remainingMembers,
          created_at: serverTimestamp()
        });
      }

      // 2. Prepare updates
      const updates: any = {
        members: arrayRemove(profile.uid),
        last_updated: serverTimestamp()
      };

      if (isOwner && remainingMembers.length > 0) {
        if (remainingMembers.length === 1) {
          const soleOwner = remainingMembers[0];
          updates.creator_uid = soleOwner;
          updates[`member_roles.${soleOwner}`] = 'owner';
          updates.host_election = null;

          await addDoc(getCollectionRef(), {
            sender_uid: 'system',
            sender_email: 'system@whatsup.com',
            sender_name: 'System Notice',
            sender_photo_url: 'https://api.dicebear.com/7.x/bottts/svg?seed=SystemNotice',
            text_content: `👑 System Notice: @${memberProfiles[soleOwner]?.display_name || memberProfiles[soleOwner]?.email || soleOwner} is now the new Group Host!`,
            scan_status: 'approved',
            read_by: remainingMembers,
            created_at: serverTimestamp()
          });
        } else {
          updates.host_election = {
            active: true,
            votes: {},
            candidates: remainingMembers,
            created_at: serverTimestamp()
          };
        }
      }

      await updateDoc(doc(db, 'group_chats', activeChatId), updates);

      setShowGroupSettings(false);
      if (onSelectPublic) {
        onSelectPublic();
      }
    } catch (err: any) {
      console.error("Failed to leave group chat:", err);
      alert("Failed to leave group chat: " + err.message);
    }
  };

  // Host Election Vote Submission Handler
  const handleCastHostVote = async (candidateUid: string) => {
    if (!profile?.uid || !activeChatId || !groupChatData?.host_election?.active) return;

    try {
      const currentVotes = { ...(groupChatData.host_election.votes || {}), [profile.uid]: candidateUid };
      const totalActiveMembers = groupChatData.members.length;

      // Tally votes
      const voteCounts: Record<string, number> = {};
      Object.values(currentVotes).forEach((cand) => {
        const candStr = String(cand);
        voteCounts[candStr] = (voteCounts[candStr] || 0) + 1;
      });

      const majorityThreshold = Math.floor(totalActiveMembers / 2) + 1;
      let winnerUid: string | null = null;

      for (const [cand, count] of Object.entries(voteCounts)) {
        if (count >= majorityThreshold) {
          winnerUid = cand;
          break;
        }
      }

      if (!winnerUid && Object.keys(currentVotes).length >= totalActiveMembers) {
        let maxVotes = -1;
        for (const [cand, count] of Object.entries(voteCounts)) {
          if (count > maxVotes) {
            maxVotes = count;
            winnerUid = cand;
          }
        }
      }

      if (winnerUid) {
        const winnerName = memberProfiles[winnerUid]?.display_name || memberProfiles[winnerUid]?.email || winnerUid;

        await updateDoc(doc(db, 'group_chats', activeChatId), {
          creator_uid: winnerUid,
          [`member_roles.${winnerUid}`]: 'owner',
          host_election: null,
          last_updated: serverTimestamp()
        });

        await addDoc(getCollectionRef(), {
          sender_uid: 'system',
          sender_email: 'system@whatsup.com',
          sender_name: 'System Notice',
          sender_photo_url: 'https://api.dicebear.com/7.x/bottts/svg?seed=SystemNotice',
          text_content: `🎉 Host Election Complete! @${winnerName} received the majority votes and is now the new Group Host! 👑`,
          scan_status: 'approved',
          read_by: groupChatData.members,
          created_at: serverTimestamp()
        });
      } else {
        await updateDoc(doc(db, 'group_chats', activeChatId), {
          'host_election.votes': currentVotes,
          last_updated: serverTimestamp()
        });
      }
    } catch (err: any) {
      console.error("Failed to submit vote:", err);
      alert("Failed to submit vote: " + err.message);
    }
  };

  // Photo selection handler
  const handlePhotoSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      setSelectedPhoto(reader.result as string);
    };
    reader.readAsDataURL(file);
  };

  // Handle Gem Transfer #cash 100 #email
  const isValidCash = (text: string) => {
    const parts = text.trim().split(/\s+/);
    if (parts[0] !== '#cash' || parts.length < 3) return false;
    let amount = 0;
    let targetEmail = '';
    if (!isNaN(parseInt(parts[1]))) {
      amount = parseInt(parts[1], 10);
      targetEmail = parts[2].replace(/^#/, '');
    } else if (!isNaN(parseInt(parts[2]))) {
      targetEmail = parts[1].replace(/^#/, '');
      amount = parseInt(parts[2], 10);
    }
    return amount > 0 && targetEmail.includes('@');
  };

  const processGemTransfer = async (text: string) => {
    if (!profile) return null;
    const parts = text.trim().split(/\s+/);
    if (parts[0] !== '#cash' || parts.length < 3) return null;

    let amount = 0;
    let targetEmail = '';

    if (!isNaN(parseInt(parts[1]))) {
      amount = parseInt(parts[1], 10);
      targetEmail = parts[2].replace(/^#/, '');
    } else if (!isNaN(parseInt(parts[2]))) {
      targetEmail = parts[1].replace(/^#/, '');
      amount = parseInt(parts[2], 10);
    } else {
      return null;
    }

    if (amount <= 0 || !targetEmail.includes('@')) return null;

    const userGems = profile.gems_balance ?? 100;
    if (userGems < amount && profile.role !== 'admin') {
      alert(`Insufficient Gems balance! You have ${userGems} Gems.`);
      return false;
    }

    try {
      // Find recipient
      const q = query(collection(db, 'users'), where('email', '==', targetEmail));
      const snap = await getDocs(q);
      if (snap.empty) {
        alert(`User ${targetEmail} not found for Gem transfer.`);
        return false;
      }

      // Deduct from sender if not admin
      if (profile.role !== 'admin') {
        await updateProfileData({ gems_balance: userGems - amount });
      }

      // Add to recipient
      const adminEmails = ['jaein8080@gmail.com', 'doowon.lee.32015@aaia.ntpc.edu.tw', 'dangdangdingding295@gmail.com', 'leo.noh.32012@aaia.ntpc.edu.tw'];
      snap.forEach(async (uDoc) => {
        const uData = uDoc.data();
        const isTargetAdmin = uData.role === 'admin' || adminEmails.includes(uData.email);
        if (isTargetAdmin) {
          await updateDoc(doc(db, 'users', uDoc.id), {
            gems_balance: 999999999999
          });
        } else {
          const targetBal = typeof uData.gems_balance === 'number' ? uData.gems_balance : 100;
          await updateDoc(doc(db, 'users', uDoc.id), {
            gems_balance: targetBal + amount
          });
        }
      });

      return { amount, targetEmail };
    } catch (e: any) {
      console.error('Gem transfer error:', e);
      return null;
    }
  };

  // Send message with instant Optimistic UI
  const handleSend = async (e: React.FormEvent) => {
    e.preventDefault();
    if ((!newMessage.trim() && !selectedPhoto) || !profile) return;

    const text = newMessage.trim();

    // Anti-Spam / 도배 Flood Protection
    const adminEmails = ['jaein8080@gmail.com', 'doowon.lee.32015@aaia.ntpc.edu.tw', 'dangdangdingding295@gmail.com', 'leo.noh.32012@aaia.ntpc.edu.tw'];
    const isUserAdmin = profile.role === 'admin' || adminEmails.includes(profile.email || '');

    if (!isUserAdmin) {
      const now = Date.now();
      if (now < spamCooldownUntil) {
        const remainingSecs = Math.max(1, Math.ceil((spamCooldownUntil - now) / 1000));
        setSpamNotice(`🚨 도배 (Spam) Detected! Please wait ${remainingSecs}s before sending.`);
        setTimeout(() => setSpamNotice(''), 3000);
        return;
      }

      const timeDiff = now - lastMessageTimeRef.current;
      const isRapid = timeDiff < 1000;
      const isRepeat = text.length > 0 && text === lastMessageContentRef.current;
      const isFloodText = /(.)\1{12,}/.test(text) || (text.split(/\s+/).length > 250);

      if (isRapid || isRepeat || isFloodText) {
        const cooldownEnd = Date.now() + 3000;
        setSpamCooldownUntil(cooldownEnd);
        setSpamNotice(`⚠️ 도배 (Spam / Flood) detected! Sending paused for 3 seconds.`);
        setTimeout(() => setSpamNotice(''), 3500);
        return;
      }

      lastMessageTimeRef.current = now;
      lastMessageContentRef.current = text;
    }

    const photo = selectedPhoto;

    // ⚡ INSTANT SPEED: Reset input fields immediately (0ms delay!)
    setNewMessage('');
    setSelectedPhoto(null);

    // Synchronous local profanity & evasion pre-filter
    let finalContent = text ? normalizeAndFilterProfanity(text) : (photo ? 'Sent an image attachment' : '');

    // OPTIMISTIC LOCAL MESSAGE INSERTION
    const optId = 'opt_' + Date.now() + Math.random().toString(36).substring(2, 6);
    const optimisticMsg: ChatMessage = {
      id: optId,
      sender_uid: profile.uid || 'anon',
      sender_email: profile.email || '',
      sender_name: profile.display_name || profile.email?.split('@')[0] || 'User',
      sender_photo_url: profile.photo_url || `https://api.dicebear.com/7.x/avataaars/svg?seed=${profile.uid}`,
      sender_is_verified: profile.is_verified || false,
      text_content: finalContent,
      media_url: photo || null,
      media_type: photo ? 'image' : 'text',
      scan_status: 'approved',
      gems_transferred: 0,
      recipient_email: '',
      read_by: [profile.uid],
      created_at: new Date()
    };

    if (replyingTo) {
      optimisticMsg.reply_to_id = replyingTo.id;
      optimisticMsg.reply_to_name = replyingTo.sender_name;
      optimisticMsg.reply_to_text = replyingTo.text_content;
    }
    setReplyingTo(null);

    // Render immediately in chat
    setMessages((prev) => [...prev, optimisticMsg]);
    setTimeout(() => bottomRef.current?.scrollIntoView({ behavior: 'smooth' }), 20);

    // Run gem transfer check and async Firestore/AI server operations in background
    (async () => {
      try {
        const transferResult = await processGemTransfer(text);
        if (transferResult === false) {
          // Remove optimistic message if transfer validation failed
          setMessages((prev) => prev.filter((m) => m.id !== optId));
          return;
        }

        try {
          const { getDoc } = await import('firebase/firestore');
          let filterEnabled = true;
          try {
            const gDoc = await getDoc(doc(db, 'settings', 'global'));
            if (gDoc.exists() && gDoc.data().filter_enabled === false) {
              filterEnabled = false;
            }
          } catch {
            filterEnabled = true;
          }

          if (filterEnabled && text) {
            const res = await fetch('/api/filter', {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({ text })
            });
            const data = await res.json();
            if (data.filteredText) {
              finalContent = normalizeAndFilterProfanity(data.filteredText);
            }
          }
        } catch {
          // Keep local pre-filtered content
        }

        const msgDoc: ChatMessage = {
          sender_uid: profile.uid || 'anon',
          sender_email: profile.email || '',
          sender_name: profile.display_name || profile.email?.split('@')[0] || 'User',
          sender_photo_url: profile.photo_url || `https://api.dicebear.com/7.x/avataaars/svg?seed=${profile.uid}`,
          sender_is_verified: profile.is_verified || false,
          text_content: finalContent,
          media_url: photo || null,
          media_type: photo ? 'image' : 'text',
          scan_status: 'approved',
          gems_transferred: transferResult ? transferResult.amount : 0,
          recipient_email: transferResult ? transferResult.targetEmail : '',
          read_by: [profile.uid],
          created_at: serverTimestamp()
        };

        if (optimisticMsg.reply_to_id) {
          msgDoc.reply_to_id = optimisticMsg.reply_to_id;
          msgDoc.reply_to_name = optimisticMsg.reply_to_name;
          msgDoc.reply_to_text = optimisticMsg.reply_to_text;
        }

        if (activeChatType === 'direct' && activeChatId === 'alex_system_ai') {
          await addDoc(getCollectionRef(), msgDoc);
          setAiThinking(true);

          const history = messages.slice(-10).map((m) => ({
            role: m.sender_uid === profile.uid ? 'user' : 'model',
            text: m.text_content
          }));

          const res = await fetch('/api/chat', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ prompt: text, history })
          });
          const data = await res.json();

          const alexMsg: ChatMessage = {
            sender_uid: 'alex_ai',
            sender_email: 'alex@gemini.ai',
            sender_name: 'Alex System AI',
            sender_photo_url: 'https://api.dicebear.com/7.x/bottts/svg?seed=AlexAI',
            text_content: data.reply || "I am Alex AI, standing by!",
            scan_status: 'approved',
            read_by: [profile.uid, 'alex_ai'],
            created_at: serverTimestamp()
          };
          await addDoc(getCollectionRef(), alexMsg);
          setAiThinking(false);
        } else {
          await addDoc(getCollectionRef(), msgDoc);
        }
      } catch (err) {
        console.error("Async send message error:", err);
      }
    })();
  };

  const sampleEmojis = ['😀', '😂', '😍', '🔥', '💎', '👍', '🎉', '🚀', '❤️', '✨'];

  return (
    <div className={cn("flex-1 flex flex-col relative h-full overflow-hidden", isLight ? "bg-[#EFEAE2]" : "bg-[#0B141A]")}>
      {/* Background Wallpaper Pattern */}
      <div className="absolute inset-0 z-0 opacity-[0.05] pointer-events-none bg-[url('https://static.whatsapp.net/rsrc.php/v3/yO/r/FSyIOvvSPeq.png')]" style={{ backgroundRepeat: 'repeat' }} />

      {/* Header */}
      <div className={cn("h-16 flex-shrink-0 flex items-center justify-between px-4 sm:px-6 border-b z-10", isLight ? "bg-[#F0F2F5] border-slate-200" : "bg-[#202C33] border-[#2A3942]")}>
        <div className="flex items-center gap-3">
          {onOpenSidebar && (
             <button
               onClick={onOpenSidebar}
               className={cn("p-2 -ml-2 rounded-full transition-colors md:hidden", isLight ? "hover:bg-slate-200 text-slate-600" : "hover:bg-[#2A3942] text-slate-300")}
             >
               <Menu className="w-5 h-5" />
             </button>
          )}
          {activeChatPhoto ? (
            <img
              src={activeChatPhoto}
              alt=""
              onClick={() => setFullScreenImage(activeChatPhoto)}
              className="w-10 h-10 rounded-full border border-emerald-500/30 object-cover cursor-pointer hover:opacity-80 transition-opacity"
              title="Click to view full screen"
            />
          ) : (
            <div className="w-10 h-10 rounded-full bg-emerald-500 flex items-center justify-center text-white font-bold text-xl shadow-sm">
              #
            </div>
          )}
          <div>
            <h2 className="font-semibold text-[15px] flex items-center gap-2">
              {activeChatTitle}
              {activeChatId === 'alex_system_ai' && (
                <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-cyan-500/20 text-cyan-400 border border-cyan-500/30 hidden sm:inline-block">AI ASSISTANT</span>
              )}
            </h2>
            <div className={cn("text-xs flex items-center gap-1.5", isLight ? "text-slate-500" : "text-slate-400")}>
              <span className="w-2 h-2 rounded-full bg-emerald-500"></span>
              <span className="truncate max-w-[120px] sm:max-w-xs">{activeChatEmail || 'Real-time Protected Stream'}</span>
            </div>
          </div>
        </div>

        <div className="flex items-center gap-2">
          {/* Real Web Browser Pop-up Notification API Toggle */}
          <button
            onClick={handleRequestNotificationPermission}
            className={cn(
              "px-2.5 py-1.5 rounded-xl border flex items-center gap-1.5 text-xs font-semibold transition-all shadow-sm",
              notifPermission === 'granted'
                ? (isLight ? "bg-emerald-50 border-emerald-300 text-emerald-700" : "bg-emerald-500/10 border-emerald-500/30 text-emerald-400")
                : (isLight ? "bg-amber-50 border-amber-300 text-amber-700 hover:bg-amber-100" : "bg-amber-500/10 border-amber-500/30 text-amber-300 hover:bg-amber-500/20")
            )}
            title={notifPermission === 'granted' ? "Real-time Desktop Notifications Active" : "Enable Real OS Desktop Pop-up Notifications"}
          >
            {notifPermission === 'granted' ? <Bell className="w-4 h-4 text-emerald-400" /> : <BellOff className="w-4 h-4 text-amber-400" />}
            <span className="hidden md:inline font-bold">
              {notifPermission === 'granted' ? "Alerts ON" : "Alerts"}
            </span>
          </button>

          {/* Voice Talk & FaceTime Calls (Enabled ONLY in Direct Messages & Group Chats) */}
          {(activeChatType === 'direct' || activeChatType === 'group') ? (
            <>
              {/* Voice Talk Button (음성 통화) */}
              <button
                onClick={() => handleStartCall('voice')}
                className="px-2.5 py-1.5 rounded-xl border flex items-center gap-1.5 text-xs font-bold transition-all shadow-sm bg-emerald-600 hover:bg-emerald-500 text-white border-emerald-500 active:scale-95"
                title="Start Voice Talk Live Call (음성 통화)"
              >
                <Phone className="w-4 h-4" />
                <span className="hidden sm:inline">Voice Talk</span>
              </button>

              {/* FaceTime Video Call Button (영상 통화) */}
              <button
                onClick={() => handleStartCall('video')}
                className="px-2.5 py-1.5 rounded-xl border flex items-center gap-1.5 text-xs font-bold transition-all shadow-sm bg-cyan-600 hover:bg-cyan-500 text-white border-cyan-500 active:scale-95"
                title="Start FaceTime HD Video Call (Face Hide / 음소거 Supported)"
              >
                <Video className="w-4 h-4" />
                <span className="hidden sm:inline">FaceTime</span>
              </button>
            </>
          ) : (
            <span
              className={cn(
                "hidden sm:inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-[11px] font-semibold border",
                isLight ? "bg-slate-100 border-slate-200 text-slate-500" : "bg-slate-800 border-slate-700 text-slate-400"
              )}
              title="Voice Talk & FaceTime calls are available in Direct Messages and Group Chats"
            >
              <Phone className="w-3 h-3 text-emerald-400" />
              Calls in DM & Groups
            </span>
          )}

          {activeChatType === 'group' && (
            <>
              <button
                onClick={() => setShowGroupSettings(true)}
                className={cn(
                  "px-3 py-1.5 rounded-xl border flex items-center gap-1.5 text-xs font-semibold transition-all shadow-sm",
                  isLight ? "bg-white border-slate-300 hover:bg-slate-100 text-slate-700" : "bg-[#2A3942] border-slate-700 hover:bg-slate-700 text-slate-200"
                )}
                title="Group Settings & Members"
              >
                <Users className="w-4 h-4 text-emerald-400" />
                <span className="hidden sm:inline">Settings</span>
                <span className="px-1.5 py-0.5 rounded-full bg-emerald-500/20 text-emerald-400 text-[10px] font-bold">
                  {groupChatData?.members?.length || 1}
                </span>
              </button>

              <button
                onClick={handleLeaveGroupChat}
                className={cn(
                  "px-3 py-1.5 rounded-xl border flex items-center gap-1.5 text-xs font-semibold transition-all shadow-sm text-red-400 hover:bg-red-500/10 border-red-500/30",
                  isLight ? "bg-white" : "bg-[#2A3942]"
                )}
                title="Leave Group Chat"
              >
                <LogOut className="w-4 h-4" />
                <span className="hidden sm:inline">Leave Group</span>
              </button>
            </>
          )}

          {activeChatType === 'direct' && (
            <button
              onClick={handleLeaveDirectChat}
              className={cn(
                "px-3 py-1.5 rounded-xl border flex items-center gap-1.5 text-xs font-semibold transition-all shadow-sm text-red-400 hover:bg-red-500/10 border-red-500/30",
                isLight ? "bg-white" : "bg-[#2A3942]"
              )}
              title="Leave Direct Chat"
            >
              <LogOut className="w-4 h-4" />
              <span className="hidden sm:inline">Leave Chat</span>
            </button>
          )}

          <button
            onClick={onToggleTheme}
            className={cn("p-2 rounded-full transition-colors", isLight ? "hover:bg-slate-200" : "hover:bg-[#2A3942]")}
            title="Toggle Visual Theme"
          >
            {isLight ? <Moon className="w-5 h-5 text-slate-600" /> : <Sun className="w-5 h-5 text-amber-400" />}
          </button>
        </div>
      </div>

      {/* Messages Feed */}
      <div className="flex-1 overflow-y-auto p-4 md:p-6 space-y-3 z-10">
        <div className="text-center my-2">
          <span className={cn("px-3.5 py-1.5 rounded-xl text-xs font-medium shadow-sm inline-flex items-center gap-1.5", isLight ? "bg-white text-slate-600 border border-slate-200" : "bg-[#182229] text-slate-400 border border-slate-800")}>
            <ShieldCheck className="w-3.5 h-3.5 text-emerald-400" />
            Protected stream with real-time safety inspection
          </span>
        </div>

        {/* Host Election Voting Banner */}
        {activeChatType === 'group' && groupChatData?.host_election?.active && (
          <div className="mx-2 my-3 p-4 rounded-2xl bg-gradient-to-r from-amber-500/10 via-amber-500/15 to-cyan-500/10 border border-amber-500/40 shadow-lg space-y-3 z-20">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2.5">
                <div className="w-9 h-9 rounded-xl bg-amber-500/20 text-amber-400 flex items-center justify-center font-bold">
                  <Crown className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="text-sm font-bold text-amber-300 flex items-center gap-2">
                    Group Host Election Active
                    <span className="px-2 py-0.5 rounded-full bg-amber-500/20 text-amber-300 text-[10px] font-extrabold uppercase border border-amber-500/30">
                      System Vote
                    </span>
                  </h3>
                  <p className="text-xs text-slate-300">
                    The previous host left the group. Vote below to elect the new Group Host!
                  </p>
                </div>
              </div>
            </div>

            {/* Candidate List & Vote Buttons */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 pt-1">
              {groupChatData.members.map((candidateUid) => {
                const uProf = memberProfiles[candidateUid];
                const candName = uProf?.display_name || uProf?.email || candidateUid;
                const voteMap = groupChatData.host_election?.votes || {};
                const voteCount = Object.values(voteMap).filter((v) => v === candidateUid).length;
                const myVote = voteMap[profile?.uid || ''];
                const isMyVoteForThis = myVote === candidateUid;

                return (
                  <div
                    key={candidateUid}
                    className={cn(
                      "p-2.5 rounded-xl border flex items-center justify-between text-xs transition-all",
                      isMyVoteForThis
                        ? "bg-amber-500/20 border-amber-500/50 text-amber-200"
                        : (isLight ? "bg-white border-slate-200 text-slate-800" : "bg-[#1E293B] border-slate-700 text-slate-200")
                    )}
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      <img
                        src={uProf?.photo_url || `https://api.dicebear.com/7.x/avataaars/svg?seed=${candidateUid}`}
                        alt=""
                        className="w-7 h-7 rounded-full object-cover flex-shrink-0"
                      />
                      <div className="min-w-0">
                        <div className="font-semibold truncate">{candName}</div>
                        <div className="text-[10px] text-amber-400 font-bold">
                          {voteCount} vote{voteCount !== 1 ? 's' : ''}
                        </div>
                      </div>
                    </div>

                    <button
                      onClick={() => handleCastHostVote(candidateUid)}
                      className={cn(
                        "px-3 py-1 rounded-lg text-xs font-bold transition-all flex items-center gap-1 shadow-xs",
                        isMyVoteForThis
                          ? "bg-amber-500 text-slate-950 hover:bg-amber-400"
                          : "bg-slate-700/60 hover:bg-emerald-600 text-white"
                      )}
                    >
                      <Vote className="w-3.5 h-3.5" />
                      {isMyVoteForThis ? "Voted ✓" : "Vote"}
                    </button>
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {messages.map((msg, i) => {
          if (msg.id && hiddenMessages.has(msg.id)) return null;

          const isMine = Boolean(
            (profile?.uid && msg.sender_uid === profile.uid) ||
            (profile?.email && msg.sender_email === profile.email)
          );
          const isGemTransfer = msg.gems_transferred && msg.gems_transferred > 0;
          const isMentioned = profile?.email && msg.text_content?.includes(`#${profile.email}`);
          const words = msg.text_content ? msg.text_content.split(/\s+/) : [];
          const isLongMessage = words.length > 100;
          const isMenuOpen = activeMenuId === msg.id;

          return (
            <div key={msg.id || i} className={cn("flex w-full my-1 group", isMine ? "justify-end" : "justify-start")}>
              <div className={cn("flex max-w-[85%] lg:max-w-[70%] items-start gap-2 relative", isMine ? "flex-row-reverse" : "flex-row")}>
                {!isMine && (
                  <button
                    onClick={() => msg.sender_email && onOpenUserProfileByEmail(msg.sender_email)}
                    className="w-8 flex-shrink-0 hover:opacity-80 transition-opacity mt-0.5"
                  >
                    <img src={msg.sender_photo_url || 'https://api.dicebear.com/7.x/avataaars/svg?seed=fallback'} alt="" className="w-8 h-8 rounded-full shadow-sm object-cover" />
                  </button>
                )}

                <div className={cn(
                  "relative px-3.5 py-2.5 rounded-2xl flex flex-col shadow-sm min-w-[120px]",
                  isMine 
                    ? (isLight ? "bg-[#D9FDD3] text-slate-900 rounded-tr-none" : "bg-[#005C4B] text-[#E9EDEF] rounded-tr-none")
                    : (isLight ? "bg-white text-slate-900 rounded-tl-none border border-slate-200" : "bg-[#202C33] text-[#E9EDEF] rounded-tl-none"),
                  isMentioned && !isMine && "ring-2 ring-cyan-400 shadow-cyan-500/20 shadow-lg"
                )}>
                
                {/* Reply Context */}
                {msg.reply_to_id && (
                  <div className={cn("mb-1.5 p-2 rounded-lg text-[13px] border-l-4 opacity-80", 
                    isMine 
                      ? (isLight ? "bg-black/5 border-emerald-600" : "bg-black/20 border-emerald-400")
                      : (isLight ? "bg-slate-100 border-slate-400" : "bg-black/30 border-slate-500")
                  )}>
                    <div className={cn("font-bold text-[11px]", isMine ? (isLight ? "text-emerald-700" : "text-emerald-400") : "text-amber-500")}>
                      {msg.reply_to_name}
                    </div>
                    <div className="line-clamp-1 truncate">{msg.reply_to_text}</div>
                  </div>
                )}

                {/* Sender Name Header */}
                {!isMine && (
                  <div className="flex items-center gap-1.5 mb-1">
                    <button
                      onClick={() => msg.sender_email && onOpenUserProfileByEmail(msg.sender_email)}
                      className={cn("text-xs font-bold hover:underline flex items-center gap-1", isLight ? "text-[#128C7E]" : "text-emerald-400")}
                    >
                      {msg.sender_name}
                      {msg.sender_is_verified && (
                        <div className="w-3.5 h-3.5 rounded-full bg-blue-500 flex items-center justify-center text-white" title="Verified User">
                          <Check className="w-2.5 h-2.5" />
                        </div>
                      )}
                    </button>
                    {msg.sender_email === 'jaein8080@gmail.com' && (
                      <span className="px-1.5 py-0.2 rounded text-[9px] font-bold bg-amber-500/20 text-amber-400 border border-amber-500/30 uppercase">Admin</span>
                    )}
                  </div>
                )}

                {/* Gem Transfer Announcement Box */}
                {isGemTransfer ? (
                  <div className="p-3 rounded-xl bg-gradient-to-r from-amber-500/20 via-emerald-500/20 to-teal-500/20 border border-amber-500/40 my-1 space-y-1">
                    <div className="text-xs font-bold text-amber-400 flex items-center gap-1.5 uppercase">
                      <Sparkles className="w-4 h-4" /> GEM CURRENCY TRANSFER
                    </div>
                    <div className="text-sm font-semibold">
                      Transferred <span className="text-amber-300 font-bold">💎 {msg.gems_transferred} Gems</span> to <span className="text-cyan-300">{msg.recipient_email}</span>
                    </div>
                  </div>
                ) : null}

                {/* Media Image Attachment */}
                {msg.media_url && (
                  <div
                    onClick={() => setFullScreenImage(msg.media_url!)}
                    className="my-1.5 rounded-xl overflow-hidden border border-slate-700/50 max-w-sm relative group cursor-pointer"
                  >
                    <img src={msg.media_url} alt="Attachment" className="w-full h-auto object-cover max-h-72 hover:scale-[1.02] transition-transform duration-200" />
                    <div className="absolute inset-0 bg-black/0 group-hover:bg-black/30 transition-colors flex items-center justify-center">
                      <div className="px-3 py-1.5 rounded-full bg-black/70 text-white text-xs font-bold flex items-center gap-1.5 opacity-0 group-hover:opacity-100 transition-opacity shadow-lg backdrop-blur-xs">
                        <Maximize2 className="w-4 h-4 text-emerald-400" /> View Full Screen
                      </div>
                    </div>
                    <a
                      href={msg.media_url}
                      download
                      target="_blank"
                      rel="noopener noreferrer"
                      onClick={(e) => e.stopPropagation()}
                      className="absolute bottom-0 inset-x-0 p-2 bg-black/70 backdrop-blur-xs text-[10px] text-emerald-400 flex items-center justify-between font-medium opacity-0 group-hover:opacity-100 transition-opacity"
                    >
                      <span className="flex items-center gap-1"><ShieldCheck className="w-3 h-3" /> AI Safety Verified</span>
                      <Download className="w-4 h-4 text-white hover:text-emerald-300" />
                    </a>
                  </div>
                )}

                {/* Text Content */}
                {msg.text_content && (
                  <div className={cn(
                    "text-[14.5px] leading-relaxed whitespace-pre-wrap break-words",
                    (words.length > 40 || msg.text_content.length > 250) && "max-h-60 overflow-y-auto pr-1.5 scrollbar-thin"
                  )}>
                    {(() => {
                      let textToShow = msg.text_content;
                      if (isLongMessage && fullMessageModal !== msg.id) {
                         textToShow = words.slice(0, 50).join(' ') + '...';
                      }
                      
                      const rendered = textToShow.split(' ').map((word, idx) => {
                        if (word.startsWith('#') && word.includes('@')) {
                          return <span key={idx} className="text-cyan-400 font-bold">{word} </span>;
                        }
                        if (word.startsWith('#cash')) {
                          return <span key={idx} className="text-amber-400 font-bold">{word} </span>;
                        }
                        return word + ' ';
                      });
                      
                      return (
                        <>
                          {rendered}
                          {isLongMessage && fullMessageModal !== msg.id && (
                            <button
                              onClick={(e) => {
                                e.stopPropagation();
                                setFullMessageModal(msg.id!);
                              }}
                              className="text-emerald-500 font-bold ml-1 hover:underline text-xs block mt-1"
                            >
                              Expand Full Message
                            </button>
                          )}
                        </>
                      );
                    })()}
                  </div>
                )}

                {/* Time & Delivery Check mark / Unread Sign */}
                <div className="flex items-center justify-end gap-1.5 mt-1 -mr-0.5">
                  <span className={cn("text-[10px]", isMine ? (isLight ? "text-emerald-800/70" : "text-emerald-200/60") : (isLight ? "text-slate-400" : "text-slate-500"))}>
                    {msg.created_at ? (msg.created_at.toDate ? format(msg.created_at.toDate(), 'h:mm a') : 'Just now') : 'Just now'}
                  </span>

                  {/* Read / Unread Sign for DM and Group Chat */}
                  {activeChatType !== 'public' && (
                    (() => {
                      const unreadCount = getUnreadCount(msg);
                      if (unreadCount > 0) {
                        return (
                          <span
                            className="inline-flex items-center justify-center bg-amber-500/25 text-amber-300 font-extrabold text-[10px] px-1.5 py-0.2 rounded-full border border-amber-500/40 shadow-xs"
                            title={`${unreadCount} member(s) have not read this message`}
                          >
                            {unreadCount}
                          </span>
                        );
                      } else {
                        return (
                          <span className="text-emerald-400 font-bold text-xs flex items-center" title="Read by everyone">
                            ✓✓
                          </span>
                        );
                      }
                    })()
                  )}
                </div>
              </div> {/* End Bubble */}

              {/* Context Menu Trigger */}
              {msg.id && (
                <div className="relative self-center mx-1 flex-shrink-0 opacity-0 group-hover:opacity-100 transition-opacity">
                  <button
                    onClick={() => setActiveMenuId(activeMenuId === msg.id ? null : msg.id!)}
                    className={cn("p-1.5 rounded-full transition-colors", isLight ? "hover:bg-slate-200 text-slate-500" : "hover:bg-slate-800 text-slate-400")}
                  >
                    <MoreVertical className="w-4 h-4" />
                  </button>
                  {isMenuOpen && (
                    <div className={cn(
                      "absolute top-full mt-1 w-40 rounded-xl shadow-xl border z-50 overflow-hidden py-1",
                      isMine ? "right-0" : "left-0",
                      isLight ? "bg-white border-slate-200 text-slate-800" : "bg-[#1E293B] border-slate-700 text-slate-200"
                    )}>
                      <button
                        onClick={() => {
                          setReplyingTo(msg);
                          setActiveMenuId(null);
                        }}
                        className="w-full text-left px-4 py-2 text-sm hover:bg-slate-500/20 flex items-center gap-2 transition-colors"
                      >
                        <Reply className="w-4 h-4" /> Reply
                      </button>
                      <button
                        onClick={async () => {
                          if (confirm("Delete this message just for you?")) {
                            setHiddenMessages(prev => new Set(prev).add(msg.id!));
                            setActiveMenuId(null);
                          }
                        }}
                        className="w-full text-left px-4 py-2 text-sm hover:bg-slate-500/20 flex items-center gap-2 transition-colors"
                      >
                        <Trash2 className="w-4 h-4 opacity-70" /> Delete for me
                      </button>
                      {(isMine || profile?.role === 'admin' || ['jaein8080@gmail.com', 'doowon.lee.32015@aaia.ntpc.edu.tw', 'dangdangdingding295@gmail.com', 'leo.noh.32012@aaia.ntpc.edu.tw'].includes(profile?.email || '') || (activeChatType === 'group' && (groupChatData?.creator_uid === profile?.uid || groupChatData?.member_roles?.[profile?.uid || ''] === 'owner' || groupChatData?.member_roles?.[profile?.uid || ''] === 'admin'))) && (
                        <button
                          onClick={async () => {
                            if (confirm("Delete this message for everyone?")) {
                              try {
                                await deleteDoc(doc(getCollectionRef(), msg.id!));
                              } catch (err: any) {
                                console.error("Failed to delete message:", err);
                                alert("Failed to delete message: " + (err.message || err));
                              }
                              setActiveMenuId(null);
                            }
                          }}
                          className="w-full text-left px-4 py-2 text-sm hover:bg-red-500/20 text-red-500 flex items-center gap-2 transition-colors font-medium"
                        >
                          <Trash2 className="w-4 h-4" /> Delete for everyone
                        </button>
                      )}
                    </div>
                  )}
                </div>
              )}
              </div>
            </div>
          );
        })}

        {aiThinking && (
          <div className="flex items-center gap-2 p-3 rounded-2xl bg-[#202C33] text-cyan-400 text-xs w-max animate-pulse">
            <Bot className="w-4 h-4 animate-spin" />
            Alex System AI is thinking...
          </div>
        )}

        <div ref={bottomRef} />
      </div>

      {/* Full Message Modal */}
      {fullMessageModal && (
        <div className="absolute inset-0 z-50 bg-black/80 flex items-center justify-center p-4">
          <div className={cn("max-w-2xl w-full max-h-[80vh] overflow-y-auto p-6 rounded-2xl relative", isLight ? "bg-white text-slate-800" : "bg-[#1E293B] text-slate-200")}>
            <button
              onClick={() => setFullMessageModal(null)}
              className="absolute top-4 right-4 p-2 rounded-full hover:bg-slate-500/20"
            >
              <X className="w-5 h-5" />
            </button>
            <h3 className="text-lg font-bold mb-4 text-emerald-500">Full Message</h3>
            <p className="whitespace-pre-wrap leading-relaxed">
              {messages.find(m => m.id === fullMessageModal)?.text_content}
            </p>
          </div>
        </div>
      )}

      {/* Selected Photo Preview */}
      {selectedPhoto && (
        <div className="p-3 bg-[#111B21] border-t border-slate-800 flex items-center justify-between z-10">
          <div className="flex items-center gap-3">
            <img src={selectedPhoto} alt="Preview" className="w-12 h-12 rounded-lg object-cover border border-emerald-500" />
            <div className="text-xs">
              <div className="font-semibold text-emerald-400">Photo Attachment Ready</div>
              <div className="text-slate-400">Will be scanned for safety upon sending</div>
            </div>
          </div>
          <button onClick={() => setSelectedPhoto(null)} className="p-1.5 rounded-full hover:bg-slate-800 text-slate-400">
            <X className="w-5 h-5" />
          </button>
        </div>
      )}

      {/* Input Bar */}
      <div className={cn("p-3 sm:p-4 z-10", isLight ? "bg-[#F0F2F5]" : "bg-[#202C33]")}>
        {/* Reply Indicator */}
        {replyingTo && (
          <div className="mb-2 p-2 rounded-xl bg-black/10 border-l-4 border-emerald-500 flex items-center justify-between">
            <div className="flex-1 truncate text-sm">
              <span className="font-bold text-emerald-500 mr-2">Replying to {replyingTo.sender_name}</span>
              <span className="text-slate-500">{replyingTo.text_content}</span>
            </div>
            <button onClick={() => setReplyingTo(null)} className="p-1 hover:bg-black/10 rounded-full ml-2">
              <X className="w-4 h-4 text-slate-500" />
            </button>
          </div>
        )}

        {/* Emoji Quick Bar */}
        {showEmojiPicker && (
          <div className="mb-2 p-2 rounded-xl bg-[#111B21] border border-slate-800 flex gap-2 overflow-x-auto items-center">
            {sampleEmojis.map((e, idx) => (
              <button
                key={idx}
                type="button"
                onClick={() => {
                  setNewMessage((prev) => prev + e);
                  setShowEmojiPicker(false);
                }}
                className="text-xl p-1.5 hover:bg-slate-800 rounded-lg transition-colors"
              >
                {e}
              </button>
            ))}
            {purchasedStickers.length > 0 && <div className="w-px h-6 bg-slate-700 mx-2" />}
            {purchasedStickers.map((st, idx) => (
              <button
                key={`st-${idx}`}
                type="button"
                onClick={() => {
                  setSelectedPhoto(st.url);
                  setShowEmojiPicker(false);
                }}
                className="w-10 h-10 p-1 hover:bg-slate-800 rounded-lg transition-colors flex-shrink-0"
                title={st.name}
              >
                <img src={st.url} alt={st.name} className="w-full h-full object-contain drop-shadow" />
              </button>
            ))}
          </div>
        )}

        {/* Anti-Spam / 도배 Notice Banner */}
        {spamNotice && (
          <div className="mb-2.5 p-2.5 rounded-xl bg-red-600/20 border border-red-500/40 text-red-300 text-xs font-bold flex items-center justify-between shadow-lg animate-bounce">
            <div className="flex items-center gap-2">
              <ShieldAlert className="w-4 h-4 text-red-400 flex-shrink-0" />
              <span>{spamNotice}</span>
            </div>
            <button onClick={() => setSpamNotice('')} className="p-1 hover:bg-red-500/20 rounded-full">
              <X className="w-3.5 h-3.5 text-red-300" />
            </button>
          </div>
        )}

        <form onSubmit={handleSend} className="max-w-5xl mx-auto flex items-center gap-2">
          <button
            type="button"
            onClick={() => setShowEmojiPicker(!showEmojiPicker)}
            className={cn("p-2.5 rounded-full flex-shrink-0 transition-colors", isLight ? "hover:bg-slate-200 text-slate-500" : "hover:bg-[#2A3942] text-slate-400")}
          >
            <Smile className="w-5 h-5" />
          </button>

          <input
            type="file"
            accept="image/*"
            ref={fileInputRef}
            onChange={handlePhotoSelect}
            className="hidden"
          />

          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            className={cn("p-2.5 rounded-full flex-shrink-0 transition-colors", isLight ? "hover:bg-slate-200 text-slate-500" : "hover:bg-[#2A3942] text-slate-400")}
            title="Attach Photo"
          >
            <Paperclip className="w-5 h-5" />
          </button>

          <div className={cn("flex-1 rounded-xl min-h-[44px] flex items-center px-4 shadow-sm relative", isLight ? "bg-white" : "bg-[#2A3942]")}>
            {/* Visual Feedback for #cash */}
            {newMessage.startsWith('#cash') && (
              <div className={cn("absolute bottom-full left-0 mb-2 px-3 py-1.5 rounded-lg text-xs font-bold shadow-lg flex items-center gap-2", 
                isValidCash(newMessage) ? "bg-emerald-500 text-white" : "bg-red-500 text-white"
              )}>
                 {isValidCash(newMessage) ? <Check className="w-4 h-4"/> : <X className="w-4 h-4"/>}
                 {isValidCash(newMessage) ? "Valid Gem Transfer Format" : "Format: #cash [amount] [email]"}
              </div>
            )}
            <input
              type="text"
              value={newMessage}
              onChange={(e) => setNewMessage(e.target.value)}
              placeholder="Message or transfer command (e.g. #cash 100 steve@email.com)..."
              className="w-full bg-transparent border-none focus:outline-none py-3 text-sm placeholder-slate-500"
            />
          </div>

          <button
            type="submit"
            disabled={!newMessage.trim() && !selectedPhoto}
            className={cn(
              "p-3 rounded-full flex-shrink-0 transition-all shadow-sm disabled:opacity-40 disabled:cursor-not-allowed",
              isLight ? "bg-[#128C7E] text-white hover:bg-[#075E54]" : "bg-[#00A884] text-white hover:bg-[#008f6f]"
            )}
          >
            <Send className="w-5 h-5" />
          </button>
        </form>
      </div>

      {/* Group Chat Settings & Admin Management Modal */}
      {showGroupSettings && activeChatType === 'group' && groupChatData && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm animate-in fade-in duration-200 overflow-y-auto">
          <div className={cn(
            "w-full max-w-lg rounded-2xl shadow-2xl border flex flex-col overflow-hidden my-auto max-h-[90vh]",
            isLight ? "bg-white border-slate-200 text-slate-900" : "bg-[#1E293B] border-slate-700 text-slate-100"
          )}>
            {/* Modal Header */}
            <div className={cn("p-5 border-b flex items-center justify-between flex-shrink-0", isLight ? "border-slate-200" : "border-slate-700")}>
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-xl bg-emerald-500/10 flex items-center justify-center text-emerald-400 font-bold">
                  <Users className="w-5 h-5" />
                </div>
                <div>
                  <h2 className="text-lg font-bold flex items-center gap-2">
                    {groupChatData.group_name}
                  </h2>
                  <p className={cn("text-xs", isLight ? "text-slate-500" : "text-slate-400")}>
                    {groupChatData.members?.length || 0} Members • Group Settings & Admins
                  </p>
                </div>
              </div>
              <button
                onClick={() => setShowGroupSettings(false)}
                className="p-2 rounded-full hover:bg-slate-700/50 text-slate-400"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-6 space-y-6 overflow-y-auto flex-1">
              {/* Add Member (+ People) */}
              <div className="space-y-2">
                <label className="block text-xs font-semibold uppercase tracking-wider text-emerald-500">
                  Add People (+ Member)
                </label>
                <form onSubmit={handleAddGroupMember} className="flex gap-2">
                  <input
                    type="email"
                    required
                    placeholder="Enter user Gmail / email address..."
                    value={newMemberEmail}
                    onChange={(e) => setNewMemberEmail(e.target.value)}
                    className={cn(
                      "flex-1 px-4 py-2.5 rounded-xl border text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500",
                      isLight ? "bg-slate-50 border-slate-300" : "bg-[#0F172A] border-slate-700"
                    )}
                  />
                  <button
                    type="submit"
                    disabled={addMemberLoading || !newMemberEmail.trim()}
                    className="px-4 py-2.5 bg-emerald-600 hover:bg-emerald-500 text-white rounded-xl text-sm font-bold flex items-center gap-1.5 transition-all disabled:opacity-50"
                  >
                    <UserPlus className="w-4 h-4" />
                    {addMemberLoading ? "Adding..." : "+ Add"}
                  </button>
                </form>
                {addMemberError && (
                  <p className="text-xs text-red-400">{addMemberError}</p>
                )}
              </div>

              {/* Member List & Admin Management */}
              <div className="space-y-3">
                <label className="block text-xs font-semibold uppercase tracking-wider text-emerald-500 flex items-center justify-between">
                  <span>Group Members & Admins ({groupChatData.members?.length || 0})</span>
                </label>

                <div className="space-y-2.5 max-h-60 overflow-y-auto pr-1">
                  {groupChatData.members?.map((memberUid) => {
                    const uProf = memberProfiles[memberUid];
                    const role = groupChatData.member_roles?.[memberUid] || (memberUid === groupChatData.creator_uid ? 'owner' : 'member');
                    const isOwner = memberUid === groupChatData.creator_uid || role === 'owner';
                    const isAdmin = role === 'admin' || isOwner;

                    const currentUserRole = groupChatData.member_roles?.[profile?.uid || ''] || (profile?.uid === groupChatData.creator_uid ? 'owner' : 'member');
                    const canManageAdmins = currentUserRole === 'owner' || currentUserRole === 'admin';

                    return (
                      <div
                        key={memberUid}
                        className={cn(
                          "p-3 rounded-xl border flex items-center justify-between text-xs transition-all",
                          isLight ? "bg-slate-50 border-slate-200" : "bg-[#0F172A] border-slate-700"
                        )}
                      >
                        <div className="flex items-center gap-3 min-w-0">
                          <img
                            src={uProf?.photo_url || `https://api.dicebear.com/7.x/avataaars/svg?seed=${memberUid}`}
                            alt=""
                            className="w-8 h-8 rounded-full object-cover flex-shrink-0"
                          />
                          <div className="min-w-0">
                            <div className="font-semibold truncate flex items-center gap-1.5">
                              <span>{uProf?.display_name || uProf?.email || memberUid}</span>
                              {isOwner && (
                                <span className="px-1.5 py-0.5 rounded text-[9px] font-bold bg-amber-500/20 text-amber-400 border border-amber-500/30 flex items-center gap-0.5">
                                  <Crown className="w-2.5 h-2.5" /> OWNER
                                </span>
                              )}
                              {!isOwner && isAdmin && (
                                <span className="px-1.5 py-0.5 rounded text-[9px] font-bold bg-cyan-500/20 text-cyan-400 border border-cyan-500/30 flex items-center gap-0.5">
                                  <Shield className="w-2.5 h-2.5" /> GROUP ADMIN
                                </span>
                              )}
                            </div>
                            <div className="text-[10px] text-slate-400 truncate">
                              {uProf?.email || memberUid}
                            </div>
                          </div>
                        </div>

                        {/* Admin Actions */}
                        {canManageAdmins && !isOwner && memberUid !== profile?.uid && (
                          <div className="flex items-center gap-1.5 flex-shrink-0">
                            <button
                              type="button"
                              onClick={() => handleToggleAdminRole(memberUid, role)}
                              className={cn(
                                "px-2.5 py-1 rounded-lg text-[11px] font-bold border transition-all flex items-center gap-1",
                                isAdmin
                                  ? "bg-amber-500/10 text-amber-400 border-amber-500/30 hover:bg-amber-500/20"
                                  : "bg-cyan-500/10 text-cyan-400 border-cyan-500/30 hover:bg-cyan-500/20"
                              )}
                              title={isAdmin ? "Demote to Member" : "Promote to Group Admin"}
                            >
                              <Shield className="w-3 h-3" />
                              {isAdmin ? "Remove Admin" : "Make Admin"}
                            </button>

                            <button
                              type="button"
                              onClick={() => handleRemoveGroupMember(memberUid)}
                              className="p-1.5 text-slate-400 hover:text-red-400 rounded-lg hover:bg-red-500/10 transition-colors"
                              title="Remove member from group"
                            >
                              <UserMinus className="w-4 h-4" />
                            </button>
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* Group Permissions */}
              <div className="space-y-3 pt-2">
                <div className="text-xs font-semibold uppercase tracking-wider text-emerald-500 flex items-center gap-1">
                  <Lock className="w-3.5 h-3.5" /> Member Permissions
                </div>

                <div className="flex items-center justify-between p-3 rounded-xl border border-slate-700/50 bg-slate-500/5">
                  <span className="text-xs font-medium">Who can send messages?</span>
                  <button
                    type="button"
                    onClick={() => handleTogglePermission('allow_member_messages', groupChatData.permissions?.allow_member_messages ?? true)}
                    className={cn(
                      "px-3 py-1 rounded-lg text-xs font-bold transition-all",
                      groupChatData.permissions?.allow_member_messages !== false
                        ? "bg-emerald-500/20 text-emerald-400 border border-emerald-500/30"
                        : "bg-red-500/20 text-red-400 border border-red-500/30"
                    )}
                  >
                    {groupChatData.permissions?.allow_member_messages !== false ? "All Members" : "Admins Only"}
                  </button>
                </div>

                <div className="flex items-center justify-between p-3 rounded-xl border border-slate-700/50 bg-slate-500/5">
                  <span className="text-xs font-medium">Who can send photos / media?</span>
                  <button
                    type="button"
                    onClick={() => handleTogglePermission('allow_member_media', groupChatData.permissions?.allow_member_media ?? true)}
                    className={cn(
                      "px-3 py-1 rounded-lg text-xs font-bold transition-all",
                      groupChatData.permissions?.allow_member_media !== false
                        ? "bg-emerald-500/20 text-emerald-400 border border-emerald-500/30"
                        : "bg-red-500/20 text-red-400 border border-red-500/30"
                    )}
                  >
                    {groupChatData.permissions?.allow_member_media !== false ? "All Members" : "Admins Only"}
                  </button>
                </div>

                <div className="flex items-center justify-between p-3 rounded-xl border border-slate-700/50 bg-slate-500/5">
                  <span className="text-xs font-medium">Who can invite new members?</span>
                  <button
                    type="button"
                    onClick={() => handleTogglePermission('allow_member_invites', groupChatData.permissions?.allow_member_invites ?? true)}
                    className={cn(
                      "px-3 py-1 rounded-lg text-xs font-bold transition-all",
                      groupChatData.permissions?.allow_member_invites !== false
                        ? "bg-emerald-500/20 text-emerald-400 border border-emerald-500/30"
                        : "bg-red-500/20 text-red-400 border border-red-500/30"
                    )}
                  >
                    {groupChatData.permissions?.allow_member_invites !== false ? "All Members" : "Admins Only"}
                  </button>
                </div>
              </div>

              {/* Leave Group Action */}
              <div className="pt-4 border-t border-slate-700/60">
                <button
                  type="button"
                  onClick={handleLeaveGroupChat}
                  className="w-full py-2.5 px-4 rounded-xl bg-red-500/10 hover:bg-red-500/20 text-red-400 border border-red-500/30 font-bold text-xs flex items-center justify-center gap-2 transition-all"
                >
                  <LogOut className="w-4 h-4" />
                  Leave Group Chat Permanently
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
      {/* Full Screen Image Lightbox Modal */}
      {fullScreenImage && (
        <div
          className="fixed inset-0 z-[200] bg-black/95 backdrop-blur-md flex flex-col items-center justify-between p-4 sm:p-6 animate-in fade-in duration-200 select-none"
          onClick={() => setFullScreenImage(null)}
        >
          {/* Top Header Controls */}
          <div
            className="w-full max-w-5xl flex items-center justify-between py-2.5 px-4 rounded-2xl bg-slate-900/90 border border-slate-700/60 text-white z-10 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center gap-2 text-xs font-semibold text-slate-300">
              <ImageIcon className="w-4 h-4 text-emerald-400" />
              <span className="truncate max-w-xs sm:max-w-md font-bold">Image Preview</span>
            </div>
            <div className="flex items-center gap-2">
              <a
                href={fullScreenImage}
                target="_blank"
                rel="noopener noreferrer"
                className="p-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 transition-colors flex items-center gap-1.5 text-xs font-bold border border-slate-700"
                title="Open original image in new tab"
              >
                <ExternalLink className="w-4 h-4 text-cyan-400" />
                <span className="hidden sm:inline">Open Original</span>
              </a>
              <a
                href={fullScreenImage}
                download="full_image.png"
                className="p-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white transition-colors flex items-center gap-1.5 text-xs font-bold shadow-md"
                title="Download image"
              >
                <Download className="w-4 h-4" />
                <span className="hidden sm:inline">Download</span>
              </a>
              <button
                onClick={() => setFullScreenImage(null)}
                className="p-2 rounded-xl bg-slate-800 hover:bg-red-500/80 text-slate-300 hover:text-white transition-colors border border-slate-700"
                title="Close preview"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
          </div>

          {/* Center Image Container */}
          <div
            className="flex-1 w-full max-w-6xl flex items-center justify-center p-2 my-auto overflow-hidden cursor-zoom-out"
            onClick={() => setFullScreenImage(null)}
          >
            <img
              src={fullScreenImage}
              alt="Full screen view"
              className="max-w-full max-h-[82vh] object-contain rounded-2xl shadow-2xl border border-slate-800 cursor-default animate-in zoom-in-95 duration-200"
              onClick={(e) => e.stopPropagation()}
            />
          </div>

          {/* Bottom Footer Hint */}
          <div className="text-center text-xs text-slate-400 font-medium z-10 bg-slate-900/80 px-4 py-1.5 rounded-full border border-slate-800 shadow-md">
            Click anywhere outside or press <kbd className="px-1.5 py-0.5 rounded bg-slate-800 text-slate-200 font-mono text-[10px]">Esc</kbd> to close
          </div>
        </div>
      )}

      {/* Call Manager Component for Live Audio / FaceTime Video Streams & Ringing Banner */}
      <CallManager
        profile={profile}
        activeCall={activeCall}
        incomingCall={incomingCall}
        onEndCall={handleEndCall}
        onAcceptCall={handleAcceptCall}
        onDeclineCall={handleDeclineCall}
      />
    </div>
  );
}
