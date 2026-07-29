import React, { useState } from 'react';
import { useAuth } from '../store/auth';
import { useApp } from '../context/AppContext';
import { LANGUAGES, AppLanguage } from '../lib/i18n';
import { X, Sun, Moon, Shield, Bell, Globe, User, Sparkles, Check, Laptop } from 'lucide-react';
import { cn } from '../lib/utils';

interface SettingsModalProps {
  isOpen: boolean;
  onClose: () => void;
  isLight: boolean;
}

export function SettingsModal({ isOpen, onClose, isLight }: SettingsModalProps) {
  const { profile, updateProfileData } = useAuth();
  const { language, setLanguage, requestDesktopNotifs, desktopNotifPermission, showNotification, t } = useApp();
  const [displayName, setDisplayName] = useState(profile?.display_name || '');
  const [bio, setBio] = useState(profile?.bio || '');
  const [saved, setSaved] = useState(false);

  if (!isOpen || !profile) return null;

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    await updateProfileData({
      display_name: displayName.trim() || profile.display_name,
      bio: bio.trim(),
    });
    setSaved(true);
    setTimeout(() => setSaved(false), 2000);
  };

  const toggleTheme = (theme: 'dark' | 'light') => {
    updateProfileData({ theme_preference: theme });
  };

  const handleEnableDesktopNotifs = async () => {
    const success = await requestDesktopNotifs();
    if (success) {
      showNotification("Desktop Notifications Enabled 🔔", "System pop-up notifications will now appear outside the app on your desktop!", "success");
    } else {
      showNotification("Desktop Notifications Notice", "System notifications are disabled or unsupported in this browser environment.", "warning");
    }
  };


  const languages = [
    { code: 'auto', name: 'Auto-Detect' },
    { code: 'English', name: 'English (US)' },
    { code: 'Spanish', name: 'Spanish (Español)' },
    { code: 'Korean', name: 'Korean (한국어)' },
    { code: 'Japanese', name: 'Japanese (日本語)' },
    { code: 'French', name: 'French (Français)' },
    { code: 'German', name: 'German (Deutsch)' },
  ];

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm animate-in fade-in duration-200">
      <div className={cn(
        "w-full max-w-xl rounded-2xl shadow-2xl border flex flex-col max-h-[90vh] overflow-hidden",
        isLight ? "bg-white border-slate-200 text-slate-900" : "bg-[#1E293B] border-slate-700 text-slate-100"
      )}>
        {/* Header */}
        <div className={cn("p-5 border-b flex items-center justify-between", isLight ? "border-slate-200" : "border-slate-700/80")}>
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-emerald-500/10 flex items-center justify-center text-[#25D366]">
              <User className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-lg font-bold">Application Settings</h2>
              <p className={cn("text-xs", isLight ? "text-slate-500" : "text-slate-400")}>Customize your profile and chat preferences</p>
            </div>
          </div>
          <button onClick={onClose} className={cn("p-2 rounded-full transition-colors", isLight ? "hover:bg-slate-100 text-slate-500" : "hover:bg-slate-700 text-slate-400")}>
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Content */}
        <div className="flex-1 overflow-y-auto p-6 space-y-6">
          {/* Gems Balance Banner */}
          <div className="bg-gradient-to-r from-amber-500/10 via-emerald-500/10 to-teal-500/10 border border-emerald-500/30 rounded-2xl p-4 flex items-center justify-between">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-full bg-amber-500/20 flex items-center justify-center text-amber-400 font-bold text-xl">
                💎
              </div>
              <div>
                <div className="text-xs text-amber-500 font-semibold uppercase tracking-wider">Your Gem Balance</div>
                <div className="text-xl font-bold text-amber-400">
                  {profile.gems_balance === 999999999999 ? 'Infinite 💎' : `${(profile.gems_balance ?? 100).toLocaleString()} Gems`}
                </div>
              </div>
            </div>
            <div className="text-xs px-3 py-1 rounded-full bg-emerald-500/20 text-emerald-400 font-medium">
              {(profile.role || 'user').toUpperCase()}
            </div>
          </div>

          {/* Profile Edit */}
          <form onSubmit={handleSaveProfile} className="space-y-4">
            <div className="font-semibold text-sm tracking-wider uppercase text-emerald-500">USER PROFILE</div>
            <div>
              <label className={cn("block text-xs font-medium mb-1.5", isLight ? "text-slate-600" : "text-slate-300")}>Display Name</label>
              <input
                type="text"
                value={displayName}
                onChange={(e) => setDisplayName(e.target.value)}
                className={cn(
                  "w-full px-3.5 py-2.5 rounded-xl border text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500/50",
                  isLight ? "bg-slate-50 border-slate-300" : "bg-[#0F172A] border-slate-700"
                )}
              />
            </div>
            <div>
              <label className={cn("block text-xs font-medium mb-1.5", isLight ? "text-slate-600" : "text-slate-300")}>Bio</label>
              <textarea
                value={bio}
                onChange={(e) => setBio(e.target.value)}
                rows={2}
                className={cn(
                  "w-full px-3.5 py-2.5 rounded-xl border text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500/50 resize-none",
                  isLight ? "bg-slate-50 border-slate-300" : "bg-[#0F172A] border-slate-700"
                )}
              />
            </div>
            <button
              type="submit"
              className="px-4 py-2 bg-emerald-600 hover:bg-emerald-500 text-white rounded-xl text-sm font-medium transition-colors flex items-center gap-2"
            >
              {saved ? <Check className="w-4 h-4 text-white" /> : null}
              {saved ? 'Saved!' : 'Save Profile'}
            </button>
          </form>

          {/* Visual Theme */}
          <div className="space-y-3 pt-2 border-t border-slate-700/40">
            <div className="font-semibold text-sm tracking-wider uppercase text-emerald-500 flex items-center gap-2">
              <Sun className="w-4 h-4" /> Visual Theme
            </div>
            <div className="grid grid-cols-2 gap-3">
              <button
                type="button"
                onClick={() => toggleTheme('dark')}
                className={cn(
                  "p-4 rounded-xl border flex items-center gap-3 transition-all",
                  profile.theme_preference === 'dark'
                    ? "border-[#25D366] bg-emerald-500/10 text-emerald-400 font-semibold"
                    : (isLight ? "border-slate-200 bg-slate-50 text-slate-600" : "border-slate-700 bg-[#0F172A] text-slate-400")
                )}
              >
                <Moon className="w-5 h-5 text-emerald-400" />
                <span>Dark Mode (Slate)</span>
              </button>
              <button
                type="button"
                onClick={() => toggleTheme('light')}
                className={cn(
                  "p-4 rounded-xl border flex items-center gap-3 transition-all",
                  profile.theme_preference === 'light'
                    ? "border-[#25D366] bg-emerald-500/10 text-emerald-600 font-semibold"
                    : (isLight ? "border-slate-200 bg-slate-50 text-slate-600" : "border-slate-700 bg-[#0F172A] text-slate-400")
                )}
              >
                <Sun className="w-5 h-5 text-amber-500" />
                <span>Light Mode (Off-White)</span>
              </button>
            </div>
          </div>

          {/* Safety Engine */}
          <div className="space-y-3 pt-2 border-t border-slate-700/40">
            <div className="font-semibold text-sm tracking-wider uppercase text-emerald-500 flex items-center gap-2">
              <Shield className="w-4 h-4" /> Real-Time Safety & Protection
            </div>
            <div className="flex items-center justify-between p-3 rounded-xl border border-slate-700/40 bg-slate-500/5">
              <div>
                <div className="text-sm font-medium">Real-Time Protection Engine</div>
                <div className={cn("text-xs", isLight ? "text-slate-500" : "text-slate-400")}>AI inspection for uploaded files, images & links</div>
              </div>
              <input
                type="checkbox"
                checked={profile.real_time_protection_enabled}
                onChange={(e) => updateProfileData({ real_time_protection_enabled: e.target.checked })}
                className="w-5 h-5 accent-emerald-500 rounded cursor-pointer"
              />
            </div>
            <div className="flex items-center justify-between p-3 rounded-xl border border-slate-700/40 bg-slate-500/5">
              <div>
                <div className="text-sm font-medium">Global Announcements</div>
                <div className={cn("text-xs", isLight ? "text-slate-500" : "text-slate-400")}>Receive real-time admin broadcast banners</div>
              </div>
              <input
                type="checkbox"
                checked={profile.global_announcements_enabled}
                onChange={(e) => updateProfileData({ global_announcements_enabled: e.target.checked })}
                className="w-5 h-5 accent-emerald-500 rounded cursor-pointer"
              />
            </div>
          </div>

          {/* App Language & Outside Notifications */}
          <div className="space-y-4 pt-2 border-t border-slate-700/40">
            <div className="font-semibold text-sm tracking-wider uppercase text-emerald-500 flex items-center gap-2">
              <Globe className="w-4 h-4" /> {t('app_language')}
            </div>
            <div>
              <label className={cn("block text-xs font-medium mb-1.5", isLight ? "text-slate-600" : "text-slate-300")}>Select App Language (앱 인터페이스 언어)</label>
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                {LANGUAGES.map((lang) => {
                  const isSelected = lang.code === language;
                  return (
                    <button
                      key={lang.code}
                      type="button"
                      onClick={() => setLanguage(lang.code as AppLanguage)}
                      className={`p-3 rounded-xl border flex items-center gap-2 text-xs font-bold transition-all ${
                        isSelected
                          ? 'bg-emerald-500/20 text-emerald-400 border-emerald-500/50 shadow-md ring-1 ring-emerald-500/30'
                          : isLight
                          ? 'bg-slate-50 border-slate-200 text-slate-700 hover:bg-slate-100'
                          : 'bg-[#0F172A] border-slate-700 text-slate-300 hover:bg-slate-800'
                      }`}
                    >
                      <span className="text-lg">{lang.flag}</span>
                      <span>{lang.nativeName}</span>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Outside Desktop Pop-up Notifications */}
            <div className="p-4 rounded-2xl border border-cyan-500/30 bg-cyan-500/10 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3">
              <div className="flex items-start gap-3">
                <Laptop className="w-5 h-5 text-cyan-400 mt-0.5 flex-shrink-0" />
                <div>
                  <h4 className="text-sm font-bold text-cyan-200">{t('outside_notifications')}</h4>
                  <p className="text-xs text-cyan-300/80 mt-0.5 leading-relaxed">
                    System pop-up alerts will appear OUTSIDE the app window on your computer/device desktop!
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={handleEnableDesktopNotifs}
                className="px-3.5 py-2 rounded-xl bg-cyan-500 hover:bg-cyan-400 text-slate-950 font-extrabold text-xs flex items-center gap-1.5 transition-all shadow-md active:scale-95 flex-shrink-0"
              >
                <Bell className="w-4 h-4" />
                <span>{desktopNotifPermission === 'granted' ? 'Active Outside' : 'Enable Pop-ups'}</span>
              </button>
            </div>
          </div>

          {/* Privacy Policy */}
          <div className="space-y-3 pt-2 border-t border-slate-700/40">
            <div className="font-semibold text-sm tracking-wider uppercase text-emerald-500 flex items-center gap-2">
              <Shield className="w-4 h-4" /> 개인정보 관련 수집 (Privacy Data Collection)
            </div>
            <div className={cn("text-xs p-4 rounded-xl border leading-relaxed space-y-2", isLight ? "bg-slate-50 border-slate-200 text-slate-600" : "bg-[#0F172A] border-slate-700 text-slate-400")}>
              <p>By using this application, you agree to our privacy data collection policies. We prioritize your security and safety.</p>
              <p>In the event of an emergency or an unsafe situation being reported (such as bullying, abuse, or dangerous behavior), authorized administrators have the right to inspect chat logs within the reported room to take appropriate action.</p>
              <p>Under normal circumstances, administrators cannot and do not read your private conversations. This safety mechanism is only triggered during emergencies or when a report is filed by a user. We utilize advanced Gemini Flash Lite deep thinking models to double-check everything and ensure accurate handling of such serious situations.</p>
            </div>
          </div>
          
        </div>
      </div>
    </div>
  );
}
