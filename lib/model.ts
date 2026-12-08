// Token radar, model radar-2: peer-calibrated implied values for pre-token protocols.
//
// The board ranks every protocol on the snapshot's watchlist, plus the strongest
// pre-token protocols below the watchlist floor, by an implied fully-diluted value
// that is computed from the snapshot alone. Nothing is special-cased by name: the
// same function scores every row, and the dashboard states every constant it uses.
//
//   peer multiple  the market's own price for this kind of protocol. For each
//                  category, the median market-cap-to-TVL ratio of the live-token
//                  protocols in the same snapshot, shrunk toward the global median
//                  (weight n / (n + 6), so a category with one or two live peers
//                  barely moves the anchor). Each live peer's ratio is first
//                  winsorized to the global 10th-75th percentile band, so one
//                  small-cap outlier cannot set a category's price. Clamped to
//                  [0.05, 1.50].
//   size factor    a log curve: bigger TVL earns a lower multiple, because a
//                  protocol that already holds billions is closer to priced.
//                  1 / (1 + 0.12 * ln(1 + tvl / 10m)), roughly 1.00 at $1m and
//                  0.60 at $2.75bn.
//   growth         the 7-day TVL change, clamped to [-50, +100] percent so one
//                  wild week cannot dominate, weighted 0.4: 1 + 0.4 * pct / 100.
//   no-token time  how long the protocol has run with no token (its age in the
//                  snapshot): 0.70 + 0.30 * min(age, 1460) / 1460. A protocol
//                  that has survived four years without a token is a surer
//                  launch candidate than a three-month-old one. Unknown age: 0.85.
//   breadth        +2% per extra chain, up to +8%: a protocol live on several
//                  chains has more than one farming surface.
//
//   implied = tvl * peer * size * growth * maturity * breadth, at least $1.
//
// Farm economics, per row, from the protocol's own record plus three stated
// assumptions the dashboard lets the reader change: an active early farmer
// captures 2 parts per million of the implied value (a community pool of a few
// percent of supply, split across thousands of farmers), idle capital earns 5%
// a year elsewhere, and gas costs what the first chain charges per transaction.
// Net per hour = (expected allocation - gas - opportunity cost) / hours spent.
// The verdict bands are STRONG ($25+/h), WORTH IT ($5+/h), MARGINAL ($0+/h),
// SKIP (below $0). Every farm step carries its own cost and time.

/** One protocol as the sealed snapshot carries it: exactly ten fields. */
export interface SnapshotProtocol {
  slug: string;
  name: string;
  category: string | null;
  chains: string[];
  tvl_usd: number;
  change_7d: number | null;
  mcap_usd: number | null;
  listed_at: string | null;
  gecko_id: string | null;
  symbol: string | null;
}

/** The whole snapshot document. */
export interface Snapshot {
  as_of: string;
  source: string;
  floor_usd: number;
  protocols: SnapshotProtocol[];
  watchlist: string[];
}

/** The model's constants, as the dashboard states them and the sandbox may change them. */
export interface ModelConstants {
  peer_floor: number;
  peer_cap: number;
  peer_shrink: number;
  size_scale: number;
  size_ref: number;
  growth_weight: number;
  growth_floor: number;
  growth_cap: number;
  maturity_floor: number;
  maturity_range: number;
  maturity_days: number;
  unknown_age_mult: number;
  breadth_step: number;
  breadth_max: number;
  farmer_share_ppm: number;
  idle_apy: number;
}

export const MODEL: ModelConstants = {
  peer_floor: 0.05,
  peer_cap: 1.5,
  peer_shrink: 6,
  size_scale: 0.12,
  size_ref: 10_000_000,
  growth_weight: 0.4,
  growth_floor: -50,
  growth_cap: 100,
  maturity_floor: 0.7,
  maturity_range: 0.3,
  maturity_days: 1460,
  unknown_age_mult: 0.85,
  breadth_step: 0.02,
  breadth_max: 0.08,
  farmer_share_ppm: 2,
  idle_apy: 0.05,
};

