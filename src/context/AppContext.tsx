import React, { createContext, useContext, useState, useEffect, ReactNode } from 'react';
import { AppLanguage, LANGUAGES, TRANSLATIONS } from '../lib/i18n';
import { X, CheckCircle, AlertTriangle, Info, Bell, Shield } from 'lucide-react';

export interface ToastMessage {
  id: string;
  title: string;
  message: string;
  type: 'info' | 'success' | 'warning' | 'error';
}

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

  const [toasts, setToasts] = useState<ToastMessage[]>([]);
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
    // 1. Outside Desktop System Notification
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

    // 2. Non-blocking In-App Toast Banner (Replaces modal alert)
    const toastId = 'toast_' + Date.now() + Math.random().toString(36).substring(2, 5);
    const newToast: ToastMessage = { id: toastId, title, message, type };
    
    setToasts((prev) => [newToast, ...prev.slice(0, 4)]);

    setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== toastId));
    }, 4500);
  };

  const removeToast = (id: string) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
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

      {/* Floating Outside-Style Toast Notification Container */}
      <div className="fixed top-4 right-4 z-[9999] max-w-sm w-full space-y-2 pointer-events-none px-2 sm:px-0">
        {toasts.map((toast) => (
          <div
            key={toast.id}
            className={`pointer-events-auto p-4 rounded-2xl shadow-2xl border flex items-start gap-3 backdrop-blur-md transition-all duration-300 animate-in slide-in-from-top-3 ${
              toast.type === 'error'
                ? 'bg-red-950/90 text-red-100 border-red-500/50 shadow-red-900/30'
                : toast.type === 'success'
                ? 'bg-emerald-950/90 text-emerald-100 border-emerald-500/50 shadow-emerald-900/30'
                : toast.type === 'warning'
                ? 'bg-amber-950/90 text-amber-100 border-amber-500/50 shadow-amber-900/30'
                : 'bg-slate-900/90 text-slate-100 border-emerald-500/40 shadow-slate-950/50'
            }`}
          >
            <div className="mt-0.5 flex-shrink-0">
              {toast.type === 'error' && <AlertTriangle className="w-5 h-5 text-red-400" />}
              {toast.type === 'success' && <CheckCircle className="w-5 h-5 text-emerald-400" />}
              {toast.type === 'warning' && <AlertTriangle className="w-5 h-5 text-amber-400" />}
              {toast.type === 'info' && <Info className="w-5 h-5 text-cyan-400" />}
            </div>
            <div className="flex-1 min-w-0 pr-1">
              <h5 className="font-bold text-xs uppercase tracking-wider opacity-90">{toast.title}</h5>
              <p className="text-xs mt-0.5 leading-relaxed font-medium opacity-95 whitespace-pre-wrap break-words">{toast.message}</p>
            </div>
            <button
              onClick={() => removeToast(toast.id)}
              className="text-slate-400 hover:text-white p-1 rounded-lg hover:bg-white/10 transition-colors flex-shrink-0"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        ))}
      </div>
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
