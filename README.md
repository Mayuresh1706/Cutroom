# Cutroom

One episode in, a week of content out. Paste a podcast transcript (or a YouTube
link) and Cutroom generates:

1. **Clip Finder** — 10–15 ranked clips with exact in/out timestamps, three
   on-screen hook options each, a ready-to-paste caption, and the platform
   each clip belongs on.
2. **Cold-Open Builder** — a 50–60 second intro edit script (soundbites with
   timestamps + host VO + text cards + edit notes) in the style of Cleo Abram,
   The Diary of a CEO, or My First Million — whichever fits the conversation.
3. **Posts + Distribution** — LinkedIn and X posts in four voices (Cleo Abram,
   DOAC, MFM, a16z/20VC) plus a launch-week distribution plan.

Built with Next.js. Runs entirely on one Anthropic API key set as an
environment variable — the key never touches the browser.

## Run locally

```bash
npm install
cp .env.example .env.local   # add your ANTHROPIC_API_KEY
npm run dev                  # http://localhost:3000
```

## Deploy: GitHub → Vercel

1. Create a new GitHub repo and push this folder:
   ```bash
   git init
   git add .
   git commit -m "Cutroom v1"
   git branch -M main
   git remote add origin https://github.com/YOUR_USERNAME/cutroom.git
   git push -u origin main
   ```
2. Go to [vercel.com/new](https://vercel.com/new) → **Import** the repo.
   Vercel auto-detects Next.js — no config needed.
3. Before hitting Deploy, open **Environment Variables** and add:
   - `ANTHROPIC_API_KEY` = your key from [console.anthropic.com](https://console.anthropic.com)
   - (optional) `ANTHROPIC_MODEL` = a different Claude model string
4. Deploy. Your tool is live at `https://cutroom-yourname.vercel.app`.

## Notes

- **YouTube auto-fetch is best-effort.** YouTube often blocks caption requests
  from datacenter IPs, so the reliable path is: open the video → description →
  *Show transcript* → copy → paste. The timestamps in the paste are what make
  clip cut points exact.
- **Long episodes** (90+ min) take 30–90 seconds to process and are trimmed to
  ~150k characters to stay within budget.
- **Costs**: each generation is one Claude API call (typically a few cents on
  Sonnet). You pay via your own Anthropic account.
- Works with any timestamped transcript source: YouTube, Riverside, Descript,
  Otter, Whisper output, SRT/VTT pasted as text.
