import React, { useState } from 'react';
import { useApp } from '../context/AppContext';
import { LANGUAGES, AppLanguage } from '../lib/i18n';
import { Globe, ChevronDown, Check } from 'lucide-react';

interface LanguageSelectorProps {
  compact?: boolean;
}

export const LanguageSelector: React.FC<LanguageSelectorProps> = ({ compact = false }) => {
  const { language, setLanguage, t } = useApp();
  const [isOpen, setIsOpen] = useState(false);

  const currentLang = LANGUAGES.find((l) => l.code === language) || LANGUAGES[0];

  return (
    <div className="relative inline-block text-left z-30 flex-shrink-0">
      <button
        type="button"
        onClick={() => setIsOpen(!isOpen)}
        className={`flex items-center gap-1 rounded-xl border transition-all active:scale-95 shadow-xs whitespace-nowrap flex-shrink-0 ${
          compact
            ? 'px-2 py-1 bg-slate-800/80 hover:bg-slate-700/90 text-slate-200 border-slate-700/80 text-xs font-bold'
            : 'px-3 py-1.5 bg-emerald-500/10 hover:bg-emerald-500/20 text-emerald-300 border-emerald-500/30 text-xs font-bold'
        }`}
        title={t('app_language')}
      >
        {!compact && <Globe className="w-3.5 h-3.5 text-emerald-400 flex-shrink-0" />}
        <span className="text-sm flex-shrink-0 leading-none">{currentLang.flag}</span>
        <span className="font-bold whitespace-nowrap text-xs">
          {compact ? currentLang.code.toUpperCase() : currentLang.nativeName}
        </span>
        <ChevronDown className={`w-3 h-3 text-slate-400 flex-shrink-0 transition-transform duration-200 ${isOpen ? 'rotate-180' : ''}`} />
      </button>

      {isOpen && (
        <>
          <div className="fixed inset-0 z-40" onClick={() => setIsOpen(false)} />
          <div className="absolute right-0 mt-2 w-48 rounded-2xl bg-[#0F172A] border border-emerald-500/30 shadow-2xl z-50 p-1.5 space-y-0.5 animate-in fade-in zoom-in-95 duration-150">
            <div className="px-3 py-1.5 text-[10px] font-bold uppercase tracking-wider text-emerald-400 flex items-center justify-between border-b border-slate-800">
              <span className="flex items-center gap-1">
                <Globe className="w-3 h-3" /> {t('app_language')}
              </span>
            </div>
            {LANGUAGES.map((lang) => {
              const isSelected = lang.code === language;
              return (
                <button
                  key={lang.code}
                  type="button"
                  onClick={() => {
                    setLanguage(lang.code as AppLanguage);
                    setIsOpen(false);
                  }}
                  className={`w-full flex items-center justify-between px-3 py-2 rounded-xl text-xs font-semibold transition-all ${
                    isSelected
                      ? 'bg-emerald-500/20 text-emerald-300 font-bold border border-emerald-500/30'
                      : 'text-slate-300 hover:bg-slate-800 hover:text-white'
                  }`}
                >
                  <div className="flex items-center gap-2">
                    <span className="text-base">{lang.flag}</span>
                    <span>{lang.nativeName}</span>
                  </div>
                  {isSelected && <Check className="w-3.5 h-3.5 text-emerald-400" />}
                </button>
              );
            })}
          </div>
        </>
      )}
    </div>
  );
};
