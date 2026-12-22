export type TransferType = 'अन्तर-पालिका' | 'अन्तर-जिल्ला';

export interface LocationEntry {
  province: string;
  district: string;
  palika: string;
  ward?: string;
}

export type MatchScore = 100 | 80 | 50 | 0;

export type MatchTier = 'exact' | 'close' | 'district' | 'none';

export interface MatchEvaluation {
  score: MatchScore;
  tier: MatchTier;
  reason: string;
}

export interface TransferListing {
  id: string;
  ownerId?: string;
  name: string;
  phone: string;
  email?: string;
  level: string;
  subject: string;
  appointmentType: string;
  appointmentDate?: string;
  grade?: string;
  transferType: TransferType;
  currentProvince: string;
  currentDistrict: string;
  currentPalika: string;
  currentWard?: string;
  school: string;
  desiredLocations: LocationEntry[];
  remarks: string;
  createdAt: string;
  isMine: boolean;
  isHidden?: boolean;
}

export interface MatcherCriteria {
  curProv: string;
  curDist: string;
  curPalika: string;
  curWard: string;
  desProv: string;
  desDist: string;
  desPalika: string;
  desWard: string;
  level: string;
  subject: string;
}

export interface DirectoryFilters {
  search: string;
  transferType: string;
  fromProv: string;
  fromDist: string;
  fromPalika: string;
  fromWard: string;
  toProv: string;
  toDist: string;
  toPalika: string;
  toWard: string;
  level: string;
  subject: string;
  appointmentType: string;
  grade: string;
}

export type ActiveTab = 'all' | 'matches' | 'threeWay' | 'saved' | 'mine';

export interface ToastMessage {
  id: string;
  text: string;
  variant: 'default' | 'success' | 'warning';
}

export interface ContactRequestRecord {
  listingId: string;
  requestedAt: string;
  note: string;
  status: 'pending' | 'accepted' | 'declined';
  requestId?: string;
  recipientPhone?: string;
}

export interface MatchNotification {
  id: string;
  myListingId: string;
  partnerListingId: string;
  partnerName: string;
  partnerPalika: string;
  partnerDistrict: string;
  level: string;
  subject: string;
  message: string;
  createdAt: string;
  read: boolean;
}

export interface ThreeWayChain {
  id: string;
  teachers: [TransferListing, TransferListing, TransferListing];
  level: string;
  subject: string;
}

export interface PersonalThreeWayChain {
  id: string;
  b: TransferListing;
  c: TransferListing;
  userPalika: string;
  userDistrict: string;
  targetPalika: string;
  targetDistrict: string;
  level: string;
  subject: string;
}

export interface ApplicantThreeWayLoop {
  id: string;
  applicant: TransferListing;
  members: [TransferListing, TransferListing];
  level: string;
  subject: string;
  grade?: string;
  score: 100 | 80 | 50;
  reason: string;
  isIntraDistrict: boolean;
}

export interface ApplicantFourWayLoop {
  id: string;
  applicant: TransferListing;
  members: [TransferListing, TransferListing, TransferListing];
  level: string;
  subject: string;
  grade?: string;
  score: 100 | 80 | 50;
  reason: string;
  isIntraDistrict: boolean;
}

export type NoticeSourceType =
  | 'CEHRD'
  | 'MOEST'
  | 'TSC'
  | 'पालिका वेबसाइट'
  | 'शिक्षा इकाइ'
  | 'सूचना पाटी'
  | 'Facebook'
  | 'TikTok'
  | 'समाचार'
  | 'अन्य';

export interface SaruwaNotice {
  id: string;
  ownerId?: string;
  title: string;
  sourceType: NoticeSourceType;
  sourceName?: string;
  location?: string;
  postedByName?: string;
  postedByUserId?: string;
  reportCount?: number;
  imageUrl?: string;
  externalUrl?: string;
  description: string;
  publishedAt: string;
  isPublic?: boolean;
  isSample?: boolean;
  isAutoFetched?: boolean;
}

export interface SupportRequestRecord {
  id: string;
  ownerId: string;
  senderName: string;
  senderEmail?: string;
  subject: string;
  message: string;
  status: 'open' | 'resolved';
  adminNote?: string;
  createdAtLabel: string;
}

export type CallType = 'audio' | 'video';

export interface ChatPartner {
  partnerId: string;
  partnerName: string;
  partnerSubtitle?: string;
  myName: string;
}

export interface MatchChatSummary {
  chatId: string;
  uidA: string;
  uidB: string;
  nameA: string;
  nameB: string;
  lastMessage: string;
  lastSenderId: string;
  updatedAtMs: number;
}

export interface ChatMessageRecord {
  id: string;
  chatId: string;
  senderId: string;
  senderName: string;
  text: string;
  createdAtMs: number;
}

export interface MatchCallRecord {
  id: string;
  chatId: string;
  callerId: string;
  calleeId: string;
  callerName: string;
  calleeName: string;
  callType: CallType;
  status: 'ringing' | 'accepted' | 'rejected' | 'ended';
  offerSdp?: string;
  answerSdp?: string;
  createdAtMs: number;
  updatedAtMs: number;
}

export interface IncomingContactRequestRecord {
  requestId: string;
  senderId: string;
  senderListingId: string;
  recipientListingId: string;
  senderName: string;
  senderPhone?: string;
  note: string;
  status: 'pending' | 'accepted' | 'declined';
  requestedAt: string;
}

export type AgreementStage = 'talking' | 'school_consent' | 'palika_edcu' | 'completed';

export type ReportReason = 'fake_profile' | 'wrong_info' | 'spam' | 'harassment';

export interface UserReportRecord {
  id: string;
  reporterId: string;
  reportedUserId: string;
  reportedListingId?: string;
  reportedName: string;
  reason: ReportReason;
  details?: string;
  status: 'open' | 'reviewed';
  createdAtLabel: string;
}

export interface BlockedUserRecord {
  blockId: string;
  blockedUserId: string;
  blockedName: string;
}

export interface PublicMatchRecord {
  pairId: string;
  nameA: string;
  nameB: string;
  matchedAt: string;
  matchScore?: 100 | 80 | 50;
}
