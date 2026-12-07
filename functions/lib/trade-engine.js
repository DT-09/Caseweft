/**
 * Caseweft Trade Engine v1
 * Deterministic calculations only. AI may explain these results but cannot alter them.
 */
const REQUIRED = ['period','distributor','sku','opening_stock','primary_sales','secondary_sales','closing_stock','scheme_claimed','scheme_approved'];
const norm = value => String(value ?? '').trim().toLowerCase().replace(/\s+/g,' ');
const numeric = value => {
  if (value === null || value === undefined || String(value).trim() === '') return null;
  const parsed = Number(String(value).replace(/,/g,'').trim());
  return Number.isFinite(parsed) ? parsed : null;
};
export function parseTradeCsv(input) {
  const records=[]; let row=[],cell='',quoted=false;
  for(let i=0;i<input.length;i++){
    const char=input[i];
    if(quoted){
      if(char==='"' && input[i+1]==='"'){cell+='"';i++;}
      else if(char==='"') quoted=false;
      else cell+=char;
    } else if(char==='"') quoted=true;
    else if(char===','){row.push(cell);cell='';}
    else if(char==='\n'){row.push(cell.replace(/\r$/,''));if(row.some(v=>v.trim()))records.push(row);row=[];cell='';}
    else cell+=char;
  }
  if(quoted) throw new Error('CSV contains an unclosed quoted field.');
  row.push(cell.replace(/\r$/,''));if(row.some(v=>v.trim()))records.push(row);
  if(records.length<2) throw new Error('CSV needs a header and at least one data row.');
  const headers=records.shift().map(v=>norm(v).replace(/[ -]+/g,'_'));
  if(headers.some(v=>!v)||new Set(headers).size!==headers.length) throw new Error('CSV headers must be non-empty and unique.');
  return records.map((values,index)=>{
    const item={_source_row:index+2};
    headers.forEach((header,column)=>item[header]=String(values[column]??'').trim());
    return item;
  });
}
const nextEvidence = {
  DUPLICATE_PERIOD_KEY:'Compare invoice or transaction identifiers. Confirm whether repeated keys are split lines or duplicate exports.',
  STOCK_ROLL_FORWARD:'Check returns, transfers, stock adjustments, cut-off, units of measure and source extracts before any adjustment.',
  SCHEME_CLAIM_EXCEEDS_APPROVAL:'Match the claim to the signed scheme circular, eligibility, period, approval and credit-note records.',
  SCHEME_APPROVAL_EXCEEDS_CLAIM:'Check whether the difference reflects timing, an incomplete claim or unused approved entitlement.',
  SECONDARY_SALES_SPIKE:'Compare opening stock, returns, prior-period purchases and reporting cut-off. Confirm unit alignment.',
  NEGATIVE_VALUE:'Confirm whether the source uses credit notes, returns or reversal conventions.',
  MISSING_NUMERIC_VALUE:'Correct missing or invalid source values before interpreting this comparison.'
};
export function analyseTradeRows(rows) {
  if(!Array.isArray(rows)||!rows.length) throw new Error('No data rows found.');
  if(rows.length>3000) throw new Error('This workspace supports up to 3,000 rows per task.');
  const missing=REQUIRED.filter(key=>!Object.hasOwn(rows[0],key));
  if(missing.length) throw new Error('Missing required columns: '+missing.join(', '));
  const seen=new Set(),findings=[];
  for(let index=0;index<rows.length;index++){
    const row=rows[index],sourceRow=Number(row._source_row||index+2);
    const key=[row.period,row.distributor,row.sku].map(norm).join('|');
    const opening=numeric(row.opening_stock),primary=numeric(row.primary_sales),secondary=numeric(row.secondary_sales);
    const closing=numeric(row.closing_stock),claimed=numeric(row.scheme_claimed),approved=numeric(row.scheme_approved);
    const add=(code,severity,title,detail,variance=null)=>findings.push({
      code,severity,title,detail,nextAction:nextEvidence[code],row:sourceRow,
      period:String(row.period??''),distributor:String(row.distributor??''),sku:String(row.sku??''),variance
    });
    if(!norm(row.period)||!norm(row.distributor)||!norm(row.sku)) add('MISSING_NUMERIC_VALUE','low','Missing commercial key','Period, distributor and SKU are required to establish source lineage.');
    if(seen.has(key)) add('DUPLICATE_PERIOD_KEY','high','Repeated distributor / SKU / period key','This key occurs more than once in the supplied file. Confirm whether the records are duplicates or valid split lines.');
    seen.add(key);
    if([opening,primary,secondary,closing].every(v=>v!==null)){
      const expected=opening+primary-secondary,variance=closing-expected;
      if(Math.abs(variance)>0.0001) add('STOCK_ROLL_FORWARD','high','Stock roll-forward does not balance','Expected closing stock '+expected+'; supplied closing stock '+closing+'. Difference: '+variance+'.',variance);
    }
    if(claimed!==null&&approved!==null&&claimed>approved) add('SCHEME_CLAIM_EXCEEDS_APPROVAL','medium','Claim exceeds approved scheme value','Claimed '+claimed+'; approved '+approved+'. Difference: '+(claimed-approved)+'.',claimed-approved);
    if(claimed!==null&&approved!==null&&approved>claimed) add('SCHEME_APPROVAL_EXCEEDS_CLAIM','low','Approved value exceeds claim','Approved '+approved+'; claimed '+claimed+'. Difference: '+(approved-claimed)+'.',approved-claimed);
    if(primary!==null&&secondary!==null&&primary>0&&secondary>primary*1.5) add('SECONDARY_SALES_SPIKE','medium','Secondary sales exceed primary sales materially','Secondary sales are more than 1.5 times primary sales. Timing, inventory or reporting may explain the difference.');
    if([opening,primary,secondary,closing,claimed,approved].some(v=>v!==null&&v<0)) add('NEGATIVE_VALUE','high','Negative numeric value','At least one quantity or claim value is negative.');
    if([opening,primary,secondary,closing,claimed,approved].some(v=>v===null)) add('MISSING_NUMERIC_VALUE','low','Missing or invalid numeric field','One or more required numeric fields are blank or non-numeric.');
  }
  const totals={rows:rows.length,findings:findings.length,high:findings.filter(f=>f.severity==='high').length,medium:findings.filter(f=>f.severity==='medium').length,low:findings.filter(f=>f.severity==='low').length};
  return {
    engine:{name:'Caseweft Trade Engine',version:'1.0.0',mode:'deterministic',checks:7},
    totals,findings,
    checksRun:['Required-field and source-key validation','Duplicate distributor/SKU/period detection','Stock roll-forward reconciliation','Claimed-versus-approved scheme comparison','Primary/secondary sales anomaly screening','Negative-value screening','Missing-value screening'],
    methodology:'Deterministic screening over supplied rows. Findings are review signals, not proof of loss, misconduct or fraud. Period cut-off, returns, units, approvals and source mappings require human verification.',
    limitations:['This is not an accounting conclusion or an ERP/DMS system of record.','A variance is not proof of loss, misconduct or fraud.','Human finance approval is required before any adjustment or settlement.']
  };
}
export { REQUIRED as TRADE_REQUIRED_FIELDS };
