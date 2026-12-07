/**
 * Caseweft Trade Engine v1.1
 * Deterministic calculations only. AI may explain these results but cannot alter them.
 */
const REQUIRED = ['period','distributor','sku','opening_stock','primary_sales','secondary_sales','closing_stock','scheme_claimed','scheme_approved'];
const norm = value => String(value ?? '').trim().toLowerCase().replace(/\\s+/g,' ');
const numeric = value => {
  if (value === null || value === undefined || String(value).trim() === '') return null;
  const parsed = Number(String(value).replace(/,/g,'').trim());
  return Number.isFinite(parsed) ? parsed : null;
};

export function parseTradeCsv(input) {
  if (typeof input !== 'string') throw new TypeError('CSV input must be text.');
  const records = [];
  let row = [], cell = '', state = 'field';
  const pushRecord = () => {
    row.push(cell);
    if (row.some(value => value.trim() !== '')) records.push(row);
    row = []; cell = '';
  };

  for (let i = 0; i < input.length; i += 1) {
    const char = input[i];
    if (state === 'quoted') {
      if (char === '"') {
        if (input[i + 1] === '"') { cell += '"'; i += 1; }
        else state = 'after-quote';
      } else cell += char;
      continue;
    }
    if (state === 'after-quote') {
      if (char === ',') { row.push(cell); cell = ''; state = 'field'; }
      else if (char === '\\n') { pushRecord(); state = 'field'; }
      else if (char === '\\r' && input[i + 1] === '\\n') { pushRecord(); i += 1; state = 'field'; }
      else if (char === ' ' || char === '\\t') { /* allow whitespace after a quoted field */ }
      else throw new Error('Unexpected character after a closing quote at character ' + (i + 1) + '.');
      continue;
    }
    if (char === '"') {
      if (cell.length !== 0) throw new Error('A quoted CSV field must start with a quote at character ' + (i + 1) + '.');
      state = 'quoted';
    } else if (char === ',') { row.push(cell); cell = ''; }
    else if (char === '\\n') pushRecord();
    else if (char === '\\r' && input[i + 1] === '\\n') { pushRecord(); i += 1; }
    else cell += char;
  }
  if (state === 'quoted') throw new Error('CSV contains an unclosed quoted field.');
  row.push(cell.replace(/\\r$/, ''));
  if (row.some(value => value.trim() !== '')) records.push(row);
  if (records.length < 2) throw new Error('CSV must contain a header and at least one data row.');

  const headers = records.shift().map(value => norm(value).replace(/[ -]+/g, '_'));
  if (headers.some(value => !value)) throw new Error('CSV contains an empty column heading.');
  if (new Set(headers).size !== headers.length) throw new Error('CSV contains duplicate column headings.');

  return records.map((values, index) => {
    if (values.length > headers.length && values.slice(headers.length).some(value => value.trim() !== '')) {
      throw new Error('CSV row ' + (index + 2) + ' has more values than the header.');
    }
    const item = { _source_row: index + 2 };
    headers.forEach((header, column) => { item[header] = String(values[column] ?? '').trim(); });
    return item;
  });
}

const nextEvidence = {
  MISSING_COMMERCIAL_KEY: 'Restore the period, distributor and SKU identifiers from the source export before matching this record.',
  DUPLICATE_PERIOD_KEY: 'Compare invoice or transaction identifiers. Confirm whether repeated keys are split lines or duplicate exports.',
  STOCK_ROLL_FORWARD: 'Check returns, transfers, stock adjustments, cut-off, units of measure and source extracts before any adjustment.',
  SCHEME_CLAIM_EXCEEDS_APPROVAL: 'Match the claim to the signed scheme circular, eligibility, period, approval and credit-note records.',
  SCHEME_APPROVAL_EXCEEDS_CLAIM: 'Check whether the difference reflects timing, an incomplete claim or unused approved entitlement.',
  SECONDARY_SALES_SPIKE: 'Compare opening stock, returns, prior-period purchases and reporting cut-off. Confirm unit alignment.',
  NEGATIVE_VALUE: 'Confirm whether the source uses credit notes, returns or reversal conventions.',
  MISSING_NUMERIC_VALUE: 'Correct missing or invalid source values before interpreting this comparison.'
};

