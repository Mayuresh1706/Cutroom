export const maxDuration = 300;

const MODEL = process.env.ANTHROPIC_MODEL || "claude-sonnet-4-6";

/* ------------------------------------------------------------------ */
/*  Shared editorial knowledge injected into every request             */
/* ------------------------------------------------------------------ */
const EXPERT_CONTEXT = `
You are a senior short-form editor and social strategist who has studied what
actually performs for podcast clips and theme pages. Internalise these rules:

WHAT MAKES A CLIP WORK (selection criteria, in priority order):
1. Self-contained: makes sense with zero context. No "as I said earlier".
2. A peak, not a plateau: a contrarian claim, a specific number, a confession,
   a story turn, a "wait, what?" moment. If it could appear on a motivational
   wall calendar, it is too generic — skip it.
3. First 2 seconds are the hook. The clip must open mid-tension, not on setup.
   Prefer cutting IN one sentence later than feels natural.
4. Specificity beats wisdom: "we lost $400k in 6 weeks" beats "failure teaches you".
5. Length: 30–75 seconds is the sweet spot. Under 30 for a single killer line,
   up to 90 only if the story earns every second.
6. Emotional register variety across the set: mix contrarian takes, tactical
   how-tos, personal stories, numbers/receipts, and spicy industry opinions.
7. Loopability and comment-bait are bonuses: clips that end on an open question
   or a claim people will argue with in comments get pushed by the algorithm.

TEXT HOOK RULES (the on-screen overlay / first caption line):
- Under 10 words. Written like a thought, not a headline.
- Formats that work: negative framing ("Stop doing X"), specificity
  ("The £3M mistake nobody talks about"), identity call-outs
  ("If you work in fintech, watch this"), curiosity gaps
  ("He turned down Google. Then this happened."), bold claims stated flat.
- Never clickbait that the clip does not pay off within 15 seconds.

INTRO / COLD-OPEN STYLES (study these precisely):
- CLEO ABRAM: optimistic curiosity. Opens with a big question or surprising
  fact, stacks 2–3 escalating questions, "this is a story about...", fast
  cuts between the best guest soundbites, ends by promising a payoff. Present
  tense, wonder-driven, zero cynicism.
- THE DIARY OF A CEO: tension + credibility montage. Opens on the single most
  emotionally loaded guest line (often mid-sentence), then a rapid montage of
  3–5 escalating soundbites (stakes, numbers, vulnerability), host VO
  establishing who the guest is and why they matter, ends on a cliffhanger
  line cut off before the answer. Dramatic pauses. Music swells implied.
- MY FIRST MILLION: casual, punchy, friends-riffing energy. Opens on the
  wildest business fact or number from the episode, quick banter exchange,
  "in this episode we talk about X, Y and the Z thing that blew my mind".
  No drama, all momentum.

WRITING STYLES FOR POSTS:
- CLEO ABRAM: curious, optimistic, plain language, questions as structure,
  "here's what surprised me", explains like a smart friend, short paragraphs.
- DIARY OF A CEO: emotional stakes first, vulnerability, bold declarative
  lines on their own row, "nobody talks about this", builds to a lesson.
- MY FIRST MILLION: conversational, numbers-forward, "this is a $X billion
  opportunity", irreverent, frameworks with punchy names, feels like a DM.
- A16Z / 20VC STYLE: opens naming the guest + their sharpest insight,
  a bold reframe or contrarian idea, 1–2 selective direct quotes each on
  their own line, tight narrative arc, closing attribution line
  ("Full episode with [guest] — link in comments.").

ALWAYS ground every output in the actual transcript. Quote real lines.
Use real timestamps from the transcript. Never invent content that is not
in the source material. British or American spelling — mirror the transcript.
`;

