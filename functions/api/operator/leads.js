const json = (body, status = 200) => new Response(JSON.stringify(body), {
  status,
  headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store' }
});

function authorized(request, env) {
  const expected = env.CASEWEFT_OPERATOR_TOKEN || '';
  const supplied = (request.headers.get('Authorization') || '').replace(/^Bearer\s+/i, '');
  if (!expected || !supplied) return false;
  const a = new TextEncoder().encode(expected);
  const b = new TextEncoder().encode(supplied);
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) diff |= a[i] ^ b[i];
  return diff === 0;
}

export async function onRequestGet({ request, env }) {
  if (!authorized(request, env)) return json({ error: 'Not authorised.' }, 401);
  if (!env.CASEWEFT_DB) return json({ error: 'Operator data store unavailable.' }, 503);
  const cutoff = new Date(Date.now() - 90 * 24 * 60 * 60 * 1000).toISOString();
  await env.CASEWEFT_DB.prepare('DELETE FROM lead_enquiries WHERE created_at < ?').bind(cutoff).run();
  const result = await env.CASEWEFT_DB.prepare(
    'SELECT id, company, work_email, role, region, monthly_volume, problem, status, created_at, updated_at FROM lead_enquiries ORDER BY created_at DESC LIMIT 100'
  ).all();
  return json({ leads: result.results || [] });
}
