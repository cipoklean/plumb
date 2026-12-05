// self-test.mjs — the correctness evidence machine, v1.
//
// Plumb's claim is not "we are accurate" — it is "check us". This harness answers
// real questions through the live service, then independently re-reads ground truth
// from a SECOND source and diffs the two. Every run appends to evidence/correctness-log.md.
//
// Zero cost, no network-of-things account, no keys: ground truth here is public chain state.

import { validatorPerformance } from "../src/beacon.mjs";
import { gasPrice } from "../src/gas.mjs";
import { restJson, rpcCall } from "../src/rpc.mjs";
import { appendFileSync, mkdirSync } from "node:fs";

const CASES = [
  { kind: "validator", index: 1, note: "control — known-active genesis validator" },
  { kind: "validator", index: 1731581, note: "the slashed validator incumbents reported as healthy (probe evidence)" },
  { kind: "validator", index: 1000000, note: "high index — the case an incumbent spuriously rejected" },
  { kind: "gas", network: "ethereum", note: "busiest EVM chain" },
  { kind: "gas", network: "base", note: "L2 — the chains differ, answers must too" },
];

const SECOND_RPC = { ethereum: "https://eth.drpc.org", base: "https://base-rpc.publicnode.com" };

const lines = [];
const results = [];
function log(s) { lines.push(s); console.log(s); }

log(`\n## Plumb correctness self-test — ${new Date().toISOString()}\n`);

let pass = 0, fail = 0;
for (const c of CASES) {
  try {
    if (c.kind === "validator") {
      const ours = await validatorPerformance(c.index);
      // independent re-read from a DIFFERENT beacon implementation (lodestar vs publicnode)
      await new Promise((r) => setTimeout(r, 3500)); // lodestar rate-limits bursts; correctness is patient
      let theirs;
      for (let attempt = 0; attempt < 3; attempt++) {
        const { json } = await restJson(["https://lodestar-mainnet.chainsafe.io"], `/eth/v1/beacon/states/head/validators/${c.index}`).catch((e) => ({ json: null }));
        if (json?.data) { theirs = json.data; break; }
        await new Promise((r) => setTimeout(r, 5000));
      }
      if (!theirs) throw new Error("second-source beacon endpoint unavailable after retries");
      const eff = Number(theirs.validator.effective_balance) / 1e9;
      const bal = Number(theirs.balance) / 1e9;
      // effective balance, slashing and status must match exactly;
      // raw balance drifts with every attestation reward, so it gets a tolerance.
      const balDrift = Math.abs(ours.balance_eth - bal);
      const agree =
        ours.effective_balance_eth === eff &&
        balDrift < 0.01 &&
        ours.slashed === Boolean(theirs.validator.slashed) &&
        ours.status === theirs.status;
      log(`  (second source lodestar/chainsafe: eff ${eff} ETH, balance drift ${balDrift.toFixed(6)} ETH)`);
      const verdict = agree ? "AGREE" : "DISAGREE";
      log(`- validator ${c.index} (${c.note}): plumb eff ${ours.effective_balance_eth} ETH / status ${ours.status} / slashed ${ours.slashed} — second source ${verdict}`);
      results.push({ case: `validator-${c.index}`, verdict });
      agree ? pass++ : fail++;
    } else {
      const ours = await gasPrice(c.network);
      const { result } = await rpcCall([SECOND_RPC[c.network]], "eth_gasPrice");
      const theirs = Number(BigInt(result)) / 1e9;
      // gas moves block to block; agreement means within 30%
      const ratio = ours.gas_price_gwei / Math.max(theirs, 1e-9);
      const agree = ratio > 0.7 && ratio < 1.3;
      log(`- gas ${c.network} (${c.note}): plumb ${ours.gas_price_gwei} gwei vs independent read ${theirs.toFixed(4)} gwei — ${agree ? "AGREE" : "DISAGREE"}`);
      results.push({ case: `gas-${c.network}`, verdict: agree ? "AGREE" : "DISAGREE" });
      agree ? pass++ : fail++;
    }
  } catch (e) {
    log(`- ${c.kind} ${c.index || c.network}: ERROR — ${e.message}`);
    results.push({ case: `${c.kind}-${c.index || c.network}`, verdict: "ERROR", error: e.message });
    fail++;
  }
}

log(`\n**Result: ${pass}/${pass + fail} answers verified against independent ground truth.**\n`);

mkdirSync(new URL("../evidence/", import.meta.url).pathname, { recursive: true });
const evPath = new URL("../evidence/correctness-log.md", import.meta.url).pathname;
appendFileSync(evPath, lines.join("\n") + "\n");
console.log(`evidence appended to ${evPath}`);
process.exit(fail > 0 ? 1 : 0);
