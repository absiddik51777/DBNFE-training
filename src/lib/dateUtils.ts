import { format } from 'date-fns';

/**
 * Safely format any date value (timestamp number, Firestore Timestamp, ISO string, Date object)
 * without ever throwing a runtime RangeError / Invalid time value exception.
 */
export function safeFormatDate(val: any, formatPattern = 'dd MMM yyyy'): string {
  if (!val) return '-';
  try {
    // 1. Firestore Timestamp with toDate()
    if (typeof val?.toDate === 'function') {
      const d = val.toDate();
      if (d instanceof Date && !isNaN(d.getTime())) {
        return format(d, formatPattern);
      }
    }
    // 2. Firestore Timestamp-like object { seconds: 1234567890 }
    if (typeof val === 'object' && typeof val.seconds === 'number') {
      const d = new Date(val.seconds * 1000);
      if (!isNaN(d.getTime())) {
        return format(d, formatPattern);
      }
    }
    // 3. Millisecond timestamp number
    if (typeof val === 'number') {
      const d = new Date(val);
      if (!isNaN(d.getTime())) {
        return format(d, formatPattern);
      }
    }
    // 4. ISO string or date string
    if (typeof val === 'string') {
      // Check if it's already in requested format
      const d = new Date(val);
      if (!isNaN(d.getTime())) {
        return format(d, formatPattern);
      }
    }
  } catch (e) {
    // Graceful fallback
  }
  return typeof val === 'string' ? val : '-';
}

/**
 * Convert any date value into a standard millisecond timestamp number.
 */
export function toTimestampNumber(val: any): number {
  if (!val) return Date.now();
  if (typeof val === 'number') return val;
  if (typeof val?.toMillis === 'function') return val.toMillis();
  if (typeof val?.toDate === 'function') return val.toDate().getTime();
  if (typeof val === 'object' && typeof val.seconds === 'number') return val.seconds * 1000;
  if (typeof val === 'string') {
    const d = new Date(val);
    if (!isNaN(d.getTime())) return d.getTime();
  }
  return Date.now();
}

/**
 * Converts Western digits to Bengali numerals.
 */
export function toBn(num: number | string | undefined | null): string {
  if (num === undefined || num === null) return '০';
  const bnDigits = ['০', '১', '২', '৩', '৪', '৫', '৬', '৭', '৮', '৯'];
  return String(num).replace(/[0-9]/g, d => bnDigits[parseInt(d, 10)]);
}

/**
 * Converts Bengali numerals (০-৯) to Western ASCII digits (0-9).
 */
export function toEnDigits(str: string | number | undefined | null): string {
  if (str === undefined || str === null) return '';
  const bnDigits = ['০', '১', '২', '৩', '৪', '৫', '৬', '৭', '৮', '৯'];
  return String(str).replace(/[০-৯]/g, d => {
    const idx = bnDigits.indexOf(d);
    return idx !== -1 ? String(idx) : d;
  });
}

/**
 * Format date string (YYYY-MM-DD) into Bengali readable string (e.g. ১৫ অক্টোবর ২০২৬, বৃহস্পতিবার)
 */
export function formatBengaliDate(dateStr: string): string {
  if (!dateStr) return '';
  try {
    const parts = dateStr.split('-');
    if (parts.length === 3) {
      const year = parseInt(parts[0], 10);
      const month = parseInt(parts[1], 10) - 1;
      const day = parseInt(parts[2], 10);
      const d = new Date(year, month, day);
      const BN_MONTHS = ['জানুয়ারি', 'ফেব্রুয়ারি', 'মার্চ', 'এপ্রিল', 'মে', 'জুন', 'জুলাই', 'আগস্ট', 'সেপ্টেম্বর', 'অক্টোবর', 'নভেম্বর', 'ডিসেম্বর'];
      const BN_DAYS = ['রবিবার', 'সোমবার', 'মঙ্গলবার', 'বুধবার', 'বৃহস্পতিবার', 'শুক্রবার', 'শনিবার'];
      return `${toBn(day)} ${BN_MONTHS[month]} ${toBn(year)}, ${BN_DAYS[d.getDay()]}`;
    }
  } catch (e) {}
  return dateStr;
}

export interface OfficialDualBengaliDate {
  banglaDateLine: string;
  gregorianDateLine: string;
}

/**
 * Formats YYYY-MM-DD (default today) into official Bangladesh Secretariat dual-calendar date:
 *   Top line:    ১৫ অগ্রহায়ণ ১৪৩৩ বঙ্গাব্দ  (revised Bangladesh Bangla calendar)
 *   Bottom line: ৩০ নভেম্বর ২০২৬ খ্রিস্টাব্দ
 */
