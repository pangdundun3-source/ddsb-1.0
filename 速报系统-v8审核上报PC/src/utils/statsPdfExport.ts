/** 统计效能分析 PDF 导出（Canvas 重绘趋势/环图，对齐客户管理端统计管理） */

import { jsPDF } from 'jspdf';
import {
  TREND_VISIBLE_BY_PERIOD,
  chartColors,
  formatTrendNumber,
  type StatsPeriod,
  type TrendRow,
} from './statsTrend';

const PDF_FONT = '"Microsoft YaHei", "PingFang SC", "Noto Sans SC", sans-serif';

export type StatsPdfLineFlags = {
  total: boolean;
  passed: boolean;
  rejected: boolean;
  directRate: boolean;
  passRate: boolean;
  processRate: boolean;
  avgTime: boolean;
};

export type StatsPdfDonutItem = {
  name: string;
  value: number;
  color: string;
};

export type StatsPdfFooterItem = {
  label: string;
  value: string;
  color: string;
};

const chunkTrendRows = <T,>(rows: T[], size: number): T[][] => {
  if (size <= 0 || rows.length === 0) return [rows];
  const chunks: T[][] = [];
  for (let i = 0; i < rows.length; i += size) {
    chunks.push(rows.slice(i, i + size));
  }
  return chunks;
};

const drawTrendChartCanvas = (
  rows: TrendRow[],
  lines: StatsPdfLineFlags,
  width = 960,
  height = 320,
) => {
  const scale = 2;
  const canvas = document.createElement('canvas');
  canvas.width = width * scale;
  canvas.height = height * scale;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('无法创建画布');
  ctx.scale(scale, scale);

  const pad = { top: 18, right: 48, bottom: 52, left: 52 };
  const plotW = width - pad.left - pad.right;
  const plotH = height - pad.top - pad.bottom;

  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 0, width, height);

  if (rows.length === 0) {
    ctx.fillStyle = '#94a3b8';
    ctx.font = `400 12px ${PDF_FONT}`;
    ctx.fillText('暂无数据', pad.left, pad.top + 20);
    return canvas;
  }

  const maxCount = Math.max(
    1,
    ...rows.map((row) => Math.max(row.total, row.passed, row.rejected)),
  );
  const countTop = Math.ceil(maxCount * 1.15);
  const xStep = plotW / Math.max(rows.length, 1);
  const barGroup = Math.min(28, xStep * 0.7);
  const barW = Math.max(3, barGroup / 3 - 1);

  const yCount = (value: number) => pad.top + plotH - (value / countTop) * plotH;
  const yRate = (value: number) =>
    pad.top + plotH - (Math.min(100, Math.max(0, value)) / 100) * plotH;
  const yTime = (value: number) =>
    pad.top + plotH - (Math.min(30, Math.max(0, value)) / 30) * plotH;
  const xAt = (index: number) => pad.left + xStep * index + xStep / 2;

  ctx.strokeStyle = '#eef2f7';
  ctx.lineWidth = 1;
  for (let i = 0; i <= 4; i += 1) {
    const y = pad.top + (plotH * i) / 4;
    ctx.beginPath();
    ctx.moveTo(pad.left, y);
    ctx.lineTo(pad.left + plotW, y);
    ctx.stroke();
  }

  rows.forEach((row, index) => {
    const cx = xAt(index);
    const bars = [
      lines.total ? { value: row.total, color: chartColors.blue, offset: -barW - 1 } : null,
      lines.passed ? { value: row.passed, color: chartColors.green, offset: 0 } : null,
      lines.rejected ? { value: row.rejected, color: chartColors.red, offset: barW + 1 } : null,
    ].filter(Boolean) as Array<{ value: number; color: string; offset: number }>;
    bars.forEach((bar) => {
      const top = yCount(bar.value);
      const h = Math.max(1, pad.top + plotH - top);
      ctx.fillStyle = bar.color;
      ctx.fillRect(cx + bar.offset - barW / 2, top, barW, h);
    });
  });

  const drawLine = (
    getter: (row: TrendRow) => number,
    color: string,
    dashed: number[] | null,
    yMapper: (v: number) => number,
  ) => {
    ctx.beginPath();
    ctx.strokeStyle = color;
    ctx.lineWidth = 1.6;
    ctx.setLineDash(dashed || []);
    rows.forEach((row, index) => {
      const x = xAt(index);
      const y = yMapper(getter(row));
      if (index === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    });
    ctx.stroke();
    ctx.setLineDash([]);
    rows.forEach((row, index) => {
      ctx.fillStyle = color;
      ctx.beginPath();
      ctx.arc(xAt(index), yMapper(getter(row)), 2, 0, Math.PI * 2);
      ctx.fill();
    });
  };

  if (lines.directRate) drawLine((r) => r.directRate, chartColors.purple, [4, 4], yRate);
  if (lines.passRate) drawLine((r) => r.passRate, chartColors.teal, null, yRate);
  if (lines.processRate) drawLine((r) => r.processRate, chartColors.cyan, [3, 3], yRate);
  if (lines.avgTime) drawLine((r) => r.avgTime, chartColors.pink, null, yTime);

  ctx.fillStyle = '#64748b';
  ctx.font = `400 10px ${PDF_FONT}`;
  ctx.textAlign = 'center';
  rows.forEach((row, index) => {
    const label = row.label.length > 12 ? `${row.label.slice(0, 11)}…` : row.label;
    ctx.save();
    ctx.translate(xAt(index), pad.top + plotH + 14);
    if (rows.length > 8) {
      ctx.rotate((-28 * Math.PI) / 180);
      ctx.textAlign = 'right';
      ctx.fillText(label, 0, 0);
    } else {
      ctx.fillText(label, 0, 0);
    }
    ctx.restore();
  });

  ctx.textAlign = 'right';
  for (let i = 0; i <= 4; i += 1) {
    const value = Math.round((countTop * (4 - i)) / 4);
    ctx.fillText(`${value}`, pad.left - 8, pad.top + (plotH * i) / 4 + 3);
  }
  ctx.textAlign = 'left';
  for (let i = 0; i <= 4; i += 1) {
    const value = Math.round((100 * (4 - i)) / 4);
    ctx.fillText(`${value}%`, pad.left + plotW + 8, pad.top + (plotH * i) / 4 + 3);
  }

  return canvas;
};

