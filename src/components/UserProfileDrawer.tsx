import React from 'react';
import { UserProfile } from '../types';
import { X, MessageSquare, UserPlus, Send, ShieldCheck, Sparkles } from 'lucide-react';
import { cn } from '../lib/utils';
import { useAuth } from '../store/auth';
import { useApp } from '../context/AppContext';
import { addDoc, collection, doc, setDoc, updateDoc, serverTimestamp } from 'firebase/firestore';
import { Settings2, Save } from 'lucide-react';
import { db } from '../lib/firebase';


interface UserProfileDrawerProps {
  user: UserProfile | null;
  isOpen: boolean;
  onClose: () => void;
  isLight: boolean;
  onOpenDM: (chatId: string, name: string, photo: string, email: string) => void;
}

export function UserProfileDrawer({ user, isOpen, onClose, isLight, onOpenDM }: UserProfileDrawerProps) {
  const { profile: currentUser } = useAuth();
  const { showNotification } = useApp();
  const [isFriend, setIsFriend] = React.useState(false);
  const [isFriendRequestSent, setIsFriendRequestSent] = React.useState(false);
  const [isEditMode, setIsEditMode] = React.useState(false);
  const [editPhotoUrl, setEditPhotoUrl] = React.useState('');
  const [editBio, setEditBio] = React.useState('');
  const [editAppColor, setEditAppColor] = React.useState('');
  const [editEmbedCode, setEditEmbedCode] = React.useState('');

  React.useEffect(() => {
    if (user) {
      setEditPhotoUrl(user.photo_url || '');
      setEditBio(user.bio || '');
      setEditAppColor(user.app_color || 'emerald');
      setEditEmbedCode(user.embed_code || '');
    }
  }, [user]);

  React.useEffect(() => {
    if (!currentUser || !user) return;
    const isAlreadyFriend = currentUser.friends?.includes(user.uid);
    setIsFriend(!!isAlreadyFriend);
  }, [currentUser, user]);

  if (!isOpen || !user) return null;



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

  const handleStartDM = async () => {
    if (!currentUser) return;
    // Chat ID is alphabetical combination of uids
    const chatId = currentUser.uid < user.uid ? `${currentUser.uid}_${user.uid}` : `${user.uid}_${currentUser.uid}`;
    
    const chatRef = doc(db, 'direct_chats', chatId);
    await setDoc(chatRef, {
      chat_id: chatId,
      participants: [currentUser.uid, user.uid],
      participant_data: {
        [currentUser.uid]: {
          name: currentUser.display_name,
          photo_url: currentUser.photo_url,
          email: currentUser.email
        },
        [user.uid]: {
          name: user.display_name,
          photo_url: user.photo_url,
          email: user.email
        }
      },
      last_updated: serverTimestamp()
    }, { merge: true });

    onOpenDM(chatId, user.display_name, user.photo_url, user.email);
    onClose();
  };

  const handleAddFriend = async () => {
    if (!currentUser) return;
    try {
      await addDoc(collection(db, 'friend_requests'), {
        request_id: `${currentUser.uid}_${user.uid}`,
        sender_uid: currentUser.uid,
        sender_email: currentUser.email,
        sender_name: currentUser.display_name,
        sender_photo_url: currentUser.photo_url,
        receiver_uid: user.uid,
        receiver_email: user.email,
        status: 'pending',
        updated_at: serverTimestamp()
      });
      setIsFriendRequestSent(true);
      showNotification('Friend Request', 'Friend request sent successfully!', 'success');
    } catch (e) {
      console.error(e);
      showNotification('Friend Request Error', 'Failed to send friend request.', 'error');
    }
  };


  return (
    <div className="fixed inset-0 z-50 flex justify-end bg-black/40 backdrop-blur-xs transition-opacity animate-in fade-in duration-200">
      <div className={cn(
        "w-full max-w-sm h-full shadow-2xl flex flex-col border-l animate-in slide-in-from-right duration-300",
        isLight ? "bg-white border-slate-200 text-slate-900" : "bg-[#111B21] border-slate-800 text-slate-100"
      )}>
        {/* Header */}
        <div className={cn("p-4 flex items-center justify-between border-b", isLight ? "border-slate-200" : "border-slate-800")}>
                    <span className="font-semibold text-sm tracking-wide uppercase text-emerald-500">{isEditMode ? 'Edit Profile' : 'User Details'}</span>
          <button onClick={onClose} className={cn("p-1.5 rounded-full", isLight ? "hover:bg-slate-100 text-slate-500" : "hover:bg-slate-800 text-slate-400")}>
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* User Card */}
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
                <img src={`https://api.qrserver.com/v1/create-qr-code/?size=100x100&data=${user.permanent_id}`} alt="QR Code" className="w-full h-full" />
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
        </div>

        {/* Action Buttons */}
        <div className="p-6 space-y-3 flex-1">
          {currentUser?.uid === user.uid && !isEditMode && (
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

          {currentUser?.uid !== user.uid && (
            <>
              <button
                onClick={handleStartDM}
                className="w-full py-3 px-4 bg-[#00A884] hover:bg-[#008f6f] text-white font-medium rounded-xl transition-all flex items-center justify-center gap-2 shadow-sm"
              >
                <MessageSquare className="w-5 h-5" />
                Direct Message
              </button>
              <button
                onClick={!isFriend ? handleAddFriend : undefined}
                disabled={isFriend || isFriendRequestSent}
                className={cn(
                  "w-full py-3 px-4 font-medium rounded-xl transition-all flex items-center justify-center gap-2 border disabled:opacity-50 disabled:cursor-not-allowed",
                  isLight ? "bg-slate-100 border-slate-300 hover:bg-slate-200" : "bg-[#202C33] border-slate-700 hover:bg-[#2A3942]",
                  isFriend && "bg-emerald-500/20 text-emerald-500 border-emerald-500/30"
                )}
              >
                <UserPlus className="w-5 h-5" />
                {isFriend ? 'Already Added' : isFriendRequestSent ? 'Request Sent' : 'Add Friend'}
              </button>
            </>
          )}

          <div className={cn("p-4 rounded-xl border mt-6 space-y-2", isLight ? "bg-emerald-50/50 border-emerald-200" : "bg-emerald-950/20 border-emerald-800/40")}>
            <div className="text-xs font-semibold text-emerald-500 uppercase tracking-wider flex items-center gap-1.5">
              <Sparkles className="w-4 h-4" /> Gem Tip Shortcut
            </div>
            <p className={cn("text-xs", isLight ? "text-slate-600" : "text-slate-400")}>
              Type <code className="bg-emerald-500/20 px-1.5 py-0.5 rounded text-emerald-400 font-bold">#cash 100 #{user.email}</code> in any chat room to transfer Gems!
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
