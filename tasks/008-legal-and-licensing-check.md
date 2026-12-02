# T-008 Legal and licensing check (owner decisions)

Phase: 0 (runs in parallel; must finish before T-050 and before any public release) · Depends on: none · Spec: "Open risks" #1, #3

## Goal
Write down every rights decision, with the remaining checks done. An agent may research and draft; the owner decides.

## Decided by the owner (2026-11-18)
- **Project rights:** no open-source licence. All rights reserved: anyone may play the game, and the public source can be read, but not copied or reused. (Not "open source" by definition; call it "public source" or "source-available".)
- **Meshy:** the owner uses a plan with a private licence, so generated assets belong to the owner under Meshy's terms. Keep a record of the plan and dates; generate only while that plan is active.
- **Music and SFX:** composed and synthesized as code by Claude (T-070, T-071). No third-party audio tool, samples or stems.
- **Lead reindeer:** "R*ph" is replaced by the **redacted reindeer** (owner choice, 2026-11-18). Snowall classified the lead reindeer's name as sensitive personal data and blanked it everywhere; solving the navigation puzzle declassifies it and reveals an original name. Revealed name: **Nova** (RU: Нова), a she, who navigates by star-tipped antlers (owner choice, 2026-11-18).

## Owner answers (2026-12-01, pre-release)
- **Title and names: signed off** by the owner for the public soft launch: "Hotfix for Christmas" / "Хотфикс для Рождества", Mary, Santa, Pip, Snowall, Nova and the eight classic reindeer names (item 2 accepted by the owner without a clash search).
- **Art licences: not yet signed off.** This covers the Meshy models (Meshy Pro plan), the nine Gemini / Nano Banana 2 backdrops (owner's statement that Google's terms allow commercial use) and the Nunito font (OFL). The owner chose to make the repo public anyway (T-009, ADR 0028), accepting the risk until sign-off.
- **Nova's look:** the shared reindeer model with a yellow head torch, no star tips and no red nose (owner, 2026-11-20 to 12-01); the navigation beacon stays a red light (owner, 2026-11-19). Item 1 is still to be checked.

## Still to check, each with sources and the date checked
1. **Nova:** the name and look are not too close to the red-nosed reindeer (no glowing red nose; the navigation hangar's beacon in `references/world.jpeg` is a red glowing light, so recommend a gold star lamp instead (T-056); no "misfit reindeer saves Christmas in fog" plot, no song references).
2. **Name clashes:** "Hotfix for Christmas", "Хотфикс для Рождества", "Snowall", "Mary Claus" (as a main character), "Pip" and "Nova" as a reindeer character, against games, books and trademarks.
3. **Meshy terms text:** save a copy or link of the private-licence terms as they stand when assets are generated.
4. **AI-generated content and copyright (unconfirmed):** in some countries, purely AI-generated material may not be protected by copyright, which would weaken "not free to copy" for the art and music, but not for the code and text the owner writes or edits. Owner accepts or seeks advice.
5. **Public GitHub repo (unconfirmed, check current terms):** GitHub's terms let other users view and fork public repositories on GitHub, so "no copying" can't stop forks there. Owner accepts or keeps the repo private.
6. **Fonts:** licences allow self-hosting in a non-open-source game (OFL does). The game self-hosts Nunito (T-059, ADR 0015) under the SIL OFL 1.1. Its licence text ships as `public/assets/fonts/OFL.txt` and must go into the third-party notices (owner, 2026-11-20).
7. **npm dependencies:** permissive licences (MIT, BSD, Apache) are fine for an all-rights-reserved game, but their notices must ship with it (T-086).

## Output
- `docs/decisions/0002-legal.md` with the decided items, each check's answer, sources, date, and owner sign-off.

## Acceptance
- [ ] Every item to check is marked "confirmed (source, date)" or "owner accepted risk".
- [ ] Owner sign-off recorded in the ADR.
