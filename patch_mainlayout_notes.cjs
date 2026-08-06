const fs = require('fs');
let content = fs.readFileSync('src/components/MainLayout.tsx', 'utf8');

// Add import
if (!content.includes('PatchNotesModal')) {
  content = content.replace(
    "import { FeedbackHubModal } from './FeedbackHubModal';",
    "import { FeedbackHubModal } from './FeedbackHubModal';\nimport { PatchNotesModal } from './PatchNotesModal';"
  );
}

// Add Component
content = content.replace(
  "return (",
  `return (
    <>
      <PatchNotesModal isLight={theme === 'light'} />`
);

content = content.replace(
  "  );\n}",
  "  );\n}\n"
);

// We need to properly wrap the return in <> </>. Wait, the return is already a single parent div `<div className={cn("flex h-screen overflow-hidden", ...`. I should just put PatchNotesModal right above or below the main div, or inside the wrapper `<AuthGuard>` in `App.tsx`?
// Better to put it inside the existing return ( ... ) just inside the main flex div.

content = fs.readFileSync('src/components/MainLayout.tsx', 'utf8');

if (!content.includes('<PatchNotesModal')) {
    content = content.replace(
      '<div className={cn("flex h-screen overflow-hidden"',
      '<div className={cn("flex h-screen overflow-hidden"}\n      <PatchNotesModal isLight={theme === \'light\'} />\n'
    );
    // wait the replace is wrong because of the backticks or regex
}

