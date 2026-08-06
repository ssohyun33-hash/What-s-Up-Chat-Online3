import React, { useState, useEffect } from 'react';
import { useAuth } from '../store/auth';
import { X, ShieldAlert, Award, Megaphone, UserX, UserCheck, Check, Search, Sparkles, Trash2, Users, RefreshCw, Plus, Shield, Ban, CheckCircle } from 'lucide-react';
import { collection, query, where, onSnapshot, getDocs, doc, updateDoc, addDoc, serverTimestamp, setDoc } from 'firebase/firestore';
import { db } from '../lib/firebase';
import { BanRecord, UserProfile } from '../types';
import { cn } from '../lib/utils';

interface AdminDashboardProps {
  isOpen: boolean;
  onClose: () => void;
  isLight: boolean;
}

export function AdminDashboard({ isOpen, onClose, isLight }: AdminDashboardProps) {
  const { profile } = useAuth();
  const [usersList, setUsersList] = useState<UserProfile[]>([]);
  const [searchQuery, setSearchQuery] = useState('');
  
  const [targetEmail, setTargetEmail] = useState('');
  const [banEmail, setBanEmail] = useState('');
  const [banReason, setBanReason] = useState('Violation of community guidelines');
  
  const [grantEmail, setGrantEmail] = useState('');
  const [grantAmount, setGrantAmount] = useState('1000');
  
  const [announceTitle, setAnnounceTitle] = useState('');
  const [announceContent, setAnnounceContent] = useState('');
  
  const [systemMsgText, setSystemMsgText] = useState('');

  const [statusMsg, setStatusMsg] = useState('');
  const [appeals, setAppeals] = useState<BanRecord[]>([]);
  const [filterEnabled, setFilterEnabled] = useState(true);

  const isSuperAdmin = profile?.email === 'jaein8080@gmail.com' || ['doowon.lee.32015@aaia.ntpc.edu.tw', 'dangdangdingding295@gmail.com', 'leo.noh.32012@aaia.ntpc.edu.tw'].includes(profile?.email || '');

  // Realtime load users, appeals & settings
  useEffect(() => {
    if (!isOpen) return;

    // Load users list
    const unsubUsers = onSnapshot(collection(db, 'users'), (snapshot) => {
      const uList: UserProfile[] = [];
      snapshot.forEach((d) => {
        uList.push({ uid: d.id, ...d.data() } as UserProfile);
      });
      setUsersList(uList);
    }, (err) => {
      console.warn("Users snapshot error caught:", err);
    });

    // Load appeals / bans
    const unsubAppeals = onSnapshot(query(collection(db, 'bans')), (snapshot) => {
      const records: BanRecord[] = [];
      snapshot.forEach((d) => records.push({ id: d.id, ...d.data() } as BanRecord));
      setAppeals(records);
    }, (err) => {
      console.warn("Appeals snapshot error caught:", err);
    });

    // Load global settings
    const unsubSettings = onSnapshot(doc(db, 'settings', 'global'), (docSnap) => {
      if (docSnap.exists()) {
        setFilterEnabled(docSnap.data().filter_enabled ?? true);
      }
    }, (err) => {
      console.warn("Settings snapshot error caught:", err);
    });

    return () => {
      unsubUsers();
      unsubAppeals();
      unsubSettings();
    };
  }, [isOpen]);

  if (!isOpen || !profile || profile.role !== 'admin') return null;

  const showStatus = (msg: string) => {
    setStatusMsg(msg);
    setTimeout(() => {
      setStatusMsg('');
    }, 4000);
  };

  // Direct Ban User by UID/Email
  const handleToggleUserBan = async (userToToggle: UserProfile) => {
    const isCurrentlyBanned = userToToggle.is_banned;
    const actionName = isCurrentlyBanned ? 'Unban' : 'Ban';

    const adminEmails = ['jaein8080@gmail.com', 'doowon.lee.32015@aaia.ntpc.edu.tw', 'dangdangdingding295@gmail.com', 'leo.noh.32012@aaia.ntpc.edu.tw'];
    const isTargetAdmin = userToToggle.role === 'admin' || adminEmails.includes(userToToggle.email || '');

    if (isTargetAdmin) {
      showStatus("⛔ Error: Administrators cannot be banned and administrators cannot ban each other!");
      return;
    }

    if (!confirm(`Are you sure you want to ${actionName.toLowerCase()} ${userToToggle.display_name || userToToggle.email}?`)) {
      return;
    }

    try {
      const newBanState = !isCurrentlyBanned;
      await updateDoc(doc(db, 'users', userToToggle.uid), {
        is_banned: newBanState
      });

      if (newBanState) {
        await addDoc(collection(db, 'bans'), {
          userId: userToToggle.uid,
          userName: userToToggle.display_name || userToToggle.email,
          userEmail: userToToggle.email,
          reason: 'Banned directly from Admin Panel',
          status: 'active',
          timestamp: serverTimestamp()
        });
        showStatus(`User ${userToToggle.email} has been BANNED.`);
      } else {
        showStatus(`User ${userToToggle.email} has been UNBANNED.`);
      }
    } catch (err: any) {
      showStatus(`Error changing ban status: ${err.message}`);
    }
  };

  // Quick Ban by Email Form
  const handleQuickBanByEmail = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!banEmail.trim()) return;

    const adminEmails = ['jaein8080@gmail.com', 'doowon.lee.32015@aaia.ntpc.edu.tw', 'dangdangdingding295@gmail.com', 'leo.noh.32012@aaia.ntpc.edu.tw'];
    if (adminEmails.includes(banEmail.trim())) {
      showStatus("⛔ Error: Administrators cannot be banned and administrators cannot ban each other!");
      return;
    }

    try {
      const q = query(collection(db, 'users'), where('email', '==', banEmail.trim()));
      const snap = await getDocs(q);
      if (snap.empty) {
        showStatus(`User ${banEmail} not found in database.`);
        return;
      }

      let containsAdmin = false;
      snap.forEach((uDoc) => {
        const uData = uDoc.data();
        if (uData.role === 'admin' || adminEmails.includes(uData.email)) {
          containsAdmin = true;
        }
      });

      if (containsAdmin) {
        showStatus("⛔ Error: Target user is an administrator and cannot be banned!");
        return;
      }

      snap.forEach(async (uDoc) => {
        await updateDoc(doc(db, 'users', uDoc.id), {
          is_banned: true
        });
        await addDoc(collection(db, 'bans'), {
          userId: uDoc.id,
          userName: uDoc.data().display_name || banEmail,
          userEmail: banEmail.trim(),
          reason: banReason || 'Banned from Admin Panel',
          status: 'active',
          timestamp: serverTimestamp()
        });
      });

      showStatus(`Successfully BANNED ${banEmail}!`);
      setBanEmail('');
    } catch (err: any) {
      showStatus(`Error banning user: ${err.message}`);
    }
  };

  // Quick Unban by Email
  const handleQuickUnbanByEmail = async (emailToUnban: string) => {
    if (!emailToUnban.trim()) return;
    try {
      const q = query(collection(db, 'users'), where('email', '==', emailToUnban.trim()));
      const snap = await getDocs(q);
      if (snap.empty) {
        showStatus(`User ${emailToUnban} not found.`);
        return;
      }
      snap.forEach(async (uDoc) => {
        await updateDoc(doc(db, 'users', uDoc.id), { is_banned: false });
      });
      showStatus(`Successfully UNBANNED ${emailToUnban}!`);
    } catch (err: any) {
      showStatus(`Error unbanning user: ${err.message}`);
    }
  };

  // Grant / Revoke Admin Role
  const handleToggleAdminRole = async (u: UserProfile) => {
    const isCurrentlyAdmin = u.role === 'admin';
    const newRole = isCurrentlyAdmin ? 'user' : 'admin';

    try {
      await updateDoc(doc(db, 'users', u.uid), {
        role: newRole,
        gems_balance: newRole === 'admin' ? 999999999999 : (u.gems_balance || 100)
      });
      showStatus(`Updated ${u.email} role to ${newRole.toUpperCase()}.`);
    } catch (err: any) {
      showStatus(`Error changing role: ${err.message}`);
    }
  };

  // Promote Admin Form
  const handlePromoteAdmin = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!targetEmail.trim()) return;
    try {
      const q = query(collection(db, 'users'), where('email', '==', targetEmail.trim()));
      const snap = await getDocs(q);
      if (snap.empty) {
        showStatus(`User ${targetEmail} not found.`);
        return;
      }
      snap.forEach(async (uDoc) => {
        await updateDoc(doc(db, 'users', uDoc.id), {
          role: 'admin',
          gems_balance: 999999999999
        });
      });
      showStatus(`Granted Full Admin privileges to ${targetEmail}!`);
      setTargetEmail('');
    } catch (err: any) {
      showStatus(`Error: ${err.message}`);
    }
  };

  // Mint / Adjust Gems
  const handleGrantGems = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!grantEmail.trim()) return;
    const amount = parseInt(grantAmount, 10);
    if (isNaN(amount)) return;

    try {
      const q = query(collection(db, 'users'), where('email', '==', grantEmail.trim()));
      const snap = await getDocs(q);
      if (snap.empty) {
        showStatus(`User ${grantEmail} not found.`);
        return;
      }
      snap.forEach(async (uDoc) => {
        const uData = uDoc.data();
        if (uData.role === 'admin' || ['jaein8080@gmail.com', 'doowon.lee.32015@aaia.ntpc.edu.tw', 'dangdangdingding295@gmail.com', 'leo.noh.32012@aaia.ntpc.edu.tw'].includes(uData.email)) {
          await updateDoc(doc(db, 'users', uDoc.id), { gems_balance: 999999999999 });
        } else {
          const currentBalance = typeof uData.gems_balance === 'number' ? uData.gems_balance : 100;
          await updateDoc(doc(db, 'users', uDoc.id), {
            gems_balance: Math.max(0, currentBalance + amount)
          });
        }
      });
      showStatus(`Gems adjusted by ${amount > 0 ? '+' : ''}${amount} for ${grantEmail}!`);
      setGrantEmail('');
    } catch (err: any) {
      showStatus(`Error: ${err.message}`);
    }
  };

  // Broadcast Announcement
  const handleBroadcastAnnouncement = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!announceContent.trim()) return;
    try {
      await addDoc(collection(db, 'announcements'), {
        title: announceTitle.trim() || 'System Announcement',
        content: announceContent.trim(),
        created_at: serverTimestamp(),
        created_by: profile.email,
        workspace: profile.account_type || 'personal'
      });
      showStatus(`Broadcast announcement published!`);
      setAnnounceTitle('');
      setAnnounceContent('');
    } catch (err: any) {
      showStatus(`Error: ${err.message}`);
    }
  };

  // Send System Notice into Public Chat
  const handleSendSystemNotice = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!systemMsgText.trim()) return;

    try {
      await addDoc(collection(db, 'public_chat', 'messages', 'items'), {
        sender_uid: 'system',
        sender_email: 'system@whatsup.com',
        sender_name: '📢 SYSTEM ANNOUNCEMENT',
        sender_photo_url: 'https://api.dicebear.com/7.x/bottts/svg?seed=SystemNotice',
        text_content: systemMsgText.trim(),
        scan_status: 'approved',
        created_at: serverTimestamp(),
        workspace: profile.account_type || 'personal'
      });
      showStatus("System Announcement posted to Public Stream!");
      setSystemMsgText('');
    } catch (err: any) {
      showStatus(`Error posting system notice: ${err.message}`);
    }
  };

  // Revoke Ban from Appeals Queue
  const handleRevokeBan = async (banId?: string, userId?: string) => {
    if (!banId) return;
    try {
      await updateDoc(doc(db, 'bans', banId), { status: 'revoked' });
      if (userId) {
        await updateDoc(doc(db, 'users', userId), { is_banned: false });
      }
      showStatus(`Ban revoked successfully.`);
    } catch (err: any) {
      showStatus(`Error revoking ban: ${err.message}`);
    }
  };

  // Reset Warning Strikes
  const handleResetWarnings = async (u: UserProfile) => {
    try {
      await updateDoc(doc(db, 'users', u.uid), { warnings: 0, is_banned: false });
      showStatus(`Cleared warnings for ${u.email}.`);
    } catch (err: any) {
      showStatus(`Error: ${err.message}`);
    }
  };

  const filteredUsers = usersList.filter((u) => {
    const q = searchQuery.toLowerCase().trim();
    if (!q) return true;
    return (
      (u.display_name && u.display_name.toLowerCase().includes(q)) ||
      (u.email && u.email.toLowerCase().includes(q)) ||
      (u.uid && u.uid.toLowerCase().includes(q))
    );
  });

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-black/75 backdrop-blur-md animate-in fade-in duration-200">
      <div className={cn(
        "w-full max-w-4xl rounded-2xl shadow-2xl border flex flex-col max-h-[92vh] overflow-hidden",
        isLight ? "bg-white border-slate-200 text-slate-900" : "bg-[#0F172A] border-amber-500/30 text-slate-100"
      )}>
        {/* Header */}
        <div className="p-4 sm:p-5 bg-gradient-to-r from-amber-500/20 via-emerald-500/20 to-slate-900 border-b border-amber-500/30 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-amber-500/20 flex items-center justify-center text-amber-400">
              <ShieldAlert className="w-6 h-6" />
            </div>
            <div>
              <h2 className="text-lg font-extrabold flex items-center gap-2 tracking-wide">
                ADMIN CONTROL CENTER
                <span className="text-[10px] px-2 py-0.5 rounded bg-amber-500 text-slate-950 font-black tracking-wider uppercase">
                  SUPER ADMIN
                </span>
              </h2>
              <p className="text-xs text-slate-400">Administrator: {profile.email}</p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-2 rounded-full hover:bg-slate-800 text-slate-400 transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {statusMsg && (
          <div className="bg-emerald-500/20 border-b border-emerald-500/30 text-emerald-300 px-6 py-2.5 text-xs font-semibold flex items-center gap-2 animate-in fade-in">
            <Check className="w-4 h-4" />
            {statusMsg}
          </div>
        )}

        {/* Scrollable Body */}
        <div className="flex-1 overflow-y-auto p-4 sm:p-6 space-y-6">

          {/* SECTION 1: Direct Ban / Unban User Panel */}
          <div className="p-4 rounded-2xl border border-red-500/30 bg-red-500/5 space-y-3">
            <div className="font-bold text-sm uppercase tracking-wider text-red-400 flex items-center gap-2">
              <Ban className="w-4 h-4" /> Direct Ban / Unban Controls
            </div>
            <p className="text-xs text-slate-400">
              Ban or restore any user directly by email. Banned users are immediately restricted from logging in or sending messages.
            </p>
            <form onSubmit={handleQuickBanByEmail} className="flex flex-col sm:flex-row gap-2.5">
              <input
                type="email"
                placeholder="User Email to Ban (e.g. offender@domain.com)"
                value={banEmail}
                onChange={(e) => setBanEmail(e.target.value)}
                className="flex-1 px-4 py-2 rounded-xl border border-red-500/30 bg-[#1E293B] text-xs focus:outline-none focus:border-red-500"
              />
              <input
                type="text"
                placeholder="Reason (optional)"
                value={banReason}
                onChange={(e) => setBanReason(e.target.value)}
                className="w-full sm:w-48 px-3 py-2 rounded-xl border border-slate-700 bg-[#1E293B] text-xs focus:outline-none focus:border-amber-500"
              />
              <button
                type="submit"
                className="px-4 py-2 bg-red-600 hover:bg-red-500 text-white font-bold rounded-xl text-xs flex items-center justify-center gap-1.5 transition-colors shadow-sm"
              >
                <UserX className="w-4 h-4" /> BAN USER
              </button>
            </form>
          </div>

          {/* SECTION 2: User Directory & Live Management */}
          <div className="p-4 rounded-2xl border border-slate-700/60 bg-slate-800/30 space-y-3">
            <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3">
              <div className="font-bold text-sm uppercase tracking-wider text-amber-400 flex items-center gap-2">
                <Users className="w-4 h-4" /> User Directory & Direct Actions
                <span className="px-2 py-0.5 rounded-full bg-amber-500/20 text-amber-300 text-[10px] font-bold">
                  {usersList.length} Total Users
                </span>
              </div>

              {/* Search Bar */}
              <div className="relative w-full sm:w-64">
                <Search className="w-3.5 h-3.5 absolute left-3 top-2.5 text-slate-400" />
                <input
                  type="text"
                  placeholder="Search user name/email..."
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  className="w-full pl-8 pr-3 py-1.5 rounded-xl border border-slate-700 bg-[#1E293B] text-xs focus:outline-none focus:border-amber-500"
                />
              </div>
            </div>

            {/* Users Table / List */}
            <div className="max-h-72 overflow-y-auto space-y-2 pr-1 border border-slate-700/50 rounded-xl p-2 bg-[#0B141A]">
              {filteredUsers.length === 0 ? (
                <div className="text-xs text-slate-400 text-center py-6">No matching users found.</div>
              ) : (
                filteredUsers.map((u) => {
                  const isAdminUser = u.role === 'admin' || ['jaein8080@gmail.com', 'doowon.lee.32015@aaia.ntpc.edu.tw', 'dangdangdingding295@gmail.com', 'leo.noh.32012@aaia.ntpc.edu.tw'].includes(u.email);

                  return (
                    <div
                      key={u.uid}
                      className={cn(
                        "p-3 rounded-xl border flex flex-col md:flex-row items-start md:items-center justify-between gap-3 text-xs transition-all",
                        u.is_banned
                          ? "bg-red-500/10 border-red-500/40 text-red-200"
                          : (isLight ? "bg-white border-slate-200 text-slate-800" : "bg-[#1E293B] border-slate-700/80 text-slate-200")
                      )}
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <img
                          src={u.photo_url || `https://api.dicebear.com/7.x/avataaars/svg?seed=${u.uid}`}
                          alt=""
                          className="w-8 h-8 rounded-full object-cover flex-shrink-0"
                        />
                        <div className="min-w-0">
                          <div className="font-bold flex items-center gap-2 truncate">
                            {u.display_name || u.email}
                            {isAdminUser && (
                              <span className="px-1.5 py-0.2 rounded bg-amber-500 text-slate-950 font-extrabold text-[9px] uppercase">
                                ADMIN
                              </span>
                            )}
                            {u.is_banned && (
                              <span className="px-1.5 py-0.2 rounded bg-red-600 text-white font-extrabold text-[9px] uppercase">
                                BANNED
                              </span>
                            )}
                            {u.is_verified && (
                              <span className="text-blue-400 font-bold text-[10px]">✓ Verified</span>
                            )}
                          </div>
                          <div className="text-[11px] text-slate-400 truncate">
                            {u.email} • Gems: <span className="text-emerald-400 font-bold">{u.gems_balance === 999999999999 ? '∞' : (u.gems_balance || 0)}</span> • Warnings: {u.warnings || 0}/3
                          </div>
                        </div>
                      </div>

                      {/* User Actions */}
                      <div className="flex items-center gap-1.5 flex-wrap w-full md:w-auto justify-end">
                        {/* Ban / Unban Button or Protected Badge */}
                        {isAdminUser && !u.is_banned ? (
                          <span className="px-2.5 py-1 rounded-lg bg-amber-500/20 text-amber-300 font-bold text-[11px] border border-amber-500/30 flex items-center gap-1 cursor-default" title="Administrators cannot be banned">
                            <Shield className="w-3.5 h-3.5 text-amber-400" /> Protected Admin
                          </span>
                        ) : (
                          <button
                            onClick={() => handleToggleUserBan(u)}
                            className={cn(
                              "px-2.5 py-1 rounded-lg text-[11px] font-bold flex items-center gap-1 transition-all",
                              u.is_banned
                                ? "bg-emerald-600 hover:bg-emerald-500 text-white"
                                : "bg-red-600/90 hover:bg-red-600 text-white"
                            )}
                            title={u.is_banned ? "Unban this user" : "Ban this user"}
                          >
                            {u.is_banned ? <UserCheck className="w-3.5 h-3.5" /> : <UserX className="w-3.5 h-3.5" />}
                            {u.is_banned ? "Unban" : "Ban"}
                          </button>
                        )}

                        {/* Toggle Admin */}
                        <button
                          onClick={() => handleToggleAdminRole(u)}
                          className="px-2 py-1 rounded-lg bg-amber-500/20 hover:bg-amber-500/30 text-amber-300 text-[11px] font-bold transition-all border border-amber-500/30 flex items-center gap-1"
                          title="Toggle Admin role"
                        >
                          <Award className="w-3.5 h-3.5" />
                          {u.role === 'admin' ? "Revoke Admin" : "Make Admin"}
                        </button>

                        {/* Give Gems */}
                        <button
                          onClick={async () => {
                            const addAmount = prompt(`How many Gems to add to ${u.display_name || u.email}?`, "500");
                            if (!addAmount) return;
                            const amt = parseInt(addAmount, 10);
                            if (isNaN(amt)) return;
                            try {
                              const curr = typeof u.gems_balance === 'number' ? u.gems_balance : 100;
                              await updateDoc(doc(db, 'users', u.uid), {
                                gems_balance: Math.max(0, curr + amt)
                              });
                              showStatus(`Added ${amt} Gems to ${u.email}`);
                            } catch (err: any) {
                              showStatus(`Error: ${err.message}`);
                            }
                          }}
                          className="px-2 py-1 rounded-lg bg-emerald-500/20 hover:bg-emerald-500/30 text-emerald-300 text-[11px] font-bold transition-all border border-emerald-500/30 flex items-center gap-1"
                        >
                          <Plus className="w-3.5 h-3.5" /> +Gems
                        </button>

                        {/* Reset Warnings */}
                        {(u.warnings || 0) > 0 && (
                          <button
                            onClick={() => handleResetWarnings(u)}
                            className="px-2 py-1 rounded-lg bg-slate-700 hover:bg-slate-600 text-slate-200 text-[11px] font-bold transition-all"
                            title="Reset warnings"
                          >
                            Reset Strikes
                          </button>
                        )}
                      </div>
                    </div>
                  );
                })
              )}
            </div>
          </div>

          {/* SECTION 3: Promote Admin & Gems Minting Forms */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {/* Promote Admin Form */}
            <div className="space-y-3 p-4 rounded-2xl border border-slate-700/60 bg-slate-800/30">
              <div className="font-bold text-xs uppercase tracking-wider text-amber-400 flex items-center gap-2">
                <Award className="w-4 h-4" /> Grant Full Admin Role
              </div>
              <form onSubmit={handlePromoteAdmin} className="space-y-2">
                <input
                  type="email"
                  placeholder="Target Email (e.g. user@gmail.com)"
                  value={targetEmail}
                  onChange={(e) => setTargetEmail(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border border-slate-700 bg-[#1E293B] text-xs focus:outline-none focus:border-amber-500"
                />
                <button type="submit" className="w-full py-2 bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold rounded-xl text-xs transition-colors">
                  GRANT ADMIN PRIVILEGES
                </button>
              </form>
            </div>

            {/* Gems Minting Form */}
            <div className="space-y-3 p-4 rounded-2xl border border-slate-700/60 bg-slate-800/30">
              <div className="font-bold text-xs uppercase tracking-wider text-emerald-400 flex items-center gap-2">
                💎 Custom Gem Minting / Deduction
              </div>
              <form onSubmit={handleGrantGems} className="space-y-2">
                <div className="flex gap-2">
                  <input
                    type="email"
                    placeholder="User Email"
                    value={grantEmail}
                    onChange={(e) => setGrantEmail(e.target.value)}
                    className="flex-1 px-3 py-2 rounded-xl border border-slate-700 bg-[#1E293B] text-xs focus:outline-none focus:border-emerald-500"
                  />
                  <input
                    type="number"
                    placeholder="Amount"
                    value={grantAmount}
                    onChange={(e) => setGrantAmount(e.target.value)}
                    className="w-24 px-3 py-2 rounded-xl border border-slate-700 bg-[#1E293B] text-xs focus:outline-none focus:border-emerald-500"
                  />
                </div>
                <button type="submit" className="w-full py-2 bg-emerald-600 hover:bg-emerald-500 text-white font-bold rounded-xl text-xs transition-colors">
                  ADJUST GEMS BALANCE
                </button>
              </form>
            </div>
          </div>

          {/* SECTION 4: Announcements & System Stream Messages */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {/* Top Banner Announcement */}
            <div className="space-y-3 p-4 rounded-2xl border border-slate-700/60 bg-slate-800/30">
              <div className="font-bold text-xs uppercase tracking-wider text-cyan-400 flex items-center gap-2">
                <Megaphone className="w-4 h-4" /> Broadcast Top Banner Announcement
              </div>
              <form onSubmit={handleBroadcastAnnouncement} className="space-y-2">
                <input
                  type="text"
                  placeholder="Banner Title"
                  value={announceTitle}
                  onChange={(e) => setAnnounceTitle(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border border-slate-700 bg-[#1E293B] text-xs focus:outline-none focus:border-cyan-500"
                />
                <textarea
                  placeholder="Announcement Content..."
                  value={announceContent}
                  onChange={(e) => setAnnounceContent(e.target.value)}
                  rows={2}
                  className="w-full px-3 py-2 rounded-xl border border-slate-700 bg-[#1E293B] text-xs focus:outline-none focus:border-cyan-500 resize-none"
                />
                <button type="submit" className="w-full py-2 bg-cyan-600 hover:bg-cyan-500 text-white font-bold rounded-xl text-xs transition-colors">
                  PUBLISH BANNER
                </button>
              </form>
            </div>

            {/* Post System Notice into Stream */}
            <div className="space-y-3 p-4 rounded-2xl border border-slate-700/60 bg-slate-800/30">
              <div className="font-bold text-xs uppercase tracking-wider text-purple-400 flex items-center gap-2">
                <Sparkles className="w-4 h-4" /> Post Official Notice to Public Stream
              </div>
              <form onSubmit={handleSendSystemNotice} className="space-y-2">
                <textarea
                  placeholder="System message content..."
                  value={systemMsgText}
                  onChange={(e) => setSystemMsgText(e.target.value)}
                  rows={3}
                  className="w-full px-3 py-2 rounded-xl border border-slate-700 bg-[#1E293B] text-xs focus:outline-none focus:border-purple-500 resize-none"
                />
                <button type="submit" className="w-full py-2 bg-purple-600 hover:bg-purple-500 text-white font-bold rounded-xl text-xs transition-colors">
                  POST TO PUBLIC CHAT
                </button>
              </form>
            </div>
          </div>

          {/* SECTION 5: Global Moderation & Safety Controls */}
          <div className="space-y-3 p-4 rounded-2xl border border-slate-700/60 bg-slate-800/30">
            <div className="font-bold text-xs uppercase tracking-wider text-blue-400 flex items-center gap-2">
              <Shield className="w-4 h-4" /> Global Moderation & System Security
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {/* Toggle AI Filter */}
              {isSuperAdmin && (
                <div className="p-3 border border-purple-500/30 bg-purple-900/20 rounded-xl flex items-center justify-between">
                  <div>
                    <div className="font-bold text-xs text-purple-300">AI Safety Filter</div>
                    <div className="text-[10px] text-slate-400">Gemini profanity & hate speech shield</div>
                  </div>
                  <button
                    onClick={async () => {
                      try {
                        const newState = !filterEnabled;
                        await setDoc(doc(db, 'settings', 'global'), { filter_enabled: newState }, { merge: true });
                        showStatus(`Global AI Filter ${newState ? 'ENABLED' : 'DISABLED'}.`);
                      } catch (e: any) {
                        showStatus(`Error: ${e.message}`);
                      }
                    }}
                    className={cn(
                      "px-3 py-1.5 rounded-lg text-xs font-bold transition-colors",
                      filterEnabled ? "bg-purple-600 text-white hover:bg-purple-500" : "bg-slate-700 text-slate-300 hover:bg-slate-600"
                    )}
                  >
                    {filterEnabled ? "FILTER: ON" : "FILTER: OFF"}
                  </button>
                </div>
              )}

              {/* Clear Public Chat & Save History */}
              <div className="flex flex-col sm:flex-row gap-2">
                <button
                  type="button"
                  onClick={async () => {
                    try {
                      const snap = await getDocs(query(collection(db, 'public_chat', 'messages', 'items')));
                      let textDump = `=== WHAT'S UP CHAT PUBLIC STREAM HISTORY BACKUP ===\nSaved At: ${new Date().toLocaleString()}\n\n`;
                      snap.forEach((d) => {
                        const data = d.data();
                        textDump += `[${data.sender_name || data.sender_email || 'User'}]: ${data.text_content || ''}\n`;
                      });
                      const blob = new Blob([textDump], { type: 'text/plain;charset=utf-8' });
                      const url = URL.createObjectURL(blob);
                      const a = document.createElement('a');
                      a.href = url;
                      a.download = `PublicChatHistory_${Date.now()}.txt`;
                      a.click();
                      URL.revokeObjectURL(url);
                      showStatus(`Public Chat History saved as file download!`);
                    } catch (e: any) {
                      showStatus(`Error saving history: ${e.message}`);
                    }
                  }}
                  className="px-3 py-2 bg-blue-600/20 hover:bg-blue-600/30 border border-blue-500/40 text-blue-300 font-bold rounded-xl text-xs transition-colors flex items-center justify-center gap-1.5"
                >
                  📥 Save History First
                </button>

                <button
                  type="button"
                  onClick={async () => {
                    if (!confirm("Are you sure you want to completely delete all public chat messages? (This removes them completely without 'deleted by admin' text)")) return;
                    try {
                      const { deleteDoc, doc } = await import('firebase/firestore');
                      const snap = await getDocs(query(collection(db, 'public_chat', 'messages', 'items')));
                      let deleted = 0;
                      for (const d of snap.docs) {
                        await deleteDoc(doc(db, 'public_chat', 'messages', 'items', d.id)).catch(() => {});
                        deleted++;
                      }
                      showStatus(`Completely purged ${deleted} messages from Public Stream.`);
                    } catch (e: any) {
                      showStatus(`Error: ${e.message}`);
                    }
                  }}
                  className="flex-1 p-3 bg-red-600/20 hover:bg-red-600/30 border border-red-500/40 text-red-300 font-bold rounded-xl text-xs transition-colors flex items-center justify-between"
                >
                  <span>Clear Public Stream History</span>
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
            </div>
          </div>

          {/* SECTION 6: Ban Appeals Queue */}
          <div className="space-y-3 p-4 rounded-2xl border border-slate-700/60 bg-slate-800/30">
            <div className="font-bold text-xs uppercase tracking-wider text-red-400 flex items-center gap-2">
              <UserX className="w-4 h-4" /> Ban Appeals & Safety Audit Trail
            </div>
            {appeals.length === 0 ? (
              <div className="text-xs text-slate-400 italic">No ban reports or appeals logged.</div>
            ) : (
              <div className="space-y-2 max-h-48 overflow-y-auto pr-1">
                {appeals.map((item) => (
                  <div key={item.id} className="p-3 rounded-xl border border-slate-700 bg-[#1E293B] flex items-center justify-between text-xs">
                    <div>
                      <div className="font-bold text-slate-200">{item.userName} ({item.userEmail})</div>
                      <div className="text-slate-400 text-[11px] mt-0.5">Reason: {item.reason}</div>
                      {item.appealText && <div className="text-amber-400 text-[11px] mt-0.5 italic">Appeal: "{item.appealText}"</div>}
                    </div>
                    {item.status !== 'revoked' ? (
                      <button
                        onClick={() => handleRevokeBan(item.id, item.userId)}
                        className="px-3 py-1.5 bg-emerald-600 hover:bg-emerald-500 text-white rounded-lg font-bold transition-colors text-[11px]"
                      >
                        REVOKE BAN
                      </button>
                    ) : (
                      <span className="text-emerald-400 font-extrabold text-[10px] uppercase">REVOKED</span>
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>

        </div>
      </div>
    </div>
  );
}