const drawPdfTextBlock = (
  lines: Array<{ text: string; size?: number; color?: string; weight?: string }>,
  width: number,
  padding = 16,
  lineHeight = 22,
) => {
  const canvas = document.createElement('canvas');
  const scale = 2;
  const height = padding * 2 + lines.length * lineHeight;
  canvas.width = width * scale;
  canvas.height = height * scale;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('无法创建画布');
  ctx.scale(scale, scale);
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 0, width, height);
  lines.forEach((line, index) => {
    ctx.fillStyle = line.color || '#0f172a';
    ctx.font = `${line.weight || '600'} ${line.size || 13}px ${PDF_FONT}`;
    ctx.fillText(line.text, padding, padding + Math.min(14, lineHeight - 4) + index * lineHeight);
  });
  return canvas;
};

const drawPdfColorLegend = (items: Array<{ label: string; color: string }>, width: number) => {
  const scale = 2;
  const paddingX = 8;
  const paddingY = 4;
  const rowH = 18;
  const cols = Math.min(Math.max(items.length, 1), items.length <= 8 ? items.length : 4);
  const rows = Math.ceil(Math.max(items.length, 1) / cols);
  const height = paddingY * 2 + rows * rowH;
  const canvas = document.createElement('canvas');
  canvas.width = width * scale;
  canvas.height = height * scale;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('无法创建画布');
  ctx.scale(scale, scale);
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 0, width, height);
  const colW = (width - paddingX * 2) / cols;
  items.forEach((item, index) => {
    const col = index % cols;
    const row = Math.floor(index / cols);
    const x = paddingX + col * colW;
    const y = paddingY + row * rowH + 10;
    ctx.fillStyle = item.color;
    ctx.beginPath();
    ctx.arc(x + 4, y, 3.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#334155';
    ctx.font = `500 10px ${PDF_FONT}`;
    const labelMax = colW - 16;
    let label = item.label;
    while (label.length > 1 && ctx.measureText(label).width > labelMax) {
      label = `${label.slice(0, -2)}…`;
    }
    ctx.fillText(label, x + 12, y + 3);
  });
  return canvas;
};

const estimatePdfImageHeight = (source: HTMLCanvasElement, pageW: number, margin: number) => {
  const usableW = pageW - margin * 2;
  const cssWidth = source.width / 2;
  const imgW = Math.min(usableW, Math.max(120, cssWidth));
  return (source.height * imgW) / source.width;
};

