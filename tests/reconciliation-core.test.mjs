import test from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const { MAX_ROWS, csvParse, reconcile } = require('../reconciliation-core.js');

const invoice = (overrides = {}) => ({
  _row: 2,
  invoice_number: 'INV-1',
  supplier: 'Northstar Components',
  po_number: 'PO-1',
  sku: 'BRG-440',
  quantity: '10',
  unit_price: '18.50',
  currency: 'USD',
  ...overrides
});

const po = (overrides = {}) => ({
  _row: 2,
  po_number: 'PO-1',
  supplier: 'Northstar Components',
  sku: 'BRG-440',
  quantity: '10',
  unit_price: '18.50',
  currency: 'USD',
  ...overrides
});

const receipt = (overrides = {}) => ({
  _row: 2,
  po_number: 'PO-1',
  supplier: 'Northstar Components',
  sku: 'BRG-440',
  received_quantity: '10',
  ...overrides
});

const codes = (findings) => findings.map((finding) => finding.code);

test('CSV parser preserves quoted commas, escaped quotes and embedded newlines', () => {
  const rows = csvParse('name,notes\r\nAcme,"First line, then ""quoted"" text\nsecond line"\r\n');
  assert.equal(rows.length, 1);
  assert.equal(rows[0].name, 'Acme');
  assert.equal(rows[0].notes, 'First line, then "quoted" text\nsecond line');
  assert.equal(rows[0]._row, 2);
});

test('CSV parser normalizes headers and skips blank records', () => {
  const rows = csvParse('Invoice Number, Unit Price\r\n\r\nINV-1, 10.25\r\n');
  assert.deepEqual(rows, [{ _row: 2, invoice_number: 'INV-1', unit_price: '10.25' }]);
});

test('CSV parser rejects unclosed quoted fields', () => {
  assert.throws(() => csvParse('a,b\n1,"unfinished'), /unclosed quoted field/);
});

test('CSV parser rejects quotes embedded in unquoted fields', () => {
  assert.throws(() => csvParse('a,b\n1,ab"cd'), /must start with a quote/);
});

test('CSV parser rejects data after a closing quote', () => {
  assert.throws(() => csvParse('a,b\n1,"ok"x'), /after a closing quote/);
});

test('CSV parser rejects empty and duplicate normalized headings', () => {
  assert.throws(() => csvParse('a,,c\n1,2,3'), /empty column heading/);
  assert.throws(() => csvParse('Invoice Number,invoice   number\n1,1'), /duplicate column headings/);
});

test('CSV parser rejects values beyond the declared header', () => {
  assert.throws(() => csvParse('a,b\n1,2,3'), /more values than the header/);
});

test('reconciliation returns no findings for a fully matching line', () => {
  assert.deepEqual(reconcile([invoice()], [po()], [receipt()]), []);
});

test('reconciliation flags supplier, ordered-quantity and price differences', () => {
  const findings = reconcile(
    [invoice({ supplier: 'Other Supplier', quantity: '12', unit_price: '19.00' })],
    [po()],
    []
  );
  assert.deepEqual(codes(findings), ['SUPPLIER_MISMATCH', 'QTY_OVER_ORDERED', 'PRICE_VARIANCE']);
  assert.equal(findings[1].row, 2);
  assert.match(findings[1].evidence, /Invoice quantity 12; ordered quantity 10/);
});

test('currency mismatch and missing currency withhold monetary comparison', () => {
  const mismatch = reconcile([invoice({ unit_price: '999', currency: 'EUR' })], [po()], []);
  assert.ok(codes(mismatch).includes('CURRENCY_MISMATCH'));
  assert.ok(!codes(mismatch).includes('PRICE_VARIANCE'));

  const missing = reconcile([invoice({ unit_price: '999', currency: '' })], [po()], []);
  assert.ok(codes(missing).includes('CURRENCY_MISSING'));
  assert.ok(!codes(missing).includes('PRICE_VARIANCE'));
});

test('duplicate invoice lines and ambiguous PO matches are flagged', () => {
  const findings = reconcile(
    [invoice(), invoice({ _row: 3 })],
    [po(), po({ _row: 3, unit_price: '20.00' })],
    []
  );
  assert.equal(codes(findings).filter((code) => code === 'AMBIGUOUS_PO').length, 2);
  assert.ok(codes(findings).includes('POSSIBLE_DUPLICATE'));
  assert.ok(!codes(findings).includes('PRICE_VARIANCE'));
});

test('receipt quantities are aggregated before comparison', () => {
  const findings = reconcile(
    [invoice({ quantity: '9' })],
    [po({ quantity: '12' })],
    [receipt({ received_quantity: '4' }), receipt({ _row: 3, received_quantity: '3' })]
  );
  assert.ok(codes(findings).includes('QTY_OVER_RECEIVED'));
  assert.match(findings.find((finding) => finding.code === 'QTY_OVER_RECEIVED').evidence, /recorded received quantity 7/);
});

test('unreadable receipt quantities are not silently treated as zero', () => {
  const findings = reconcile([invoice()], [po()], [receipt({ received_quantity: 'not-a-number' })]);
  assert.ok(codes(findings).includes('RECEIPT_UNREADABLE'));
  assert.ok(!codes(findings).includes('QTY_OVER_RECEIVED'));
});

test('unreadable invoice and PO amounts remain review findings', () => {
  const findings = reconcile(
    [invoice({ quantity: 'unknown', unit_price: 'unknown' })],
    [po()],
    []
  );
  assert.ok(codes(findings).includes('QUANTITY_UNREADABLE'));
  assert.ok(codes(findings).includes('PRICE_UNREADABLE'));
});

test('reconciliation requires columns and enforces the row limit', () => {
  assert.throws(() => reconcile([{ invoice_number: 'INV-1' }], [po()], []), /missing columns/);
  const tooMany = Array.from({ length: MAX_ROWS + 1 }, () => ({}));
  assert.throws(() => reconcile(tooMany, [], []), /Maximum 50,000 rows per file/);
});

test('indexed reconciliation handles 10,000 unique invoice lines', () => {
  const count = 10000;
  const invoices = [];
  const purchaseOrders = [];
  for (let i = 0; i < count; i += 1) {
    const sku = 'SKU-' + i;
    invoices.push(invoice({ invoice_number: 'INV-' + i, sku, _row: i + 2 }));
    purchaseOrders.push(po({ sku, _row: i + 2 }));
  }
  assert.deepEqual(reconcile(invoices, purchaseOrders, []), []);
});
