export type Gender = 'male' | 'female';
export type AccountType = 'self' | 'guardian';
export type StaffRole =
  | 'super_admin'
  | 'admin'
  | 'moderator'
  | 'finance_manager'
  | 'support_staff';

export type MaritalStatus =
  | 'unmarried'
  | 'divorced_female'
  | 'divorced_male'
  | 'widow'
  | 'widower'
  | 'second_marriage'
  | 'polygamy_interested';

export type ProfileCategory = 'groom' | 'bride' | 'special';
export type ProfileStatus = 'pending' | 'approved' | 'rejected' | 'hidden';
export type UnlockLevel = 'detailed' | 'complete' | 'pdf';
export type PaymentMethod = 'bkash' | 'nagad' | 'rocket' | 'gateway';
export type PaymentStatus = 'pending' | 'approved' | 'rejected';
export type PlanCode = 'FREE' | 'SILVER' | 'GOLD' | 'PREMIUM' | 'VIP';
export type TicketCategory =
  | 'payment'
  | 'profile'
  | 'account'
  | 'alim_guidance'
  | 'complaint'
  | 'general';
export type TicketStatus = 'open' | 'in_progress' | 'resolved' | 'closed';

export interface UserAccount {
  uid: string;
  fullName: string;
  email: string;
  mobile: string;
  gender: Gender;
  accountType: AccountType;
  privacyHideProfile: boolean;
  isActive: boolean;
  createdAt: any;
  updatedAt: any;
}

export interface UserRoleRecord {
  uid: string;
  email: string;
  role: StaffRole;
  assignedBy: string;
  updatedAt: any;
}

export interface ProfileEducation {
  medium: 'general' | 'madrasa' | 'both';
  generalEducation: string;
  madrasaEducation: string;
  highestQualification: string;
  institutionName: string;
  madrasaDegree: string;
  otherEducation: string;
}

export interface ProfileReligiousInfo {
  fiveDailyPrayers: string;
  quranRecitation: string;
  religiousEnvironment: string;
  sunnahPractice: string;
  islamicActivities: string[];
  islamicKnowledge: string;
}

export interface ProfileFamilyInfo {
  fatherOccupation: string;
  motherInfo: string;
  brothersCount: number;
  sistersCount: number;
  familyReligiousEnvironment: string;
  familyBackground: string;
}

export interface ProfilePreferences {
  favouriteScholars: string;
  favouriteBooks: string;
  favouriteAuthors: string;
  favouriteInstitutions: string;
  lifePartnerNote: string;
}

export interface ProfileExpectations {
  expectedAgeMin: number;
  expectedAgeMax: number;
  preferredEducation: string;
  preferredDistrict: string;
  preferredMaritalStatus: string[];
  religiousExpectations: string;
  familyExpectations: string;
  otherRequirements: string;
}

export interface BiodataProfile {
  id: string;
  userId: string;
  profileCode: string;
  displayName: string;
  gender: Gender;
  dateOfBirth: string;
  age: number;
  height: string;
  maritalStatus: MaritalStatus;
  category: ProfileCategory;
  division: string;
  district: string;
  upazila: string;
  permanentDistrict: string;
  profession: string;
  shortIntro: string;
  education: ProfileEducation;
  religiousInfo: ProfileReligiousInfo;
  familyInfo: ProfileFamilyInfo;
  preferences: ProfilePreferences;
  expectations: ProfileExpectations;
  photoUrl: string;
  showPhotoPublicly: boolean;
  photoConsentAccepted: boolean;
  allowWhatsappContact: boolean;
  status: ProfileStatus;
  rejectionReason: string;
  isVerified: boolean;
  viewsCount: number;
  createdAt: any;
  updatedAt: any;
  expiresAt?: any;
  expiryStatus?: string;
}

export interface BiodataPrivateDetails {
  userId: string;
  fullLegalName: string;
  guardianName: string;
  guardianRelation: string;
  guardianPhone: string;
  whatsappNumber: string;
  allowDirectWhatsapp: boolean;
  currentFullAddress: string;
  permanentFullAddress: string;
  nidLastFour: string;
  additionalNotes: string;
  updatedAt: any;
}

export interface ProfileFavourite {
  id: string;
  userId: string;
  profileId: string;
  profileCode: string;
  createdAt: any;
}

