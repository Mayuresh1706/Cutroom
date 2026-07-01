"use client";

import { useEffect, useState } from "react";

const TABS = [
  { id: "clips", label: "01 · CLIP FINDER" },
  { id: "intro", label: "02 · COLD-OPEN BUILDER" },
  { id: "social", label: "03 · POSTS + DISTRIBUTION" },
  { id: "history", label: "04 · HISTORY" },
];

const HISTORY_KEY = "cutroom_history_v1";
const MODE_NAMES = { clips: "Clips", intro: "Cold open", social: "Posts" };

function loadHistory() {
  try { return JSON.parse(localStorage.getItem(HISTORY_KEY)) || []; } catch { return []; }
}
function saveHistory(list) {
  // keep newest 40; if the browser storage is full, drop oldest until it fits
  let l = list.slice(0, 40);
  while (l.length) {
    try { localStorage.setItem(HISTORY_KEY, JSON.stringify(l)); return l; }
    catch { l = l.slice(0, l.length - 1); }
  }
  return l;
}

const TAB_COPY = {
  clips: {
    h: "Find the 10–15 cuts hiding in this episode.",
    p: "Ranked clips with exact in/out timestamps, three overlay hooks each, a ready caption and the platform it belongs on.",
    btn: "Find my clips",
  },
  intro: {
    h: "Build the 50–60 second cold open.",
    p: "An edit-ready intro script pulling real soundbites with timestamps, in the register of Cleo Abram, Diary of a CEO or My First Million — whichever fits this conversation.",
    btn: "Build the cold open",
  },
  social: {
    h: "Write the launch-week posts.",
    p: "LinkedIn and X posts in four voices — Cleo Abram, Diary of a CEO, My First Million and a16z — plus a distribution plan sequenced across the week.",
    btn: "Write the posts",
  },
};

function useTimecode() {
  const [tc, setTc] = useState("00:00:00:00");
  useEffect(() => {
    const start = Date.now();
    const id = setInterval(() => {
      const ms = Date.now() - start;
      const f = Math.floor((ms % 1000) / 40);
      const s = Math.floor(ms / 1000) % 60;
      const m = Math.floor(ms / 60000) % 60;
      const h = Math.floor(ms / 3600000);
      const p = (n) => String(n).padStart(2, "0");
      setTc(`${p(h)}:${p(m)}:${p(s)}:${p(f)}`);
    }, 120);
    return () => clearInterval(id);
  }, []);
  return tc;
}

function CopyBtn({ text, label = "Copy" }) {
  const [done, setDone] = useState(false);
  return (
    <button
      className="copy"
      onClick={async () => {
        await navigator.clipboard.writeText(text);
        setDone(true);
        setTimeout(() => setDone(false), 1500);
      }}
    >
      {done ? "Copied ✓" : label}
    </button>
  );
}

