'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import {
  AlertCircle,
  Camera,
  CheckCircle2,
  FileCheck,
  Lock,
  Save,
  Send,
  Trash2,
} from '@/components/PremiumIcons';
import { AKWA_IBOM_LGAS, NIGERIAN_STATES } from '@/lib/locations-data';
import { TalkToAgentFab } from '@/components/TalkToAgentFab';
import { snapshotSignedVault } from '@/components/VaultPersistenceSync';
import { showActionToast } from '@/components/ActionToast';
import {
  extractVideoPosterFile,
  optimizeImageFileForUpload,
} from '@/lib/media-optimizer';

const SUGGESTED_INTERESTS = [
  'Fine Dining',
  'Travel',
  'Live Music',
  'Beach Walks',
  'Contemporary Art',
  'Cinema',
  'Fitness',
  'Literature',
  'Entrepreneurship',
  'Culinary Arts',
  'Deep Conversation',
  'Wellness',
];

const SUGGESTED_LANGUAGES = [
  'English',
  'Ibibio',
  'Annang',
  'Oron',
  'Efik',
  'Pidgin',
  'Igbo',
  'Yoruba',
  'French',
];

interface MemberPhotoRow {
  id: string;
  photo_url: string;
  is_primary: number;
  approval_status: string;
}

function calcAgeClient(dob: string): number | null {
  if (!dob) return null;
  const d = new Date(dob);
  if (Number.isNaN(d.getTime())) return null;
  const now = new Date();
  let age = now.getUTCFullYear() - d.getUTCFullYear();
  const m = now.getUTCMonth() - d.getUTCMonth();
  if (m < 0 || (m === 0 && now.getUTCDate() < d.getUTCDate())) age -= 1;
  return age;
}