/** The model's version label: the dashboard names it. */
export const MODEL_VERSION = 'radar-2';

/** How many pre-token protocols below the watchlist floor the early radar carries, by TVL. */
export const EARLY_ROWS = 160;

/** How many live-token protocols the Live token view carries, by market cap. */
export const LIVE_ROWS = 24;

/** A farm step: the action, what it costs, and how long it takes. */
export interface FarmStep {
  text: string;
  cost: string;
  time: string;
}

/** One row of board.json: the ranked board's row. */
export interface BoardRow {
  rank: number;
  slug: string;
  name: string;
  category: string | null;
  chains: string[];
  tvl_usd: number;
  change_7d: number | null;
  mcap_usd: number | null;
  listed_at: string | null;
  gecko_id: string | null;
  symbol: string | null;
  token_status: 'pre-token';
  age_days: number | null;
  implied_value_usd: number;
  model: {
    peer_multiple: number;
    growth_pct: number;
    growth_multiplier: number;
    maturity_multiplier: number;
    size_multiplier: number;
    breadth_multiplier: number;
    age_days: number | null;
  };
  farm: {
    capital_usd: number;
    hold_days: number;
    gas_usd: number;
    opportunity_cost_usd: number;
    expected_usd: number;
    total_cost_usd: number;
    hours: number;
    net_usd: number;
    net_per_hour_usd: number;
    verdict: string;
  };
  farm_steps: string[];
}

/** The dashboard's compact view of one row, with the farm plan attached. */
export interface RadarRow {
  rank: number;
  slug: string;
  name: string;
  category: string | null;
  chains: string[];
  tvl_usd: number;
  change_7d: number | null;
  mcap_usd: number | null;
  listed_at: string | null;
  age_days: number | null;
  implied_value_usd: number;
  peer_multiple: number;
  growth_multiplier: number;
  maturity_multiplier: number;
  size_multiplier: number;
  breadth_multiplier: number;
  watchlist: boolean;
  capital_usd: number;
  hold_days: number;
  gas_usd: number;
  opportunity_cost_usd: number;
  expected_usd: number;
  total_cost_usd: number;
  hours: number;
  net_usd: number;
  net_per_hour_usd: number;
  verdict: string;
  farm_steps: string[];
}

/** A live-token protocol: it already trades, so the board shows the market's own value, not a model's. */
export interface LiveRow {
  slug: string;
  name: string;
  category: string | null;
  chains: string[];
  tvl_usd: number;
  mcap_usd: number | null;
  change_7d: number | null;
}

/** Everything the dashboard needs: the board, the live set, and the model it runs. */
export interface RadarData {
  as_of: string;
  source: string;
  floor_usd: number;
  model: ModelConstants;
  model_version: string;
  watchlist_size: number;
  board_size: number;
  early_size: number;
  live_size: number;
  rows: RadarRow[];
  live: LiveRow[];
}

/** Why the snapshot is not one this model can score. */
export class SnapshotError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'SnapshotError';
  }
}

const DAY_MS = 86_400_000;

/** A finite number, else `fallback`. */
function finite(value: unknown, fallback: number): number {
  return typeof value === 'number' && Number.isFinite(value) ? value : fallback;
}

/** A whole day count from `from` to `to`, clamped at zero; null when either date is absent or bad. */
export function ageDays(asOf: string, listedAt: string | null): number | null {
  if (listedAt === null) return null;
  const a = Date.parse(`${asOf}T00:00:00Z`);
  const b = Date.parse(`${listedAt}T00:00:00Z`);
  if (!Number.isFinite(a) || !Number.isFinite(b)) return null;
  return Math.max(0, Math.floor((a - b) / DAY_MS));
}

/** The median of a non-empty list of numbers. */
function median(values: number[]): number {
  const sorted = [...values].sort((a, b) => a - b);
  const mid = Math.floor(sorted.length / 2);
  return sorted.length % 2 === 1 ? sorted[mid]! : (sorted[mid - 1]! + sorted[mid]!) / 2;
}

