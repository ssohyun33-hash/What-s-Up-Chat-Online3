const fs = require('fs');
let content = fs.readFileSync('src/components/MainLayout.tsx', 'utf8');

// Add import
if (!content.includes('FeedbackHubModal')) {
  content = content.replace(
    "import { UserProfileDrawer } from './UserProfileDrawer';",
    "import { UserProfileDrawer } from './UserProfileDrawer';\nimport { FeedbackHubModal } from './FeedbackHubModal';"
  );
}

// Add state
if (!content.includes('isFeedbackOpen')) {
  content = content.replace(
    "const [isSettingsOpen, setIsSettingsOpen] = useState(false);",
    "const [isSettingsOpen, setIsSettingsOpen] = useState(false);\n  const [isFeedbackOpen, setIsFeedbackOpen] = useState(false);"
  );
}

// Pass prop to Sidebar
content = content.replace(
  "onOpenSettings={() => setIsSettingsOpen(true)}",
  "onOpenSettings={() => setIsSettingsOpen(true)}\n          onOpenFeedback={() => setIsFeedbackOpen(true)}"
);

// Add Modal component
content = content.replace(
  "{isSettingsOpen && (",
  `<FeedbackHubModal
        isOpen={isFeedbackOpen}
        onClose={() => setIsFeedbackOpen(false)}
        isLight={theme === 'light'}
      />
      {isSettingsOpen && (`
);

fs.writeFileSync('src/components/MainLayout.tsx', content);
console.log('patched');
