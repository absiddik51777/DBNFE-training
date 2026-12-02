export type BnfePrepStatus = 'Pending' | 'Copied' | 'Registered';

export type BnfeStudentType = 'REG' | 'RPL';

export interface BnfeExportRecord {
  program: string;
  instituteType: string;
  institution: string;
  trade: string;
  gender: string;
  upazila: string;
  nameBn: string;
  nameEn: string;
  fatherNameEn: string;
  fatherNameBn: string;
  motherNameEn: string;
  motherNameBn: string;
  address: string;
  email: string;
  dateOfBirth: string;
  brn: string;
  nid: string;
  mobile: string;
  startDate: string;
  education: string;
  studentType: BnfeStudentType;
  photo: string;
  attachment: string;
}

export type BnfeFieldKey = keyof BnfeExportRecord;

export interface BnfeLocalRecord {
  localId: string;
  status: BnfePrepStatus;
  bnfeCandidateId?: string;
  batchLabel?: string;
  sourceTraineeId?: string;
  sourcePhotoUrl?: string;
  updatedAt: number;
  data: BnfeExportRecord;
}

export interface BnfeDefaultDropdowns {
  program: string;
  instituteType: string;
  institution: string;
  trade: string;
  upazila: string;
  startDate: string;
  studentType: BnfeStudentType;
  maleLabel: string;
  femaleLabel: string;
  otherGenderLabel: string;
}

export interface BnfeFieldMeta {
  key: BnfeFieldKey;
  labelBn: string;
  group: 'dropdown' | 'text' | 'number_date' | 'other' | 'file';
  required: boolean;
  placeholder?: string;
  hint?: string;
}

export const BNFE_REQUIRED_FIELDS: BnfeFieldKey[] = [
  'program',
  'institution',
  'trade',
  'nameBn',
  'nameEn',
  'dateOfBirth',
  'brn',
  'motherNameEn',
  'fatherNameEn',
  'gender',
  'upazila',
  'address',
  'mobile',
  'education',
  'startDate',
  'photo',
];

export const BNFE_FIELDS_META: BnfeFieldMeta[] = [
  { key: 'program', labelBn: 'প্রোগ্রাম (program)', group: 'dropdown', required: true, placeholder: 'যেমন: Class 8 Dropout / দক্ষতা উন্নয়ন' },
  { key: 'instituteType', labelBn: 'প্রতিষ্ঠানের ধরন (instituteType)', group: 'dropdown', required: false, placeholder: 'BNFE ড্রপডাউন টেক্সট (ঐচ্ছিক)' },
  { key: 'institution', labelBn: 'প্রতিষ্ঠানের নাম (institution)', group: 'dropdown', required: true, placeholder: 'BNFE ড্রপডাউন অপশনের হুবহু নাম' },
  { key: 'trade', labelBn: 'ট্রেড (trade)', group: 'dropdown', required: true, placeholder: 'BNFE ড্রপডাউন অপশনের হুবহু নাম' },
  { key: 'gender', labelBn: 'লিঙ্গ (gender)', group: 'dropdown', required: true, placeholder: 'যেমন: Male / Female বা পুরুষ / নারী' },
  { key: 'upazila', labelBn: 'উপজেলা (upazila)', group: 'dropdown', required: true, placeholder: 'যেমন: হালুয়াঘাট / Haluaghat' },

  { key: 'nameBn', labelBn: 'শিক্ষার্থীর নাম বাংলায় (nameBn)', group: 'text', required: true, placeholder: 'যেমন: মোঃ শাকিল আহমেদ' },
  { key: 'nameEn', labelBn: 'শিক্ষার্থীর নাম ইংরেজিতে (nameEn)', group: 'text', required: true, placeholder: "Letters, spaces and . ' - only" },
  { key: 'fatherNameEn', labelBn: 'পিতার নাম ইংরেজিতে (fatherNameEn)', group: 'text', required: true, placeholder: 'যেমন: Md. Rafiqul Islam' },
  { key: 'fatherNameBn', labelBn: 'পিতার নাম বাংলায় (fatherNameBn)', group: 'text', required: false, placeholder: 'যেমন: মোঃ রফিকুল ইসলাম' },
  { key: 'motherNameEn', labelBn: 'মাতার নাম ইংরেজিতে (motherNameEn)', group: 'text', required: true, placeholder: 'যেমন: Mst. Rahima Begum' },
  { key: 'motherNameBn', labelBn: 'মাতার নাম বাংলায় (motherNameBn)', group: 'text', required: false, placeholder: 'যেমন: মোসাঃ রহিমা বেগম' },
  { key: 'address', labelBn: 'ঠিকানা (address)', group: 'text', required: true, placeholder: 'গ্রাম, ডাকঘর, উপজেলা, জেলা' },
  { key: 'email', labelBn: 'ইমেইল (email)', group: 'text', required: false, placeholder: 'example@mail.com (ঐচ্ছিক)' },

  { key: 'dateOfBirth', labelBn: 'জন্ম তারিখ (dateOfBirth)', group: 'number_date', required: true, placeholder: 'dd-mm-yyyy (যেমন: 15-03-2008)' },
  { key: 'brn', labelBn: 'জন্ম নিবন্ধন নম্বর (brn)', group: 'number_date', required: true, placeholder: 'সঠিক ১৭ ডিজিট (ইংরেজি সংখ্যা)' },
  { key: 'nid', labelBn: 'এনআইডি নম্বর (nid)', group: 'number_date', required: false, placeholder: 'খালি অথবা ১০ / ১৩ / ১৭ ডিজিট' },
  { key: 'mobile', labelBn: 'মোবাইল নম্বর (mobile)', group: 'number_date', required: true, placeholder: '017xxxxxxxx (১১ ডিজিট)' },
  { key: 'startDate', labelBn: 'প্রশিক্ষণ শুরুর তারিখ (startDate)', group: 'number_date', required: true, placeholder: 'dd-mm-yyyy (যেমন: 01-02-2026)' },
  { key: 'education', labelBn: 'শিক্ষাগত যোগ্যতা (education)', group: 'number_date', required: true, placeholder: 'যেমন: Class 7 / 7' },

  { key: 'studentType', labelBn: 'শিক্ষার্থীর ধরন (studentType)', group: 'other', required: false },
  { key: 'photo', labelBn: 'ছবি — পাসপোর্ট JPEG < 100 KB (photo)', group: 'file', required: true },
  { key: 'attachment', labelBn: 'সংযুক্তি ডকুমেন্ট (attachment)', group: 'file', required: false },
];

