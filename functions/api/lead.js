const json = (body, status = 200) => new Response(JSON.stringify(body), {
  status,
  headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store' }
});

const clean = (value, max) => String(value ?? '').trim().replace(/\s+/g, ' ').slice(0, max);

export async function onRequestPost({ request, env }) {
  try {
    if (!env.CASEWEFT_DB) return json({ error: 'Enquiry intake is temporarily unavailable.' }, 503);
    const origin = request.headers.get('Origin');
    if (origin && new URL(origin).host !== new URL(request.url).host) return json({ error: 'Origin not allowed.' }, 403);
    if (!(request.headers.get('content-type') || '').includes('application/json')) return json({ error: 'JSON request required.' }, 415);
    const body = await request.json();
    if (body.website) return json({ ok: true });
    const company = clean(body.company, 120);
    const workEmail = clean(body.workEmail, 254).toLowerCase();
    const role = clean(body.role, 100);
    const region = clean(body.region, 80);
    const monthlyVolume = clean(body.monthlyVolume, 60);
    const problem = clean(body.problem, 1200);
    if (!company || !role || !region || !problem || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(workEmail)) {
      return json({ error: 'Complete the required fields and provide a valid work email.' }, 400);
    }
    if (body.consent !== true) return json({ error: 'Please confirm that Caseweft may use these details to respond to your enquiry.' }, 400);

    const ip = request.headers.get('CF-Connecting-IP') || 'unknown';
    const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(ip + ':' + (env.RATE_LIMIT_SALT || 'caseweft')));
    const bucket = Array.from(new Uint8Array(digest)).map(x => x.toString(16).padStart(2, '0')).join('');
    const now = Math.floor(Date.now() / 1000);
    await env.CASEWEFT_DB.prepare('DELETE FROM lead_rate_limits WHERE window_start < ?').bind(now - 3600).run();
    const cutoff = new Date(Date.now() - 90 * 24 * 60 * 60 * 1000).toISOString();
    await env.CASEWEFT_DB.prepare('DELETE FROM lead_enquiries WHERE created_at < ?').bind(cutoff).run();
    await env.CASEWEFT_DB.prepare(`INSERT INTO lead_rate_limits (bucket_key, window_start, request_count)
      VALUES (?, ?, 1)
      ON CONFLICT(bucket_key) DO UPDATE SET
        window_start = CASE WHEN ? - window_start >= 3600 THEN ? ELSE window_start END,
        request_count = CASE WHEN ? - window_start >= 3600 THEN 1 ELSE request_count + 1 END`)
      .bind(bucket, now, now, now, now).run();
    const limit = await env.CASEWEFT_DB.prepare('SELECT request_count FROM lead_rate_limits WHERE bucket_key = ?').bind(bucket).first();
    if ((limit?.request_count || 0) > 3) return json({ error: 'Too many enquiries from this connection. Try again later.' }, 429);

    const id = crypto.randomUUID();
    const created = new Date().toISOString();
    await env.CASEWEFT_DB.prepare(`INSERT INTO lead_enquiries
      (id, company, work_email, role, region, monthly_volume, problem, status, created_at, updated_at)
      VALUES (?, ?, ?, ?, ?, ?, ?, 'new', ?, ?)`)
      .bind(id, company, workEmail, role, region, monthlyVolume, problem, created, created).run();
    return json({ ok: true, reference: id.slice(0, 8).toUpperCase() }, 201);
  } catch {
    return json({ error: 'We could not save this enquiry. Please retry later.' }, 500);
  }
}
