// Cloudflare Pages Function: /api/news
// Fetches 이레가든빌리지 Naver Blog official RSS feed live & caches for 15 minutes
export async function onRequestGet() {
  const RSS_URL = "https://rss.blog.naver.com/ire-garden.xml";
  try {
    const res = await fetch(RSS_URL, {
      headers: { "User-Agent": "Mozilla/5.0 (compatible; IregardenSite/1.0)" }
    });
    if (!res.ok) throw new Error(`RSS HTTP ${res.status}`);
    const xml = await res.text();

    const items = [];
    const itemRegex = /<item>([\s\S]*?)<\/item>/gi;
    let match;
    while ((match = itemRegex.exec(xml)) !== null && items.length < 12) {
      const block = match[1];
      const getTag = (tag) => {
        const m = new RegExp(`<${tag}[^>]*>([\\s\\S]*?)<\\/${tag}>`, "i").exec(block);
        if (!m) return "";
        return m[1].replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, "$1").trim();
      };
      const title = getTag("title")
        .replace(/&amp;/g, "&").replace(/&lt;/g, "<").replace(/&gt;/g, ">")
        .replace(/&quot;/g, '"').replace(/&#39;/g, "'");
      const rawLink = getTag("link").split("?")[0];
      const pubDate = getTag("pubDate");
      let dateStr = "";
      if (pubDate) {
        const d = new Date(pubDate);
        if (!isNaN(d.getTime())) {
          const kst = new Date(d.getTime() + 9 * 3600 * 1000);
          const yy = kst.getUTCFullYear();
          const mm = String(kst.getUTCMonth() + 1).padStart(2, "0");
          const dd = String(kst.getUTCDate()).padStart(2, "0");
          dateStr = `${yy}.${mm}.${dd}`;
        }
      }
      let category = "이레가든 소식";
      if (/클래스|공유학교|수업|아카데미|체험/.test(title)) category = "가드닝 클래스";
      else if (/꽃다발|꽃바구니|졸업식|어버이날|스승의날|플라워/.test(title)) category = "플라워";
      else if (/식물|율마|허브|정원|다육|관엽/.test(title)) category = "식물도감";

      if (title && rawLink) {
        items.push({ category, title, date: dateStr, url: rawLink });
      }
    }

    return new Response(JSON.stringify({ items, updatedAt: new Date().toISOString() }), {
      headers: {
        "Content-Type": "application/json; charset=utf-8",
        "Cache-Control": "public, max-age=900"
      }
    });
  } catch (err) {
    return new Response(JSON.stringify({ items: [], error: String(err) }), {
      status: 200,
      headers: { "Content-Type": "application/json; charset=utf-8" }
    });
  }
}
