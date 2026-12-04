export async function onRequest({ env }) {
  const checks = { service: "VYRON MEDIA API", database: false, timestamp: new Date().toISOString() };
  try { await env.DB.prepare("SELECT 1").first(); checks.database = true; }
  catch (error) { return Response.json({ ok: false, ...checks, error: "Database binding DB is missing or schema is not ready." }, { status: 503 }); }
  return Response.json({ ok: true, ...checks }, { headers: { "Cache-Control": "no-store" } });
}