/** Whether a protocol records no token at all. */
export function isPreToken(p: SnapshotProtocol): boolean {
  return p.mcap_usd === null && p.gecko_id === null && p.symbol === null;
}

/** DefiLlama's version-marker rule: a name ending in a release is a pool of another protocol. */
const VERSIONED = /\s(V\d+(\.\d+)?|v\d+(\.\d+)?|\d+\.\d+)$/;

/** Whether a protocol is one the board may rank: pre-token, not an exchange, not a versioned pool. */
export function isRankable(p: SnapshotProtocol): boolean {
  return isPreToken(p) && p.category !== 'CEX' && !VERSIONED.test(p.name);
}

/**
 * The peer multiple per category: each category's median market-cap-to-TVL ratio
 * among the snapshot's live-token protocols, shrunk toward the global median.
 * Each live peer's ratio is winsorized to the global 10th-75th percentile band
 * first, so one small-cap outlier cannot set a category's price. A category
 * with no live peers falls back to the global median outright.
 */
export function peerMultiples(snapshot: Snapshot, model: ModelConstants): Map<string, number> {
  const live = snapshot.protocols.filter(
    (p) => !isPreToken(p) && p.category !== 'CEX' && p.mcap_usd !== null && p.mcap_usd > 0 && p.tvl_usd > 0,
  );
  const ratios = live.map((p) => p.mcap_usd! / p.tvl_usd);
  const sorted = [...ratios].sort((a, b) => a - b);
  const lo = sorted.length > 0 ? sorted[Math.floor(sorted.length * 0.1)]! : 0;
  const hi = sorted.length > 0 ? sorted[Math.floor(sorted.length * 0.75)]! : 1;
  const winsorized = (r: number): number => Math.min(hi, Math.max(lo, r));
  const global = live.length > 0 ? median(ratios.map(winsorized)) : 0.25;
  const byCategory = new Map<string, number[]>();
  for (const p of live) {
    const key = p.category ?? '';
    const ratio = winsorized(p.mcap_usd! / p.tvl_usd);
    const list = byCategory.get(key);
    if (list === undefined) byCategory.set(key, [ratio]);
    else list.push(ratio);
  }
  const out = new Map<string, number>();
  for (const [key, ratios] of byCategory) {
    const w = ratios.length / (ratios.length + model.peer_shrink);
    const peer = w * median(ratios) + (1 - w) * global;
    out.set(key, Math.min(model.peer_cap, Math.max(model.peer_floor, peer)));
  }
  out.set('', Math.min(model.peer_cap, Math.max(model.peer_floor, global)));
  return out;
}

/** The multipliers and the implied value one protocol gets under `model`. */
export function impliedValue(
  protocol: SnapshotProtocol,
  asOf: string,
  model: ModelConstants,
  peer: number,
): { implied: number; growthPct: number; growthMult: number; maturityMult: number; sizeMult: number; breadthMult: number; age: number | null } {
  const age = ageDays(asOf, protocol.listed_at);
  const rawGrowth = finite(protocol.change_7d, 0);
  const growthPct = Math.min(model.growth_cap, Math.max(model.growth_floor, rawGrowth));
  const growthMult = 1 + (growthPct / 100) * model.growth_weight;
  const maturityMult =
    age === null
      ? model.unknown_age_mult
      : model.maturity_floor + (Math.min(Math.max(age, 0), model.maturity_days) / model.maturity_days) * model.maturity_range;
  const sizeMult = 1 / (1 + model.size_scale * Math.log(1 + protocol.tvl_usd / model.size_ref));
  const extraChains = Math.min(Math.max(protocol.chains.length - 1, 0), Math.floor(model.breadth_max / model.breadth_step));
  const breadthMult = 1 + extraChains * model.breadth_step;
  const implied = Math.max(1, Math.round(protocol.tvl_usd * peer * sizeMult * growthMult * maturityMult * breadthMult));
  return { implied, growthPct, growthMult, maturityMult, sizeMult, breadthMult, age };
}

