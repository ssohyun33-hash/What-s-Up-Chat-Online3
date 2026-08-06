import React, { createContext, useContext, useState, useEffect, ReactNode } from 'react';
import { AppLanguage, LANGUAGES, TRANSLATIONS } from '../lib/i18n';
import { X, CheckCircle, AlertTriangle, Info, Bell, Shield } from 'lucide-react';

interface AppContextType {
  language: AppLanguage;
  setLanguage: (lang: AppLanguage) => void;
  t: (key: string) => string;
  showNotification: (title: string, message: string, type?: 'info' | 'success' | 'warning' | 'error') => void;
  requestDesktopNotifs: () => Promise<boolean>;
  desktopNotifPermission: NotificationPermission | 'unsupported';
}

const AppContext = createContext<AppContextType | undefined>(undefined);

export const AppProvider: React.FC<{ children: ReactNode }> = ({ children }) => {
  const [language, setLanguageState] = useState<AppLanguage>(() => {
    const saved = localStorage.getItem('whatsup_app_lang');
    if (saved && ['en', 'ko', 'es', 'ja', 'zh', 'fr'].includes(saved)) {
      return saved as AppLanguage;
    }
    // Default to Korean if browser language is ko, otherwise en
    if (navigator.language.startsWith('ko')) return 'ko';
    return 'en';
  });

  const [desktopNotifPermission, setDesktopNotifPermission] = useState<NotificationPermission | 'unsupported'>('default');

  useEffect(() => {
    if (typeof window !== 'undefined' && 'Notification' in window) {
      setDesktopNotifPermission(Notification.permission);
    } else {
      setDesktopNotifPermission('unsupported');
    }
  }, []);

  const setLanguage = (lang: AppLanguage) => {
    setLanguageState(lang);
    localStorage.setItem('whatsup_app_lang', lang);
  };

  const t = (key: string): string => {
    const dict = TRANSLATIONS[language] || TRANSLATIONS.en;
    if (dict[key]) return dict[key];
    if (TRANSLATIONS.en[key]) return TRANSLATIONS.en[key];
    return key;
  };

  const requestDesktopNotifs = async (): Promise<boolean> => {
    if (typeof window !== 'undefined' && 'Notification' in window) {
      try {
        const perm = await Notification.requestPermission();
        setDesktopNotifPermission(perm);
        if (perm === 'granted') {
          try {
            new Notification("What's Up Chat 🔔", {
              body: "Desktop Pop-up Notifications Enabled! Alerts will now appear outside the app.",
              icon: "https://api.dicebear.com/7.x/bottts/svg?seed=WhatsUpChat"
            });
          } catch (e) {
            console.warn(e);
          }
          return true;
        }
      } catch (err) {
        console.error("Error requesting notification permission:", err);
      }
    }
    return false;
  };

  const showNotification = (title: string, message: string, type: 'info' | 'success' | 'warning' | 'error' = 'info') => {
    // Outside Desktop System Notification ONLY
    if (typeof window !== 'undefined' && 'Notification' in window && Notification.permission === 'granted') {
      try {
        const notif = new Notification(title, {
          body: message,
          icon: 'https://api.dicebear.com/7.x/bottts/svg?seed=WhatsUpApp',
          tag: 'whatsup-alert-' + Date.now(),
          requireInteraction: type === 'error' || type === 'warning',
        });
        notif.onclick = () => {
          window.focus();
        };
      } catch (e) {
        console.warn("Outside notification error:", e);
      }
    }
  };

  return (
    <AppContext.Provider
      value={{
        language,
        setLanguage,
        t,
        showNotification,
        requestDesktopNotifs,
        desktopNotifPermission,
      }}
    >
      {children}
    </AppContext.Provider>
  );
};

export const useApp = () => {
  const context = useContext(AppContext);
  if (!context) {
    throw new Error('useApp must be used within an AppProvider');
  }
  return context;
};
