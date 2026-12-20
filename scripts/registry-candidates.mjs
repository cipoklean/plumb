// registry-candidates.mjs — one-off 0.3.8 registry generation script.
// For each candidate symbol: Blockscout exact-symbol search (retry on 5xx),
// dominance rule (>= 1000 holders and >= 20x the next item's holders, or the
// only one), then on-chain symbol()/decimals() verification through our own
// RPC list. Emits /tmp/plumb-038-registry.tsv. NOT part of the test suite.
import { writeFileSync } from "node:fs";
import { TOKENS, RPCS } from "../src/token.mjs";
import { rpcCall } from "../src/rpc.mjs";

const SYMBOLS = ("LRC STORJ GRT MNT SAFE RSETH EZETH ETHFI EIGEN PENDLE MORPHO SKY FRAX FXS LUSD GHO CRVUSD RPL SNX BAL 1INCH SUSHI YFI ZRX BAT MANA SAND APE AXS CHZ ENJ GALA IMX BLUR DYDX FET RENDER INJ QNT OKB LEO CRO TUSD USDP PAXG XAUT WBETH FRXETH SFRXETH METH OSETH SWETH TBTC LBTC FDUSD RLUSD USD1 USDY ZRO W STRK ZK GNO COW LPT ANKR SSV NEXO AMP ILV MASK API3 BAND UMA KNC OCEAN NMR AUDIO WOO FLOKI TURBO MOG SPX ONDO ENA WLD ARKM AEVO ALT PYTH JASMY CVX LQTY SPELL OHM RSR CELR SKL GLM TRAC AGIX PRIME BEAM").split(" ");

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function searchSymbol(sym) {
  for (let attempt = 0; attempt < 4; attempt++) {
    try {
      const res = await fetch(`https://eth.blockscout.com/api/v2/tokens?q=${encodeURIComponent(sym)}`, {
        headers: { accept: "application/json", "user-agent": "PlumbRegistryGen/0.3.8" },
        signal: AbortSignal.timeout(8000),
      });
      if (!res.ok) {
        if (res.status >= 500 && attempt < 3) { await sleep(500 * (attempt + 1)); continue; }
        return { error: `HTTP ${res.status}` };
      }
      const body = await res.json();
      return { items: body.items || [] };
    } catch (e) {
      if (attempt < 3) { await sleep(500 * (attempt + 1)); continue; }
      return { error: String(e?.message || e) };
    }
  }
  return { error: "exhausted" };
}

function decodeAbiStringHex(hex) {
  if (typeof hex !== "string" || !hex.startsWith("0x")) return null;
  const data = hex.slice(2);
  try {
    if (data.length >= 128) {
      const len = Number(BigInt("0x" + data.slice(64, 128)));
      if (len > 64) return null;
      return Buffer.from(data.slice(128, 128 + len * 2), "hex").toString("utf8");
    }
    if (data.length === 64) {
      const trimmed = Buffer.from(data, "hex").toString("utf8").replace(/\0+$/g, "");
      return trimmed || null;
    }
    return null;
  } catch { return null; }
}

const rows = [];
const existing = new Set(Object.keys(TOKENS.ethereum));

for (const sym of SYMBOLS) {
  const row = { symbol: sym, onchain: "", name: "", address: "", decimals: "", holders: "", mcap: "", verdict: "" };
  if (existing.has(sym)) {
    row.verdict = "skip: already in TOKENS.ethereum";
    rows.push(row); continue;
  }
  await sleep(1000); // blockscout rate limit
  const r = await searchSymbol(sym);
  if (r.error) { row.verdict = `skip: search failed ${r.error}`; rows.push(row); continue; }
  const exact = (r.items || []).filter(
    (x) => (x.type || "ERC-20") === "ERC-20" &&
      (x.symbol || "").toLowerCase() === sym.toLowerCase() &&
      (x.address_hash || x.address) &&
      Number(x.circulating_market_cap ?? 0) > 0
  );
  exact.sort((a, b) => Number(b.holders_count ?? b.holders ?? 0) - Number(a.holders_count ?? a.holders ?? 0));
  const top = exact[0];
  if (!top) { row.verdict = "skip: no exact-symbol ERC-20 with mcap > 0"; rows.push(row); continue; }
  const topHolders = Number(top.holders_count ?? top.holders ?? 0) || 0;
  const nextHolders = exact[1] ? Number(exact[1].holders_count ?? exact[1].holders ?? 0) || 0 : 0;
  if (topHolders < 1000) { row.verdict = `skip: top holder count ${topHolders} < 1000`; rows.push(row); continue; }
  if (exact.length > 1 && topHolders < 20 * nextHolders) {
    row.verdict = `skip: not dominant (${topHolders} vs next ${nextHolders}, needs 20x)`;
    rows.push(row); continue;
  }
  const address = top.address_hash || top.address;
  row.address = address;
  row.holders = String(topHolders);
  row.mcap = String(Math.round(Number(top.circulating_market_cap ?? 0)));
  row.name = top.name || "";
  try {
    const [symRes, decRes] = await Promise.all([
      rpcCall(RPCS.ethereum, "eth_call", [{ to: address, data: "0x95d89b41" }, "latest"], { timeoutMs: 6000 }),
      rpcCall(RPCS.ethereum, "eth_call", [{ to: address, data: "0x313ce567" }, "latest"], { timeoutMs: 6000 }),
    ]);
    const onchainSym = decodeAbiStringHex(symRes?.result);
    if (!onchainSym || onchainSym.toLowerCase() !== sym.toLowerCase()) {
      row.onchain = onchainSym || "";
      row.verdict = `skip: on-chain symbol '${onchainSym}' != ${sym}`;
      rows.push(row); continue;
    }
    const decHex = decRes?.result;
    if (typeof decHex !== "string" || !/^0x[0-9a-fA-F]{64}$/.test(decHex)) {
      row.verdict = "skip: decimals() undecodable"; rows.push(row); continue;
    }
    const dec = Number(BigInt(decHex));
    if (!(dec >= 0 && dec <= 36)) { row.verdict = `skip: decimals ${dec} out of range`; rows.push(row); continue; }
    row.onchain = onchainSym;
    row.decimals = String(dec);
    row.verdict = "accept";
  } catch (e) {
    row.verdict = `skip: on-chain verification failed ${String(e?.message || e)}`;
  }
  rows.push(row);
}

const tsv = ["symbol\tonchain_symbol\tname\taddress\tdecimals\tholders\tmcap\tverdict",
  ...rows.map((r) => [r.symbol, r.onchain, r.name, r.address, r.decimals, r.holders, r.mcap, r.verdict].join("\t"))].join("\n") + "\n";
writeFileSync("/tmp/plumb-038-registry.tsv", tsv);
const acc = rows.filter((r) => r.verdict === "accept");
console.log(`accepted: ${acc.length}, skipped: ${rows.length - acc.length}, total: ${rows.length}`);
console.log("ACCEPTED:");
for (const r of acc) console.log(`${r.symbol}\t${r.address}\t${r.name}`);
console.log("TSV: /tmp/plumb-038-registry.tsv");
