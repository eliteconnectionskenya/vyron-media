const DEFAULT_FEEDS = [
  "https://www.nasa.gov/feed/",
  "https://www.who.int/rss-feeds/news-english.xml",
  "https://www.un.org/en/rss.xml"
];
function decode(value) {
  return value.replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, "$1").replace(/<[^>]+>/g, " ")
    .replace(/&amp;/g, "&").replace(/&quot;/g, '"').replace(/&#39;/g, "'")
    .replace(/&lt;/g, "<").replace(/&gt;/g, ">").trim();
}
function tagValue(xml, tag) {
  const m = xml.match(new RegExp("<" + tag + "(?:\\s[^>]*)?>([\\s\\S]*?)<\\/" + tag + ">", "i"));
  return m ? decode(m[1]) : "";
}
function parseItems(xml) {
  const chunks = [...xml.matchAll(/<(item|entry)(?:\s[^>]*)?>([\s\S]*?)<\/\1>/gi)].map(m => m[2]);
  return chunks.slice(0, 30).map(chunk => {
    const title = tagValue(chunk, "title");
    const href = chunk.match(/<link[^>]*href=["']([^"']+)["'][^>]*\/?>/i);
    const link = href ? href[1] : tagValue(chunk, "link") || tagValue(chunk, "guid");
    const summary = tagValue(chunk, "description") || tagValue(chunk, "summary") || tagValue(chunk, "content");
    return { title, link, summary };
  }).filter(item => item.title && /^https?:\/\//i.test(item.link));
}
export default {
  async scheduled(_event, env, ctx) { ctx.waitUntil(discover(env)); },
  async fetch() { return new Response("VYRON MEDIA discovery worker is active."); }
};
async function discover(env) {
  if (!env.DB) throw new Error("Bind the D1 database as DB.");
  const feeds = (env.FEED_URLS || DEFAULT_FEEDS.join(",")).split(",").map(x => x.trim()).filter(Boolean).slice(0, 20);
  for (const feed of feeds) {
    try {
      const response = await fetch(feed, { headers: { "User-Agent": "VYRON-MEDIA-FeedReader/1.0", "Accept": "application/rss+xml, application/atom+xml, application/xml, text/xml" } });
      if (!response.ok) continue;
      const xml = await response.text();
      for (const item of parseItems(xml)) {
        const externalId = await digest(item.link);
        await env.DB.prepare("INSERT OR IGNORE INTO discoveries (external_id,title,url,publisher,summary) VALUES (?,?,?,?,?)")
          .bind(externalId, item.title.slice(0, 500), item.link, new URL(feed).hostname, item.summary.slice(0, 2000)).run();
      }
    } catch (error) { /* Continue when an individual feed is unavailable. */ }
  }
}
async function digest(value) {
  const bytes = new TextEncoder().encode(value);
  const hash = await crypto.subtle.digest("SHA-256", bytes);
  return [...new Uint8Array(hash)].map(b => b.toString(16).padStart(2, "0")).join("");
}
