const fs = require('fs');
let content = fs.readFileSync('src/components/UserProfileDrawer.tsx', 'utf8');

// Add edit mode state
content = content.replace(
  "  const [isFriendRequestSent, setIsFriendRequestSent] = React.useState(false);",
  "  const [isFriendRequestSent, setIsFriendRequestSent] = React.useState(false);\n  const [isEditMode, setIsEditMode] = React.useState(false);\n  const [editPhotoUrl, setEditPhotoUrl] = React.useState('');\n  const [editBio, setEditBio] = React.useState('');\n  const [editAppColor, setEditAppColor] = React.useState('');\n  const [editEmbedCode, setEditEmbedCode] = React.useState('');"
);

// Add init effect
content = content.replace(
  "  React.useEffect(() => {",
  "  React.useEffect(() => {\n    if (user) {\n      setEditPhotoUrl(user.photo_url || '');\n      setEditBio(user.bio || '');\n      setEditAppColor(user.app_color || 'emerald');\n      setEditEmbedCode(user.embed_code || '');\n    }\n  }, [user]);\n\n  React.useEffect(() => {"
);

// Add save handler and imports
content = content.replace(
  "import { addDoc, collection, doc, setDoc, serverTimestamp } from 'firebase/firestore';",
  "import { addDoc, collection, doc, setDoc, updateDoc, serverTimestamp } from 'firebase/firestore';\nimport { Settings2, Save } from 'lucide-react';"
);

const saveHandler = `
  const handleSaveProfile = async () => {
    if (!currentUser || !user) return;
    try {
      await updateDoc(doc(db, 'users', currentUser.uid), {
        photo_url: editPhotoUrl,
        bio: editBio,
        app_color: editAppColor,
        embed_code: editEmbedCode
      });
      showNotification('Success', 'Profile updated successfully!', 'success');
      setIsEditMode(false);
    } catch (e) {
      console.error(e);
      showNotification('Error', 'Failed to update profile.', 'error');
    }
  };
`;
content = content.replace(
  "  const handleStartDM = async () => {",
  saveHandler + "\n  const handleStartDM = async () => {"
);

// Update Header
content = content.replace(
  '<span className="font-semibold text-sm tracking-wide uppercase text-emerald-500">User Details</span>',
  `          <span className="font-semibold text-sm tracking-wide uppercase text-emerald-500">{isEditMode ? 'Edit Profile' : 'User Details'}</span>`
);

// Update Action Buttons
content = content.replace(
  "          {currentUser?.uid !== user.uid && (",
  `          {currentUser?.uid === user.uid && !isEditMode && (
            <button
              onClick={() => setIsEditMode(true)}
              className={cn(
                "w-full py-3 px-4 font-medium rounded-xl transition-all flex items-center justify-center gap-2 border",
                isLight ? "bg-slate-100 border-slate-300 hover:bg-slate-200" : "bg-[#202C33] border-slate-700 hover:bg-[#2A3942]"
              )}
            >
              <Settings2 className="w-5 h-5" />
              Edit Profile
            </button>
          )}

          {currentUser?.uid === user.uid && isEditMode && (
            <button
              onClick={handleSaveProfile}
              className="w-full py-3 px-4 bg-[#00A884] hover:bg-[#008f6f] text-white font-medium rounded-xl transition-all flex items-center justify-center gap-2 shadow-sm"
            >
              <Save className="w-5 h-5" />
              Save Changes
            </button>
          )}

          {currentUser?.uid !== user.uid && (`
);

