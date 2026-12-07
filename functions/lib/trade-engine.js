/**
 * Caseweft Trade Engine v2 — deterministic reconciliation; AI cannot alter calculations.
 */
const REQUIRED=['period','distributor','sku','opening_stock','primary_sales','secondary_sales','closing_stock','scheme_claimed','scheme_approved'];
const norm=v=>String(v??'').trim().toLowerCase().replace(/\s+/g,' ');
const numeric=v=>{if(v===null||v===undefined||String(v).trim()==='')return null;const s=String(v).trim();if(!/^-?(?:\d+|\d{1,3}(?:,\d{3})+)(?:\.\d+)?$/.test(s))return null;const n=Number(s.replace(/,/g,''));return Number.isFinite(n)?n:null;};
const periodIndex=v=>{const m=/^(\d{4})-(\d{2})(?:-\d{2})?$/.exec(String(v??'').trim());if(!m)return null;const y=Number(m[1]),mo=Number(m[2]);return mo>=1&&mo<=12?y*12+mo-1:null;};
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
      else if (char === '\n') { pushRecord(); state = 'field'; }
      else if (char === '\r' && input[i + 1] === '\n') { pushRecord(); i += 1; state = 'field'; }
      else if (char === ' ' || char === '\t') { /* allow whitespace after a quoted field */ }
      else throw new Error('Unexpected character after a closing quote at character ' + (i + 1) + '.');
      continue;
    }
    if (char === '"') {
      if (cell.length !== 0) throw new Error('A quoted CSV field must start with a quote at character ' + (i + 1) + '.');
      state = 'quoted';
    } else if (char === ',') { row.push(cell); cell = ''; }
    else if (char === '\n') pushRecord();
    else if (char === '\r' && input[i + 1] === '\n') { pushRecord(); i += 1; }
    else cell += char;
  }
  if (state === 'quoted') throw new Error('CSV contains an unclosed quoted field.');
  row.push(cell.replace(/\r$/, ''));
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

