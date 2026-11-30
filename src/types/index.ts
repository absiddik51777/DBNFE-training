import type { AppFontFamily } from '../lib/theme';

export type UserRole = 'Course Director' | 'FMA' | 'Trainer' | string;

export interface PermissionDefinition {
  key: string;
  nameBn: string;
  nameEn: string;
  descriptionBn: string;
  module: string;
  moduleBn: string;
  isPageView?: boolean;
}

export interface Role {
  id: string;
  name: string;
  nameBn: string;
  code: string;
  description: string;
  isSystem: boolean; // System roles cannot be deleted
  permissions: string[];
  defaultLandingRoute?: string;
  createdAt: number;
  updatedAt?: number;
}

export type TrainerType = 'Skill Trainer' | 'Literacy Trainer';

export interface UserProfile {
  id: string;
  name: string;
  email: string;
  phone: string;
  role: UserRole;
  trainerType?: TrainerType; // 'Skill Trainer' (স্কিল ট্রেইনার) or 'Literacy Trainer' (লিটারেসি ট্রেইনার)
  instituteId?: string;
  instituteName?: string;
  batchId?: string;
  batchName?: string;
  status: 'Active' | 'Inactive' | 'Pending Approval';
  photoURL?: string;
  approvedAt?: number;
  approvedBy?: string;
  rejectionReason?: string;
  notificationsSeenAt?: unknown;
  notificationsClearedAt?: unknown;
  createdAt: number;
  updatedAt?: number;
}

export interface Institute {
  id: string;
  code?: string;
  name: string;
  address: string;
  contactPerson: string;
  phone: string;
  email: string;
  status: 'Active' | 'Inactive' | 'Archived';
  isArchived?: boolean;
  archivedAt?: number;
  archivedReason?: string;
  createdAt: number;
}

export interface Trade {
  id: string;
  name: string;
  nameEn?: string;
  code: string;
  description: string;
  duration: string; // e.g., '৬ মাস (৩৬০ ঘণ্টা)'
  status: 'Active' | 'Inactive' | 'Archived';
  isArchived?: boolean;
  archivedAt?: number;
  archivedReason?: string;
  createdAt: number;
  updatedAt?: number;
}

export interface Batch {
  id: string;
  name: string;
  batchCode?: string;
  instituteId: string;
  tradeId: string;
  skillTrainerId?: string; // স্কিল ট্রেইনার আইডি
  skillTrainerName?: string; // স্কিল ট্রেইনার নাম
  literacyTrainerId?: string; // লিটারেসি ট্রেইনার আইডি
  literacyTrainerName?: string; // লিটারেসি ট্রেইনার নাম
  fiscalYear?: string; // e.g., '2025-2026'
  startDate: number;
  endDate: number;
  maxTrainees: number;
  status: 'Upcoming' | 'Active' | 'Completed' | 'Archived' | 'Cancelled';
  cancellationReason?: string;
  isArchived?: boolean;
  archivedAt?: number;
  archivedReason?: string;
  createdAt: number;
  updatedAt?: number;
}

export type TraineeStatus = 'Active' | 'Completed' | 'Dropped Out' | 'Archived';

export interface Trainee {
  id: string;
  traineeId: string;
  registrationNumber?: string;
  nameEn: string;
  nameBn: string;
  fatherNameEn: string;
  fatherNameBn: string;
  motherNameEn: string;
  motherNameBn: string;
  dateOfBirth: string;
  gender: 'Male' | 'Female' | 'Other';
  nidOrBirthRegistration: string;
  mobileNumber: string;
  address: string;
  addressEn?: string;
  permanentAddress?: string;
  permanentAddressEn?: string;
  presentAddress?: string;
  presentAddressEn?: string;
  sameAsPermanentAddress?: boolean;
  photoUrl?: string;

  lastClassCompleted: string;
  previousSchoolName: string;
  yearOfDropout: string;
  reasonForDropout: string;

