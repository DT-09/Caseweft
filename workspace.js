'use strict';
(() => {
 const $=id=>document.getElementById(id);let account=null,lastJob=null,lastResult=null,filename='',paypalReady=false;
 const esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
 const status=(id,msg)=>$(id).textContent=msg;
 async function api(url,options={}){const res=await fetch(url,{...options,headers:{'content-type':'application/json',...(options.headers||{})}});const data=await res.json().catch(()=>({}));if(!res.ok)throw new Error(data.error||'Request failed.');return data;}
 function showAuth(mode){const reg=mode==='register';$('loginForm').classList.toggle('ws-hidden',reg);$('registerForm').classList.toggle('ws-hidden',!reg);$('tabLogin').classList.toggle('active',!reg);$('tabRegister').classList.toggle('active',reg);$('authTitle').textContent=reg?'Request workspace access.':'Sign in to your workspace.';status('authStatus','');}
 function showResult(result,jobId){lastResult=result;lastJob=jobId;const report=result.report||{};$('resultPanel').classList.remove('ws-hidden');$('kpiRows').textContent=report.totals?.rows??'—';$('kpiFindings').textContent=report.totals?.findings??'—';$('kpiHigh').textContent=report.totals?.high??'—';$('aiSummary').textContent=result.intelligence?.summary||'Rules-based review complete.';$('methodology').textContent=report.methodology||'';$('executionTrace').innerHTML=(result.execution||[]).map(s=>'<div class="ws-priority"><b>'+esc(s.stage.replaceAll('_',' ').toUpperCase())+' · '+esc(s.status)+'</b><small>'+esc(s.detail)+'</small></div>').join('')||'No execution trace returned.';$('engineManifest').textContent=report.engine?report.engine.name+' v'+report.engine.version+' · '+report.engine.mode+' · '+report.engine.checks+' rule groups':'Legacy engine result';$('findingRows').innerHTML=(report.findings||[]).map(f=>'<tr><td>'+esc(f.row)+'</td><td>'+esc(f.severity)+'</td><td><b>'+esc(f.title)+'</b><small>'+esc(f.code)+'</small></td><td>'+esc(f.detail)+'</td><td>'+esc(f.nextAction)+'</td></tr>').join('')||'<tr><td colspan="5">No findings from the configured checks.</td></tr>';$('priorities').innerHTML='<h3>Priority checks</h3>'+((result.intelligence?.priorities||[]).slice(0,5).map(p=>'<div class="ws-priority"><b>Row '+esc(p.row)+' · '+esc(p.title)+'</b><small>'+esc(p.reason)+' Next: '+esc(p.nextAction)+'</small></div>').join('')||'<p class="ws-muted">No priority exceptions identified.</p>');$('downloadReport').disabled=false;$('downloadReviewPack').disabled=false;$('feedbackStatus').textContent='';$('resultPanel').scrollIntoView({behavior:'smooth',block:'start'});}
 function renderHistory(jobs){$('history').innerHTML='<div class="section-tag">RECENT REVIEWS</div>'+(jobs.length?jobs.map(j=>'<button type="button" data-job="'+esc(j.id)+'">'+esc(j.job_type.replaceAll('_',' ').toUpperCase())+' · '+esc(j.status)+'<span>'+esc(new Date(j.created_at).toLocaleString())+'</span></button>').join(''):'<p class="ws-muted">No reviews yet.</p>');$('history').querySelectorAll('[data-job]').forEach(btn=>btn.addEventListener('click',async()=>{try{const d=await api('/api/agent/jobs/'+encodeURIComponent(btn.dataset.job));if(d.job.result)showResult(d.job.result,d.job.id);}catch(e){alert(e.message);}}));}

 async function configureBilling(){
  try{
   const config=await api('/api/billing/config');
   if(!config.enabled){$('billingStatus').textContent=config.reason||'Checkout is not activated.';return;}
   $('billingStatus').textContent='Choose a monthly plan. PayPal confirms payment; workspace access follows server-side verification.';
   const renderButtons=()=>{
    if(!window.paypal)return;
    ['starter','growth','scale'].forEach(key=>{
     const planId=config.plans[key],target=$('paypal'+key.charAt(0).toUpperCase()+key.slice(1));
     if(!planId||target.dataset.ready)return;
     target.dataset.ready='1';
     window.paypal.Buttons({
      style:{layout:'horizontal',color:'gold',shape:'rect',label:'subscribe'},
      createSubscription:(data,actions)=>actions.subscription.create({plan_id:planId,custom_id:account.id}),
      onApprove:async data=>{
       status('billingStatus','Verifying subscription with PayPal…');
       try{const verified=await api('/api/billing/confirm',{method:'POST',body:JSON.stringify({subscriptionId:data.subscriptionID})});status('billingStatus','Subscription verified: '+verified.plan+'.');await refresh();}
       catch(err){status('billingStatus',err.message);}
      },
      onError:()=>status('billingStatus','PayPal checkout failed. No access was granted.')
     }).render('#'+target.id);
    });
   };
   if(window.paypal){renderButtons();return;}
   if(paypalReady)return;
   paypalReady=true;
   const script=document.createElement('script');
   script.src='https://www.paypal.com/sdk/js?client-id='+encodeURIComponent(config.clientId)+'&vault=true&intent=subscription';
   script.onload=renderButtons;
   script.onerror=()=>status('billingStatus','PayPal checkout could not load.');
   document.head.appendChild(script);
  }catch{$('billingStatus').textContent='Billing configuration is not available.';}
 }
 async function loadSystemHealth(){
  try{
   const data=await api('/api/system/health');
   const items=[
    ['API',data.components.api.status],
    ['D1 DATABASE',data.components.database.status],
    ['AGENT ENGINE',data.components.agent.status],
    ['AI COMMENTARY',data.components.aiCommentary.status],
    ['PAYPAL',data.components.billing.status]
   ];
   $('systemHealthGrid').innerHTML=items.map(([name,value])=>'<div class="ws-kpi"><small>'+esc(name)+'</small><strong style="font-size:14px">'+esc(value.replaceAll('_',' '))+'</strong></div>').join('');
   $('systemHealthStatus').textContent='Environment check completed. Status reflects configuration and connectivity, not a full external integration test.';
   $('systemHealthMeta').textContent=data.region+' · '+data.components.agent.engine+' · checked '+new Date(data.checkedAt).toLocaleString();
  }catch(error){$('systemHealthStatus').textContent='Environment health unavailable: '+error.message;}
 }
 function renderAccount(data){account=data.account;$('authPanel').classList.add('ws-hidden');$('workspacePanel').classList.remove('ws-hidden');$('accountBadge').textContent='SIGNED IN / '+account.plan.toUpperCase();$('companyName').textContent=account.company;$('accountEmail').textContent=account.email;$('planLabel').textContent=(account.plan||'trial').toUpperCase()+' · '+(account.subscription_status||'trial').toUpperCase();$('trialLabel').textContent=account.subscription_status==='active'?'Subscription active. Monthly usage limits apply.':(Number(account.trial_used)===0?'One free task remains.':'Your free task has been used. Paid access must be activated to run another task.');renderHistory(data.jobs||[]);configureBilling();loadSystemHealth();}
 async function refresh(){try{const data=await api('/api/auth/me');renderAccount(data);}catch{$('authPanel').classList.remove('ws-hidden');$('workspacePanel').classList.add('ws-hidden');$('accountBadge').textContent='NOT SIGNED IN';}}
 $('tabLogin').addEventListener('click',()=>showAuth('login'));$('tabRegister').addEventListener('click',()=>showAuth('register'));
 $('loginForm').addEventListener('submit',async e=>{e.preventDefault();const f=new FormData(e.currentTarget);status('authStatus','Signing in…');try{await api('/api/auth/login',{method:'POST',body:JSON.stringify({email:f.get('email'),password:f.get('password')})});await refresh();}catch(err){status('authStatus',err.message);}});
 $('registerForm').addEventListener('submit',async e=>{e.preventDefault();const f=new FormData(e.currentTarget);status('authStatus','Creating workspace…');try{await api('/api/auth/register',{method:'POST',body:JSON.stringify({company:f.get('company'),email:f.get('email'),password:f.get('password'),invite:f.get('invite')})});await refresh();}catch(err){status('authStatus',err.message);}});
 $('deleteWorkspace').addEventListener('click',async()=>{if(!confirm('Permanently delete this workspace, its sessions, review results and feedback? This cannot be undone.'))return;const password=prompt('Confirm your password to delete the workspace:');if(!password)return;try{await api('/api/auth/delete',{method:'POST',body:JSON.stringify({password})});account=null;lastJob=null;lastResult=null;$('resultPanel').classList.add('ws-hidden');status('authStatus','Workspace and associated records deleted.');await refresh();}catch(e){alert(e.message);}});
 $('logout').addEventListener('click',async()=>{await api('/api/auth/logout',{method:'POST',body:'{}'});account=null;lastJob=null;lastResult=null;$('resultPanel').classList.add('ws-hidden');await refresh();});
 $('csvFile').addEventListener('change',e=>{const file=e.target.files?.[0];filename=file?.name||'';$('fileName').textContent=file?file.name+' · '+Math.round(file.size/1024)+' KB':'Choose a CSV file.';});
 $('runAgent').addEventListener('click',async()=>{const file=$('csvFile').files?.[0];if(!file){status('runStatus','Choose a CSV file first.');return;}if(file.size>500000){status('runStatus','File exceeds 500 KB.');return;}if(!confirm('Run the one-task trial on this CSV? Use only data you are authorised to share.'))return;$('runAgent').disabled=true;status('runStatus','Analysing rows and checking evidence…');try{const csv=await file.text();const d=await api('/api/agent/run',{method:'POST',body:JSON.stringify({csv,filename:file.name})});showResult(d,d.jobId);status('runStatus','Review completed. Task '+d.jobId.slice(0,8)+'.');const fresh=await api('/api/auth/me');renderAccount(fresh);}catch(e){status('runStatus',e.message);}finally{$('runAgent').disabled=false;}});
 $('downloadReviewPack').addEventListener('click',()=>{
  if(!lastResult)return;
  const report=lastResult.report||{},findings=report.findings||[];
  const h=v=>String(v??'').replace(/[&<>"']/g,ch=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[ch]));
  const body=findings.map(f=>'<tr><td>'+h(f.row)+'</td><td>'+h(f.severity)+'</td><td>'+h(f.title)+'<small>'+h(f.code)+'</small></td><td>'+h(f.detail)+'</td><td>'+h(f.nextAction)+'</td></tr>').join('');
  const doc='<!doctype html><html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width"><title>Caseweft review pack</title><style>body{font:14px Arial,sans-serif;color:#20231d;margin:36px;line-height:1.55}h1{font-size:28px}small{display:block;color:#687064;font-size:10px;margin-top:4px}table{border-collapse:collapse;width:100%;font-size:11px}th,td{border:1px solid #d6d8d0;padding:9px;text-align:left;vertical-align:top}th{background:#eceee7}.notice{background:#f4f0e6;padding:14px;margin:20px 0}.stats{display:flex;gap:24px;flex-wrap:wrap}.stats b{font-size:22px;display:block}@media print{body{margin:12mm}.print{display:none}}</style></head><body><p>CASEWEFT / COMMERCIAL RECONCILIATION</p><h1>Investigation review pack</h1><p>Workspace: '+h(account?.company)+' · Generated: '+h(new Date().toLocaleString())+'</p><div class="stats"><div><b>'+h(report.totals?.rows)+'</b>Rows reviewed</div><div><b>'+h(report.totals?.findings)+'</b>Findings</div><div><b>'+h(report.totals?.high)+'</b>High priority</div></div><div class="notice"><b>Decision boundary</b><br>This report contains automated review signals, not accounting conclusions, proof of loss, misconduct or fraud. Verify all findings against original source records, reporting periods, returns, units, scheme circulars and approvals. An authorised finance reviewer retains all decisions.</div><h2>Agent analysis</h2><p>'+h(lastResult.intelligence?.summary||'Rules-based analysis only.')+'</p><h2>Findings and next evidence</h2><table><thead><tr><th>Row</th><th>Severity</th><th>Finding</th><th>Evidence</th><th>Next check</th></tr></thead><tbody>'+body+'</tbody></table><h2>Methodology and limitations</h2><p>'+h(report.methodology)+'</p><button class="print" onclick="window.print()">Print / save as PDF</button></body></html>';
  const url=URL.createObjectURL(new Blob([doc],{type:'text/html;charset=utf-8'})),a=document.createElement('a');a.href=url;a.download='caseweft-review-pack-'+(lastJob||'review')+'.html';a.click();URL.revokeObjectURL(url);
 });
 $('downloadReport').addEventListener('click',()=>{if(!lastResult)return;const rows=lastResult.report.findings||[],headers=['row','period','distributor','sku','severity','code','title','detail','nextAction'];const quote=v=>'"'+String(v??'').replace(/"/g,'""')+'"';const csv=[headers.join(','),...rows.map(r=>headers.map(h=>quote(r[h])).join(','))].join('\n');const url=URL.createObjectURL(new Blob([csv],{type:'text/csv'}));const a=document.createElement('a');a.href=url;a.download='caseweft-findings-'+(lastJob||'review')+'.csv';a.click();URL.revokeObjectURL(url);});
 $('sendFeedback').addEventListener('click',async()=>{if(!lastJob){status('feedbackStatus','Run or open a review first.');return;}status('feedbackStatus','Saving feedback…');try{await api('/api/agent/jobs/'+encodeURIComponent(lastJob)+'/feedback',{method:'POST',body:JSON.stringify({rating:Number($('feedbackRating').value),accepted:$('feedbackAccepted').checked,correction:$('feedbackCorrection').value})});status('feedbackStatus','Feedback saved. It is recorded for review; it does not silently change reconciliation rules.');}catch(e){status('feedbackStatus',e.message);}});
 refresh();
})();
