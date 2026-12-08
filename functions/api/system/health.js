import {json,currentAccount} from '../../lib/auth.js';

export async function onRequestGet({request,env}){
 const account=await currentAccount(request,env);
 if(!account)return json({error:'Authentication required.'},401);
 let database='unavailable';
 try{await env.CASEWEFT_DB.prepare('SELECT 1 AS ok').first();database='connected';}catch{}
 const billing=Boolean(env.PAYPAL_CLIENT_ID&&env.PAYPAL_CLIENT_SECRET&&env.PAYPAL_WEBHOOK_ID&&env.PAYPAL_PLAN_STARTER_ID&&env.PAYPAL_PLAN_GROWTH_ID&&env.PAYPAL_PLAN_SCALE_ID);
 return json({
  service:'Caseweft AR Recovery',
  release:'receivables-operations-pilot-v1',
  region:'Cloudflare edge runtime',
  components:{
   api:{status:'online',mode:'Cloudflare Pages Functions'},
   database:{status:database,technology:'Cloudflare D1'},
   agent:{status:'online',mode:'synchronous bounded execution',engine:'Caseweft AR Recovery Engine 1.1.0'},
   operations:{status:'online',mode:'deterministic next-action planning',engine:'Caseweft Receivables Operations Engine 1.0.0',externalExecution:'not_enabled',outcomeVerification:'evidence-gated reviewer validation'},
   aiCommentary:{status:env.AI?'configured':'not_configured',provider:'Cloudflare Workers AI',role:'commentary only; cannot modify deterministic findings or authorise actions'},
   billing:{status:billing?'configured':'not_configured',provider:'PayPal Subscriptions'},
   objectStorage:{status:env.CASEWEFT_R2?'configured':'not_configured',provider:'Cloudflare R2',purpose:'not enabled for source-file retention'}
  },
  controls:{sourceFilesPersisted:false,humanApprovalRequired:true,maximumRowsPerTask:3000,maximumUploadBytes:500000,historyRetentionDays:90},
  checkedAt:new Date().toISOString()
 });
}