  instituteId: string;
  tradeId: string;
  batchId: string;
  admissionDate: number;
  trainingStartDate: number;
  trainingEndDate: number;
  status: TraineeStatus;
  isArchived?: boolean;
  archivedAt?: number;
  archivedReason?: string;
  
  // Birth Registration (BRN) Verification
  is_brn_verified?: boolean;
  brn_remark?: string;
  brn_verified_at?: number;
  brn_verified_by?: string;

  createdAt: number;
  updatedAt?: number;
}

export type AttendanceStatus = 'Present' | 'Absent' | 'Leave';

export interface AttendanceRecord {
  id: string;
  batchId: string;
  instituteId: string;
  tradeId: string;
  date: string; // YYYY-MM-DD
  traineeId: string;
  status: AttendanceStatus;
  remarks?: string;
  recordedBy: string;
  createdAt: number;
  updatedAt?: number;
}

export interface Exam {
  id: string;
  name: string;
  type: string;
  instituteId: string;
  tradeId: string;
  batchId: string;
  date: number;
  totalMarks: number;
  passMarks: number;
  subject: string;
  description?: string;
  status?: 'Active' | 'Archived';
  isArchived?: boolean;
  archivedAt?: number;
  archivedReason?: string;
  createdAt: number;
}

export interface ExamMark {
  id: string;
  examId: string;
  traineeId: string;
  batchId: string;
  marksObtained: number;
  percentage: number;
  grade: string;
  result: 'Pass' | 'Fail' | 'Absent';
  enteredBy: string;
  createdAt: number;
  updatedAt?: number;
}

export type AuditAction =
  | 'create'
  | 'update'
  | 'delete'
  | 'bulk_delete'
  | 'undo'
  | 'restore'
  | 'settle'
  | 'export'
  | 'settings'
  | 'security';

export type AuditModule =
  | 'trainees'
  | 'batches'
  | 'institutes'
  | 'trades'
  | 'exams'
  | 'attendance'
  | 'settings'
  | 'security';

export interface AuditChange {
  field: string;
  label: string;
  before: unknown;
  after: unknown;
}

export interface AuditRelatedDoc {
  collection: string;
  id: string;
  data: Record<string, unknown>;
}

export type AuditLocationStatus =
  | 'granted'
  | 'denied'
  | 'unavailable'
  | 'timeout'
  | 'unsupported';

export type AuditLocationSource = 'native' | 'web';

export interface AuditLocation {
  status: AuditLocationStatus;
  lat?: number;
  lng?: number;
  accuracy?: number;
  capturedAt: string;
  source: AuditLocationSource;
}

export type AuditLocationMode = 'off' | 'optional' | 'required';

export type NotificationPriority = 'normal' | 'warning' | 'urgent';

export interface ActivityLog {
  id: string;
  action: AuditAction | string;
  module: AuditModule | string;
  collection?: string;
  targetId?: string;
  targetLabel?: string;
  title?: string;
  user?: string;
  userId: string;
  userRole?: string;
  changes?: AuditChange[];
  snapshot?: Record<string, unknown> | null;
  related?: AuditRelatedDoc[];
  count?: number;
  targetNames?: string[];
  snapshotComplete?: boolean;
  snapshotChunkCount?: number;
  refLogId?: string;
  reverted?: boolean;
  revertedBy?: string;
  revertedAt?: unknown;
  settled?: boolean;
  settledBy?: string | null;
  settledByName?: string | null;
  settledAt?: unknown;
  settleNote?: string | null;
  location?: AuditLocation;
  notifyRoles?: string[];
  notifyUserIds?: string[];
  priority?: NotificationPriority;
  replacedBy?: string | null;
  createdAt?: unknown;
  // Legacy & runtime compatibility fields
  userName: string;
  recordId: string;
  details?: string;
  timestamp?: unknown;
  time?: unknown;
  date?: unknown;
  hasPendingWrites?: boolean;
}

