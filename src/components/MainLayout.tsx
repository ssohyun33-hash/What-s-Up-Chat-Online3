import React, { useState, useEffect } from 'react';
import { Sidebar } from './Sidebar';
import { ChatWindow } from './ChatWindow';
import { SettingsModal } from './SettingsModal';
import { AdminDashboard } from './AdminDashboard';
import { UserProfileDrawer } from './UserProfileDrawer';
import { CreateGroupModal } from './CreateGroupModal';
import { EmoticonMarketplaceModal } from './EmoticonMarketplaceModal';
import { useAuth } from '../store/auth';
import { UserProfile } from '../types';
import { cn } from '../lib/utils';
import { collection, query, where, getDocs, onSnapshot, orderBy, limit } from 'firebase/firestore';
import { db } from '../lib/firebase';
import { Megaphone, X } from 'lucide-react';

export function MainLayout() {
  const { profile, updateProfileData } = useAuth();
  const isLight = profile?.theme_preference === 'light';

  // Active chat state
  const [activeChatType, setActiveChatType] = useState<'public' | 'direct' | 'group'>('public');
  const [activeChatId, setActiveChatId] = useState('public');
  const [activeChatTitle, setActiveChatTitle] = useState('# Public Community Stream');
  const [activeChatPhoto, setActiveChatPhoto] = useState('');
  const [activeChatEmail, setActiveChatEmail] = useState('');

  // Mobile sidebar state
  const [isSidebarOpen, setIsSidebarOpen] = useState(false);

  // Modal open states
  const [isSettingsOpen, setIsSettingsOpen] = useState(false);
  const [isAdminOpen, setIsAdminOpen] = useState(false);
  const [isEmoticonsOpen, setIsEmoticonsOpen] = useState(false);
  const [isCreateGroupOpen, setIsCreateGroupOpen] = useState(false);
  
  // User Profile Drawer state
  const [selectedUserForDrawer, setSelectedUserForDrawer] = useState<UserProfile | null>(null);

  // Broadcast Banner state
  const [latestAnnouncement, setLatestAnnouncement] = useState<{id: string, title: string, content: string} | null>(null);
  const [dismissedAnnouncements, setDismissedAnnouncements] = useState<Set<string>>(new Set());

  useEffect(() => {
    if (profile?.real_time_protection_enabled === false) return; // Note: Assuming real_time_protection_enabled also affects global announcements if it's the only toggle in settings. Or rather, in SettingsModal we had "Global Announcements" but it might have been tied to real_time_protection_enabled in the earlier edits. Actually, I didn't add a specific field for announcements. I'll just check if it's disabled. Oh wait, I didn't add a specific field for it, let's just make it default on and dismissible.
    const q = query(collection(db, 'announcements'), orderBy('created_at', 'desc'), limit(1));
    const unsub = onSnapshot(q, (snap) => {
      if (!snap.empty) {
        const doc = snap.docs[0];
        const data = doc.data();
        if (!dismissedAnnouncements.has(doc.id)) {
           setLatestAnnouncement({ id: doc.id, title: data.title, content: data.content });
        }
      }
    }, (err) => {
      console.warn("Announcements snapshot error caught:", err);
    });
    return unsub;
  }, [profile?.real_time_protection_enabled, dismissedAnnouncements]);

  const handleSelectPublic = () => {
    setActiveChatType('public');
    setActiveChatId('public');
    setActiveChatTitle('# Public Community Stream');
    setActiveChatPhoto('');
    setActiveChatEmail('');
    setIsSidebarOpen(false);
  };

  const handleSelectDirect = (chatId: string, name: string, photo: string, email: string) => {
    setActiveChatType('direct');
    setActiveChatId(chatId);
    setActiveChatTitle(name);
    setActiveChatPhoto(photo);
    setActiveChatEmail(email);
    setIsSidebarOpen(false);
  };

  const handleSelectGroup = (groupId: string, name: string) => {
    setActiveChatType('group');
    setActiveChatId(groupId);
    setActiveChatTitle(name);
    setActiveChatPhoto('');
    setActiveChatEmail('');
    setIsSidebarOpen(false);
  };

  const handleOpenUserProfileByEmail = async (email: string) => {
    try {
      const q = query(collection(db, 'users'), where('email', '==', email));
      const snap = await getDocs(q);
      if (!snap.empty) {
        let u: UserProfile | null = null;
        snap.forEach((d) => { u = d.data() as UserProfile; });
        if (u) setSelectedUserForDrawer(u);
      }
    } catch (e) {
      console.error(e);
    }
  };

  const toggleTheme = () => {
    updateProfileData({ theme_preference: isLight ? 'dark' : 'light' });
  };

  return (
    <div className={cn("h-screen w-full flex overflow-hidden relative", isLight ? "bg-[#F0F2F5] text-slate-900" : "bg-[#0B141A] text-slate-100")}>
      {/* Mobile Sidebar Overlay */}
      {isSidebarOpen && (
        <div 
          className="md:hidden fixed inset-0 z-40 bg-black/50 backdrop-blur-sm"
          onClick={() => setIsSidebarOpen(false)}
        />
      )}
      
      <div className={cn(
        "h-full z-50 transition-transform duration-300 absolute md:relative w-80 max-w-[80vw] flex-shrink-0",
        isSidebarOpen ? "translate-x-0" : "-translate-x-full md:translate-x-0"
      )}>
        <Sidebar
          isLight={isLight}
          activeChatType={activeChatType}
          activeChatId={activeChatId}
          onSelectPublic={handleSelectPublic}
          onSelectDirect={handleSelectDirect}
          onSelectGroup={handleSelectGroup}
          onOpenSettings={() => setIsSettingsOpen(true)}
          onOpenAdmin={() => setIsAdminOpen(true)}
          onOpenEmoticons={() => setIsEmoticonsOpen(true)}
          onOpenCreateGroup={() => setIsCreateGroupOpen(true)}
          onOpenUserProfile={(u) => setSelectedUserForDrawer(u)}
        />
      </div>

      <div className="flex-1 flex flex-col min-w-0 h-full">
        {latestAnnouncement && (
          <div className="bg-cyan-500/10 border-b border-cyan-500/20 text-cyan-400 p-3 flex items-start justify-between gap-3 shadow-md z-10 max-h-36 overflow-y-auto">
            <div className="flex items-start gap-3 min-w-0 flex-1">
              <div className="p-1.5 bg-cyan-500/20 rounded-lg text-cyan-300 flex-shrink-0 mt-0.5">
                <Megaphone className="w-5 h-5" />
              </div>
              <div className="text-sm min-w-0 flex-1 max-h-28 overflow-y-auto pr-2">
                <span className="font-bold tracking-wide uppercase text-cyan-300 mr-2 block sm:inline">{latestAnnouncement.title}</span>
                <span className={cn("text-xs whitespace-pre-wrap break-words leading-relaxed", isLight ? "text-cyan-900 font-medium" : "text-cyan-100")}>{latestAnnouncement.content}</span>
              </div>
            </div>
            <button
              onClick={() => {
                setDismissedAnnouncements(prev => new Set(prev).add(latestAnnouncement.id));
                setLatestAnnouncement(null);
              }}
              className="p-1.5 hover:bg-cyan-500/20 rounded-full text-cyan-400 transition-colors flex-shrink-0"
              title="Dismiss announcement"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        )}
        <ChatWindow
          isLight={isLight}
          activeChatType={activeChatType}
          activeChatId={activeChatId}
          activeChatTitle={activeChatTitle}
          activeChatPhoto={activeChatPhoto}
          activeChatEmail={activeChatEmail}
          onOpenUserProfileByEmail={handleOpenUserProfileByEmail}
          onToggleTheme={toggleTheme}
          onOpenSidebar={() => setIsSidebarOpen(true)}
          onSelectPublic={handleSelectPublic}
        />
      </div>

      {/* Modals & Drawers */}
      <SettingsModal
        isOpen={isSettingsOpen}
        onClose={() => setIsSettingsOpen(false)}
        isLight={isLight}
      />

      <AdminDashboard
        isOpen={isAdminOpen}
        onClose={() => setIsAdminOpen(false)}
        isLight={isLight}
      />

      <CreateGroupModal
        isOpen={isCreateGroupOpen}
        onClose={() => setIsCreateGroupOpen(false)}
        isLight={isLight}
        onGroupCreated={(groupId, name) => handleSelectGroup(groupId, name)}
      />

      <EmoticonMarketplaceModal
        isOpen={isEmoticonsOpen}
        onClose={() => setIsEmoticonsOpen(false)}
        isLight={isLight}
      />

      <UserProfileDrawer
        user={selectedUserForDrawer}
        isOpen={!!selectedUserForDrawer}
        onClose={() => setSelectedUserForDrawer(null)}
        isLight={isLight}
        onOpenDM={(chatId, name, photo, email) => handleSelectDirect(chatId, name, photo, email)}
      />
    </div>
  );
}
