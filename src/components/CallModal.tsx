import { useCallback, useEffect, useRef, useState } from 'react';
import {
  addDoc,
  collection,
  doc,
  getDoc,
  onSnapshot,
  serverTimestamp,
  setDoc,
  updateDoc,
} from 'firebase/firestore';
import {
  Mic,
  MicOff,
  Phone,
  PhoneOff,
  Video,
  VideoOff,
} from 'lucide-react';
import { db, makeChatId, makeSafeDocId } from '../lib/firebase';
import type { CallType, ChatPartner, MatchCallRecord } from '../types';
import { useAuth } from './AuthProvider';

const RTC_CONFIG: RTCConfiguration = {
  iceServers: [
    { urls: 'stun:stun.l.google.com:19302' },
    { urls: 'stun:stun1.l.google.com:19302' },
  ],
};

export interface ActiveCallSession {
  mode: 'outgoing' | 'incoming';
  callType: CallType;
  partner: ChatPartner;
  incomingCall?: MatchCallRecord;
}

interface CallModalProps {
  session: ActiveCallSession | null;
  onClose: () => void;
  onEnded?: (message: string) => void;
}

function formatDuration(seconds: number): string {
  const m = Math.floor(seconds / 60);
  const s = seconds % 60;
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

export function CallModal({ session, onClose, onEnded }: CallModalProps) {
  const { user } = useAuth();
  const [phase, setPhase] = useState<'ringing' | 'connecting' | 'connected' | 'ended' | 'error'>(
    'ringing'
  );
  const [statusText, setStatusText] = useState('सम्पर्क गर्दै...');
  const [micMuted, setMicMuted] = useState(false);
  const [camOff, setCamOff] = useState(false);
  const [elapsedSec, setElapsedSec] = useState(0);
  const [hasRemoteStream, setHasRemoteStream] = useState(false);

  const localVideoRef = useRef<HTMLVideoElement | null>(null);
  const remoteVideoRef = useRef<HTMLVideoElement | null>(null);
  const remoteAudioRef = useRef<HTMLAudioElement | null>(null);

  const pcRef = useRef<RTCPeerConnection | null>(null);
  const localStreamRef = useRef<MediaStream | null>(null);
  const remoteStreamRef = useRef<MediaStream | null>(null);
  const callIdRef = useRef<string | null>(null);
  const unsubsRef = useRef<Array<() => void>>([]);
  const pendingIceRef = useRef<RTCIceCandidateInit[]>([]);
  const remoteDescSetRef = useRef(false);
  const closedRef = useRef(false);
  const ringTimerRef = useRef<number | null>(null);
  const startedOutgoingRef = useRef(false);

  const stopRingtone = useCallback(() => {
    if (ringTimerRef.current !== null) {
      window.clearInterval(ringTimerRef.current);
      ringTimerRef.current = null;
    }
  }, []);

  const cleanupMediaAndRtc = useCallback(() => {
    stopRingtone();
    unsubsRef.current.forEach((u) => {
      try {
        u();
      } catch {
        // Ignore
      }
    });
    unsubsRef.current = [];

    if (pcRef.current) {
      try {
        pcRef.current.onicecandidate = null;
        pcRef.current.ontrack = null;
        pcRef.current.onconnectionstatechange = null;
        pcRef.current.close();
      } catch {
        // Ignore
      }
      pcRef.current = null;
    }

    if (localStreamRef.current) {
      localStreamRef.current.getTracks().forEach((t) => t.stop());
      localStreamRef.current = null;
    }
    remoteStreamRef.current = null;
    pendingIceRef.current = [];
    remoteDescSetRef.current = false;
  }, [stopRingtone]);

  const finishCall = useCallback(
    async (nextStatus: 'ended' | 'rejected', message?: string) => {
      if (closedRef.current) return;
      closedRef.current = true;
      const cid = callIdRef.current;
      cleanupMediaAndRtc();
      if (cid) {
        try {
          await updateDoc(doc(db, 'match_calls', cid), {
            status: nextStatus,
            updatedAt: serverTimestamp(),
          });
        } catch {
          // Ignore if already terminal or deleted
        }
      }
      if (message && onEnded) onEnded(message);
      onClose();
    },
    [cleanupMediaAndRtc, onClose, onEnded]
  );

  // Subtle Web Audio API ringtone for incoming ringing state
  useEffect(() => {
    if (!session || session.mode !== 'incoming' || phase !== 'ringing') {
      stopRingtone();
      return;
    }
    const beep = () => {
      try {
        const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
        if (!AudioCtx) return;
        const ctx = new AudioCtx();
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = 'sine';
        osc.frequency.value = 520;
        gain.gain.value = 0.05;
        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start();
        osc.stop(ctx.currentTime + 0.35);
        osc.onended = () => {
          void ctx.close();
        };
      } catch {
        // Autoplay may be blocked before user gesture
      }
    };
    beep();
    ringTimerRef.current = window.setInterval(beep, 2200);
    return stopRingtone;
  }, [session, phase, stopRingtone]);

  // Call duration timer once connected
  useEffect(() => {
    if (phase !== 'connected') return;
    const timer = window.setInterval(() => {
      setElapsedSec((prev) => prev + 1);
    }, 1000);
    return () => window.clearInterval(timer);
  }, [phase]);

  // Keep video/audio DOM elements synced after phase transitions mount them
  useEffect(() => {
    if (localVideoRef.current && localStreamRef.current) {
      if (localVideoRef.current.srcObject !== localStreamRef.current) {
        localVideoRef.current.srcObject = localStreamRef.current;
      }
    }
    if (remoteVideoRef.current && remoteStreamRef.current) {
      if (remoteVideoRef.current.srcObject !== remoteStreamRef.current) {
        remoteVideoRef.current.srcObject = remoteStreamRef.current;
      }
    }
    if (remoteAudioRef.current && remoteStreamRef.current) {
      if (remoteAudioRef.current.srcObject !== remoteStreamRef.current) {
        remoteAudioRef.current.srcObject = remoteStreamRef.current;
      }
    }
  }, [phase, hasRemoteStream, session]);

  const flushPendingIce = useCallback(async (pc: RTCPeerConnection) => {
    while (pendingIceRef.current.length > 0) {
      const candidate = pendingIceRef.current.shift();
      if (candidate) {
        try {
          await pc.addIceCandidate(new RTCIceCandidate(candidate));
        } catch {
          // Ignore stale ICE
        }
      }
    }
  }, []);

  const setupPeerConnection = useCallback(
    async (callId: string, myRole: 'caller' | 'callee', callType: CallType) => {
      const stream = await navigator.mediaDevices.getUserMedia({
        audio: true,
        video: callType === 'video' ? { facingMode: 'user' } : false,
      });
      localStreamRef.current = stream;

      if (localVideoRef.current && callType === 'video') {
        localVideoRef.current.srcObject = stream;
      }

      const pc = new RTCPeerConnection(RTC_CONFIG);
      pcRef.current = pc;

      const remoteStream = new MediaStream();
      remoteStreamRef.current = remoteStream;

      stream.getTracks().forEach((track) => {
        pc.addTrack(track, stream);
      });

      pc.ontrack = (event) => {
        event.streams[0]?.getTracks().forEach((track) => {
          remoteStream.addTrack(track);
        });
        if (remoteVideoRef.current && callType === 'video') {
          remoteVideoRef.current.srcObject = remoteStream;
        }
        if (remoteAudioRef.current) {
          remoteAudioRef.current.srcObject = remoteStream;
        }
        setHasRemoteStream(true);
      };

      pc.onconnectionstatechange = () => {
        if (pc.connectionState === 'connected') {
          setPhase('connected');
          setStatusText('कल जोडियो');
        } else if (
          pc.connectionState === 'disconnected' ||
          pc.connectionState === 'failed'
        ) {
          setStatusText('नेटवर्क कमजोर भयो...');
        }
      };

      pc.onicecandidate = (event) => {
        if (!event.candidate || !user) return;
        const c = event.candidate;
        const payload: Record<string, unknown> = {
          callId,
          senderId: user.uid,
          role: myRole,
          candidate: c.candidate.slice(0, 1000),
          createdAt: serverTimestamp(),
        };
        if (c.sdpMid) payload.sdpMid = c.sdpMid.slice(0, 64);
        if (typeof c.sdpMLineIndex === 'number' && c.sdpMLineIndex >= 0 && c.sdpMLineIndex <= 100) {
          payload.sdpMLineIndex = c.sdpMLineIndex;
        }
        void addDoc(collection(db, 'match_calls', callId, 'candidates'), payload).catch(() => {
          // Ignore late ICE write after call end
        });
      };

      // Listen for remote ICE candidates
      const otherRole = myRole === 'caller' ? 'callee' : 'caller';
      const candUnsub = onSnapshot(
        collection(db, 'match_calls', callId, 'candidates'),
        (snap) => {
          snap.docChanges().forEach((change) => {
            if (change.type !== 'added') return;
            const data = change.doc.data();
            if (data.role !== otherRole || !data.candidate) return;
            const init: RTCIceCandidateInit = {
              candidate: String(data.candidate),
              sdpMid: data.sdpMid ? String(data.sdpMid) : undefined,
              sdpMLineIndex:
                typeof data.sdpMLineIndex === 'number' ? data.sdpMLineIndex : undefined,
            };
            if (remoteDescSetRef.current && pc.remoteDescription) {
              void pc.addIceCandidate(new RTCIceCandidate(init)).catch(() => {});
            } else {
              pendingIceRef.current.push(init);
            }
          });
        }
      );
      unsubsRef.current.push(candUnsub);

      return pc;
    },
    [user]
  );

  // Initialize outgoing call or listen to incoming call termination
  useEffect(() => {
    if (!session || !user) return;
    closedRef.current = false;
    setElapsedSec(0);
    setMicMuted(false);
    setCamOff(false);
    setHasRemoteStream(false);

    if (session.mode === 'incoming' && session.incomingCall) {
      const cid = session.incomingCall.id;
      callIdRef.current = cid;
      setPhase('ringing');
      setStatusText(
        session.callType === 'video' ? 'भिडियो कल आउँदैछ...' : 'अडियो कल आउँदैछ...'
      );

      const unsub = onSnapshot(doc(db, 'match_calls', cid), (snap) => {
        if (!snap.exists()) {
          void finishCall('ended', 'कल समाप्त भयो।');
          return;
        }
        const status = snap.data().status;
        if (status === 'ended' || status === 'rejected') {
          if (!closedRef.current) {
            closedRef.current = true;
            cleanupMediaAndRtc();
            onEnded?.('कल समाप्त भयो।');
            onClose();
          }
        }
      });
      unsubsRef.current.push(unsub);
      return cleanupMediaAndRtc;
    }

    if (session.mode === 'outgoing' && !startedOutgoingRef.current) {
      startedOutgoingRef.current = true;
      const startOutgoing = async () => {
        const callId = makeSafeDocId('call');
        callIdRef.current = callId;
        const chatId = makeChatId(user.uid, session.partner.partnerId);
        setPhase('ringing');
        setStatusText('घण्टी जाँदैछ...');

        try {
          const pc = await setupPeerConnection(callId, 'caller', session.callType);
          const offer = await pc.createOffer();
          await pc.setLocalDescription(offer);

          await setDoc(doc(db, 'match_calls', callId), {
            chatId,
            callerId: user.uid,
            calleeId: session.partner.partnerId,
            callerName: (session.partner.myName || user.displayName || 'शिक्षक').slice(0, 120),
            calleeName: (session.partner.partnerName || 'शिक्षक').slice(0, 120),
            callType: session.callType,
            status: 'ringing',
            offerSdp: (offer.sdp ?? '').slice(0, 20000),
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          });

          const callUnsub = onSnapshot(doc(db, 'match_calls', callId), async (snap) => {
            if (!snap.exists() || closedRef.current) return;
            const data = snap.data();
            if (data.status === 'rejected') {
              closedRef.current = true;
              cleanupMediaAndRtc();
              onEnded?.('शिक्षकले कल अस्वीकार गर्नुभयो।');
              onClose();
              return;
            }
            if (data.status === 'ended') {
              closedRef.current = true;
              cleanupMediaAndRtc();
              onEnded?.('कल समाप्त भयो।');
              onClose();
              return;
            }
            if (
              data.status === 'accepted' &&
              data.answerSdp &&
              !remoteDescSetRef.current &&
              pcRef.current
            ) {
              setPhase('connecting');
              setStatusText('जोडिँदैछ...');
              try {
                await pcRef.current.setRemoteDescription(
                  new RTCSessionDescription({ type: 'answer', sdp: String(data.answerSdp) })
                );
                remoteDescSetRef.current = true;
                await flushPendingIce(pcRef.current);
              } catch {
                // Ignore
              }
            }
          });
          unsubsRef.current.push(callUnsub);
        } catch (err) {
          setPhase('error');
          setStatusText(
            err instanceof Error && err.name === 'NotAllowedError'
              ? 'माइक्रोफोन वा क्यामेराको अनुमति (Permission) दिनुहोस्।'
              : 'माइक्रोफोन वा क्यामेरा खोल्न सकिएन।'
          );
          cleanupMediaAndRtc();
        }
      };

      void startOutgoing();
    }

    return () => {
      startedOutgoingRef.current = false;
      cleanupMediaAndRtc();
    };
  }, [session, user, setupPeerConnection, flushPendingIce, cleanupMediaAndRtc, finishCall, onClose, onEnded]);

  const handleAcceptIncoming = async () => {
    if (!session || session.mode !== 'incoming' || !session.incomingCall || !user) return;
    stopRingtone();
    setPhase('connecting');
    setStatusText('कल जोडिँदैछ...');
    const cid = session.incomingCall.id;

    try {
      const snap = await getDoc(doc(db, 'match_calls', cid));
      const offerSdp = snap.exists() ? String(snap.data().offerSdp ?? '') : '';
      if (!offerSdp) {
        setPhase('error');
        setStatusText('कल सिग्नल भेटिएन।');
        return;
      }

      const pc = await setupPeerConnection(cid, 'callee', session.callType);
      await pc.setRemoteDescription(
        new RTCSessionDescription({ type: 'offer', sdp: offerSdp })
      );
      remoteDescSetRef.current = true;
      await flushPendingIce(pc);

      const answer = await pc.createAnswer();
      await pc.setLocalDescription(answer);

      await updateDoc(doc(db, 'match_calls', cid), {
        status: 'accepted',
        answerSdp: (answer.sdp ?? '').slice(0, 20000),
        updatedAt: serverTimestamp(),
      });
    } catch (err) {
      setPhase('error');
      setStatusText(
        err instanceof Error && err.name === 'NotAllowedError'
          ? 'माइक्रोफोन वा क्यामेराको अनुमति (Permission) दिनुहोस्।'
          : 'कल स्वीकार गर्न सकिएन।'
      );
      cleanupMediaAndRtc();
    }
  };

  const toggleMute = () => {
    const stream = localStreamRef.current;
    if (!stream) return;
    const nextMuted = !micMuted;
    stream.getAudioTracks().forEach((t) => {
      t.enabled = !nextMuted;
    });
    setMicMuted(nextMuted);
  };

  const toggleCamera = () => {
    const stream = localStreamRef.current;
    if (!stream) return;
    const nextOff = !camOff;
    stream.getVideoTracks().forEach((t) => {
      t.enabled = !nextOff;
    });
    setCamOff(nextOff);
  };

  if (!session) return null;

  const isVideo = session.callType === 'video';
  const showIncomingButtons = session.mode === 'incoming' && phase === 'ringing';

  return (
    <div
      className="fixed inset-0 z-[70] bg-slate-950/85 backdrop-blur-sm flex items-center justify-center p-3 sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-label={isVideo ? 'भिडियो कल' : 'अडियो कल'}
    >
      <div className="relative w-full max-w-md bg-[#0f172a] text-white rounded-3xl border border-white/10 shadow-2xl overflow-hidden flex flex-col">
        {/* Hidden audio element for audio-only calls */}
        <audio ref={remoteAudioRef} autoPlay playsInline />

        {/* Video stage */}
        {isVideo && (phase === 'connecting' || phase === 'connected' || session.mode === 'outgoing') ? (
          <div className="relative h-[420px] sm:h-[460px] bg-slate-900">
            <video
              ref={remoteVideoRef}
              autoPlay
              playsInline
              className="w-full h-full object-cover"
            />
            {!hasRemoteStream && (
              <div className="absolute inset-0 flex flex-col items-center justify-center bg-slate-900/90 text-center px-6">
                <div className="w-20 h-20 rounded-full bg-white/10 border border-white/20 grid place-items-center text-2xl font-bold mb-3">
                  {session.partner.partnerName.slice(0, 1)}
                </div>
                <p className="text-lg font-bold">{session.partner.partnerName}</p>
                <p className="text-xs text-slate-300 mt-1">{statusText}</p>
              </div>
            )}

            {/* Local PiP preview */}
            <video
              ref={localVideoRef}
              autoPlay
              playsInline
              muted
              className={`absolute top-4 right-4 w-24 h-32 rounded-xl object-cover border-2 border-white/40 bg-slate-800 shadow-lg ${
                camOff ? 'opacity-20' : ''
              }`}
            />

            {/* Overlay name & timer */}
            <div className="absolute top-4 left-4 bg-black/50 backdrop-blur-xs rounded-xl px-3 py-1.5">
              <div className="text-xs font-bold">{session.partner.partnerName}</div>
              <div className="text-[11px] text-emerald-300 tabular-nums">
                {phase === 'connected' ? formatDuration(elapsedSec) : statusText}
              </div>
            </div>
          </div>
        ) : (
          <div className="py-12 px-6 flex flex-col items-center text-center bg-gradient-to-b from-[#172554] to-[#0f172a]">
            <div
              className={`w-24 h-24 rounded-full grid place-items-center text-3xl font-bold border-4 border-white/20 bg-white/10 mb-5 ${
                phase === 'ringing' ? 'animate-pulse' : ''
              }`}
            >
              {session.partner.partnerName.slice(0, 1)}
            </div>
            <h2 className="text-xl font-bold">{session.partner.partnerName}</h2>
            <p className="text-xs text-slate-300 mt-1 inline-flex items-center gap-1.5">
              {isVideo ? <Video className="w-3.5 h-3.5" /> : <Phone className="w-3.5 h-3.5" />}
              <span>{isVideo ? 'भिडियो कल' : 'अडियो कल'}</span>
            </p>
            <p
              className={`text-sm font-semibold mt-4 tabular-nums ${
                phase === 'error'
                  ? 'text-red-300'
                  : phase === 'connected'
                  ? 'text-emerald-300'
                  : 'text-amber-200'
              }`}
            >
              {phase === 'connected' ? formatDuration(elapsedSec) : statusText}
            </p>
          </div>
        )}

        {/* Controls bar */}
        <div className="px-6 py-5 bg-slate-950/95 flex items-center justify-center gap-4">
          {showIncomingButtons ? (
            <>
              <button
                type="button"
                onClick={() => void finishCall('rejected', 'कल अस्वीकार गरियो।')}
                aria-label="अस्वीकार गर्नुहोस्"
                className="w-14 h-14 rounded-full bg-red-600 hover:bg-red-500 text-white grid place-items-center transition-colors cursor-pointer"
              >
                <PhoneOff className="w-6 h-6" />
              </button>
              <button
                type="button"
                onClick={() => void handleAcceptIncoming()}
                aria-label="स्वीकार गर्नुहोस्"
                className="w-14 h-14 rounded-full bg-emerald-600 hover:bg-emerald-500 text-white grid place-items-center transition-colors cursor-pointer animate-bounce"
              >
                {isVideo ? <Video className="w-6 h-6" /> : <Phone className="w-6 h-6" />}
              </button>
            </>
          ) : phase === 'error' ? (
            <button
              type="button"
              onClick={() => void finishCall('ended')}
              className="px-6 py-2.5 rounded-full bg-slate-700 hover:bg-slate-600 text-white text-sm font-semibold cursor-pointer"
            >
              बन्द गर्नुहोस्
            </button>
          ) : (
            <>
              <button
                type="button"
                onClick={toggleMute}
                aria-label={micMuted ? 'माइक अन गर्नुहोस्' : 'माइक म्युट गर्नुहोस्'}
                className={`w-12 h-12 rounded-full grid place-items-center transition-colors cursor-pointer ${
                  micMuted
                    ? 'bg-amber-500 text-slate-950'
                    : 'bg-white/15 hover:bg-white/25 text-white'
                }`}
              >
                {micMuted ? <MicOff className="w-5 h-5" /> : <Mic className="w-5 h-5" />}
              </button>

              {isVideo && (
                <button
                  type="button"
                  onClick={toggleCamera}
                  aria-label={camOff ? 'क्यामेरा अन गर्नुहोस्' : 'क्यामेरा बन्द गर्नुहोस्'}
                  className={`w-12 h-12 rounded-full grid place-items-center transition-colors cursor-pointer ${
                    camOff
                      ? 'bg-amber-500 text-slate-950'
                      : 'bg-white/15 hover:bg-white/25 text-white'
                  }`}
                >
                  {camOff ? <VideoOff className="w-5 h-5" /> : <Video className="w-5 h-5" />}
                </button>
              )}

              <button
                type="button"
                onClick={() => void finishCall('ended', 'कल समाप्त भयो।')}
                aria-label="कल काट्नुहोस्"
                className="w-14 h-14 rounded-full bg-red-600 hover:bg-red-500 text-white grid place-items-center transition-colors cursor-pointer"
              >
                <PhoneOff className="w-6 h-6" />
              </button>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
