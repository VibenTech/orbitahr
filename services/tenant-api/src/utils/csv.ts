/**
 * Simple CSV generator for HRMS exports.
 * Handles basic escaping of quotes and commas.
 */
export function jsonToCsv(data: any[], columns: { key: string; label: string }[]): string {
  const header = columns.map(c => `"${c.label.replace(/"/g, '""')}"`).join(',');
  
  const rows = data.map(item => {
    return columns.map(col => {
      let val = item[col.key];
      
      // Handle nested properties (e.g. department.name)
      if (col.key.includes('.') && !val) {
         const parts = col.key.split('.');
         let current = item;
         for (const p of parts) {
            current = current ? current[p] : undefined;
         }
         val = current;
      }

      if (val === null || val === undefined) return '""';
      
      const str = String(val);
      return `"${str.replace(/"/g, '""')}"`;
    }).join(',');
  });

  return [header, ...rows].join('\n');
}

/**
 * Basic CSV parser.
 * Note: Does not handle all edge cases of quoted fields containing newlines,
 * but sufficient for standard HRMS imports.
 */
export function parseCsv(csv: string): Record<string, string>[] {
  const lines = csv.split(/\r?\n/).filter((l) => l.trim().length > 0);
  if (lines.length < 2) return [];

  // Parse header
  const headers = splitCsvLine(lines[0] || '');

  return lines.slice(1).map((line) => {
    const values = splitCsvLine(line);
    const row: Record<string, string> = {};
    headers.forEach((h, i) => {
      row[h] = values[i] || '';
    });
    return row;
  });
}

function splitCsvLine(line: string): string[] {
  const result: string[] = [];
  let current = '';
  let inQuotes = false;

  for (let i = 0; i < line.length; i++) {
    const char = line[i];
    if (char === '"') {
      if (inQuotes && line[i + 1] === '"') {
        current += '"';
        i++;
      } else {
        inQuotes = !inQuotes;
      }
    } else if (char === ',' && !inQuotes) {
      result.push(current.trim());
      current = '';
    } else {
      current += char;
    }
  }
  result.push(current.trim());
  return result.map(v => v.replace(/^"|"$/g, '').replace(/""/g, '"'));
}
