import { lazy, Suspense, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  BarChart3,
  BellRing,
  CheckCircle2,
  EyeOff,
  FileText,
  LifeBuoy,
  Lock,
  LogIn,
  MessageCircle,
  Pencil,
  Phone,
  Plus,
  QrCode,
  RefreshCw,
  ShieldCheck,
  Trash2,
  UserPlus,
  Video,
  X,
} from 'lucide-react';
import { useAuth } from './components/AuthProvider';
import { collection, limit, onSnapshot, query, where } from 'firebase/firestore';
import type { ActiveCallSession } from './components/CallModal';
import { ConfirmModal } from './components/ConfirmModal';
import { ConsentSignInModal } from './components/ConsentSignInModal';
import { CyclicLoopCard } from './components/CyclicLoopCard';
import { DetailModal } from './components/DetailModal';
import { Header } from './components/Header';
import { ListingCard } from './components/ListingCard';
import { MatchedToggleSwitch } from './components/MatchedToggleSwitch';
import { NoticeBoard } from './components/NoticeBoard';
import { NoticeDetailModal } from './components/NoticeDetailModal';
import { NoticeTicker } from './components/NoticeTicker';
import { OfflineIndicator } from './components/OfflineIndicator';
import { PostRequestModal } from './components/PostRequestModal';
import { PublicMatchesList } from './components/PublicMatchesList';
import type { ReportBlockTarget } from './components/ReportBlockModal';
import { ShareNoticeModal, type ShareNoticePayload } from './components/ShareNoticeModal';
import { SupportRequestModal } from './components/SupportRequestModal';

const AdminDashboard = lazy(() =>
  import('./components/AdminDashboard').then((m) => ({ default: m.AdminDashboard }))
);
const CallModal = lazy(() =>
  import('./components/CallModal').then((m) => ({ default: m.CallModal }))
);
const DemandSummaryModal = lazy(() =>
  import('./components/DemandSummaryModal').then((m) => ({ default: m.DemandSummaryModal }))
);
const DocumentsModal = lazy(() =>
  import('./components/DocumentsModal').then((m) => ({ default: m.DocumentsModal }))
);
const GuideModal = lazy(() =>
  import('./components/GuideModal').then((m) => ({ default: m.GuideModal }))
);
const MatchChatModal = lazy(() =>
  import('./components/MatchChatModal').then((m) => ({ default: m.MatchChatModal }))
);
const MatchInboxModal = lazy(() =>
  import('./components/MatchInboxModal').then((m) => ({ default: m.MatchInboxModal }))
);
const QRShareModal = lazy(() =>
  import('./components/QRShareModal').then((m) => ({ default: m.QRShareModal }))
);
const ReportBlockModal = lazy(() =>
  import('./components/ReportBlockModal').then((m) => ({ default: m.ReportBlockModal }))
);
const TransferTrackerModal = lazy(() =>
  import('./components/TransferTrackerModal').then((m) => ({ default: m.TransferTrackerModal }))
);
import {
  ADMIN_COUNTS,
  formatWardLabel,
  isPrimaryLevel,
  toNepaliDigits,
} from './data/nepalAdminData';
import { useNoticesStore } from './hooks/useNoticesStore';
import { useTransferStore } from './hooks/useTransferStore';
import { db, isQuotaExceededError, makeChatId } from './lib/firebase';
import type {
  ApplicantFourWayLoop,
  ApplicantThreeWayLoop,
  CallType,
  ChatPartner,
  MatchCallRecord,
  MatchChatSummary,
  MatchEvaluation,
  MatchNotification,
  ReportReason,
  SaruwaNotice,
  ToastMessage,
  TransferListing,
} from './types';
import {
  clearAllAppCaches,
  isInQuotaCooldown,
  markQuotaCooldown,
} from './utils/cache';
import {
  evaluateMutualMatchScore,
  findApplicantFourWayLoops,
  findApplicantThreeWayLoops,
} from './utils/matching';
import { syncPublicMatchPair } from './utils/publicMatches';

type PortalTab = 'matches' | 'threeWay' | 'fourWay' | 'requests' | 'saved' | 'mine';