export interface ProfileUnlock {
  id: string;
  userId: string;
  profileId: string;
  profileCode: string;
  unlockLevel: UnlockLevel;
  creditsSpent: number;
  usedSubscription: boolean;
  transactionId: string;
  createdAt: any;
}

export interface Wallet {
  userId: string;
  balance: number;
  totalRecharged: number;
  totalSpent: number;
  updatedAt: any;
}

export interface WalletTransaction {
  id: string;
  userId: string;
  type:
    | 'recharge'
    | 'unlock_debit'
    | 'pdf_debit'
    | 'subscription_debit'
    | 'admin_credit'
    | 'admin_debit'
    | 'refund_debit';
  amount: number;
  balanceBefore: number;
  balanceAfter: number;
  referenceId: string;
  description: string;
  createdAt: any;
}

export interface RechargePackage {
  id: string;
  name: string;
  nameBn: string;
  priceBdt: number;
  credits: number;
  bonusCredits: number;
  isActive: boolean;
  sortOrder: number;
}

export interface PaymentRecord {
  id: string;
  userId: string;
  userEmail: string;
  purpose: 'wallet_recharge' | 'subscription';
  packageId: string;
  packageName: string;
  amountBdt: number;
  creditsAmount: number;
  method: PaymentMethod;
  senderNumber: string;
  transactionId: string;
  status: PaymentStatus;
  reviewedBy: string;
  reviewNote: string;
  refundStatus?: 'pending_external_refund' | 'completed' | 'failed';
  createdAt: any;
  updatedAt: any;
}

export interface SubscriptionPlan {
  id: string;
  code: PlanCode;
  nameBn: string;
  priceBdt: number;
  durationDays: number;
  unlockLimit: number;
  features: string[];
  isActive: boolean;
  sortOrder: number;
}

export interface UserSubscription {
  id: string;
  userId: string;
  planCode: PlanCode;
  planName: string;
  status: 'active' | 'expired' | 'cancelled';
  unlocksTotal: number;
  unlocksUsed: number;
  startsAt: any;
  expiresAt: any;
  paymentId: string;
  createdAt: any;
  updatedAt: any;
}

export interface NotificationItem {
  id: string;
  userId: string;
  type: string;
  title: string;
  message: string;
  isRead: boolean;
  createdAt: any;
}

export interface SupportTicket {
  id: string;
  userId: string;
  userName: string;
  userEmail: string;
  category: TicketCategory;
  subject: string;
  message: string;
  status: TicketStatus;
  adminReply: string;
  createdAt: any;
  updatedAt: any;
}

export interface ProfileReport {
  id: string;
  reporterUserId: string;
  profileId: string;
  profileCode: string;
  reason: string;
  details: string;
  status: 'open' | 'reviewed' | 'dismissed';
  createdAt: any;
}

export interface AdminAuditLog {
  id: string;
  actorUid: string;
  actorEmail: string;
  actorRole: string;
  action: string;
  targetCollection: string;
  targetId: string;
  summary: string;
  createdAt: any;
}

export interface WebsiteSettings {
  siteName: string;
  siteNameBn: string;
  tagline: string;
  officialWhatsapp: string;
  supportEmail: string;
  detailedUnlockCredits: number;
  completeUnlockCredits: number;
  pdfDownloadCredits: number;
  bkashNumber: string;
  nagadNumber: string;
  rocketNumber: string;
  gatewayConfigured: boolean;
  seoTitle: string;
  seoDescription: string;
  updatedAt: any;
}

export interface SearchFilters {
  profileCode: string;
  gender: '' | Gender;
  category: '' | ProfileCategory;
  maritalStatus: '' | MaritalStatus;
  ageMin: string;
  ageMax: string;
  height: string;
  division: string;
  district: string;
  upazila: string;
  educationMedium: '' | 'general' | 'madrasa' | 'both';
  madrasaDegree: string;
  generalEducation: string;
  profession: string;
  religiousPractice: string;
  familyBackground: string;
  preferredDistrict: string;
  verifiedOnly: boolean;
  favouritesOnly: boolean;
  sortBy: 'latest' | 'age_asc' | 'age_desc';
}

export type AppView =
  | 'home'
  | 'search'
  | 'profile'
  | 'submit'
  | 'dashboard'
  | 'admin'
  | 'guidance'
  | 'support';
