import React, { useState, useEffect } from 'react';
import { Sidebar } from './Sidebar';
import { ChatWindow } from './ChatWindow';
import { SettingsModal } from './SettingsModal';
import { AdminDashboard } from './AdminDashboard';
import { UserProfileDrawer } from './UserProfileDrawer';
import { FeedbackHubModal } from './FeedbackHubModal';
import { PatchNotesModal } from './PatchNotesModal';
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
  const [isFeedbackOpen, setIsFeedbackOpen] = useState(false);
  const [isAdminOpen, setIsAdminOpen] = useState(false);
  const [isEmoticonsOpen, setIsEmoticonsOpen] = useState(false);
  const [isCreateGroupOpen, setIsCreateGroupOpen] = useState(false);
  
  // User Profile Drawer state
  const [selectedUserForDrawer, setSelectedUserForDrawer] = useState<UserProfile | null>(null);

  // Broadcast Banner state
  const [latestAnnouncement, setLatestAnnouncement] = useState<{id: string, title: string, content: string} | null>(null);
  const [dismissedAnnouncements, setDismissedAnnouncements] = useState<Set<string>>(new Set());

  // Apply custom app color
  useEffect(() => {
    const root = document.documentElement;
    const colors: Record<string, {400: string, 500: string, 600: string}> = {
      emerald: { 400: '#34d399', 500: '#10b981', 600: '#059669' },
      blue: { 400: '#60a5fa', 500: '#3b82f6', 600: '#2563eb' },
      red: { 400: '#f87171', 500: '#ef4444', 600: '#dc2626' },
      purple: { 400: '#c084fc', 500: '#a855f7', 600: '#9333ea' },
      amber: { 400: '#fbbf24', 500: '#f59e0b', 600: '#d97706' },
      pink: { 400: '#f472b6', 500: '#ec4899', 600: '#db2777' },
      yellow: { 400: '#facc15', 500: '#eab308', 600: '#ca8a04' },
    };
    
    const theme = profile?.app_color && colors[profile.app_color] ? colors[profile.app_color] : null;
    
    if (theme) {
      root.style.setProperty('--app-color-400', theme[400]);
      root.style.setProperty('--app-color-500', theme[500]);
      root.style.setProperty('--app-color-600', theme[600]);
    } else {
      root.style.removeProperty('--app-color-400');
      root.style.removeProperty('--app-color-500');
      root.style.removeProperty('--app-color-600');
    }
  }, [profile?.app_color]);

  useEffect(() => {
    if (profile?.real_time_protection_enabled === false) return;
    
    // Query recent announcements sorted by created_at, then filter workspace client-side to avoid Firestore composite index requirement
    const q = query(
      collection(db, 'announcements'), 
      orderBy('created_at', 'desc'), 
      limit(10)
    );
    
    const userWorkspace = profile?.account_type || 'personal';

    const unsub = onSnapshot(q, (snap) => {
      if (!snap.empty) {
        const matchingDoc = snap.docs.find(doc => {
          const data = doc.data();
          const targetWorkspace = data.workspace || 'personal';
          return targetWorkspace === userWorkspace;
        });

        if (matchingDoc && !dismissedAnnouncements.has(matchingDoc.id)) {
          const data = matchingDoc.data();
          setLatestAnnouncement({ id: matchingDoc.id, title: data.title, content: data.content });
        }
      }
    }, (err) => {
      console.warn("Announcements snapshot error caught:", err);
    });
    return unsub;
  }, [profile?.real_time_protection_enabled, dismissedAnnouncements, profile?.account_type]);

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
          className="md:hidden fixed inset-0 z-[60] bg-black/50 backdrop-blur-sm transition-opacity"
          onClick={() => setIsSidebarOpen(false)}
        />
      )}
      
      <div className={cn(
        "fixed md:relative inset-y-0 left-0 h-full z-[70] md:z-auto transition-all duration-300 w-80 max-w-[80vw] md:max-w-none flex-shrink-0 md:shadow-none md:translate-x-0 md:opacity-100 md:visible md:pointer-events-auto",
        isSidebarOpen 
          ? "translate-x-0 shadow-2xl opacity-100 visible pointer-events-auto" 
          : "-translate-x-full shadow-none opacity-0 invisible pointer-events-none"
      )}>
        <Sidebar
          isLight={isLight}
          activeChatType={activeChatType}
          activeChatId={activeChatId}
          onSelectPublic={handleSelectPublic}
          onSelectDirect={handleSelectDirect}
          onSelectGroup={handleSelectGroup}
          onOpenSettings={() => setIsSettingsOpen(true)}
          onOpenFeedback={() => setIsFeedbackOpen(true)}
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
      <PatchNotesModal isLight={isLight} />
      
      <FeedbackHubModal
        isOpen={isFeedbackOpen}
        onClose={() => setIsFeedbackOpen(false)}
        isLight={isLight}
      />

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