export function formatOfficialDualBengaliDate(dateStr?: string): OfficialDualBengaliDate {
  const now = new Date();
  let gy = now.getFullYear();
  let gm = now.getMonth() + 1;
  let gd = now.getDate();

  if (dateStr) {
    const parts = toEnDigits(dateStr).split('-');
    if (parts.length === 3) {
      const py = parseInt(parts[0], 10);
      const pm = parseInt(parts[1], 10);
      const pd = parseInt(parts[2], 10);
      if (py >= 1900 && py <= 2100 && pm >= 1 && pm <= 12 && pd >= 1 && pd <= 31) {
        gy = py;
        gm = pm;
        gd = pd;
      }
    }
  }

  const GREGORIAN_MONTHS_BN = [
    'জানুয়ারি',
    'ফেব্রুয়ারি',
    'মার্চ',
    'এপ্রিল',
    'মে',
    'জুন',
    'জুলাই',
    'আগস্ট',
    'সেপ্টেম্বর',
    'অক্টোবর',
    'নভেম্বর',
    'ডিসেম্বর',
  ];

  const BANGLA_MONTHS = [
    'বৈশাখ',
    'জ্যৈষ্ঠ',
    'আষাঢ়',
    'শ্রাবণ',
    'ভাদ্র',
    'আশ্বিন',
    'কার্তিক',
    'অগ্রহায়ণ',
    'পৌষ',
    'মাঘ',
    'ফাল্গুন',
    'চৈত্র',
  ];

  const isLeapYear = (gy % 4 === 0 && gy % 100 !== 0) || gy % 400 === 0;
  let banglaYear = gy - 594;
  let banglaMonthIdx = 0; // 0 = বৈশাখ ... 11 = চৈত্র
  let banglaDay = 1;

  if (gm === 1) {
    if (gd <= 14) {
      banglaMonthIdx = 8; // পৌষ
      banglaDay = gd + 16;
    } else {
      banglaMonthIdx = 9; // মাঘ
      banglaDay = gd - 14;
    }
  } else if (gm === 2) {
    if (gd <= 13) {
      banglaMonthIdx = 9; // মাঘ
      banglaDay = gd + 17;
    } else {
      banglaMonthIdx = 10; // ফাল্গুন
      banglaDay = gd - 13;
    }
  } else if (gm === 3) {
    if (gd <= 14) {
      banglaMonthIdx = 10; // ফাল্গুন
      banglaDay = gd + (isLeapYear ? 16 : 15);
    } else {
      banglaMonthIdx = 11; // চৈত্র
      banglaDay = gd - 14;
    }
  } else if (gm === 4) {
    if (gd <= 13) {
      banglaMonthIdx = 11; // চৈত্র
      banglaDay = gd + 17;
    } else {
      banglaYear = gy - 593;
      banglaMonthIdx = 0; // বৈশাখ
      banglaDay = gd - 13;
    }
  } else if (gm === 5) {
    banglaYear = gy - 593;
    if (gd <= 14) {
      banglaMonthIdx = 0; // বৈশাখ
      banglaDay = gd + 17;
    } else {
      banglaMonthIdx = 1; // জ্যৈষ্ঠ
      banglaDay = gd - 14;
    }
  } else if (gm === 6) {
    banglaYear = gy - 593;
    if (gd <= 14) {
      banglaMonthIdx = 1; // জ্যৈষ্ঠ
      banglaDay = gd + 17;
    } else {
      banglaMonthIdx = 2; // আষাঢ়
      banglaDay = gd - 14;
    }
  } else if (gm === 7) {
    banglaYear = gy - 593;
    if (gd <= 15) {
      banglaMonthIdx = 2; // আষাঢ়
      banglaDay = gd + 16;
    } else {
      banglaMonthIdx = 3; // শ্রাবণ
      banglaDay = gd - 15;
    }
  } else if (gm === 8) {
    banglaYear = gy - 593;
    if (gd <= 15) {
      banglaMonthIdx = 3; // শ্রাবণ
      banglaDay = gd + 16;
    } else {
      banglaMonthIdx = 4; // ভাদ্র
      banglaDay = gd - 15;
    }
  } else if (gm === 9) {
    banglaYear = gy - 593;
    if (gd <= 15) {
      banglaMonthIdx = 4; // ভাদ্র
      banglaDay = gd + 16;
    } else {
      banglaMonthIdx = 5; // আশ্বিন
      banglaDay = gd - 15;
    }
  } else if (gm === 10) {
    banglaYear = gy - 593;
    if (gd <= 16) {
      banglaMonthIdx = 5; // আশ্বিন
      banglaDay = gd + 15;
    } else {
      banglaMonthIdx = 6; // কার্তিক
      banglaDay = gd - 16;
    }
  } else if (gm === 11) {
    banglaYear = gy - 593;
    if (gd <= 15) {
      banglaMonthIdx = 6; // কার্তিক
      banglaDay = gd + 15;
    } else {
      banglaMonthIdx = 7; // অগ্রহায়ণ
      banglaDay = gd - 15;
    }
  } else {
    // gm === 12
    banglaYear = gy - 593;
    if (gd <= 15) {
      banglaMonthIdx = 7; // অগ্রহায়ণ
      banglaDay = gd + 15;
    } else {
      banglaMonthIdx = 8; // পৌষ
      banglaDay = gd - 15;
    }
  }

  return {
    banglaDateLine: `${toBn(banglaDay)} ${BANGLA_MONTHS[banglaMonthIdx]} ${toBn(banglaYear)} বঙ্গাব্দ`,
    gregorianDateLine: `${toBn(gd)} ${GREGORIAN_MONTHS_BN[gm - 1]} ${toBn(gy)} খ্রিস্টাব্দ`,
  };
}

