# Election Platform Implementation Plan

**Goal:** Show every closed 2026/2024 election and results on hover, with no TSE dependency for closed elections.

**Architecture:** A script turns TSE open-data packages into committed JSON. The API answers closed presidential rounds from that archive; the other offices are static files under `/data`, read by a lazily loaded page routed by `#/<year>/<office>`.

**Tech Stack:** TypeScript, zod/mini, React, Vite, Vitest. No new dependencies.

**Spec:** `docs/superpowers/specs/2026-12-28-election-platform-design.md`

## Global Constraints

- Initial JS ≤ 124 KiB gzip. Code in English, UI text in all 7 languages.
- Atomic Conventional Commits, no attribution. Lint, typecheck and tests before each commit.

## Review Focus

- A city whose winner was annulled has nobody elected: say so, never crown the runner-up.
- Two senators elected, possibly of the same party: both highlighted.
- A race decided in the runoff opens on the runoff, with the first round one tap away.
- A touch must never leave a tooltip stuck on screen.
- A bad URL (`#/2024/governador`, unknown city) falls back instead of breaking.

## Tasks

- [ ] 1. Domain `elections.ts`: offices, `Race`, status, `electedOf`, `decidingRace`, `shareOf`, `leadingParty`.
- [ ] 2. Contracts `elections.ts`: overview and state file schemas (tuple rows).
- [ ] 3. `apps/api/scripts/archive`: CSV reader, aggregation (tested), builder; output checked against TSE result files.
- [ ] 4. API archive sources for 6257 and 6258; final cache for closed rounds.
- [ ] 5. `MapHover` component, used by the maps of Brazil, states and the world.
- [ ] 6. Curve hidden without points; "Eleito" badge.
- [ ] 7. Routing and election picker shared by both pages.
- [ ] 8. Elections page: map, result card, seats, lists, search; tests.
- [ ] 9. Browser check (360 px and desktop), bundle budget, ADRs, README, CLAUDE.md.
