/**
 * Caseweft AR Recovery Engine v1.0.0
 * Deterministic screening and case preparation for retailer/distributor deductions.
 * Findings are review signals, never proof of entitlement or guaranteed recovery.
 */
const REQUIRED = ['customer','deduction_id','deduction_date','invoice_number','reason_code','deduction_amount','currency'];
const OPTIONAL = ['invoice_amount','paid_amount','invoice_date','remittance_reference','shipment_reference','po_reference','claim_reference','notes'];
const text = v => String(v ?? '').trim();
const norm = v => text(v).toLowerCase().replace(/\s+/g,' ');
function amount(v) {
  if (v === null || v === undefined || text(v) === '') return null;
  const s = text(v).replace(/,/g,'');
  if (!/^-?\d+(?:\.\d{1,2})?$/.test(s)) return null;
  const n = Number(s);
  return Number.isFinite(n) ? Math.round(n * 100) / 100 : null;
}
export function parseArCsv(input) {
  if (typeof input !== 'string') throw new Error('CSV input must be text.');
  const records=[]; let row=[],cell='',quoted=false;
  for(let i=0;i<input.length;i++){
    const c=input[i];
    if(quoted){if(c==='"'&&input[i+1]==='"'){cell+='"';i++;}else if(c==='"')quoted=false;else cell+=c;}
    else if(c==='"'){if(cell.length)throw new Error('CSV contains a quote inside an unquoted field.');quoted=true;}
    else if(c===','){row.push(cell);cell='';}
    else if(c==='\n'){row.push(cell.replace(/\r$/,''));if(row.some(v=>v.trim()))records.push(row);row=[];cell='';}
    else cell+=c;
  }
  if(quoted)throw new Error('CSV contains an unclosed quoted field.');
  row.push(cell.replace(/\r$/,''));if(row.some(v=>v.trim()))records.push(row);
  if(records.length<2)throw new Error('CSV needs a header and at least one deduction row.');
  const headers=records.shift().map(v=>norm(v).replace(/[ -]+/g,'_'));
  if(headers.some(v=>!v)||new Set(headers).size!==headers.length)throw new Error('CSV headers must be non-empty and unique.');
  const missing=REQUIRED.filter(k=>!headers.includes(k));
  if(missing.length)throw new Error('Missing required columns: '+missing.join(', '));
  return records.map((values,i)=>{if(values.length>headers.length)throw new Error('CSV row '+(i+2)+' has more fields than the header.');const r={_source_row:i+2};headers.forEach((h,j)=>r[h]=text(values[j]));return r;});
}
const evidenceByReason = {
  shortage:['Proof of delivery / signed POD','Pick-and-pack record','Shipment manifest','Retailer receiving record'],
  damage:['POD with condition notes','Carrier claim or damage report','Photographs / inspection record'],
  pricing:['Purchase order','Accepted price list / contract','Invoice line detail'],
  promotion:['Signed promotion agreement','Approved promotion dates and rates','Retailer claim calculation'],
  compliance:['Retailer compliance rule in force','Shipment / appointment record','Evidence of the alleged non-compliance'],
  unknown:['Retailer deduction code definition','Original remittance advice','Underlying invoice and correspondence']
};
function reasonGroup(value){
  const s=norm(value);
  if(/short|quantity|missing|not.?received/.test(s))return 'shortage';
  if(/damag|defect|broken/.test(s))return 'damage';
  if(/price|cost|rate/.test(s))return 'pricing';
  if(/promo|allowance|marketing|rebate/.test(s))return 'promotion';
  if(/compliance|late|label|appointment|routing/.test(s))return 'compliance';
  return 'unknown';
}
export function analyseArRows(rows){
  if(!Array.isArray(rows)||!rows.length)throw new Error('No deduction rows found.');
  if(rows.length>3000)throw new Error('This workspace supports up to 3,000 rows per task.');
  const missing=REQUIRED.filter(k=>!Object.hasOwn(rows[0],k));
  if(missing.length)throw new Error('Missing required columns: '+missing.join(', '));
  const seen=new Set(),findings=[],cases=[];
  const add=(r,code,severity,title,detail,nextAction)=>findings.push({row:Number(r._source_row||0),deductionId:text(r.deduction_id),customer:text(r.customer),invoice:text(r.invoice_number),code,severity,title,detail,nextAction});
  for(const r of rows){
    const id=norm(r.deduction_id),currency=text(r.currency).toUpperCase(),deduct=amount(r.deduction_amount);
    const invoiceAmount=amount(r.invoice_amount),paid=amount(r.paid_amount),group=reasonGroup(r.reason_code);
    const missingEvidence=(evidenceByReason[group]||evidenceByReason.unknown).filter(item=>{
      const fieldMap={'Proof of delivery / signed POD':r.shipment_reference,'Pick-and-pack record':r.shipment_reference,'Shipment manifest':r.shipment_reference,'Retailer receiving record':r.shipment_reference,'Purchase order':r.po_reference,'Accepted price list / contract':r.po_reference,'Invoice line detail':r.invoice_number,'Original remittance advice':r.remittance_reference};
      return !text(fieldMap[item] || (item.includes('invoice')?r.invoice_number:item.includes('promotion')?r.claim_reference:''));
    });
    if(!id)add(r,'MISSING_DEDUCTION_ID','high','Deduction identifier missing','A stable retailer claim or deduction ID is required to prevent duplicate case handling.','Obtain the original remittance line or retailer claim reference.');
    else if(seen.has(id))add(r,'POSSIBLE_DUPLICATE_DEDUCTION','high','Repeated deduction identifier','This deduction ID appears more than once in the supplied file. It may be a duplicate export or a valid split line.','Compare original remittance line IDs, amounts and invoice allocations before combining or disputing.');
    seen.add(id);
    if(!text(r.customer)||!text(r.invoice_number)||!text(r.deduction_date))add(r,'INCOMPLETE_CASE_IDENTITY','medium','Case identity is incomplete','Customer, deduction date and invoice reference are needed for reliable case linkage.','Obtain the original remittance advice and invoice reference.');
    if(deduct===null||deduct<=0)add(r,'INVALID_DEDUCTION_AMOUNT','high','Deduction amount is missing or invalid','The deduction amount must be a positive numeric value.','Verify the amount and currency against the original remittance.');
    if(!/^[A-Z]{3}$/.test(currency))add(r,'INVALID_CURRENCY','high','Currency code is invalid','Use a three-letter ISO currency code.','Confirm the transaction currency from the source ledger.');
    if(invoiceAmount!==null&&paid!==null&&deduct!==null&&invoiceAmount>=0&&paid>=0&&deduct>=0&&paid+deduct>invoiceAmount+0.01)add(r,'AMOUNT_RECONCILIATION_REVIEW','medium','Paid plus deduction exceeds invoice amount','Paid amount plus deduction exceeds the stated invoice amount. Credit notes, split payments, tax or allocation differences may explain this.','Reconcile invoice lines, credit notes, cash application and remittance allocations.');
    if(!text(r.reason_code))add(r,'MISSING_REASON_CODE','medium','Retailer reason code missing','The deduction cannot be routed to a reason-specific evidence checklist.','Obtain the retailer deduction code and its current definition.');
    if(missingEvidence.length)add(r,'EVIDENCE_GAP','medium','Supporting evidence references are incomplete','Potentially relevant evidence is not referenced in this row: '+missingEvidence.join('; ')+'.','Collect the listed records before assessing whether the deduction is disputable.');
    const priority=(deduct!==null&&deduct>=1000?3:deduct!==null&&deduct>=250?2:1)+(missingEvidence.length===0?1:0);
    cases.push({caseId:'CW-'+String(cases.length+1).padStart(5,'0'),sourceRow:Number(r._source_row||0),customer:text(r.customer),deductionId:text(r.deduction_id),deductionDate:text(r.deduction_date),invoiceNumber:text(r.invoice_number),reasonCode:text(r.reason_code),reasonGroup:group,deductionAmount:deduct,currency,invoiceAmount,paidAmount:paid,remittanceReference:text(r.remittance_reference),shipmentReference:text(r.shipment_reference),poReference:text(r.po_reference),claimReference:text(r.claim_reference),evidenceChecklist:evidenceByReason[group]||evidenceByReason.unknown,priorityScore:priority,status:'needs_human_review'});
  }
  const valid=cases.filter(c=>c.deductionAmount!==null&&c.deductionAmount>0&&/^[A-Z]{3}$/.test(c.currency));
  const byCurrency={};for(const c of valid)byCurrency[c.currency]=(byCurrency[c.currency]||0)+c.deductionAmount;
  Object.keys(byCurrency).forEach(k=>byCurrency[k]=Math.round(byCurrency[k]*100)/100);
  return {engine:{name:'Caseweft AR Recovery Engine',version:'1.0.0',mode:'deterministic',checks:7},totals:{rows:rows.length,cases:cases.length,findings:findings.length,high:findings.filter(f=>f.severity==='high').length,medium:findings.filter(f=>f.severity==='medium').length,validAmountByCurrency:byCurrency},cases,findings,checksRun:['Required schema and source-lineage validation','Repeated deduction ID screening','Case identity completeness','Deduction amount and currency validation','Invoice / payment / deduction arithmetic screening','Retailer reason-code classification','Reason-specific evidence checklist generation'],methodology:'Deterministic screening of customer-supplied deduction records. The engine does not determine contractual entitlement, prove a retailer error, predict recovery, contact retailers, submit disputes or post accounting entries. Human finance review against original contracts, invoices, remittances, delivery records, credit notes and retailer rules is mandatory.',limitations:['A flagged deduction is not necessarily invalid or recoverable.','Missing evidence references do not prove that evidence does not exist.','Amounts are grouped by currency and are never added across currencies.','No external retailer portal, ERP or accounting system is contacted.','A human reviewer must approve every dispute and financial action.']};
}
export const AR_REQUIRED_FIELDS=REQUIRED;
