export async function onRequestGet({ request, env }) {
  const url = new URL(request.url);
  const category = url.searchParams.get("category");
  const limit = Math.min(Math.max(Number(url.searchParams.get("limit") || 12), 1), 50);
  try {
    let query = "SELECT title, slug, category, excerpt, image_url, image_credit, author, seo_description, published_at FROM articles WHERE status = 'published'";
    const values = [];
    if (category) { query += " AND lower(category) = lower(?)"; values.push(category); }
    query += " ORDER BY published_at DESC LIMIT ?"; values.push(limit);
    const { results = [] } = await env.DB.prepare(query).bind(...values).all();
    return Response.json({ articles: results }, { headers: { "Cache-Control": "public, max-age=60, s-maxage=120" } });
  } catch { return Response.json({ error: "Articles are temporarily unavailable." }, { status: 503 }); }
}
