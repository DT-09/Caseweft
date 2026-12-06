'use strict';
(() => {
  const $ = id => document.getElementById(id);
  let token = '';
  const esc = value => String(value ?? '').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const status = message => $('operatorStatus').textContent = message;
  async function api(path, options={}) {
    const response = await fetch(path,{...options,headers:{'content-type':'application/json','authorization':'Bearer '+token,...(options.headers||{})}});
    const data = await response.json().catch(()=>({}));
    if(!response.ok) throw new Error(data.error || 'Operator request failed.');
    return data;
  }
  function render(leads) {
    $('leadRows').innerHTML = leads.length ? leads.map(lead => {
      const opts=['new','reviewing','qualified','closed'].map(v=>'<option value="'+v+'" '+(lead.status===v?'selected':'')+'>'+v+'</option>').join('');
      return '<tr><td>'+esc(new Date(lead.created_at).toLocaleString())+'</td><td><b>'+esc(lead.company)+'</b><small>'+esc(lead.work_email)+'</small></td><td>'+esc(lead.role)+'<small>'+esc(lead.region)+'</small></td><td>'+esc(lead.monthly_volume||'—')+'</td><td>'+esc(lead.problem)+'</td><td><select data-lead="'+esc(lead.id)+'">'+opts+'</select><button class="button button-outline" data-delete="'+esc(lead.id)+'" type="button">Delete</button></td></tr>';
    }).join('') : '<tr><td colspan="6">No enquiries received yet.</td></tr>';
    $('leadRows').querySelectorAll('select[data-lead]').forEach(select => select.addEventListener('change',async()=>{
      select.disabled=true;
      try{await api('/api/operator/leads/'+encodeURIComponent(select.dataset.lead),{method:'PATCH',body:JSON.stringify({status:select.value})});status('Status updated and recorded in the operator audit log.');}
      catch(error){status(error.message);await refresh();}
      finally{select.disabled=false;}
    }));
    $('leadRows').querySelectorAll('button[data-delete]').forEach(button => button.addEventListener('click',async()=>{
      if(!confirm('Permanently delete this enquiry?'))return;
      button.disabled=true;
      try{await api('/api/operator/leads/'+encodeURIComponent(button.dataset.delete),{method:'DELETE'});status('Enquiry deleted. A deletion event was recorded.');await refresh();}
      catch(error){status(error.message);button.disabled=false;}
    }));
  }
  async function refresh(){
    status('Loading enquiries…');
    try{const data=await api('/api/operator/leads');render(data.leads||[]);$('leadsCard').hidden=false;status((data.leads||[]).length+' enquiry record(s) loaded.');}
    catch(error){status(error.message);if(error.message==='Not authorised.'){$('leadsCard').hidden=true;token='';}}
  }
  $('connect').addEventListener('click',async()=>{
    token=$('operatorToken').value.trim();
    if(!token){status('Enter the operator token.');return;}
    await refresh();
  });
  $('refresh').addEventListener('click',refresh);
  $('disconnect').addEventListener('click',()=>{token='';$('operatorToken').value='';$('leadsCard').hidden=true;status('Console locked. Token cleared from memory.');});
  $('operatorToken').addEventListener('keydown',e=>{if(e.key==='Enter')$('connect').click();});
})();
