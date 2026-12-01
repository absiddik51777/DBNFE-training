import React from 'react';
import type {
  Batch,
  Institute,
  ModularReportColumn,
  ModularReportSection,
  ModularTableConfig,
  Trade,
} from '../../../types';
import { OfficialDualBengaliDate, toBn } from '../../../lib/dateUtils';
import { clampReportLogoSize, sanitizeLogoUrl } from '../../../lib/reportLogoUtils';
import {
  formatByDigitMode,
  ReportContextTokens,
  ReportRowEntity,
  resolveReportCellValue,
} from '../custom-builder/fieldCatalog';
import { computeModularChartSeries } from './modularCatalog';
import { ModularChartRenderer } from './ModularChartRenderer';

export interface ExtendedModularTokens extends ReportContextTokens {
  page: string;
  totalPages: string;
  banglaDate: string;
  gregorianDate: string;
  avgAttendance: string;
  eligibleCount: string;
}

interface ModularSectionRendererProps {
  section: ModularReportSection;
  tableConfig: ModularTableConfig;
  rows: ReportRowEntity[];
  rowIndices?: number[];
  isTableContinuation?: boolean;
  isRepeatedTop?: boolean;
  institutesById: Map<string, Institute>;
  tradesById: Map<string, Trade>;
  batchesById: Map<string, Batch>;
  useBengaliDigits: boolean;
  passThreshold: number;
  tokens: ExtendedModularTokens;
  dualDate: OfficialDualBengaliDate;
  scale: number;
  px: (basePx: number) => string;
}

export function resolveModularText(
  templateStr: string,
  tokens: ExtendedModularTokens
): string {
  if (!templateStr) return '';
  return templateStr.replace(/\{\{\s*(\w+)\s*\}\}/g, (match, key: string) => {
    if (key in tokens) {
      return tokens[key as keyof ExtendedModularTokens];
    }
    return match;
  });
}

function getAlignClass(align: 'left' | 'center' | 'right'): string {
  if (align === 'center') return 'text-center';
  if (align === 'right') return 'text-right';
  return 'text-left';
}

function getJustifyFromAlign(align: 'left' | 'center' | 'right'): string {
  if (align === 'center') return 'center';
  if (align === 'right') return 'flex-end';
  return 'flex-start';
}

function getFontWeightValue(
  w?: 'normal' | 'medium' | 'semibold' | 'bold'
): number {
  switch (w) {
    case 'medium':
      return 500;
    case 'semibold':
      return 600;
    case 'bold':
      return 700;
    default:
      return 400;
  }
}

