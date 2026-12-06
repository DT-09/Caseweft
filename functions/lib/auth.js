const enc = new TextEncoder();
const b64 = bytes => btoa(String.fromCharCode(...new Uint8Array(bytes))).replace(/\+/g,'-').replace(/\//g,'_').replace(/=+$/,'');
const hex = bytes => Array.from(new Uint8Array(bytes),b=>b.toString(16).padStart(2,'0')).join('');
export const json = (body,status=200,headers={}) => new Response(JSON.stringify(body),{status,headers:{'content-type':'application/json; charset=utf-8','cache-control':'no-store',...headers}});
export const clean = (v,n) => String(v??'').trim().replace(/\s+/g,' ').slice(0,n);
export async function digest(value){return hex(await crypto.subtle.digest('SHA-256',enc.encode(value)));}
export async function passwordHash(password,salt){
  const material=await crypto.subtle.importKey('raw',enc.encode(password),'PBKDF2',false,['deriveBits']);
  const bits=await crypto.subtle.deriveBits({name:'PBKDF2',salt:enc.encode(salt),iterations:210000,hash:'SHA-256'},material,256);
  return b64(bits);
}
export async function createSession(accountId,env){
  const token=b64(crypto.getRandomValues(new Uint8Array(32)));
  const now=new Date(), expires=new Date(now.getTime()+7*86400000);
  await env.CASEWEFT_DB.prepare('INSERT INTO sessions (id,account_id,token_hash,expires_at,created_at) VALUES (?,?,?,?,?)')
    .bind(crypto.randomUUID(),accountId,await digest(token),expires.toISOString(),now.toISOString()).run();
  return {cookie:'cw_session='+token+'; Path=/; HttpOnly; Secure; SameSite=Lax; Expires='+expires.toUTCString(),expires:expires.toISOString()};
}
export function cookieToken(request){
  const raw=request.headers.get('Cookie')||'';
  const match=raw.match(/(?:^|;\s*)cw_session=([A-Za-z0-9_-]{32,80})(?:;|$)/);
  return match?.[1]||'';
}
export async function currentAccount(request,env){
  if(!env.CASEWEFT_DB)return null;
  const token=cookieToken(request); if(!token)return null;
  const row=await env.CASEWEFT_DB.prepare('SELECT a.id,a.company,a.email,a.role,a.plan,a.trial_used,a.subscription_status,s.id AS session_id FROM sessions s JOIN accounts a ON a.id=s.account_id WHERE s.token_hash=? AND s.expires_at>? LIMIT 1')
    .bind(await digest(token),new Date().toISOString()).first();
  return row||null;
}
export function sessionCookieClear(){return 'cw_session=; Path=/; HttpOnly; Secure; SameSite=Lax; Max-Age=0';}
export async function audit(env,accountId,action,resourceId='',details={}) {
  await env.CASEWEFT_DB.prepare('INSERT INTO customer_audit (id,account_id,action,resource_id,created_at,details_json) VALUES (?,?,?,?,?,?)')
    .bind(crypto.randomUUID(),accountId,action,resourceId,new Date().toISOString(),JSON.stringify(details)).run();
}
