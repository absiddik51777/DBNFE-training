import type {
  Batch,
  DocumentPrintConfig,
  ModularBlockType,
  ModularChartConfig,
  ModularChartDataSource,
  ModularChartPalette,
  ModularChartType,
  ModularColumnWidth,
  ModularReportColumn,
  ModularReportSection,
  ModularReportTemplate,
  ModularSectionType,
  ModularTableConfig,
  ReportTemplateColumn,
  Trade,
} from '../../../types';
import {
  DEFAULT_DOCUMENT_PRINT_CONFIG,
  normalizeDocumentPrintConfig,
} from '../../../lib/documentFrameService';
import { clampReportLogoSize, sanitizeLogoUrl } from '../../../lib/reportLogoUtils';
import { columnsUseAttendanceData, ReportRowEntity } from '../custom-builder/fieldCatalog';

export interface ModularSectionTypeMeta {
  type: ModularSectionType;
  labelBn: string;
  shortLabelBn: string;
  badgeText: string;
  description: string;
}

export const MODULAR_SECTION_TYPES: readonly ModularSectionTypeMeta[] = [
  {
    type: 'header',
    labelBn: 'Header (শীর্ষ হেডার)',
    shortLabelBn: 'Header',
    badgeText: 'সব পেইজে রিপিট',
    description: 'সব পৃষ্ঠার শুরুতে স্বয়ংক্রিয়ভাবে প্রদর্শিত হবে',
  },
  {
    type: 'top',
    labelBn: 'Top (শিরোনাম এলাকা)',
    shortLabelBn: 'Top (শিরোনাম)',
    badgeText: 'টগল রিপিট',
    description: 'রিপোর্টের শিরোনাম, স্মারক ও তারিখ (রিপিট চালু থাকলেও স্মারক ও তারিখ শুধু ১ম পেইজেই থাকে)',
  },
  {
    type: 'body',
    labelBn: 'Body (মূল বিষয়বস্তু)',
    shortLabelBn: 'Body',
    badgeText: 'পৃষ্ঠায় প্রবাহিত',
    description: 'টেবিল, চার্ট, তথ্য ও সারসংক্ষেপ — প্রয়োজনমতো একাধিক পৃষ্ঠায় বিভক্ত হয়',
  },
  {
    type: 'bottom',
    labelBn: 'Bottom (স্বাক্ষর এলাকা)',
    shortLabelBn: 'Bottom (স্বাক্ষর)',
    badgeText: 'টগল রিপিট',
    description: 'স্বাক্ষর ও অনুমোদন অংশ — শুধু রিপোর্ট শেষে অথবা প্রতি পেইজে রিপিট টগল করা যায়',
  },
  {
    type: 'footer',
    labelBn: 'Footer (পাদটীকা)',
    shortLabelBn: 'Footer',
    badgeText: 'সব পেইজে রিপিট',
    description: 'সব পৃষ্ঠার নিচে স্বয়ংক্রিয়ভাবে প্রদর্শিত হবে',
  },
];

export const MODULAR_BLOCK_TYPE_OPTIONS: ReadonlyArray<{
  type: ModularBlockType;
  labelBn: string;
  desc: string;
}> = [
  { type: 'text', labelBn: 'টেক্সট / ডাটা কোড', desc: 'শিরোনাম, অনুচ্ছেদ, {{কোড}} বা কার্ড' },
  { type: 'image', labelBn: 'লোগো / ছবি', desc: 'সরকারি বা প্রতিষ্ঠানের লোগো আপলোড/লিংক' },
  { type: 'memo-date', labelBn: 'স্মারক / তারিখ / পৃষ্ঠা', desc: 'সরকারি নম্বর, বঙ্গাব্দ-খ্রিস্টাব্দ তারিখ বা পৃষ্ঠা নং' },
  { type: 'table', labelBn: 'ডাটা টেবিল', desc: 'প্রশিক্ষণার্থী বা হাজিরা তালিকা (টেবিল ট্যাব চালু হবে)' },
  { type: 'chart', labelBn: 'চার্ট / গ্রাফ', desc: 'বার, পাই, ডোনাট বা লাইন চার্ট' },
  { type: 'signature', labelBn: 'স্বাক্ষর ব্লক', desc: 'পদবি, নাম ও স্বাক্ষরের রেখা' },
  { type: 'divider', labelBn: 'বিভাজক / ফাঁকা স্থান', desc: 'অনুভূমিক দাগ বা খালি কলাম স্পেসার' },
];

export const CHART_TYPE_OPTIONS: ReadonlyArray<{ value: ModularChartType; label: string }> = [
  { value: 'bar', label: 'বার চার্ট (উল্লম্ব)' },
  { value: 'horizontal-bar', label: 'বার চার্ট (অনুভূমিক)' },
  { value: 'donut', label: 'ডোনাট চার্ট' },
  { value: 'pie', label: 'পাই চার্ট' },
  { value: 'line', label: 'লাইন চার্ট' },
];

export const CHART_DATA_SOURCE_OPTIONS: ReadonlyArray<{
  value: ModularChartDataSource;
  label: string;
}> = [
  { value: 'gender', label: 'লিঙ্গভিত্তিক সংখ্যা (পুরুষ/নারী)' },
  { value: 'eligibility', label: 'উপস্থিতির যোগ্যতা (যোগ্য/অযোগ্য)' },
  { value: 'brn-status', label: 'BRN/NID যাচাই অবস্থা' },
  { value: 'trade-counts', label: 'ট্রেডভিত্তিক প্রশিক্ষণার্থী' },
  { value: 'batch-counts', label: 'ব্যাচভিত্তিক প্রশিক্ষণার্থী' },
  { value: 'status', label: 'প্রশিক্ষণার্থীর স্ট্যাটাস' },
  { value: 'attendance-totals', label: 'উপস্থিত / অনুপস্থিত / ছুটি' },
  { value: 'custom', label: 'কাস্টম মান (নিজে লিখুন)' },
];

