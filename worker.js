const DEFAULT_FEEDS = [
  "https://www.nasa.gov/feed/",
  "https://www.who.int/rss-feeds/news-english.xml",
  "https://www.un.org/en/rss.xml"
];
function textOf(xml, tag) {
  const match = xml.match(new RegExp("<" + tag + "(?:\\s[^>]*)?>([\\s\\S]*?)<\\/" + tag + ">", "i"));
  return match ? match[1].replace(/<!\\[CDATA\\[|\\]\\]>/g, "").replace(/<[^>]+>/g, " ").replace(/&amp;/g, "&").replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/&lt;/g, "<").replace(/&gt;/g, ">").trim() : "";
}
function itemsFrom(xml) {
  const chunks = [...xml.matchAll(/<(item|entry)(?:\\s[^>]*)?>([\\s\\S]*?)<\\/\\1>/gi)].map(m => m[2]);
  return chunks.slice(0, 30).map(chunk => {
    const title = textOf(chunk, "title");
    const linkTag = chunk.match(/<link[^>]*href=["']([^"']+)["'][^>]*\\/?\s*>/i);
    const link = linkTag ? linkTag[1] : textOf(chunk, "link") || textOf(chunk, "guid");
    const summary = textOf(chunk, "description") || textOf(chunk, "summary") || textOf(chunk, "content");
    return { title, link, summary };
  }).filter(x => x.title && /^https?:\\/\\//i.test(x.link));
}
export default {
 async scheduled(_event, env, ctx) { ctx.waitUntil(discover(env)); },
 async fetch() { return new Response("VYRON MEDIA discovery worker is active.", { headers: { "content-type": "text/plain" } }); }
};
async function discover(env) {
 const feeds = (env.FEED_URLS || DEFAULT_FEEDS.join(",")).split(",").map(x => x.trim()).filter(Boolean).slice(0, 20);
 for (const feed of feeds) {
  try {
   const response = await fetch(feed, { headers: { "User-Agent": "VYRON-MEDIA-FeedReader/1.0", "Accept": "application/rss+xml, application/atom+xml, application/xml, text/xml" } });
   if (!response.ok) continue;
   const xml = await response.text();
   for (const item of itemsFrom(xml)) {
    const externalId = await digest(item.link);
    await env.DB.prepare("INSERT OR IGNORE INTO discoveries (external_id,title,url,publisher,summary) VALUES (?,?,?,?,?)").bind(externalId, item.title.slice(0, 500), item.link, new URL(feed).hostname, item.summary.slice(0, 2000)).run();
   }
  } catch { /* A failed feed must not stop the remaining feeds. */ }
 }
}
async function digest(value) {
 const bytes = new TextEncoder().encode(value);
 const hash = await crypto.subtle.digest("SHA-256", bytes);
 return [...new Uint8Array(hash)].map(b => b.toString(16).padStart(2, "0")).join("");
}
