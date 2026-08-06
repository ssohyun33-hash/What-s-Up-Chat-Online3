const fs = require('fs');
let content = fs.readFileSync('src/components/Sidebar.tsx', 'utf8');

content = content.replace(
  "  onOpenSettings: () => void;",
  "  onOpenSettings: () => void;\n  onOpenFeedback: () => void;"
);

content = content.replace(
  "  onOpenSettings,",
  "  onOpenSettings,\n  onOpenFeedback,"
);

// Add the Feedback button right below the Emoticons button
content = content.replace(
  `            <button
              onClick={onOpenEmoticons}
              className={cn("p-1.5 flex-1 rounded-lg transition-colors flex flex-col items-center gap-1 border", isLight ? "hover:bg-slate-200 border-slate-300" : "hover:bg-[#202C33] border-slate-700")}
              title={t('emoticon_market')}
            >
              <ShoppingBag className="w-4 h-4" />
            </button>`,
  `            <button
              onClick={onOpenEmoticons}
              className={cn("p-1.5 flex-1 rounded-lg transition-colors flex flex-col items-center gap-1 border", isLight ? "hover:bg-slate-200 border-slate-300" : "hover:bg-[#202C33] border-slate-700")}
              title={t('emoticon_market')}
            >
              <ShoppingBag className="w-4 h-4" />
            </button>
            <button
              onClick={onOpenFeedback}
              className={cn("p-1.5 flex-1 rounded-lg transition-colors flex flex-col items-center gap-1 border", isLight ? "hover:bg-slate-200 border-slate-300" : "hover:bg-[#202C33] border-slate-700")}
              title="Feedback Hub"
            >
              <MessageSquare className="w-4 h-4 text-emerald-500" />
            </button>`
);

fs.writeFileSync('src/components/Sidebar.tsx', content);
console.log('patched');