const TREND_TABLE_TITLE_H = 28;
const TREND_TABLE_HEADER_H = 26;
const TREND_TABLE_ROW_H = 22;
const TREND_TABLE_PAD_BOTTOM = 12;

const drawTrendDataTableCanvas = (
  rows: TrendRow[],
  lines: StatsPdfLineFlags,
  title: string,
  width = 960,
) => {
  const columns = [
    {
      key: 'label',
      header: '时间',
      align: 'left' as const,
      get: (row: TrendRow) => (row.subLabel ? `${row.label}（${row.subLabel}）` : row.label),
      active: true,
    },
    {
      key: 'total',
      header: '累计报送量(件)',
      align: 'right' as const,
      get: (row: TrendRow) => formatTrendNumber(row.total),
      active: lines.total,
    },
    {
      key: 'passed',
      header: '累计采纳量(件)',
      align: 'right' as const,
      get: (row: TrendRow) => formatTrendNumber(row.passed),
      active: lines.passed,
    },
    {
      key: 'rejected',
      header: '驳回整改量(件)',
      align: 'right' as const,
      get: (row: TrendRow) => formatTrendNumber(row.rejected),
      active: lines.rejected,
    },
    {
      key: 'directRate',
      header: '首审直通率(%)',
      align: 'right' as const,
      get: (row: TrendRow) => `${row.directRate}`,
      active: lines.directRate,
    },
    {
      key: 'passRate',
      header: '整体采纳率(%)',
      align: 'right' as const,
      get: (row: TrendRow) => `${row.passRate}`,
      active: lines.passRate,
    },
    {
      key: 'processRate',
      header: '审核处理率(%)',
      align: 'right' as const,
      get: (row: TrendRow) => `${row.processRate}`,
      active: lines.processRate,
    },
    {
      key: 'avgTime',
      header: '平均审核耗时(分)',
      align: 'right' as const,
      get: (row: TrendRow) => `${row.avgTime}`,
      active: lines.avgTime,
    },
  ].filter((col) => col.active);

  const scale = 2;
  const paddingX = 12;
  const titleH = TREND_TABLE_TITLE_H;
  const rowH = TREND_TABLE_ROW_H;
  const headerH = TREND_TABLE_HEADER_H;
  const height = titleH + headerH + Math.max(rows.length, 1) * rowH + TREND_TABLE_PAD_BOTTOM;
  const canvas = document.createElement('canvas');
  canvas.width = width * scale;
  canvas.height = height * scale;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('无法创建画布');
  ctx.scale(scale, scale);

  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 0, width, height);

  ctx.fillStyle = '#0f172a';
  ctx.font = `700 12px ${PDF_FONT}`;
  ctx.textAlign = 'left';
  ctx.fillText(title, paddingX, 18);

  const tableTop = titleH;
  const tableW = width - paddingX * 2;
  const labelColW = Math.min(220, Math.max(120, tableW * 0.22));
  const metricCount = Math.max(columns.length - 1, 1);
  const metricColW = (tableW - labelColW) / metricCount;
  const colWidths = columns.map((_col, index) => (index === 0 ? labelColW : metricColW));

  const colLeft = (index: number) => {
    let x = paddingX;
    for (let i = 0; i < index; i += 1) x += colWidths[i];
    return x;
  };

  ctx.fillStyle = '#f1f5f9';
  ctx.fillRect(paddingX, tableTop, tableW, headerH);
  ctx.strokeStyle = '#e2e8f0';
  ctx.strokeRect(paddingX + 0.5, tableTop + 0.5, tableW - 1, headerH - 1);
  ctx.fillStyle = '#334155';
  ctx.font = `700 9px ${PDF_FONT}`;
  columns.forEach((col, index) => {
    const x = colLeft(index);
    const y = tableTop + 17;
    if (col.align === 'right') {
      ctx.textAlign = 'right';
      ctx.fillText(col.header, x + colWidths[index] - 6, y);
    } else {
      ctx.textAlign = 'left';
      ctx.fillText(col.header, x + 6, y);
    }
  });

  if (rows.length === 0) {
    ctx.fillStyle = '#94a3b8';
    ctx.font = `400 10px ${PDF_FONT}`;
    ctx.textAlign = 'left';
    ctx.fillText('暂无数据', paddingX + 6, tableTop + headerH + 16);
    return canvas;
  }

  rows.forEach((row, rowIndex) => {
    const y0 = tableTop + headerH + rowIndex * rowH;
    if (rowIndex % 2 === 1) {
      ctx.fillStyle = '#f8fafc';
      ctx.fillRect(paddingX, y0, tableW, rowH);
    }
    ctx.strokeStyle = '#eef2f7';
    ctx.beginPath();
    ctx.moveTo(paddingX, y0 + rowH);
    ctx.lineTo(paddingX + tableW, y0 + rowH);
    ctx.stroke();

    ctx.fillStyle = '#0f172a';
    ctx.font = `400 9px ${PDF_FONT}`;
    columns.forEach((col, index) => {
      const text = col.get(row);
      const x = colLeft(index);
      const y = y0 + 15;
      if (col.align === 'right') {
        ctx.textAlign = 'right';
        ctx.fillText(text, x + colWidths[index] - 6, y);
      } else {
        ctx.textAlign = 'left';
        const maxW = colWidths[index] - 12;
        let draw = text;
        while (draw.length > 1 && ctx.measureText(draw).width > maxW) {
          draw = `${draw.slice(0, -2)}…`;
        }
        ctx.fillText(draw, x + 6, y);
      }
    });
  });

  ctx.strokeStyle = '#e2e8f0';
  ctx.strokeRect(paddingX + 0.5, tableTop + 0.5, tableW - 1, headerH + rows.length * rowH - 1);

  return canvas;
};