export interface WeeklySignatureHeading {
  govtTitle: string;
  officeTitle: string;
  officeAddress: string;
  programTitle: string;
  sheetTitle: string;
  leftLogoUrl?: string;
  rightLogoUrl?: string;
  logoSizePx?: number;
}

export type WeeklySignaturePaperSize = 'a4' | 'legal' | 'letter';
export type WeeklySignatureOrientation = 'portrait' | 'landscape';
export type WeeklySignatureFontFamily =
  | 'Nikosh'
  | 'Hind Siliguri'
  | 'Noto Sans Bengali'
  | 'SolaimanLipi'
  | 'Kalpurush'
  | 'system-ui';

export interface WeeklySignatureMargins {
  top: number;
  right: number;
  bottom: number;
  left: number;
}

export interface WeeklySignaturePageConfig {
  paperSize: WeeklySignaturePaperSize;
  orientation: WeeklySignatureOrientation;
  margins: WeeklySignatureMargins;
  fontFamily: WeeklySignatureFontFamily;
  fontSizePt: number;
}

export interface DocumentPrintConfig extends WeeklySignaturePageConfig {
  repeatHeaderOnAllPages: boolean;
  showPageNumbers: boolean;
  showSignatures: boolean;
  showGeneratedDate: boolean;
}

export interface SystemSettings {
  allowDataDeletion: boolean; // Controls whether deletion of data (trainees, batches, trades, institutes, attendance, exams) is permitted
  allowPublicRegistration?: boolean; // Controls whether public self-registration is permitted by Course Director
  auditLocationMode?: AuditLocationMode; // Controls audit log location capture ('off' | 'optional' | 'required')
  registrationClosedReason?: string;
  deletionLockedReason?: string;
  minAttendancePercentForCert: number;
  passMarkPercent: number;
  weeklySignatureHeading?: WeeklySignatureHeading;
  weeklySignaturePageConfig?: WeeklySignaturePageConfig;
  documentPrintConfig?: DocumentPrintConfig;
  globalFontFamily?: AppFontFamily;
  globalFontUpdatedAt?: number;
  gradingRules?: {
    grade: string;
    minPercent: number;
  }[];
  updatedAt?: number;
  updatedBy?: string;
}

export type ReportFieldKey =
  | 'serialNo'
  | 'traineeId'
  | 'registrationNumber'
  | 'nameBn'
  | 'nameEn'
  | 'fatherNameBn'
  | 'fatherNameEn'
  | 'motherNameBn'
  | 'motherNameEn'
  | 'dateOfBirth'
  | 'age'
  | 'gender'
  | 'genderEn'
  | 'nidOrBirthRegistration'
  | 'docType'
  | 'brnStatus'
  | 'brnStatusEn'
  | 'brnRemark'
  | 'brnVerifiedAt'
  | 'brnVerifiedBy'
  | 'mobileNumber'
  | 'address'
  | 'addressEn'
  | 'permanentAddress'
  | 'permanentAddressEn'
  | 'instituteName'
  | 'tradeName'
  | 'tradeNameEn'
  | 'batchName'
  | 'admissionDate'
  | 'status'
  | 'totalClasses'
  | 'presentDays'
  | 'absentDays'
  | 'leaveDays'
  | 'attendanceRate'
  | 'eligible';

export interface ReportTemplateColumn {
  id: string;
  label: string;
  field: ReportFieldKey | 'custom' | 'blank';
  text?: string;
  widthWeight: number;
  align: 'left' | 'center' | 'right';
}

export interface ReportTemplateSignature {
  id: string;
  label: string;
  name?: string;
  designation?: string;
}

