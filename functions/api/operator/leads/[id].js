const json = (body, status = 200) => new Response(JSON.stringify(body), {
  status,
  headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store' }
});

function authorized(request, env) {
  const expected = env.CASEWEFT_OPERATOR_TOKEN || '';
  const supplied = (request.headers.get('Authorization') || '').replace(/^Bearer\s+/i, '');
  if (!expected || !supplied) return false;
  const a = new TextEncoder().encode(expected), b = new TextEncoder().encode(supplied);
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) diff |= a[i] ^ b[i];
  return diff === 0;
}

export async function onRequestPatch({ request, env, params }) {
  if (!authorized(request, env)) return json({ error: 'Not authorised.' }, 401);
  if (!env.CASEWEFT_DB) return json({ error: 'Operator data store unavailable.' }, 503);
  const body = await request.json().catch(() => ({}));
  const status = String(body.status || '');
  if (!['new','reviewing','qualified','closed'].includes(status)) return json({ error: 'Invalid status.' }, 400);
  const id = String(params.id || '').slice(0, 64);
  const now = new Date().toISOString();
  const update = await env.CASEWEFT_DB.prepare('UPDATE lead_enquiries SET status = ?, updated_at = ? WHERE id = ?').bind(status, now, id).run();
  if (!update.meta?.changes) return json({ error: 'Enquiry not found.' }, 404);
  await env.CASEWEFT_DB.prepare('INSERT INTO operator_audit (event_id, actor, action, resource_id, created_at, details) VALUES (?, ?, ?, ?, ?, ?)')
    .bind(crypto.randomUUID(), 'operator', 'lead_status_changed', id, now, JSON.stringify({status})).run();
  return json({ ok: true, status });
}

export async function onRequestDelete({ request, env, params }) {
  if (!authorized(request, env)) return json({ error: 'Not authorised.' }, 401);
  if (!env.CASEWEFT_DB) return json({ error: 'Operator data store unavailable.' }, 503);
  const id = String(params.id || '').slice(0, 64);
  const now = new Date().toISOString();
  const result = await env.CASEWEFT_DB.prepare('DELETE FROM lead_enquiries WHERE id = ?').bind(id).run();
  if (!result.meta?.changes) return json({ error: 'Enquiry not found.' }, 404);
  await env.CASEWEFT_DB.prepare('INSERT INTO operator_audit (event_id, actor, action, resource_id, created_at, details) VALUES (?, ?, ?, ?, ?, ?)')
    .bind(crypto.randomUUID(), 'operator', 'lead_deleted', id, now, '{}').run();
  return json({ ok: true });
}
