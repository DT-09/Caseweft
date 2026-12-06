import {json,currentAccount,passwordHash,audit} from '../../lib/auth.js';
export async function onRequestPost({request,env}){
 const account=await currentAccount(request,env);if(!account)return json({error:'Authentication required.'},401);
 const body=await request.json().catch(()=>({})),password=String(body.password||'');
 const row=await env.CASEWEFT_DB.prepare('SELECT password_hash,password_salt FROM accounts WHERE id=?').bind(account.id).first();
 if(!row||await passwordHash(password,row.password_salt)!==row.password_hash)return json({error:'Password confirmation failed.'},403);
 await audit(env,account.id,'customer_requested_account_deletion');
 await env.CASEWEFT_DB.prepare('DELETE FROM accounts WHERE id=?').bind(account.id).run();
 return json({ok:true});
}