const nextEvidence={
 DUPLICATE_PERIOD_KEY:'Compare invoice or transaction identifiers. Confirm whether repeated keys are split lines or duplicate exports.',
 STOCK_ROLL_FORWARD:'Check returns, transfers, stock adjustments, cut-off, units of measure and source extracts before any adjustment.',
 PERIOD_OPENING_MISMATCH:'Compare prior-period closing stock with current-period opening stock. Check cut-off, transfers, returns and stock adjustments.',
 SECONDARY_SALES_EXCEED_AVAILABLE_STOCK:'Check opening inventory, primary receipts, returns, transfers and unit mappings. Do not assume the reported sales are invalid.',
 SCHEME_CLAIM_EXCEEDS_APPROVAL:'Match the claim to the signed scheme circular, eligibility, period, approval and credit-note records.',
 SCHEME_APPROVAL_EXCEEDS_CLAIM:'Check whether the difference reflects timing, an incomplete claim or unused approved entitlement.',
 SECONDARY_SALES_SPIKE:'Compare opening stock, returns, prior-period purchases and reporting cut-off. Confirm unit alignment.',
 NEGATIVE_VALUE:'Confirm whether the source uses credit notes, returns or reversal conventions.',
 MISSING_NUMERIC_VALUE:'Correct missing or invalid source values before interpreting this comparison.'
};
export function analyseTradeRows(rows){
 if(!Array.isArray(rows)||!rows.length)throw new Error('No data rows found.');
 if(rows.length>3000)throw new Error('This workspace supports up to 3,000 rows per task.');
 const missing=REQUIRED.filter(k=>!Object.hasOwn(rows[0],k));if(missing.length)throw new Error('Missing required columns: '+missing.join(', '));
 const seen=new Set(),duplicates=new Set(),findings=[],chains=new Map();
 const add=(r,code,severity,title,detail,variance=null)=>findings.push({code,severity,title,detail,nextAction:nextEvidence[code],row:Number(r._source_row||0),period:String(r.period??''),distributor:String(r.distributor??''),sku:String(r.sku??''),variance});
 for(const row of rows){
  const key=[row.period,row.distributor,row.sku].map(norm).join('|');
  const opening=numeric(row.opening_stock),primary=numeric(row.primary_sales),secondary=numeric(row.secondary_sales),closing=numeric(row.closing_stock),claimed=numeric(row.scheme_claimed),approved=numeric(row.scheme_approved);
  if(!norm(row.period)||!norm(row.distributor)||!norm(row.sku))add(row,'MISSING_NUMERIC_VALUE','low','Missing commercial key','Period, distributor and SKU are required to establish source lineage.');
  if(seen.has(key)){duplicates.add(key);add(row,'DUPLICATE_PERIOD_KEY','high','Repeated distributor / SKU / period key','This key occurs more than once. Confirm whether records are duplicates or valid split lines.');}seen.add(key);
  if([opening,primary,secondary,closing].every(v=>v!==null)){
   const expected=opening+primary-secondary,variance=closing-expected;
   if(Math.abs(variance)>0.0001)add(row,'STOCK_ROLL_FORWARD','high','Stock roll-forward does not balance','Expected closing stock '+expected+'; supplied closing stock '+closing+'. Difference: '+variance+'.',variance);
   if(secondary>opening+primary+0.0001)add(row,'SECONDARY_SALES_EXCEED_AVAILABLE_STOCK','high','Secondary sales exceed recorded available stock','Reported secondary sales exceed opening stock plus primary sales by '+(secondary-opening-primary)+'. Check missing receipts, returns, transfers and units.',secondary-opening-primary);
  }
  if(claimed!==null&&approved!==null&&claimed>approved)add(row,'SCHEME_CLAIM_EXCEEDS_APPROVAL','medium','Claim exceeds approved scheme value','Claimed '+claimed+'; approved '+approved+'. Difference: '+(claimed-approved)+'.',claimed-approved);
  if(claimed!==null&&approved!==null&&approved>claimed)add(row,'SCHEME_APPROVAL_EXCEEDS_CLAIM','low','Approved value exceeds claim','Approved '+approved+'; claimed '+claimed+'. Difference: '+(approved-claimed)+'.',approved-claimed);
  if(primary!==null&&secondary!==null&&primary>0&&secondary>primary*1.5)add(row,'SECONDARY_SALES_SPIKE','medium','Secondary sales exceed primary sales materially','Secondary sales are more than 1.5 times primary sales. Timing, inventory or reporting may explain the difference.');
  if([opening,primary,secondary,closing,claimed,approved].some(v=>v!==null&&v<0))add(row,'NEGATIVE_VALUE','high','Negative numeric value','At least one quantity or claim value is negative.');
  if([opening,primary,secondary,closing,claimed,approved].some(v=>v===null))add(row,'MISSING_NUMERIC_VALUE','low','Missing or invalid numeric field','One or more required numeric fields are blank or malformed.');
  const p=periodIndex(row.period);if(p!==null){const k=[norm(row.distributor),norm(row.sku)].join('|'),list=chains.get(k)||[];list.push({row,period:p,opening,closing,key});chains.set(k,list);}
 }
 let continuityChecks=0;
 for(const entries of chains.values()){entries.sort((a,b)=>a.period-b.period);for(let i=1;i<entries.length;i++){const prev=entries[i-1],cur=entries[i];if(cur.period!==prev.period+1||duplicates.has(prev.key)||duplicates.has(cur.key)||prev.closing===null||cur.opening===null)continue;continuityChecks++;const variance=cur.opening-prev.closing;if(Math.abs(variance)>0.0001)add(cur.row,'PERIOD_OPENING_MISMATCH','medium','Opening stock differs from prior-period closing stock','Prior-period closing stock was '+prev.closing+'; current-period opening stock is '+cur.opening+'. Difference: '+variance+'.',variance);}}
 const totals={rows:rows.length,findings:findings.length,high:findings.filter(f=>f.severity==='high').length,medium:findings.filter(f=>f.severity==='medium').length,low:findings.filter(f=>f.severity==='low').length};
 return {engine:{name:'Caseweft Trade Engine',version:'2.0.0',mode:'deterministic',checks:9},totals,findings,continuityChecks,checksRun:['Required-field and source-key validation','Duplicate distributor/SKU/period detection','Stock roll-forward reconciliation','Available-stock plausibility check','Cross-period opening/closing continuity','Claimed-versus-approved scheme comparison','Primary/secondary sales anomaly screening','Negative-value screening','Missing or malformed numeric-value screening'],methodology:'Deterministic screening over supplied rows. Findings are review signals, not proof of loss, misconduct or fraud. Period cut-off, returns, units, approvals and source mappings require human verification. Cross-period checks run only for adjacent YYYY-MM or YYYY-MM-DD periods with unique keys.',limitations:['This is not an accounting conclusion or an ERP/DMS system of record.','A variance is not proof of loss, misconduct or fraud.','Human finance approval is required before any adjustment or settlement.']};
}
export {REQUIRED as TRADE_REQUIRED_FIELDS};
