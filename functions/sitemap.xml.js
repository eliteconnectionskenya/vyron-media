export async function onRequest({request,env}) {
  const origin = new URL(request.url).origin;
  let rows = [];
  try { const result = await env.DB.prepare("SELECT slug, updated_at, published_at FROM articles WHERE status='published' ORDER BY published_at DESC LIMIT 5000").all(); rows = result.results || []; } catch {}
  const urls = [origin + "/", ...rows.map(row => origin + "/article/?slug=" + encodeURIComponent(row.slug))];
  const body = '<?xml version="1.0" encoding="UTF-8"?>\n' + '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">' + urls.map((url,i) => '<url><loc>' + url.replace(/&/g,"&amp;").replace(/</g,"&lt;") + '</loc></url>').join("") + '</urlset>';
  return new Response(body,{headers:{"content-type":"application/xml; charset=utf-8","Cache-Control":"public, max-age=300"}});
}
