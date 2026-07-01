export const maxDuration = 60;

/* Transcript fetch, two layers:
   1. Supadata API (reliable, works from Vercel) — needs SUPADATA_API_KEY env var
   2. Direct YouTube scrape fallback (best-effort, often blocked from servers) */

function extractVideoId(url) {
  try {
    const u = new URL(url);
    if (u.hostname.includes("youtu.be")) return u.pathname.slice(1).split("/")[0];
    if (u.searchParams.get("v")) return u.searchParams.get("v");
    const m = u.pathname.match(/\/(shorts|embed|live)\/([\w-]{11})/);
    if (m) return m[2];
  } catch {}
  const m = String(url).match(/[\w-]{11}/);
  return m ? m[0] : null;
}

function fmt(seconds) {
  const s = Math.floor(seconds % 60);
  const m = Math.floor((seconds / 60) % 60);
  const h = Math.floor(seconds / 3600);
  const p = (n) => String(n).padStart(2, "0");
  return h > 0 ? `${p(h)}:${p(m)}:${p(s)}` : `${p(m)}:${p(s)}`;
}

async function viaSupadata(videoUrl) {
  const key = process.env.SUPADATA_API_KEY;
  if (!key) return null;
  const r = await fetch(
    `https://api.supadata.ai/v1/youtube/transcript?url=${encodeURIComponent(videoUrl)}`,
    { headers: { "x-api-key": key } }
  );
  if (!r.ok) return null;
  const d = await r.json();
  const content = d.content || d.transcript;
  if (!Array.isArray(content) || !content.length) return null;
  return content
    .map((c) => {
      const start = (c.offset ?? c.start ?? 0) / (c.offset != null ? 1000 : 1);
      const text = String(c.text || "").replace(/\n/g, " ").trim();
      return text ? `[${fmt(start)}] ${text}` : null;
    })
    .filter(Boolean)
    .join("\n");
}

async function viaDirect(id) {
  const watch = await fetch(`https://www.youtube.com/watch?v=${id}`, {
    headers: {
      "user-agent":
        "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0 Safari/537.36",
      "accept-language": "en-US,en;q=0.9",
    },
  });
  const html = await watch.text();
  const capMatch = html.match(/"captionTracks":(\[.*?\])/);
  if (!capMatch) return null;
  const tracks = JSON.parse(capMatch[1]);
  const track =
    tracks.find((t) => t.languageCode?.startsWith("en") && !t.kind) ||
    tracks.find((t) => t.languageCode?.startsWith("en")) ||
    tracks[0];
  const capRes = await fetch(`${track.baseUrl}&fmt=json3`);
  const cap = await capRes.json();
  const lines = (cap.events || [])
    .filter((e) => e.segs)
    .map((e) => {
      const text = e.segs.map((s) => s.utf8).join("").replace(/\n/g, " ").trim();
      return text ? `[${fmt((e.tStartMs || 0) / 1000)}] ${text}` : null;
    })
    .filter(Boolean);
  return lines.length ? lines.join("\n") : null;
}

export async function POST(req) {
  try {
    const { url } = await req.json();
    const id = extractVideoId(url || "");
    if (!id) {
      return Response.json(
        { error: "Could not read a YouTube video ID from that link." },
        { status: 400 }
      );
    }
    const videoUrl = `https://www.youtube.com/watch?v=${id}`;

    let transcript = null;
    try { transcript = await viaSupadata(videoUrl); } catch {}
    if (!transcript) {
      try { transcript = await viaDirect(id); } catch {}
    }

    if (!transcript) {
      const hasKey = !!process.env.SUPADATA_API_KEY;
      return Response.json(
        {
          error: hasKey
            ? "No transcript found for this video (it may have captions disabled). Paste the transcript instead."
            : "Auto-fetch failed. Add a free SUPADATA_API_KEY in Vercel to make this reliable, or paste the transcript (YouTube → Show transcript → copy).",
        },
        { status: 422 }
      );
    }

    return Response.json({ transcript, videoId: id });
  } catch (e) {
    return Response.json(
      { error: "Could not fetch that transcript. Paste it instead." },
      { status: 422 }
    );
  }
}