export const CHART_PALETTES: Record<ModularChartPalette, { label: string; colors: string[] }> = {
  emerald: {
    label: 'সবুজ ও পান্না',
    colors: ['#047857', '#0ea5e9', '#d97706', '#6366f1', '#dc2626', '#14b8a6'],
  },
  navy: {
    label: 'নীল ও সরকারি',
    colors: ['#1e3a8a', '#0284c7', '#059669', '#d97706', '#7c3aed', '#e11d48'],
  },
  slate: {
    label: 'মার্জিত ধূসর',
    colors: ['#0f172a', '#475569', '#64748b', '#94a3b8', '#0284c7', '#059669'],
  },
  warm: {
    label: 'উষ্ণ প্রিন্ট',
    colors: ['#b45309', '#0f766e', '#be123c', '#1d4ed8', '#6d28d9', '#4d7c0f'],
  },
};

export interface ModularChartSeriesPoint {
  label: string;
  value: number;
}

export function getDefaultChartConfig(): ModularChartConfig {
  return {
    chartType: 'donut',
    dataSource: 'gender',
    title: 'লিঙ্গভিত্তিক প্রশিক্ষণার্থী পরিসংখ্যান',
    heightPx: 200,
    showLegend: true,
    showValues: true,
    palette: 'emerald',
    customSeries: [
      { label: 'পুরুষ', value: 18 },
      { label: 'নারী', value: 22 },
    ],
  };
}

export function createDefaultColumn(
  blockType: ModularBlockType = 'text',
  width: ModularColumnWidth = 6,
  uidSuffix = ''
): ModularReportColumn {
  const id = `mcol_${Date.now()}_${Math.random().toString(36).slice(2, 6)}${uidSuffix}`;
  const base: ModularReportColumn = {
    id,
    width,
    blockType,
    align: blockType === 'text' ? 'left' : 'center',
    verticalAlign: 'top',
  };

  switch (blockType) {
    case 'text':
      return {
        ...base,
        text: 'নতুন টেক্সট ব্লক — {{institute}}',
        fontSizeScale: 1,
        fontWeight: 'normal',
        lineHeight: 1.35,
        boxStyle: 'none',
      };
    case 'image':
      return {
        ...base,
        imageUrl: '',
        imageSizePx: 58,
        align: 'center',
        verticalAlign: 'middle',
      };
    case 'memo-date':
      return {
        ...base,
        memoDateMode: 'dual-date',
        memoPrefix: 'নম্বর:',
        memoValue: '৩৮.০২.৬১০০.০০০.০০০.৯৯.০০০০.০০-০০০',
        align: 'right',
        verticalAlign: 'middle',
      };
    case 'table':
      return {
        ...base,
        width: 6,
        align: 'left',
      };
    case 'chart':
      return {
        ...base,
        width: width < 3 ? 3 : width,
        chart: getDefaultChartConfig(),
      };
    case 'signature':
      return {
        ...base,
        sigLabel: 'ফিল্ড মনিটরিং অ্যাসিস্ট্যান্ট',
        sigName: 'মোঃ বোরহান উদ্দিন',
        sigDesignation: 'জেলা উপানুষ্ঠানিক শিক্ষা ব্যুরো\nময়মনসিংহ',
        align: 'center',
        verticalAlign: 'bottom',
      };
    case 'divider':
      return {
        ...base,
        dividerStyle: 'solid',
      };
  }
}