export const BNFE_FIELD_LABEL_MAP: Record<BnfeFieldKey, string> = BNFE_FIELDS_META.reduce(
  (acc, item) => {
    acc[item.key] = item.labelBn;
    return acc;
  },
  {} as Record<BnfeFieldKey, string>
);

export const BNFE_MAPPABLE_FIELDS: BnfeFieldMeta[] = BNFE_FIELDS_META.filter(
  (f) => f.key !== 'photo' && f.key !== 'attachment'
);

const RECORDS_STORAGE_KEY = 'bnfe_portal_prep_records_v1';
const COL_MAPPING_STORAGE_KEY = 'bnfe_portal_col_mapping_v1';
const DEFAULTS_STORAGE_KEY = 'bnfe_portal_default_dropdowns_v1';

const BANGLA_DIGIT_MAP: Record<string, string> = {
  '০': '0',
  '১': '1',
  '২': '2',
  '৩': '3',
  '৪': '4',
  '৫': '5',
  '৬': '6',
  '৭': '7',
  '৮': '8',
  '৯': '9',
};

export function banglaToEnglishDigits(input: string): string {
  return String(input || '').replace(/[০-৯]/g, (ch) => BANGLA_DIGIT_MAP[ch] ?? ch);
}

export function createEmptyBnfeExportRecord(
  defaults?: Partial<BnfeDefaultDropdowns>
): BnfeExportRecord {
  return {
    program: defaults?.program || '',
    instituteType: defaults?.instituteType || '',
    institution: defaults?.institution || '',
    trade: defaults?.trade || '',
    gender: '',
    upazila: defaults?.upazila || '',
    nameBn: '',
    nameEn: '',
    fatherNameEn: '',
    fatherNameBn: '',
    motherNameEn: '',
    motherNameBn: '',
    address: '',
    email: '',
    dateOfBirth: '',
    brn: '',
    nid: '',
    mobile: '',
    startDate: defaults?.startDate || '',
    education: '',
    studentType: defaults?.studentType === 'RPL' ? 'RPL' : 'REG',
    photo: '',
    attachment: '',
  };
}

/**
 * Normalizes flexible incoming dates (YYYY-MM-DD, DD/MM/YYYY, DD.MM.YYYY, Excel serial, timestamp)
 * into dd-mm-yyyy with English digits.
 */