const trendTableChromeH = () =>
  TREND_TABLE_TITLE_H + TREND_TABLE_HEADER_H + TREND_TABLE_PAD_BOTTOM;

const maxTrendTableRowsForHeight = (maxCssHeight: number) =>
  Math.max(0, Math.floor((maxCssHeight - trendTableChromeH()) / TREND_TABLE_ROW_H));

const buildTrendDataTableCanvases = (
  rows: TrendRow[],
  lines: StatsPdfLineFlags,
  width: number,
  maxCssHeight: number,
  firstPageMaxCssHeight?: number,
) => {
  if (rows.length === 0) {
    return [drawTrendDataTableCanvas([], lines, '数据标注', width)];
  }

  const fullRowsPerPage = Math.max(1, maxTrendTableRowsForHeight(maxCssHeight));
  const firstBudget = firstPageMaxCssHeight ?? maxCssHeight;
  const firstRows = Math.min(rows.length, maxTrendTableRowsForHeight(firstBudget));

  const slices: TrendRow[][] = [];
  let offset = 0;
  if (firstRows > 0) {
    slices.push(rows.slice(0, firstRows));
    offset = firstRows;
  }
  while (offset < rows.length) {
    slices.push(rows.slice(offset, offset + fullRowsPerPage));
    offset += fullRowsPerPage;
  }
  if (slices.length === 0) {
    for (let start = 0; start < rows.length; start += fullRowsPerPage) {
      slices.push(rows.slice(start, start + fullRowsPerPage));
    }
  }

  return slices.map((slice, index) => {
    const title =
      slices.length > 1 ? `数据标注（第 ${index + 1}/${slices.length} 页）` : '数据标注';
    return drawTrendDataTableCanvas(slice, lines, title, width);
  });
};

const stackCanvases = (parts: HTMLCanvasElement[], width: number, gap = 8) => {
  const scale = 2;
  const cssHeights = parts.map((part) => part.height / scale);
  const totalH = cssHeights.reduce((sum, h) => sum + h, 0) + gap * Math.max(parts.length - 1, 0);
  const canvas = document.createElement('canvas');
  canvas.width = width * scale;
  canvas.height = Math.max(1, totalH) * scale;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('无法创建画布');
  ctx.scale(scale, scale);
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 0, width, totalH);
  let y = 0;
  parts.forEach((part, index) => {
    ctx.drawImage(part, 0, 0, part.width, part.height, 0, y, width, cssHeights[index]);
    y += cssHeights[index] + (index < parts.length - 1 ? gap : 0);
  });
  return canvas;
};