export function createDefaultSection(
  type: ModularSectionType,
  title?: string
): ModularReportSection {
  const id = `msec_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
  const meta = MODULAR_SECTION_TYPES.find((m) => m.type === type);
  const defaultTitle = title || meta?.shortLabelBn || 'নতুন সেকশন';

  if (type === 'header') {
    return {
      id,
      type,
      title: defaultTitle,
      gapPx: 8,
      paddingY: 4,
      borderBottom: true,
      columns: [
        { ...createDefaultColumn('image', 1, 'a'), align: 'left', verticalAlign: 'middle' },
        {
          ...createDefaultColumn('text', 4, 'b'),
          align: 'center',
          verticalAlign: 'middle',
          text: 'গণপ্রজাতন্ত্রী বাংলাদেশ সরকার\nজেলা উপানুষ্ঠানিক শিক্ষা ব্যুরো\nকালেক্টরেট ভবন, ময়মনসিংহ',
          fontWeight: 'semibold',
          fontSizeScale: 1,
        },
        { ...createDefaultColumn('image', 1, 'c'), align: 'right', verticalAlign: 'middle' },
      ],
    };
  }

  if (type === 'top') {
    return {
      id,
      type,
      title: defaultTitle,
      gapPx: 8,
      paddingY: 4,
      columns: [
        {
          ...createDefaultColumn('memo-date', 3, 'a'),
          memoDateMode: 'memo',
          memoPrefix: 'নম্বর:',
          memoValue: '৩৮.০২.৬১০০.০০০.০০০.৯৯.০০০০.০০-০০০',
          align: 'left',
        },
        {
          ...createDefaultColumn('memo-date', 3, 'b'),
          memoDateMode: 'dual-date',
          align: 'right',
        },
        {
          ...createDefaultColumn('text', 6, 'c'),
          align: 'center',
          text: 'প্রশিক্ষণ সমাপ্তির সনদ প্রদানের প্রস্তাব',
          fontWeight: 'bold',
          fontSizeScale: 1.15,
          boxStyle: 'pill-box',
        },
      ],
    };
  }

  if (type === 'bottom') {
    return {
      id,
      type,
      title: defaultTitle,
      gapPx: 14,
      paddingY: 10,
      columns: [
        {
          ...createDefaultColumn('signature', 2, 'a'),
          sigLabel: 'ফিল্ড মনিটরিং অ্যাসিস্ট্যান্ট',
          sigName: 'মোঃ বোরহান উদ্দিন',
          sigDesignation: 'জেলা উপানুষ্ঠানিক শিক্ষা ব্যুরো\nময়মনসিংহ',
        },
        {
          ...createDefaultColumn('signature', 2, 'b'),
          sigLabel: 'যাচাইকারী',
          sigName: '',
          sigDesignation: '',
        },
        {
          ...createDefaultColumn('signature', 2, 'c'),
          sigLabel: 'কোর্স পরিচালক',
          sigName: '',
          sigDesignation: 'জেলা উপানুষ্ঠানিক শিক্ষা ব্যুরো\nময়মনসিংহ',
        },
      ],
    };
  }

  if (type === 'footer') {
    return {
      id,
      type,
      title: defaultTitle,
      gapPx: 8,
      paddingY: 4,
      borderTop: true,
      columns: [
        {
          ...createDefaultColumn('text', 4, 'a'),
          align: 'left',
          text: 'কার্যকর সাক্ষরতা ও ব্যবহারিক কর্মদক্ষতা প্রশিক্ষণ · {{institute}}',
          fontSizeScale: 0.85,
        },
        {
          ...createDefaultColumn('memo-date', 2, 'b'),
          memoDateMode: 'page-number',
          align: 'right',
        },
      ],
    };
  }

  return {
    id,
    type: 'body',
    title: defaultTitle,
    gapPx: 10,
    paddingY: 6,
    columns: [createDefaultColumn('text', 6)],
  };
}

export const DEFAULT_MODULAR_TABLE_CONFIG: ModularTableConfig = {
  columns: [
    { id: 'c1', label: 'ক্রমিক', field: 'serialNo', widthWeight: 6, align: 'center' },
    {
      id: 'c2',
      label: 'নাম ও পিতার নাম',
      field: 'custom',
      text: '{{nameBn}}\nপিতা: {{fatherNameBn}}',
      widthWeight: 32,
      align: 'left',
    },
    { id: 'c3', label: 'রেজি. নং', field: 'registrationNumber', widthWeight: 14, align: 'center' },
    {
      id: 'c4',
      label: 'উপস্থিতি',
      field: 'custom',
      text: '{{presentDays}}/{{totalDays}} ({{pct}}%)',
      widthWeight: 15,
      align: 'center',
    },
    { id: 'c5', label: 'যোগ্যতা', field: 'eligible', widthWeight: 13, align: 'center' },
    { id: 'c6', label: 'মন্তব্য', field: 'blank', widthWeight: 20, align: 'left' },
  ],
  showHeader: true,
  stripedRows: false,
  headerBgHex: '#f1f5f9',
  borderStyle: 'full',
  cellPadding: 'normal',
  emptyMessage: 'নির্বাচিত ফিল্টার অনুযায়ী কোনো প্রশিক্ষণার্থী পাওয়া যায়নি।',
};

const makePage = (orientation: 'portrait' | 'landscape'): DocumentPrintConfig => ({
  ...DEFAULT_DOCUMENT_PRINT_CONFIG,
  margins: { ...DEFAULT_DOCUMENT_PRINT_CONFIG.margins },
  orientation,
  fontFamily: 'Nikosh',
  fontSizePt: 11,
  repeatHeaderOnAllPages: true,
  showPageNumbers: false, // Footer section handles page numbers cleanly by default
  showSignatures: true,
  showGeneratedDate: true,
});

export interface ModularPresetMeta {
  presetId: string;
  label: string;
  description: string;
  build: (userId: string) => ModularReportTemplate;
}

export const MODULAR_BUILDER_PRESETS: readonly ModularPresetMeta[] = [
  {
    presetId: 'modular-proposal',
    label: 'সরকারি প্রস্তাব ও টেবিল',
    description: 'Header, Top (রিপিটেবল), ৬-কলাম গ্রিড, ডাটা টেবিল, স্বাক্ষর ও Footer',
    build: (userId) => ({
      id: '',
      name: 'সরকারি প্রস্তাব (মডুলার)',
      dataSource: 'attendance-summary',
      repeatTopOnAllPages: false,
      repeatBottomOnAllPages: false,
      sections: [
        {
          id: 'sec_hdr',
          type: 'header',
          title: 'অফিসিয়াল Header',
          gapPx: 8,
          paddingY: 4,
          borderBottom: true,
          columns: [
            {
              id: 'col_hdr_l',
              width: 1,
              blockType: 'image',
              align: 'left',
              verticalAlign: 'middle',
              imageUrl: '',
              imageSizePx: 56,
            },
            {
              id: 'col_hdr_c',
              width: 4,
              blockType: 'text',
              align: 'center',
              verticalAlign: 'middle',
              text: 'গণপ্রজাতন্ত্রী বাংলাদেশ সরকার\nজেলা উপানুষ্ঠানিক শিক্ষা ব্যুরো\nকালেক্টরেট ভবন, ময়মনসিংহ\nকার্যকর সাক্ষরতা ও ব্যবহারিক কর্মদক্ষতা প্রশিক্ষণ প্রাক বৃত্তিমূলক পর্যায়',
              fontSizeScale: 0.96,
              fontWeight: 'semibold',
              lineHeight: 1.35,
            },
            {
              id: 'col_hdr_r',
              width: 1,
              blockType: 'image',
              align: 'right',
              verticalAlign: 'middle',
              imageUrl: '',
              imageSizePx: 56,
            },
          ],
        },
        {
          id: 'sec_top',
          type: 'top',
          title: 'স্মারক ও শিরোনাম',
          gapPx: 8,
          paddingY: 4,
          columns: [
            {
              id: 'col_top_memo',
              width: 3,
              blockType: 'memo-date',
              memoDateMode: 'memo',
              memoPrefix: 'নম্বর:',
              memoValue: '৩৮.০২.৬১০০.০০০.০০০.৯৯.০০০০.০০-০০০',
              align: 'left',
              verticalAlign: 'middle',
            },
            {
              id: 'col_top_date',
              width: 3,
              blockType: 'memo-date',
              memoDateMode: 'dual-date',
              align: 'right',
              verticalAlign: 'middle',
            },
            {
              id: 'col_top_title',
              width: 6,
              blockType: 'text',
              align: 'center',
              text: 'প্রশিক্ষণ সমাপ্তির সনদ প্রদানের প্রস্তাব',
              fontSizeScale: 1.15,
              fontWeight: 'bold',
              boxStyle: 'pill-box',
            },
            {
              id: 'col_top_inst',
              width: 3,
              blockType: 'text',
              align: 'left',
              text: 'প্রতিষ্ঠানঃ {{institute}}',
              fontSizeScale: 0.95,
              fontWeight: 'medium',
            },
            {
              id: 'col_top_trade',
              width: 3,
              blockType: 'text',
              align: 'right',
              text: 'ট্রেডঃ {{trade}}',
              fontSizeScale: 0.95,
              fontWeight: 'medium',
            },
          ],
        },
        {
          id: 'sec_body_tbl',
          type: 'body',
          title: 'প্রশিক্ষণার্থী তালিকা টেবিল',
          gapPx: 8,
          paddingY: 4,
          columns: [
            {
              id: 'col_body_tbl',
              width: 6,
              blockType: 'table',
              align: 'left',
            },
          ],
        },
        {
          id: 'sec_btm',
          type: 'bottom',
          title: 'স্বাক্ষর এলাকা',
          gapPx: 14,
          paddingY: 12,
          columns: [
            {
              id: 'col_sig_1',
              width: 2,
              blockType: 'signature',
              align: 'center',
              verticalAlign: 'bottom',
              sigLabel: 'ফিল্ড মনিটরিং অ্যাসিস্ট্যান্ট',
              sigName: 'মোঃ বোরহান উদ্দিন',
              sigDesignation: 'জেলা উপানুষ্ঠানিক শিক্ষা ব্যুরো\nময়মনসিংহ',
            },
            {
              id: 'col_sig_2',
              width: 2,
              blockType: 'signature',
              align: 'center',
              verticalAlign: 'bottom',
              sigLabel: 'যাচাইকারী',
              sigName: '',
              sigDesignation: '',
            },
            {
              id: 'col_sig_3',
              width: 2,
              blockType: 'signature',
              align: 'center',
              verticalAlign: 'bottom',
              sigLabel: 'কোর্স পরিচালক',
              sigName: '',
              sigDesignation: 'জেলা উপানুষ্ঠানিক শিক্ষা ব্যুরো\nময়মনসিংহ',
            },
          ],
        },
        {
          id: 'sec_ftr',
          type: 'footer',
          title: 'পৃষ্ঠা Footer',
          gapPx: 8,
          paddingY: 4,
          borderTop: true,
          columns: [
            {
              id: 'col_ftr_l',
              width: 4,
              blockType: 'text',
              align: 'left',
              text: 'ব্যাচ: {{batch}} · মাস: {{month}} · মোট: {{total}} জন',
              fontSizeScale: 0.85,
            },
            {
              id: 'col_ftr_r',
              width: 2,
              blockType: 'memo-date',
              memoDateMode: 'page-number',
              align: 'right',
            },
          ],
        },
      ],
      tableConfig: {
        ...DEFAULT_MODULAR_TABLE_CONFIG,
        columns: DEFAULT_MODULAR_TABLE_CONFIG.columns.map((c) => ({ ...c })),
      },
      page: makePage('portrait'),
      useBengaliDigits: true,
      createdBy: userId,
      createdAt: Date.now(),
    }),
  },
  {
    presetId: 'modular-analytics',
    label: 'চার্ট ও পরিসংখ্যান প্রতিবেদন',
    description: 'সারসংক্ষেপ কার্ড, ২ কলাম বিশ্লেষণ চার্ট, টেবিল ও স্বাক্ষরসহ প্রতিবেদন',
    build: (userId) => ({
      id: '',
      name: 'পরিসংখ্যান ও চার্ট প্রতিবেদন',
      dataSource: 'attendance-summary',
      repeatTopOnAllPages: false,
      repeatBottomOnAllPages: false,
      sections: [
        {
          id: 'sec_a_hdr',
          type: 'header',
          title: 'অফিসিয়াল Header',
          gapPx: 8,
          paddingY: 4,
          borderBottom: true,
          columns: [
            {
              id: 'col_a_hl',
              width: 1,
              blockType: 'image',
              align: 'left',
              verticalAlign: 'middle',
              imageUrl: '',
              imageSizePx: 54,
            },
            {
              id: 'col_a_hc',
              width: 4,
              blockType: 'text',
              align: 'center',
              verticalAlign: 'middle',
              text: 'গণপ্রজাতন্ত্রী বাংলাদেশ সরকার\nজেলা উপানুষ্ঠানিক শিক্ষা ব্যুরো\nকালেক্টরেট ভবন, ময়মনসিংহ',
              fontSizeScale: 1,
              fontWeight: 'semibold',
              lineHeight: 1.35,
            },
            {
              id: 'col_a_hr',
              width: 1,
              blockType: 'image',
              align: 'right',
              verticalAlign: 'middle',
              imageUrl: '',
              imageSizePx: 54,
            },
          ],
        },
        {
          id: 'sec_a_top',
          type: 'top',
          title: 'শিরোনাম ও তথ্য',
          gapPx: 8,
          paddingY: 4,
          columns: [
            {
              id: 'col_a_t1',
              width: 4,
              blockType: 'text',
              align: 'left',
              verticalAlign: 'middle',
              text: 'ব্যাচ ও প্রশিক্ষণ সারসংক্ষেপ প্রতিবেদন ({{month}})',
              fontSizeScale: 1.15,
              fontWeight: 'bold',
            },
            {
              id: 'col_a_t2',
              width: 2,
              blockType: 'memo-date',
              memoDateMode: 'dual-date',
              align: 'right',
              verticalAlign: 'middle',
            },
          ],
        },
        {
          id: 'sec_a_kpi',
          type: 'body',
          title: 'মূল পরিসংখ্যান (৩ কলাম)',
          gapPx: 10,
          paddingY: 6,
          columns: [
            {
              id: 'col_a_k1',
              width: 2,
              blockType: 'text',
              align: 'center',
              text: 'মোট প্রশিক্ষণার্থী\n{{total}} জন',
              fontSizeScale: 0.95,
              fontWeight: 'semibold',
              boxStyle: 'bordered',
            },
            {
              id: 'col_a_k2',
              width: 2,
              blockType: 'text',
              align: 'center',
              text: 'গড় উপস্থিতি / পাস হার\n{{avgAttendance}}% (ন্যূনতম {{pass}}%)',
              fontSizeScale: 0.95,
              fontWeight: 'semibold',
              boxStyle: 'bordered',
            },
            {
              id: 'col_a_k3',
              width: 2,
              blockType: 'text',
              align: 'center',
              text: 'BRN যাচাইকৃত\n{{brnVerifiedTotal}} জন',
              fontSizeScale: 0.95,
              fontWeight: 'semibold',
              boxStyle: 'bordered',
            },
          ],
        },
        {
          id: 'sec_a_charts',
          type: 'body',
          title: 'তথ্যচিত্র ও গ্রাফ (২ কলাম)',
          gapPx: 10,
          paddingY: 6,
          columns: [
            {
              id: 'col_a_ch1',
              width: 3,
              blockType: 'chart',
              align: 'center',
              chart: {
                chartType: 'donut',
                dataSource: 'gender',
                title: 'লিঙ্গভিত্তিক বিভাজন',
                heightPx: 185,
                showLegend: true,
                showValues: true,
                palette: 'emerald',
              },
            },
            {
              id: 'col_a_ch2',
              width: 3,
              blockType: 'chart',
              align: 'center',
              chart: {
                chartType: 'bar',
                dataSource: 'eligibility',
                title: 'উপস্থিতির যোগ্যতা তুলনা',
                heightPx: 185,
                showLegend: false,
                showValues: true,
                palette: 'navy',
              },
            },
          ],
        },
        {
          id: 'sec_a_tbl',
          type: 'body',
          title: 'বিস্তারিত টেবিল',
          gapPx: 8,
          paddingY: 4,
          columns: [
            {
              id: 'col_a_tbl',
              width: 6,
              blockType: 'table',
              align: 'left',
            },
          ],
        },
        {
          id: 'sec_a_btm',
          type: 'bottom',
          title: 'স্বাক্ষর এলাকা',
          gapPx: 14,
          paddingY: 10,
          columns: [
            {
              id: 'col_a_s1',
              width: 3,
              blockType: 'signature',
              align: 'center',
              sigLabel: 'ফিল্ড মনিটরিং অ্যাসিস্ট্যান্ট',
              sigName: 'মোঃ বোরহান উদ্দিন',
              sigDesignation: 'জেলা উপানুষ্ঠানিক শিক্ষা ব্যুরো\nময়মনসিংহ',
            },
            {
              id: 'col_a_s2',
              width: 3,
              blockType: 'signature',
              align: 'center',
              sigLabel: 'কোর্স পরিচালক',
              sigName: '',
              sigDesignation: 'জেলা উপানুষ্ঠানিক শিক্ষা ব্যুরো\nময়মনসিংহ',
            },
          ],
        },
        {
          id: 'sec_a_ftr',
          type: 'footer',
          title: 'পৃষ্ঠা Footer',
          gapPx: 8,
          paddingY: 4,
          borderTop: true,
          columns: [
            {
              id: 'col_a_fl',
              width: 4,
              blockType: 'text',
              align: 'left',
              text: 'প্রতিষ্ঠানঃ {{institute}} · ট্রেডঃ {{trade}}',
              fontSizeScale: 0.85,
            },
            {
              id: 'col_a_fr',
              width: 2,
              blockType: 'memo-date',
              memoDateMode: 'page-number',
              align: 'right',
            },
          ],
        },
      ],
      tableConfig: {
        ...DEFAULT_MODULAR_TABLE_CONFIG,
        columns: DEFAULT_MODULAR_TABLE_CONFIG.columns.map((c) => ({ ...c })),
        stripedRows: true,
      },
      page: makePage('portrait'),
      useBengaliDigits: true,
      createdBy: userId,
      createdAt: Date.now(),
    }),
  },
  {
    presetId: 'modular-blank',
    label: 'খালি মডুলার ফর্ম',
    description: 'নিজের মতো সেকশন, ১–৬ কলাম, টেবিল ও চার্ট দিয়ে শুরু করুন',
    build: (userId) => ({
      id: '',
      name: 'কাস্টম মডুলার রিপোর্ট',
      dataSource: 'trainees',
      repeatTopOnAllPages: false,
      repeatBottomOnAllPages: false,
      sections: [
        createDefaultSection('header', 'Header'),
        createDefaultSection('top', 'শিরোনাম (Top)'),
        {
          id: 'sec_b_body',
          type: 'body',
          title: 'মূল অংশ (Body)',
          gapPx: 8,
          paddingY: 6,
          columns: [
            {
              ...createDefaultColumn('text', 6, '_b1'),
              text: 'এখানে সেকশন ও কলাম সম্পাদনা করুন। টেবিল বা চার্ট যোগ করতে কলামের ধরন পরিবর্তন করুন।',
            },
          ],
        },
        createDefaultSection('bottom', 'স্বাক্ষর (Bottom)'),
        createDefaultSection('footer', 'Footer'),
      ],
      tableConfig: {
        ...DEFAULT_MODULAR_TABLE_CONFIG,
        columns: DEFAULT_MODULAR_TABLE_CONFIG.columns.map((c) => ({ ...c })),
      },
      page: makePage('portrait'),
      useBengaliDigits: true,
      createdBy: userId,
      createdAt: Date.now(),
    }),
  },
];

export function createModularTemplateFromPreset(
  presetId: string,
  userId: string
): ModularReportTemplate {
  const found =
    MODULAR_BUILDER_PRESETS.find((p) => p.presetId === presetId) ||
    MODULAR_BUILDER_PRESETS[0];
  return found.build(userId);
}

export function templateHasTable(sections: ModularReportSection[]): boolean {
  return sections.some((sec) =>
    sec.columns.some((col) => col.blockType === 'table')
  );
}

export function templateNeedsAttendance(
  sections: ModularReportSection[],
  tableConfig: ModularTableConfig
): boolean {
  if (templateHasTable(sections) && columnsUseAttendanceData(tableConfig.columns)) {
    return true;
  }
  for (const sec of sections) {
    for (const col of sec.columns) {
      if (col.blockType === 'chart') {
        const ds = col.chart?.dataSource;
        if (ds === 'eligibility' || ds === 'attendance-totals') return true;
      }
      const txt = `${col.text || ''} ${col.memoValue || ''}`;
      if (/\{\{\s*(workDays|avgAttendance|eligibleCount|month)\s*\}\}/.test(txt)) {
        return true;
      }
    }
  }
  return false;
}

export function computeModularChartSeries(params: {
  config: ModularChartConfig;
  rows: ReportRowEntity[];
  tradesById: Map<string, Trade>;
  batchesById: Map<string, Batch>;
  passThreshold: number;
}): ModularChartSeriesPoint[] {
  const { config, rows, tradesById, batchesById, passThreshold } = params;

  switch (config.dataSource) {
    case 'custom': {
      const list = (config.customSeries || []).filter((d) => d.label.trim().length > 0);
      return list.length > 0
        ? list.map((d) => ({ label: d.label.trim(), value: Math.max(0, Number(d.value) || 0) }))
        : [
            { label: 'নমুনা ক', value: 12 },
            { label: 'নমুনা খ', value: 18 },
          ];
    }

    case 'gender': {
      let male = 0;
      let female = 0;
      let other = 0;
      for (const r of rows) {
        if (r.trainee.gender === 'Male') male += 1;
        else if (r.trainee.gender === 'Female') female += 1;
        else other += 1;
      }
      const out: ModularChartSeriesPoint[] = [
        { label: 'পুরুষ', value: male },
        { label: 'নারী', value: female },
      ];
      if (other > 0) out.push({ label: 'অন্যান্য', value: other });
      return out;
    }

    case 'eligibility': {
      let eligible = 0;
      let ineligible = 0;
      let noRecord = 0;
      for (const r of rows) {
        const rate = r.attendanceStats?.attendanceRate;
        if (rate === null || rate === undefined) noRecord += 1;
        else if (rate >= passThreshold) eligible += 1;
        else ineligible += 1;
      }
      const out: ModularChartSeriesPoint[] = [
        { label: 'যোগ্য', value: eligible },
        { label: 'অযোগ্য', value: ineligible },
      ];
      if (noRecord > 0) out.push({ label: 'তথ্য নেই', value: noRecord });
      return out;
    }

    case 'brn-status': {
      let verified = 0;
      let pending = 0;
      let invalid = 0;
      for (const r of rows) {
        if (r.trainee.is_brn_verified === true) verified += 1;
        else if (r.trainee.is_brn_verified === false) invalid += 1;
        else pending += 1;
      }
      return [
        { label: 'যাচাইকৃত', value: verified },
        { label: 'অপেক্ষমাণ', value: pending },
        { label: 'সঠিক নয়', value: invalid },
      ];
    }

    case 'status': {
      let active = 0;
      let completed = 0;
      let dropped = 0;
      for (const r of rows) {
        const st = r.trainee.status || 'Active';
        if (st === 'Completed') completed += 1;
        else if (st === 'Dropped Out') dropped += 1;
        else active += 1;
      }
      return [
        { label: 'সক্রিয়', value: active },
        { label: 'সম্পন্ন', value: completed },
        { label: 'ঝরে পড়া', value: dropped },
      ];
    }

    case 'attendance-totals': {
      let present = 0;
      let absent = 0;
      let leave = 0;
      for (const r of rows) {
        present += r.attendanceStats?.presentDays || 0;
        absent += r.attendanceStats?.absentDays || 0;
        leave += r.attendanceStats?.leaveDays || 0;
      }
      return [
        { label: 'উপস্থিত', value: present },
        { label: 'অনুপস্থিত', value: absent },
        { label: 'ছুটি', value: leave },
      ];
    }

    case 'trade-counts': {
      const counts = new Map<string, number>();
      for (const r of rows) {
        const name = tradesById.get(r.trainee.tradeId)?.name || 'অনির্ধারিত';
        counts.set(name, (counts.get(name) || 0) + 1);
      }
      const list = Array.from(counts.entries())
        .map(([label, value]) => ({ label, value }))
        .sort((a, b) => b.value - a.value)
        .slice(0, 7);
      return list.length > 0 ? list : [{ label: 'কোনো তথ্য নেই', value: 0 }];
    }

    case 'batch-counts': {
      const counts = new Map<string, number>();
      for (const r of rows) {
        const name = batchesById.get(r.trainee.batchId)?.name || 'অনির্ধারিত';
        counts.set(name, (counts.get(name) || 0) + 1);
      }
      const list = Array.from(counts.entries())
        .map(([label, value]) => ({ label, value }))
        .sort((a, b) => b.value - a.value)
        .slice(0, 7);
      return list.length > 0 ? list : [{ label: 'কোনো তথ্য নেই', value: 0 }];
    }
  }
}

export function sanitizeModularTemplateForSave(
  template: ModularReportTemplate,
  opts: {
    id: string;
    createdBy: string;
    createdAt: number;
    updatedAt?: number;
  }
): ModularReportTemplate {
  const safeName = (template.name || '').trim().slice(0, 160) || 'মডুলার রিপোর্ট টেমপ্লেট';

  const safeSections: ModularReportSection[] = (template.sections || [])
    .slice(0, 25)
    .map((sec, sIdx) => {
      const safeType: ModularSectionType =
        sec.type === 'header' ||
        sec.type === 'top' ||
        sec.type === 'body' ||
        sec.type === 'bottom' ||
        sec.type === 'footer'
          ? sec.type
          : 'body';

      const safeColumns: ModularReportColumn[] = (sec.columns || [])
        .slice(0, 12)
        .map((col, cIdx) => {
          const widthNum = Math.min(6, Math.max(1, Math.round(Number(col.width) || 6))) as ModularColumnWidth;
          const blockType: ModularBlockType =
            col.blockType === 'image' ||
            col.blockType === 'memo-date' ||
            col.blockType === 'table' ||
            col.blockType === 'chart' ||
            col.blockType === 'signature' ||
            col.blockType === 'divider'
              ? col.blockType
              : 'text';

          const out: ModularReportColumn = {
            id: (col.id || `mcol_${sIdx}_${cIdx}`).slice(0, 64),
            width: widthNum,
            blockType,
            align: col.align === 'center' || col.align === 'right' ? col.align : 'left',
            verticalAlign:
              col.verticalAlign === 'middle' || col.verticalAlign === 'bottom'
                ? col.verticalAlign
                : 'top',
          };

          if (blockType === 'text') {
            out.text = String(col.text || '').slice(0, 2000);
            out.fontSizeScale = Math.min(2, Math.max(0.7, Number(col.fontSizeScale) || 1));
            out.fontWeight =
              col.fontWeight === 'medium' ||
              col.fontWeight === 'semibold' ||
              col.fontWeight === 'bold'
                ? col.fontWeight
                : 'normal';
            out.lineHeight = Math.min(2, Math.max(1.05, Number(col.lineHeight) || 1.35));
            out.boxStyle =
              col.boxStyle === 'underline' ||
              col.boxStyle === 'pill-box' ||
              col.boxStyle === 'bordered'
                ? col.boxStyle
                : 'none';
          } else if (blockType === 'image') {
            const safeImg = sanitizeLogoUrl(col.imageUrl);
            out.imageUrl = safeImg;
            out.imageSizePx = clampReportLogoSize(col.imageSizePx);
          } else if (blockType === 'memo-date') {
            out.memoDateMode =
              col.memoDateMode === 'memo' || col.memoDateMode === 'page-number'
                ? col.memoDateMode
                : 'dual-date';
            out.memoPrefix = String(col.memoPrefix ?? 'নম্বর:').slice(0, 60);
            out.memoValue = String(col.memoValue ?? '').slice(0, 200);
          } else if (blockType === 'signature') {
            out.sigLabel = String(col.sigLabel ?? '').slice(0, 120);
            out.sigName = String(col.sigName || '').slice(0, 120);
            out.sigDesignation = String(col.sigDesignation || '').slice(0, 400);
          } else if (blockType === 'chart') {
            const ch = col.chart || getDefaultChartConfig();
            out.chart = {
              chartType: ch.chartType,
              dataSource: ch.dataSource,
              title: String(ch.title || '').slice(0, 150),
              heightPx: Math.min(380, Math.max(110, Math.round(Number(ch.heightPx) || 190))),
              showLegend: Boolean(ch.showLegend),
              showValues: Boolean(ch.showValues),
              palette: ch.palette || 'emerald',
              ...(ch.dataSource === 'custom'
                ? {
                    customSeries: (ch.customSeries || [])
                      .slice(0, 12)
                      .map((pt) => ({
                        label: String(pt.label || '').slice(0, 60),
                        value: Math.max(0, Number(pt.value) || 0),
                      })),
                  }
                : {}),
            };
          } else if (blockType === 'divider') {
            out.dividerStyle =
              col.dividerStyle === 'dashed' || col.dividerStyle === 'blank'
                ? col.dividerStyle
                : 'solid';
          }

          return out;
        });

      return {
        id: (sec.id || `msec_${sIdx}`).slice(0, 64),
        type: safeType,
        title: String(sec.title || `সেকশন ${sIdx + 1}`).slice(0, 120),
        columns:
          safeColumns.length > 0 ? safeColumns : [createDefaultColumn('text', 6, `_${sIdx}`)],
        gapPx: Math.min(24, Math.max(0, Math.round(Number(sec.gapPx) || 8))),
        paddingY: Math.min(24, Math.max(0, Math.round(Number(sec.paddingY) || 4))),
        borderTop: Boolean(sec.borderTop),
        borderBottom: Boolean(sec.borderBottom),
        borderBox: Boolean(sec.borderBox),
        backgroundHex: String(sec.backgroundHex || '').slice(0, 20),
      };
    });

  if (safeSections.length === 0) {
    safeSections.push(createDefaultSection('body', 'মূল অংশ'));
  }

  const safeTableCols: ReportTemplateColumn[] = (template.tableConfig?.columns || [])
    .slice(0, 20)
    .map((c, idx) => ({
      id: (c.id || `col_${idx + 1}`).slice(0, 64),
      label: (c.label || `কলাম ${idx + 1}`).slice(0, 120),
      field: c.field || 'blank',
      ...(c.field === 'custom' ? { text: (c.text || '').slice(0, 200) } : {}),
      widthWeight: Math.min(1000, Math.max(1, Number(c.widthWeight) || 10)),
      align: c.align === 'center' || c.align === 'right' ? c.align : 'left',
    }));

  if (safeTableCols.length === 0) {
    safeTableCols.push({
      id: 'col_1',
      label: 'ক্রমিক',
      field: 'serialNo',
      widthWeight: 10,
      align: 'center',
    });
  }

  const safeTableConfig: ModularTableConfig = {
    columns: safeTableCols,
    showHeader: template.tableConfig?.showHeader !== false,
    stripedRows: Boolean(template.tableConfig?.stripedRows),
    headerBgHex: String(template.tableConfig?.headerBgHex || '#f1f5f9').slice(0, 20),
    borderStyle:
      template.tableConfig?.borderStyle === 'horizontal' ||
      template.tableConfig?.borderStyle === 'minimal'
        ? template.tableConfig.borderStyle
        : 'full',
    cellPadding:
      template.tableConfig?.cellPadding === 'compact' ||
      template.tableConfig?.cellPadding === 'relaxed'
        ? template.tableConfig.cellPadding
        : 'normal',
    emptyMessage: String(
      template.tableConfig?.emptyMessage ||
        'নির্বাচিত ফিল্টার অনুযায়ী কোনো প্রশিক্ষণার্থী পাওয়া যায়নি।'
    ).slice(0, 250),
  };

  const FIRESTORE_ALLOWED_TEMPLATE_FONTS: ReadonlyArray<DocumentPrintConfig['fontFamily']> = [
    'Nikosh',
    'Hind Siliguri',
    'Noto Sans Bengali',
    'SolaimanLipi',
    'Kalpurush',
    'system-ui',
  ];
  const normalizedPage = normalizeDocumentPrintConfig(template.page, 'portrait');
  const safeTemplateFont = FIRESTORE_ALLOWED_TEMPLATE_FONTS.includes(normalizedPage.fontFamily)
    ? normalizedPage.fontFamily
    : 'Nikosh';

  const strictPage: DocumentPrintConfig = {
    paperSize: normalizedPage.paperSize,
    orientation: normalizedPage.orientation,
    margins: {
      top: normalizedPage.margins.top,
      right: normalizedPage.margins.right,
      bottom: normalizedPage.margins.bottom,
      left: normalizedPage.margins.left,
    },
    fontFamily: safeTemplateFont,
    fontSizePt: normalizedPage.fontSizePt,
    repeatHeaderOnAllPages: Boolean(normalizedPage.repeatHeaderOnAllPages),
    showPageNumbers: Boolean(normalizedPage.showPageNumbers),
    showSignatures: Boolean(normalizedPage.showSignatures),
    showGeneratedDate: Boolean(normalizedPage.showGeneratedDate),
  };

  const rawDate = typeof template.reportDate === 'string' ? template.reportDate.trim() : '';
  const safeDate = /^\d{4}-\d{2}-\d{2}$/.test(rawDate) ? rawDate : '';
  const hasAtt = templateNeedsAttendance(safeSections, safeTableConfig);

  return {
    id: opts.id.slice(0, 128),
    name: safeName,
    dataSource: hasAtt ? 'attendance-summary' : 'trainees',
    repeatTopOnAllPages: Boolean(template.repeatTopOnAllPages),
    repeatBottomOnAllPages: Boolean(template.repeatBottomOnAllPages),
    ...(safeDate ? { reportDate: safeDate } : {}),
    sections: safeSections,
    tableConfig: safeTableConfig,
    page: strictPage,
    useBengaliDigits: Boolean(template.useBengaliDigits),
    createdBy: opts.createdBy.slice(0, 128),
    createdAt: opts.createdAt,
    ...(opts.updatedAt !== undefined ? { updatedAt: opts.updatedAt } : {}),
  };
}
