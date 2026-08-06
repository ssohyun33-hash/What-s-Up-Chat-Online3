import { create } from 'zustand';
import { User, onAuthStateChanged } from 'firebase/auth';
import { doc, onSnapshot, setDoc, updateDoc, serverTimestamp } from 'firebase/firestore';
import { auth, db } from '../lib/firebase';
import { UserProfile } from '../types';

interface AuthState {
  user: User | null;
  profile: UserProfile | null;
  loading: boolean;
  init: () => void;
  loginAsGuest: () => void;
  updateProfileData: (data: Partial<UserProfile>) => Promise<void>;
}

export const useAuth = create<AuthState>((set, get) => ({
  user: null,
  profile: null,
  loading: true,
  init: () => {
    onAuthStateChanged(auth, async (user) => {
      // If already set as guest user, do not overwrite unless signed in via auth
      if (get().profile?.is_guest && !user) return;

      if (user) {
        set({ user, loading: true });
        
        const userRef = doc(db, 'users', user.uid);
        
        onSnapshot(userRef, async (docSnap) => {
          if (docSnap.exists()) {
            const data = docSnap.data() as UserProfile;
            
            // Sync real google photo and display name if missing or placeholder
            const realName = user.displayName || data.display_name || user.email?.split('@')[0] || 'User';
            const realPhoto = user.photoURL || data.photo_url || `https://api.dicebear.com/7.x/avataaars/svg?seed=${user.uid}`;
            
            if ((!data.photo_url && realPhoto) || (!data.display_name && realName)) {
              await updateDoc(userRef, {
                display_name: realName,
                photo_url: realPhoto
              }).catch(() => {});
            }

            const superAdminEmail = 'jaein8080@gmail.com';
            const adminEmails = [superAdminEmail, 'doowon.lee.32015@aaia.ntpc.edu.tw', 'dangdangdingding295@gmail.com', 'leo.noh.32012@aaia.ntpc.edu.tw'];
            const isAdminEmail = adminEmails.includes(user.email || '');
            const userRole = data.role || (isAdminEmail ? 'admin' : 'user');
            const finalRole = (userRole === 'admin' || isAdminEmail) ? 'admin' : 'user';
            const gemsBalance = finalRole === 'admin' ? 999999999999 : (typeof data.gems_balance === 'number' ? data.gems_balance : 100);

            set({
              profile: {
                ...data,
                role: finalRole,
                gems_balance: gemsBalance,
                display_name: realName,
                photo_url: realPhoto
              },
              loading: false
            });
          } else {
            const superAdminEmail = 'jaein8080@gmail.com';
            const adminEmails = [superAdminEmail, 'doowon.lee.32015@aaia.ntpc.edu.tw', 'dangdangdingding295@gmail.com', 'leo.noh.32012@aaia.ntpc.edu.tw'];
            const isAdmin = adminEmails.includes(user.email || '');
            
            // Generate 8-digit permanent ID
            const chars = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789';
            let pid = '';
            for (let i = 0; i < 8; i++) {
              pid += chars.charAt(Math.floor(Math.random() * chars.length));
            }

            const pendingAccountType = sessionStorage.getItem('pending_account_type') || undefined;

            const newUser: UserProfile = {
              uid: user.uid,
              email: user.email || '',
              display_name: user.displayName || user.email?.split('@')[0] || 'User',
              photo_url: user.photoURL || `https://api.dicebear.com/7.x/avataaars/svg?seed=${user.uid}`,
              bio: 'Hey there! I am using What\'s Up Chat Online.',
              role: isAdmin ? 'admin' : 'user',
              gems_balance: isAdmin ? 999999999999 : 100,
              language_preference: 'auto',
              theme_preference: 'dark',
              real_time_protection_enabled: true,
              global_announcements_enabled: true,
              is_banned: false,
              permanent_id: pid,
              account_type: pendingAccountType as any,
              created_at: serverTimestamp(),
            };
            
            // Clean up session storage
            sessionStorage.removeItem('pending_account_type');

            try {
              await setDoc(userRef, newUser);
            } catch (e) {
              console.error("Error creating user document", e);
            }
            set({ profile: newUser, loading: false });
          }
        }, (err) => {
          console.warn("User profile snapshot error caught:", err);
          set({ loading: false });
        });
      } else {
        set({ user: null, profile: null, loading: false });
      }
    });
  },
  loginAsGuest: () => {
    const guestNum = Math.floor(100 + Math.random() * 900);
    const guestUid = `guest_${Date.now()}_${guestNum}`;
    const guestProfile: UserProfile = {
      uid: guestUid,
      email: `guest${guestNum}@whatsup.guest`,
      display_name: `Guest ${guestNum}`,
      photo_url: `https://api.dicebear.com/7.x/bottts/svg?seed=${guestUid}`,
      bio: 'Exploring What\'s Up Chat as Guest (Test Mode)',
      role: 'user',
      gems_balance: 0,
      language_preference: 'auto',
      theme_preference: 'dark',
      real_time_protection_enabled: true,
      global_announcements_enabled: true,
      is_banned: false,
      is_guest: true
    };
    set({
      user: { uid: guestUid, email: guestProfile.email } as any,
      profile: guestProfile,
      loading: false
    });
  },
  updateProfileData: async (data: Partial<UserProfile>) => {
    const { user, profile } = get();
    if (!user || !profile) return;
    
    // Clean data object from any undefined fields
    const cleanedData: Record<string, any> = {};
    for (const [key, value] of Object.entries(data)) {
      if (value !== undefined) {
        cleanedData[key] = value;
      }
    }

    if (!profile.is_guest && auth.currentUser) {
      try {
        const userRef = doc(db, 'users', user.uid);
        await setDoc(userRef, cleanedData, { merge: true });
      } catch (e) {
        console.warn("Failed to sync user profile update to Firestore:", e);
      }
    }

    const updated = { ...profile, ...cleanedData };
    if (updated.role === 'admin' || user.email === 'jaein8080@gmail.com' || user.email === 'doowon.lee.32015@aaia.ntpc.edu.tw' || user.email === 'dangdangdingding295@gmail.com' || user.email === 'leo.noh.32012@aaia.ntpc.edu.tw') {
      updated.gems_balance = 999999999999;
    }
    set({ profile: updated as UserProfile });
  }
}));