const appendCanvasWholeToPdf = (
  pdf: InstanceType<typeof jsPDF>,
  source: HTMLCanvasElement,
  margin: number,
  startY: number,
  opts?: { forceNewPage?: boolean },
) => {
  const pageW = pdf.internal.pageSize.getWidth();
  const pageH = pdf.internal.pageSize.getHeight();
  const usableW = pageW - margin * 2;
  const cssWidth = source.width / 2;
  const imgW = Math.min(usableW, Math.max(120, cssWidth));
  const imgH = (source.height * imgW) / source.width;
  let cursorY = startY;

  if (opts?.forceNewPage || (cursorY > margin && cursorY + imgH > pageH - margin)) {
    pdf.addPage();
    cursorY = margin;
  }

  const maxH = pageH - margin * 2;
  const drawH = Math.min(imgH, maxH);
  const drawW = imgH > maxH ? (imgW * maxH) / imgH : imgW;
  pdf.addImage(source.toDataURL('image/jpeg', 0.92), 'JPEG', margin, cursorY, drawW, drawH);
  return cursorY + drawH + 10;
};

const drawDonutRing = (
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  outerR: number,
  innerR: number,
  data: StatsPdfDonutItem[],
) => {
  const sum = data.reduce((acc, item) => acc + item.value, 0) || 1;
  let angle = -Math.PI / 2;
  data.forEach((item) => {
    const slice = (item.value / sum) * Math.PI * 2;
    ctx.beginPath();
    ctx.moveTo(cx + Math.cos(angle) * outerR, cy + Math.sin(angle) * outerR);
    ctx.arc(cx, cy, outerR, angle, angle + slice);
    ctx.arc(cx, cy, innerR, angle + slice, angle, true);
    ctx.closePath();
    ctx.fillStyle = item.color;
    ctx.fill();
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 2;
    ctx.stroke();
    angle += slice;
  });
};

const composeDonutPanelCanvas = (options: {
  title: string;
  data: StatsPdfDonutItem[];
  total: number;
  centerLabel: string;
  unit: string;
  sideItems?: StatsPdfDonutItem[];
  footer: StatsPdfFooterItem[];
  width?: number;
}) => {
  const width = options.width ?? 470;
  const scale = 2;
  const padding = 16;
  const pieSize = 120;
  const legendTop = 48;
  const legendItems = options.sideItems ?? options.data;
  const footerTop = legendTop + Math.max(pieSize, legendItems.length * 22) + 18;
  const footerRows = Math.ceil(options.footer.length / 2);
  const height = footerTop + footerRows * 44 + padding;
  const canvas = document.createElement('canvas');
  canvas.width = width * scale;
  canvas.height = height * scale;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('无法创建画布');
  ctx.scale(scale, scale);

  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 0, width, height);
  ctx.strokeStyle = '#e2e8f0';
  ctx.lineWidth = 1;
  ctx.strokeRect(0.5, 0.5, width - 1, height - 1);

  ctx.fillStyle = '#0f172a';
  ctx.font = `700 14px ${PDF_FONT}`;
  ctx.fillText(options.title, padding, 28);

  const cx = padding + pieSize / 2;
  const cy = legendTop + pieSize / 2;
  drawDonutRing(ctx, cx, cy, 52, 34, options.data);

  ctx.fillStyle = '#94a3b8';
  ctx.font = `400 10px ${PDF_FONT}`;
  ctx.textAlign = 'center';
  ctx.fillText(options.centerLabel, cx, cy - 10);
  ctx.fillStyle = '#0f172a';
  ctx.font = `700 16px ${PDF_FONT}`;
  ctx.fillText(formatTrendNumber(options.total), cx, cy + 8);
  ctx.fillStyle = '#94a3b8';
  ctx.font = `400 10px ${PDF_FONT}`;
  ctx.fillText(options.unit, cx, cy + 22);
  ctx.textAlign = 'left';

  legendItems.forEach((item, index) => {
    const y = legendTop + 10 + index * 22;
    const x = padding + pieSize + 18;
    ctx.fillStyle = item.color;
    ctx.beginPath();
    ctx.arc(x, y, 4, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#64748b';
    ctx.font = `400 11px ${PDF_FONT}`;
    ctx.fillText(item.name, x + 12, y + 4);
    ctx.fillStyle = '#0f172a';
    ctx.font = `700 11px ${PDF_FONT}`;
    const valueText = `${formatTrendNumber(item.value)} ${options.unit}`;
    const valueWidth = ctx.measureText(valueText).width;
    ctx.fillText(valueText, width - padding - valueWidth, y + 4);
  });

  ctx.strokeStyle = '#e2e8f0';
  ctx.beginPath();
  ctx.moveTo(padding, footerTop - 8);
  ctx.lineTo(width - padding, footerTop - 8);
  ctx.stroke();

  options.footer.forEach((item, index) => {
    const col = index % 2;
    const row = Math.floor(index / 2);
    const boxW = (width - padding * 2 - 8) / 2;
    const x = padding + col * (boxW + 8);
    const y = footerTop + row * 44;
    ctx.fillStyle = '#f8fafc';
    ctx.fillRect(x, y, boxW, 38);
    ctx.fillStyle = '#94a3b8';
    ctx.font = `400 10px ${PDF_FONT}`;
    ctx.fillText(item.label, x + 10, y + 14);
    ctx.fillStyle = item.color;
    ctx.font = `700 12px ${PDF_FONT}`;
    ctx.fillText(item.value, x + 10, y + 30);
  });

  return canvas;
};