export interface ReportTemplate {
  id: string;
  name: string;
  dataSource: 'trainees' | 'attendance-summary';
  heading: {
    govtTitle: string;
    officeTitle: string;
    officeAddress: string;
    programTitle: string;
    reportTitle: string;
    showMemo: boolean;
    memoNumber: string;
    showMetaLine: boolean;
    reportDate?: string;
    leftLogoUrl?: string;
    rightLogoUrl?: string;
    logoSizePx?: number;
  };
  columns: ReportTemplateColumn[];
  signatures: ReportTemplateSignature[]; // 0 to 4
  page: DocumentPrintConfig;
  useBengaliDigits: boolean;
  createdBy: string;
  createdAt: number;
  updatedAt?: number;
}

export type ModularSectionType = 'header' | 'top' | 'body' | 'bottom' | 'footer';

export type ModularColumnWidth = 1 | 2 | 3 | 4 | 5 | 6;

export type ModularBlockType =
  | 'text'
  | 'image'
  | 'memo-date'
  | 'table'
  | 'chart'
  | 'signature'
  | 'divider';

export type ModularChartType = 'bar' | 'horizontal-bar' | 'pie' | 'donut' | 'line';

export type ModularChartDataSource =
  | 'gender'
  | 'eligibility'
  | 'brn-status'
  | 'trade-counts'
  | 'batch-counts'
  | 'status'
  | 'attendance-totals'
  | 'custom';

export type ModularChartPalette = 'emerald' | 'navy' | 'slate' | 'warm';

export interface ModularChartCustomDatum {
  label: string;
  value: number;
}

export interface ModularChartConfig {
  chartType: ModularChartType;
  dataSource: ModularChartDataSource;
  title: string;
  heightPx: number;
  showLegend: boolean;
  showValues: boolean;
  palette: ModularChartPalette;
  customSeries?: ModularChartCustomDatum[];
}

export interface ModularReportColumn {
  id: string;
  width: ModularColumnWidth; // 1..6 out of 6 (Bootstrap-style flex grid)
  blockType: ModularBlockType;
  align: 'left' | 'center' | 'right';
  verticalAlign?: 'top' | 'middle' | 'bottom';
  // Text block
  text?: string;
  fontSizeScale?: number;
  fontWeight?: 'normal' | 'medium' | 'semibold' | 'bold';
  lineHeight?: number;
  boxStyle?: 'none' | 'underline' | 'pill-box' | 'bordered';
  // Image / Logo block
  imageUrl?: string;
  imageSizePx?: number;
  // Memo / Date / Page Number block
  memoDateMode?: 'memo' | 'dual-date' | 'page-number';
  memoPrefix?: string;
  memoValue?: string;
  // Signature block
  sigLabel?: string;
  sigName?: string;
  sigDesignation?: string;
  // Chart block
  chart?: ModularChartConfig;
  // Divider / Spacer block
  dividerStyle?: 'solid' | 'dashed' | 'blank';
}

export interface ModularReportSection {
  id: string;
  type: ModularSectionType;
  title: string;
  columns: ModularReportColumn[];
  gapPx: number;
  paddingY: number;
  borderTop?: boolean;
  borderBottom?: boolean;
  borderBox?: boolean;
  backgroundHex?: string;
}

export interface ModularTableConfig {
  columns: ReportTemplateColumn[];
  showHeader: boolean;
  stripedRows: boolean;
  headerBgHex: string;
  borderStyle: 'full' | 'horizontal' | 'minimal';
  cellPadding: 'compact' | 'normal' | 'relaxed';
  emptyMessage: string;
}

export interface ModularReportTemplate {
  id: string;
  name: string;
  dataSource: 'trainees' | 'attendance-summary';
  repeatTopOnAllPages: boolean;
  repeatBottomOnAllPages?: boolean;
  reportDate?: string;
  sections: ModularReportSection[];
  tableConfig: ModularTableConfig;
  page: DocumentPrintConfig;
  useBengaliDigits: boolean;
  createdBy: string;
  createdAt: number;
  updatedAt?: number;
}


