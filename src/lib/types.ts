export type UserRole = 'customer' | 'member' | 'admin';

export type ApplicationStatus =
  | 'awaiting_registration'
  | 'draft'
  | 'pending_review'
  | 'corrections_requested'
  | 'approved'
  | 'rejected'
  | 'suspended';

export type ProfileStatus =
  | 'awaiting_registration'
  | 'draft'
  | 'pending_review'
  | 'approved'
  | 'rejected'
  | 'suspended';

export interface SessionUser {
  id: string;
  email: string;
  fullName: string;
  role: UserRole;
  gender: string | null;
  dateOfBirth: string | null;
  preferredLocation: string;
  emailVerified: boolean;
  ageVerified: boolean;
  isActive: boolean;
  createdAt: string;
}

export interface ActiveMembershipInfo {
  id: string;
  userId: string;
  paymentId: string | null;
  startsAt: string;
  expiresAt: string;
  durationHours: number;
  remainingSeconds: number;
  status: 'active' | 'expired' | 'revoked';
}

export interface PublicPhoto {
  id: string;
  photoUrl: string;
  posterUrl?: string | null;
  mediaType?: 'image' | 'video';
  fileSizeBytes?: number;
  isPrimary: boolean;
  approvalStatus: 'pending' | 'approved' | 'rejected';
  displayOrder: number;
}

export type BookingDurationType = 'short_time' | 'overnight';

export type RoseAvailabilityStatus = 'available' | 'booked';

/**
 * Strictly administrative dossier attached ONLY when the viewer is a verified Administrator.
 * Never queried or serialized for customers, guests, or peer Rose members.
 */
export interface AdminConfidentialInfo {
  email: string;
  accountFullName: string;
  isActiveAccount: boolean;
  registeredAt: string;
  authorisedStatus: string;
  inviteNotes: string | null;
  applicationId: string | null;
  applicationStatus: string;
  submittedAt: string | null;
  reviewedAt: string | null;
  adminNotes: string | null;
  correctionNotes: string | null;
  legalFirstName: string;
  legalLastName: string;
  dateOfBirth: string;
  phoneNumber: string;
  residentialAddress: string;
  emergencyContactName: string;
  emergencyContactPhone: string;
  emergencyContactRelationship: string;
  idDocumentType: string;
  hasIdDocumentFile: boolean;
  consentedAt: string | null;
  allConsentsSigned: boolean;
  pendingChangesSummary: string | null;
}

/**
 * Strictly public member profile representation (plus optional adminConfidential ONLY for Admins).
 * Never includes residential address, private phone, legal name, email, or ID documents for non-admins.
 */
export interface PublicMemberProfile {
  id: string;
  userId: string;
  nickname: string;
  age: number;
  generalLocation: string;
  state: string;
  lga: string;
  priceTagNgn: number;
  shortTimePriceNgn: number;
  overnightPriceNgn: number;
  availabilityStatus: RoseAvailabilityStatus;
  bookedHours: number | null;
  bookedAt: string | null;
  bookedUntil: string | null;
  viewsCount?: number;
  shortBio: string;
  aboutMe: string;
  interests: string[];
  hobbies: string[];
  personality: string;
  connectionPreference: string;
  languages: string[];
  primaryPhotoUrl: string;
  galleryPhotos: PublicPhoto[];
  isVerified: boolean;
  status: ProfileStatus;
  approvedAt: string | null;
  adminConfidential?: AdminConfidentialInfo;
}

export type BookingPaymentOption =
  | 'pay_now'
  | 'pay_on_arrival'
  | 'pay_before_departure';

export interface RoseBookingRecord {
  id: string;
  bookingCode: string;
  customerUserId: string;
  customerName: string;
  customerEmail: string;
  customerPhone: string;
  profileId: string;
  memberUserId: string;
  roseNickname: string;
  rosePhotoUrl?: string;
  bookingType: BookingDurationType;
  bookingDays: number;
  meetingCity: string;
  meetingLocationDetails: string;
  preferredDateTime: string | null;
  specialNotes: string | null;
  paymentOption: BookingPaymentOption;
  basePriceNgn: number;
  surchargePercent: number;
  surchargeNgn: number;
  totalAmountNgn: number;
  companyCommissionNgn?: number;
  roseEarningsNgn?: number;
  meetupVerificationCode?: string | null;
  customerSatisfied?: boolean;
  meetupVerifiedAt?: string | null;
  paymentReference: string | null;
  paymentStatus:
    | 'pending_paystack'
    | 'paid_online'
    | 'due_on_arrival'
    | 'due_before_departure'
    | 'settled'
    | 'cancelled';
  bookingStatus: 'awaiting_payment' | 'confirmed' | 'completed' | 'cancelled';
  createdAt: string;
  updatedAt: string;
}

/**
 * Restricted administrative record — accessible ONLY to verified administrators
 * and the authenticated member submitting her own application.
 */
export interface PrivateMemberDetails {
  userId: string;
  legalFirstName: string;
  legalLastName: string;
  dateOfBirth: string;
  residentialAddress: string;
  phoneNumber: string;
  emergencyContactName: string;
  emergencyContactPhone: string;
  emergencyContactRelationship: string;
  idDocumentType: string;
  idDocumentStoragePath: string | null;
  consentAccurateInfo: boolean;
  consentAge18: boolean;
  consentProfileReview: boolean;
  consentDisplayPhotos: boolean;
  consentDisplayPublicInfo: boolean;
  consentTermsPrivacy: boolean;
  consentedAt: string | null;
}

export interface ApprovedEmailRecord {
  id: string;
  email: string;
  notes: string | null;
  status: 'awaiting_registration' | 'registered' | 'revoked';
  addedByEmail: string | null;
  usedByUserId: string | null;
  usedAt: string | null;
  createdAt: string;
  inviteUrl?: string;
  profileId?: string | null;
  profileNickname?: string | null;
  profileStatus?: ProfileStatus | null;
}

export interface PlatformSettings {
  dailyMembershipPriceNgn: number;
  membershipDurationHours: number;
  paymentDescription: string;
  promotionalText: string;
  membershipAvailable: boolean;
  adminEmail: string;
}

export interface PaymentRecord {
  id: string;
  userId: string;
  userEmail?: string;
  userName?: string;
  reference: string;
  amountNgn: number;
  amountKobo: number;
  currency: string;
  channel: string | null;
  provider: string;
  status: 'pending' | 'success' | 'failed' | 'abandoned';
  verifiedAt: string | null;
  createdAt: string;
}

export interface LocationItem {
  id: string;
  town: string;
  lga: string;
  state: string;
  displayLabel: string;
  isAkwaIbom: boolean;
  isDefault: boolean;
  latitude: number;
  longitude: number;
}

export interface AgentSupportMessage {
  id: string;
  userId: string;
  memberNickname: string;
  memberEmail: string;
  topic: string;
  message: string;
  agentReply: string | null;
  status: 'open' | 'replied' | 'resolved';
  createdAt: string;
}

