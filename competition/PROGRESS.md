# Competition progress (Avishkar 2026-27)

Companion tracker for the app work: [../MOBILE_PROGRESS.md](../MOBILE_PROGRESS.md).
Rules: [RULES_CHECKLIST.md](RULES_CHECKLIST.md). Project guide: [../CLAUDE.md](../CLAUDE.md).

Status key: `[ ]` todo · `[~]` in progress · `[x]` done and verified · `[!]` blocked (reason given)

## Entry

- Category 1: Humanities, Languages and Fine Arts · Level 1: Undergraduate
- Working title (generic, no identity): *Fair Fares, Plain Words: A Multilingual Digital Intervention for
  Fare Transparency in Mumbai's Auto-Rickshaw Commute*

## Tasks

| Task | Commit | Status | Next step |
|---|---|---|---|
| Rules checklist | 1 | [x] | Tick per deliverable |
| Open questions listed for the team | 1 | [x] | Team confirms with the Teacher Co-ordinator |
| Avishkar Demo Mode (offline, labelled, reset, walkthrough, keep-awake) | 7 | [ ] | |
| Polite-script player (EN/HI/MR, TTS, polite/firm, transliteration) | 7 | [ ] | |
| Pictorial tariff card + Driver view | 7 | [ ] | |
| "Why this fare" breakdown in 3 languages | 7 | [ ] | |
| Accessibility (large text, labels, colour-blind-safe verdicts, one-handed) | 7 | [ ] | |
| Aggregate civic view with masked plates | 7 | [ ] | |
| Verified literature (`research/literature.md`) | 8 | [ ] | Real sources only |
| Current official tariff verified and cited | 8 | [ ] | Update fare engine + tests if rates differ |
| Proposal, hypotheses, methods, ethics | 8 | [ ] | |
| Instruments: survey EN/HI/MR, interview guide, pilot log, consent forms | 8 | [ ] | |
| Analysis pipelines (run on empty data, refuse to export placeholders) | 8 | [ ] | |
| `identity-blocklist` template + `scripts/anonymity_check` | 8 | [ ] | Team fills the real blocklist |
| Poster 1000 × 1000 mm PDF + 50% PNG preview | 9 | [ ] | |
| Physical model print files + bill of materials | 9 | [ ] | |
| Podium deck (.pptx + PDF), notes, timer, rubric map | 9 | [ ] | Needs `PODIUM_MINUTES` |
| Speaking: 60 s pitch, 3 min walkthrough, podium script, Q&A bank (40+) | 9 | [ ] | |
| DEMO_QA.md, SCORE_AUDIT.md, OPEN_ITEMS_FOR_TEAM.md | 10 | [ ] | |

## Open questions (team to confirm; never guessed)

1. Registration and abstract deadlines, and the abstract format.
2. Our Slot Number.
3. Podium time limit in minutes (`PODIUM_MINUTES`) and whether Q&A time is separate.
4. Number of team members allowed, and who presents which part.
5. Whether the stall will have electricity (request must go ≥ 1 week before via the Teacher Co-ordinator).
6. Whether a phone demo with screen recording is acceptable as the "working model".
7. Exact strings for `competition/identity-blocklist.txt` (names, college, department, GitHub usernames, repo URLs).

## Open questions for the build (need a yes from you)

1. Install Android Studio + Android SDK and a JDK 21 on this Mac (several GB) so APKs can be built and run here.
2. Create free accounts for deployment: MongoDB Atlas and Render (or Railway / Fly.io).
3. Apple Developer account for TestFlight (paid; iOS cannot be side-loaded). Without it, iOS stops at a configured Xcode project.
