export type SubscriptionStatus = 'trial' | 'expired' | 'active';
export type UserRole = 'user' | 'admin';
export type LeadStatus = 'New Lead' | 'Contacted' | 'Replied' | 'Meeting Booked';
export type PitchTone = 'Direct' | 'Friendly' | 'Case-Study Driven';

export interface UserProfile {
  uid: string;
  email: string;
  normalizedEmail?: string;
  deviceFingerprint?: string;
  businessName: string;
  trial_starts_at: string;
  trial_ends_at: string;
  subscription_status: SubscriptionStatus;
  subscription_expires_at: string | null;
  credits_remaining: number;
  trial_blocked_reason?: string | null;
  role: UserRole;
  authMode?: 'supabase' | 'anonymous' | 'local_trial';
  createdAt?: string;
}

export interface EmailSequenceStep {
  step: number;
  label: string;
  subject: string;
  body: string;
}

export interface OutreachPitches {
  emailSequence: EmailSequenceStep[];
  linkedinNote: string;
  linkedinDm: string;
  whatsappScript: string;
  tone: PitchTone;
}

export interface EnrichedLead {
  id: string;
  uid: string;
  companyName: string;
  website: string;
  contactName: string;
  role: string;
  emailPattern: string;
  verifiedEmail: string;
  linkedinUrl: string;
  location?: string;
  industry?: string;
  painPointSummary: string;
  buyingTriggers?: string[];
  servicesOffered?: string[];
  targetAudience?: string;
  icebreakers?: string[];
  status: LeadStatus;
  notes: string;
  pitches?: OutreachPitches;
  createdAt: string;
  updatedAt: string;
}

export interface OfferProfile {
  uid: string;
  companyName: string;
  offerDescription: string;
  targetResult: string;
  caseStudyProof: string;
  bookingLink: string;
  updatedAt: string;
}

export interface PaymentSubmission {
  id: string;
  uid: string;
  userEmail: string;
  appName: string;
  provider: 'paypal';
  paypalOrderId: string;
  payerEmail: string;
  amount: number;
  currency: string;
  amountUSD: number;
  status: 'completed' | 'pending' | 'failed';
  createdAt: string;
}

export interface SeoSettings {
  googleSiteVerification: string;
  canonicalDomain: string;
  updatedAt?: string;
}
