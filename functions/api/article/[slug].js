export async function onRequestGet({ params, env }) {
  try {
    const article = await env.DB.prepare("SELECT title, slug, category, excerpt, body, image_url, image_credit, author, seo_title, seo_description, published_at FROM articles WHERE slug = ? AND status = 'published'").bind(params.slug).first();
    if (!article) return Response.json({ error: "Article not found" }, { status: 404 });
    return Response.json({ article }, { headers: { "Cache-Control": "public, max-age=60, s-maxage=120" } });
  } catch { return Response.json({ error: "Article service unavailable" }, { status: 503 }); }
}