export function normalizeToDdMmYyyy(raw: unknown): string {
  if (raw === null || raw === undefined || raw === '') return '';

  if (typeof raw === 'number' && Number.isFinite(raw)) {
    // Distinguish Excel serial date (roughly 1000..90000) vs epoch timestamp
    if (raw > 1000 && raw < 90000) {
      const utcDays = raw - 25569;
      const d = new Date(utcDays * 86400 * 1000);
      if (!isNaN(d.getTime())) {
        return `${String(d.getUTCDate()).padStart(2, '0')}-${String(d.getUTCMonth() + 1).padStart(2, '0')}-${d.getUTCFullYear()}`;
      }
    } else if (raw > 1e10) {
      const d = new Date(raw);
      if (!isNaN(d.getTime())) {
        return `${String(d.getDate()).padStart(2, '0')}-${String(d.getMonth() + 1).padStart(2, '0')}-${d.getFullYear()}`;
      }
    }
  }

  const str = banglaToEnglishDigits(String(raw)).trim();
  if (!str) return '';

  // Already dd-mm-yyyy or dd/mm/yyyy or dd.mm.yyyy
  const dmy = str.match(/^(\d{1,2})[-/.](\d{1,2})[-/.](\d{4})$/);
  if (dmy) {
    return `${dmy[1].padStart(2, '0')}-${dmy[2].padStart(2, '0')}-${dmy[3]}`;
  }

  // yyyy-mm-dd or yyyy/mm/dd
  const ymd = str.match(/^(\d{4})[-/.](\d{1,2})[-/.](\d{1,2})(?:T.*)?$/);
  if (ymd) {
    return `${ymd[3].padStart(2, '0')}-${ymd[2].padStart(2, '0')}-${ymd[1]}`;
  }

  return str;
}

export function normalizeMobileNumber(raw: unknown): string {
  let digits = banglaToEnglishDigits(String(raw || '')).replace(/[^\d]/g, '');
  if (digits.startsWith('8801') && digits.length === 13) {
    digits = digits.slice(2);
  }
  if (digits.length === 10 && digits.startsWith('1')) {
    digits = `0${digits}`;
  }
  return digits;
}

export function normalizeDigitsOnly(raw: unknown): string {
  return banglaToEnglishDigits(String(raw || '')).replace(/[^\d]/g, '');
}

export function normalizeBnfeFieldValue(key: BnfeFieldKey, val: unknown): string {
  const str = String(val ?? '').trim();
  if (!str) return key === 'studentType' ? 'REG' : '';

  switch (key) {
    case 'brn':
    case 'nid':
      return normalizeDigitsOnly(str);
    case 'mobile':
      return normalizeMobileNumber(str);
    case 'dateOfBirth':
    case 'startDate':
      return normalizeToDdMmYyyy(str);
    case 'education':
      return banglaToEnglishDigits(str).trim();
    case 'studentType':
      return str.toUpperCase() === 'RPL' ? 'RPL' : 'REG';
    default:
      return str;
  }
}

export function isValidRealDdMmYyyy(
  value: string,
  options?: { notFuture?: boolean }
): { valid: boolean; reason?: string } {
  const normalized = banglaToEnglishDigits(value).trim();
  const match = normalized.match(/^(\d{2})-(\d{2})-(\d{4})$/);
  if (!match) {
    return { valid: false, reason: 'তারিখ অবশ্যই dd-mm-yyyy ফরম্যাটে হতে হবে (যেমন: 15-03-2008)।' };
  }

  const day = Number(match[1]);
  const month = Number(match[2]);
  const year = Number(match[3]);

  if (year < 1900 || year > 2100 || month < 1 || month > 12 || day < 1 || day > 31) {
    return { valid: false, reason: 'বৈধ ক্যালেন্ডার তারিখ দিন।' };
  }

  const dateObj = new Date(year, month - 1, day);
  if (
    dateObj.getFullYear() !== year ||
    dateObj.getMonth() !== month - 1 ||
    dateObj.getDate() !== day
  ) {
    return { valid: false, reason: 'এই মাস/বছরের জন্য তারিখটি সঠিক নয়।' };
  }

  if (options?.notFuture) {
    const today = new Date();
    const todayStart = new Date(today.getFullYear(), today.getMonth(), today.getDate());
    if (dateObj.getTime() > todayStart.getTime()) {
      return { valid: false, reason: 'জন্ম তারিখ ভবিষ্যতের হতে পারবে না।' };
    }
  }

  return { valid: true };
}

export function getDataUrlByteSize(dataUrl: string): number {
  if (!dataUrl || !dataUrl.includes(',')) return 0;
  const base64 = dataUrl.split(',')[1] || '';
  const padding = base64.endsWith('==') ? 2 : base64.endsWith('=') ? 1 : 0;
  return Math.max(0, Math.floor((base64.length * 3) / 4) - padding);
}

