# Founders CDI — videos (Remotion)

Separate package: nothing here is bundled into the Next.js app. It reads brand marks and the 3D props from `../public`.

| Composition | Size | Length | Output (in `public/media`) |
|---|---|---|---|
| `HeroLoop` | 1920×1080 | 12 s, seamless loop | `hero-loop-1920.mp4`, `.webm`, `hero-poster.jpg` |
| `HeroLoopSquare` | 1080×1080 | 12 s, seamless loop | `hero-loop-1080sq.mp4`, `.webm`, `hero-poster-1080sq.jpg` |
| `StoryTeaser` | 1080×1920 | 15 s | `story-teaser-1080x1920.mp4`, `story-teaser-poster.jpg` |

Story: the Reading test card resolves (correct / wrong + key / not answered), IELTSPoints fly into the free-seat
ticket, it counts up. The story teaser opens with "Win a free IELTS seat" and ends on founderscdi.uz.

```bash
cd remotion && npm install        # once
npm run render:hero               # from the app folder (platform/)
npm run render:story
npx remotion studio src/index.ts  # preview/edit (from remotion/)
```

Set `REMOTION_BROWSER` to a Chrome headless shell to skip Remotion's own browser download.