const appendStatPanelsToPdf = (
  pdf: InstanceType<typeof jsPDF>,
  left: HTMLCanvasElement,
  right: HTMLCanvasElement,
  margin: number,
  startY: number,
) => {
  const pageW = pdf.internal.pageSize.getWidth();
  const pageH = pdf.internal.pageSize.getHeight();
  const gap = 12;
  const usableW = pageW - margin * 2;
  const colW = (usableW - gap) / 2;
  const leftH = (left.height * colW) / left.width;
  const rightH = (right.height * colW) / right.width;
  const blockH = Math.max(leftH, rightH);
  const bottom = pageH - margin;
  let cursorY = startY;

  const drawPair = (y: number) => {
    pdf.addImage(left.toDataURL('image/jpeg', 0.92), 'JPEG', margin, y, colW, leftH);
    pdf.addImage(right.toDataURL('image/jpeg', 0.92), 'JPEG', margin + colW + gap, y, colW, rightH);
    return y + blockH + 10;
  };

  const drawOne = (source: HTMLCanvasElement, y: number, height: number) => {
    pdf.addImage(source.toDataURL('image/jpeg', 0.92), 'JPEG', margin, y, colW, height);
    return y + height + 10;
  };

  if (cursorY + blockH <= bottom + 0.5) {
    return drawPair(cursorY);
  }

  if (cursorY + leftH <= bottom + 0.5) {
    cursorY = drawOne(left, cursorY, leftH);
    if (cursorY + rightH > bottom + 0.5) {
      pdf.addPage();
      cursorY = margin;
    }
    return drawOne(right, cursorY, rightH);
  }

  pdf.addPage();
  return drawPair(margin);
};

export type ExportStatsManagementPdfOptions = {
  title?: string;
  periodLabel: string;
  orgScopeLabel: string;
  fileStamp: string;
  period: StatsPeriod;
  trendRows: TrendRow[];
  lines: StatsPdfLineFlags;
  reportDonut: StatsPdfDonutItem[];
  reportAdoptedTotal: number;
  reportSideItems?: StatsPdfDonutItem[];
  reportFooter: StatsPdfFooterItem[];
  auditDonut: StatsPdfDonutItem[];
  auditTotal: number;
  auditSideItems?: StatsPdfDonutItem[];
  auditFooter: StatsPdfFooterItem[];
};

