function authorized(request, env) {
  const token = env.ADMIN_TOKEN;
  return Boolean(token && request.headers.get("Authorization") === "Bearer " + token);
}
export async function onRequestPost({ request, env }) {
  if (!authorized(request, env)) return Response.json({ error: "Unauthorized" }, { status: 401 });
  let data;
  try { data = await request.json(); } catch { return Response.json({ error: "Valid JSON required" }, { status: 400 }); }
  const required = ["title", "slug", "category", "body"];
  for (const key of required) if (typeof data[key] !== "string" || !data[key].trim()) return Response.json({ error: key + " is required" }, { status: 400 });
  if (!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(data.slug)) return Response.json({ error: "Slug must use lowercase letters, numbers and hyphens" }, { status: 400 });
  const status = data.status === "published" ? "published" : "draft";
  const now = new Date().toISOString();
  try {
    await env.DB.prepare("INSERT INTO articles (title,slug,category,excerpt,body,status,source_url,image_url,image_credit,author,seo_title,seo_description,updated_at,published_at) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?)")
      .bind(data.title.trim(), data.slug, data.category.trim(), data.excerpt || "", data.body, status, data.source_url || null, data.image_url || null, data.image_credit || null, data.author || "VYRON MEDIA Desk", data.seo_title || data.title, data.seo_description || data.excerpt || "", now, status === "published" ? now : null).run();
    return Response.json({ ok: true, slug: data.slug, status }, { status: 201 });
  } catch (error) {
    const message = String(error?.message || "Database write failed");
    return Response.json({ error: message.includes("UNIQUE") ? "That slug already exists." : "Could not save article." }, { status: 409 });
  }
}