export default function MemberApplicationFormPage() {
  const router = useRouter();
  const [loading, setLoading] = useState(true);
  const [userId, setUserId] = useState('');
  const [email, setEmail] = useState('');
  const [appStatus, setAppStatus] = useState('draft');
  const [pendingChangeSummary, setPendingChangeSummary] = useState<string | null>(null);
  const [correctionNotes, setCorrectionNotes] = useState<string | null>(null);

  // Section A
  const [nickname, setNickname] = useState('');
  const [legalFirstName, setLegalFirstName] = useState('');
  const [legalLastName, setLegalLastName] = useState('');
  const [dateOfBirth, setDateOfBirth] = useState('');
  const [stateVal, setStateVal] = useState('Akwa Ibom');
  const [lga, setLga] = useState('Uyo');
  const [generalLocation, setGeneralLocation] = useState('Uyo, Akwa Ibom');

  // Section B (Private — Admin Only)
  const [residentialAddress, setResidentialAddress] = useState('');
  const [phoneNumber, setPhoneNumber] = useState('');
  const [emergencyContactName, setEmergencyContactName] = useState('');
  const [emergencyContactPhone, setEmergencyContactPhone] = useState('');
  const [emergencyContactRelationship, setEmergencyContactRelationship] = useState('');
  const [idDocumentType, setIdDocumentType] = useState('National ID (NIN)');
  const [idDocUploaded, setIdDocUploaded] = useState(false);

  // Section C (Public Profile)
  const [photos, setPhotos] = useState<MemberPhotoRow[]>([]);
  const [shortTimePriceNgn, setShortTimePriceNgn] = useState('30000');
  const [overnightPriceNgn, setOvernightPriceNgn] = useState('80000');
  const [shortBio, setShortBio] = useState('');
  const [aboutMe, setAboutMe] = useState('');
  const [interests, setInterests] = useState<string[]>([]);
  const [hobbiesText, setHobbiesText] = useState('');
  const [personality, setPersonality] = useState('');
  const [connectionPreference, setConnectionPreference] = useState(
    'Romantic Dating & Meaningful Companionship'
  );
  const [languages, setLanguages] = useState<string[]>(['English']);

  // Section D (Consents)
  const [consentAccurateInfo, setConsentAccurateInfo] = useState(false);
  const [consentAge18, setConsentAge18] = useState(false);
  const [consentProfileReview, setConsentProfileReview] = useState(false);
  const [consentDisplayPhotos, setConsentDisplayPhotos] = useState(false);
  const [consentDisplayPublicInfo, setConsentDisplayPublicInfo] = useState(false);
  const [consentTermsPrivacy, setConsentTermsPrivacy] = useState(false);

  const [lastSavedAt, setLastSavedAt] = useState<string | null>(null);
  const [savingDraft, setSavingDraft] = useState(false);
  const [uploadingPhoto, setUploadingPhoto] = useState(false);
  const [uploadingDoc, setUploadingDoc] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [submittedBanner, setSubmittedBanner] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const hydratedRef = useRef(false);

  const loadApplication = useCallback(async () => {
    const res = await fetch('/api/member/application');
    if (res.status === 401) {
      router.push('/login?next=/member/application');
      return;
    }
    const data = await res.json();
    setUserId(data.user?.id || '');
    setEmail(data.user?.email || '');
    setPendingChangeSummary(data.pendingChangeRequest?.summaryText || null);
    if (data.application) {
      setAppStatus(
        data.profile?.status === 'approved' ? 'approved' : data.application.status
      );
      setCorrectionNotes(data.application.correctionNotes || null);
      setLastSavedAt(data.application.lastSavedAt || null);
    }
    const ch = data.pendingChangeRequest?.changes || {};
    if (data.profile) {
      setNickname(ch.nickname ?? data.profile.nickname ?? '');
      setStateVal(ch.state ?? data.profile.state ?? 'Akwa Ibom');
      setLga(ch.lga ?? data.profile.lga ?? 'Uyo');
      setGeneralLocation(ch.generalLocation ?? data.profile.generalLocation ?? 'Uyo, Akwa Ibom');
      if (ch.shortTimePriceNgn || data.profile.shortTimePriceNgn || data.profile.priceTagNgn) {
        setShortTimePriceNgn(
          String(ch.shortTimePriceNgn || data.profile.shortTimePriceNgn || data.profile.priceTagNgn)
        );
      }
      if (ch.overnightPriceNgn || data.profile.overnightPriceNgn) {
        setOvernightPriceNgn(String(ch.overnightPriceNgn || data.profile.overnightPriceNgn));
      }
      setShortBio(ch.shortBio ?? data.profile.shortBio ?? '');
      setAboutMe(ch.aboutMe ?? data.profile.aboutMe ?? '');
      setInterests(ch.interests ?? data.profile.interests ?? []);
      setHobbiesText((ch.hobbies ?? data.profile.hobbies ?? []).join(', '));
      setPersonality(ch.personality ?? data.profile.personality ?? '');
      if (ch.connectionPreference || data.profile.connectionPreference) {
        setConnectionPreference(ch.connectionPreference || data.profile.connectionPreference);
      }
      if ((ch.languages || data.profile.languages)?.length) {
        setLanguages(ch.languages || data.profile.languages);
      }
    }
    if (data.privateDetails) {
      const p = data.privateDetails;
      setLegalFirstName(p.legalFirstName || '');
      setLegalLastName(p.legalLastName || '');
      setDateOfBirth(p.dateOfBirth || '');
      setResidentialAddress(p.residentialAddress || '');
      setPhoneNumber(p.phoneNumber || '');
      setEmergencyContactName(p.emergencyContactName || '');
      setEmergencyContactPhone(p.emergencyContactPhone || '');
      setEmergencyContactRelationship(p.emergencyContactRelationship || '');
      if (p.idDocumentType) setIdDocumentType(p.idDocumentType);
      setIdDocUploaded(Boolean(p.idDocumentStoragePath));
      setConsentAccurateInfo(Boolean(p.consentAccurateInfo));
      setConsentAge18(Boolean(p.consentAge18));
      setConsentProfileReview(Boolean(p.consentProfileReview));
      setConsentDisplayPhotos(Boolean(p.consentDisplayPhotos));
      setConsentDisplayPublicInfo(Boolean(p.consentDisplayPublicInfo));
      setConsentTermsPrivacy(Boolean(p.consentTermsPrivacy));
    }
    setPhotos(data.photos || []);
    setLoading(false);
    setTimeout(() => {
      hydratedRef.current = true;
    }, 300);
  }, [router]);

  useEffect(() => {
    loadApplication();
  }, [loadApplication]);

  const buildPayload = useCallback(
    (action: 'save_draft' | 'submit') => ({
      action,
      nickname,
      legalFirstName,
      legalLastName,
      dateOfBirth,
      generalLocation: generalLocation || `${lga}, ${stateVal}`,
      state: stateVal,
      lga,
      residentialAddress,
      phoneNumber,
      emergencyContactName,
      emergencyContactPhone,
      emergencyContactRelationship,
      idDocumentType,
      priceTagNgn: Math.min(40000, Math.max(20000, Number(shortTimePriceNgn) || 30000)),
      shortTimePriceNgn: Math.min(40000, Math.max(20000, Number(shortTimePriceNgn) || 30000)),
      overnightPriceNgn: Math.min(300000, Math.max(50000, Number(overnightPriceNgn) || 80000)),
      shortBio,
      aboutMe,
      interests,
      hobbies: hobbiesText
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean),
      personality,
      connectionPreference,
      languages,
      consentAccurateInfo,
      consentAge18,
      consentProfileReview,
      consentDisplayPhotos,
      consentDisplayPublicInfo,
      consentTermsPrivacy,
    }),
    [
      nickname,
      legalFirstName,
      legalLastName,
      dateOfBirth,
      generalLocation,
      stateVal,
      lga,
      residentialAddress,
      phoneNumber,
      emergencyContactName,
      emergencyContactPhone,
      emergencyContactRelationship,
      idDocumentType,
      shortTimePriceNgn,
      overnightPriceNgn,
      shortBio,
      aboutMe,
      interests,
      hobbiesText,
      personality,
      connectionPreference,
      languages,
      consentAccurateInfo,
      consentAge18,
      consentProfileReview,
      consentDisplayPhotos,
      consentDisplayPublicInfo,
      consentTermsPrivacy,
    ]
  );

  // Automatic background draft progress saving
  useEffect(() => {
    if (!hydratedRef.current || submittedBanner) return;
    const timer = setTimeout(async () => {
      setSavingDraft(true);
      try {
        const res = await fetch('/api/member/application', {
          method: 'PUT',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(buildPayload('save_draft')),
        });
        const data = await res.json();
        if (data.lastSavedAt) setLastSavedAt(data.lastSavedAt);
      } catch {
        // Silent retry on next keystroke
      } finally {
        setSavingDraft(false);
      }
    }, 2500);
    return () => clearTimeout(timer);
  }, [buildPayload, submittedBanner]);

  const handleManualSaveDraft = async () => {
    setSavingDraft(true);
    setError(null);
    const res = await fetch('/api/member/application', {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(buildPayload('save_draft')),
    });
    const data = await res.json();
    setSavingDraft(false);
    if (data.lastSavedAt) setLastSavedAt(data.lastSavedAt);
    showActionToast({
      tone: 'success',
      title: appStatus === 'approved' ? 'Profile changes saved' : 'Application draft saved',
      detail: 'Your latest information has been stored.',
    });
  };

  const handlePhotoUpload = async (
    e: React.ChangeEvent<HTMLInputElement>,
    isPrimary: boolean
  ) => {
    const rawFile = e.target.files?.[0];
    if (!rawFile) return;
    setUploadingPhoto(true);
    setError(null);

    const isVideo =
      rawFile.type.startsWith('video/') || /\.(mp4|webm|mov|ogv)$/i.test(rawFile.name);
    const file = !isVideo ? await optimizeImageFileForUpload(rawFile) : rawFile;
    const posterFile = isVideo ? await extractVideoPosterFile(rawFile) : null;

    const fd = new FormData();
    fd.append('type', 'photo');
    fd.append('isPrimary', isPrimary ? 'true' : 'false');
    fd.append('file', file);
    if (posterFile) fd.append('poster', posterFile);

    const res = await fetch('/api/member/upload', { method: 'POST', body: fd });
    const data = await res.json();
    setUploadingPhoto(false);
    e.target.value = '';
    if (!res.ok) {
      setError(data.error || 'Photo upload failed.');
      return;
    }
    if (userId) void snapshotSignedVault(`member_${userId}`);
    showActionToast({
      tone: 'success',
      title: data.pendingAdminApproval
        ? 'Media uploaded & sent for Admin approval'
        : 'Photograph uploaded successfully',
    });
    loadApplication();
  };

  const handleDeletePhoto = async (photoId: string) => {
    await fetch(`/api/member/upload?photoId=${encodeURIComponent(photoId)}`, {
      method: 'DELETE',
    });
    showActionToast({
      tone: 'info',
      title: 'Photograph removed',
    });
    loadApplication();
  };

  const handleIdDocUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploadingDoc(true);
    setError(null);
    const fd = new FormData();
    fd.append('type', 'id_document');
    fd.append('file', file);

    const res = await fetch('/api/member/upload', { method: 'POST', body: fd });
    const data = await res.json();
    setUploadingDoc(false);
    e.target.value = '';
    if (!res.ok) {
      setError(data.error || 'Document upload failed.');
      return;
    }
    setIdDocUploaded(true);
    showActionToast({
      tone: 'success',
      title: 'Verification document uploaded',
    });
  };

  const handleSubmitApplication = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSubmitting(true);

    const res = await fetch('/api/member/application', {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(buildPayload('submit')),
    });
    const data = (await res.json()) as {
      ok?: boolean;
      status?: string;
      message?: string;
      error?: string;
    };
    setSubmitting(false);

    if (!res.ok || !data.ok) {
      setError(data.error || 'Please review required fields and consents.');
      window.scrollTo({ top: 0, behavior: 'smooth' });
      return;
    }

    const nextStatus = data.status || (appStatus === 'approved' ? 'approved' : 'pending_review');
    setAppStatus(nextStatus);
    if (userId) void snapshotSignedVault(`member_${userId}`);

    if (nextStatus === 'approved') {
      showActionToast({
        tone: 'success',
        title: 'Changes submitted for Admin approval',
        detail:
          'Your previously approved profile stays live while the Administrator reviews your update.',
      });
      setSubmittedBanner(
        data.message ||
          'Your requested profile changes have been submitted for Administrator approval. Your current approved profile remains live in the meantime.'
      );
    } else {
      showActionToast({
        tone: 'success',
        title: 'Application submitted for review',
        detail: 'Our curation team will notify you once reviewed.',
      });
      setSubmittedBanner(
        data.message ||
          'Your application has been submitted successfully. Our team will review your information and notify you once a decision has been made.'
      );
    }
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const toggleItem = (list: string[], item: string, setter: (v: string[]) => void) => {
    if (list.includes(item)) {
      setter(list.filter((i) => i !== item));
    } else {
      setter([...list, item]);
    }
  };

  const calculatedAge = calcAgeClient(dateOfBirth);

  if (loading) {
    return (
      <div className="mx-auto max-w-4xl px-4 py-16 text-center text-sm">
        Loading your member application...
      </div>
    );
  }

  if (submittedBanner) {
    return (
      <div className="mx-auto max-w-xl px-4 py-16 text-center">
        <div className="card-rose p-8 sm:p-10">
          <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-full bg-emerald-950/55 text-emerald-300">
            <CheckCircle2 className="h-9 w-9" />
          </div>
          <h1 className="mt-5 text-3xl font-bold text-charcoal">
            {appStatus === 'approved' ? 'Profile Updated' : 'Application Submitted'}
          </h1>
          <p className="mt-3 text-base leading-relaxed text-charcoal-secondary">
            {submittedBanner}
          </p>
          <div className="mt-8 flex flex-wrap justify-center gap-3">
            <Link href="/member/status" className="btn-burgundy">
              Track Application Status
            </Link>
            <Link href="/member/dashboard" className="btn-outline-rose">
              Go to Member Dashboard
            </Link>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-4xl px-3.5 pb-28 pt-6 sm:px-6 sm:pt-10">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="min-w-0">
          <span className="text-xs font-semibold uppercase tracking-widest text-burgundy-700">
            Member Profile Application • Status: {appStatus.replace('_', ' ').toUpperCase()}
          </span>
          <h1 className="mt-1 text-xl font-bold leading-tight text-charcoal sm:text-3xl">
            Complete Your My Rose Application
          </h1>
        </div>

        <div className="flex items-center gap-3 text-xs text-charcoal-secondary">
          <span>
            {savingDraft
              ? 'Auto-saving progress...'
              : lastSavedAt
                ? `Saved ${new Date(lastSavedAt).toLocaleTimeString()}`
                : 'Draft ready'}
          </span>
          <button
            type="button"
            onClick={handleManualSaveDraft}
            className="btn-outline-rose py-2 text-xs"
          >
            <Save className="h-3.5 w-3.5" />
            Save Draft
          </button>
        </div>
      </div>

      {pendingChangeSummary && (
        <div className="mt-6 rounded-2xl border border-amber-400/40 bg-amber-950/55 p-4 text-xs text-amber-100 sm:text-sm">
          <p className="font-bold text-amber-200">
            Pending Administrator Approval: {pendingChangeSummary}
          </p>
          <p className="mt-1">
            Your previously approved profile remains live for customers until the Administrator approves these changes.
          </p>
        </div>
      )}

      {correctionNotes && (
        <div className="mt-6 rounded-2xl border border-amber-400/40 bg-amber-950/55 p-5 text-sm text-amber-100">
          <p className="font-bold">Corrections Requested by Administrator:</p>
          <p className="mt-1">{correctionNotes}</p>
        </div>
      )}

      {error && (
        <div className="mt-6 flex items-start gap-2.5 rounded-2xl border border-rose-400/30 bg-rose-950/60 p-4 text-sm text-rose-100">
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-rose-300" />
          <span>{error}</span>
        </div>
      )}

      <form onSubmit={handleSubmitApplication} className="mt-8 space-y-8">
        {/* SECTION A: Personal Information */}
        <section className="card-rose p-6 sm:p-8">
          <h2 className="text-2xl font-bold text-charcoal">
            Section A: Personal Information
          </h2>
          <p className="mt-1 text-xs text-charcoal-secondary">
            Your nickname and general town appear publicly upon approval; your legal name is
            visible only to administrators.
          </p>

          <div className="mt-6 grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-charcoal-secondary">
                Public Nickname *
              </label>
              <input
                type="text"
                required
                value={nickname}
                onChange={(e) => setNickname(e.target.value)}
                placeholder="Your chosen display name"
                className="input-rose"
              />
            </div>

            <div>
              <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-charcoal-secondary">
                Verified Email Address (Auto-Populated)
              </label>
              <input
                type="email"
                readOnly
                value={email}
                className="input-rose cursor-not-allowed bg-warmwhite-subtle text-charcoal-muted"
              />
            </div>

            <div>
              <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-charcoal-secondary">
                Legal First Name (Admin Only) *
              </label>
              <input
                type="text"
                required
                value={legalFirstName}
                onChange={(e) => setLegalFirstName(e.target.value)}
                className="input-rose"
              />
            </div>

            <div>
              <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-charcoal-secondary">
                Legal Last Name (Admin Only) *
              </label>
              <input
                type="text"
                required
                value={legalLastName}
                onChange={(e) => setLegalLastName(e.target.value)}
                className="input-rose"
              />
            </div>

            <div>
              <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-charcoal-secondary">
                Date of Birth (Must be 18+) *
              </label>
              <input
                type="date"
                required
                value={dateOfBirth}
                onChange={(e) => setDateOfBirth(e.target.value)}
                className="input-rose"
              />
            </div>

            <div>
              <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-charcoal-secondary">
                Calculated Age (Automatic)
              </label>
              <input
                type="text"
                readOnly
                value={
                  calculatedAge !== null
                    ? `${calculatedAge} years old${calculatedAge < 18 ? ' (Ineligible - Must be 18+)' : ''}`
                    : 'Select Date of Birth'
                }
                className="input-rose bg-warmwhite-subtle font-semibold tabular-nums"
              />
            </div>

            <div>
              <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-charcoal-secondary">
                State *
              </label>
              <select
                value={stateVal}
                onChange={(e) => {
                  const st = e.target.value;
                  setStateVal(st);
                  const nextLga = st === 'Akwa Ibom' ? 'Uyo' : '';
                  setLga(nextLga);
                  setGeneralLocation(nextLga ? `${nextLga}, ${st}` : st);
                }}
                className="input-rose"
              >
                {NIGERIAN_STATES.map((st) => (
                  <option key={st} value={st}>
                    {st}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-charcoal-secondary">
                Local Government Area (LGA) *
              </label>
              {stateVal === 'Akwa Ibom' ? (
                <select
                  value={lga}
                  onChange={(e) => {
                    setLga(e.target.value);
                    setGeneralLocation(`${e.target.value}, Akwa Ibom`);
                  }}
                  className="input-rose"
                >
                  {AKWA_IBOM_LGAS.map((item) => (
                    <option key={item} value={item}>
                      {item}
                    </option>
                  ))}
                </select>
              ) : (
                <input
                  type="text"
                  required
                  value={lga}
                  onChange={(e) => {
                    setLga(e.target.value);
                    setGeneralLocation(`${e.target.value}, ${stateVal}`);
                  }}
                  placeholder="Enter your LGA"
                  className="input-rose"
                />
              )}
            </div>

            <div className="sm:col-span-2">
              <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-charcoal-secondary">
                General Discovery Location Shown on Card *
              </label>
              <input
                type="text"
                required
                value={generalLocation}
                onChange={(e) => setGeneralLocation(e.target.value)}
                placeholder="e.g. Uyo, Akwa Ibom"
                className="input-rose"
              />
            </div>
          </div>
        </section>

        {/* SECTION B: Private Residential Information */}
        <section className="card-rose border-burgundy-200 p-6 sm:p-8">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="text-2xl font-bold text-charcoal">
              Section B: Private Residential Information
            </h2>
            <span className="inline-flex items-center gap-1.5 rounded-full bg-burgundy-50 px-3 py-1 text-xs font-semibold text-burgundy-700">
              <Lock className="h-3.5 w-3.5" />
              Confidential — Administrators Only
            </span>
          </div>
          <p className="mt-1 text-xs text-charcoal-secondary">
            Stored in an encrypted, access-controlled administrative table. Customers can never
            view or query this information.
          </p>

          <div className="mt-6 grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div className="sm:col-span-2">
              <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-charcoal-secondary">
                Private Residential Address *
              </label>
              <input
                type="text"
                required
                value={residentialAddress}
                onChange={(e) => setResidentialAddress(e.target.value)}
                placeholder="Street address, estate, town, state"
                className="input-rose"
              />
            </div>

            <div>
              <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-charcoal-secondary">
                Private Telephone Number *
              </label>
              <input
                type="tel"
                required
                value={phoneNumber}
                onChange={(e) => setPhoneNumber(e.target.value)}
                placeholder="+234 800 000 0000"
                className="input-rose"
              />
            </div>

            <div>
              <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-charcoal-secondary">
                Emergency Contact Name *
              </label>
              <input
                type="text"
                required
                value={emergencyContactName}
                onChange={(e) => setEmergencyContactName(e.target.value)}
                placeholder="Trusted relative or friend"
                className="input-rose"
              />
            </div>

            <div>
              <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-charcoal-secondary">
                Emergency Contact Phone *
              </label>
              <input
                type="tel"
                required
                value={emergencyContactPhone}
                onChange={(e) => setEmergencyContactPhone(e.target.value)}
                placeholder="+234 800 000 0000"
                className="input-rose"
              />
            </div>

            <div>
              <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-charcoal-secondary">
                Emergency Contact Relationship
              </label>
              <input
                type="text"
                value={emergencyContactRelationship}
                onChange={(e) => setEmergencyContactRelationship(e.target.value)}
                placeholder="e.g. Sister, Mother, Aunt"
                className="input-rose"
              />
            </div>

            <div>
              <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-charcoal-secondary">
                Identity Verification Document Type
              </label>
              <select
                value={idDocumentType}
                onChange={(e) => setIdDocumentType(e.target.value)}
                className="input-rose"
              >
                <option value="National ID (NIN)">National ID (NIN Slip / Card)</option>
                <option value="Voter Card (PVC)">Permanent Voter&apos;s Card (PVC)</option>
                <option value="Driver Licence">Nigerian Driver&apos;s Licence</option>
                <option value="International Passport">International Passport</option>
              </select>
            </div>

            <div>
              <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-charcoal-secondary">
                Upload Verification Document (Private Vault)
              </label>
              <label className="flex cursor-pointer items-center justify-center gap-2 rounded-xl border border-dashed border-burgundy-300 bg-warmwhite px-4 py-3 text-xs font-semibold text-burgundy-700 hover:bg-burgundy-50">
                <FileCheck className="h-4 w-4" />
                {uploadingDoc
                  ? 'Uploading securely...'
                  : idDocUploaded
                    ? 'Document Stored in Private Vault (Replace)'
                    : 'Choose JPG / PNG / PDF'}
                <input
                  type="file"
                  accept="image/jpeg,image/png,image/webp,application/pdf"
                  onChange={handleIdDocUpload}
                  className="hidden"
                />
              </label>
            </div>
          </div>
        </section>

        {/* SECTION C: Public Profile Information */}
        <section className="card-rose p-6 sm:p-8">
          <h2 className="text-2xl font-bold text-charcoal">
            Section C: Public Profile Information
          </h2>
          <p className="mt-1 text-xs text-charcoal-secondary">
            Curate your genuine photographs, biography, personality, and companionship interests.
          </p>

          {/* Photographs & Videos Upload */}
          <div className="mt-6">
            <label className="mb-2 block text-xs font-semibold uppercase tracking-wider text-charcoal-secondary">
              Profile Photos &amp; Videos (Up to 50MB Each) *
            </label>

            <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
              {photos.map((p) => {
                const isVideo = /\.(mp4|webm|mov|ogv)(\?|$)/i.test(p.photo_url);
                return (
                  <div
                    key={p.id}
                    className="relative aspect-[4/5] overflow-hidden rounded-2xl border border-white/14 bg-warmwhite-subtle"
                  >
                    {isVideo ? (
                      <video
                        src={p.photo_url}
                        controls
                        playsInline
                        preload="metadata"
                        className="h-full w-full bg-black object-cover"
                      />
                    ) : (
                      <img src={p.photo_url} alt="" className="h-full w-full object-cover" />
                    )}
                    <span className="absolute left-2 top-2 rounded-full bg-charcoal/75 px-2.5 py-0.5 text-[10px] font-semibold text-white">
                      {p.is_primary ? 'Primary' : isVideo ? 'Video' : p.approval_status}
                    </span>
                    <button
                      type="button"
                      onClick={() => handleDeletePhoto(p.id)}
                      aria-label="Remove media"
                      className="absolute right-2 top-2 rounded-full bg-black/70 p-1.5 text-rose-300 hover:bg-black/90"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                );
              })}

              <label className="flex aspect-[4/5] cursor-pointer flex-col items-center justify-center gap-2 rounded-2xl border-2 border-dashed border-burgundy-300 bg-warmwhite p-4 text-center text-xs font-semibold text-burgundy-700 hover:bg-burgundy-50">
                <Camera className="h-6 w-6" />
                <span>
                  {uploadingPhoto
                    ? 'Uploading...'
                    : photos.length === 0
                      ? 'Upload Primary Photo'
                      : 'Add Photo / Video (Max 50MB)'}
                </span>
                <input
                  type="file"
                  accept="image/jpeg,image/png,image/webp,video/mp4,video/webm,video/quicktime"
                  onChange={(e) => handlePhotoUpload(e, photos.length === 0)}
                  className="hidden"
                />
              </label>
            </div>
          </div>

          <div className="mt-6 space-y-4">
            <div className="rounded-2xl border border-amber-300/35 bg-amber-950/35 p-4">
              <p className="mb-1.5 text-xs font-semibold uppercase tracking-wider text-amber-200">
                Your Companionship Rates (Short Time &amp; Overnight) * — 10% Company Commission
              </p>
              <p className="mb-3 text-xs leading-relaxed text-amber-100/90">
                Set your <strong>Short Time (₦20,000 – ₦40,000)</strong> and{' '}
                <strong>Overnight (₦50,000 – ₦300,000)</strong> rates.{' '}
                <strong>10% belongs to MY ROSE</strong> and <strong>90% belongs to you</strong>.
              </p>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div>
                  <label className="mb-1 block text-[11px] font-semibold text-amber-100">
                    Short Time Price (₦20,000 – ₦40,000) *
                  </label>
                  <input
                    type="number"
                    required
                    min={20000}
                    max={40000}
                    step={1000}
                    value={shortTimePriceNgn}
                    onChange={(e) => setShortTimePriceNgn(e.target.value)}
                    placeholder="30000"
                    className="input-rose tabular-nums"
                  />
                </div>

                <div>
                  <label className="mb-1 block text-[11px] font-semibold text-amber-100">
                    Overnight Price (₦50,000 – ₦300,000) *
                  </label>
                  <input
                    type="number"
                    required
                    min={50000}
                    max={300000}
                    step={5000}
                    value={overnightPriceNgn}
                    onChange={(e) => setOvernightPriceNgn(e.target.value)}
                    placeholder="80000"
                    className="input-rose tabular-nums"
                  />
                </div>
              </div>
            </div>

            <div>
              <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-charcoal-secondary">
                Short Biography (Displayed on Discovery Card) *
              </label>
              <input
                type="text"
                required
                maxLength={240}
                value={shortBio}
                onChange={(e) => setShortBio(e.target.value)}
                placeholder="One graceful sentence introducing yourself..."
                className="input-rose"
              />
            </div>

            <div>
              <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-charcoal-secondary">
                About Me *
              </label>
              <textarea
                rows={4}
                required
                value={aboutMe}
                onChange={(e) => setAboutMe(e.target.value)}
                placeholder="Share your lifestyle, warmth, and what makes spending time with you special..."
                className="input-rose"
              />
            </div>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div>
                <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-charcoal-secondary">
                  Personality Description *
                </label>
                <input
                  type="text"
                  required
                  value={personality}
                  onChange={(e) => setPersonality(e.target.value)}
                  placeholder="e.g. Warm, poised, attentive, and joyful"
                  className="input-rose"
                />
              </div>

              <div>
                <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-charcoal-secondary">
                  Preferred Type of Connection *
                </label>
                <select
                  value={connectionPreference}
                  onChange={(e) => setConnectionPreference(e.target.value)}
                  className="input-rose"
                >
                  <option value="Romantic Dating & Meaningful Companionship">
                    Romantic Dating &amp; Meaningful Companionship
                  </option>
                  <option value="Serious Relationship & Long-Term Partnership">
                    Serious Relationship &amp; Long-Term Partnership
                  </option>
                  <option value="Social Discovery & Cultured Evenings">
                    Social Discovery &amp; Cultured Evenings
                  </option>
                  <option value="Weekend Travel & Gentlemanly Companionship">
                    Weekend Travel &amp; Gentlemanly Companionship
                  </option>
                </select>
              </div>
            </div>

            <div>
              <label className="mb-2 block text-xs font-semibold uppercase tracking-wider text-charcoal-secondary">
                Select Interests
              </label>
              <div className="flex flex-wrap gap-2">
                {SUGGESTED_INTERESTS.map((item) => {
                  const active = interests.includes(item);
                  return (
                    <button
                      key={item}
                      type="button"
                      onClick={() => toggleItem(interests, item, setInterests)}
                      className={`rounded-full border px-3.5 py-1.5 text-xs font-medium transition-colors ${
                        active
                          ? 'border-burgundy-700 bg-burgundy-700 text-white'
                          : 'border-white/18 bg-[#22060F]/85 text-charcoal hover:border-burgundy-300'
                      }`}
                    >
                      {item}
                    </button>
                  );
                })}
              </div>
            </div>

            <div>
              <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-charcoal-secondary">
                Hobbies (Comma-separated)
              </label>
              <input
                type="text"
                value={hobbiesText}
                onChange={(e) => setHobbiesText(e.target.value)}
                placeholder="e.g. Cooking, Reading, Beach Strolls, Tennis"
                className="input-rose"
              />
            </div>

            <div>
              <label className="mb-2 block text-xs font-semibold uppercase tracking-wider text-charcoal-secondary">
                Languages Spoken
              </label>
              <div className="flex flex-wrap gap-2">
                {SUGGESTED_LANGUAGES.map((lang) => {
                  const active = languages.includes(lang);
                  return (
                    <button
                      key={lang}
                      type="button"
                      onClick={() => toggleItem(languages, lang, setLanguages)}
                      className={`rounded-full border px-3.5 py-1.5 text-xs font-medium transition-colors ${
                        active
                          ? 'border-burgundy-700 bg-burgundy-50 font-semibold text-burgundy-700'
                          : 'border-white/18 bg-[#22060F]/85 text-charcoal'
                      }`}
                    >
                      {lang}
                    </button>
                  );
                })}
              </div>
            </div>
          </div>
        </section>

        {/* SECTION D: Verification and Consent */}
        <section className="card-rose p-6 sm:p-8">
          <h2 className="text-2xl font-bold text-charcoal">
            Section D: Verification &amp; Explicit Consent
          </h2>
          <p className="mt-1 text-xs text-charcoal-secondary">
            Every declaration below is required prior to administrator review and profile
            publication.
          </p>

          <div className="mt-5 space-y-3 text-sm text-charcoal">
            {[
              {
                checked: consentAccurateInfo,
                set: setConsentAccurateInfo,
                label: 'I confirm that all submitted personal and profile information is truthful and accurate.',
              },
              {
                checked: consentAge18,
                set: setConsentAge18,
                label: 'I confirm that I am at least 18 years old.',
              },
              {
                checked: consentProfileReview,
                set: setConsentProfileReview,
                label: 'I consent to administrator review and verification of my application.',
              },
              {
                checked: consentDisplayPhotos,
                set: setConsentDisplayPhotos,
                label: 'I consent to display my uploaded profile and gallery photographs to verified My Rose members.',
              },
              {
                checked: consentDisplayPublicInfo,
                set: setConsentDisplayPublicInfo,
                label: 'I consent to display my Section C public profile information (never my Section B residential details).',
              },
              {
                checked: consentTermsPrivacy,
                set: setConsentTermsPrivacy,
                label: 'I agree to the My Rose Terms & Conditions and Privacy Policy.',
              },
            ].map((item, idx) => (
              <label
                key={idx}
                className="flex cursor-pointer items-start gap-3 rounded-xl border border-white/14 bg-warmwhite p-3.5 text-xs leading-relaxed"
              >
                <input
                  type="checkbox"
                  checked={item.checked}
                  onChange={(e) => item.set(e.target.checked)}
                  className="mt-0.5 h-4 w-4 rounded border-burgundy-300 text-burgundy-700 focus:ring-burgundy-700"
                />
                <span>{item.label}</span>
              </label>
            ))}
          </div>

          <div className="mt-7 flex flex-wrap items-center justify-end gap-3">
            {appStatus !== 'approved' && (
              <button
                type="button"
                onClick={handleManualSaveDraft}
                className="btn-outline-rose"
              >
                <Save className="h-4 w-4" />
                Save Incomplete Progress
              </button>
            )}
            <button type="submit" disabled={submitting} className="btn-burgundy px-8 py-3.5">
              <Send className="h-4 w-4" />
              {submitting
                ? appStatus === 'approved'
                  ? 'Submitting Changes...'
                  : 'Submitting for Review...'
                : appStatus === 'approved'
                  ? 'Submit Changes for Admin Approval'
                  : 'Submit Application for Review'}
            </button>
          </div>
        </section>
      </form>

      <TalkToAgentFab memberNickname={nickname || undefined} />
    </div>
  );
}