export function analyseTradeRows(rows) {
  if (!Array.isArray(rows) || !rows.length) throw new Error('No data rows found.');
  if (rows.length > 3000) throw new Error('This workspace supports up to 3,000 rows per task.');
  const missing = REQUIRED.filter(key => !Object.hasOwn(rows[0], key));
  if (missing.length) throw new Error('Missing required columns: ' + missing.join(', '));

  const seen = new Set(), findings = [];
  for (let index = 0; index < rows.length; index += 1) {
    const row = rows[index], sourceRow = Number(row._source_row || index + 2);
    const period = norm(row.period), distributor = norm(row.distributor), sku = norm(row.sku);
    const hasCompleteKey = Boolean(period && distributor && sku);
    const key = JSON.stringify([period, distributor, sku]);
    const opening = numeric(row.opening_stock), primary = numeric(row.primary_sales), secondary = numeric(row.secondary_sales);
    const closing = numeric(row.closing_stock), claimed = numeric(row.scheme_claimed), approved = numeric(row.scheme_approved);
    const add = (code, severity, title, detail, variance = null) => findings.push({
      code, severity, title, detail, nextAction: nextEvidence[code], row: sourceRow,
      period: String(row.period ?? ''), distributor: String(row.distributor ?? ''), sku: String(row.sku ?? ''), variance
    });

    if (!hasCompleteKey) add('MISSING_COMMERCIAL_KEY', 'high', 'Missing commercial identifier', 'Period, distributor and SKU are required to establish source lineage.');
    if (hasCompleteKey && seen.has(key)) add('DUPLICATE_PERIOD_KEY', 'high', 'Repeated distributor / SKU / period key', 'This key occurs more than once in the supplied file. Confirm whether the records are duplicates or valid split lines.');
    if (hasCompleteKey) seen.add(key);

    if ([opening, primary, secondary, closing].every(value => value !== null)) {
      const expected = opening + primary - secondary, variance = closing - expected;
      if (Math.abs(variance) > 0.0001) add('STOCK_ROLL_FORWARD', 'high', 'Stock roll-forward does not balance', 'Expected closing stock ' + expected + '; supplied closing stock ' + closing + '. Difference: ' + variance + '.', variance);
    }
    if (claimed !== null && approved !== null && claimed > approved) add('SCHEME_CLAIM_EXCEEDS_APPROVAL', 'medium', 'Claim exceeds approved scheme value', 'Claimed ' + claimed + '; approved ' + approved + '. Difference: ' + (claimed - approved) + '.', claimed - approved);
    if (claimed !== null && approved !== null && approved > claimed) add('SCHEME_APPROVAL_EXCEEDS_CLAIM', 'low', 'Approved value exceeds claim', 'Approved ' + approved + '; claimed ' + claimed + '. Difference: ' + (approved - claimed) + '.', approved - claimed);
    if (primary !== null && secondary !== null && primary > 0 && secondary > primary * 1.5) add('SECONDARY_SALES_SPIKE', 'medium', 'Secondary sales exceed primary sales materially', 'Secondary sales are more than 1.5 times primary sales. Timing, inventory or reporting may explain the difference.');
    if ([opening, primary, secondary, closing, claimed, approved].some(value => value !== null && value < 0)) add('NEGATIVE_VALUE', 'high', 'Negative numeric value', 'At least one quantity or claim value is negative.');
    if ([opening, primary, secondary, closing, claimed, approved].some(value => value === null)) add('MISSING_NUMERIC_VALUE', 'low', 'Missing or invalid numeric field', 'One or more required numeric fields are blank or non-numeric.');
  }

  const totals = { rows: rows.length, findings: findings.length, high: findings.filter(f => f.severity === 'high').length, medium: findings.filter(f => f.severity === 'medium').length, low: findings.filter(f => f.severity === 'low').length };
  return {
    engine: { name: 'Caseweft Trade Engine', version: '1.1.0', mode: 'deterministic', checks: 8 },
    totals, findings,
    checksRun: ['Required-field and source-key validation','Duplicate distributor/SKU/period detection','Stock roll-forward reconciliation','Claimed-versus-approved scheme comparison','Primary/secondary sales anomaly screening','Negative-value screening','Missing-value screening','Source-row lineage preservation'],
    methodology: 'Deterministic screening over supplied rows. Findings are review signals, not proof of loss, misconduct or fraud. Period cut-off, returns, units, approvals and source mappings require human verification.',
    limitations: ['This is not an accounting conclusion or an ERP/DMS system of record.','A variance is not proof of loss, misconduct or fraud.','Human finance approval is required before any adjustment or settlement.']
  };
}
export { REQUIRED as TRADE_REQUIRED_FIELDS };