/**
 * Normalizes a Birth Registration Number (UBRN): converts Bengali digits and strips non-numeric characters.
 */
export function normalizeUBRN(val?: string | null): string {
  if (!val) return '';
  return toEnDigits(val).replace(/\D/g, '').trim();
}

/**
 * Normalizes date of birth to standard YYYY-MM-DD format for BDRIS verification.
 */
export function normalizeBirthDate(dob?: string | null): string {
  if (!dob) return '';
  const cleaned = toEnDigits(dob).trim();
  if (/^\d{4}-\d{2}-\d{2}$/.test(cleaned)) {
    return cleaned;
  }
  const parts = cleaned.split(/[-/.]/);
  if (parts.length === 3) {
    if (parts[0].length === 4) {
      return `${parts[0]}-${parts[1].padStart(2, '0')}-${parts[2].padStart(2, '0')}`;
    } else if (parts[2].length === 4) {
      return `${parts[2]}-${parts[1].padStart(2, '0')}-${parts[0].padStart(2, '0')}`;
    }
  }
  return cleaned;
}

export interface AgeBreakdown {
  years: number;
  months: number;
}

/**
 * Calculates completed years and remaining months from dateOfBirth as of a reference date
 * (such as batch startDate). Returns null if dateOfBirth is invalid or in the future.
 */
export function calculateAgeYearsMonthsAtDate(
  dob?: string | null,
  referenceDateInput?: number | string | Date | { seconds?: number; toDate?: () => Date } | null
): AgeBreakdown | null {
  const normalized = normalizeBirthDate(dob);
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(normalized);
  if (!match) return null;

  const birthYear = parseInt(match[1], 10);
  const birthMonth = parseInt(match[2], 10);
  const birthDay = parseInt(match[3], 10);
  if (
    birthYear < 1900 ||
    birthYear > 2100 ||
    birthMonth < 1 ||
    birthMonth > 12 ||
    birthDay < 1 ||
    birthDay > 31
  ) {
    return null;
  }

  const checkBirth = new Date(birthYear, birthMonth - 1, birthDay);
  if (
    checkBirth.getFullYear() !== birthYear ||
    checkBirth.getMonth() !== birthMonth - 1 ||
    checkBirth.getDate() !== birthDay
  ) {
    return null;
  }

  let refDate: Date;
  if (referenceDateInput instanceof Date && !isNaN(referenceDateInput.getTime())) {
    refDate = referenceDateInput;
  } else if (referenceDateInput !== undefined && referenceDateInput !== null && referenceDateInput !== '') {
    const ts = toTimestampNumber(referenceDateInput);
    const parsed = new Date(ts);
    refDate = !isNaN(parsed.getTime()) ? parsed : new Date();
  } else {
    refDate = new Date();
  }

  const refYear = refDate.getFullYear();
  const refMonth = refDate.getMonth() + 1;
  const refDay = refDate.getDate();

  let years = refYear - birthYear;
  let months = refMonth - birthMonth;
  if (refDay < birthDay) {
    months -= 1;
  }
  if (months < 0) {
    years -= 1;
    months += 12;
  }

  if (years < 0) return null;
  return { years, months };
}

/**
 * Formats age at referenceDateInput as "২০ বছর ৮ মাস" (or "২০ বছর" / "৮ মাস").
 */
export function formatAgeYearsMonthsAtDate(
  dob?: string | null,
  referenceDateInput?: number | string | Date | { seconds?: number; toDate?: () => Date } | null,
  useBengaliDigits = true
): string | null {
  const breakdown = calculateAgeYearsMonthsAtDate(dob, referenceDateInput);
  if (!breakdown) return null;
  const { years, months } = breakdown;
  const num = (n: number) => (useBengaliDigits ? toBn(n) : String(n));
  if (years === 0 && months === 0) {
    return useBengaliDigits ? '১ মাসের কম' : '1 মাসের কম';
  }
  if (years === 0) {
    return `${num(months)} মাস`;
  }
  if (months === 0) {
    return `${num(years)} বছর`;
  }
  return `${num(years)} বছর ${num(months)} মাস`;
}

/**
 * Calculates completed age in years from dateOfBirth as of a reference date
 * (such as batch startDate). Returns null if dateOfBirth is invalid or in the future.
 */
export function calculateAgeAtDate(
  dob?: string | null,
  referenceDateInput?: number | string | Date | { seconds?: number; toDate?: () => Date } | null
): number | null {
  return calculateAgeYearsMonthsAtDate(dob, referenceDateInput)?.years ?? null;
}
