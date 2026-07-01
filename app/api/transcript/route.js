export const maxDuration = 60;

/* Best-effort YouTube caption fetch. YouTube frequently blocks datacenter
   IPs, so the UI always offers paste-a-transcript as the reliable path. */

function extractVideoId(url) {
  try {
    const u = new URL(url);
    if (u.hostname.includes("youtu.be")) return u.pathname.slice(1).split("/")[0];
    if (u.searchParams.get("v")) return u.searchParams.get("v");
    const m = u.pathname.match(/\/(shorts|embed|live)\/([\w-]{11})/);
    if (m) return m[2];
  } catch {
    /* not a URL */
  }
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

export async function POST(req) {
  try {
    const { url } = await req.json();
    const id = extractVideoId(url || "");
    if (!id) {
      return Response.json({ error: "Could not read a YouTube video ID from that link." }, { status: 400 });
    }

    const watch = await fetch(`https://www.youtube.com/watch?v=${id}`, {
      headers: {
        "user-agent":
          "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0 Safari/537.36",
        "accept-language": "en-US,en;q=0.9",
      },
    });
    const html = await watch.text();

    const capMatch = html.match(/"captionTracks":(\[.*?\])/);
    if (!capMatch) {
      return Response.json(
        { error: "YouTube did not return captions for this video from the server. Paste the transcript instead (open the video → ⋯ → Show transcript → copy)." },
        { status: 422 }
      );
    }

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

    if (!lines.length) {
      return Response.json(
        { error: "Captions came back empty. Paste the transcript instead." },
        { status: 422 }
      );
    }

    return Response.json({ transcript: lines.join("\n"), videoId: id });
  } catch (e) {
    return Response.json(
      { error: "Could not fetch that transcript automatically. Paste it instead (YouTube → ⋯ → Show transcript → copy)." },
      { status: 422 }
    );
  }
}
