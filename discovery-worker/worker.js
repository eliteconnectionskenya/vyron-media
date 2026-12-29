const DEFAULT_FEEDS = [
  "https://www.nasa.gov/feed/",
  "https://www.who.int/rss-feeds/news-english.xml",
  "https://www.un.org/en/rss.xml"
];

const AI_MODEL = "@cf/meta/llama-3.2-3b-instruct";
const MAX_DRAFTS_PER_RUN = 2;

function decode(value) {
  return value.replace(/<!\\[CDATA\\[([\\s\\S]*?)\\]\\]>/g, "$1")
    .replace(/<[^>]+>/g, " ").replace(/&amp;/g, "&").replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'").replace(/&lt;/g, "<").replace(/&gt;/g, ">").trim();
}
function tagValue(xml, tag) {
  const m = xml.match(new RegExp("<" + tag + "(?:\\\\s[^>]*)?>([\\\\s\\S]*?)<\\\\/" + tag + ">", "i"));
  return m ? decode(m[1]) : "";
}
function parseItems(xml) {
  const chunks = [...xml.matchAll(/<(item|entry)(?:\\s[^>]*)?>([\\s\\S]*?)<\\/\\1>/gi)].map(m => m[2]);
  return chunks.slice(0, 30).map(chunk => {
    const title = tagValue(chunk, "title");
    const href = chunk.match(/<link[^>]*href=["']([^"']+)["'][^>]*\\/?>/i);
    const link = href ? href[1] : tagValue(chunk, "link") || tagValue(chunk, "guid");
    const summary = tagValue(chunk, "description") || tagValue(chunk, "summary") || tagValue(chunk, "content");
    return { title, link, summary };
  }).filter(item => item.title && /^https?:\\/\\//i.test(item.link));
}
function slugify(value) {
  return value.toLowerCase().normalize("NFKD").replace(/[\\u0300-\\u036f]/g, "")
    .replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 75) || "story";
}
function categoryFor(text) {
  const t = text.toLowerCase();
  if (/africa|kenya|nairobi|uganda|tanzania|nigeria|ethiopia|ghana|south africa/.test(t)) return "Africa";
  if (/business|company|market|econom|trade|startup|finance/.test(t)) return "Business";
  if (/technology|software|artificial intelligence|\bai\b|cyber|digital/.test(t)) return "Technology";
  if (/science|research|space|nasa|climate|environment/.test(t)) return "Science";
  if (/culture|music|film|art|heritage|entertainment/.test(t)) return "Culture";
  return "World";
}
function extractText(result) {
  if (typeof result === "string") return result;
  return result?.response || result?.result || result?.output || "";
}
function parseJson(text) {
  const clean = String(text).replace(/^\s*```(?:json)?/i, "").replace(/```\s*$/, "").trim();
  const start = clean.indexOf("{");
  const end = clean.lastIndexOf("}");
  if (start < 0 || end <= start) throw new Error("AI did not return valid JSON.");
  return JSON.parse(clean.slice(start, end + 1));
}

export default {
  async scheduled(_event, env, ctx) {
    ctx.waitUntil(runPipeline(env));
  },
  async fetch() {
    return new Response("VYRON MEDIA discovery and AI draft worker is active.");
  }
};

async function runPipeline(env) {
  if (!env.DB) throw new Error("D1 binding missing: variable name must be DB.");
  await discover(env);
  if (!env.AI) throw new Error("Workers AI binding missing: add AI binding named AI.");
  await generateDrafts(env);
}

async function discover(env) {
  const feeds = (env.FEED_URLS || DEFAULT_FEEDS.join(",")).split(",").map(x => x.trim()).filter(Boolean).slice(0, 20);
  for (const feed of feeds) {
    try {
      const response = await fetch(feed, { headers: { "User-Agent": "VYRON-MEDIA-FeedReader/1.0", "Accept": "application/rss+xml, application/atom+xml, application/xml, text/xml" } });
      if (!response.ok) continue;
      const xml = await response.text();
      for (const item of parseItems(xml)) {
        const externalId = await digest(item.link);
        await env.DB.prepare("INSERT OR IGNORE INTO discoveries (external_id,title,url,publisher,summary,category) VALUES (?,?,?,?,?,?)")
          .bind(externalId, item.title.slice(0, 500), item.link, new URL(feed).hostname, item.summary.slice(0, 2000), categoryFor(item.title + " " + item.summary)).run();
      }
    } catch (error) {
      console.error("Feed discovery failed:", feed, String(error));
    }
  }
}

async function generateDrafts(env) {
  const { results = [] } = await env.DB.prepare(
    "SELECT id,title,url,publisher,summary,category FROM discoveries WHERE status='new' AND length(trim(summary)) >= 80 ORDER BY discovered_at DESC LIMIT ?"
  ).bind(MAX_DRAFTS_PER_RUN).all();

  for (const item of results) {
    try {
      const prompt = `You are an assistant editor for VYRON MEDIA. Create a cautious, original NEWS ARTICLE DRAFT using ONLY the supplied source title and summary. Do not add outside facts, dates, names, quotes, statistics, causes, outcomes or background not present in the supplied material. Do not copy phrases from the source. If the source material is too thin to support a meaningful article, return {"sufficient":false,"reason":"..."} and nothing else. Otherwise return valid JSON only with keys: sufficient (true), title, category (one of World, Business, Technology, Science, Culture, Africa), excerpt (one or two sentences), body (4-7 concise paragraphs), seo_title, seo_description. Attribute claims to the named publisher where appropriate. State clearly in the body that this is based on the source report and requires editorial verification. Never present unverified claims as established fact.\n\nSOURCE PUBLISHER: ${item.publisher}\nSOURCE TITLE: ${item.title}\nSOURCE SUMMARY: ${item.summary}\nSOURCE URL: ${item.url}`;
      const result = await env.AI.run(AI_MODEL, { prompt, max_tokens: 900, temperature: 0.2 });
      const draft = parseJson(extractText(result));
      if (!draft.sufficient || !draft.title || !draft.body || !draft.excerpt) {
        await env.DB.prepare("UPDATE discoveries SET status='reviewed' WHERE id=?").bind(item.id).run();
        continue;
      }
      const slug = slugify(draft.title) + "-" + item.id;
      const now = new Date().toISOString();
      await env.DB.prepare(
        "INSERT OR IGNORE INTO articles (title,slug,category,excerpt,body,status,source_url,author,seo_title,seo_description,updated_at) VALUES (?,?,?,?,?,'draft',?,'VYRON MEDIA AI Desk',?,?,?)"
      ).bind(
        String(draft.title).slice(0, 250), slug,
        ["World","Business","Technology","Science","Culture","Africa"].includes(draft.category) ? draft.category : item.category,
        String(draft.excerpt).slice(0, 500), String(draft.body).slice(0, 12000),
        item.url, String(draft.seo_title || draft.title).slice(0, 250),
        String(draft.seo_description || draft.excerpt).slice(0, 320), now
      ).run();
      await env.DB.prepare("UPDATE discoveries SET status='converted' WHERE id=?").bind(item.id).run();
    } catch (error) {
      console.error("AI draft generation failed for discovery", item.id, String(error));
    }
  }
}

async function digest(value) {
  const bytes = new TextEncoder().encode(value);
  const hash = await crypto.subtle.digest("SHA-256", bytes);
  return [...new Uint8Array(hash)].map(b => b.toString(16).padStart(2, "0")).join("");
}
