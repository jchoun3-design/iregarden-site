// Cloudflare Pages Function: /api/popup
// Reads active popup banner from Google Sheet (이레가든빌리지_홈페이지_팝업관리) & caches for 5 minutes
const SHEET_ID = "1Lsqe8wg9p47WroOIB-JuzNMtMJT18B1naRdpE4fHcLY";

function parseCsv(text) {
  const rows = [];
  let row = [];
  let cell = "";
  let inQuotes = false;
  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    if (inQuotes) {
      if (ch === '"' && text[i + 1] === '"') {
        cell += '"';
        i++;
      } else if (ch === '"') {
        inQuotes = false;
      } else {
        cell += ch;
      }
    } else {
      if (ch === '"') {
        inQuotes = true;
      } else if (ch === ",") {
        row.push(cell.trim());
        cell = "";
      } else if (ch === "\n" || ch === "\r") {
        if (ch === "\r" && text[i + 1] === "\n") i++;
        row.push(cell.trim());
        if (row.some(Boolean)) rows.push(row);
        row = [];
        cell = "";
      } else {
        cell += ch;
      }
    }
  }
  if (cell.length > 0 || row.length > 0) {
    row.push(cell.trim());
    if (row.some(Boolean)) rows.push(row);
  }
  return rows;
}

export async function onRequestGet() {
  const CSV_URL = `https://docs.google.com/spreadsheets/d/${SHEET_ID}/gviz/tq?tqx=out:csv`;
  try {
    const res = await fetch(CSV_URL);
    if (!res.ok) throw new Error(`Sheet HTTP ${res.status}`);
    const csv = await res.text();
    const rows = parseCsv(csv);
    if (rows.length < 2) {
      return new Response(JSON.stringify({ banner: null }), {
        headers: { "Content-Type": "application/json; charset=utf-8", "Cache-Control": "public, max-age=300" }
      });
    }

    const headers = rows[0].map(h => h.toLowerCase());
    const idx = (name) => headers.indexOf(name);

    // Current date in KST (YYYY-MM-DD)
    const kst = new Date(Date.now() + 9 * 3600 * 1000);
    const today = `${kst.getUTCFullYear()}-${String(kst.getUTCMonth() + 1).padStart(2, "0")}-${String(kst.getUTCDate()).padStart(2, "0")}`;

    let activeBanner = null;
    for (let i = 1; i < rows.length; i++) {
      const r = rows[i];
      const active = (r[idx("active")] || "").toUpperCase();
      const start = r[idx("start_date")] || "";
      const end = r[idx("end_date")] || "";
      const title = r[idx("title")] || "";
      if (active === "TRUE" && title && (!start || today >= start) && (!end || today <= end)) {
        activeBanner = {
          badge: r[idx("badge")] || "NOTICE",
          title,
          description: r[idx("description")] || "",
          ctaLabel: r[idx("cta_label")] || "",
          ctaUrl: r[idx("cta_url")] || "",
          secondaryLabel: r[idx("secondary_label")] || "",
          secondaryUrl: r[idx("secondary_url")] || ""
        };
        break;
      }
    }

    return new Response(JSON.stringify({ banner: activeBanner, today }), {
      headers: {
        "Content-Type": "application/json; charset=utf-8",
        "Cache-Control": "public, max-age=300"
      }
    });
  } catch (err) {
    return new Response(JSON.stringify({ banner: null, error: String(err) }), {
      status: 200,
      headers: { "Content-Type": "application/json; charset=utf-8" }
    });
  }
}