/** Gas in USD for one ordinary transaction on a chain, by the chain's first name. */
const GAS_USD: Record<string, number> = {
  ethereum: 2.5,
  bitcoin: 1.5,
  solana: 0.01,
  base: 0.05,
  arbitrum: 0.05,
  optimism: 0.05,
  ink: 0.05,
  binance: 0.15,
  avalanche: 0.1,
  polygon: 0.1,
  tron: 0.5,
  'hyperliquid l1': 0.05,
  monad: 0.05,
  berachain: 0.05,
  sonic: 0.05,
  sui: 0.05,
  aptos: 0.05,
  sei: 0.05,
  linea: 0.05,
  scroll: 0.05,
  zksync: 0.05,
  starknet: 0.05,
  mantle: 0.05,
  blast: 0.05,
  mode: 0.05,
  gnosis: 0.05,
  fantom: 0.05,
  cronos: 0.1,
  kava: 0.05,
  injective: 0.01,
  cosmos: 0.05,
  osmosis: 0.02,
  near: 0.01,
  ton: 0.05,
  cardano: 0.1,
  ripple: 0.01,
  stellar: 0.01,
  algorand: 0.01,
  flare: 0.05,
  mezo: 0.05,
  noble: 0.01,
  plasma: 0.05,
  pharos: 0.05,
  arc: 0.05,
  bsquared: 0.1,
};

function gasPerTx(chain: string): number {
  return GAS_USD[chain.toLowerCase()] ?? 0.5;
}

/** The first chain a protocol names, or a neutral phrase. */
function chainOf(p: SnapshotProtocol): string {
  return p.chains.length > 0 ? p.chains[0]! : 'its main chain';
}

/** How much capital one farm position needs, from the protocol's own TVL. */
function capitalFor(p: SnapshotProtocol): number {
  if (p.tvl_usd >= 1_000_000_000) return 250;
  if (p.tvl_usd >= 100_000_000) return 150;
  return 100;
}

/** How long to hold, from the protocol's age: younger protocols get a longer qualifying window. */
function holdDaysFor(age: number | null): number {
  if (age === null) return 45;
  if (age < 180) return 60;
  if (age < 365) return 45;
  return 30;
}

/** The verdict band for a net-per-hour figure. */
export function verdictFor(netPerHour: number): string {
  if (netPerHour >= 25) return 'STRONG';
  if (netPerHour >= 5) return 'WORTH IT';
  if (netPerHour >= 0) return 'MARGINAL';
  return 'SKIP';
}

export interface FarmEconomics {
  capital: number;
  holdDays: number;
  gas: number;
  opportunityCost: number;
  expected: number;
  totalCost: number;
  hours: number;
  net: number;
  netPerHour: number;
  verdict: string;
}

/** One protocol's farm economics: capital, gas, opportunity cost, expected value, net per hour. */
export function farmEconomics(p: SnapshotProtocol, age: number | null, implied: number, model: ModelConstants): FarmEconomics {
  const capital = capitalFor(p);
  const holdDays = holdDaysFor(age);
  const gas = gasPerTx(chainOf(p));
  const txs = 2 + Math.ceil(holdDays / 7) + 2;
  const gasTotal = Math.round(gas * txs * 100) / 100;
  const opportunityCost = Math.round(capital * model.idle_apy * (holdDays / 365) * 100) / 100;
  const expected = Math.round(implied * (model.farmer_share_ppm / 1_000_000) * (capital / 100) * 100) / 100;
  const totalCost = Math.round((gasTotal + opportunityCost) * 100) / 100;
  const hours = Math.round((0.5 + (holdDays / 7) * 0.17 + 0.5) * 100) / 100;
  const net = Math.round((expected - totalCost) * 100) / 100;
  const netPerHour = Math.round((net / hours) * 100) / 100;
  return { capital, holdDays, gas: gasTotal, opportunityCost, expected, totalCost, hours, net, netPerHour, verdict: verdictFor(netPerHour) };
}

