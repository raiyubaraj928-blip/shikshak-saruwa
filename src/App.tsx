import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  BellRing,
  CheckCircle2,
  EyeOff,
  FileText,
  LifeBuoy,
  Lock,
  LogIn,
  Pencil,
  Plus,
  QrCode,
  ShieldCheck,
  Trash2,
  UserPlus,
  X,
} from 'lucide-react';
import { AdminDashboard } from './components/AdminDashboard';
import { useAuth } from './components/AuthProvider';
import { collection, limit, onSnapshot, query, where } from 'firebase/firestore';
import { CallModal, type ActiveCallSession } from './components/CallModal';
import { ConfirmModal } from './components/ConfirmModal';
import { CyclicLoopCard } from './components/CyclicLoopCard';
import { DetailModal } from './components/DetailModal';
import { DocumentsModal } from './components/DocumentsModal';
import { GuideModal } from './components/GuideModal';
import { Header } from './components/Header';
import { ListingCard } from './components/ListingCard';
import { MatchChatModal } from './components/MatchChatModal';
import { MatchedToggleSwitch } from './components/MatchedToggleSwitch';
import { MatchInboxModal } from './components/MatchInboxModal';
import { NoticeBoard } from './components/NoticeBoard';
import { NoticeDetailModal } from './components/NoticeDetailModal';
import { NoticeTicker } from './components/NoticeTicker';
import { OfflineIndicator } from './components/OfflineIndicator';
import { PostRequestModal } from './components/PostRequestModal';
import { QRShareModal } from './components/QRShareModal';
import { ShareNoticeModal, type ShareNoticePayload } from './components/ShareNoticeModal';
import { SupportRequestModal } from './components/SupportRequestModal';
import {
  ADMIN_COUNTS,
  formatWardLabel,
  isPrimaryLevel,
  toNepaliDigits,
} from './data/nepalAdminData';
import { useNoticesStore } from './hooks/useNoticesStore';
import { useTransferStore } from './hooks/useTransferStore';
import { db } from './lib/firebase';
import type {
  ApplicantFourWayLoop,
  ApplicantThreeWayLoop,
  CallType,
  ChatPartner,
  MatchCallRecord,
  MatchNotification,
  SaruwaNotice,
  ToastMessage,
  TransferListing,
} from './types';
import {
  findApplicantFourWayLoops,
  findApplicantThreeWayLoops,
  findMutualPartnersFor,
  isMutualMatchBetween,
} from './utils/matching';

type PortalTab = 'matches' | 'threeWay' | 'fourWay' | 'saved' | 'mine';

