/** 浏览器端 CSV 下载（UTF-8 BOM，便于 Excel 打开） */

export const escapeCsvCell = (value: string | number) =>
  `"${String(value).replace(/"/g, '""')}"`;

export const formatExportStamp = (date = new Date()) => {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}${m}${d}`;
};

export const downloadCsv = (
  filename: string,
  sheet: Array<Array<string | number>>
) => {
  const csv = sheet.map((row) => row.map(escapeCsvCell).join(',')).join('\n');
  const blob = new Blob([`\uFEFF${csv}`], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename.endsWith('.csv') ? filename : `${filename}.csv`;
  document.body.appendChild(link);
  link.click();
  link.remove();
  URL.revokeObjectURL(url);
};
