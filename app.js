'use strict';
(() => {
  const $ = id => document.getElementById(id);
  const state = { rows: [], findings: [], report: null };
  if ($('loadSample')) {\n  const sample = [
    {period:'2026-10',distributor:'Deccan Foods Distribution',sku:'OAT-500',opening_stock:'240',primary_sales:'120',secondary_sales:'280',closing_stock:'70',scheme_claimed:'18500',scheme_approved:'16000'},
    {period:'2026-10',distributor:'Deccan Foods Distribution',sku:'NUT-250',opening_stock:'110',primary_sales:'90',secondary_sales:'125',closing_stock:'60',scheme_claimed:'9200',scheme_approved:'9200'},
    {period:'2026-10',distributor:'Coastal Consumer Supply',sku:'OAT-500',opening_stock:'180',primary_sales:'100',secondary_sales:'145',closing_stock:'150',scheme_claimed:'12000',scheme_approved:'10000'},
    {period:'2026-10',distributor:'Metro Retail Link',sku:'SPC-1KG',opening_stock:'95',primary_sales:'60',secondary_sales:'70',closing_stock:'80',scheme_claimed:'5000',scheme_approved:'6000'},
    {period:'2026-10',distributor:'Metro Retail Link',sku:'SPC-1KG',opening_stock:'95',primary_sales:'60',secondary_sales:'70',closing_stock:'80',scheme_claimed:'5000',scheme_approved:'6000'}
  ];
  const money = n => new Intl.NumberFormat('en-IN',{maximumFractionDigits:2}).format(n);
  const esc = s => String(s ?? '').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  function showError(message){$('demoError').textContent=message;$('demoError').hidden=false;}
  function clearError(){$('demoError').hidden=true;$('demoError').textContent='';}
  function loadRows(rows,label){state.rows=rows;state.findings=[];state.report=null;$('fileState').textContent=label;$('demoEmpty').hidden=false;$('demoResults').hidden=true;clearError();}
  $('loadSample').addEventListener('click',()=>{loadRows(sample.map((r,i)=>({...r,_row:i+2})),'Fictional sample loaded · 5 rows');});
  $('tradeFile').addEventListener('change',async e=>{
    const file=e.target.files && e.target.files[0];if(!file)return;
    if(file.size>5*1024*1024){showError('CSV must be 5 MB or smaller.');e.target.value='';return;}
    try{const rows=CaseweftTradeEngine.parseCSV(await file.text());loadRows(rows,file.name+' · '+rows.length+' rows');}
    catch(err){showError(err.message);e.target.value='';}
  });
  function render(report){
    const findings=report.findings, t=report.totals;
    $('demoEmpty').hidden=true;$('demoResults').hidden=false;
    $('resultMeta').textContent=t.rows+' source rows · '+findings.length+' findings · local browser analysis';
    const kpis=[['SOURCE ROWS',t.rows],['FINDINGS',findings.length],['SCHEME DELTA',money(t.schemeVariance)],['STOCK DELTA',money(t.stockVariance)]];
    $('kpis').innerHTML=kpis.map(([label,value])=>'<div class="kpi"><b>'+esc(value)+'</b><span>'+esc(label)+'</span></div>').join('');
    const groups={};findings.forEach(f=>groups[f.label]=(groups[f.label]||0)+1);
    const entries=Object.entries(groups).sort((a,b)=>b[1]-a[1]).slice(0,4);
    const max=Math.max(1,...entries.map(x=>x[1]));
    $('signalBars').innerHTML=entries.length?entries.map(([label,count])=>'<div class="signal-bar"><label>'+esc(label)+'</label><div class="bar-track"><div class="bar-fill" style="width:'+(count/max*100)+'%"></div></div><small>'+count+' finding(s)</small></div>').join(''):'<p class="muted">No findings from the configured checks.</p>';
    $('findingBody').innerHTML=findings.length?findings.map(f=>'<tr><td>'+esc(f.period)+'<small>Source row '+esc(f.row)+'</small></td><td>'+esc(f.distributor)+'<small>'+esc(f.sku)+'</small></td><td>'+esc(f.label)+'<small class="finding-code">'+esc(f.code)+'</small></td><td>'+esc(f.evidence)+'</td><td>'+esc(f.nextAction)+'</td></tr>').join(''):'<tr><td colspan="5">No configured exceptions found. This does not establish that the source records are correct.</td></tr>';
    $('limitations').innerHTML='<b>Review boundaries</b><ul>'+report.limitations.map(x=>'<li>'+esc(x)+'</li>').join('')+'</ul>';
    $('demoResults').scrollIntoView({behavior:'smooth',block:'start'});
  }
  $('runReview').addEventListener('click',()=>{
    try{if(!state.rows.length)throw new Error('Load the sample dataset or choose a CSV file first.');state.report=CaseweftTradeEngine.analyse(state.rows);state.findings=state.report.findings;clearError();render(state.report);}
    catch(err){showError(err.message);}
  });
  $('downloadReport').addEventListener('click',()=>{
    if(!state.report)return;
    const rows=[['period','distributor','sku','source_row','finding_code','finding','evidence','recommended_next_check'],...state.findings.map(f=>[f.period,f.distributor,f.sku,f.row,f.code,f.label,f.evidence,f.nextAction])];
    const csv=rows.map(row=>row.map(v=>{const s=String(v??'');return /[",\n\r]/.test(s)?'"'+s.replace(/"/g,'""')+'"':s;}).join(',')).join('\r\n');
    const url=URL.createObjectURL(new Blob([csv],{type:'text/csv;charset=utf-8'}));const a=document.createElement('a');a.href=url;a.download='caseweft-variance-register.csv';a.click();URL.revokeObjectURL(url);
  });
  }\n  const toggle=$('menuToggle'),nav=document.querySelector('.main-nav');
  toggle.addEventListener('click',()=>{const open=nav.classList.toggle('open');toggle.setAttribute('aria-expanded',String(open));toggle.setAttribute('aria-label',open?'Close navigation':'Open navigation');});
  nav.querySelectorAll('a').forEach(a=>a.addEventListener('click',()=>{nav.classList.remove('open');toggle.setAttribute('aria-expanded','false');}));

  const leadForm=$('leadForm');
  leadForm.addEventListener('submit',async event=>{
    event.preventDefault();
    const button=$('leadSubmit'), status=$('leadStatus'), form=new FormData(leadForm);
    button.disabled=true;button.textContent='Sending…';status.textContent='Submitting your enquiry securely.';
    const payload={
      company:form.get('company'),workEmail:form.get('workEmail'),role:form.get('role'),
      region:form.get('region'),monthlyVolume:form.get('monthlyVolume'),problem:form.get('problem'),
      website:form.get('website'),consent:form.get('consent')==='on'
    };
    try{
      const response=await fetch('/api/lead',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify(payload)});
      const result=await response.json();
      if(!response.ok)throw new Error(result.error||'Enquiry could not be submitted.');
      leadForm.reset();status.textContent='Enquiry received. Reference: '+result.reference+'. We will review it.';
      button.textContent='Enquiry received';
    }catch(error){status.textContent=error.message||'Submission failed. Please try again later.';button.disabled=false;button.textContent='Request a fit review ↗';}
  });
})();
