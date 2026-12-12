// Cloudflare Pages Function: /api/shorts
// Fetches 이레가든빌리지 YouTube official Atom RSS feed live & caches for 15 minutes
export async function onRequestGet() {
  const CHANNEL_ID = "UCa9UYF9Rv1y0dvUfHblF4rQ";
  const CHANNEL_URL = "https://www.youtube.com/@iregardenvillage";
  const RSS_URL = `https://www.youtube.com/feeds/videos.xml?channel_id=${CHANNEL_ID}`;

  try {
    const res = await fetch(RSS_URL, {
      headers: {
        "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36",
        "Accept": "application/atom+xml, application/xml, text/xml;q=0.9, */*;q=0.8"
      }
    });
    if (!res.ok) throw new Error(`YouTube RSS HTTP ${res.status}`);
    const xml = await res.text();

    const decodeEntities = (str) =>
      str
        .replace(/&amp;/g, "&")
        .replace(/&lt;/g, "<")
        .replace(/&gt;/g, ">")
        .replace(/&quot;/g, '"')
        .replace(/&#39;/g, "'")
        .replace(/&apos;/g, "'");

    const items = [];
    const entryRegex = /<entry>([\s\S]*?)<\/entry>/gi;
    let match;

    while ((match = entryRegex.exec(xml)) !== null && items.length < 8) {
      const block = match[1];
      const getTag = (tag) => {
        const m = new RegExp(`<${tag}[^>]*>([\\s\\S]*?)<\\/${tag}>`, "i").exec(block);
        return m ? decodeEntities(m[1].trim()) : "";
      };

      const videoId = getTag("yt:videoId");
      if (!videoId) continue;

      const rawTitle = getTag("title");
      const published = getTag("published");
      const linkMatch = /<link[^>]+rel=["']alternate["'][^>]+href=["']([^"']+)["']/i.exec(block);
      const rawUrl = linkMatch ? linkMatch[1] : `https://www.youtube.com/watch?v=${videoId}`;
      const isShort = /\/shorts\//i.test(rawUrl) || /#shorts|쇼츠/i.test(rawTitle);

      let dateStr = "";
      if (published) {
        const d = new Date(published);
        if (!isNaN(d.getTime())) {
          const kst = new Date(d.getTime() + 9 * 3600 * 1000);
          const yy = kst.getUTCFullYear();
          const mm = String(kst.getUTCMonth() + 1).padStart(2, "0");
          const dd = String(kst.getUTCDate()).padStart(2, "0");
          dateStr = `${yy}.${mm}.${dd}`;
        }
      }

      items.push({
        videoId,
        title: rawTitle.replace(/\s*#shorts\b/gi, "").trim() || rawTitle,
        date: dateStr,
        isShort,
        url: isShort ? `https://www.youtube.com/shorts/${videoId}` : rawUrl,
        thumbnail: `https://i.ytimg.com/vi/${videoId}/hqdefault.jpg`
      });
    }

    return new Response(
      JSON.stringify({ items, channelUrl: CHANNEL_URL, updatedAt: new Date().toISOString() }),
      {
        headers: {
          "Content-Type": "application/json; charset=utf-8",
          "Cache-Control": "public, max-age=900"
        }
      }
    );
  } catch (err) {
    return new Response(
      JSON.stringify({ items: [], channelUrl: CHANNEL_URL, error: String(err) }),
      {
        status: 200,
        headers: { "Content-Type": "application/json; charset=utf-8" }
      }
    );
  }
}