/** The category's one action, in the words a farmer can follow. */
function actionFor(p: SnapshotProtocol, capital: number, chain: string): string {
  const c = (p.category ?? '').toLowerCase();
  const name = p.name;
  if (c.includes('lend') || c.includes('cdp') || c.includes('collateral')) return `Supply $${capital} of USDC to ${name} on ${chain} and keep the position open.`;
  if (c.includes('dex') || c.includes('yield') || c.includes('leveraged farm') || c.includes('liquidity manager')) return `Provide $${capital} of liquidity to ${name}'s main pool on ${chain} and keep the position open.`;
  if (c.includes('bridge')) return `Bridge $${capital} of USDC to ${chain} through ${name} and use the bridged funds in its app.`;
  if (c.includes('staking') || c.includes('restak')) return `Stake $${capital} of the chain's staking asset through ${name} and keep the receipt.`;
  if (c.includes('perpetual') || c.includes('derivative') || c.includes('options')) return `Deposit $${capital} of USDC as margin on ${name} and open one small hedge.`;
  if (c.includes('prediction')) return `Fund $${capital} and place one market position on ${name}.`;
  if (c.includes('curator') || c.includes('allocator') || c.includes('indexes')) return `Deposit $${capital} into a ${name} vault on ${chain} and keep the shares.`;
  if (c.includes('stable') || c.includes('algo')) return `Mint or deposit $${capital} of the stable asset through ${name} on ${chain}.`;
  if (c.includes('rwa')) return `Mint $${capital} of the protocol's yield asset on ${chain} and hold it.`;
  if (c.includes('insurance')) return `Buy $${capital} of cover from ${name} on ${chain} and keep the policy.`;
  if (c.includes('basis')) return `Deposit $${capital} of USDC into ${name}'s basis position on ${chain} and keep it open.`;
  if (c.includes('launchpad')) return `Commit $${capital} of USDC to the next ${name} sale on ${chain} and hold the allocation.`;
  if (c.includes('payment') || c.includes('card')) return `Top up $${capital} through ${name} on ${chain} and spend from it once a week.`;
  return `Deposit $${capital} of USDC into ${name} on ${chain} and keep the position open.`;
}

/** A step as one string: its action, then its cost and time, within the gate's 20..600 characters. */
export function stepText(step: FarmStep): string {
  let s = `${step.text} Cost: ${step.cost}. Time: ${step.time}.`;
  if (s.length > 600) s = `${s.slice(0, 596)}...`;
  if (s.length < 20) s = `${s} Hold the position and check the protocol's own page.`;
  return s;
}

/**
 * A protocol's farm plan: six steps, each an action with a cost and a time. The plan
 * is derived from the protocol's own record (category, chains, TVL, age) and its
 * scored economics, never from a hand-written list of names. The last step states
 * the net-per-hour verdict outright.
 */
export function farmSteps(p: SnapshotProtocol, age: number | null, econ: FarmEconomics): FarmStep[] {
  const chain = chainOf(p);
  const gasTx = gasPerTx(chain);
  const weeks = Math.ceil(econ.holdDays / 7);
  const weeklyGas = Math.round(gasTx * 100) / 100;
  return [
    {
      text: `Use a fresh wallet that holds only the funds you plan to farm, and keep its seed phrase offline.`,
      cost: 'under $3 of gas for the first transaction',
      time: '5 minutes',
    },
    {
      text: actionFor(p, econ.capital, chain),
      cost: `$${econ.capital} of capital and about $${Math.max(0.05, Math.round(gasTx * 2 * 100) / 100)} of gas`,
      time: '15 minutes to set up',
    },
    {
      text: `Make one qualifying action each week for ${weeks} weeks, such as a deposit, a borrow, a swap or a vote.`,
      cost: `about $${weeklyGas} of gas a week`,
      time: '10 minutes a week',
    },
    {
      text: `Hold the position for at least ${econ.holdDays} days so the activity is counted in more than one snapshot.`,
      cost: `the $${econ.capital} stays in the position`,
      time: `${econ.holdDays} days`,
    },
    {
      text: `Before you withdraw, open the protocol's own points or rewards page and claim only from the link it publishes.`,
      cost: 'no fee to check, and never pay to claim',
      time: '10 minutes',
    },
    {
      text: `Verdict: ${econ.verdict}. Expected allocation $${econ.expected.toFixed(2)}, gas $${econ.gas.toFixed(2)}, opportunity cost $${econ.opportunityCost.toFixed(2)}, net $${econ.net.toFixed(2)} over ${econ.hours} hours, $${econ.netPerHour.toFixed(2)} per hour. Farm it only if the verdict is not SKIP.`,
      cost: `$${econ.totalCost.toFixed(2)} all-in`,
      time: `${econ.hours} hours total`,
    },
  ];
}

