import React, { useState, useEffect, useRef } from 'react';
import { collection, doc, addDoc, updateDoc, onSnapshot, query, where, serverTimestamp } from 'firebase/firestore';
import { db } from '../lib/firebase';
import { UserProfile } from '../types';
import { useApp } from '../context/AppContext';
import { Phone, PhoneOff, Video, VideoOff, Mic, MicOff, Volume2, VolumeX, Shield, Sparkles, Bell, X, User } from 'lucide-react';
import { cn } from '../lib/utils';

export interface CallData {
  id?: string;
  caller_uid: string;
  caller_name: string;
  caller_photo: string;
  receiver_uid: string; // user uid or chat id
  receiver_name?: string;
  chat_type: 'direct' | 'group';
  type: 'voice' | 'video';
  status: 'calling' | 'connected' | 'declined' | 'ended';
  created_at?: any;
}

interface CallManagerProps {
  profile: UserProfile | null;
  activeCall: CallData | null;
  incomingCall: CallData | null;
  onEndCall: () => void;
  onAcceptCall: (call: CallData) => void;
  onDeclineCall: (call: CallData) => void;
}

// Synthesize soft ringing chime using Web Audio API
class RingtoneService {
  private ctx: AudioContext | null = null;
  private intervalId: any = null;

  startRingtone() {
    this.stopRingtone();
    try {
      const AudioCtx = window.AudioContext || (window as any).webkitAudioContext;
      if (!AudioCtx) return;
      this.ctx = new AudioCtx();

      const playChime = () => {
        if (!this.ctx || this.ctx.state === 'closed') return;
        
        const now = this.ctx.currentTime;
        const osc1 = this.ctx.createOscillator();
        const osc2 = this.ctx.createOscillator();
        const gain = this.ctx.createGain();

        osc1.type = 'sine';
        osc2.type = 'sine';
        osc1.frequency.setValueAtTime(440, now); // A4
        osc2.frequency.setValueAtTime(880, now); // A5

        gain.gain.setValueAtTime(0.15, now);
        gain.gain.exponentialRampToValueAtTime(0.001, now + 1.2);

        osc1.connect(gain);
        osc2.connect(gain);
        gain.connect(this.ctx.destination);

        osc1.start(now);
        osc2.start(now);
        osc1.stop(now + 1.2);
        osc2.stop(now + 1.2);
      };

      playChime();
      this.intervalId = setInterval(playChime, 2000);
    } catch (e) {
      console.warn("AudioContext error:", e);
    }
  }

  stopRingtone() {
    if (this.intervalId) {
      clearInterval(this.intervalId);
      this.intervalId = null;
    }
    if (this.ctx) {
      this.ctx.close().catch(() => {});
      this.ctx = null;
    }
  }
}

const ringtone = new RingtoneService();