/* ------------------------------------------------------------------ */
/*  Mode-specific instructions                                         */
/* ------------------------------------------------------------------ */
function buildPrompt(mode, transcript, context) {
  const ctx = context?.trim()
    ? `\nEPISODE CONTEXT (from the user): ${context.trim()}\n`
    : "";

  if (mode === "clips") {
    return `${EXPERT_CONTEXT}
${ctx}
TASK: Analyse the timestamped transcript below and find the 10–15 strongest
cuttable clips for short-form (Reels / TikTok / Shorts) and theme pages.

Return ONLY valid JSON, no markdown fences, matching exactly this schema:
{
  "clips": [
    {
      "rank": 1,
      "title": "internal working title for the editor",
      "start": "HH:MM:SS",
      "end": "HH:MM:SS",
      "duration_seconds": 45,
      "first_line": "the exact transcript line the clip opens on",
      "hooks": ["overlay hook 1", "overlay hook 2", "overlay hook 3"],
      "description": "ready-to-paste caption with 3-5 relevant hashtags",
      "why_it_works": "one sharp sentence on the psychology",
      "clip_type": "contrarian take | story | tactical | numbers | spicy opinion",
      "best_platform": "Instagram Reels | TikTok | YouTube Shorts | LinkedIn video"
    }
  ]
}

Rules:
- Timestamps must come from the transcript. If the transcript has MM:SS
  timestamps, keep that format. Interpolate sensibly for the end time.
- Rank by expected performance, best first.
- Vary clip_type across the set. No two clips covering the same moment.
- Hooks must be under 10 words each and follow the hook rules above.

TRANSCRIPT:
${transcript}`;
  }

  if (mode === "intro") {
    return `${EXPERT_CONTEXT}
${ctx}
TASK: From the full transcript below, construct the single best 50–60 second
cold-open intro for this episode. Blend the best of the Cleo Abram, Diary of
a CEO, and My First Million intro techniques — pick the register that fits
THIS conversation's energy, and say which style is dominant and why.

Return ONLY valid JSON, no markdown fences:
{
  "dominant_style": "e.g. Diary of a CEO with an MFM opener",
  "style_rationale": "one sentence",
  "total_runtime_estimate": "55 seconds",
  "edit_script": [
    {
      "order": 1,
      "type": "SOUNDBITE | HOST VO | TEXT CARD | PAUSE/MUSIC",
      "timestamp": "HH:MM:SS-HH:MM:SS (only for SOUNDBITE, from transcript)",
      "content": "exact transcript quote, or the VO/text-card copy to record",
      "edit_note": "pacing / music / cut direction for the editor",
      "seconds": 6
    }
  ],
  "alternate_cold_opens": [
    "one-line description of a second viable opening soundbite with timestamp",
    "and a third"
  ]
}

Rules:
- SOUNDBITE content must be verbatim from the transcript with real timestamps.
- 6–10 script elements. Seconds must sum to 50–60.
- Open mid-tension. Never open on a greeting or context-setting.
- End on a cliffhanger or a promise, per the styles above.

TRANSCRIPT:
${transcript}`;
  }

  // mode === "social"
  return `${EXPERT_CONTEXT}
${ctx}
TASK: From the transcript below, write ready-to-post social content plus a
distribution plan.

Return ONLY valid JSON, no markdown fences:
{
  "linkedin_posts": [
    { "style": "Cleo Abram", "post": "full post text with line breaks as \\n" },
    { "style": "Diary of a CEO", "post": "..." },
    { "style": "My First Million", "post": "..." },
    { "style": "a16z / 20VC", "post": "..." }
  ],
  "x_posts": [
    { "style": "Cleo Abram", "post": "single tweet or short thread, under 280 chars per tweet, tweets separated by \\n\\n---\\n\\n" },
    { "style": "Diary of a CEO", "post": "..." },
    { "style": "My First Million", "post": "..." },
    { "style": "a16z / 20VC", "post": "..." }
  ],
  "distribution_plan": [
    { "channel": "e.g. Instagram Reels", "play": "specific tactical move for this episode", "timing": "when to post relative to episode launch" }
  ]
}

Rules:
- Every post must be built from real moments, quotes and numbers in the
  transcript. Attribute quotes to the guest.
- LinkedIn posts: 120–250 words, strong first line (it is the preview),
  no hashtags walls (max 3), line breaks for rhythm.
- X posts: lead with the sharpest number or claim.
- Distribution plan: 6–8 plays covering Reels/TikTok/Shorts/LinkedIn/X/
  newsletter/community, sequenced across launch week. Be specific to this
  episode's content, not generic advice.

TRANSCRIPT:
${transcript}`;
}

/* ------------------------------------------------------------------ */
/*  Handler                                                            */
/* ------------------------------------------------------------------ */
export async function POST(req) {
  try {
    const { mode, transcript, context } = await req.json();

    if (!process.env.ANTHROPIC_API_KEY) {
      return Response.json(
        { error: "Missing ANTHROPIC_API_KEY. Add it in Vercel → Settings → Environment Variables." },
        { status: 500 }
      );
    }
    if (!transcript || transcript.trim().length < 200) {
      return Response.json(
        { error: "Transcript is too short. Paste the full timestamped transcript (or fetch it from a YouTube link)." },
        { status: 400 }
      );
    }
    if (!["clips", "intro", "social"].includes(mode)) {
      return Response.json({ error: "Invalid mode." }, { status: 400 });
    }

    // Keep very long transcripts within a sane budget (~150k chars ≈ 40k tokens)
    const trimmed =
      transcript.length > 150000 ? transcript.slice(0, 150000) : transcript;

    const res = await fetch("https://api.anthropic.com/v1/messages", {
      method: "POST",
      headers: {
        "content-type": "application/json",
        "x-api-key": process.env.ANTHROPIC_API_KEY,
        "anthropic-version": "2023-06-01",
      },
      body: JSON.stringify({
        model: MODEL,
        max_tokens: 8000,
        messages: [{ role: "user", content: buildPrompt(mode, trimmed, context) }],
      }),
    });

    const data = await res.json();
    if (!res.ok) {
      return Response.json(
        { error: data?.error?.message || "Anthropic API error." },
        { status: 502 }
      );
    }

    const text = (data.content || [])
      .filter((b) => b.type === "text")
      .map((b) => b.text)
      .join("\n");

    // Parse the JSON the model returned (strip fences defensively)
    const clean = text.replace(/```json|```/g, "").trim();
    let parsed;
    try {
      parsed = JSON.parse(clean);
    } catch {
      const m = clean.match(/\{[\s\S]*\}/);
      if (m) {
        try {
          parsed = JSON.parse(m[0]);
        } catch {
          /* fall through */
        }
      }
    }

    if (!parsed) {
      return Response.json({ raw: text });
    }
    return Response.json(parsed);
  } catch (e) {
    return Response.json(
      { error: e?.message || "Unexpected server error." },
      { status: 500 }
    );
  }
}