export default function Home() {
  const tc = useTimecode();
  const [tab, setTab] = useState("clips");
  const [url, setUrl] = useState("");
  const [transcript, setTranscript] = useState("");
  const [context, setContext] = useState("");
  const [fetching, setFetching] = useState(false);
  const [loading, setLoading] = useState(false);
  const [status, setStatus] = useState(null); // {kind:'ok'|'err', msg}
  const [result, setResult] = useState(null);
  const [history, setHistory] = useState([]);

  useEffect(() => { setHistory(loadHistory()); }, []);

  function addToHistory(mode, data) {
    const entry = {
      id: Date.now(),
      mode,
      context: context.trim(),
      snippet: transcript.trim().slice(0, 90),
      date: new Date().toLocaleString("en-GB", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" }),
      data,
    };
    setHistory(saveHistory([entry, ...loadHistory()]));
  }

  function openEntry(e) { setResult({ mode: e.mode, data: e.data }); setTab("history"); }
  function deleteEntry(id) {
    const next = loadHistory().filter((e) => e.id !== id);
    setHistory(saveHistory(next));
  }
  function clearHistory() {
    if (confirm("Delete all saved history on this browser?")) {
      localStorage.removeItem(HISTORY_KEY); setHistory([]); setResult(null);
    }
  }

  async function fetchTranscript() {
    setFetching(true);
    setStatus(null);
    try {
      const r = await fetch("/api/transcript", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ url }),
      });
      const d = await r.json();
      if (!r.ok) throw new Error(d.error);
      setTranscript(d.transcript);
      setStatus({ kind: "ok", msg: `Transcript loaded — ${d.transcript.split("\n").length} lines.` });
    } catch (e) {
      setStatus({ kind: "err", msg: e.message });
    } finally {
      setFetching(false);
    }
  }

  async function generate() {
    setLoading(true);
    setStatus(null);
    setResult(null);
    try {
      const r = await fetch("/api/generate", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ mode: tab, transcript, context }),
      });
      const d = await r.json();
      if (!r.ok) throw new Error(d.error);
      setResult({ mode: tab, data: d });
      if (!d.error) addToHistory(tab, d);
    } catch (e) {
      setStatus({ kind: "err", msg: e.message });
    } finally {
      setLoading(false);
    }
  }

  const copy = tab === "history" ? null : TAB_COPY[tab];

  return (
    <div className="wrap">
      <header className="masthead">
        <div className="brand">
          <span className="tally" aria-hidden="true" />
          <h1>Cutroom</h1>
        </div>
        <span className="timecode">SESSION {tc}</span>
      </header>

      <section className="hero">
        <h2>
          One episode in. <em>A week of content</em> out.
        </h2>
        <p>
          Drop a transcript from any podcast. Cutroom finds the cuts, writes the
          hooks, builds the cold open and drafts the posts — like a short-form
          editor who has watched everything that works.
        </p>

        <nav className="tabs" role="tablist">
          {TABS.map((t) => (
            <button
              key={t.id}
              role="tab"
              aria-selected={tab === t.id}
              className={`tab ${tab === t.id ? "active" : ""}`}
              onClick={() => {
                setTab(t.id);
                setResult(null);
                setStatus(null);
              }}
            >
              {t.label}
            </button>
          ))}
        </nav>
      </section>

      {tab === "history" && (
        <section className="deck">
          <label>Saved generations (stored in this browser)</label>
          {history.length === 0 && (
            <p className="hint">Nothing saved yet — every generation is saved here automatically from now on.</p>
          )}
          <div className="results" style={{ marginTop: 10 }}>
            {history.map((e) => (
              <article className="edl" key={e.id}>
                <div className="edl-head">
                  <span className="edl-rank">{MODE_NAMES[e.mode] || e.mode}</span>
                  <span className="edl-meta">{e.date}</span>
                </div>
                <div className="edl-body">
                  <div className="edl-title">{e.context || "Untitled episode"}</div>
                  {e.snippet && <p className="quote">{e.snippet}…</p>}
                  <div className="copybar">
                    <button className="copy" onClick={() => openEntry(e)}>Open</button>
                    <button className="copy" onClick={() => deleteEntry(e.id)}>Delete</button>
                  </div>
                </div>
              </article>
            ))}
          </div>
          {history.length > 0 && (
            <>
              <div className="spacer" />
              <button className="btn btn-ghost" onClick={clearHistory}>Clear all history</button>
            </>
          )}
        </section>
      )}

      {tab !== "history" && (
      <section className="deck">
        <label>YouTube link (optional — auto-fetches captions)</label>
        <div className="row">
          <input
            type="text"
            placeholder="https://www.youtube.com/watch?v=…"
            value={url}
            onChange={(e) => setUrl(e.target.value)}
          />
          <button className="btn btn-ghost" onClick={fetchTranscript} disabled={fetching || !url}>
            {fetching ? "Fetching…" : "Fetch transcript"}
          </button>
        </div>
        <p className="hint">
          If auto-fetch fails (YouTube sometimes blocks servers), open the video
          → description → <strong>Show transcript</strong> → copy and paste below.
          Timestamps in the paste are what make the cut points exact.
        </p>

        <div className="spacer" />

        <label>Transcript (timestamped)</label>
        <textarea
          placeholder={"[00:00] Welcome to the show…\n[00:14] So tell me about the moment you…"}
          value={transcript}
          onChange={(e) => setTranscript(e.target.value)}
        />

        <div className="spacer" />

        <label>Episode context (optional)</label>
        <input
          type="text"
          placeholder="Guest name, show name, audience — e.g. Greig McEwan, CTO of Funding Circle, on Work in Fintech"
          value={context}
          onChange={(e) => setContext(e.target.value)}
        />

        <div className="spacer" />
        <p className="hint" style={{ marginBottom: 10 }}>{copy.p}</p>
        <button className="btn btn-primary" onClick={generate} disabled={loading || transcript.trim().length < 200}>
          {loading ? "Cutting…" : copy.btn}
        </button>

        {status && <p className={`status ${status.kind}`}>{status.msg}</p>}
        {loading && (
          <p className="status ok">
            Reading the full transcript — this takes 30–90 seconds for a long episode.
          </p>
        )}
      </section>
      )}

      {result && <Results mode={result.mode} data={result.data} />}

      <footer>
        <span>Cutroom · built for theme pages & podcast teams</span>
        <span className="timecode">CUT / HOOK / POST / REPEAT</span>
      </footer>
    </div>
  );
}

/* ------------------------------------------------------------------ */