export const CallManager: React.FC<CallManagerProps> = ({
  profile,
  activeCall,
  incomingCall,
  onEndCall,
  onAcceptCall,
  onDeclineCall,
}) => {
  const { t } = useApp();
  const [isMuted, setIsMuted] = useState(false);
  const [isVideoOff, setIsVideoOff] = useState(false);
  const [isSpeakerOn, setIsSpeakerOn] = useState(true);
  const [callDuration, setCallDuration] = useState(0);

  const localVideoRef = useRef<HTMLVideoElement | null>(null);
  const remoteVideoRef = useRef<HTMLVideoElement | null>(null);
  const localStreamRef = useRef<MediaStream | null>(null);

  // Sound effect when incoming call
  useEffect(() => {
    if (incomingCall && incomingCall.status === 'calling') {
      ringtone.startRingtone();
    } else {
      ringtone.stopRingtone();
    }
    return () => ringtone.stopRingtone();
  }, [incomingCall]);

  // Handle active call duration timer
  useEffect(() => {
    let timer: any = null;
    if (activeCall && activeCall.status === 'connected') {
      setCallDuration(0);
      timer = setInterval(() => {
        setCallDuration((prev) => prev + 1);
      }, 1000);
    } else {
      setCallDuration(0);
    }
    return () => {
      if (timer) clearInterval(timer);
    };
  }, [activeCall]);

  // Setup media streams (Camera / Microphone)
  useEffect(() => {
    if (activeCall && (activeCall.status === 'connected' || activeCall.status === 'calling')) {
      const isVideoCall = activeCall.type === 'video';

      navigator.mediaDevices
        ?.getUserMedia({
          audio: true,
          video: isVideoCall ? { width: { ideal: 1280 }, height: { ideal: 720 }, facingMode: 'user' } : false,
        })
        .then((stream) => {
          localStreamRef.current = stream;
          if (localVideoRef.current) {
            localVideoRef.current.srcObject = stream;
            localVideoRef.current.play().catch(() => {});
          }
          if (remoteVideoRef.current && isVideoCall) {
            // For live preview in this single app instance, attach same or mirror stream
            remoteVideoRef.current.srcObject = stream;
            remoteVideoRef.current.play().catch(() => {});
          }
        })
        .catch((err) => {
          console.warn("Camera/Mic permission error or unavailable:", err);
        });
    } else {
      if (localStreamRef.current) {
        localStreamRef.current.getTracks().forEach((track) => track.stop());
        localStreamRef.current = null;
      }
    }

    return () => {
      if (localStreamRef.current) {
        localStreamRef.current.getTracks().forEach((track) => track.stop());
        localStreamRef.current = null;
      }
    };
  }, [activeCall?.id, activeCall?.status, activeCall?.type]);

  // Toggle Mute / Audio
  const toggleMute = () => {
    if (localStreamRef.current) {
      const audioTracks = localStreamRef.current.getAudioTracks();
      audioTracks.forEach((track) => {
        track.enabled = isMuted; // inverted
      });
      setIsMuted(!isMuted);
    } else {
      setIsMuted(!isMuted);
    }
  };

  // Toggle Camera / FaceTime Video
  const toggleVideo = () => {
    if (localStreamRef.current) {
      const videoTracks = localStreamRef.current.getVideoTracks();
      videoTracks.forEach((track) => {
        track.enabled = isVideoOff; // inverted
      });
      setIsVideoOff(!isVideoOff);
    } else {
      setIsVideoOff(!isVideoOff);
    }
  };

  const formatDuration = (seconds: number) => {
    const mins = Math.floor(seconds / 60);
    const secs = seconds % 60;
    return `${mins.toString().padStart(2, '0')}:${secs.toString().padStart(2, '0')}`;
  };

  return (
    <>
      {/* 1. Incoming Call Banner Popup Modal */}
      {incomingCall && incomingCall.status === 'calling' && (
        <div className="fixed inset-x-4 top-4 z-[300] max-w-lg mx-auto bg-slate-900/95 border-2 border-emerald-500/80 rounded-2xl p-4 text-white shadow-2xl backdrop-blur-xl animate-in slide-in-from-top-6 duration-300">
          <div className="flex items-center justify-between gap-3">
            <div className="flex items-center gap-3 min-w-0">
              <div className="relative">
                <img
                  src={incomingCall.caller_photo || `https://api.dicebear.com/7.x/avataaars/svg?seed=${incomingCall.caller_uid}`}
                  alt=""
                  className="w-12 h-12 rounded-full object-cover border-2 border-emerald-400 animate-pulse"
                />
                <span className="absolute -bottom-1 -right-1 p-1 bg-emerald-500 rounded-full text-slate-900">
                  {incomingCall.type === 'video' ? <Video className="w-3 h-3" /> : <Phone className="w-3 h-3" />}
                </span>
              </div>
              <div className="min-w-0">
                <div className="flex items-center gap-1.5">
                  <span className="text-xs font-bold px-2 py-0.5 rounded-full bg-emerald-500/20 text-emerald-400 border border-emerald-500/30 uppercase">
                    {incomingCall.type === 'video' ? t('face_time') : t('voice_talk')}
                  </span>
                </div>
                <h4 className="text-sm font-extrabold text-white truncate mt-0.5">
                  {incomingCall.caller_name}
                </h4>
                <p className="text-xs text-slate-300">Incoming call request...</p>
              </div>
            </div>

            <div className="flex items-center gap-2 flex-shrink-0">
              <button
                onClick={() => onDeclineCall(incomingCall)}
                className="p-3 rounded-xl bg-red-600 hover:bg-red-500 text-white transition-all shadow-md active:scale-95"
                title={t('decline')}
              >
                <PhoneOff className="w-5 h-5" />
              </button>
              <button
                onClick={() => onAcceptCall(incomingCall)}
                className="p-3 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 transition-all font-bold shadow-md active:scale-95 flex items-center gap-1.5 animate-bounce"
                title={t('accept')}
              >
                <Phone className="w-5 h-5" />
                <span className="text-xs font-black">{t('accept')}</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* 2. Active / Outgoing Call Live Modal Screen */}
      {activeCall && (
        <div className="fixed inset-0 z-[250] bg-slate-950/95 backdrop-blur-2xl flex flex-col items-center justify-between p-4 sm:p-6 text-white select-none animate-in fade-in duration-200">
          {/* Top Header info */}
          <div className="w-full max-w-4xl flex items-center justify-between bg-slate-900/80 px-4 py-3 rounded-2xl border border-slate-800 shadow-xl">
            <div className="flex items-center gap-2">
              <span className="w-2.5 h-2.5 rounded-full bg-emerald-500 animate-ping"></span>
              <span className="text-xs font-extrabold text-emerald-400 uppercase tracking-wider">
                {activeCall.type === 'video' ? '📹 FaceTime HD Call' : '📞 Voice Talk Live'}
              </span>
            </div>
            <div className="text-sm font-mono font-bold bg-slate-800 px-3 py-1 rounded-xl text-slate-200 border border-slate-700">
              {activeCall.status === 'connected' ? formatDuration(callDuration) : 'Ringing...'}
            </div>
          </div>

          {/* Center Stage Stream Display */}
          <div className="flex-1 w-full max-w-4xl flex items-center justify-center my-4 relative overflow-hidden rounded-3xl bg-slate-900 border border-slate-800 shadow-2xl">
            {activeCall.type === 'video' ? (
              <div className="relative w-full h-full min-h-[350px] sm:min-h-[480px] bg-slate-950 flex items-center justify-center">
                {/* Remote / Main Video Stream */}
                {!isVideoOff ? (
                  <video
                    ref={remoteVideoRef}
                    autoPlay
                    playsInline
                    muted
                    className="w-full h-full object-cover rounded-3xl transform -scale-x-100"
                  />
                ) : (
                  <div className="flex flex-col items-center justify-center gap-3 p-6 text-center">
                    <div className="relative">
                      <img
                        src={activeCall.caller_photo || `https://api.dicebear.com/7.x/avataaars/svg?seed=${activeCall.caller_uid}`}
                        alt=""
                        className="w-28 h-28 sm:w-36 sm:h-36 rounded-full object-cover border-4 border-emerald-500 shadow-2xl"
                      />
                      <div className="absolute inset-0 rounded-full border-4 border-emerald-400/40 animate-ping"></div>
                    </div>
                    <p className="text-base font-bold text-slate-200 mt-2">Camera is paused (Hidden Face)</p>
                  </div>
                )}

                {/* Local Small Floating Camera Preview */}
                <div className="absolute bottom-4 right-4 w-28 h-40 sm:w-36 sm:h-52 bg-slate-900 border-2 border-emerald-500/60 rounded-2xl overflow-hidden shadow-2xl z-10 flex items-center justify-center">
                  {!isVideoOff ? (
                    <video
                      ref={localVideoRef}
                      autoPlay
                      playsInline
                      muted
                      className="w-full h-full object-cover transform -scale-x-100"
                    />
                  ) : (
                    <div className="flex flex-col items-center justify-center text-slate-400 p-2 text-center">
                      <VideoOff className="w-6 h-6 mb-1 text-slate-500" />
                      <span className="text-[10px] font-semibold">Face Off</span>
                    </div>
                  )}
                </div>
              </div>
            ) : (
              /* Voice Talk Audio Call Screen */
              <div className="flex flex-col items-center justify-center gap-6 p-8 text-center max-w-md">
                <div className="relative">
                  <img
                    src={activeCall.caller_photo || `https://api.dicebear.com/7.x/avataaars/svg?seed=${activeCall.caller_uid}`}
                    alt=""
                    className="w-32 h-32 sm:w-40 sm:h-40 rounded-full object-cover border-4 border-emerald-500 shadow-2xl animate-pulse"
                  />
                  <div className="absolute -bottom-2 -right-2 p-2.5 bg-emerald-500 rounded-full text-slate-950 shadow-lg">
                    <Phone className="w-6 h-6" />
                  </div>
                </div>

                <div>
                  <h3 className="text-xl sm:text-2xl font-black text-white">{activeCall.caller_name}</h3>
                  <p className="text-xs text-emerald-400 font-bold mt-1 tracking-wide">
                    {activeCall.status === 'connected' ? 'AUDIO CONNECTED • ENCRYPTED' : 'CALLING PARTICIPANT...'}
                  </p>
                </div>

                {/* Audio Waves Simulation */}
                <div className="flex items-center gap-1.5 h-8">
                  {[...Array(9)].map((_, i) => (
                    <span
                      key={i}
                      className={cn(
                        "w-1.5 rounded-full bg-emerald-400 transition-all duration-300",
                        activeCall.status === 'connected' ? "animate-bounce" : "h-2 bg-slate-700"
                      )}
                      style={{
                        animationDelay: `${i * 0.15}s`,
                        height: activeCall.status === 'connected' ? `${Math.floor(Math.random() * 24) + 8}px` : '8px',
                      }}
                    ></span>
                  ))}
                </div>
              </div>
            )}
          </div>

          {/* Bottom Action Controls Bar */}
          <div className="w-full max-w-2xl bg-slate-900/90 border border-slate-800 py-3.5 px-6 rounded-2xl flex items-center justify-around shadow-2xl backdrop-blur-lg">
            {/* Mute Audio Button */}
            <button
              onClick={toggleMute}
              className={cn(
                "p-3.5 rounded-2xl flex flex-col items-center gap-1 transition-all text-xs font-bold border",
                isMuted
                  ? "bg-red-500/20 text-red-400 border-red-500/40 hover:bg-red-500/30"
                  : "bg-slate-800 text-slate-200 border-slate-700 hover:bg-slate-700"
              )}
              title={isMuted ? t('unmute') : t('mute')}
            >
              {isMuted ? <MicOff className="w-6 h-6 text-red-400" /> : <Mic className="w-6 h-6 text-emerald-400" />}
              <span>{isMuted ? t('unmute') : t('mute')}</span>
            </button>

            {/* FaceTime Camera Toggle */}
            {activeCall.type === 'video' && (
              <button
                onClick={toggleVideo}
                className={cn(
                  "p-3.5 rounded-2xl flex flex-col items-center gap-1 transition-all text-xs font-bold border",
                  isVideoOff
                    ? "bg-amber-500/20 text-amber-300 border-amber-500/40 hover:bg-amber-500/30"
                    : "bg-slate-800 text-slate-200 border-slate-700 hover:bg-slate-700"
                )}
                title={isVideoOff ? t('show_face') : t('hide_face')}
              >
                {isVideoOff ? <VideoOff className="w-6 h-6 text-amber-400" /> : <Video className="w-6 h-6 text-cyan-400" />}
                <span>{isVideoOff ? t('show_face') : t('hide_face')}</span>
              </button>
            )}

            {/* Speaker Toggle */}
            <button
              onClick={() => setIsSpeakerOn(!isSpeakerOn)}
              className={cn(
                "p-3.5 rounded-2xl flex flex-col items-center gap-1 transition-all text-xs font-bold border",
                isSpeakerOn
                  ? "bg-slate-800 text-slate-200 border-slate-700 hover:bg-slate-700"
                  : "bg-slate-800/50 text-slate-400 border-slate-800"
              )}
              title={t('speaker')}
            >
              {isSpeakerOn ? <Volume2 className="w-6 h-6 text-emerald-400" /> : <VolumeX className="w-6 h-6 text-slate-500" />}
              <span>{t('speaker')}</span>
            </button>

            {/* End Call Button */}
            <button
              onClick={onEndCall}
              className="p-3.5 rounded-2xl bg-red-600 hover:bg-red-500 text-white flex flex-col items-center gap-1 transition-all text-xs font-black shadow-lg shadow-red-600/30 active:scale-95 px-5"
              title={t('end')}
            >
              <PhoneOff className="w-6 h-6" />
              <span>{t('end')}</span>
            </button>
          </div>
        </div>
      )}
    </>
  );
};
