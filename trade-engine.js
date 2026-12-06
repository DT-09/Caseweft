/* Caseweft Trade Intelligence — deterministic, evidence-first reconciliation.
   This engine never writes to source systems and never labels a variance as fraud. */
(function (root) {
  'use strict';
  const REQUIRED = ['period','distributor','sku','opening_stock','primary_sales','secondary_sales','closing_stock','scheme_claimed','scheme_approved'];
  const norm = v => String(v ?? '').trim().toLowerCase().replace(/\\s+/g, ' ');
  const number = v => {
    if (v === null || v === undefined || String(v).trim() === '') return null;
    const n = Number(String(v).replace(/,/g, '').trim());
    return Number.isFinite(n) ? n : null;
  };
  function parseCSV(input) {
    const rows=[]; let row=[], cell='', quoted=false;
    for(let i=0;i<input.length;i++){
      const c=input[i];
      if(quoted){ if(c==='"' && input[i+1]==='"'){cell+='"';i++;} else if(c==='"') quoted=false; else cell+=c; }
      else if(c==='"') quoted=true;
      else if(c===','){row.push(cell);cell='';}
      else if(c==='\\n'){row.push(cell.replace(/\\r$/,''));if(row.some(v=>v.trim()))rows.push(row);row=[];cell='';}
      else cell+=c;
    }
    if(quoted) throw new Error('CSV has an unclosed quoted field.');
    row.push(cell.replace(/\\r$/,'')); if(row.some(v=>v.trim())) rows.push(row);
    if(rows.length<2) throw new Error('CSV needs a header and at least one data row.');
    const headers=rows.shift().map(v=>norm(v).replace(/[ -]+/g,'_'));
    if(headers.some(v=>!v) || new Set(headers).size!==headers.length) throw new Error('CSV headers must be non-empty and unique.');
    return rows.map((values,i)=>{const item={_row:i+2};headers.forEach((h,j)=>item[h]=String(values[j]??'').trim());return item;});
  }
  const action = {
    STOCK_ROLL_FORWARD:'Check dispatch postings, returns, transfers and stock-count adjustments for this distributor, SKU and period.',
    SCHEME_CLAIM_EXCEEDS_APPROVAL:'Match the claim to the signed scheme circular, eligibility rules, period and approved rate before settlement.',
    SCHEME_APPROVAL_EXCEEDS_CLAIM:'Confirm whether the difference is timing, an incomplete claim or an unused approved entitlement.',
    PRIMARY_SECONDARY_GAP:'Check period cut-off, distributor receipts, sell-in timing and secondary-sales reporting completeness.',
    DUPLICATE_PERIOD_KEY:'Inspect repeated distributor, SKU and period rows; confirm whether they are split transactions or duplicate exports.',
    INCOMPLETE_RECORD:'Correct missing identifiers or numeric fields in the source export before relying on this comparison.',
    NEGATIVE_STOCK:'Check opening stock, returns, stock adjustments and period alignment against the distributor ledger.'
  };
  function analyse(records) {
    if(!Array.isArray(records) || !records.length) throw new Error('No data rows found.');
    if(records.length>50000) throw new Error('Maximum 50,000 rows per file.');
    const missing=REQUIRED.filter(k=>!(k in records[0]));
    if(missing.length) throw new Error('Missing required columns: '+missing.join(', '));
    const seen=new Set(), findings=[];
    let totals={rows:records.length,stockVariance:0,schemeVariance:0,primary:0,secondary:0,claimed:0,approved:0};
    for(const r of records){
      const id=[norm(r.period),norm(r.distributor),norm(r.sku)].join('|');
      const issues=[];
      const vals=['opening_stock','primary_sales','secondary_sales','closing_stock','scheme_claimed','scheme_approved'].map(k=>number(r[k]));
      const [opening,primary,secondary,closing,claimed,approved]=vals;
      if(!norm(r.period)||!norm(r.distributor)||!norm(r.sku)||vals.some(v=>v===null)) issues.push({code:'INCOMPLETE_RECORD',label:'Incomplete source record',evidence:'A required identifier or numeric field is blank or unreadable.'});
      if(seen.has(id)) issues.push({code:'DUPLICATE_PERIOD_KEY',label:'Repeated distributor / SKU / period',evidence:'More than one row has the same period, distributor and SKU key.'});
      seen.add(id);
      if(vals.every(v=>v!==null)){
        const expected=opening+primary-secondary, stockDelta=closing-expected, schemeDelta=claimed-approved;
        totals.stockVariance+=stockDelta; totals.schemeVariance+=schemeDelta; totals.primary+=primary; totals.secondary+=secondary; totals.claimed+=claimed; totals.approved+=approved;
        if(Math.abs(stockDelta)>0.000001) issues.push({code:'STOCK_ROLL_FORWARD',label:'Stock roll-forward variance',evidence:'Calculated closing stock '+expected+'; reported closing stock '+closing+'; variance '+stockDelta+'.'});
        if(Math.abs(schemeDelta)>0.000001) issues.push({code:schemeDelta>0?'SCHEME_CLAIM_EXCEEDS_APPROVAL':'SCHEME_APPROVAL_EXCEEDS_CLAIM',label:schemeDelta>0?'Claim exceeds approved value':'Approved value exceeds claim',evidence:'Claimed '+claimed+'; approved '+approved+'; difference '+schemeDelta+'.'});
        if(primary>0 && secondary>primary) issues.push({code:'PRIMARY_SECONDARY_GAP',label:'Secondary sales exceed primary sales',evidence:'Primary sales '+primary+'; secondary sales '+secondary+'. Check period and unit alignment.'});
        if(closing<0) issues.push({code:'NEGATIVE_STOCK',label:'Negative reported closing stock',evidence:'Reported closing stock is '+closing+'.'});
      }
      for(const issue of issues) findings.push({period:r.period||'—',distributor:r.distributor||'—',sku:r.sku||'—',row:r._row||'—',...issue,nextAction:action[issue.code]});
    }
    return {totals,findings,checks:['Distributor/SKU/period key integrity','Stock roll-forward: opening + primary − secondary = closing','Claimed versus approved scheme value','Primary versus secondary sales directional check'],limitations:['This is a screening analysis, not an accounting conclusion.','Period cut-off, units of measure, returns, transfers, taxes and scheme eligibility need source-specific validation.','A variance is not proof of loss, misconduct or fraud.','Human finance approval is required before any adjustment or settlement.']};
  }
  root.CaseweftTradeEngine={parseCSV,analyse,REQUIRED};
})(typeof globalThis!=='undefined'?globalThis:window);
