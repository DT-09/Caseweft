import test from 'node:test';
import assert from 'node:assert/strict';
import { parseTradeCsv, analyseTradeRows } from '../functions/lib/trade-engine.js';

const header = 'period,distributor,sku,opening_stock,primary_sales,secondary_sales,closing_stock,scheme_claimed,scheme_approved';
const valid = '2026-10,North,SKU-1,10,8,5,13,100,90';

test('parses ordinary and CRLF CSV records', () => {
  assert.equal(parseTradeCsv(header + '\r\n' + valid).length, 1);
});

test('supports escaped quotes, commas and newlines inside quoted fields', () => {
  const rows = parseTradeCsv(header + '\n"2026-10","North, West","SKU ""A""",10,8,5,13,100,90');
  assert.equal(rows[0].distributor, 'North, West');
  assert.equal(rows[0].sku, 'SKU "A"');
  const multiline = parseTradeCsv('period,distributor,sku\n2026-10,"North\nWest",SKU-1');
  assert.equal(multiline[0].distributor, 'North\nWest');
});

test('rejects unclosed quoted fields', () => {
  assert.throws(() => parseTradeCsv(header + '\n"2026-10,North,SKU-1,10,8,5,13,100,90'), /unclosed quoted field/i);
});

test('rejects quotes embedded in unquoted fields and trailing characters', () => {
  assert.throws(() => parseTradeCsv(header + '\n2026-"10,North,SKU-1,10,8,5,13,100,90'), /quote/i);
  assert.throws(() => parseTradeCsv(header + '\n"2026-10"x,North,SKU-1,10,8,5,13,100,90'), /after a closing quote/i);
});

test('rejects empty and duplicate normalized headers', () => {
  assert.throws(() => parseTradeCsv('period,,sku\n1,2,3'), /empty column heading/i);
  assert.throws(() => parseTradeCsv('Period,period,sku\n1,2,3'), /duplicate column headings/i);
});

test('rejects non-empty overflow cells but tolerates trailing empty cells', () => {
  assert.throws(() => parseTradeCsv(header + '\n' + valid + ',unexpected'), /more values than the header/i);
  assert.equal(parseTradeCsv(header + '\n' + valid + ',').length, 1);
});

test('requires text input, a header and at least one data row', () => {
  assert.throws(() => parseTradeCsv(null), /must be text/i);
  assert.throws(() => parseTradeCsv(''), /header and at least one data row/i);
  assert.throws(() => parseTradeCsv(header), /header and at least one data row/i);
});

test('reports missing commercial identifiers separately from numeric gaps', () => {
  const report = analyseTradeRows(parseTradeCsv(header + '\n,North,SKU-1,10,8,5,13,100,90'));
  assert.ok(report.findings.some(f => f.code === 'MISSING_COMMERCIAL_KEY'));
});

test('does not classify an incomplete row as a duplicate of another incomplete row', () => {
  const csv = header + '\n,North,SKU-1,10,8,5,13,100,90\n,North,SKU-1,10,8,5,13,100,90';
  const report = analyseTradeRows(parseTradeCsv(csv));
  assert.equal(report.findings.filter(f => f.code === 'DUPLICATE_PERIOD_KEY').length, 0);
});

test('flags duplicate keys, stock variance and scheme variance with source rows', () => {
  const csv = header + '\n' + valid + '\n2026-10,North,SKU-1,10,8,5,12,100,90';
  const report = analyseTradeRows(parseTradeCsv(csv));
  assert.ok(report.findings.some(f => f.code === 'DUPLICATE_PERIOD_KEY' && f.row === 3));
  assert.ok(report.findings.some(f => f.code === 'STOCK_ROLL_FORWARD'));
  assert.ok(report.findings.some(f => f.code === 'SCHEME_CLAIM_EXCEEDS_APPROVAL'));
  assert.ok(report.findings.every(f => f.nextAction && f.row >= 2));
});

test('rejects row counts above the task limit', () => {
  const rows = Array.from({length: 3001}, () => ({period:'p',distributor:'d',sku:'s',opening_stock:'1',primary_sales:'1',secondary_sales:'1',closing_stock:'1',scheme_claimed:'1',scheme_approved:'1'}));
  assert.throws(() => analyseTradeRows(rows), /3,000 rows/i);
});
