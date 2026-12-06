const json=(body,status=200)=>new Response(JSON.stringify(body),{status,headers:{'content-type':'application/json; charset=utf-8','cache-control':'no-store'}});
function authorised(request,env){const expected=env.CASEWEFT_OPERATOR_TOKEN||'',supplied=(request.headers.get('Authorization')||'').replace(/^Bearer\s+/i,'');if(!expected||!supplied)return false;const a=new TextEncoder().encode(expected),b=new TextEncoder().encode(supplied);if(a.length!==b.length)return false;let d=0;for(let i=0;i<a.length;i++)d|=a[i]^b[i];return d===0;}
export async function onRequestGet({request,env}){
 if(!authorised(request,env))return json({error:'Not authorised.'},401);
 const accounts=await env.CASEWEFT_DB.prepare('SELECT id,company,email,role,plan,trial_used,subscription_status,paypal_subscription_id,created_at,updated_at FROM accounts ORDER BY created_at DESC LIMIT 100').all();
 const jobs=await env.CASEWEFT_DB.prepare('SELECT j.id,j.account_id,a.company,a.email,j.job_type,j.status,j.created_at,j.completed_at,j.result_json FROM agent_jobs j JOIN accounts a ON a.id=j.account_id ORDER BY j.created_at DESC LIMIT 100').all();
 const feedback=await env.CASEWEFT_DB.prepare('SELECT f.id,f.account_id,a.company,a.email,f.job_id,f.rating,f.correction,f.accepted,f.created_at FROM agent_feedback f JOIN accounts a ON a.id=f.account_id ORDER BY f.created_at DESC LIMIT 100').all();
 return json({accounts:accounts.results||[],jobs:(jobs.results||[]).map(j=>({...j,result:j.result_json?JSON.parse(j.result_json):null,result_json:undefined})),feedback:feedback.results||[]});
}