export default function App() {
  const { user, signingIn, signInWithGoogle } = useAuth();
  const {
    listings,
    quotaExceeded: transferQuotaExceeded,
    savedIds,
    consentAccepted,
    contactRequests,
    incomingRequests,
    blockedUsers,
    notifications,
    dismissedNotificationIds,
    recordConsent,
    addListing,
    updateListing,
    toggleListingHidden,
    deleteListing,
    toggleSave,
    sendContactRequest,
    cancelContactRequest,
    respondToContactRequest,
    blockUser,
    unblockUser,
    submitUserReport,
    addNotifications,
    markNotificationRead,
    markAllNotificationsRead,
    clearNotifications,
  } = useTransferStore();

  const [activeTab, setActiveTab] = useState<PortalTab>('matches');

  const [postModalOpen, setPostModalOpen] = useState(false);
  const [consentModalOpen, setConsentModalOpen] = useState(false);
  const [pendingConsentSave, setPendingConsentSave] = useState(false);
  const [editingListing, setEditingListing] = useState<TransferListing | null>(null);
  const [guideModalOpen, setGuideModalOpen] = useState(false);
  const [shareModalOpen, setShareModalOpen] = useState(false);
  const [adminModalOpen, setAdminModalOpen] = useState(false);
  const [supportModalOpen, setSupportModalOpen] = useState(false);
  const [qrModalOpen, setQrModalOpen] = useState(false);
  const [inboxOpen, setInboxOpen] = useState(false);
  const [demandOpen, setDemandOpen] = useState(false);
  const [activeChatPartner, setActiveChatPartner] = useState<ChatPartner | null>(null);
  const activeChatRef = useRef<ChatPartner | null>(null);
  activeChatRef.current = activeChatPartner;
  const [trackerState, setTrackerState] = useState<{
    partner: ChatPartner;
    myListingId: string | null;
  } | null>(null);
  const [reportTarget, setReportTarget] = useState<ReportBlockTarget | null>(null);
  const [liveChats, setLiveChats] = useState<MatchChatSummary[]>([]);
  const [seenChatMap, setSeenChatMap] = useState<Record<string, number>>({});
  const seenChatMapRef = useRef<Record<string, number>>({});
  seenChatMapRef.current = seenChatMap;
  const notifiedChatVersionsRef = useRef<Map<string, number>>(new Map());
  const [activeCall, setActiveCall] = useState<ActiveCallSession | null>(null);
  const activeCallRef = useRef<ActiveCallSession | null>(null);
  activeCallRef.current = activeCall;
  const blockedUserIds = useMemo(
    () => new Set(blockedUsers.map((b) => b.blockedUserId)),
    [blockedUsers]
  );
  const blockedUserIdsRef = useRef<Set<string>>(blockedUserIds);
  blockedUserIdsRef.current = blockedUserIds;
  const [publicMatchesRefresh, setPublicMatchesRefresh] = useState(0);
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

  const runGoogleSignIn = useCallback(
    async (withConsent: boolean) => {
      const res = await signInWithGoogle();
      if (!res.ok && res.error) {
        pushToast(res.error, 'warning');
      } else if (res.ok) {
        if (withConsent) {
          try {
            window.localStorage.setItem('shikshak_signup_consent_v1', '1');
          } catch {
            // Ignore storage errors
          }
          setPendingConsentSave(true);
        }
        setConsentModalOpen(false);
        pushToast('Google लगइन सफल भयो!', 'success');
      }
    },
    [signInWithGoogle, pushToast]
  );

  useEffect(() => {
    if (!user || !pendingConsentSave) return;
    setPendingConsentSave(false);
    void recordConsent();
  }, [user, pendingConsentSave, recordConsent]);

  const handleSignIn = useCallback(async () => {
    let alreadyConsented = false;
    try {
      alreadyConsented = window.localStorage.getItem('shikshak_signup_consent_v1') === '1';
    } catch {
      alreadyConsented = false;
    }
    if (!alreadyConsented) {
      setConsentModalOpen(true);
      return;
    }
    await runGoogleSignIn(false);
  }, [runGoogleSignIn]);

  const {
    notices,
    loading: noticesLoading,
    loadError: noticesLoadError,
    quotaExceeded: noticesQuotaExceeded,
    unreadNoticeIds,
    reportedIds,
    refreshNotices,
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

  // STRICT APPLICANT-ONLY VISIBILITY WITH 100% / 80% / 50% SCORING:
  // - 100%, 80% & 50% direct matches + 3/4-way loops: auto-unlocked chat/audio/video.
  const {
    myMutualMatches,
    myMutualMatchIds,
    matchEvalByPartnerId,
    matchedMineByPartnerId,
    myThreeWayLoops,
    myFourWayLoops,
    allowedPartnerIds,
    autoUnlockedPartnerIds,
    allAllowedPartners,
    matchCountsByScore,
  } = useMemo(() => {
    const directMatches: TransferListing[] = [];
    const directIds = new Set<string>();
    const evalMap = new Map<string, MatchEvaluation>();
    const mineMap = new Map<string, TransferListing>();
    const threeWay: ApplicantThreeWayLoop[] = [];
    const fourWay: ApplicantFourWayLoop[] = [];
    const allowedIds = new Set<string>();
    const autoUnlockedIds = new Set<string>();
    const allowedList: TransferListing[] = [];
    const counts = { exact: 0, close: 0, district: 0 };
    const pool = activeListings.filter(
      (item) => !item.isMine && !(item.ownerId && blockedUserIds.has(item.ownerId))
    );

    const registerAllowed = (
      teacher: TransferListing,
      mine: TransferListing,
      autoUnlock: boolean
    ) => {
      if (!mineMap.has(teacher.id)) {
        mineMap.set(teacher.id, mine);
      }
      if (!allowedIds.has(teacher.id)) {
        allowedIds.add(teacher.id);
        allowedList.push(teacher);
      }
      if (autoUnlock) {
        autoUnlockedIds.add(teacher.id);
      }
    };

    if (myActiveListings.length === 0) {
      return {
        myMutualMatches: directMatches,
        myMutualMatchIds: directIds,
        matchEvalByPartnerId: evalMap,
        matchedMineByPartnerId: mineMap,
        myThreeWayLoops: threeWay,
        myFourWayLoops: fourWay,
        allowedPartnerIds: allowedIds,
        autoUnlockedPartnerIds: autoUnlockedIds,
        allAllowedPartners: allowedList,
        matchCountsByScore: counts,
      };
    }

    // 1. Direct 2-Way Scored Matches (100% / 80% / 50%)
    for (const other of pool) {
      let bestEval: MatchEvaluation = { score: 0, tier: 'none', reason: '' };
      let bestMine: TransferListing | null = null;
      for (const mine of myActiveListings) {
        const evaluated = evaluateMutualMatchScore(mine, other);
        if (evaluated.score > bestEval.score) {
          bestEval = evaluated;
          bestMine = mine;
          if (bestEval.score === 100) break;
        }
      }
      if (bestMine && bestEval.score >= 50) {
        directMatches.push(other);
        directIds.add(other.id);
        evalMap.set(other.id, bestEval);
        if (bestEval.score === 100) counts.exact += 1;
        else if (bestEval.score === 80) counts.close += 1;
        else counts.district += 1;
        // 100%, 80%, and 50% all auto-unlock chat/audio/video
        registerAllowed(other, bestMine, bestEval.score >= 50);
      }
    }

    directMatches.sort(
      (a, b) =>
        (evalMap.get(b.id)?.score ?? 0) - (evalMap.get(a.id)?.score ?? 0)
    );

    // 2. Closed 3-Way Loops (A -> B -> C -> A) and 4-Way Loops (A -> B -> C -> D -> A)
    const registerLoopMemberEval = (
      m: TransferListing,
      score: 100 | 80 | 50,
      reason: string
    ) => {
      const prev = evalMap.get(m.id);
      if (!prev || score > prev.score) {
        evalMap.set(m.id, {
          score,
          tier: score === 100 ? 'exact' : score === 80 ? 'close' : 'district',
          reason,
        });
      }
    };

    for (const mine of myActiveListings) {
      const loops3 = findApplicantThreeWayLoops(mine, pool);
      for (const loop of loops3) {
        threeWay.push(loop);
        loop.members.forEach((m) => {
          registerLoopMemberEval(m, loop.score, loop.reason);
          registerAllowed(m, mine, loop.score >= 50);
        });
      }

      const loops4 = findApplicantFourWayLoops(mine, pool);
      for (const loop of loops4) {
        fourWay.push(loop);
        loop.members.forEach((m) => {
          registerLoopMemberEval(m, loop.score, loop.reason);
          registerAllowed(m, mine, loop.score >= 50);
        });
      }
    }

    threeWay.sort((a, b) => b.score - a.score);
    fourWay.sort((a, b) => b.score - a.score);

    return {
      myMutualMatches: directMatches,
      myMutualMatchIds: directIds,
      matchEvalByPartnerId: evalMap,
      matchedMineByPartnerId: mineMap,
      myThreeWayLoops: threeWay,
      myFourWayLoops: fourWay,
      allowedPartnerIds: allowedIds,
      autoUnlockedPartnerIds: autoUnlockedIds,
      allAllowedPartners: allowedList,
      matchCountsByScore: counts,
    };
  }, [activeListings, myActiveListings, blockedUserIds]);

  // Partner listing IDs with unlocked chat/audio/video (100%, 80%, 50%, 3/4-way loops, or accepted request)
  const unlockedPartnerIds = useMemo(() => {
    const ids = new Set<string>(autoUnlockedPartnerIds);
    for (const other of allAllowedPartners) {
      if (ids.has(other.id)) continue;
      if (contactRequests[other.id]?.status === 'accepted') {
        ids.add(other.id);
        continue;
      }
      if (
        other.ownerId &&
        incomingRequests.some(
          (r) => r.status === 'accepted' && r.senderId === other.ownerId
        )
      ) {
        ids.add(other.id);
      }
    }
    return ids;
  }, [autoUnlockedPartnerIds, allAllowedPartners, contactRequests, incomingRequests]);

  // Lookup incoming request status by sender UID
  const incomingStatusBySenderId = useMemo(() => {
    const map = new Map<string, 'pending' | 'accepted' | 'declined'>();
    for (const req of incomingRequests) {
      if (!req.senderId) continue;
      const prev = map.get(req.senderId);
      if (req.status === 'accepted' || !prev) {
        map.set(req.senderId, req.status);
      } else if (req.status === 'pending' && prev === 'declined') {
        map.set(req.senderId, 'pending');
      }
    }
    return map;
  }, [incomingRequests]);

  // Scoped listings allowed for this applicant (own profiles + verified matches/loops)
  const visibleListingsForApplicant = useMemo(
    () => [...myListings, ...allAllowedPartners],
    [myListings, allAllowedPartners]
  );

  // Automatically notify applicant when a new 100%, 80%, or 50% match exists for their active profile
  useEffect(() => {
    if (myActiveListings.length === 0) return;

    const existingIds = new Set(notifications.map((n) => n.id));
    const dismissedIds = new Set(dismissedNotificationIds);
    const today = new Date().toLocaleDateString('en-CA');
    const newlyFound: MatchNotification[] = [];

    myActiveListings.forEach((mine) => {
      activeListings.forEach((other) => {
        if (other.id === mine.id || other.isMine) return;
        const evaluation = evaluateMutualMatchScore(mine, other);
        if (evaluation.score < 50) return;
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
          message:
            evaluation.score === 100
              ? 'तपाईंको पालिकामा नयाँ १००% पारस्परिक म्याच भेटियो!'
              : evaluation.score === 80
              ? 'नजिकको जिल्लान्तरमा नयाँ ८०% म्याच भेटियो!'
              : 'नयाँ ५०% जिल्ला स्तरको म्याच भेटियो!',
          createdAt: today,
          read: false,
        });
      });
    });

    if (newlyFound.length > 0) {
      addNotifications(newlyFound);
      pushToast('तपाईंको प्रोफाइलसँग नयाँ म्याच भेटियो!', 'success');
    }
  }, [
    activeListings,
    myActiveListings,
    notifications,
    dismissedNotificationIds,
    addNotifications,
    pushToast,
  ]);

  // Publish minimal name-only matched pairs to public_matches for 50%, 80%, and 100% matches
  useEffect(() => {
    if (!user || !user.emailVerified || myMutualMatches.length === 0) return;
    let cancelled = false;

    const syncPairs = async () => {
      let changed = false;
      for (const other of myMutualMatches) {
        const evalResult = matchEvalByPartnerId.get(other.id);
        if (
          !evalResult ||
          (evalResult.score !== 100 && evalResult.score !== 80 && evalResult.score !== 50)
        ) {
          continue;
        }
        if (!other.ownerId || other.ownerId === user.uid) continue;
        if (blockedUserIds.has(other.ownerId)) continue;
        const myName =
          matchedMineByPartnerId.get(other.id)?.name ??
          myActiveListings[0]?.name ??
          myListings[0]?.name ??
          user.displayName ??
          'शिक्षक';
        const updated = await syncPublicMatchPair({
          myUid: user.uid,
          myName,
          partnerUid: other.ownerId,
          partnerName: other.name,
          matchScore: evalResult.score,
        });
        if (updated) changed = true;
      }
      if (!cancelled && changed) {
        setPublicMatchesRefresh((n) => n + 1);
      }
    };

    void syncPairs();
    return () => {
      cancelled = true;
    };
  }, [
    user,
    myMutualMatches,
    matchEvalByPartnerId,
    blockedUserIds,
    matchedMineByPartnerId,
    myActiveListings,
    myListings,
  ]);

  // Strict allowlist of UIDs eligible for private chat, audio call, and video call:
  // Includes 100% matches, 80% matches, 3/4-way loops, and ACCEPTED 50% contact requests only.
  const matchedPartnerUids = useMemo(() => {
    const uids = new Set<string>();
    allAllowedPartners.forEach((p) => {
      if (p.ownerId && unlockedPartnerIds.has(p.id)) {
        uids.add(p.ownerId);
      }
    });
    incomingRequests.forEach((r) => {
      if (r.status === 'accepted' && r.senderId) uids.add(r.senderId);
    });
    Object.values(contactRequests).forEach((req) => {
      if (req.status === 'accepted') {
        const listing = listings.find((l) => l.id === req.listingId);
        if (listing?.ownerId) uids.add(listing.ownerId);
      }
    });
    liveChats.forEach((c) => {
      if (user) {
        const otherId = c.uidA === user.uid ? c.uidB : c.uidA;
        if (otherId) uids.add(otherId);
      }
    });
    return uids;
  }, [
    allAllowedPartners,
    unlockedPartnerIds,
    incomingRequests,
    contactRequests,
    listings,
    liveChats,
    user,
  ]);

  // Guard: selected listing can only resolve if it belongs to this applicant or forms a valid match/loop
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
      return myMutualMatches.filter(
        (other) => evaluateMutualMatchScore(selectedListing, other).score >= 50
      );
    }
    if (!myMutualMatchIds.has(selectedListing.id)) return [];
    const evalScore = matchEvalByPartnerId.get(selectedListing.id)?.score ?? 0;
    if (evalScore < 50) return [];
    const pairedMine = matchedMineByPartnerId.get(selectedListing.id);
    return pairedMine ? [pairedMine] : [];
  }, [
    selectedListing,
    myMutualMatches,
    myMutualMatchIds,
    matchEvalByPartnerId,
    matchedMineByPartnerId,
  ]);

  const isSelectedContactUnlocked = useMemo(() => {
    if (!selectedListing) return false;
    return selectedListing.isMine || unlockedPartnerIds.has(selectedListing.id);
  }, [selectedListing, unlockedPartnerIds]);

  const selectedMatchEval = useMemo<MatchEvaluation>(() => {
    if (!selectedListing || selectedListing.isMine) {
      return { score: 0, tier: 'none', reason: '' };
    }
    return (
      matchEvalByPartnerId.get(selectedListing.id) ?? {
        score: 0,
        tier: 'none',
        reason: '',
      }
    );
  }, [selectedListing, matchEvalByPartnerId]);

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
      mine && !mine.isHidden
        ? myMutualMatches.find(
            (other) => evaluateMutualMatchScore(mine, other).score >= 50
          ) ?? null
        : null;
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
      if (listing.isMine || !unlockedPartnerIds.has(listing.id)) {
        pushToast(
          'यो शिक्षकसँग च्याट गर्न म्याच हुन आवश्यक छ।',
          'warning'
        );
        return;
      }
      const partner = buildChatPartner(listing);
      if (!partner || blockedUserIds.has(partner.partnerId)) {
        pushToast('यो शिक्षकसँग च्याट उपलब्ध छैन।', 'warning');
        return;
      }
      setSelectedListingId(null);
      if (user) {
        const cid = makeChatId(user.uid, partner.partnerId);
        const now = Date.now();
        setSeenChatMap((prev) => {
          const next = { ...prev, [cid]: now };
          try {
            window.localStorage.setItem(`shikshak_chat_seen_${user.uid}`, JSON.stringify(next));
          } catch {
            // Ignore
          }
          return next;
        });
      }
      setActiveChatPartner(partner);
    },
    [user, unlockedPartnerIds, blockedUserIds, buildChatPartner, pushToast, handleSignIn]
  );

  const handleQuickSendRequest = useCallback(
    (listing: TransferListing) => {
      if (!user) {
        pushToast('कुराकानी अनुरोध पठाउन पहिले Google लगइन गर्नुहोस्।', 'warning');
        void handleSignIn();
        return;
      }
      const myListing =
        matchedMineByPartnerId.get(listing.id) ?? myActiveListings[0] ?? null;
      if (!myListing) {
        pushToast('अनुरोध पठाउन पहिले सक्रिय सरुवा आवेदन हुनुपर्छ।', 'warning');
        return;
      }
      const note = `नमस्कार ${listing.name} ज्यू, शिक्षक पारस्परिक सरुवा सहजीकरणमा हामीबीच ५०% जिल्ला स्तरको म्याच भेटिएको छ। कुराकानी गर्न अनुरोध गर्दछु।`;
      void sendContactRequest(listing.id, note, myListing.id);
      pushToast('कुराकानी अनुरोध पठाइयो! स्वीकार भएपछि च्याट र कल खुल्नेछ।', 'success');
    },
    [user, matchedMineByPartnerId, myActiveListings, sendContactRequest, pushToast, handleSignIn]
  );

  const handleOpenChatPartner = useCallback(
    (partner: ChatPartner) => {
      if (!user) {
        pushToast('च्याट गर्न पहिले Google लगइन गर्नुहोस्।', 'warning');
        void handleSignIn();
        return;
      }
      if (!matchedPartnerUids.has(partner.partnerId) || blockedUserIds.has(partner.partnerId)) {
        pushToast('च्याट म्याच भएका शिक्षकहरूबीच मात्र उपलब्ध छ।', 'warning');
        return;
      }
      const cid = makeChatId(user.uid, partner.partnerId);
      const now = Date.now();
      setSeenChatMap((prev) => {
        const next = { ...prev, [cid]: now };
        try {
          window.localStorage.setItem(`shikshak_chat_seen_${user.uid}`, JSON.stringify(next));
        } catch {
          // Ignore
        }
        return next;
      });
      setActiveChatPartner(partner);
    },
    [user, matchedPartnerUids, blockedUserIds, pushToast, handleSignIn]
  );

  const handleOpenTrackerForListing = useCallback(
    (listing: TransferListing) => {
      const partner = buildChatPartner(listing);
      if (!partner) return;
      const myMatchId =
        matchedMineByPartnerId.get(listing.id)?.id ?? myActiveListings[0]?.id ?? null;
      setSelectedListingId(null);
      setTrackerState({ partner, myListingId: myMatchId });
    },
    [buildChatPartner, matchedMineByPartnerId, myActiveListings]
  );

  const handleOpenTrackerForPartner = useCallback(
    (partner: ChatPartner) => {
      setActiveChatPartner(null);
      setTrackerState({ partner, myListingId: myActiveListings[0]?.id ?? null });
    },
    [myActiveListings]
  );

  const handleReportBlockListing = useCallback((listing: TransferListing) => {
    if (!listing.ownerId) return;
    setSelectedListingId(null);
    setReportTarget({
      userId: listing.ownerId,
      listingId: listing.id,
      name: listing.name,
    });
  }, []);

  const handleReportBlockPartner = useCallback((partner: ChatPartner) => {
    setActiveChatPartner(null);
    setReportTarget({
      userId: partner.partnerId,
      name: partner.partnerName,
    });
  }, []);

  // Load saved seen chat timestamps per user
  useEffect(() => {
    if (!user) {
      setSeenChatMap({});
      setLiveChats([]);
      return;
    }
    try {
      const raw = window.localStorage.getItem(`shikshak_chat_seen_${user.uid}`);
      setSeenChatMap(raw ? (JSON.parse(raw) as Record<string, number>) : {});
    } catch {
      setSeenChatMap({});
    }
  }, [user]);

  // Real-time chat rooms listener — paused when hidden or during quota cooldown to protect free reads
  useEffect(() => {
    if (!user || isInQuotaCooldown()) return;
    const chatsQuery = query(
      collection(db, 'match_chats'),
      where('participants', 'array-contains', user.uid),
      limit(20)
    );
    let initialLoad = true;
    let unsubscribe: (() => void) | null = null;

    const attach = () => {
      if (unsubscribe || document.hidden || isInQuotaCooldown()) return;
      unsubscribe = onSnapshot(
        chatsQuery,
        (snap) => {
          const list: MatchChatSummary[] = snap.docs
            .map((d) => {
              const data = d.data();
              return {
                chatId: d.id,
                uidA: String(data.uidA ?? ''),
                uidB: String(data.uidB ?? ''),
                nameA: String(data.nameA ?? 'शिक्षक'),
                nameB: String(data.nameB ?? 'शिक्षक'),
                lastMessage: String(data.lastMessage ?? ''),
                lastSenderId: String(data.lastSenderId ?? ''),
                updatedAtMs: data.updatedAt?.toMillis ? data.updatedAt.toMillis() : 0,
              };
            })
            .sort((a, b) => b.updatedAtMs - a.updatedAtMs);
          setLiveChats(list);

          if (!initialLoad) {
            for (const chat of list) {
              const otherId = chat.uidA === user.uid ? chat.uidB : chat.uidA;
              const otherName = chat.uidA === user.uid ? chat.nameB : chat.nameA;
              if (blockedUserIdsRef.current.has(otherId)) continue;
              if (!chat.lastMessage || chat.lastSenderId === user.uid) continue;
              const prevNotified = notifiedChatVersionsRef.current.get(chat.chatId) ?? 0;
              const seenMs = seenChatMapRef.current[chat.chatId] ?? 0;
              const isCurrentlyOpen = activeChatRef.current?.partnerId === otherId;
              if (
                chat.updatedAtMs > prevNotified &&
                chat.updatedAtMs > seenMs &&
                !isCurrentlyOpen
              ) {
                notifiedChatVersionsRef.current.set(chat.chatId, chat.updatedAtMs);
                pushToast(`${otherName}: ${chat.lastMessage.slice(0, 60)}`, 'default');
                if (
                  typeof window !== 'undefined' &&
                  'Notification' in window &&
                  Notification.permission === 'granted' &&
                  document.hidden
                ) {
                  try {
                    new Notification(`नयाँ म्यासेज — ${otherName}`, {
                      body: chat.lastMessage.slice(0, 120),
                    });
                  } catch {
                    // Ignore
                  }
                }
              }
            }
          } else {
            list.forEach((c) => notifiedChatVersionsRef.current.set(c.chatId, c.updatedAtMs));
            initialLoad = false;
          }
        },
        (err) => {
          if (isQuotaExceededError(err)) {
            markQuotaCooldown();
            unsubscribe?.();
            unsubscribe = null;
          }
        }
      );
    };

    const detach = () => {
      if (unsubscribe) {
        unsubscribe();
        unsubscribe = null;
      }
    };

    const onVisibility = () => {
      if (document.hidden) detach();
      else attach();
    };

    attach();
    document.addEventListener('visibilitychange', onVisibility);
    return () => {
      document.removeEventListener('visibilitychange', onVisibility);
      detach();
    };
  }, [user, pushToast]);

  const handleStartCallForPartner = useCallback(
    (partner: ChatPartner, callType: CallType) => {
      if (!user) {
        pushToast('कल गर्न पहिले Google लगइन गर्नुहोस्।', 'warning');
        void handleSignIn();
        return;
      }
      if (!matchedPartnerUids.has(partner.partnerId) || blockedUserIds.has(partner.partnerId)) {
        pushToast('अडियो वा भिडियो कल म्याच भएका शिक्षकहरूबीच मात्र उपलब्ध छ।', 'warning');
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
    [user, matchedPartnerUids, blockedUserIds, pushToast, handleSignIn]
  );

  const handleStartCallForListing = useCallback(
    (listing: TransferListing, callType: CallType) => {
      if (listing.isMine || !unlockedPartnerIds.has(listing.id)) {
        pushToast(
          'यो शिक्षकसँग अडियो/भिडियो कल गर्न म्याच हुन आवश्यक छ।',
          'warning'
        );
        return;
      }
      const partner = buildChatPartner(listing);
      if (!partner) {
        pushToast('यो शिक्षकसँग कल उपलब्ध छैन।', 'warning');
        return;
      }
      handleStartCallForPartner(partner, callType);
    },
    [unlockedPartnerIds, buildChatPartner, handleStartCallForPartner, pushToast]
  );

  // Real-time incoming call listener — paused when hidden or during quota cooldown
  useEffect(() => {
    if (!user || isInQuotaCooldown()) return;
    const callsQuery = query(
      collection(db, 'match_calls'),
      where('calleeId', '==', user.uid),
      limit(5)
    );
    let unsubscribe: (() => void) | null = null;

    const attach = () => {
      if (unsubscribe || document.hidden || isInQuotaCooldown()) return;
      unsubscribe = onSnapshot(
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
                !blockedUserIdsRef.current.has(c.callerId) &&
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
        (err) => {
          if (isQuotaExceededError(err)) {
            markQuotaCooldown();
            unsubscribe?.();
            unsubscribe = null;
          }
        }
      );
    };

    const detach = () => {
      if (unsubscribe) {
        unsubscribe();
        unsubscribe = null;
      }
    };

    const onVisibility = () => {
      if (document.hidden) detach();
      else attach();
    };

    attach();
    document.addEventListener('visibilitychange', onVisibility);
    return () => {
      document.removeEventListener('visibilitychange', onVisibility);
      detach();
    };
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
    const matchedPartners = otherActive
      .map((other) => ({ partner: other, evaluation: evaluateMutualMatchScore(savedListing, other) }))
      .filter((x) => x.evaluation.score >= 50)
      .sort((a, b) => b.evaluation.score - a.evaluation.score);

    if (isEditing) {
      await updateListing(savedListing);
      setEditingListing(null);
      if (matchedPartners.length > 0 && !savedListing.isHidden) {
        setInstantMatchBanner({
          count: matchedPartners.length,
          summary: matchedPartners
            .map(
              (p) =>
                `${p.partner.name} (${toNepaliDigits(p.evaluation.score)}% · ${p.partner.currentPalika}, ${p.partner.currentDistrict})`
            )
            .join(', '),
        });
        pushToast(
          `विवरण अपडेट भयो! ${toNepaliDigits(matchedPartners.length)} वटा म्याच भेटियो!`,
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
        .map(
          (p) =>
            `${p.partner.name} (${toNepaliDigits(p.evaluation.score)}% · ${p.partner.currentPalika}, ${p.partner.currentDistrict})`
        )
        .join(', ');
      setInstantMatchBanner({
        count: matchedPartners.length,
        summary,
      });
      pushToast(
        `तत्काल म्याच अलर्ट: ${matchedPartners[0].partner.name} सँग ${toNepaliDigits(
          matchedPartners[0].evaluation.score
        )}% म्याच मिल्यो!`,
        'success'
      );
    } else {
      pushToast(
        'तपाईंको सरुवा विवरण डेटाबेसमा दर्ता भयो! ५०%, ८०% वा १००% म्याच हुने बित्तिकै यहाँ देखिनेछ।',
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

  const visibleIncomingRequests = useMemo(
    () => incomingRequests.filter((r) => !blockedUserIds.has(r.senderId)),
    [incomingRequests, blockedUserIds]
  );

  const pendingIncomingCount = useMemo(
    () => visibleIncomingRequests.filter((r) => r.status === 'pending').length,
    [visibleIncomingRequests]
  );

  const unreadChatCount = useMemo(() => {
    if (!user) return 0;
    return liveChats.filter((chat) => {
      const otherId = chat.uidA === user.uid ? chat.uidB : chat.uidA;
      if (blockedUserIds.has(otherId)) return false;
      const seenMs = seenChatMap[chat.chatId] ?? 0;
      return Boolean(chat.lastMessage) && chat.lastSenderId !== user.uid && chat.updatedAtMs > seenMs;
    }).length;
  }, [user, liveChats, seenChatMap, blockedUserIds]);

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
      key: 'requests',
      label: `आएका अनुरोध (${toNepaliDigits(pendingIncomingCount)})`,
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
    <div id="top" className="min-h-screen flex flex-col animated-portal-bg text-slate-900">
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
        unreadChatCount={unreadChatCount}
        onOpenQR={() => setQrModalOpen(true)}
        onJumpToMatcher={() => scrollTo('matcher-section')}
        onJumpToDirectory={() => scrollTo('directory-section')}
        onJumpToNotices={() => scrollTo('notices-section')}
        onSignIn={() => void handleSignIn()}
      />

      <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 py-6 sm:py-8 space-y-6">
        {(noticesQuotaExceeded || transferQuotaExceeded) && (
          <div
            role="status"
            aria-live="polite"
            className="bg-amber-50/95 backdrop-blur-sm border border-amber-400 rounded-xl p-4 text-xs sm:text-sm text-amber-950 shadow-sm space-y-1"
          >
            <p className="font-bold">
              तपाईंको कुनै पनि डेटा वा सूचना हराएको छैन (अस्थायी दैनिक सीमा पूरा)
            </p>
            <p className="leading-relaxed">
              आज धेरै प्रयोग भएकाले Firebase को निःशुल्क दैनिक रिड सीमा पूरा भएको छ। सुरक्षित डेटा सबै डाटाबेसमै छ—दैनिक सीमा रिसेट हुनासाथ (दिउँसो करिब १:४५ बजेतिर) सबै आवेदन र सूचनाहरू स्वतः सामान्य देखिनेछन्।
            </p>
          </div>
        )}

        {/* Netlify-only migration notice directing old users to official Vercel domain */}
        {typeof window !== 'undefined' &&
          window.location.hostname.endsWith('.netlify.app') && (
            <div
              role="status"
              aria-live="polite"
              className="bg-blue-50 border border-blue-300 rounded-xl px-4 py-3 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 text-xs sm:text-sm text-[#172554] shadow-xs"
            >
              <p className="leading-relaxed">
                <strong>महत्त्वपूर्ण सूचना:</strong> यो पुरानो Netlify ठेगाना हो। छिटो र सहज सेवाका लागि अब आधिकारिक पोर्टल{' '}
                <strong className="break-all">https://mutual-saruwa.vercel.app/</strong> प्रयोग गर्नुहोस् (तपाईंको सबै डेटा पहिलेकै Google लगइनमा सुरक्षित छ)।
              </p>
              <a
                href="https://mutual-saruwa.vercel.app/"
                className="inline-flex items-center justify-center bg-[#1e3a8a] hover:bg-[#172554] text-white text-xs font-semibold px-3.5 py-2 rounded-lg transition-colors whitespace-nowrap shrink-0 self-start sm:self-auto"
              >
                Vercel मा खोल्नुहोस्
              </a>
            </div>
          )}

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
              पारस्परिक शिक्षक सरुवा सहजीकरण पोर्टल
            </h1>
            <p className="text-xs sm:text-sm font-medium text-slate-600 mt-0.5">
              Mutual Teacher Transfer Facilitation Portal
            </p>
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
                  ५०%, ८०% वा १००% पारस्परिक म्याच फेला पर्यो!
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
          className="bg-white/80 backdrop-blur-md border border-white/70 rounded-xl p-5 sm:p-6 shadow-sm space-y-4"
        >
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
            <h2 className="text-lg sm:text-xl font-bold text-[#172554] flex items-center gap-2">
              <Lock className="w-5 h-5 text-emerald-700 shrink-0" />
              गोपनीय पारस्परिक म्याच ड्यासबोर्ड
            </h2>

            <button
              type="button"
              onClick={handleOpenNewPost}
              className="h-10 inline-flex items-center justify-center gap-1.5 bg-[#c8102e] hover:bg-[#a50d26] text-white text-sm font-semibold px-4 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer self-start sm:self-auto"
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
          className="grid grid-cols-2 lg:grid-cols-4 bg-white/80 backdrop-blur-md border border-white/70 shadow-sm rounded-xl divide-y lg:divide-y-0 lg:divide-x divide-slate-200/70 overflow-hidden"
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

            <div className="flex items-center gap-2.5 flex-wrap">
              <button
                type="button"
                onClick={() => setDemandOpen(true)}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white border border-slate-300 hover:bg-slate-50 text-[#172554] text-xs font-semibold transition-colors whitespace-nowrap cursor-pointer"
              >
                <BarChart3 className="w-3.5 h-3.5 text-[#1e3a8a]" />
                जिल्ला/पालिका माग
              </button>
              <p className="text-xs sm:text-sm font-medium text-slate-600 tabular-nums">
                {activeTab === 'matches'
                  ? `${toNepaliDigits(myMutualMatches.length)} वटा सीधा म्याच`
                  : activeTab === 'threeWay'
                  ? `${toNepaliDigits(myThreeWayLoops.length)} वटा ३-पक्षीय चेन`
                  : activeTab === 'fourWay'
                  ? `${toNepaliDigits(myFourWayLoops.length)} वटा ४-पक्षीय चेन`
                  : activeTab === 'requests'
                  ? `${toNepaliDigits(visibleIncomingRequests.length)} वटा आएका अनुरोध`
                  : activeTab === 'saved'
                  ? `${toNepaliDigits(savedMutualMatches.length)} वटा सुरक्षित म्याच`
                  : `${toNepaliDigits(myListings.length)} वटा मेरा आवेदन`}
              </p>
            </div>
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
                हालसम्म तपाईंको तह, विषय र जिल्ला/पालिकासँग मिल्ने (५०%, ८०% वा १००%) पारस्परिक म्याच भेटिएको छैन। म्याच हुने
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
                    grade={loop.grade}
                    score={loop.score}
                    reason={loop.reason}
                    isIntraDistrict={loop.isIntraDistrict}
                    unlockedMemberIds={unlockedPartnerIds}
                    contactRequestStatusById={(id) => contactRequests[id]?.status ?? null}
                    incomingRequestStatusByUid={(uid) =>
                      uid ? incomingStatusBySenderId.get(uid) ?? null : null
                    }
                    onStartChat={handleStartChatForListing}
                    onStartCall={handleStartCallForListing}
                    onSendRequest={handleQuickSendRequest}
                    onOpenIncomingRequests={() => setActiveTab('requests')}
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
                    grade={loop.grade}
                    score={loop.score}
                    reason={loop.reason}
                    isIntraDistrict={loop.isIntraDistrict}
                    unlockedMemberIds={unlockedPartnerIds}
                    contactRequestStatusById={(id) => contactRequests[id]?.status ?? null}
                    incomingRequestStatusByUid={(uid) =>
                      uid ? incomingStatusBySenderId.get(uid) ?? null : null
                    }
                    onStartChat={handleStartChatForListing}
                    onStartCall={handleStartCallForListing}
                    onSendRequest={handleQuickSendRequest}
                    onOpenIncomingRequests={() => setActiveTab('requests')}
                    onViewDetails={(l) => setSelectedListingId(l.id)}
                    onCopied={() => pushToast('४-पक्षीय समूह सन्देश क्लिपबोर्डमा कपी भयो!', 'success')}
                  />
                ))}
              </div>
            )
          ) : activeTab === 'requests' ? (
            visibleIncomingRequests.length === 0 ? (
              <div className="bg-white border border-dashed border-slate-300 rounded-xl px-6 py-12 text-center space-y-2">
                <h2 className="text-base font-bold text-[#172554]">
                  हाल कुनै नयाँ सम्पर्क अनुरोध आएको छैन
                </h2>
                <p className="text-xs text-slate-600 max-w-lg mx-auto">
                  पारस्परिक म्याच भएका अन्य शिक्षकले सम्पर्क अनुरोध पठाएमा यहाँबाट सिधै{' '}
                  <strong>स्वीकार</strong> वा <strong>अस्वीकार</strong> गर्न सक्नुहुन्छ।
                </p>
              </div>
            ) : (
              <div className="space-y-3">
                {visibleIncomingRequests.map((req) => {
                  const reqPartner: ChatPartner = {
                    partnerId: req.senderId,
                    partnerName: req.senderName,
                    myName:
                      myActiveListings.find((l) => l.id === req.recipientListingId)?.name ??
                      myListings[0]?.name ??
                      user.displayName ??
                      'शिक्षक',
                  };
                  return (
                    <article
                      key={req.requestId}
                      className="bg-white border border-slate-200 rounded-xl p-4 sm:p-5 flex flex-col sm:flex-row sm:items-start sm:justify-between gap-4"
                    >
                      <div className="space-y-1.5 min-w-0">
                        <div className="flex flex-wrap items-center gap-2">
                          <h3 className="text-base font-bold text-slate-900">
                            {req.senderName}
                          </h3>
                          <span
                            className={`text-[11px] font-bold px-2 py-0.5 rounded ${
                              req.status === 'accepted'
                                ? 'bg-emerald-100 text-emerald-800'
                                : req.status === 'declined'
                                ? 'bg-red-100 text-red-800'
                                : 'bg-amber-100 text-amber-900'
                            }`}
                          >
                            {req.status === 'accepted'
                              ? 'स्वीकृत'
                              : req.status === 'declined'
                              ? 'अस्वीकृत'
                              : 'प्रतीक्षारत'}
                          </span>
                          {req.requestedAt && (
                            <span className="text-[11px] text-slate-400">{req.requestedAt}</span>
                          )}
                        </div>
                        {req.note && (
                          <p className="text-xs sm:text-sm text-slate-700 leading-relaxed bg-slate-50 border border-slate-200 rounded-lg px-3 py-2">
                            {req.note}
                          </p>
                        )}
                        {req.status === 'accepted' && req.senderPhone && (
                          <p className="text-xs font-bold text-emerald-800 tabular-nums">
                            सम्पर्क नम्बर: {req.senderPhone}
                          </p>
                        )}
                      </div>

                      <div className="flex flex-wrap items-center gap-2 shrink-0">
                        {req.status === 'pending' ? (
                          <>
                            <button
                              type="button"
                              onClick={() => {
                                void respondToContactRequest(
                                  req.requestId,
                                  req.recipientListingId,
                                  'accepted'
                                ).then(async () => {
                                  pushToast('सम्पर्क अनुरोध स्वीकार गरियो — अब च्याट र कल खुला भयो!', 'success');
                                  if (user?.emailVerified) {
                                    const evalResult = matchEvalByPartnerId.get(req.senderListingId);
                                    if (
                                      evalResult &&
                                      (evalResult.score === 100 ||
                                        evalResult.score === 80 ||
                                        evalResult.score === 50)
                                    ) {
                                      const updated = await syncPublicMatchPair({
                                        myUid: user.uid,
                                        myName: reqPartner.myName,
                                        partnerUid: req.senderId,
                                        partnerName: req.senderName,
                                        matchScore: evalResult.score,
                                        forceCheck: true,
                                      });
                                      if (updated) {
                                        setPublicMatchesRefresh((n) => n + 1);
                                      }
                                    }
                                  }
                                });
                              }}
                              className="inline-flex items-center gap-1 bg-emerald-700 hover:bg-emerald-600 text-white text-xs font-semibold px-3.5 py-2 rounded-lg cursor-pointer"
                            >
                              <CheckCircle2 className="w-3.5 h-3.5" />
                              स्वीकार गर्नुहोस्
                            </button>
                            <button
                              type="button"
                              onClick={() => {
                                void respondToContactRequest(
                                  req.requestId,
                                  req.recipientListingId,
                                  'declined'
                                ).then(() => {
                                  pushToast('सम्पर्क अनुरोध अस्वीकार गरियो।');
                                });
                              }}
                              className="inline-flex items-center gap-1 bg-white hover:bg-red-50 text-red-700 border border-red-200 text-xs font-semibold px-3.5 py-2 rounded-lg cursor-pointer"
                            >
                              <X className="w-3.5 h-3.5" />
                              अस्वीकार
                            </button>
                          </>
                        ) : req.status === 'accepted' ? (
                          <>
                            <button
                              type="button"
                              onClick={() => handleOpenChatPartner(reqPartner)}
                              className="inline-flex items-center gap-1 bg-[#1e3a8a] hover:bg-[#172554] text-white text-xs font-semibold px-3 py-2 rounded-lg cursor-pointer"
                            >
                              <MessageCircle className="w-3.5 h-3.5" />
                              च्याट
                            </button>
                            <button
                              type="button"
                              onClick={() => handleStartCallForPartner(reqPartner, 'audio')}
                              className="inline-flex items-center gap-1 bg-emerald-700 hover:bg-emerald-600 text-white text-xs font-semibold px-3 py-2 rounded-lg cursor-pointer"
                            >
                              <Phone className="w-3.5 h-3.5" />
                              अडियो
                            </button>
                            <button
                              type="button"
                              onClick={() => handleStartCallForPartner(reqPartner, 'video')}
                              className="inline-flex items-center gap-1 bg-sky-700 hover:bg-sky-600 text-white text-xs font-semibold px-3 py-2 rounded-lg cursor-pointer"
                            >
                              <Video className="w-3.5 h-3.5" />
                              भिडियो
                            </button>
                          </>
                        ) : null}
                      </div>
                    </article>
                  );
                })}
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
            /* Populated Grid: applicant's own listings OR scored 100%/80%/50% mutual matches */
            <div className="space-y-3">
              {activeTab === 'matches' && myMutualMatches.length > 0 && (
                <p className="text-xs text-slate-600 flex flex-wrap items-center gap-x-3 gap-y-1 tabular-nums">
                  <span className="font-semibold text-emerald-800">
                    १००% पूर्ण म्याच: {toNepaliDigits(matchCountsByScore.exact)}
                  </span>
                  <span aria-hidden="true" className="text-slate-300">·</span>
                  <span className="font-semibold text-sky-800">
                    ८०% नजिकको जिल्लान्तर: {toNepaliDigits(matchCountsByScore.close)}
                  </span>
                  <span aria-hidden="true" className="text-slate-300">·</span>
                  <span className="font-semibold text-amber-800">
                    ५०% जिल्ला स्तर: {toNepaliDigits(matchCountsByScore.district)}
                  </span>
                </p>
              )}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {currentTabItems.map((item) => {
                  const evalResult = !item.isMine
                    ? matchEvalByPartnerId.get(item.id)
                    : undefined;
                  const score = evalResult?.score ?? 0;
                  const isMutual = !item.isMine && myMutualMatchIds.has(item.id);
                  const isUnlocked = !item.isMine && unlockedPartnerIds.has(item.id);
                  const ownPartnerCount =
                    item.isMine && !item.isHidden
                      ? myMutualMatches.filter(
                          (other) => evaluateMutualMatchScore(item, other).score >= 50
                        ).length
                      : isMutual
                      ? 1
                      : 0;
                  const reqStatus = contactRequests[item.id]?.status ?? null;
                  const incomingStatus = item.ownerId
                    ? incomingStatusBySenderId.get(item.ownerId) ?? null
                    : null;
                  return (
                    <ListingCard
                      key={item.id}
                      listing={item}
                      isSaved={savedIds.includes(item.id)}
                      mutualPartnerCount={ownPartnerCount}
                      matchKind={
                        score >= 80 ? 'exact' : score === 50 ? 'partial' : 'none'
                      }
                      matchScore={score}
                      matchReason={evalResult?.reason}
                      showFullContact={isUnlocked}
                      hasRequestedContact={Boolean(contactRequests[item.id])}
                      contactRequestStatus={reqStatus}
                      incomingRequestStatus={incomingStatus}
                      onViewDetails={(l) => setSelectedListingId(l.id)}
                      onToggleSave={handleToggleSave}
                      onToggleHidden={handleToggleHidden}
                      onEdit={item.isMine ? handleOpenEdit : undefined}
                      onOpenDocuments={isUnlocked ? handleOpenDocumentsForPartner : undefined}
                      onStartChat={isUnlocked ? handleStartChatForListing : undefined}
                      onStartCall={isUnlocked ? handleStartCallForListing : undefined}
                      onSendRequest={
                        score === 50 && !isUnlocked ? handleQuickSendRequest : undefined
                      }
                      onOpenIncomingRequests={() => setActiveTab('requests')}
                      onOpenTracker={isUnlocked ? handleOpenTrackerForListing : undefined}
                      onReportBlock={!item.isMine && item.ownerId ? handleReportBlockListing : undefined}
                      onRequestDelete={handleRequestDeleteOwn}
                    />
                  );
                })}
              </div>
            </div>
          )}
        </section>

        {/* Public Matched Teacher Names List (Names ONLY — no PII, no chat/call for outsiders) */}
        <PublicMatchesList refreshSignal={publicMatchesRefresh} />

        {/* Public / Applicant Saruwa Notices & Updates Section */}
        <section
          id="notices-section"
          aria-label="ताजा सरुवा सूचना तथा समाचार"
          className="cv-auto bg-white/80 backdrop-blur-md border border-white/70 shadow-sm rounded-xl p-5 sm:p-6 scroll-mt-20"
        >
          <NoticeBoard
            notices={notices}
            loading={noticesLoading}
            loadError={noticesLoadError}
            reportedIds={reportedIds}
            onRefresh={() => void refreshNotices()}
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

      <footer className="mt-10 bg-white/75 backdrop-blur-md border-t border-white/70">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 py-5 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 text-xs text-slate-600">
          <div className="space-y-1">
            <p>
              <strong className="text-slate-900">पारस्परिक शिक्षक सरुवा सहजीकरण पोर्टल</strong>{' '}
              (Mutual Teacher Transfer Facilitation Portal) — गोपनीयतामैत्री सरुवा सहजीकरण प्लेटफर्म।
              यहाँ तपाईंको विवरणसँग मिल्ने १००%, ८०% र ५०% म्याचहरू मात्र देखिन्छन् र आपसी संवादका लागि च्याट, अडियो र भिडियो कलको सुविधा उपलब्ध छ।
            </p>
            <p className="text-[11px] sm:text-xs font-medium text-slate-700">
              सूचना: यो एक स्वतन्त्र सहजीकरण प्लेटफर्म मात्र हो। यसको कुनै पनि सरकारी निकायसँग आधिकारिक सम्बन्ध छैन। सरुवाको आधिकारिक प्रक्रिया सम्बन्धित निकायको नियमअनुसार नै हुनेछ।
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2 self-start sm:self-auto">
            <button
              type="button"
              onClick={() => {
                pushToast('पुरानो क्यास सफा गरिँदैछ...', 'default');
                void clearAllAppCaches().then(() => {
                  window.location.reload();
                });
              }}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md border border-slate-300 bg-white hover:bg-slate-50 text-emerald-800 font-semibold transition-colors whitespace-nowrap cursor-pointer"
            >
              <RefreshCw className="w-3.5 h-3.5" />
              क्यास सफा
            </button>
            <button
              type="button"
              onClick={() => setQrModalOpen(true)}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md border border-slate-300 bg-white hover:bg-slate-50 text-[#172554] font-semibold transition-colors whitespace-nowrap cursor-pointer"
            >
              <QrCode className="w-3.5 h-3.5 text-[#1e3a8a]" />
              Support Developer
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

      <ConsentSignInModal
        isOpen={consentModalOpen}
        signingIn={signingIn}
        onClose={() => setConsentModalOpen(false)}
        onConfirmSignIn={() => void runGoogleSignIn(true)}
      />

      <PostRequestModal
        isOpen={postModalOpen}
        initialListing={editingListing}
        consentAccepted={consentAccepted}
        onConsentAccepted={() => void recordConsent()}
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
        matchScore={selectedMatchEval.score}
        matchReason={selectedMatchEval.reason}
        contactRequest={selectedListing ? contactRequests[selectedListing.id] ?? null : null}
        incomingRequestStatus={
          selectedListing?.ownerId
            ? incomingStatusBySenderId.get(selectedListing.ownerId) ?? null
            : null
        }
        onOpenIncomingRequests={() => {
          setSelectedListingId(null);
          setActiveTab('requests');
        }}
        onSendContactRequest={(listingId, note) => {
          const senderId =
            matchedMineByPartnerId.get(listingId)?.id ?? myActiveListings[0]?.id;
          void sendContactRequest(listingId, note, senderId);
          pushToast('सम्पर्क अनुरोध सफलतापूर्वक पठाइयो!', 'success');
        }}
        onCancelContactRequest={(listingId) => {
          void cancelContactRequest(listingId);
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
              partner:
                partner ??
                myMutualMatches.find(
                  (m) => evaluateMutualMatchScore(listing, m).score >= 50
                ) ??
                null,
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
        onOpenTracker={isSelectedContactUnlocked ? handleOpenTrackerForListing : undefined}
        onReportBlock={
          selectedListing && !selectedListing.isMine && selectedListing.ownerId
            ? handleReportBlockListing
            : undefined
        }
        onClose={() => setSelectedListingId(null)}
        onCopied={() => pushToast('सन्देश क्लिपबोर्डमा कपी भयो!', 'success')}
      />

      {/* Scoped PDF generator: lazy-loaded only when opened */}
      <Suspense fallback={null}>
        {docModalState.isOpen && (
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
        )}

        {guideModalOpen && (
          <GuideModal
            isOpen={guideModalOpen}
            onClose={() => setGuideModalOpen(false)}
          />
        )}

        {adminModalOpen && (
          <AdminDashboard
            isOpen={adminModalOpen}
            notices={notices}
            onClose={() => setAdminModalOpen(false)}
            onNoticeDeleted={removeNoticeLocally}
            onToast={pushToast}
          />
        )}

        {qrModalOpen && (
          <QRShareModal
            isOpen={qrModalOpen}
            onClose={() => setQrModalOpen(false)}
          />
        )}

        {inboxOpen && (
          <MatchInboxModal
            isOpen={inboxOpen}
            chats={liveChats}
            seenChatMap={seenChatMap}
            blockedUserIds={blockedUserIds}
            onClose={() => setInboxOpen(false)}
            onOpenChat={handleOpenChatPartner}
            onStartCall={handleStartCallForPartner}
            onToast={pushToast}
          />
        )}

        {activeChatPartner && (
          <MatchChatModal
            partner={activeChatPartner}
            onClose={() => setActiveChatPartner(null)}
            onStartCall={handleStartCallForPartner}
            onOpenTracker={handleOpenTrackerForPartner}
            onReportBlock={handleReportBlockPartner}
          />
        )}

        {trackerState && (
          <TransferTrackerModal
            partner={trackerState.partner}
            myListingId={trackerState.myListingId}
            onClose={() => setTrackerState(null)}
            onCompletedHideOwn={(listingId) => {
              void toggleListingHidden(listingId);
            }}
            onToast={pushToast}
          />
        )}

        {demandOpen && (
          <DemandSummaryModal
            isOpen={demandOpen}
            listings={listings}
            onClose={() => setDemandOpen(false)}
          />
        )}

        {reportTarget && (
          <ReportBlockModal
            target={reportTarget}
            onClose={() => setReportTarget(null)}
            onSubmitReport={async (input) => {
              await submitUserReport(input);
              pushToast('रिपोर्ट सञ्चालक कक्षमा पठाइयो। धन्यवाद!', 'success');
            }}
            onBlockUser={async (uid, name) => {
              await blockUser(uid, name);
              pushToast(`${name} लाई ब्लक गरियो।`, 'warning');
            }}
          />
        )}

        {activeCall && (
          <CallModal
            session={activeCall}
            onClose={() => setActiveCall(null)}
            onEnded={(msg) => pushToast(msg)}
          />
        )}
      </Suspense>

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