// Update Content Block
const userCardRegex = /\{\/\* User Card \*\/\}([\s\S]*?)<p className=\{cn\("text-sm px-4 py-2 rounded-xl border w-full text-left italic"[\s\S]*?<\/p>\n        <\/div>/;

const userCardReplacement = `{/* User Card */}
        <div className="p-6 flex flex-col items-center text-center border-b border-slate-800/40 space-y-3 overflow-y-auto no-scrollbar">
          <div className="relative group">
            <img src={isEditMode ? editPhotoUrl : user.photo_url} alt="" className="w-24 h-24 rounded-full shadow-lg border-2 border-emerald-500 object-cover" />
            <div className="absolute bottom-1 right-1 w-4 h-4 bg-emerald-500 border-2 border-[#111B21] rounded-full"></div>
          </div>
          <div>
            <h3 className="text-xl font-bold flex items-center justify-center gap-2">
              {user.display_name}
              {user.role === 'admin' && (
                <span className="px-2 py-0.5 text-[10px] font-bold rounded bg-amber-500/20 text-amber-400 uppercase">Admin</span>
              )}
            </h3>
            <p className={cn("text-xs mt-0.5", isLight ? "text-slate-500" : "text-slate-400")}>{user.email}</p>
          </div>

          {!isEditMode && user.permanent_id && (
            <div className="mt-2 p-3 rounded-lg bg-emerald-500/10 border border-emerald-500/30 w-full flex flex-col items-center gap-2">
              <p className="text-[10px] font-bold text-emerald-400 uppercase tracking-wider">User ID</p>
              <p className="font-mono text-lg font-bold tracking-[0.2em] text-emerald-300">{user.permanent_id}</p>
              <div className="w-28 h-28 bg-white p-1.5 rounded-xl shadow-inner my-1">
                <img src={\`https://api.qrserver.com/v1/create-qr-code/?size=100x100&data=\${user.permanent_id}\`} alt="QR Code" className="w-full h-full" />
              </div>
            </div>
          )}

          {!isEditMode && (
            <>
              <p className={cn("text-sm px-4 py-2 rounded-xl border w-full text-left italic", isLight ? "bg-slate-50 border-slate-200 text-slate-600" : "bg-[#1E293B] border-slate-800 text-slate-300")}>
                "{user.bio || 'No bio provided.'}"
              </p>
              
              {user.embed_code && (
                <div className="w-full mt-4 rounded-xl overflow-hidden border border-slate-700/50" dangerouslySetInnerHTML={{ __html: user.embed_code }} />
              )}
            </>
          )}

          {isEditMode && (
            <div className="w-full space-y-4 text-left mt-4">
              <div>
                <label className="text-xs font-bold text-emerald-500 mb-1 block">Profile Picture URL</label>
                <input 
                  type="text" 
                  value={editPhotoUrl}
                  onChange={e => setEditPhotoUrl(e.target.value)}
                  className={cn("w-full px-3 py-2 rounded-lg border text-sm", isLight ? "bg-white border-slate-300" : "bg-[#0F172A] border-slate-700")}
                  placeholder="https://..."
                />
              </div>
              <div>
                <label className="text-xs font-bold text-emerald-500 mb-1 block">Bio</label>
                <textarea 
                  value={editBio}
                  onChange={e => setEditBio(e.target.value)}
                  className={cn("w-full px-3 py-2 rounded-lg border text-sm min-h-[80px]", isLight ? "bg-white border-slate-300" : "bg-[#0F172A] border-slate-700")}
                  placeholder="Tell us about yourself..."
                />
              </div>
              <div>
                <label className="text-xs font-bold text-emerald-500 mb-1 block">App Accent Color</label>
                <select 
                  value={editAppColor}
                  onChange={e => setEditAppColor(e.target.value)}
                  className={cn("w-full px-3 py-2 rounded-lg border text-sm", isLight ? "bg-white border-slate-300" : "bg-[#0F172A] border-slate-700")}
                >
                  <option value="emerald">Emerald (Default)</option>
                  <option value="blue">Blue</option>
                  <option value="red">Red</option>
                  <option value="purple">Purple</option>
                  <option value="amber">Amber</option>
                  <option value="pink">Pink</option>
                  <option value="yellow">Yellow</option>
                </select>
              </div>
              <div>
                <label className="text-xs font-bold text-emerald-500 mb-1 block">Embed Code (Spotify/YouTube/Widget)</label>
                <textarea 
                  value={editEmbedCode}
                  onChange={e => setEditEmbedCode(e.target.value)}
                  className={cn("w-full px-3 py-2 rounded-lg border text-sm font-mono text-[10px] min-h-[80px]", isLight ? "bg-white border-slate-300" : "bg-[#0F172A] border-slate-700")}
                  placeholder="<iframe src='...' />"
                />
              </div>
            </div>
          )}
        </div>`;

content = content.replace(userCardRegex, userCardReplacement);

fs.writeFileSync('src/components/UserProfileDrawer.tsx', content);
console.log('patched');
