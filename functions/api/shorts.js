// Cloudflare Pages Function: /api/shorts
// Fetches 이레가든빌리지 YouTube Shorts & Videos live with multi-source fallback
export async function onRequestGet() {
  const CHANNEL_ID = "UCa9UYF9Rv1y0dvUfHblF4rQ";
  const UPLOADS_PLAYLIST_ID = "UUa9UYF9Rv1y0dvUfHblF4rQ";
  const CHANNEL_HANDLE = "@iregardenvillage";
  const CHANNEL_URL = `https://www.youtube.com/${CHANNEL_HANDLE}`;

  const BROWSER_HEADERS = {
    "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36",
    "Accept": "text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8",
    "Accept-Language": "ko-KR,ko;q=0.9,en-US;q=0.8,en;q=0.7",
    "Cookie": "SOCS=CAESHAgBEhJnd3NfMjAyMzA4MTAtMF9SQzIaAmVuIAEaBgiAo_CmBg; CONSENT=YES+cb"
  };

  const decodeEntities = (str) =>
    (str || "")
      .replace(/&amp;/g, "&")
      .replace(/&lt;/g, "<")
      .replace(/&gt;/g, ">")
      .replace(/&quot;/g, '"')
      .replace(/&#39;/g, "'")
      .replace(/&apos;/g, "'");

  const cleanTitle = (raw) =>
    decodeEntities(raw).replace(/\s*#shorts\b/gi, "").trim() || decodeEntities(raw);

  const parseAtomXml = (xml) => {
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
          dateStr = `${kst.getUTCFullYear()}.${String(kst.getUTCMonth() + 1).padStart(2, "0")}.${String(kst.getUTCDate()).padStart(2, "0")}`;
        }
      }
      items.push({
        videoId,
        title: cleanTitle(rawTitle),
        date: dateStr,
        isShort,
        url: isShort ? `https://www.youtube.com/shorts/${videoId}` : rawUrl,
        thumbnail: `https://i.ytimg.com/vi/${videoId}/hqdefault.jpg`
      });
    }
    return items;
  };

  // Balanced-brace JSON extractor for ytInitialData (handles any trailing JS inside <script>)
  const extractJsonAfterMarker = (html, marker) => {
    const idx = html.indexOf(marker);
    if (idx === -1) return null;
    const start = html.indexOf("{", idx + marker.length);
    if (start === -1) return null;
    let depth = 0;
    let inStr = false;
    let esc = false;
    for (let i = start; i < html.length; i++) {
      const ch = html[i];
      if (inStr) {
        if (esc) {
          esc = false;
        } else if (ch === "\\") {
          esc = true;
        } else if (ch === '"') {
          inStr = false;
        }
      } else {
        if (ch === '"') {
          inStr = true;
        } else if (ch === "{") {
          depth++;
        } else if (ch === "}") {
          depth--;
          if (depth === 0) {
            try {
              return JSON.parse(html.slice(start, i + 1));
            } catch (e) {
              return null;
            }
          }
        }
      }
    }
    return null;
  };

  const extractFromHtml = (html, forceShort) => {
    const items = [];
    const seen = new Set();
    const data =
      extractJsonAfterMarker(html, "var ytInitialData =") ||
      extractJsonAfterMarker(html, 'window["ytInitialData"] =');

    if (data) {
      const walk = (node) => {
        if (!node || typeof node !== "object" || items.length >= 8) return;
        if (Array.isArray(node)) {
          for (const el of node) walk(el);
          return;
        }

        if (node.shortsLockupViewModel) {
          const vm = node.shortsLockupViewModel;
          const vid =
            vm?.onTap?.innertubeCommand?.reelWatchEndpoint?.videoId ||
            vm?.entityId?.replace(/^shorts-shelf-item-/, "");
          const rawTitle =
            vm?.overlayMetadata?.primaryText?.content ||
            vm?.accessibilityText?.split(",")[0] ||
            "이레가든빌리지 쇼츠";
          if (vid && /^[A-Za-z0-9_-]{11}$/.test(vid) && !seen.has(vid)) {
            seen.add(vid);
            items.push({
              videoId: vid,
              title: cleanTitle(rawTitle),
              date: "",
              isShort: true,
              url: `https://www.youtube.com/shorts/${vid}`,
              thumbnail: `https://i.ytimg.com/vi/${vid}/hqdefault.jpg`
            });
          }
        }

        if (node.reelItemRenderer && node.reelItemRenderer.videoId) {
          const r = node.reelItemRenderer;
          const vid = r.videoId;
          const rawTitle = r?.headline?.simpleText || "이레가든빌리지 쇼츠";
          if (!seen.has(vid)) {
            seen.add(vid);
            items.push({
              videoId: vid,
              title: cleanTitle(rawTitle),
              date: "",
              isShort: true,
              url: `https://www.youtube.com/shorts/${vid}`,
              thumbnail: `https://i.ytimg.com/vi/${vid}/hqdefault.jpg`
            });
          }
        }

        if (node.videoRenderer && node.videoRenderer.videoId) {
          const v = node.videoRenderer;
          const vid = v.videoId;
          const rawTitle =
            v?.title?.runs?.map((r) => r.text).join("") ||
            v?.title?.simpleText ||
            "이레가든빌리지 영상";
          const pubText = v?.publishedTimeText?.simpleText || "";
          const isShort = forceShort || /#shorts|쇼츠/i.test(rawTitle);
          if (!seen.has(vid)) {
            seen.add(vid);
            items.push({
              videoId: vid,
              title: cleanTitle(rawTitle),
              date: pubText,
              isShort,
              url: isShort
                ? `https://www.youtube.com/shorts/${vid}`
                : `https://www.youtube.com/watch?v=${vid}`,
              thumbnail: `https://i.ytimg.com/vi/${vid}/hqdefault.jpg`
            });
          }
        }

        for (const key of Object.keys(node)) {
          walk(node[key]);
        }
      };
      walk(data);
    }

    return { items, foundInitialData: Boolean(data) };
  };

  const errors = [];

  // 1 & 2. Try YouTube Atom RSS endpoints
  for (const rssUrl of [
    `https://www.youtube.com/feeds/videos.xml?playlist_id=${UPLOADS_PLAYLIST_ID}`,
    `https://www.youtube.com/feeds/videos.xml?channel_id=${CHANNEL_ID}`
  ]) {
    try {
      const res = await fetch(rssUrl, { headers: BROWSER_HEADERS });
      if (res.ok) {
        const xml = await res.text();
        const items = parseAtomXml(xml);
        if (items.length > 0) {
          return new Response(
            JSON.stringify({ items, source: "rss", channelUrl: CHANNEL_URL, updatedAt: new Date().toISOString() }),
            {
              headers: {
                "Content-Type": "application/json; charset=utf-8",
                "Cache-Control": "public, max-age=900"
              }
            }
          );
        }
      } else {
        errors.push(`RSS ${res.status}`);
      }
    } catch (e) {
      errors.push(String(e));
    }
  }

  // 3. Fallback: Fetch YouTube channel /shorts & /videos pages directly
  const collected = [];
  const seenIds = new Set();
  for (const target of [
    { url: `${CHANNEL_URL}/shorts`, forceShort: true },
    { url: `${CHANNEL_URL}/videos`, forceShort: false }
  ]) {
    try {
      const res = await fetch(target.url, { headers: BROWSER_HEADERS });
      if (res.ok) {
        const html = await res.text();
        const { items, foundInitialData } = extractFromHtml(html, target.forceShort);
        if (!foundInitialData) errors.push(`noData(${target.url.split("/").pop()}:${html.length})`);
        for (const item of items) {
          if (!seenIds.has(item.videoId) && collected.length < 8) {
            seenIds.add(item.videoId);
            collected.push(item);
          }
        }
      } else {
        errors.push(`HTML ${res.status}`);
      }
    } catch (e) {
      errors.push(String(e));
    }
  }

  return new Response(
    JSON.stringify({
      items: collected,
      source: collected.length > 0 ? "channel_html" : "empty",
      channelUrl: CHANNEL_URL,
      updatedAt: new Date().toISOString(),
      ...(collected.length === 0 && errors.length ? { error: errors.join(" | ") } : {})
    }),
    {
      status: 200,
      headers: {
        "Content-Type": "application/json; charset=utf-8",
        "Cache-Control": collected.length > 0 ? "public, max-age=900" : "no-store"
      }
    }
  );
}