export interface BnfeRecordValidation {
  isValid: boolean;
  fieldErrors: Partial<Record<BnfeFieldKey, string>>;
  missingRequired: BnfeFieldKey[];
}

export function validateBnfeRecord(record: BnfeExportRecord): BnfeRecordValidation {
  const fieldErrors: Partial<Record<BnfeFieldKey, string>> = {};
  const missingRequired: BnfeFieldKey[] = [];

  for (const key of BNFE_REQUIRED_FIELDS) {
    const val = String(record[key] || '').trim();
    if (!val) {
      missingRequired.push(key);
      fieldErrors[key] = `${BNFE_FIELD_LABEL_MAP[key]} আবশ্যক।`;
    }
  }

  if (record.nameEn.trim() && !/^[A-Za-z\s.'-]+$/.test(record.nameEn.trim())) {
    fieldErrors.nameEn = "ইংরেজি নামে শুধুমাত্র অক্ষর, স্পেস এবং . ' - ব্যবহার করা যাবে।";
  }

  if (record.dateOfBirth.trim()) {
    const dobCheck = isValidRealDdMmYyyy(record.dateOfBirth, { notFuture: true });
    if (!dobCheck.valid) {
      fieldErrors.dateOfBirth = dobCheck.reason || 'সঠিক জন্ম তারিখ দিন।';
    }
  }

  if (record.startDate.trim()) {
    const startCheck = isValidRealDdMmYyyy(record.startDate);
    if (!startCheck.valid) {
      fieldErrors.startDate = startCheck.reason || 'সঠিক শুরুর তারিখ দিন।';
    }
  }

  if (record.brn.trim()) {
    const cleanBrn = banglaToEnglishDigits(record.brn).trim();
    if (!/^\d{17}$/.test(cleanBrn)) {
      fieldErrors.brn = 'জন্ম নিবন্ধন নম্বর অবশ্যই সঠিক ১৭ ডিজিটের হতে হবে।';
    }
  }

  if (record.nid.trim()) {
    const cleanNid = banglaToEnglishDigits(record.nid).trim();
    if (!/^(?:\d{10}|\d{13}|\d{17})$/.test(cleanNid)) {
      fieldErrors.nid = 'এনআইডি খালি রাখুন অথবা ১০, ১৩ বা ১৭ ডিজিটের নম্বর দিন।';
    }
  }

  if (record.mobile.trim()) {
    const cleanMob = banglaToEnglishDigits(record.mobile).trim();
    if (!/^01[3-9]\d{8}$/.test(cleanMob)) {
      fieldErrors.mobile = 'বাংলাদেশি ১১ ডিজিটের মোবাইল নম্বর দিন (013-019 দিয়ে শুরু)।';
    }
  }

  if (record.email.trim() && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(record.email.trim())) {
    fieldErrors.email = 'সঠিক ইমেইল ঠিকানা দিন।';
  }

  if (record.studentType !== 'REG' && record.studentType !== 'RPL') {
    fieldErrors.studentType = 'REG অথবা RPL নির্বাচন করুন।';
  }

  if (record.photo.trim()) {
    if (!/^data:image\/jpeg;base64,[A-Za-z0-9+/=]+$/i.test(record.photo.trim())) {
      fieldErrors.photo = 'ছবি অবশ্যই JPEG data URL হতে হবে।';
    } else if (getDataUrlByteSize(record.photo.trim()) > 100 * 1024) {
      fieldErrors.photo = 'ছবির আকার ১০০ KB এর নিচে হতে হবে।';
    }
  }

  if (record.attachment.trim() && !/^data:[a-z0-9.+-]+\/[a-z0-9.+-]+;base64,/i.test(record.attachment.trim())) {
    fieldErrors.attachment = 'সংযুক্তি বৈধ data URL হতে হবে।';
  }

  return {
    isValid: Object.keys(fieldErrors).length === 0,
    fieldErrors,
    missingRequired,
  };
}

export function findDuplicateBrnNid(records: BnfeLocalRecord[]): {
  duplicateBrnIds: Set<string>;
  duplicateNidIds: Set<string>;
  duplicateBrnCount: number;
  duplicateNidCount: number;
} {
  const brnMap = new Map<string, string[]>();
  const nidMap = new Map<string, string[]>();

  for (const rec of records) {
    const brn = normalizeDigitsOnly(rec.data.brn);
    if (brn) {
      const list = brnMap.get(brn) || [];
      list.push(rec.localId);
      brnMap.set(brn, list);
    }

    const nid = normalizeDigitsOnly(rec.data.nid);
    if (nid) {
      const list = nidMap.get(nid) || [];
      list.push(rec.localId);
      nidMap.set(nid, list);
    }
  }

  const duplicateBrnIds = new Set<string>();
  let duplicateBrnCount = 0;
  brnMap.forEach((ids) => {
    if (ids.length > 1) {
      duplicateBrnCount += 1;
      ids.forEach((id) => duplicateBrnIds.add(id));
    }
  });

  const duplicateNidIds = new Set<string>();
  let duplicateNidCount = 0;
  nidMap.forEach((ids) => {
    if (ids.length > 1) {
      duplicateNidCount += 1;
      ids.forEach((id) => duplicateNidIds.add(id));
    }
  });

  return {
    duplicateBrnIds,
    duplicateNidIds,
    duplicateBrnCount,
    duplicateNidCount,
  };
}

/**
 * Strips local-only UI state and emits exact BNFE JSON keys required by bnfe-form-filler.user.js
 */
export function toBnfeExportPayload(records: BnfeLocalRecord[]): BnfeExportRecord[] {
  return records.map(({ data }) => ({
    program: data.program.trim(),
    instituteType: data.instituteType.trim(),
    institution: data.institution.trim(),
    trade: data.trade.trim(),
    gender: data.gender.trim(),
    upazila: data.upazila.trim(),
    nameBn: data.nameBn.trim(),
    nameEn: data.nameEn.trim(),
    fatherNameEn: data.fatherNameEn.trim(),
    fatherNameBn: data.fatherNameBn.trim(),
    motherNameEn: data.motherNameEn.trim(),
    motherNameBn: data.motherNameBn.trim(),
    address: data.address.trim(),
    email: data.email.trim(),
    dateOfBirth: banglaToEnglishDigits(data.dateOfBirth).trim(),
    brn: normalizeDigitsOnly(data.brn),
    nid: normalizeDigitsOnly(data.nid),
    mobile: normalizeMobileNumber(data.mobile),
    startDate: banglaToEnglishDigits(data.startDate).trim(),
    education: banglaToEnglishDigits(data.education).trim(),
    studentType: data.studentType === 'RPL' ? 'RPL' : 'REG',
    photo: data.photo.trim(),
    attachment: data.attachment.trim(),
  }));
}

export function loadBnfeRecords(): BnfeLocalRecord[] {
  try {
    const raw = localStorage.getItem(RECORDS_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.filter(
      (item): item is BnfeLocalRecord =>
        item && typeof item === 'object' && typeof item.localId === 'string' && item.data
    );
  } catch {
    return [];
  }
}

export function saveBnfeRecords(records: BnfeLocalRecord[]): void {
  try {
    localStorage.setItem(RECORDS_STORAGE_KEY, JSON.stringify(records));
  } catch (err) {
    console.warn('Could not save BNFE prep records to localStorage:', err);
  }
}

export function loadColumnMapping(): Partial<Record<BnfeFieldKey, string>> {
  try {
    const raw = localStorage.getItem(COL_MAPPING_STORAGE_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === 'object' ? parsed : {};
  } catch {
    return {};
  }
}

export function saveColumnMapping(mapping: Partial<Record<BnfeFieldKey, string>>): void {
  try {
    localStorage.setItem(COL_MAPPING_STORAGE_KEY, JSON.stringify(mapping));
  } catch {
    // Ignore storage quota errors
  }
}

export const INITIAL_DEFAULT_DROPDOWNS: BnfeDefaultDropdowns = {
  program: '',
  instituteType: '',
  institution: '',
  trade: '',
  upazila: '',
  startDate: '',
  studentType: 'REG',
  maleLabel: 'Male',
  femaleLabel: 'Female',
  otherGenderLabel: 'Other',
};

export function loadDefaultDropdowns(): BnfeDefaultDropdowns {
  try {
    const raw = localStorage.getItem(DEFAULTS_STORAGE_KEY);
    if (!raw) return INITIAL_DEFAULT_DROPDOWNS;
    const parsed = JSON.parse(raw);
    return {
      ...INITIAL_DEFAULT_DROPDOWNS,
      ...(parsed && typeof parsed === 'object' ? parsed : {}),
    };
  } catch {
    return INITIAL_DEFAULT_DROPDOWNS;
  }
}

export function saveDefaultDropdowns(defaults: BnfeDefaultDropdowns): void {
  try {
    localStorage.setItem(DEFAULTS_STORAGE_KEY, JSON.stringify(defaults));
  } catch {
    // Ignore storage quota errors
  }
}

export function generateLocalId(): string {
  return `bnfe_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
}
