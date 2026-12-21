import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  CheckCircle2,
  Flag,
  LifeBuoy,
  RefreshCw,
  ShieldCheck,
  Trash2,
  Users,
  X,
} from 'lucide-react';
import {
  collection,
  deleteDoc,
  doc,
  getDocs,
  limit,
  query,
  serverTimestamp,
  updateDoc,
} from 'firebase/firestore';
import { toNepaliDigits } from '../data/nepalAdminData';
import {
  db,
  handleFirestoreError,
  isQuotaExceededError,
  OperationType,
} from '../lib/firebase';
import type {
  SaruwaNotice,
  SupportRequestRecord,
  TransferListing,
  UserReportRecord,
} from '../types';
import { isInQuotaCooldown, markQuotaCooldown } from '../utils/cache';
import { isMutualMatchBetween } from '../utils/matching';
import { useAuth } from './AuthProvider';

interface AdminDashboardProps {
  isOpen: boolean;
  notices: SaruwaNotice[];
  onClose: () => void;
  onNoticeDeleted: (noticeId: string) => void;
  onToast: (text: string, variant?: 'default' | 'success' | 'warning') => void;
}

export function AdminDashboard({
  isOpen,
  notices,
  onClose,
  onNoticeDeleted,
  onToast,
}: AdminDashboardProps) {
  const { user, isAdmin } = useAuth();
  const [loading, setLoading] = useState(false);
  const [allListings, setAllListings] = useState<TransferListing[]>([]);
  const [supportRequests, setSupportRequests] = useState<SupportRequestRecord[]>([]);
  const [userReports, setUserReports] = useState<UserReportRecord[]>([]);
  const [busyId, setBusyId] = useState<string | null>(null);

  const loadAdminData = useCallback(async () => {
    if (!user || !isAdmin) return;
    if (isInQuotaCooldown()) {
      onToast('दैनिक रिड सीमा पूरा भएकाले सञ्चालक डेटा हाल रोकिएको छ।', 'warning');
      return;
    }
    setLoading(true);
    try {
      const listingsSnap = await getDocs(query(collection(db, 'transfer_listings'), limit(100)));
      const loadedListings: TransferListing[] = listingsSnap.docs.map((d) => {
        const data = d.data();
        return {
          id: d.id,
          ownerId: String(data.ownerId ?? ''),
          name: String(data.name ?? ''),
          phone: '',
          level: String(data.level ?? ''),
          subject: String(data.subject ?? ''),
          appointmentType: String(data.appointmentType ?? ''),
          transferType:
            data.transferType === 'अन्तर-पालिका' ? 'अन्तर-पालिका' : 'अन्तर-जिल्ला',
          currentProvince: String(data.currentProvince ?? ''),
          currentDistrict: String(data.currentDistrict ?? ''),
          currentPalika: String(data.currentPalika ?? ''),
          currentWard: data.currentWard ? String(data.currentWard) : undefined,
          school: String(data.school ?? ''),
          desiredLocations: Array.isArray(data.desiredLocations) ? data.desiredLocations : [],
          remarks: String(data.remarks ?? ''),
          createdAt: String(data.createdAtLabel ?? ''),
          isMine: data.ownerId === user.uid,
          isHidden: Boolean(data.isHidden),
        };
      });
      setAllListings(loadedListings);

      const supportSnap = await getDocs(query(collection(db, 'support_requests'), limit(50)));
      const loadedSupport: SupportRequestRecord[] = supportSnap.docs.map((d) => {
        const data = d.data();
        return {
          id: d.id,
          ownerId: String(data.ownerId ?? ''),
          senderName: String(data.senderName ?? ''),
          senderEmail: data.senderEmail ? String(data.senderEmail) : undefined,
          subject: String(data.subject ?? ''),
          message: String(data.message ?? ''),
          status: data.status === 'resolved' ? 'resolved' : 'open',
          adminNote: data.adminNote ? String(data.adminNote) : undefined,
          createdAtLabel: data.createdAt?.toDate
            ? data.createdAt.toDate().toISOString().split('T')[0]
            : '',
        };
      });
      setSupportRequests(loadedSupport);

      const reportsSnap = await getDocs(query(collection(db, 'user_reports'), limit(50)));
      const loadedReports: UserReportRecord[] = reportsSnap.docs.map((d) => {
        const data = d.data();
        return {
          id: d.id,
          reporterId: String(data.reporterId ?? ''),
          reportedUserId: String(data.reportedUserId ?? ''),
          reportedListingId: data.reportedListingId ? String(data.reportedListingId) : undefined,
          reportedName: String(data.reportedName ?? 'शिक्षक'),
          reason:
            data.reason === 'wrong_info' || data.reason === 'spam' || data.reason === 'harassment'
              ? data.reason
              : 'fake_profile',
          details: data.details ? String(data.details) : undefined,
          status: data.status === 'reviewed' ? 'reviewed' : 'open',
          createdAtLabel: data.createdAt?.toDate
            ? data.createdAt.toDate().toISOString().split('T')[0]
            : '',
        };
      });
      setUserReports(loadedReports);
    } catch (error) {
      if (isQuotaExceededError(error)) {
        markQuotaCooldown();
        onToast('दैनिक रिड सीमा पूरा भएकाले सञ्चालक डेटा हाल लोड गर्न सकिएन।', 'warning');
        return;
      }
      handleFirestoreError(error, OperationType.LIST, 'admin_dashboard');
    } finally {
      setLoading(false);
    }
  }, [user, isAdmin, onToast]);

  useEffect(() => {
    if (isOpen && isAdmin) {
      void loadAdminData();
    }
  }, [isOpen, isAdmin, loadAdminData]);

  const metrics = useMemo(() => {
    const active = allListings.filter((l) => !l.isHidden);
    let pairCount = 0;
    for (let i = 0; i < active.length; i++) {
      for (let j = i + 1; j < active.length; j++) {
        if (isMutualMatchBetween(active[i], active[j])) pairCount++;
      }
    }

    const provinceCounts: Record<string, number> = {};
    for (const l of allListings) {
      const prov = l.currentProvince || 'अन्य';
      provinceCounts[prov] = (provinceCounts[prov] ?? 0) + 1;
    }

    const openSupportCount = supportRequests.filter((r) => r.status === 'open').length;

    return {
      totalTeachers: allListings.length,
      mutualPairs: pairCount,
      openSupportCount,
      provinces: Object.entries(provinceCounts).sort((a, b) => b[1] - a[1]),
    };
  }, [allListings, supportRequests]);

  if (!isOpen || !isAdmin) return null;

  const handleResolveSupport = async (ticket: SupportRequestRecord) => {
    setBusyId(ticket.id);
    const path = `support_requests/${ticket.id}`;
    try {
      await updateDoc(doc(db, 'support_requests', ticket.id), {
        status: 'resolved',
        adminNote: 'सञ्चालकबाट समाधान गरियो।',
        updatedAt: serverTimestamp(),
      });
      setSupportRequests((prev) =>
        prev.map((r) =>
          r.id === ticket.id
            ? { ...r, status: 'resolved', adminNote: 'सञ्चालकबाट समाधान गरियो।' }
            : r
        )
      );
      onToast('सहायता अनुरोध समाधान गरिएको चिन्ह लगाइयो!', 'success');
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, path);
    } finally {
      setBusyId(null);
    }
  };

  const handleDeleteNotice = async (noticeId: string) => {
    setBusyId(noticeId);
    const path = `saruwa_notices/${noticeId}`;
    try {
      await deleteDoc(doc(db, 'saruwa_notices', noticeId));
      onNoticeDeleted(noticeId);
      onToast('सूचना सफलतापूर्वक हटाइयो।', 'success');
    } catch (error) {
      handleFirestoreError(error, OperationType.DELETE, path);
    } finally {
      setBusyId(null);
    }
  };

  const handleMarkReportReviewed = async (report: UserReportRecord) => {
    setBusyId(report.id);
    const path = `user_reports/${report.id}`;
    try {
      await updateDoc(doc(db, 'user_reports', report.id), {
        status: 'reviewed',
        updatedAt: serverTimestamp(),
      });
      setUserReports((prev) =>
        prev.map((r) => (r.id === report.id ? { ...r, status: 'reviewed' } : r))
      );
      onToast('प्रोफाइल रिपोर्ट समीक्षा सम्पन्न भयो।', 'success');
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, path);
    } finally {
      setBusyId(null);
    }
  };

  const reportedNotices = notices.filter((n) => (n.reportCount ?? 0) > 0);

  return (
    <div
      className="fixed inset-0 z-50 bg-slate-950/70 backdrop-blur-[2px] flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="admin-panel-title"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="bg-white rounded-xl border border-slate-200 shadow-2xl w-full max-w-5xl max-h-[92vh] flex flex-col overflow-hidden">
        <div className="px-6 py-4 border-b border-slate-200 bg-[#172554] text-white flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <ShieldCheck className="w-5 h-5 text-emerald-400" />
            <div>
              <h2 id="admin-panel-title" className="text-base sm:text-lg font-bold">
                सञ्चालक कक्ष (Admin Dashboard)
              </h2>
              <p className="text-[11px] text-slate-300">{user?.email}</p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => void loadAdminData()}
              disabled={loading}
              className="inline-flex items-center gap-1.5 bg-white/10 hover:bg-white/20 text-white text-xs font-semibold px-3 py-1.5 rounded-lg cursor-pointer"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
              ताजा गर्नुहोस्
            </button>
            <button
              type="button"
              onClick={onClose}
              aria-label="बन्द गर्नुहोस्"
              className="w-8 h-8 rounded-lg bg-white/10 hover:bg-white/20 grid place-items-center cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        <div className="p-6 space-y-6 overflow-y-auto bg-[#f4f6f9]">
          {/* 4 Live Analytics Summary Cards */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5">
            <div className="bg-white border border-slate-200 rounded-xl p-4">
              <p className="text-xs font-semibold text-slate-500 flex items-center gap-1.5">
                <Users className="w-3.5 h-3.5 text-[#1e3a8a]" />
                कुल दर्ता शिक्षक
              </p>
              <p className="text-2xl font-bold text-[#172554] mt-1 tabular-nums">
                {toNepaliDigits(metrics.totalTeachers)}
              </p>
            </div>

            <div className="bg-white border border-slate-200 rounded-xl p-4">
              <p className="text-xs font-semibold text-slate-500 flex items-center gap-1.5">
                <CheckCircle2 className="w-3.5 h-3.5 text-emerald-700" />
                सफल पारस्परिक म्याच
              </p>
              <p className="text-2xl font-bold text-emerald-700 mt-1 tabular-nums">
                {toNepaliDigits(metrics.mutualPairs)}
              </p>
            </div>

            <div className="bg-white border border-slate-200 rounded-xl p-4">
              <p className="text-xs font-semibold text-slate-500 flex items-center gap-1.5">
                <LifeBuoy className="w-3.5 h-3.5 text-[#c8102e]" />
                बाँकी सहायता अनुरोध
              </p>
              <p className="text-2xl font-bold text-[#c8102e] mt-1 tabular-nums">
                {toNepaliDigits(metrics.openSupportCount)}
              </p>
            </div>

            <div className="bg-white border border-slate-200 rounded-xl p-4">
              <p className="text-xs font-semibold text-slate-500 flex items-center gap-1.5">
                <Flag className="w-3.5 h-3.5 text-amber-600" />
                रिपोर्ट भएका सूचना
              </p>
              <p className="text-2xl font-bold text-amber-700 mt-1 tabular-nums">
                {toNepaliDigits(reportedNotices.length)}
              </p>
            </div>
          </div>

          {/* Province-wise Breakdown */}
          <div className="bg-white border border-slate-200 rounded-xl p-5 space-y-3">
            <h3 className="text-sm font-bold text-[#172554]">प्रदेश अनुसार शिक्षक संख्या</h3>
            {metrics.provinces.length === 0 ? (
              <p className="text-xs text-slate-500">हालसम्म कुनै शिक्षक दर्ता भएका छैनन्।</p>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
                {metrics.provinces.map(([prov, count]) => (
                  <div
                    key={prov}
                    className="flex items-center justify-between bg-slate-50 border border-slate-200 rounded-lg px-3.5 py-2 text-xs"
                  >
                    <span className="font-semibold text-slate-800">{prov}</span>
                    <span className="font-bold text-[#1e3a8a] tabular-nums">
                      {toNepaliDigits(count)} जना
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Support Requests */}
          <div className="bg-white border border-slate-200 rounded-xl p-5 space-y-3">
            <h3 className="text-sm font-bold text-[#172554]">सहायता अनुरोधहरू</h3>
            {supportRequests.length === 0 ? (
              <p className="text-xs text-slate-500">हाल कुनै सहायता अनुरोध छैन।</p>
            ) : (
              <div className="space-y-2.5">
                {supportRequests.map((req) => (
                  <div
                    key={req.id}
                    className="bg-slate-50 border border-slate-200 rounded-lg p-3.5 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3"
                  >
                    <div className="space-y-0.5 min-w-0">
                      <p className="text-sm font-bold text-slate-900">
                        {req.subject}{' '}
                        <span
                          className={`ml-1.5 text-[11px] font-semibold px-2 py-0.5 rounded-md ${
                            req.status === 'resolved'
                              ? 'bg-emerald-50 text-emerald-800'
                              : 'bg-red-50 text-[#b91c1c]'
                          }`}
                        >
                          {req.status === 'resolved' ? 'समाधान भयो' : 'बाँकी'}
                        </span>
                      </p>
                      <p className="text-xs text-slate-600">{req.message}</p>
                      <p className="text-[11px] text-slate-500">
                        {req.senderName}
                        {req.senderEmail ? ` · ${req.senderEmail}` : ''}
                        {req.createdAtLabel ? ` · ${req.createdAtLabel}` : ''}
                      </p>
                    </div>
                    {req.status === 'open' && (
                      <button
                        type="button"
                        disabled={busyId === req.id}
                        onClick={() => void handleResolveSupport(req)}
                        className="shrink-0 bg-emerald-700 hover:bg-emerald-800 text-white text-xs font-semibold px-3 py-1.5 rounded-lg cursor-pointer"
                      >
                        समाधान चिन्ह
                      </button>
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Reported Profiles */}
          <div className="bg-white border border-slate-200 rounded-xl p-5 space-y-3">
            <h3 className="text-sm font-bold text-[#172554]">रिपोर्ट गरिएका प्रोफाइलहरू</h3>
            {userReports.length === 0 ? (
              <p className="text-xs text-slate-500">हाल कुनै प्रोफाइल रिपोर्ट आएको छैन।</p>
            ) : (
              <div className="space-y-2.5">
                {userReports.map((rep) => (
                  <div
                    key={rep.id}
                    className="bg-slate-50 border border-slate-200 rounded-lg p-3.5 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3"
                  >
                    <div className="space-y-0.5 min-w-0">
                      <p className="text-sm font-bold text-slate-900">
                        {rep.reportedName}{' '}
                        <span
                          className={`ml-1.5 text-[11px] font-semibold px-2 py-0.5 rounded-md ${
                            rep.status === 'reviewed'
                              ? 'bg-emerald-50 text-emerald-800'
                              : 'bg-red-50 text-[#b91c1c]'
                          }`}
                        >
                          {rep.status === 'reviewed' ? 'समीक्षा सम्पन्न' : 'बाँकी'}
                        </span>
                      </p>
                      <p className="text-xs text-slate-700">
                        कारण:{' '}
                        <strong>
                          {rep.reason === 'fake_profile'
                            ? 'नक्कली / फर्जी प्रोफाइल'
                            : rep.reason === 'wrong_info'
                            ? 'गलत विवरण'
                            : rep.reason === 'spam'
                            ? 'स्प्याम / विज्ञापन'
                            : 'दुर्व्यवहार'}
                        </strong>
                        {rep.details ? ` — ${rep.details}` : ''}
                      </p>
                      {rep.createdAtLabel && (
                        <p className="text-[11px] text-slate-500">{rep.createdAtLabel}</p>
                      )}
                    </div>
                    {rep.status === 'open' && (
                      <button
                        type="button"
                        disabled={busyId === rep.id}
                        onClick={() => void handleMarkReportReviewed(rep)}
                        className="shrink-0 bg-emerald-700 hover:bg-emerald-800 text-white text-xs font-semibold px-3 py-1.5 rounded-lg cursor-pointer"
                      >
                        समीक्षा सम्पन्न
                      </button>
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Manage Notices (especially reported notices) */}
          <div className="bg-white border border-slate-200 rounded-xl p-5 space-y-3">
            <h3 className="text-sm font-bold text-[#172554]">सरुवा सूचना व्यवस्थापन</h3>
            {notices.length === 0 ? (
              <p className="text-xs text-slate-500">हाल कुनै सूचना छैन।</p>
            ) : (
              <div className="space-y-2">
                {notices.map((n) => (
                  <div
                    key={n.id}
                    className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 bg-slate-50 border border-slate-200 rounded-lg px-3.5 py-2.5"
                  >
                    <div className="min-w-0">
                      <p className="text-xs sm:text-sm font-semibold text-slate-900 truncate">
                        {n.title}
                      </p>
                      <p className="text-[11px] text-slate-500 flex flex-wrap items-center gap-2">
                        <span>{n.publishedAt}</span>
                        {n.postedByName && <span>· सेयर गर्ने: {n.postedByName}</span>}
                        {(n.reportCount ?? 0) > 0 && (
                          <span className="text-[#b91c1c] font-bold">
                            · {toNepaliDigits(n.reportCount ?? 0)} रिपोर्ट
                          </span>
                        )}
                      </p>
                    </div>
                    <button
                      type="button"
                      disabled={busyId === n.id}
                      onClick={() => void handleDeleteNotice(n.id)}
                      className="inline-flex items-center gap-1 self-start sm:self-auto text-xs font-semibold text-[#b91c1c] hover:bg-red-50 border border-red-200 px-2.5 py-1.5 rounded-lg cursor-pointer shrink-0"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                      हटाउनुहोस्
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
