import {json,cookieToken,digest,sessionCookieClear,currentAccount,audit} from '../../lib/auth.js';
export async function onRequestPost({request,env}){
 const account=await currentAccount(request,env),token=cookieToken(request);
 if(token&&env.CASEWEFT_DB)await env.CASEWEFT_DB.prepare('DELETE FROM sessions WHERE token_hash=?').bind(await digest(token)).run();
 if(account)await audit(env,account.id,'logout');
 return json({ok:true},200,{'set-cookie':sessionCookieClear()});
}
