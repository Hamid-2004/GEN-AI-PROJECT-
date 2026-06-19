/**
 * Minimal CSV serializer (no external dependency). The output is also
 * directly openable by Microsoft Excel.
 */
function escapeCell(value) {
  if (value === null || value === undefined) return '';
  const str = String(value);
  if (/[",\n]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

/**
 * @param {Array<{key:string,label:string}>} columns
 * @param {Array<object>} rows
 * @returns {string} CSV text (with BOM for Excel UTF-8 compatibility)
 */
export function toCsv(columns, rows) {
  const header = columns.map((c) => escapeCell(c.label)).join(',');
  const body = rows
    .map((row) => columns.map((c) => escapeCell(resolve(row, c.key))).join(','))
    .join('\n');
  return `\uFEFF${header}\n${body}`;
}

function resolve(obj, path) {
  return path.split('.').reduce((acc, key) => (acc == null ? acc : acc[key]), obj);
}

export default toCsv;