export default function App() {
  const { user, signInWithGoogle } = useAuth();
  const {
    listings,
    savedIds,
    contactRequests,
    notifications,
    dismissedNotificationIds,
    addListing,
    updateListing,
    toggleListingHidden,
    deleteListing,
    toggleSave,
    sendContactRequest,
    cancelContactRequest,
    addNotifications,
    markNotificationRead,
    markAllNotificationsRead,
    clearNotifications,
  } = useTransferStore();

  const [activeTab, setActiveTab] = useState<PortalTab>('matches');

  const [postModalOpen, setPostModalOpen] = useState(false);
  const [editingListing, setEditingListing] = useState<TransferListing | null>(null);
  const [guideModalOpen, setGuideModalOpen] = useState(false);
  const [shareModalOpen, setShareModalOpen] = useState(false);
  const [adminModalOpen, setAdminModalOpen] = useState(false);
  const [supportModalOpen, setSupportModalOpen] = useState(false);
  const [qrModalOpen, setQrModalOpen] = useState(false);
  const [inboxOpen, setInboxOpen] = useState(false);
  const [activeChatPartner, setActiveChatPartner] = useState<ChatPartner | null>(null);
  const [activeCall, setActiveCall] = useState<ActiveCallSession | null>(null);
  const activeCallRef = useRef<ActiveCallSession | null>(null);
  activeCallRef.current = activeCall;
  const [selectedNotice, setSelectedNotice] = useState<SaruwaNotice | null>(null);
  const [liveNoticeBanner, setLiveNoticeBanner] = useState<SaruwaNotice | null>(null);
  const [docModalState, setDocModalState] = useState<{
    isOpen: boolean;
    source: TransferListing | null;
    partner: TransferListing | null;
  }>({ isOpen: false, source: null, partner: null });
  const [selectedListingId, setSelectedListingId] = useState<string | null>(null);
  const [pendingDelete, setPendingDelete] = useState<TransferListing | null>(null);

  const [instantMatchBanner, setInstantMatchBanner] = useState<{
    count: number;
    summary: string;
  } | null>(null);

  const [toasts, setToasts] = useState<ToastMessage[]>([]);
  const resultsRef = useRef<HTMLDivElement | null>(null);

  const pushToast = useCallback(
    (text: string, variant: ToastMessage['variant'] = 'default') => {
      const id = `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
      setToasts((prev) => [...prev, { id, text, variant }]);
      window.setTimeout(() => {
        setToasts((prev) => prev.filter((t) => t.id !== id));
      }, 4200);
    },
    []
  );

  const handleNewLiveNotice = useCallback(
    (notice: SaruwaNotice) => {
      setLiveNoticeBanner(notice);
      const alertText = notice.location
        ? `${notice.location} को नयाँ सरुवा सूचना सेयर गरिएको छ!`
        : 'नयाँ सरुवा सूचना प्रकाशित भएको छ! (New Saruwa Notice Published)';
      pushToast(alertText, 'success');
    },
    [pushToast]
  );

  const handleSignIn = useCallback(async () => {
    const res = await signInWithGoogle();
    if (!res.ok && res.error) {
      pushToast(res.error, 'warning');
    } else if (res.ok) {
      pushToast('Google लगइन सफल भयो!', 'success');
    }
  }, [signInWithGoogle, pushToast]);

  const {
    notices,
    unreadNoticeIds,
    reportedIds,
    shareNotice,
    reportNotice,
    removeNoticeLocally,
    markNoticeRead,
    markAllNoticesRead,
  } = useNoticesStore({ onNewLiveNotice: handleNewLiveNotice });

  const handleOpenNotice = useCallback(
    (notice: SaruwaNotice) => {
      markNoticeRead(notice.id);
      setSelectedNotice(notice);
      setLiveNoticeBanner((prev) => (prev?.id === notice.id ? null : prev));
    },
    [markNoticeRead]
  );

  const handleShareNotice = useCallback(
    async (payload: ShareNoticePayload) => {
      const result = await shareNotice(payload);
      if (result.ok && result.notice) {
        setLiveNoticeBanner(result.notice);
        const msg = result.notice.location
          ? `${result.notice.location} को नयाँ सरुवा सूचना सेयर गरिएको छ!`
          : 'तपाईंको सरुवा सूचना सफलतापूर्वक सेयर गरियो!';
        pushToast(msg, 'success');
      }
      return { ok: result.ok, error: result.error };
    },
    [shareNotice, pushToast]
  );

  const handleReportNotice = useCallback(
    async (noticeId: string) => {
      if (!user) {
        pushToast('सूचना रिपोर्ट गर्न पहिले Google लगइन गर्नुहोस्।', 'warning');
        return;
      }
      const result = await reportNotice(noticeId);
      if (result.ok) {
        pushToast('धन्यवाद! तपाईंको रिपोर्ट दर्ता गरिएको छ।', 'warning');
      } else {
        pushToast(result.error || 'रिपोर्ट पठाउन सकिएन।', 'warning');
      }
    },
    [user, reportNotice, pushToast]
  );

  const activeListings = useMemo(
    () => listings.filter((item) => !item.isHidden),
    [listings]
  );

  const myListings = useMemo(
    () => listings.filter((item) => item.isMine),
    [listings]
  );

  const myActiveListings = useMemo(
    () => myListings.filter((item) => !item.isHidden),
    [myListings]
  );

  // STRICT APPLICANT-ONLY VISIBILITY:
  // Only expose teachers who form a valid 2-Way, 3-Way, or 4-Way closed loop with this applicant.
  const {
    myMutualMatches,
    myMutualMatchIds,
    matchedMineByPartnerId,
    myThreeWayLoops,
    myFourWayLoops,
    allowedPartnerIds,
    allAllowedPartners,
  } = useMemo(() => {
    const directMatches: TransferListing[] = [];
    const directIds = new Set<string>();
    const mineMap = new Map<string, TransferListing>();
    const threeWay: ApplicantThreeWayLoop[] = [];
    const fourWay: ApplicantFourWayLoop[] = [];
    const allowedIds = new Set<string>();
    const allowedList: TransferListing[] = [];
    const pool = activeListings.filter((item) => !item.isMine);

    const registerAllowed = (teacher: TransferListing, mine: TransferListing) => {
      if (!mineMap.has(teacher.id)) {
        mineMap.set(teacher.id, mine);
      }
      if (!allowedIds.has(teacher.id)) {
        allowedIds.add(teacher.id);
        allowedList.push(teacher);
      }
    };

    if (myActiveListings.length === 0) {
      return {
        myMutualMatches: directMatches,
        myMutualMatchIds: directIds,
        matchedMineByPartnerId: mineMap,
        myThreeWayLoops: threeWay,
        myFourWayLoops: fourWay,
        allowedPartnerIds: allowedIds,
        allAllowedPartners: allowedList,
      };
    }

    // 1. Direct 2-Way Matches (A <-> B)
    for (const other of pool) {
      const matchingMine = myActiveListings.find((mine) => isMutualMatchBetween(mine, other));
      if (matchingMine) {
        directMatches.push(other);
        directIds.add(other.id);
        registerAllowed(other, matchingMine);
      }
    }

    // 2. Closed 3-Way Loops (A -> B -> C -> A) and 4-Way Loops (A -> B -> C -> D -> A)
    for (const mine of myActiveListings) {
      const loops3 = findApplicantThreeWayLoops(mine, pool);
      for (const loop of loops3) {
        threeWay.push(loop);
        loop.members.forEach((m) => registerAllowed(m, mine));
      }

      const loops4 = findApplicantFourWayLoops(mine, pool);
      for (const loop of loops4) {
        fourWay.push(loop);
        loop.members.forEach((m) => registerAllowed(m, mine));
      }
    }

    return {
      myMutualMatches: directMatches,
      myMutualMatchIds: directIds,
      matchedMineByPartnerId: mineMap,
      myThreeWayLoops: threeWay,
      myFourWayLoops: fourWay,
      allowedPartnerIds: allowedIds,
      allAllowedPartners: allowedList,
    };
  }, [activeListings, myActiveListings]);

  // Scoped listings allowed for this applicant (own profiles + verified 2/3/4-way loop members only)
  const visibleListingsForApplicant = useMemo(
    () => [...myListings, ...allAllowedPartners],
    [myListings, allAllowedPartners]
  );

  // Automatically notify applicant when a new 100% mutual match exists for their active profile
  useEffect(() => {
    if (myActiveListings.length === 0) return;

    const existingIds = new Set(notifications.map((n) => n.id));
    const dismissedIds = new Set(dismissedNotificationIds);
    const today = new Date().toLocaleDateString('en-CA');
    const newlyFound: MatchNotification[] = [];

    myActiveListings.forEach((mine) => {
      activeListings.forEach((other) => {
        if (other.id === mine.id || other.isMine) return;
        if (!isMutualMatchBetween(mine, other)) return;
        const notifId = `${mine.id}::${other.id}`;
        if (existingIds.has(notifId) || dismissedIds.has(notifId)) return;
        existingIds.add(notifId);
        newlyFound.push({
          id: notifId,
          myListingId: mine.id,
          partnerListingId: other.id,
          partnerName: other.name,
          partnerPalika: other.currentPalika,
          partnerDistrict: other.currentDistrict,
          level: other.level,
          subject: other.subject,
          message: 'तपाईंको पालिकामा नयाँ पारस्परिक म्याच भेटियो!',
          createdAt: today,
          read: false,
        });
      });
    });

    if (newlyFound.length > 0) {
      addNotifications(newlyFound);
      pushToast('तपाईंको पालिकामा नयाँ पारस्परिक म्याच भेटियो!', 'success');
    }
  }, [
    activeListings,
    myActiveListings,
    notifications,
    dismissedNotificationIds,
    addNotifications,
    pushToast,
  ]);

  // Guard: selected listing can only resolve if it belongs to this applicant or forms a valid 2/3/4-way loop
  const selectedListing = useMemo(() => {
    if (!selectedListingId) return null;
    const candidate = listings.find((l) => l.id === selectedListingId) ?? null;
    if (!candidate) return null;
    if (candidate.isMine || allowedPartnerIds.has(candidate.id)) return candidate;
    return null;
  }, [listings, selectedListingId, allowedPartnerIds]);

  const selectedMutualPartners = useMemo(() => {
    if (!selectedListing) return [];
    if (selectedListing.isMine) {
      if (selectedListing.isHidden) return [];
      return myMutualMatches.filter((other) => isMutualMatchBetween(selectedListing, other));
    }
    if (!myMutualMatchIds.has(selectedListing.id)) return [];
    const pairedMine = matchedMineByPartnerId.get(selectedListing.id);
    return pairedMine ? [pairedMine] : [];
  }, [selectedListing, myMutualMatches, myMutualMatchIds, matchedMineByPartnerId]);

  const isSelectedContactUnlocked = useMemo(() => {
    if (!selectedListing) return false;
    return selectedListing.isMine || allowedPartnerIds.has(selectedListing.id);
  }, [selectedListing, allowedPartnerIds]);

  const savedMutualMatches = useMemo(
    () => myMutualMatches.filter((item) => savedIds.includes(item.id)),
    [myMutualMatches, savedIds]
  );

  const stats = useMemo(
    () => ({
      myActive: myActiveListings.length,
      direct: myMutualMatches.length,
      threeWay: myThreeWayLoops.length,
      fourWay: myFourWayLoops.length,
    }),
    [myActiveListings, myMutualMatches, myThreeWayLoops, myFourWayLoops]
  );

  const currentTabItems = useMemo(() => {
    if (activeTab === 'mine') return myListings;
    if (activeTab === 'saved') return savedMutualMatches;
    return myMutualMatches;
  }, [activeTab, myListings, savedMutualMatches, myMutualMatches]);

  const handleOpenDocumentsForPartner = (partner: TransferListing) => {
    const matchedMine = matchedMineByPartnerId.get(partner.id) ?? myActiveListings[0] ?? null;
    setDocModalState({
      isOpen: true,
      source: matchedMine,
      partner,
    });
  };

  const handleOpenDocumentsFromHeader = () => {
    const mine = myActiveListings[0] ?? myListings[0] ?? null;
    const partner =
      mine && !mine.isHidden ? findMutualPartnersFor(mine, myMutualMatches)[0] ?? null : null;
    setDocModalState({ isOpen: true, source: mine, partner });
  };

  const buildChatPartner = useCallback(
    (listing: TransferListing): ChatPartner | null => {
      if (!user || !listing.ownerId || listing.ownerId === user.uid) return null;
      const myName =
        matchedMineByPartnerId.get(listing.id)?.name ??
        myActiveListings[0]?.name ??
        myListings[0]?.name ??
        user.displayName ??
        'शिक्षक';
      return {
        partnerId: listing.ownerId,
        partnerName: listing.name,
        partnerSubtitle: `${listing.currentPalika}, ${listing.currentDistrict} · ${listing.level} (${listing.subject})`,
        myName,
      };
    },
    [user, matchedMineByPartnerId, myActiveListings, myListings]
  );

  const handleStartChatForListing = useCallback(
    (listing: TransferListing) => {
      if (!user) {
        pushToast('च्याट गर्न पहिले Google लगइन गर्नुहोस्।', 'warning');
        void handleSignIn();
        return;
      }
      const partner = buildChatPartner(listing);
      if (!partner) {
        pushToast('यो शिक्षकसँग च्याट उपलब्ध छैन।', 'warning');
        return;
      }
      setSelectedListingId(null);
      setActiveChatPartner(partner);
    },
    [user, buildChatPartner, pushToast, handleSignIn]
  );

  const handleStartCallForPartner = useCallback(
    (partner: ChatPartner, callType: CallType) => {
      if (!user) {
        pushToast('कल गर्न पहिले Google लगइन गर्नुहोस्।', 'warning');
        void handleSignIn();
        return;
      }
      if (activeCallRef.current) {
        pushToast('पहिले नै अर्को कल चलिरहेको छ।', 'warning');
        return;
      }
      setActiveChatPartner(null);
      setSelectedListingId(null);
      setActiveCall({
        mode: 'outgoing',
        callType,
        partner,
      });
    },
    [user, pushToast, handleSignIn]
  );

  const handleStartCallForListing = useCallback(
    (listing: TransferListing, callType: CallType) => {
      const partner = buildChatPartner(listing);
      if (!partner) {
        pushToast('यो शिक्षकसँग कल उपलब्ध छैन।', 'warning');
        return;
      }
      handleStartCallForPartner(partner, callType);
    },
    [buildChatPartner, handleStartCallForPartner, pushToast]
  );

  // Real-time incoming call listener (single-field query, no composite index needed)
  useEffect(() => {
    if (!user) return;
    const callsQuery = query(
      collection(db, 'match_calls'),
      where('calleeId', '==', user.uid),
      limit(10)
    );
    const unsubscribe = onSnapshot(
      callsQuery,
      (snap) => {
        if (activeCallRef.current) return;
        const nowMs = Date.now();
        const incoming = snap.docs
          .map((d) => {
            const data = d.data();
            const createdAtMs = data.createdAt?.toMillis ? data.createdAt.toMillis() : 0;
            const updatedAtMs = data.updatedAt?.toMillis ? data.updatedAt.toMillis() : createdAtMs;
            return {
              id: d.id,
              chatId: String(data.chatId ?? ''),
              callerId: String(data.callerId ?? ''),
              calleeId: String(data.calleeId ?? ''),
              callerName: String(data.callerName ?? 'शिक्षक'),
              calleeName: String(data.calleeName ?? 'शिक्षक'),
              callType: data.callType === 'video' ? 'video' : 'audio',
              status: data.status,
              offerSdp: data.offerSdp ? String(data.offerSdp) : undefined,
              createdAtMs,
              updatedAtMs,
            } as MatchCallRecord;
          })
          .find(
            (c) =>
              c.status === 'ringing' &&
              c.updatedAtMs > 0 &&
              nowMs - c.updatedAtMs < 90_000
          );

        if (incoming) {
          setActiveCall({
            mode: 'incoming',
            callType: incoming.callType,
            partner: {
              partnerId: incoming.callerId,
              partnerName: incoming.callerName,
              myName: incoming.calleeName,
            },
            incomingCall: incoming,
          });
        }
      },
      () => {
        // Ignore transient permission/offline listener notice
      }
    );
    return unsubscribe;
  }, [user]);

  const handleOpenNewPost = () => {
    if (!user) {
      pushToast('सरुवा विवरण दर्ता गर्न पहिले Google लगइन गर्नुहोस्।', 'warning');
      void handleSignIn();
      return;
    }
    setEditingListing(null);
    setPostModalOpen(true);
  };

  const handleOpenEdit = (listing: TransferListing) => {
    if (!listing.isMine) return;
    setEditingListing(listing);
    setPostModalOpen(true);
  };

  const handleSaveListing = async (savedListing: TransferListing) => {
    const isEditing = Boolean(editingListing && editingListing.id === savedListing.id);
    const otherActive = activeListings.filter((l) => l.id !== savedListing.id);
    const matchedPartners = findMutualPartnersFor(savedListing, otherActive);

    if (isEditing) {
      await updateListing(savedListing);
      setEditingListing(null);
      if (matchedPartners.length > 0 && !savedListing.isHidden) {
        setInstantMatchBanner({
          count: matchedPartners.length,
          summary: matchedPartners
            .map((p) => `${p.name} (${p.currentPalika}, ${p.currentDistrict})`)
            .join(', '),
        });
        pushToast(
          `विवरण अपडेट भयो! ${toNepaliDigits(matchedPartners.length)} वटा १००% पारस्परिक म्याच भेटियो!`,
          'success'
        );
      } else {
        setInstantMatchBanner(null);
        pushToast('तपाईंको सरुवा विवरण सफलतापूर्वक सच्याइयो!', 'success');
      }
      return;
    }

    await addListing(savedListing);
    setActiveTab('matches');

    if (matchedPartners.length > 0) {
      const summary = matchedPartners
        .map((p) => `${p.name} (${p.currentPalika}, ${p.currentDistrict})`)
        .join(', ');
      setInstantMatchBanner({
        count: matchedPartners.length,
        summary,
      });
      pushToast(
        `तत्काल म्याच अलर्ट: ${matchedPartners[0].name} सँग १००% पारस्परिक म्याच मिल्यो!`,
        'success'
      );
    } else {
      pushToast(
        'तपाईंको सरुवा विवरण डेटाबेसमा दर्ता भयो! १००% मिल्ने म्याच हुने बित्तिकै यहाँ देखिनेछ।',
        'success'
      );
    }

    window.setTimeout(() => {
      resultsRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }, 80);
  };

  const handleToggleHidden = async (id: string) => {
    const nowHidden = await toggleListingHidden(id);
    pushToast(
      nowHidden
        ? 'बधाई छ! तपाईंको प्रोफाइल लुकाइएको छ र म्याच खोजबाट हटाइयो।'
        : 'तपाईंको प्रोफाइल पुनः सक्रिय गरियो — अब मिल्ने म्याचहरू यहाँ देखिनेछन्।',
      nowHidden ? 'success' : 'default'
    );
  };

  const handleToggleSave = (id: string) => {
    const isNowSaved = toggleSave(id);
    pushToast(
      isNowSaved ? 'म्याच सुरक्षित गरियो!' : 'सुरक्षित सूचीबाट हटाइयो।',
      isNowSaved ? 'success' : 'default'
    );
  };

  const handleRequestDeleteOwn = (listing: TransferListing) => {
    if (!listing.isMine) return;
    setPendingDelete(listing);
  };

  const handleConfirmDelete = async () => {
    if (!pendingDelete || !pendingDelete.isMine) return;
    await deleteListing(pendingDelete.id);
    if (selectedListingId === pendingDelete.id) {
      setSelectedListingId(null);
    }
    if (editingListing?.id === pendingDelete.id) {
      setEditingListing(null);
      setPostModalOpen(false);
    }
    setInstantMatchBanner(null);
    setActiveTab('matches');
    setPendingDelete(null);
    pushToast('तपाईंको सरुवा आवेदन हटाइयो।');
  };

  const scrollTo = (id: string) => {
    document.getElementById(id)?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  const tabs: { key: PortalTab; label: string }[] = [
    {
      key: 'matches',
      label: `२-जना सीधा म्याच (${toNepaliDigits(myMutualMatches.length)})`,
    },
    {
      key: 'threeWay',
      label: `३-जना चक्रीय म्याच (${toNepaliDigits(myThreeWayLoops.length)})`,
    },
    {
      key: 'fourWay',
      label: `४-जना चक्रीय म्याच (${toNepaliDigits(myFourWayLoops.length)})`,
    },
    {
      key: 'saved',
      label: `सुरक्षित (${toNepaliDigits(savedMutualMatches.length)})`,
    },
    {
      key: 'mine',
      label: `मेरा आवेदन (${toNepaliDigits(myListings.length)})`,
    },
  ];

  // Only pass notifications that belong to currently valid matched partners
  const scopedNotifications = useMemo(
    () => notifications.filter((n) => allowedPartnerIds.has(n.partnerListingId)),
    [notifications, allowedPartnerIds]
  );

  return (
    <div id="top" className="min-h-screen flex flex-col bg-[#f4f6f9] text-slate-900">
      <Header
        notifications={scopedNotifications}
        listings={visibleListingsForApplicant}
        noticeAlerts={notices}
        unreadNoticeIds={unreadNoticeIds}
        onOpenNotice={handleOpenNotice}
        onOpenPartnerFromNotification={(n) => {
          markNotificationRead(n.id);
          if (allowedPartnerIds.has(n.partnerListingId)) {
            setSelectedListingId(n.partnerListingId);
          } else {
            pushToast('यो प्रोफाइल हाल म्याच सूचीमा सक्रिय छैन।', 'warning');
          }
        }}
        onMarkAllNotificationsRead={() => {
          markAllNotificationsRead();
          markAllNoticesRead();
          pushToast('सबै सूचना पढिएको चिन्ह लगाइयो।');
        }}
        onClearNotifications={() => {
          clearNotifications();
          pushToast('म्याच सूचनाहरू खाली गरियो।');
        }}
        onOpenPost={handleOpenNewPost}
        onOpenGuide={() => setGuideModalOpen(true)}
        onOpenDocuments={handleOpenDocumentsFromHeader}
        onOpenAdmin={() => setAdminModalOpen(true)}
        onOpenInbox={() => setInboxOpen(true)}
        onOpenQR={() => setQrModalOpen(true)}
        onJumpToMatcher={() => scrollTo('matcher-section')}
        onJumpToDirectory={() => scrollTo('directory-section')}
        onJumpToNotices={() => scrollTo('notices-section')}
        onSignIn={() => void handleSignIn()}
      />

      <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 py-6 sm:py-8 space-y-6">
        {/* Live Scrolling Saruwa Notice Ticker */}
        <NoticeTicker notices={notices} onSelectNotice={handleOpenNotice} />

        {/* Live Instant Notice Pop-up Banner */}
        {liveNoticeBanner && (
          <div
            role="status"
            aria-live="polite"
            className="bg-amber-50 border border-amber-400 rounded-xl p-4 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 shadow-xs"
          >
            <div className="flex items-start gap-3">
              <BellRing className="w-5 h-5 text-[#c8102e] shrink-0 mt-0.5 animate-pulse" />
              <div>
                <h2 className="text-sm sm:text-base font-bold text-[#172554]">
                  {liveNoticeBanner.location
                    ? `${liveNoticeBanner.location} को नयाँ सरुवा सूचना सेयर गरिएको छ!`
                    : 'नयाँ शिक्षक सरुवा सूचना प्रकाशित भयो!'}
                </h2>
                <p className="text-xs sm:text-sm text-slate-800 mt-0.5 font-medium">
                  {liveNoticeBanner.title}
                </p>
              </div>
            </div>
            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={() => handleOpenNotice(liveNoticeBanner)}
                className="bg-[#c8102e] hover:bg-[#a50d26] text-white text-xs font-semibold px-3.5 py-2 rounded-lg transition-colors whitespace-nowrap cursor-pointer"
              >
                पूरा सूचना हेर्नुहोस्
              </button>
              <button
                type="button"
                onClick={() => setLiveNoticeBanner(null)}
                aria-label="बन्द गर्नुहोस्"
                className="p-2 rounded-lg text-slate-700 hover:bg-amber-100 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          </div>
        )}

        {/* Civic Hero Intro */}
        <section className="flex flex-col md:flex-row md:items-end md:justify-between gap-3 pb-1">
          <div>
            <h1 className="text-2xl sm:text-3xl font-bold text-[#172554] tracking-tight text-balance">
              शिक्षक पारस्परिक सरुवा सहजीकरण
            </h1>
            <p className="text-sm sm:text-base text-slate-600 mt-1.5 flex flex-wrap items-center gap-x-2 gap-y-1 tabular-nums">
              <span>{toNepaliDigits(ADMIN_COUNTS.provinces)} प्रदेश</span>
              <span aria-hidden="true" className="text-slate-300">·</span>
              <span>{toNepaliDigits(ADMIN_COUNTS.districts)} जिल्ला</span>
              <span aria-hidden="true" className="text-slate-300">·</span>
              <span>{toNepaliDigits(ADMIN_COUNTS.palikas)} स्थानीय तह</span>
              <span aria-hidden="true" className="text-slate-300">·</span>
              <span className="inline-flex items-center gap-1 text-emerald-800 font-semibold">
                <ShieldCheck className="w-4 h-4 shrink-0" />
                गोपनीय पारस्परिक म्याच प्रणाली
              </span>
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-x-4 gap-y-2 md:hidden">
            <button
              type="button"
              onClick={handleOpenDocumentsFromHeader}
              className="text-sm font-semibold text-[#c8102e] hover:underline cursor-pointer"
            >
              अनुसूची–१७ / सहमति पत्र PDF
            </button>
            <button
              type="button"
              onClick={() => setGuideModalOpen(true)}
              className="text-sm font-semibold text-[#1e3a8a] hover:underline cursor-pointer"
            >
              सरुवा प्रक्रिया निर्देशिका
            </button>
          </div>
        </section>

        {/* Instant Match Notification Banner */}
        {instantMatchBanner && (
          <div
            role="status"
            aria-live="polite"
            className="bg-emerald-50 border border-emerald-400 rounded-xl p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4"
          >
            <div className="flex items-start gap-3">
              <CheckCircle2 className="w-6 h-6 text-emerald-700 shrink-0 mt-0.5" />
              <div>
                <h2 className="text-base font-bold text-emerald-950">
                  बधाई छ! तपाईंको आवेदनसँग {toNepaliDigits(instantMatchBanner.count)} वटा
                  १००% पारस्परिक म्याच फेला पर्यो!
                </h2>
                <p className="text-sm text-emerald-800 mt-0.5">
                  म्याच भएका शिक्षक: {instantMatchBanner.summary}
                </p>
              </div>
            </div>
            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={() => {
                  setActiveTab('matches');
                  setInstantMatchBanner(null);
                  scrollTo('directory-section');
                }}
                className="bg-emerald-700 hover:bg-emerald-800 text-white text-xs font-semibold px-3.5 py-2 rounded-lg transition-colors whitespace-nowrap cursor-pointer"
              >
                म्याच विवरण हेर्नुहोस्
              </button>
              <button
                type="button"
                onClick={() => setInstantMatchBanner(null)}
                aria-label="सूचना बन्द गर्नुहोस्"
                className="p-2 rounded-lg text-emerald-800 hover:bg-emerald-100 transition-colors cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          </div>
        )}

        {/* Strict Privacy Notice & Applicant Profile Hub */}
        <section
          id="matcher-section"
          aria-label="पारस्परिक म्याच र गोपनीयता नियन्त्रण"
          className="bg-white border border-slate-200 rounded-xl p-5 sm:p-6 shadow-xs space-y-4"
        >
          <div className="flex flex-col md:flex-row md:items-start md:justify-between gap-4">
            <div className="space-y-1.5 max-w-3xl">
              <h2 className="text-lg sm:text-xl font-bold text-[#172554] flex items-center gap-2">
                <Lock className="w-5 h-5 text-emerald-700 shrink-0" />
                गोपनीय १००% पारस्परिक म्याच ड्यासबोर्ड
              </h2>
              <p className="text-sm text-slate-600 leading-relaxed">
                शिक्षकहरूको व्यक्तिगत गोपनीयता सुरक्षित राख्न सार्वजनिक निर्देशिका बन्द गरिएको छ।
                यहाँ तपाईंको <strong>तह</strong> र <strong>विषय</strong> सँग मिल्ने{' '}
                <strong>२-जना सीधा (A ⇄ B)</strong>, <strong>३-जना चक्रीय (A → B → C → A)</strong> र{' '}
                <strong>४-जना चक्रीय (A → B → C → D → A)</strong> बन्द चक्रमा पर्ने शिक्षकहरूको मात्र
                पूरा विवरण, फोन नम्बर, WhatsApp र अनुसूची–१७ / सहमति पत्र देखाउँछ।
              </p>
            </div>

            <button
              type="button"
              onClick={handleOpenNewPost}
              className="h-10 inline-flex items-center justify-center gap-1.5 bg-[#c8102e] hover:bg-[#a50d26] text-white text-sm font-semibold px-4 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer self-start"
            >
              <Plus className="w-4 h-4" strokeWidth={2.5} />
              {myListings.length === 0
                ? 'सरुवा विवरण दर्ता गर्नुहोस्'
                : 'अर्को आवेदन थप्नुहोस्'}
            </button>
          </div>

          {myListings.length > 0 && (
            <div className="pt-4 border-t border-slate-200 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h3 className="text-sm font-bold text-[#172554]">
                  मेरो सरुवा विवरण (My Submitted Transfer Profile)
                </h3>
                <button
                  type="button"
                  onClick={() => {
                    setActiveTab('mine');
                    scrollTo('directory-section');
                  }}
                  className="text-xs font-semibold text-[#1e3a8a] hover:underline cursor-pointer"
                >
                  मेरा आवेदन व्यवस्थापन ({toNepaliDigits(myListings.length)})
                </button>
              </div>
              <div className="space-y-2.5">
                {myListings.map((mine) => (
                  <div
                    key={mine.id}
                    className="flex flex-col gap-3 bg-slate-50 border border-slate-200 rounded-lg p-3.5"
                  >
                    <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
                      <div className="min-w-0">
                        <p className="text-sm font-bold text-slate-900 truncate">
                          {mine.name}{' '}
                          <span className="font-medium text-slate-500">· {mine.school}</span>
                        </p>
                        <p className="text-xs text-slate-600 mt-0.5 flex flex-wrap items-center gap-x-1.5 gap-y-0.5">
                          <span className="font-semibold text-[#1e3a8a]">{mine.level}</span>
                          {!isPrimaryLevel(mine.level) && (
                            <>
                              <span aria-hidden="true">·</span>
                              <span className="font-semibold text-[#c8102e]">{mine.subject}</span>
                            </>
                          )}
                          <span aria-hidden="true">·</span>
                          <span>
                            {mine.currentPalika}
                            {mine.currentWard ? `, ${formatWardLabel(mine.currentWard)}` : ''} →{' '}
                            {mine.desiredLocations.map((l) => l.palika).join(', ')}
                          </span>
                        </p>
                      </div>
                      <MatchedToggleSwitch
                        id={`dashboard-hide-toggle-${mine.id}`}
                        checked={Boolean(mine.isHidden)}
                        onChange={() => handleToggleHidden(mine.id)}
                      />
                    </div>
                    <div className="flex flex-wrap items-center gap-2 pt-2.5 border-t border-slate-200/80">
                      <button
                        type="button"
                        onClick={() => handleOpenEdit(mine)}
                        className="inline-flex items-center gap-1.5 bg-white hover:bg-blue-50 text-[#1e3a8a] border border-blue-200 text-xs font-semibold px-3.5 py-2 rounded-lg transition-colors whitespace-nowrap cursor-pointer"
                      >
                        <Pencil className="w-3.5 h-3.5" />
                        विवरण सच्याउनुहोस् (Edit Profile)
                      </button>
                      <button
                        type="button"
                        onClick={() => handleRequestDeleteOwn(mine)}
                        className="inline-flex items-center gap-1.5 bg-red-600 hover:bg-red-700 text-white text-xs font-semibold px-3.5 py-2 rounded-lg transition-colors whitespace-nowrap cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                        आवेदन हटाउनुहोस् (Delete Application)
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}
        </section>

        {/* Privacy-Safe KPI Summary Strip */}
        <section
          aria-label="व्यक्तिगत सरुवा तथ्याङ्क"
          className="grid grid-cols-2 lg:grid-cols-4 bg-white border border-slate-200 rounded-xl divide-y lg:divide-y-0 lg:divide-x divide-slate-200 overflow-hidden"
        >
          <div className="px-5 py-4">
            <div className="text-xs font-semibold text-slate-500">मेरा सक्रिय आवेदन</div>
            <div className="text-2xl font-bold text-[#172554] mt-1 tabular-nums">
              {toNepaliDigits(stats.myActive)}
            </div>
          </div>
          <div className="px-5 py-4 border-l border-slate-200 lg:border-l-0">
            <div className="text-xs font-semibold text-slate-500">२-जना सीधा म्याच</div>
            <div className="text-2xl font-bold text-emerald-700 mt-1 tabular-nums">
              {toNepaliDigits(stats.direct)}
            </div>
          </div>
          <div className="px-5 py-4">
            <div className="text-xs font-semibold text-slate-500">३-जना चक्रीय म्याच</div>
            <div className="text-2xl font-bold text-teal-700 mt-1 tabular-nums">
              {toNepaliDigits(stats.threeWay)}
            </div>
          </div>
          <div className="px-5 py-4 border-l border-slate-200 lg:border-l-0">
            <div className="text-xs font-semibold text-slate-500">४-जना चक्रीय म्याच</div>
            <div className="text-2xl font-bold text-indigo-700 mt-1 tabular-nums">
              {toNepaliDigits(stats.fourWay)}
            </div>
          </div>
        </section>

        {/* Main Workspace: Strict Mutual Matches / Saved Matches / My Applications */}
        <section
          id="directory-section"
          ref={resultsRef}
          aria-label="मेरा पारस्परिक म्याच सूची"
          className="scroll-mt-20 space-y-4"
        >
          {/* Toolbar */}
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div
              role="tablist"
              aria-label="सूची प्रकार"
              className="inline-flex flex-wrap items-center gap-1 p-1 bg-slate-200/80 rounded-lg"
            >
              {tabs.map((tab) => {
                const isActive = activeTab === tab.key;
                return (
                  <button
                    key={tab.key}
                    type="button"
                    role="tab"
                    aria-selected={isActive}
                    onClick={() => setActiveTab(tab.key)}
                    className={`px-3.5 py-1.5 text-xs sm:text-sm font-semibold rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                      isActive
                        ? 'bg-white text-[#172554] shadow-xs'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    {tab.label}
                  </button>
                );
              })}
            </div>

            <p className="text-xs sm:text-sm font-medium text-slate-600 tabular-nums">
              {activeTab === 'matches'
                ? `${toNepaliDigits(myMutualMatches.length)} वटा सीधा म्याच`
                : activeTab === 'threeWay'
                ? `${toNepaliDigits(myThreeWayLoops.length)} वटा ३-पक्षीय चेन`
                : activeTab === 'fourWay'
                ? `${toNepaliDigits(myFourWayLoops.length)} वटा ४-पक्षीय चेन`
                : activeTab === 'saved'
                ? `${toNepaliDigits(savedMutualMatches.length)} वटा सुरक्षित म्याच`
                : `${toNepaliDigits(myListings.length)} वटा मेरा आवेदन`}
            </p>
          </div>

          {/* State 1: Not signed in OR applicant has NOT submitted their own profile yet */}
          {!user ? (
            <div className="bg-white border border-dashed border-slate-300 rounded-xl px-6 py-12 text-center space-y-4">
              <div className="w-12 h-12 rounded-full bg-blue-50 border border-blue-200 text-[#1e3a8a] mx-auto grid place-items-center">
                <LogIn className="w-6 h-6" />
              </div>
              <div className="space-y-1.5 max-w-xl mx-auto">
                <h2 className="text-lg font-bold text-[#172554]">
                  डेटाबेसमा जडान गरी म्याच हेर्न Google लगइन गर्नुहोस्
                </h2>
                <p className="text-xs text-slate-600">
                  तपाईंको सरुवा विवरण सुरक्षित रूपमा डेटाबेसमा भण्डारण हुन्छ र १००% मिल्ने शिक्षक
                  भेटिनासाथ यहाँ देखिन्छ।
                </p>
              </div>
              <button
                type="button"
                onClick={() => void handleSignIn()}
                className="inline-flex items-center gap-2 bg-[#1e3a8a] hover:bg-[#172554] text-white text-sm font-semibold px-5 py-2.5 rounded-lg transition-colors cursor-pointer"
              >
                <LogIn className="w-4 h-4" />
                Google बाट लगइन गर्नुहोस्
              </button>
            </div>
          ) : myListings.length === 0 ? (
            <div className="bg-white border border-dashed border-slate-300 rounded-xl px-6 py-12 text-center space-y-4">
              <div className="w-12 h-12 rounded-full bg-blue-50 border border-blue-200 text-[#1e3a8a] mx-auto grid place-items-center">
                <UserPlus className="w-6 h-6" />
              </div>
              <div className="space-y-1.5 max-w-xl mx-auto">
                <h2 className="text-lg font-bold text-[#172554]">
                  पारस्परिक म्याच हेर्न पहिले आफ्नो सरुवा विवरण भर्नुहोस्
                </h2>
                <p className="text-sm text-slate-600">
                  (Please submit your profile first to see your mutual matches.)
                </p>
                <p className="text-xs text-slate-500 pt-1">
                  तपाईंको तह, विषय, हाल कार्यरत पालिका र जान चाहेको पालिका भरेपछि मात्र १००% मिल्ने
                  शिक्षकहरूको विवरण यहाँ देखाइनेछ।
                </p>
              </div>
              <button
                type="button"
                onClick={() => setPostModalOpen(true)}
                className="inline-flex items-center gap-2 bg-[#c8102e] hover:bg-[#a50d26] text-white text-sm font-semibold px-5 py-2.5 rounded-lg transition-colors cursor-pointer"
              >
                <Plus className="w-4 h-4" strokeWidth={2.5} />
                आफ्नो सरुवा विवरण भर्नुहोस्
              </button>
            </div>
          ) : (activeTab === 'matches' || activeTab === 'threeWay' || activeTab === 'fourWay') &&
            myActiveListings.length === 0 ? (
            /* State 2: Applicant has hidden their own profile (matched) */
            <div className="bg-white border border-slate-300 rounded-xl px-6 py-10 text-center space-y-3">
              <div className="w-12 h-12 rounded-full bg-slate-100 border border-slate-300 text-slate-600 mx-auto grid place-items-center">
                <EyeOff className="w-6 h-6" />
              </div>
              <h2 className="text-base font-bold text-slate-900">
                तपाईंको सरुवा प्रोफाइल हाल लुकाइएको (Matched / Hidden) अवस्थामा छ
              </h2>
              <p className="text-sm text-slate-600 max-w-xl mx-auto">
                सरुवा भइसकेकाले तपाईंको विवरण सार्वजनिक म्याच प्रणालीबाट हटाइएको छ। पुनः नयाँ म्याच
                हेर्न माथि वा "मेरा आवेदन" बाट प्रोफाइल सक्रिय गर्नुहोस्।
              </p>
              <button
                type="button"
                onClick={() => setActiveTab('mine')}
                className="inline-flex items-center gap-1.5 bg-[#1e3a8a] hover:bg-[#172554] text-white text-xs font-semibold px-4 py-2 rounded-lg transition-colors cursor-pointer"
              >
                मेरा आवेदन खोल्नुहोस्
              </button>
            </div>
          ) : activeTab === 'matches' && myMutualMatches.length === 0 ? (
            /* State 3: Submitted active profile, but no 2-Way direct mutual match exists yet */
            <div className="bg-white border border-dashed border-slate-300 rounded-xl px-6 py-12 text-center space-y-3">
              <div className="w-12 h-12 rounded-full bg-emerald-50 border border-emerald-200 text-emerald-700 mx-auto grid place-items-center">
                <ShieldCheck className="w-6 h-6" />
              </div>
              <h2 className="text-base sm:text-lg font-bold text-[#172554] max-w-2xl mx-auto leading-snug">
                हालसम्म तपाईंको पालिका र विषयसँग १००% मिल्ने पारस्परिक म्याच भेटिएको छैन। म्याच हुने
                बित्तिकै यहाँ विवरण देखिनेछ।
              </h2>
              <p className="text-xs text-slate-500 max-w-lg mx-auto">
                तपाईंले आवेदन दर्ता गरिसक्नुभएको छ। नयाँ मिल्ने शिक्षक दर्ता हुनासाथ माथि रातो घण्टी
                (Notification Bell) मा सूचना आउनेछ।
              </p>
              <div className="pt-2 flex flex-wrap items-center justify-center gap-2.5">
                {myThreeWayLoops.length > 0 && (
                  <button
                    type="button"
                    onClick={() => setActiveTab('threeWay')}
                    className="inline-flex items-center gap-1.5 bg-teal-700 hover:bg-teal-800 text-white text-xs font-semibold px-4 py-2 rounded-lg transition-colors cursor-pointer"
                  >
                    ३-जना चक्रीय म्याच भेटियो ({toNepaliDigits(myThreeWayLoops.length)})
                  </button>
                )}
                {myFourWayLoops.length > 0 && (
                  <button
                    type="button"
                    onClick={() => setActiveTab('fourWay')}
                    className="inline-flex items-center gap-1.5 bg-indigo-700 hover:bg-indigo-800 text-white text-xs font-semibold px-4 py-2 rounded-lg transition-colors cursor-pointer"
                  >
                    ४-जना चक्रीय म्याच भेटियो ({toNepaliDigits(myFourWayLoops.length)})
                  </button>
                )}
                <button
                  type="button"
                  onClick={handleOpenDocumentsFromHeader}
                  className="inline-flex items-center gap-1.5 bg-white hover:bg-slate-50 text-[#172554] border border-slate-300 text-xs font-semibold px-4 py-2 rounded-lg transition-colors cursor-pointer"
                >
                  <FileText className="w-3.5 h-3.5 text-[#c8102e]" />
                  अनुसूची–१७ तयारी गर्नुहोस्
                </button>
                <button
                  type="button"
                  onClick={handleOpenNewPost}
                  className="inline-flex items-center gap-1.5 bg-[#1e3a8a] hover:bg-[#172554] text-white text-xs font-semibold px-4 py-2 rounded-lg transition-colors cursor-pointer"
                >
                  <Plus className="w-3.5 h-3.5" />
                  अर्को प्राथमिकता आवेदन थप्नुहोस्
                </button>
              </div>
            </div>
          ) : activeTab === 'threeWay' ? (
            myThreeWayLoops.length === 0 ? (
              <div className="bg-white border border-dashed border-slate-300 rounded-xl px-6 py-12 text-center space-y-2">
                <h2 className="text-base font-bold text-[#172554]">
                  हाल तपाईंको रुटमा ३-जना चक्रीय म्याच (A → B → C → A) भेटिएको छैन
                </h2>
                <p className="text-xs text-slate-600 max-w-lg mx-auto">
                  थप शिक्षकहरूले आवेदन दर्ता गर्नासाथ ३-जनाबीचको बन्द चक्र बनेमा यहाँ पूरा विवरण,
                  फोन नम्बर र WhatsApp बटन देखिनेछ।
                </p>
              </div>
            ) : (
              <div className="space-y-4">
                {myThreeWayLoops.map((loop) => (
                  <CyclicLoopCard
                    key={loop.id}
                    wayCount={3}
                    applicant={loop.applicant}
                    members={loop.members}
                    level={loop.level}
                    subject={loop.subject}
                    onViewDetails={(l) => setSelectedListingId(l.id)}
                    onCopied={() => pushToast('३-पक्षीय समूह सन्देश क्लिपबोर्डमा कपी भयो!', 'success')}
                  />
                ))}
              </div>
            )
          ) : activeTab === 'fourWay' ? (
            myFourWayLoops.length === 0 ? (
              <div className="bg-white border border-dashed border-slate-300 rounded-xl px-6 py-12 text-center space-y-2">
                <h2 className="text-base font-bold text-[#172554]">
                  हाल तपाईंको रुटमा ४-जना चक्रीय म्याच (A → B → C → D → A) भेटिएको छैन
                </h2>
                <p className="text-xs text-slate-600 max-w-lg mx-auto">
                  थप शिक्षकहरूले आवेदन दर्ता गर्नासाथ ४-जनाबीचको बन्द चक्र बनेमा यहाँ पूरा विवरण,
                  फोन नम्बर र WhatsApp बटन देखिनेछ।
                </p>
              </div>
            ) : (
              <div className="space-y-4">
                {myFourWayLoops.map((loop) => (
                  <CyclicLoopCard
                    key={loop.id}
                    wayCount={4}
                    applicant={loop.applicant}
                    members={loop.members}
                    level={loop.level}
                    subject={loop.subject}
                    onViewDetails={(l) => setSelectedListingId(l.id)}
                    onCopied={() => pushToast('४-पक्षीय समूह सन्देश क्लिपबोर्डमा कपी भयो!', 'success')}
                  />
                ))}
              </div>
            )
          ) : activeTab === 'saved' && savedMutualMatches.length === 0 ? (
            <div className="bg-white border border-dashed border-slate-300 rounded-xl px-6 py-10 text-center space-y-2">
              <h2 className="text-base font-bold text-slate-900">
                हाल कुनै सुरक्षित पारस्परिक म्याच छैन
              </h2>
              <p className="text-sm text-slate-600">
                १००% पारस्परिक म्याच भेटिएपछि "सेभ" बटन थिचेर यहाँ सुरक्षित राख्न सक्नुहुन्छ।
              </p>
            </div>
          ) : (
            /* Populated Grid: ONLY applicant's own listings OR verified 100% mutual matches */
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {currentTabItems.map((item) => {
                const isMutual = !item.isMine && myMutualMatchIds.has(item.id);
                const ownPartnerCount =
                  item.isMine && !item.isHidden
                    ? myMutualMatches.filter((other) => isMutualMatchBetween(item, other)).length
                    : isMutual
                    ? 1
                    : 0;
                return (
                  <ListingCard
                    key={item.id}
                    listing={item}
                    isSaved={savedIds.includes(item.id)}
                    mutualPartnerCount={ownPartnerCount}
                    matchKind={isMutual ? 'exact' : 'none'}
                    showFullContact={isMutual}
                    hasRequestedContact={Boolean(contactRequests[item.id])}
                    onViewDetails={(l) => setSelectedListingId(l.id)}
                    onToggleSave={handleToggleSave}
                    onToggleHidden={handleToggleHidden}
                    onEdit={item.isMine ? handleOpenEdit : undefined}
                    onOpenDocuments={isMutual ? handleOpenDocumentsForPartner : undefined}
                    onStartChat={isMutual ? handleStartChatForListing : undefined}
                    onStartCall={isMutual ? handleStartCallForListing : undefined}
                    onRequestDelete={handleRequestDeleteOwn}
                  />
                );
              })}
            </div>
          )}
        </section>

        {/* Public / Applicant Saruwa Notices & Updates Section */}
        <section
          id="notices-section"
          aria-label="ताजा सरुवा सूचना तथा समाचार"
          className="bg-white border border-slate-200 rounded-xl p-5 sm:p-6 scroll-mt-20"
        >
          <NoticeBoard
            notices={notices}
            reportedIds={reportedIds}
            onOpenShareModal={() => {
              if (!user) {
                pushToast('सूचना सेयर गर्न पहिले Google लगइन गर्नुहोस्।', 'warning');
                void handleSignIn();
                return;
              }
              setShareModalOpen(true);
            }}
            onReportNotice={handleReportNotice}
            onSelectNotice={handleOpenNotice}
          />
        </section>
      </main>

      <footer className="mt-10 bg-white border-t border-slate-200">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 py-5 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 text-xs text-slate-600">
          <div className="space-y-1">
            <p>
              <strong className="text-slate-900">शिक्षक पारस्परिक सरुवा सहजीकरण</strong> — गोपनीयता
              सुरक्षित सरुवा प्लेटफर्म। यहाँ तपाईंको विवरणसँग १००% पारस्परिक म्याच भएका शिक्षकहरू मात्र
              देखिन्छन्।
            </p>
            <p className="text-[11px] text-slate-500">
              © २०२६ शिक्षक पारस्परिक सरुवा सहजीकरण · सर्वाधिकार सुरक्षित।
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2 self-start sm:self-auto">
            <button
              type="button"
              onClick={() => setQrModalOpen(true)}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md border border-slate-300 bg-white hover:bg-slate-50 text-[#172554] font-semibold transition-colors whitespace-nowrap cursor-pointer"
            >
              <QrCode className="w-3.5 h-3.5 text-[#1e3a8a]" />
              Donate Developer
            </button>
            <button
              type="button"
              onClick={() => {
                if (!user) {
                  pushToast('सहायता अनुरोध पठाउन पहिले Google लगइन गर्नुहोस्।', 'warning');
                  void handleSignIn();
                  return;
                }
                setSupportModalOpen(true);
              }}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md border border-slate-300 bg-white hover:bg-slate-50 text-slate-700 font-semibold transition-colors whitespace-nowrap cursor-pointer"
            >
              <LifeBuoy className="w-3.5 h-3.5 text-[#c8102e]" />
              सहायता अनुरोध पठाउनुहोस्
            </button>
          </div>
        </div>
      </footer>

      {/* Modals */}
      <NoticeDetailModal
        notice={selectedNotice}
        isReported={selectedNotice ? reportedIds.includes(selectedNotice.id) : false}
        onReport={handleReportNotice}
        onClose={() => setSelectedNotice(null)}
        onShared={(msg) => pushToast(msg, 'success')}
      />

      <ShareNoticeModal
        isOpen={shareModalOpen}
        defaultAuthorName={myListings[0]?.name ?? ''}
        onClose={() => setShareModalOpen(false)}
        onSubmit={handleShareNotice}
      />

      <PostRequestModal
        isOpen={postModalOpen}
        initialListing={editingListing}
        onClose={() => {
          setPostModalOpen(false);
          setEditingListing(null);
        }}
        onSubmit={handleSaveListing}
      />

      <DetailModal
        listing={selectedListing}
        mutualPartners={selectedMutualPartners}
        isContactUnlocked={isSelectedContactUnlocked}
        contactRequest={selectedListing ? contactRequests[selectedListing.id] ?? null : null}
        onSendContactRequest={(listingId, note) => {
          sendContactRequest(listingId, note);
          pushToast('सम्पर्क अनुरोध सफलतापूर्वक पठाइयो!', 'success');
        }}
        onCancelContactRequest={(listingId) => {
          cancelContactRequest(listingId);
          pushToast('सम्पर्क अनुरोध रद्द गरियो।');
        }}
        onToggleHidden={handleToggleHidden}
        onJumpToMatcher={() => {
          setSelectedListingId(null);
          window.setTimeout(() => scrollTo('matcher-section'), 50);
        }}
        onOpenDocuments={(listing, partner) => {
          setSelectedListingId(null);
          if (listing.isMine) {
            setDocModalState({
              isOpen: true,
              source: listing,
              partner: partner ?? myMutualMatches.find((m) => isMutualMatchBetween(listing, m)) ?? null,
            });
          } else {
            const matchedMine = matchedMineByPartnerId.get(listing.id) ?? myActiveListings[0] ?? null;
            setDocModalState({
              isOpen: true,
              source: matchedMine,
              partner: listing,
            });
          }
        }}
        onStartChat={isSelectedContactUnlocked ? handleStartChatForListing : undefined}
        onStartCall={isSelectedContactUnlocked ? handleStartCallForListing : undefined}
        onClose={() => setSelectedListingId(null)}
        onCopied={() => pushToast('सन्देश क्लिपबोर्डमा कपी भयो!', 'success')}
      />

      {/* Scoped PDF generator: only receives applicant's own profile(s) and 100% matched partners */}
      <DocumentsModal
        isOpen={docModalState.isOpen}
        sourceListing={docModalState.source}
        partnerListing={docModalState.partner}
        allListings={visibleListingsForApplicant}
        onClose={() => setDocModalState((prev) => ({ ...prev, isOpen: false }))}
        onPrinted={() =>
          pushToast('प्रिन्ट विन्डो खुल्दैछ — PDF को लागि "Save as PDF" छान्नुहोस्।', 'success')
        }
      />

      <GuideModal
        isOpen={guideModalOpen}
        onClose={() => setGuideModalOpen(false)}
      />

      <ConfirmModal
        isOpen={Boolean(pendingDelete)}
        title="आवेदन हटाउने पुष्टि"
        description="के तपाईं निश्चित रूपमा आफ्नो सरुवा आवेदन हटाउन चाहनुहुन्छ? हटाएपछि तपाईंको विवरण र पारस्परिक म्याच सूचीबाट हट्नेछ।"
        confirmLabel="हो, हटाउनुहोस् (Yes, Delete)"
        cancelLabel="रद्द गर्नुहोस् (Cancel)"
        onConfirm={() => void handleConfirmDelete()}
        onCancel={() => setPendingDelete(null)}
      />

      <SupportRequestModal
        isOpen={supportModalOpen}
        defaultName={myListings[0]?.name ?? user?.displayName ?? ''}
        onClose={() => setSupportModalOpen(false)}
        onSubmitted={(msg) => pushToast(msg, 'success')}
        onRequireLogin={() => void handleSignIn()}
      />

      <AdminDashboard
        isOpen={adminModalOpen}
        notices={notices}
        onClose={() => setAdminModalOpen(false)}
        onNoticeDeleted={removeNoticeLocally}
        onToast={pushToast}
      />

      <QRShareModal
        isOpen={qrModalOpen}
        onClose={() => setQrModalOpen(false)}
      />

      <MatchInboxModal
        isOpen={inboxOpen}
        onClose={() => setInboxOpen(false)}
        onOpenChat={(partner) => setActiveChatPartner(partner)}
        onStartCall={handleStartCallForPartner}
      />

      <MatchChatModal
        partner={activeChatPartner}
        onClose={() => setActiveChatPartner(null)}
        onStartCall={handleStartCallForPartner}
      />

      <CallModal
        session={activeCall}
        onClose={() => setActiveCall(null)}
        onEnded={(msg) => pushToast(msg)}
      />

      <OfflineIndicator />

      {/* Toast Notifications */}
      <div
        aria-live="polite"
        aria-atomic="true"
        className="fixed bottom-4 right-4 z-[60] flex flex-col gap-2 max-w-[calc(100vw-2rem)]"
      >
        {toasts.map((toast) => (
          <div
            key={toast.id}
            className={`px-4 py-3 rounded-lg text-sm font-medium shadow-lg border transition-opacity ${
              toast.variant === 'success'
                ? 'bg-emerald-900 border-emerald-700 text-white'
                : toast.variant === 'warning'
                ? 'bg-amber-900 border-amber-700 text-white'
                : 'bg-slate-900 border-slate-700 text-white'
            }`}
          >
            {toast.text}
          </div>
        ))}
      </div>
    </div>
  );
}
