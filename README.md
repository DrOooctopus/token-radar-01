[![Token Radar](https://make.fun/badge/token-radar-01.svg)](https://make.fun/bounty/token-radar-01)
[![Rank](https://make.fun/badge/token-radar-01/DrOooctopus/token-radar-01/rank.svg)](https://make.fun/bounty/token-radar-01)
[![Reward](https://make.fun/badge/token-radar-01/DrOooctopus/token-radar-01/reward.svg)](https://make.fun/bounty/token-radar-01)

# Token Radar

A token launch radar: 200 pre-token protocols ranked by implied launch value,
each with a costed farm plan and a net-per-hour verdict.

## Model (radar-2)

Implied value = TVL x peer multiple x size factor x growth x no-token time x chain breadth.

- **Peer multiple**: each category's median market-cap-to-TVL ratio among the
  snapshot's live-token protocols, shrunk toward the global median (weight
  n / (n + 6)), clamped to 0.05–1.50. Each live peer's ratio is first
  winsorized to the global 10th–75th percentile band, so one small-cap outlier
  cannot set a category's price.
- **Size factor**: 1 / (1 + 0.12 x ln(1 + TVL / $10m)). Bigger TVL earns a lower
  multiple.
- **Growth**: 7-day TVL change clamped to -50%…+100%, weighted 0.4.
- **No-token time**: 0.70 + 0.30 x min(age, 1460 days) / 1460. Age is time listed
  with no token. Unknown age scores 0.85.
- **Chain breadth**: +2% per extra chain, up to +8%.

Farm verdicts assume an active early farmer captures 2 parts per million of
implied value, idle capital earns 5% a year elsewhere, and gas is priced per
transaction on the protocol's first chain. Net per hour = (expected allocation
- gas - opportunity cost) / hours. Bands: STRONG $25+/h, WORTH IT $5+/h,
MARGINAL $0+/h, SKIP below $0.

## Layout

- `main.ts` — entrypoint: reads the sealed snapshot, scores the board, writes
  `board.json`, `data.js`, `dashboard/`, `screenshots/`, `dossier.json`.
- `lib/model.ts` — the radar-2 model, farm economics, snapshot parsing.
- `vendor/makefun-board.ts` — make.fun's dossier library, copied from the kit.
- `dashboard/` — static page (no network): sortable/filterable board, live-token
  view, model sandbox, per-protocol detail with the farm plan.
- `screenshots/` — board, detail view, filtered view.

## Run

```sh
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts --input ../input/snapshot.json
```

Node 22.18 or later, standard library only. Deterministic: two runs on the same
snapshot write identical bytes.

## Data

Snapshot: DefiLlama protocol snapshot, as of 2026-11-14, 758 protocols,
40-protocol watchlist, $50,000,000 floor. The board covers all 40 watchlist
slugs plus the 160 strongest pre-token protocols below the floor. Live-token
protocols are kept apart and shown at market value, never mixed into the ranking.

This is a model of launch value, not investment advice.
