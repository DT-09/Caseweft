import {json,clean,passwordHash,createSession,digest,audit} from '../../lib/auth.js';
export async function onRequestPost({request,env}){
  try{
    if(!env.CASEWEFT_DB)return json({error:'Workspace service unavailable.'},503);
    if(!(request.headers.get('content-type')||'').includes('application/json'))return json({error:'JSON required.'},415);
    const ip=request.headers.get('CF-Connecting-IP')||'unknown';
    const key=await digest('register:'+ip+':'+(env.RATE_LIMIT_SALT||'cw'));
    const now=Math.floor(Date.now()/1000);
    await env.CASEWEFT_DB.prepare('INSERT INTO auth_rate_limits (bucket_key,window_start,request_count) VALUES (?,?,1) ON CONFLICT(bucket_key) DO UPDATE SET window_start=CASE WHEN ?-window_start>=3600 THEN ? ELSE window_start END,request_count=CASE WHEN ?-window_start>=3600 THEN 1 ELSE request_count+1 END').bind(key,now,now,now,now).run();
    const count=await env.CASEWEFT_DB.prepare('SELECT request_count FROM auth_rate_limits WHERE bucket_key=?').bind(key).first();
    if((count?.request_count||0)>5)return json({error:'Too many attempts. Try again later.'},429);
    const body=await request.json();
    if(body.website)return json({ok:true});
    const company=clean(body.company,120),email=clean(body.email,254).toLowerCase(),password=String(body.password||'');
    const invite=String(body.invite||'');
    if(!env.CASEWEFT_SIGNUP_CODE || invite!==env.CASEWEFT_SIGNUP_CODE)return json({error:'Workspace access is currently invitation-only. Request an invitation from Caseweft.'},403);
    if(company.length<2||! /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)||password.length<12||password.length>128)return json({error:'Enter a company, valid email and a password of at least 12 characters.'},400);
    const exists=await env.CASEWEFT_DB.prepare('SELECT id FROM accounts WHERE email=?').bind(email).first();
    if(exists)return json({error:'An account with this email already exists.'},409);
    const id=crypto.randomUUID(),salt=crypto.randomUUID()+crypto.randomUUID(),hash=await passwordHash(password,salt),nowIso=new Date().toISOString();
    await env.CASEWEFT_DB.prepare('INSERT INTO accounts (id,company,email,password_hash,password_salt,created_at,updated_at) VALUES (?,?,?,?,?,?,?)').bind(id,company,email,hash,salt,nowIso,nowIso).run();
    const session=await createSession(id,env);await audit(env,id,'account_created');
    return json({ok:true,account:{id,company,email,plan:'trial',trial_used:0}},201,{'set-cookie':session.cookie});
  }catch(e){return json({error:'Could not create workspace.'},500);}
}