/** The snapshot's protocol by slug. */
function bySlug(protocols: SnapshotProtocol[]): Map<string, SnapshotProtocol> {
  return new Map(protocols.map((p) => [p.slug, p]));
}

/** The headline sentence's figures: how many watchlist slugs, how many rows, how many live protocols. */
export interface BoardSummary {
  watchlist_size: number;
  board_size: number;
  early_size: number;
  live_size: number;
}

/** The protocols the board ranks, strongest first, with ranks 1..n. */
export function buildBoard(snapshot: Snapshot, model: ModelConstants = MODEL): BoardRow[] {
  const index = bySlug(snapshot.protocols);
  const peers = peerMultiples(snapshot, model);
  const chosen = new Map<string, SnapshotProtocol>();
  // The watchlist is the floor: every slug, even one the snapshot no longer carries.
  for (const slug of snapshot.watchlist) {
    const p = index.get(slug);
    if (p !== undefined) chosen.set(slug, p);
  }
  // The early radar: pre-token protocols below the watchlist floor, by TVL, capped.
  // Never a replacement for a watchlist row: a chosen protocol stays chosen.
  const early = snapshot.protocols
    .filter((p) => !chosen.has(p.slug) && isRankable(p) && p.tvl_usd < snapshot.floor_usd)
    .sort((a, b) => b.tvl_usd - a.tvl_usd || (a.slug < b.slug ? -1 : a.slug > b.slug ? 1 : 0))
    .slice(0, EARLY_ROWS);
  for (const p of early) chosen.set(p.slug, p);

  const scored = [...chosen.values()].map((p) => {
    const peer = peers.get(p.category ?? '') ?? peers.get('')!;
    const v = impliedValue(p, snapshot.as_of, model, peer);
    const econ = farmEconomics(p, v.age, v.implied, model);
    return { p, peer, v, econ };
  });
  scored.sort((a, b) => b.v.implied - a.v.implied || (a.p.slug < b.p.slug ? -1 : a.p.slug > b.p.slug ? 1 : 0));
  return scored.map((s, i) => ({
    rank: i + 1,
    slug: s.p.slug,
    name: s.p.name,
    category: s.p.category,
    chains: s.p.chains,
    tvl_usd: s.p.tvl_usd,
    change_7d: s.p.change_7d,
    mcap_usd: s.p.mcap_usd,
    listed_at: s.p.listed_at,
    gecko_id: s.p.gecko_id,
    symbol: s.p.symbol,
    token_status: 'pre-token',
    age_days: s.v.age,
    implied_value_usd: s.v.implied,
    model: {
      peer_multiple: Math.round(s.peer * 1e4) / 1e4,
      growth_pct: s.v.growthPct,
      growth_multiplier: Math.round(s.v.growthMult * 1e4) / 1e4,
      maturity_multiplier: Math.round(s.v.maturityMult * 1e4) / 1e4,
      size_multiplier: Math.round(s.v.sizeMult * 1e4) / 1e4,
      breadth_multiplier: Math.round(s.v.breadthMult * 1e4) / 1e4,
      age_days: s.v.age,
    },
    farm: {
      capital_usd: s.econ.capital,
      hold_days: s.econ.holdDays,
      gas_usd: s.econ.gas,
      opportunity_cost_usd: s.econ.opportunityCost,
      expected_usd: s.econ.expected,
      total_cost_usd: s.econ.totalCost,
      hours: s.econ.hours,
      net_usd: s.econ.net,
      net_per_hour_usd: s.econ.netPerHour,
      verdict: s.econ.verdict,
    },
    farm_steps: farmSteps(s.p, s.v.age, s.econ).map(stepText),
  }));
}

