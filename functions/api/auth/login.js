import {json,clean,passwordHash,createSession,digest,audit} from '../../lib/auth.js';
export async function onRequestPost({request,env}){
 try{
  if(!env.CASEWEFT_DB)return json({error:'Workspace service unavailable.'},503);
  const ip=request.headers.get('CF-Connecting-IP')||'unknown',key=await digest('login:'+ip+':'+(env.RATE_LIMIT_SALT||'cw')),now=Math.floor(Date.now()/1000);
  await env.CASEWEFT_DB.prepare('INSERT INTO auth_rate_limits (bucket_key,window_start,request_count) VALUES (?,?,1) ON CONFLICT(bucket_key) DO UPDATE SET window_start=CASE WHEN ?-window_start>=900 THEN ? ELSE window_start END,request_count=CASE WHEN ?-window_start>=900 THEN 1 ELSE request_count+1 END').bind(key,now,now,now,now).run();
  const count=await env.CASEWEFT_DB.prepare('SELECT request_count FROM auth_rate_limits WHERE bucket_key=?').bind(key).first();
  if((count?.request_count||0)>10)return json({error:'Too many login attempts. Try again later.'},429);
  const body=await request.json(),email=clean(body.email,254).toLowerCase(),password=String(body.password||'');
  const account=await env.CASEWEFT_DB.prepare('SELECT id,company,email,password_hash,password_salt,plan,trial_used,subscription_status FROM accounts WHERE email=?').bind(email).first();
  if(!account || await passwordHash(password,account.password_salt)!==account.password_hash)return json({error:'Email or password is incorrect.'},401);
  const session=await createSession(account.id,env);await audit(env,account.id,'login');
  return json({ok:true,account:{id:account.id,company:account.company,email:account.email,plan:account.plan,trial_used:account.trial_used,subscription_status:account.subscription_status}},200,{'set-cookie':session.cookie});
 }catch{return json({error:'Could not sign in.'},500);}
}
