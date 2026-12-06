const json=(body,status=200)=>new Response(JSON.stringify(body),{status,headers:{'content-type':'application/json; charset=utf-8','cache-control':'no-store'}});
function authorised(request,env){const expected=env.CASEWEFT_OPERATOR_TOKEN||'',supplied=(request.headers.get('Authorization')||'').replace(/^Bearer\s+/i,'');if(!expected||!supplied)return false;const a=new TextEncoder().encode(expected),b=new TextEncoder().encode(supplied);if(a.length!==b.length)return false;let d=0;for(let i=0;i<a.length;i++)d|=a[i]^b[i];return d===0;}
export async function onRequestPatch({request,env,params}){
 if(!authorised(request,env))return json({error:'Not authorised.'},401);
 const id=String(params.id||'').slice(0,64),body=await request.json().catch(()=>({}));
 if(body.action!=='suspend')return json({error:'Only account suspension is supported here.'},400);
 const now=new Date().toISOString();
 const result=await env.CASEWEFT_DB.prepare('UPDATE accounts SET plan=\'suspended\',subscription_status=\'suspended\',updated_at=? WHERE id=?').bind(now,id).run();
 if(!result.meta?.changes)return json({error:'Workspace not found.'},404);
 await env.CASEWEFT_DB.prepare('INSERT INTO operator_audit (event_id,actor,action,resource_id,created_at,details) VALUES (?,?,?,?,?,?)').bind(crypto.randomUUID(),'operator','workspace_suspended',id,now,'{}').run();
 return json({ok:true});
}
export async function onRequestDelete({request,env,params}){
 if(!authorised(request,env))return json({error:'Not authorised.'},401);
 const id=String(params.id||'').slice(0,64),now=new Date().toISOString();
 const result=await env.CASEWEFT_DB.prepare('DELETE FROM accounts WHERE id=?').bind(id).run();
 if(!result.meta?.changes)return json({error:'Workspace not found.'},404);
 await env.CASEWEFT_DB.prepare('INSERT INTO operator_audit (event_id,actor,action,resource_id,created_at,details) VALUES (?,?,?,?,?,?)').bind(crypto.randomUUID(),'operator','workspace_deleted',id,now,'{}').run();
 return json({ok:true});
}