function Results({ mode, data }) {
  if (data.raw) {
    return (
      <div className="results">
        <h3 className="section-h">Output</h3>
        <pre className="raw">{data.raw}</pre>
      </div>
    );
  }

  if (mode === "clips" && data.clips) {
    return (
      <div className="results">
        <h3 className="section-h">{data.clips.length} clips, ranked</h3>
        {data.clips.map((c, i) => (
          <article className="edl" key={i}>
            <div className="edl-head">
              <span className="edl-rank">#{c.rank ?? i + 1}</span>
              <span className="edl-tc">
                {c.start}
                <span>→</span>
                {c.end}
              </span>
              <span className="edl-meta">
                {c.duration_seconds}s · {c.clip_type} · {c.best_platform}
              </span>
            </div>
            <div className="edl-body">
              <div className="edl-title">{c.title}</div>
              {c.first_line && <p className="quote">Opens on: “{c.first_line}”</p>}
              <div>
                <span className="klabel">Overlay hooks</span>
                <div className="hook-list">
                  {(c.hooks || []).map((h, j) => (
                    <div className="hook" key={j}>{h}</div>
                  ))}
                </div>
              </div>
              <div>
                <span className="klabel">Caption</span>
                <p>{c.description}</p>
              </div>
              <div>
                <span className="klabel">Why it works</span>
                <p style={{ color: "var(--muted)" }}>{c.why_it_works}</p>
              </div>
              <div className="copybar">
                <CopyBtn text={`${c.start} - ${c.end}`} label="Copy timestamps" />
                <CopyBtn text={(c.hooks || []).join("\n")} label="Copy hooks" />
                <CopyBtn text={c.description || ""} label="Copy caption" />
              </div>
            </div>
          </article>
        ))}
      </div>
    );
  }

  if (mode === "intro" && data.edit_script) {
    return (
      <div className="results">
        <h3 className="section-h">Cold open · {data.total_runtime_estimate}</h3>
        <article className="edl">
          <div className="edl-head">
            <span className="edl-meta">
              STYLE: {data.dominant_style} — {data.style_rationale}
            </span>
          </div>
          <div className="edl-body">
            {data.edit_script.map((s, i) => (
              <div className="script-row" key={i}>
                <span className="script-type">
                  {s.type}
                  <br />
                  {s.seconds ? `${s.seconds}s` : ""}
                </span>
                <div>
                  {s.timestamp && <div className="script-tc">{s.timestamp}</div>}
                  <div className="script-content">{s.content}</div>
                  {s.edit_note && <div className="script-note">✂ {s.edit_note}</div>}
                </div>
              </div>
            ))}
            <div className="copybar">
              <CopyBtn
                label="Copy full script"
                text={data.edit_script
                  .map((s) => `${s.type} ${s.timestamp || ""} (${s.seconds || "?"}s)\n${s.content}\nNOTE: ${s.edit_note || "-"}`)
                  .join("\n\n")}
              />
            </div>
          </div>
        </article>
        {data.alternate_cold_opens?.length > 0 && (
          <>
            <h3 className="section-h">Alternate cold opens</h3>
            <article className="edl">
              <div className="edl-body">
                {data.alternate_cold_opens.map((a, i) => (
                  <p key={i} className="quote">{a}</p>
                ))}
              </div>
            </article>
          </>
        )}
      </div>
    );
  }

  if (mode === "social" && (data.linkedin_posts || data.x_posts)) {
    return (
      <div className="results">
        <h3 className="section-h">LinkedIn</h3>
        {(data.linkedin_posts || []).map((p, i) => (
          <article className="edl" key={`li-${i}`}>
            <div className="edl-body">
              <span className="style-tag">{p.style}</span>
              <div className="post">{p.post}</div>
              <div className="copybar">
                <CopyBtn text={p.post} label="Copy post" />
              </div>
            </div>
          </article>
        ))}

        <h3 className="section-h">X / Twitter</h3>
        {(data.x_posts || []).map((p, i) => (
          <article className="edl" key={`x-${i}`}>
            <div className="edl-body">
              <span className="style-tag">{p.style}</span>
              <div className="post">{p.post}</div>
              <div className="copybar">
                <CopyBtn text={p.post} label="Copy post" />
              </div>
            </div>
          </article>
        ))}

        {data.distribution_plan?.length > 0 && (
          <>
            <h3 className="section-h">Distribution plan</h3>
            <article className="edl">
              <div className="edl-body">
                {data.distribution_plan.map((d, i) => (
                  <div className="dist-row" key={i}>
                    <span className="dist-channel">{d.channel}</span>
                    <div>
                      <div>{d.play}</div>
                      <div className="dist-timing">{d.timing}</div>
                    </div>
                  </div>
                ))}
              </div>
            </article>
          </>
        )}
      </div>
    );
  }

  return (
    <div className="results">
      <pre className="raw">{JSON.stringify(data, null, 2)}</pre>
    </div>
  );
}
