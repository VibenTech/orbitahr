import { describe, expect, it } from 'bun:test';
import * as XLSX from 'xlsx';
import { coerceValue, IMPORT_FIELDS, parseSpreadsheet } from '../src/lib/employee-io';

const dateField = IMPORT_FIELDS.find((f) => f.key === 'startDate')!;

describe('employee import parsing', () => {
  it('keeps CSV phone numbers, account numbers and dates exactly as typed', async () => {
    const csv = 'Phone,Account,Start\n+923005551000,0012345,2021-01-04\n03005551000,PK00,01/15/2024';
    const { rows } = await parseSpreadsheet(new File([csv], 'team.csv'));
    expect(rows).toEqual([
      { Phone: '+923005551000', Account: '0012345', Start: '2021-01-04' },
      { Phone: '03005551000', Account: 'PK00', Start: '01/15/2024' },
    ]);
  });

  it('reads Excel date cells as calendar dates', async () => {
    const sheet = XLSX.utils.aoa_to_sheet([['Start'], [null]]);
    sheet['A2'] = { t: 'n', v: 45306, z: 'yyyy-mm-dd' }; // 2024-01-15
    const book = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(book, sheet, 'Team');
    const bytes = XLSX.write(book, { type: 'array', bookType: 'xlsx' }) as ArrayBuffer;
    const { rows } = await parseSpreadsheet(new File([bytes], 'team.xlsx'));
    expect(rows).toEqual([{ Start: '2024-01-15' }]);
  });

  it('never shifts a date to the previous day', () => {
    for (const typed of ['2024-01-15', '01/15/2024', 'Jan 15, 2024']) {
      expect(coerceValue(dateField, typed)).toBe('2024-01-15T00:00:00.000Z');
    }
  });
});