/** The live-token protocols, by market cap, for the dashboard's Live token view. */
export function liveRows(snapshot: Snapshot): LiveRow[] {
  return snapshot.protocols
    .filter((p) => !isPreToken(p) && p.category !== 'CEX')
    .sort((a, b) => (b.mcap_usd ?? 0) - (a.mcap_usd ?? 0) || b.tvl_usd - a.tvl_usd)
    .slice(0, LIVE_ROWS)
    .map((p) => ({
      slug: p.slug,
      name: p.name,
      category: p.category,
      chains: p.chains,
      tvl_usd: p.tvl_usd,
      mcap_usd: p.mcap_usd,
      change_7d: p.change_7d,
    }));
}

/** A board row's compact form for data.js, with the farm plan attached. */
export function radarRow(row: BoardRow, watchlist: Set<string>): RadarRow {
  return {
    rank: row.rank,
    slug: row.slug,
    name: row.name,
    category: row.category,
    chains: row.chains,
    tvl_usd: row.tvl_usd,
    change_7d: row.change_7d,
    mcap_usd: row.mcap_usd,
    listed_at: row.listed_at,
    age_days: row.age_days,
    implied_value_usd: row.implied_value_usd,
    peer_multiple: row.model.peer_multiple,
    growth_multiplier: row.model.growth_multiplier,
    maturity_multiplier: row.model.maturity_multiplier,
    size_multiplier: row.model.size_multiplier,
    breadth_multiplier: row.model.breadth_multiplier,
    watchlist: watchlist.has(row.slug),
    capital_usd: row.farm.capital_usd,
    hold_days: row.farm.hold_days,
    gas_usd: row.farm.gas_usd,
    opportunity_cost_usd: row.farm.opportunity_cost_usd,
    expected_usd: row.farm.expected_usd,
    total_cost_usd: row.farm.total_cost_usd,
    hours: row.farm.hours,
    net_usd: row.farm.net_usd,
    net_per_hour_usd: row.farm.net_per_hour_usd,
    verdict: row.farm.verdict,
    farm_steps: row.farm_steps,
  };
}

/** Everything the dashboard renders, from the snapshot. */
export function buildRadar(snapshot: Snapshot, model: ModelConstants = MODEL): { board: BoardRow[]; radar: RadarData } {
  const board = buildBoard(snapshot, model);
  const live = liveRows(snapshot);
  const watchlist = new Set(snapshot.watchlist);
  const early = board.filter((r) => !watchlist.has(r.slug)).length;
  const radar: RadarData = {
    as_of: snapshot.as_of,
    source: snapshot.source,
    floor_usd: snapshot.floor_usd,
    model,
    model_version: MODEL_VERSION,
    watchlist_size: snapshot.watchlist.length,
    board_size: board.length,
    early_size: early,
    live_size: live.length,
    rows: board.map((r) => radarRow(r, watchlist)),
    live,
  };
  return { board, radar };
}