export const ModularSectionRenderer: React.FC<ModularSectionRendererProps> = ({
  section,
  tableConfig,
  rows,
  rowIndices,
  isTableContinuation = false,
  isRepeatedTop = false,
  institutesById,
  tradesById,
  batchesById,
  useBengaliDigits,
  passThreshold,
  tokens,
  dualDate,
  scale,
  px,
}) => {
  const visibleColumns =
    section.type === 'top' && isRepeatedTop
      ? section.columns.filter(
          (col) => !(col.blockType === 'memo-date' && col.memoDateMode !== 'page-number')
        )
      : section.columns;

  if (visibleColumns.length === 0) {
    return null;
  }

  const gapPx = Math.max(0, Math.min(24, Number(section.gapPx) || 8));
  const padY = Math.max(0, Math.min(24, Number(section.paddingY) || 4));
  const halfGap = gapPx / 2;

  const activeRowIndices =
    rowIndices ?? Array.from({ length: rows.length }, (_, i) => i);

  // Normalized table column widths
  const tableWidthPercents = (() => {
    const cols = tableConfig.columns || [];
    if (cols.length === 0) return [];
    const totalW = Math.max(
      1,
      cols.reduce((s, c) => s + Math.max(1, Number(c.widthWeight) || 1), 0)
    );
    let assigned = 0;
    return cols.map((col, idx) => {
      if (idx === cols.length - 1) {
        return `${Math.max(1, Number((100 - assigned).toFixed(2)))}%`;
      }
      const pct = Number(
        ((Math.max(1, Number(col.widthWeight) || 1) / totalW) * 100).toFixed(2)
      );
      assigned += pct;
      return `${pct}%`;
    });
  })();

  const cellPadStyle = (() => {
    switch (tableConfig.cellPadding) {
      case 'compact':
        return { padding: '2px 5px 3px' };
      case 'relaxed':
        return { padding: '6px 8px 7px' };
      default:
        return { padding: '4px 6px 5px' };
    }
  })();

  const borderCss = (() => {
    switch (tableConfig.borderStyle) {
      case 'minimal':
        return {
          tableBorder: 'none',
          cellBorder: 'none',
          headerBottom: '2px solid #1e293b',
          rowBottom: '1px solid #e2e8f0',
        };
      case 'horizontal':
        return {
          tableBorder: '1px solid #cbd5e1',
          cellBorder: 'none',
          headerBottom: '1px solid #475569',
          rowBottom: '1px solid #cbd5e1',
        };
      default:
        return {
          tableBorder: '1px solid #1e293b',
          cellBorder: '1px solid #1e293b',
          headerBottom: '1px solid #1e293b',
          rowBottom: '1px solid #1e293b',
        };
    }
  })();

  const renderColumnContent = (col: ModularReportColumn) => {
    switch (col.blockType) {
      case 'text': {
        const resolved = resolveModularText(col.text || '', tokens);
        if (!resolved.trim()) return null;
        const fScale = Math.min(2, Math.max(0.7, Number(col.fontSizeScale) || 1));
        const fontSizeStr = px(11 * fScale);
        const fontWeight = getFontWeightValue(col.fontWeight);
        const lineHeight = Math.min(2, Math.max(1.05, Number(col.lineHeight) || 1.35));

        const commonStyle: React.CSSProperties = {
          fontSize: fontSizeStr,
          fontWeight,
          lineHeight,
          color: '#000000',
          whiteSpace: 'pre-line',
          wordBreak: 'break-word',
        };

        if (col.boxStyle === 'pill-box') {
          return (
            <div className={getAlignClass(col.align)}>
              <span
                style={{
                  ...commonStyle,
                  display: 'inline-block',
                  padding: '4px 14px',
                  backgroundColor: '#f1f5f9',
                  border: '1px solid #94a3b8',
                  borderRadius: '3px',
                }}
              >
                {resolved}
              </span>
            </div>
          );
        }

        if (col.boxStyle === 'bordered') {
          return (
            <div
              style={{
                ...commonStyle,
                padding: '6px 10px',
                border: '1px solid #cbd5e1',
                borderRadius: '5px',
                backgroundColor: '#f8fafc',
              }}
              className={getAlignClass(col.align)}
            >
              {resolved}
            </div>
          );
        }

        if (col.boxStyle === 'underline') {
          return (
            <div
              style={{
                ...commonStyle,
                paddingBottom: '4px',
                borderBottom: '1.5px solid #1e293b',
              }}
              className={getAlignClass(col.align)}
            >
              {resolved}
            </div>
          );
        }

        return (
          <div style={commonStyle} className={getAlignClass(col.align)}>
            {resolved}
          </div>
        );
      }

      case 'image': {
        const safeUrl = sanitizeLogoUrl(col.imageUrl);
        const sizePx = Math.round(clampReportLogoSize(col.imageSizePx) * scale);
        if (!safeUrl) {
          return <div style={{ minHeight: `${Math.round(sizePx * 0.4)}px` }} />;
        }
        const isHttp = /^https?:\/\//i.test(safeUrl);
        return (
          <div
            style={{
              display: 'flex',
              justifyContent: getJustifyFromAlign(col.align),
              alignItems: 'center',
            }}
          >
            <img
              src={safeUrl}
              alt="রিপোর্ট লোগো"
              crossOrigin={isHttp ? 'anonymous' : undefined}
              style={{
                width: `${sizePx}px`,
                height: `${sizePx}px`,
                objectFit: 'contain',
                display: 'block',
              }}
            />
          </div>
        );
      }

      case 'memo-date': {
        if (col.memoDateMode === 'memo') {
          const val = resolveModularText((col.memoValue || '').trim(), tokens);
          const prefix = (col.memoPrefix ?? 'নম্বর:').trim();
          const display = val
            ? prefix && !val.startsWith(prefix)
              ? `${prefix} ${val}`
              : val
            : prefix;
          return (
            <div
              style={{ fontSize: px(10.5), color: '#0f172a' }}
              className={`${getAlignClass(col.align)} leading-snug break-words`}
            >
              {display}
            </div>
          );
        }

        if (col.memoDateMode === 'page-number') {
          const tpl = (col.memoValue || '').trim() || 'পৃষ্ঠা {{page}} / {{totalPages}}';
          return (
            <div
              style={{ fontSize: px(9.5), color: '#334155' }}
              className={`${getAlignClass(col.align)} font-semibold tabular-nums`}
            >
              {resolveModularText(tpl, tokens)}
            </div>
          );
        }

        // dual-date
        return (
          <div
            style={{
              display: 'flex',
              justifyContent: getJustifyFromAlign(col.align),
              fontSize: px(10),
              color: '#000000',
            }}
            className="tabular-nums"
          >
            <div className="inline-flex items-center gap-1.5">
              <span>তারিখ:</span>
              <div className="inline-flex flex-col text-center leading-[1.22]">
                <span className="border-b border-slate-600 pb-[2px] px-1">
                  {dualDate.banglaDateLine}
                </span>
                <span className="pt-[2px] px-1">{dualDate.gregorianDateLine}</span>
              </div>
            </div>
          </div>
        );
      }

      case 'table': {
        const cols = tableConfig.columns || [];
        return (
          <div className="w-full">
            {isTableContinuation && (
              <div
                style={{ fontSize: px(8.5), color: '#64748b' }}
                className="mb-1 italic"
              >
                (পূর্ববর্তী পৃষ্ঠার চলমান তালিকা)
              </div>
            )}
            <table
              style={{
                fontSize: px(10),
                border: borderCss.tableBorder,
                borderCollapse: 'collapse',
              }}
              className="w-full table-fixed text-black"
            >
              <colgroup>
                {cols.map((tc, idx) => (
                  <col
                    key={tc.id}
                    style={{ width: tableWidthPercents[idx] || 'auto' }}
                  />
                ))}
              </colgroup>

              {tableConfig.showHeader && (
                <thead>
                  <tr
                    style={{
                      backgroundColor: tableConfig.headerBgHex || '#f1f5f9',
                    }}
                  >
                    {cols.map((tc) => (
                      <th
                        key={tc.id}
                        style={{
                          ...cellPadStyle,
                          borderTop: borderCss.cellBorder,
                          borderRight: borderCss.cellBorder,
                          borderLeft: borderCss.cellBorder,
                          borderBottom: borderCss.headerBottom,
                        }}
                        className={`align-middle leading-[1.25] font-bold break-words text-black ${
                          tc.align === 'left'
                            ? 'text-left'
                            : tc.align === 'right'
                            ? 'text-right'
                            : 'text-center'
                        }`}
                      >
                        {resolveModularText(tc.label, tokens) || '—'}
                      </th>
                    ))}
                  </tr>
                </thead>
              )}

              <tbody>
                {rows.length === 0 ? (
                  <tr>
                    <td
                      colSpan={Math.max(1, cols.length)}
                      style={{
                        borderTop: borderCss.cellBorder,
                        borderRight: borderCss.cellBorder,
                        borderLeft: borderCss.cellBorder,
                        borderBottom: borderCss.rowBottom,
                      }}
                      className="py-6 text-center align-middle text-slate-600"
                    >
                      {tableConfig.emptyMessage ||
                        'নির্বাচিত ফিল্টার অনুযায়ী কোনো প্রশিক্ষণার্থী পাওয়া যায়নি।'}
                    </td>
                  </tr>
                ) : (
                  activeRowIndices.map((rowIdx, slicePos) => {
                    const row = rows[rowIdx];
                    if (!row) return null;
                    const zebra =
                      tableConfig.stripedRows && slicePos % 2 === 1
                        ? '#f8fafc'
                        : '#ffffff';
                    return (
                      <tr key={row.trainee.id} style={{ backgroundColor: zebra }}>
                        {cols.map((tc) => {
                          const cellText = resolveReportCellValue({
                            rowIndex: rowIdx,
                            row,
                            col: tc,
                            institutesById,
                            tradesById,
                            batchesById,
                            useBengaliDigits,
                            passThreshold,
                            docContext: tokens,
                          });
                          const isIneligible =
                            tc.field === 'eligible' && cellText === 'অযোগ্য';
                          return (
                            <td
                              key={tc.id}
                              style={{
                                ...cellPadStyle,
                                borderTop: borderCss.cellBorder,
                                borderRight: borderCss.cellBorder,
                                borderLeft: borderCss.cellBorder,
                                borderBottom: borderCss.rowBottom,
                                color: isIneligible ? '#b91c1c' : '#000000',
                              }}
                              className={`align-middle leading-[1.3] tabular-nums whitespace-pre-line break-words ${getAlignClass(
                                tc.align
                              )} ${isIneligible ? 'font-semibold' : ''}`}
                            >
                              {cellText}
                            </td>
                          );
                        })}
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        );
      }

      case 'chart': {
        if (!col.chart) return null;
        const series = computeModularChartSeries({
          config: col.chart,
          rows,
          tradesById,
          batchesById,
          passThreshold,
        });
        return (
          <ModularChartRenderer
            config={col.chart}
            series={series}
            useBengaliDigits={useBengaliDigits}
            scale={scale}
          />
        );
      }

      case 'signature': {
        const label = col.sigLabel
          ? resolveModularText(col.sigLabel.trim(), tokens)
          : '';
        const name = col.sigName
          ? resolveModularText(col.sigName.trim(), tokens)
          : '';
        const desig = col.sigDesignation
          ? resolveModularText(col.sigDesignation.trim(), tokens)
          : '';
        const showFallback = !label && !name && !desig;

        return (
          <div
            style={{ fontSize: px(10), paddingTop: `${Math.round(34 * scale)}px` }}
            className={`${getAlignClass(col.align)} text-black`}
          >
            <div className="inline-block min-w-[min(100%,155px)] max-w-full border-t border-slate-800 pt-1.5 px-2">
              {name && (
                <div
                  style={{ fontSize: px(10) }}
                  className="font-semibold text-black leading-[1.32]"
                >
                  {name}
                </div>
              )}
              {label && (
                <div
                  style={{ fontSize: px(name ? 9.4 : 10) }}
                  className={`${
                    name ? 'font-normal text-slate-900 mt-0.5' : 'font-semibold text-black'
                  } leading-[1.32]`}
                >
                  {label}
                </div>
              )}
              {desig && (
                <div
                  style={{ fontSize: px(9.2) }}
                  className="text-slate-800 leading-[1.32] whitespace-pre-line mt-0.5"
                >
                  {desig}
                </div>
              )}
              {showFallback && (
                <div className="font-semibold leading-[1.3]">স্বাক্ষর</div>
              )}
            </div>
          </div>
        );
      }

      case 'divider': {
        if (col.dividerStyle === 'blank') {
          return <div style={{ minHeight: '10px' }} />;
        }
        return (
          <div className="py-1.5">
            <div
              style={{
                borderTop:
                  col.dividerStyle === 'dashed'
                    ? '1px dashed #64748b'
                    : '1.5px solid #334155',
              }}
            />
          </div>
        );
      }
    }
  };

  const sectionWrapperStyle: React.CSSProperties = {
    paddingTop: `${padY}px`,
    paddingBottom: `${padY}px`,
    marginBottom: section.type === 'footer' ? '0px' : '4px',
    borderTop: section.borderTop
      ? '1px solid #475569'
      : section.borderBox
      ? '1px solid #94a3b8'
      : undefined,
    borderBottom: section.borderBottom
      ? '1.5px solid #1e293b'
      : section.borderBox
      ? '1px solid #94a3b8'
      : undefined,
    borderLeft: section.borderBox ? '1px solid #94a3b8' : undefined,
    borderRight: section.borderBox ? '1px solid #94a3b8' : undefined,
    borderRadius: section.borderBox ? '4px' : undefined,
    paddingLeft: section.borderBox || section.backgroundHex ? '8px' : undefined,
    paddingRight: section.borderBox || section.backgroundHex ? '8px' : undefined,
    backgroundColor: section.backgroundHex || undefined,
  };

  return (
    <div style={sectionWrapperStyle} className="w-full text-black">
      <div
        style={{
          display: 'flex',
          flexWrap: 'wrap',
          rowGap: `${gapPx}px`,
          marginLeft: `-${halfGap}px`,
          marginRight: `-${halfGap}px`,
          alignItems: 'stretch',
        }}
      >
        {visibleColumns.map((col) => {
          const w = Math.min(6, Math.max(1, Number(col.width) || 6));
          const pctWidth = `${((w / 6) * 100).toFixed(4)}%`;
          const vAlign =
            col.verticalAlign === 'middle'
              ? 'center'
              : col.verticalAlign === 'bottom'
              ? 'flex-end'
              : 'flex-start';

          return (
            <div
              key={col.id}
              data-col-width={toBn(w)}
              style={{
                flex: `0 0 ${pctWidth}`,
                width: pctWidth,
                maxWidth: pctWidth,
                boxSizing: 'border-box',
                paddingLeft: `${halfGap}px`,
                paddingRight: `${halfGap}px`,
                display: 'flex',
                flexDirection: 'column',
                justifyContent: vAlign,
              }}
            >
              {renderColumnContent(col)}
            </div>
          );
        })}
      </div>
    </div>
  );
};
