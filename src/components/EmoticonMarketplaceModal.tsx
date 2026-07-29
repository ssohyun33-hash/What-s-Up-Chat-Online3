import React, { useState, useEffect } from 'react';
import { useAuth } from '../store/auth';
import { X, Smile, Plus, ShoppingBag, Sparkles, Check } from 'lucide-react';
import { cn } from '../lib/utils';
import { collection, query, onSnapshot, addDoc, doc, updateDoc, serverTimestamp } from 'firebase/firestore';
import { db } from '../lib/firebase';
import { EmoticonItem } from '../types';

interface EmoticonMarketplaceModalProps {
  isOpen: boolean;
  onClose: () => void;
  isLight: boolean;
}

export function EmoticonMarketplaceModal({ isOpen, onClose, isLight }: EmoticonMarketplaceModalProps) {
  const { profile, updateProfileData } = useAuth();
  const [emoticons, setEmoticons] = useState<EmoticonItem[]>([]);
  const [showUpload, setShowUpload] = useState(false);
  const [title, setTitle] = useState('');
  const [price, setPrice] = useState('50');
  const [imageUrl, setImageUrl] = useState('');
  const [extraUrls, setExtraUrls] = useState<string[]>([]);
  const [msg, setMsg] = useState('');

  const handleAddStickerField = () => {
    setExtraUrls([...extraUrls, '']);
  };

  const handleExtraUrlChange = (index: number, val: string) => {
    const updated = [...extraUrls];
    updated[index] = val;
    setExtraUrls(updated);
  };

  useEffect(() => {
    if (!isOpen) return;
    const q = query(collection(db, 'emoticons'));
    const unsub = onSnapshot(q, (snapshot) => {
      const items: EmoticonItem[] = [];
      snapshot.forEach((d) => items.push({ id: d.id, ...d.data() } as EmoticonItem));
      setEmoticons(items);
    }, (err) => {
      console.warn("Emoticons snapshot error caught:", err);
    });
    return unsub;
  }, [isOpen]);

  if (!isOpen || !profile) return null;

  const handleUpload = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim() || !imageUrl.trim()) return;

    try {
      const allStickers = [
        { name: `${title.trim()} 1`, url: imageUrl.trim() },
        ...extraUrls
          .filter((u) => u.trim().length > 0)
          .map((u, i) => ({ name: `${title.trim()} ${i + 2}`, url: u.trim() }))
      ];

      await addDoc(collection(db, 'emoticons'), {
        emoticon_id: Date.now().toString(),
        creator_uid: profile.uid,
        creator_email: profile.email,
        title: title.trim(),
        asset_url: imageUrl.trim(),
        is_transparent: true,
        format: 'png',
        price_in_gems: parseInt(price, 10) || 50,
        total_sales: 0,
        stickers: allStickers,
        created_at: serverTimestamp()
      });
      setMsg(`Sticker pack with ${allStickers.length} stickers published to Marketplace!`);
      setTitle('');
      setImageUrl('');
      setExtraUrls([]);
      setShowUpload(false);
    } catch (err: any) {
      setMsg(`Error: ${err.message}`);
    }
  };

  const defaultStickers = [
    { id: 'zen_lotus', emoticon_id: 'zen_lotus', title: 'Zen Lotus', price_in_gems: 20, price: 20, url: 'https://api.dicebear.com/7.x/bottts/svg?seed=Lotus', asset_url: 'https://api.dicebear.com/7.x/bottts/svg?seed=Lotus' },
    { id: 'emerald_wave', emoticon_id: 'emerald_wave', title: 'Emerald Wave', price_in_gems: 50, price: 50, url: 'https://api.dicebear.com/7.x/bottts/svg?seed=Wave', asset_url: 'https://api.dicebear.com/7.x/bottts/svg?seed=Wave' },
    { id: 'party_popper', emoticon_id: 'party_popper', title: 'Party Popper', price_in_gems: 30, price: 30, url: 'https://api.dicebear.com/7.x/bottts/svg?seed=Party', asset_url: 'https://api.dicebear.com/7.x/bottts/svg?seed=Party' },
    { id: 'cool_shades', emoticon_id: 'cool_shades', title: 'Cool Shades', price_in_gems: 40, price: 40, url: 'https://api.dicebear.com/7.x/bottts/svg?seed=Cool', asset_url: 'https://api.dicebear.com/7.x/bottts/svg?seed=Cool' },
  ];

  const handleBuy = async (item: any) => {
    const userGems = profile.gems_balance ?? 100;
    const itemPrice = item.price_in_gems ?? item.price ?? 50;
    const itemId = item.id || item.emoticon_id || (item.title ? `sticker_${item.title.toLowerCase().replace(/\s+/g, '_')}` : null);

    if (!itemId) {
      setMsg("Error: Invalid sticker item");
      return;
    }

    if (userGems < itemPrice && userGems !== 999999999999) {
      setMsg(`Not enough Gems! You need ${itemPrice} Gems.`);
      return;
    }

    try {
      const existingPurchased = (profile.purchased_emoticons || []).filter((id): id is string => Boolean(id) && typeof id === 'string');
      const updatedPurchased = existingPurchased.includes(itemId) ? existingPurchased : [...existingPurchased, itemId];

      if (userGems !== 999999999999) {
        await updateProfileData({
          gems_balance: userGems - itemPrice,
          purchased_emoticons: updatedPurchased
        });
      } else {
        await updateProfileData({
          purchased_emoticons: updatedPurchased
        });
      }

      if (item.id && !defaultStickers.some(ds => ds.id === item.id)) {
        await updateDoc(doc(db, 'emoticons', item.id), {
          total_sales: (item.total_sales || 0) + 1
        }).catch(() => {});
      }
      setMsg(`Purchased "${item.title || 'Sticker'}"! Added to your sticker picker.`);
    } catch (e: any) {
      setMsg(`Error purchasing: ${e.message}`);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm animate-in fade-in duration-200">
      <div className={cn(
        "w-full max-w-2xl rounded-2xl shadow-2xl border flex flex-col max-h-[90vh] overflow-hidden",
        isLight ? "bg-white border-slate-200 text-slate-900" : "bg-[#1E293B] border-slate-700 text-slate-100"
      )}>
        {/* Header */}
        <div className={cn("p-5 border-b flex items-center justify-between", isLight ? "border-slate-200" : "border-slate-700")}>
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-amber-500/10 flex items-center justify-center text-amber-400">
              <ShoppingBag className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-lg font-bold">Emoticon & Sticker Marketplace</h2>
              <p className={cn("text-xs", isLight ? "text-slate-500" : "text-slate-400")}>Create, buy & monetize custom stickers with Gems</p>
            </div>
          </div>
          <button onClick={onClose} className="p-2 rounded-full hover:bg-slate-700 text-slate-400">
            <X className="w-5 h-5" />
          </button>
        </div>

        {msg && (
          <div className="bg-emerald-500/20 border-b border-emerald-500/30 text-emerald-300 px-6 py-2.5 text-xs font-medium flex items-center gap-2">
            <Check className="w-4 h-4" />
            {msg}
          </div>
        )}

        <div className="p-6 flex-1 overflow-y-auto space-y-6">
          <div className="flex items-center justify-between">
            <div className="text-xs font-bold text-amber-400 uppercase tracking-wider flex items-center gap-1.5">
              <Sparkles className="w-4 h-4" /> Available Custom Stickers
            </div>
            <button
              onClick={() => setShowUpload(!showUpload)}
              className="px-3.5 py-1.5 bg-emerald-600 hover:bg-emerald-500 text-white rounded-xl text-xs font-bold transition-all flex items-center gap-1.5 shadow-sm"
            >
              <Plus className="w-4 h-4" /> Upload New Sticker
            </button>
          </div>

          {showUpload && (
            <form onSubmit={handleUpload} className="p-4 rounded-xl border border-slate-700 bg-[#0F172A] space-y-3">
              <div className="text-xs font-bold text-emerald-400 uppercase">Creator Upload Form (Sticker Pack)</div>
              <input
                type="text"
                placeholder="Sticker Pack Name (e.g. Happy Cats Pack)"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                className="w-full px-3.5 py-2 rounded-lg border border-slate-700 bg-[#1E293B] text-xs"
              />
              <input
                type="url"
                placeholder="Primary Sticker / Pack Cover Image URL"
                value={imageUrl}
                onChange={(e) => setImageUrl(e.target.value)}
                className="w-full px-3.5 py-2 rounded-lg border border-slate-700 bg-[#1E293B] text-xs"
              />

              {extraUrls.map((url, i) => (
                <div key={i} className="flex gap-2">
                  <input
                    type="url"
                    placeholder={`Sticker #${i + 2} Image URL`}
                    value={url}
                    onChange={(e) => handleExtraUrlChange(i, e.target.value)}
                    className="flex-1 px-3.5 py-2 rounded-lg border border-slate-700 bg-[#1E293B] text-xs"
                  />
                  <button
                    type="button"
                    onClick={() => setExtraUrls(extraUrls.filter((_, idx) => idx !== i))}
                    className="px-2.5 py-1 bg-red-600/30 text-red-400 rounded-lg text-xs font-bold hover:bg-red-600 hover:text-white"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>
              ))}

              <div className="flex items-center justify-between gap-3 pt-1">
                <button
                  type="button"
                  onClick={handleAddStickerField}
                  className="px-3 py-1.5 bg-slate-800 hover:bg-slate-700 text-emerald-400 border border-emerald-500/30 rounded-lg text-xs font-bold flex items-center gap-1"
                >
                  <Plus className="w-3.5 h-3.5" /> + Add Another Sticker Image
                </button>

                <div className="flex items-center gap-2">
                  <input
                    type="number"
                    placeholder="Price (Gems)"
                    value={price}
                    onChange={(e) => setPrice(e.target.value)}
                    className="w-28 px-3 py-1.5 rounded-lg border border-slate-700 bg-[#1E293B] text-xs"
                  />
                  <button type="submit" className="px-4 py-1.5 bg-emerald-600 hover:bg-emerald-500 text-white font-bold rounded-lg text-xs">
                    Publish Pack
                  </button>
                </div>
              </div>
            </form>
          )}

          {/* Grid */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
            {(emoticons.length > 0 ? emoticons : defaultStickers).map((st: any, idx: number) => {
              const isOwned = profile.purchased_emoticons?.includes(st.id || st.emoticon_id);
              return (
                <div key={idx} className="p-4 rounded-2xl border border-slate-700/60 bg-slate-800/40 flex flex-col items-center text-center space-y-2 hover:border-emerald-500/50 transition-all relative">
                  {st.stickers && (
                     <div className="absolute top-2 right-2 bg-emerald-500 text-white text-[8px] font-bold px-1.5 py-0.5 rounded">PACK</div>
                  )}
                  <img src={st.asset_url || st.url} alt="" className="w-16 h-16 object-contain" />
                  <div className="font-bold text-sm truncate w-full">{st.title}</div>
                  <div className="text-xs font-semibold text-amber-400">💎 {st.price_in_gems || st.price} Gems</div>
                  <button
                    onClick={() => handleBuy(st)}
                    disabled={isOwned}
                    className="w-full py-1.5 bg-emerald-600/20 hover:bg-emerald-600 text-emerald-400 hover:text-white disabled:bg-slate-700 disabled:text-slate-400 disabled:border-slate-600 rounded-lg text-xs font-bold transition-all border border-emerald-500/30"
                  >
                    {isOwned ? 'Owned' : 'Buy Pack'}
                  </button>
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
}