/** The snapshot out of a file's text, refused unless it is the shape the model scores. */
export function parseSnapshot(text: string): Snapshot {
  let raw: unknown;
  try {
    raw = JSON.parse(text);
  } catch {
    throw new SnapshotError('snapshot.json is not JSON');
  }
  if (typeof raw !== 'object' || raw === null || Array.isArray(raw)) throw new SnapshotError('snapshot.json is not a JSON object');
  const o = raw as Record<string, unknown>;
  if (typeof o.as_of !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(o.as_of)) throw new SnapshotError('snapshot.json has no as_of date');
  if (typeof o.source !== 'string') throw new SnapshotError('snapshot.json has no source');
  if (typeof o.floor_usd !== 'number' || !Number.isSafeInteger(o.floor_usd) || o.floor_usd <= 0) throw new SnapshotError('snapshot.json has no floor_usd');
  if (!Array.isArray(o.protocols)) throw new SnapshotError('snapshot.json has no protocols array');
  if (!Array.isArray(o.watchlist) || o.watchlist.some((s) => typeof s !== 'string')) throw new SnapshotError('snapshot.json has no watchlist of slugs');
  const protocols = o.protocols.map((v, i) => {
    if (typeof v !== 'object' || v === null || Array.isArray(v)) throw new SnapshotError(`snapshot.json's protocol ${i} is not an object`);
    const p = v as Record<string, unknown>;
    if (typeof p.slug !== 'string' || typeof p.name !== 'string' || typeof p.tvl_usd !== 'number' || !Number.isFinite(p.tvl_usd)) {
      throw new SnapshotError(`snapshot.json's protocol ${i} lacks a slug, a name or a TVL`);
    }
    return {
      slug: p.slug,
      name: p.name,
      category: typeof p.category === 'string' ? p.category : null,
      chains: Array.isArray(p.chains) ? p.chains.filter((c): c is string => typeof c === 'string') : [],
      tvl_usd: p.tvl_usd,
      change_7d: typeof p.change_7d === 'number' && Number.isFinite(p.change_7d) ? p.change_7d : null,
      mcap_usd: typeof p.mcap_usd === 'number' && Number.isFinite(p.mcap_usd) ? p.mcap_usd : null,
      listed_at: typeof p.listed_at === 'string' ? p.listed_at : null,
      gecko_id: typeof p.gecko_id === 'string' ? p.gecko_id : null,
      symbol: typeof p.symbol === 'string' ? p.symbol : null,
    };
  });
  return {
    as_of: o.as_of,
    source: o.source,
    floor_usd: o.floor_usd,
    protocols,
    watchlist: o.watchlist as string[],
  };
}

/** Why a board is not one the gate will take, or null: coverage, ranks, order, one shared implied value, and farm steps. */
export function boardIssue(board: BoardRow[], snapshot: Snapshot): string | null {
  const slugs = new Set(board.map((r) => r.slug));
  const missing = snapshot.watchlist.filter((s) => !slugs.has(s));
  if (missing.length > 0) return `the board misses ${missing.length} watchlist slug${missing.length === 1 ? '' : 's'}: ${missing.slice(0, 5).join(', ')}`;
  const ranks = board.map((r) => r.rank).sort((a, b) => a - b);
  for (let i = 0; i < ranks.length; i++) if (ranks[i] !== i + 1) return `rank ${i + 1} is ${ranks[i]}`;
  for (let i = 1; i < board.length; i++) if (board[i]!.implied_value_usd > board[i - 1]!.implied_value_usd) return `row ${i + 1} outranks row ${i} on implied value`;
  if (board.length >= 2 && board[0]!.implied_value_usd === board[board.length - 1]!.implied_value_usd) {
    return `all ${board.length} rows share the same implied value $${board[0]!.implied_value_usd}: a board that ranks nothing by value is not a ranking`;
  }
  for (const r of board) {
    const steps = r.farm_steps;
    if (steps.length < 3 || steps.length > 12) return `${r.slug} has ${steps.length} farm steps`;
    for (const s of steps) if (s.length < 20 || s.length > 600) return `${r.slug} has a farm step of ${s.length} characters`;
    if (!Number.isSafeInteger(r.implied_value_usd) || r.implied_value_usd <= 0) return `${r.slug} has implied value ${r.implied_value_usd}`;
  }
  return null;
}

/** A compact data.js: the dashboard's whole dataset as one script, no fetch and no network. */
export function dataScript(radar: RadarData): string {
  return `window.RADAR=${JSON.stringify(radar)};\n`;
}