export const exportStatsManagementPdf = async (
  options: ExportStatsManagementPdfOptions,
) => {
  const {
    title = '统计效能分析图表',
    periodLabel,
    orgScopeLabel,
    fileStamp,
    period,
    trendRows,
    lines,
    reportDonut,
    reportAdoptedTotal,
    reportSideItems,
    reportFooter,
    auditDonut,
    auditTotal,
    auditSideItems,
    auditFooter,
  } = options;

  const pagePointLimit = TREND_VISIBLE_BY_PERIOD[period];
  const trendChunks = chunkTrendRows(trendRows, pagePointLimit);
  const contentWidth = 960;

  const legendItems = [
    lines.total ? { label: '累计报送量', color: chartColors.blue } : null,
    lines.passed ? { label: '累计采纳量', color: chartColors.green } : null,
    lines.rejected ? { label: '驳回整改量', color: chartColors.red } : null,
    lines.directRate ? { label: '首审直通率', color: chartColors.purple } : null,
    lines.passRate ? { label: '整体采纳率', color: chartColors.teal } : null,
    lines.processRate ? { label: '审核处理率', color: chartColors.cyan } : null,
    lines.avgTime ? { label: '平均审核耗时', color: chartColors.pink } : null,
  ].filter(Boolean) as Array<{ label: string; color: string }>;

  const headerCanvas = drawPdfTextBlock(
    [
      { text: title, size: 14, weight: '700' },
      {
        text: `统计周期：${periodLabel}  |  组织范围：${orgScopeLabel}`,
        size: 10,
        color: '#64748b',
        weight: '400',
      },
    ],
    contentWidth,
    8,
    18,
  );

  const reportPanelCanvas = composeDonutPanelCanvas({
    title: '报送统计',
    data: reportDonut,
    total: reportAdoptedTotal,
    centerLabel: '累计采纳量',
    unit: '件',
    sideItems: reportSideItems ?? reportDonut,
    footer: reportFooter,
  });

  const auditPanelCanvas = composeDonutPanelCanvas({
    title: '审核统计',
    data: auditDonut,
    total: auditTotal,
    centerLabel: '累计处理',
    unit: '次',
    sideItems: auditSideItems ?? [
      { name: '累计处理', value: auditTotal, color: '#0F766E' },
      ...auditDonut,
    ],
    footer: auditFooter,
  });

  const pdf = new jsPDF({ orientation: 'landscape', unit: 'pt', format: 'a4' });
  const margin = 24;
  const pageW = pdf.internal.pageSize.getWidth();
  const pageH = pdf.internal.pageSize.getHeight();
  const usableH = pageH - margin * 2;
  let cursorY = margin;
  const chartGap = 6;
  const chartDrawH = 168;

  const segmentBlocks = trendChunks.map((chunk, index) => {
    const rangeHint =
      chunk.length > 0 ? `${chunk[0].label} ~ ${chunk[chunk.length - 1].label}` : '';
    const trendTitleText =
      trendChunks.length > 1
        ? `指标趋势图（第 ${index + 1}/${trendChunks.length} 段${rangeHint ? `：${rangeHint}` : ''}）`
        : '指标趋势图';
    return stackCanvases(
      [
        drawPdfTextBlock([{ text: trendTitleText, size: 12, weight: '700' }], contentWidth, 6, 16),
        drawTrendChartCanvas(chunk, lines, contentWidth, chartDrawH),
      ],
      contentWidth,
      4,
    );
  });

  const legendCanvas = drawPdfColorLegend(legendItems, contentWidth);
  let segmentIndex = 0;
  let pageIndex = 0;

  while (segmentIndex < segmentBlocks.length) {
    const pageParts: HTMLCanvasElement[] = [];
    if (pageIndex === 0) {
      pageParts.push(headerCanvas, legendCanvas);
    }

    pageParts.push(segmentBlocks[segmentIndex]);
    segmentIndex += 1;

    if (segmentIndex < segmentBlocks.length) {
      const withNext = stackCanvases(
        [...pageParts, segmentBlocks[segmentIndex]],
        contentWidth,
        chartGap,
      );
      if (estimatePdfImageHeight(withNext, pageW, margin) <= usableH) {
        pageParts.push(segmentBlocks[segmentIndex]);
        segmentIndex += 1;
      }
    }

    const pageBlock = stackCanvases(pageParts, contentWidth, chartGap);
    cursorY = appendCanvasWholeToPdf(pdf, pageBlock, margin, cursorY, {
      forceNewPage: pageIndex > 0,
    });
    pageIndex += 1;
  }

  const cssPerPt = contentWidth / (pageW - margin * 2);
  const remainPt = Math.max(0, pageH - margin - cursorY);
  const firstTableCssH = remainPt * cssPerPt;
  const tablePages = buildTrendDataTableCanvases(
    trendRows,
    lines,
    contentWidth,
    usableH * cssPerPt,
    firstTableCssH,
  );
  tablePages.forEach((tableBlock) => {
    cursorY = appendCanvasWholeToPdf(pdf, tableBlock, margin, cursorY, {
      forceNewPage: false,
    });
  });

  appendStatPanelsToPdf(pdf, reportPanelCanvas, auditPanelCanvas, margin, cursorY);
  pdf.save(`统计效能分析图表_${fileStamp}.pdf`);
};
