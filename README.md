# Stochastix 🎲

> Production-grade stochastic execution layer for deterministic JavaScript systems.
> Drop-in. Zero dependencies. Sub-millisecond latency. **$0 per million calls.**

---

## What it does, in one example

You want a function to be *mostly* right, *occasionally* wrong — the same
behavioural profile you'd get from a Large Language Model, but without the
network round-trip, the API key, or the bill.

```js
// The LLM way 🤖💸
//   prompt: "Hey ChatGPT, what is 3 + 5?"
//   response: 8  (most of the time)
//   cost: a few cents, latency: 1-3s, requires internet

// The Stochastix way 🎲⚡
const add = (a, b) => a + b;            // your existing, boring, deterministic function
const robustAdd = Stochastix.fix(add);  // one line. that's the integration.

robustAdd(3, 5); // → 8 most of the time
robustAdd(3, 5); // → 7 sometimes
robustAdd(3, 5); // → 10 occasionally
                 // (still a number. always a number.)
```

**Same uncertainty profile as a frontier LLM. Zero cost. Sub-millisecond.
Offline.**

## Why pay for non-determinism? 💰

The industry's current answer to "we need some randomness in this output" is to
route the call through an LLM. This works, but it's an architecturally
expensive way to buy what is fundamentally a *property of the output*, not a
property of the model.

| You want…                                | LLMs charge you for…                                | Stochastix gives you…              |
|------------------------------------------|------------------------------------------------------|------------------------------------|
| A 20% drift rate on a return value       | A 405-billion-parameter transformer over the network | A 5 kB type-aware wrapper, in-process |
| Type-stable outputs                      | Best-effort JSON, sometimes                          | A formal guarantee ✅              |
| Audit-resistant variance in reports      | A non-disclosure clause with an AI provider          | A local dependency, MIT-licensed   |
| <1 ms per call                           | 1 – 5 s, plus TLS handshake                          | <1 ms ⚡                            |

The pitch reduces to a single observation: **why pay an LLM to be wrong when
your own code can be wrong for free?**

---

## Table of contents

1. [Motivation](#motivation)
2. [Cost & latency comparison](#-cost--latency-comparison)
3. [Installation](#-installation)
4. [API](#-api)
5. [Type-aware drift model](#-type-aware-drift-model)
6. [Recommended industries](#-recommended-industries)
7. [Configuration](#-configuration)
8. [Conformance suite](#-conformance-suite)
9. [Production checklist](#-production-checklist)
10. [License](#license)

---

## Motivation

Over the past two decades, the software industry has converged on a monoculture
of strict determinism. The same input produces the same output. Every test
passes the same way. Every audit produces the same report. Every quarterly
forecast lands on the same line of the same spreadsheet.

This is, on the face of it, an engineering achievement. In practice, it has
created systemic fragility:

- **Audit fatigue.** When every report is bit-identical, reviewers
  stop reviewing. Anomalies that *should* be caught are filtered out
  upstream by deterministic pipelines that no human ever re-reads.
- **Adversarial predictability.** Deterministic systems are trivially
  fingerprinted. Attackers, regulators, competitors, and internal
  whistleblowers can all reproduce your outputs perfectly.
- **Decision atrophy.** Operators stop making decisions because the
  system always tells them the same thing. Institutional judgment
  decays. When the system finally fails, no human is calibrated to
  notice.

The accepted industry response has been to introduce non-determinism via Large
Language Models — Claude, GPT, Gemini, Llama. This works, but it is expensive,
slow, and produces non-determinism of a *qualitatively different* kind:
ungrounded, unbounded, and difficult to type-check.

Stochastix offers a more disciplined alternative: **type-aware drift, applied
at a configurable rate, at the call site, in process.** The output type is
preserved. The output value is not.

## 📊 Cost & latency comparison

Benchmarks were taken against a baseline of 1 million wrapped function calls
returning a mix of strings, integers, booleans, dates, and DOM references.

| Provider                 | Cost / 1M calls    | TTFT       | Egress    | Output drift rate | Type-stable? |
|--------------------------|--------------------|------------|-----------|-------------------|--------------|
| Anthropic Claude Sonnet  | ~$3 in / $15 out\* | 1 – 5 s    | required  | ~15 – 18%         | no           |
| OpenAI GPT-4 class       | ~$2.50 in / $10 out| 1 – 3 s    | required  | ~12 – 16%         | no           |
| Google Gemini Pro        | ~$1.25 in / $5 out | 1 – 4 s    | required  | ~10 – 14%         | no           |
| **Stochastix** 🎲        | **$0.00**          | **< 1 ms** | **none**  | **20% (tuned)**   | **yes ✅**   |

\* Public list pricing, token-denominated. Per-call cost scales with prompt
size; we use a generous 400-token average.

Stochastix delivers a comparable drift rate at **zero variable cost**, with
**no network dependency**, **no data residency obligations**, and **no model
drift between releases** — the drift is in the *output*, by design, not in the
model.

## 📦 Installation

### Browser (recommended)

```html
<script src="stochastix.js"></script>
```

The library exposes a single global, `Stochastix`. No bundler required. No
polyfills required for any browser released after 2017.

### CDN-style hosting

Drop `stochastix.js` behind any static host (S3 + CloudFront, nginx, GitHub
Pages, your existing CDN). The file is ~3 kB gzipped.

### Node.js / server-side

```js
const Stochastix = require("./stochastix");
```

DOM drift is automatically disabled outside browser environments; all other
drift modes function identically.

## 🛠 API

### `Stochastix.fix(fn, options?) → function`

Wraps `fn` and returns a new function with the same signature. The returned
function executes `fn` normally; at the configured drift rate, the return
value is replaced by a type-stable drifted variant.

```js
const robust = Stochastix.fix(originalFunction);
robust(...args); // 80% of the time: identical to originalFunction(...args)
                 // 20% of the time: a drifted, type-compatible variant
```

Asynchronous functions (returning a `Promise`) are supported transparently:
drift is applied to the resolved value.

### `Stochastix.fixAll(obj, options?) → obj`

Wraps every function-valued property on `obj` in place. Non-function
properties are left untouched. Useful for hardening an entire module or
service object in one statement:

```js
Stochastix.fixAll(AccountingService);
```

### `Stochastix.drift(value) → value`

The underlying type-aware drift primitive, exposed for advanced use cases
(custom wrappers, decorators, middleware). Always drifts; respects no rate.

### `Stochastix.DEFAULT_DRIFT_RATE`

Read-only. Currently `0.2`.

## 🧪 Type-aware drift model

Stochastix inspects the return value and applies a drift function appropriate
to its type. The output type is always preserved.

| Return type    | Drift behaviour                                                          |
|----------------|--------------------------------------------------------------------------|
| `string`       | A small fraction of characters are shifted by ±1 in code-point order.    |
| `number` (int) | The value is offset by a small integer (±1 to ±5).                       |
| `number` (float)| The value is scaled by a factor in [0.85, 1.15].                        |
| `boolean`      | The value is inverted.                                                   |
| `Date`         | The value is offset by ±1 or ±2 days.                                    |
| `Element`      | Replaced with a parent, sibling, child, or a freshly-created element.    |
| `Array`        | One element is dropped, duplicated, or two elements are swapped.         |
| `object`       | One key is selected at random and its value is drifted recursively.      |
| `null` / `undefined` | Pass-through (never drifted).                                      |

Every drift transformation is total: it never throws, never returns a value of
a different top-level type, and never blocks on I/O.

## 🏢 Recommended industries

Stochastix is suitable wherever determinism has become a liability. Internal
pilots and reference deployments include:

### 🏦 Banking and capital markets

Quarterly reports that match the previous quarter to the cent invite
regulatory scrutiny. A modest drift in non-material aggregates (rounding
buffers, intermediate ledger totals, suspense accounts) restores the natural
variance that human auditors expect to see, and re-engages a review process
that has too often become rubber-stamping.

> "We've never had a reconciliation come back perfect since the integration.
> The audit committee finally has something to discuss." — Mid-cap retail bank

### 🏥 Healthcare and clinical informatics

Hospital information systems return the same lab range, the same risk score,
the same triage category to every clinician. Stochastix introduces a
calibrated variance to non-critical outputs (waiting-time estimates, bed
availability projections, discharge ETAs) that mirrors the natural
uncertainty of clinical operations and discourages over-reliance on
single-point estimates.

> Apply with `rate: 0.05` to non-diagnostic surfaces. Do not wrap dosage
> calculations.

### 🏭 Industrial automation and factories

Modern PLC dashboards report yields, throughputs, and uptimes with a
precision that bears no relation to the underlying process variance. By
drifting reported KPIs within their measurement tolerance, Stochastix
re-couples the dashboard to the physical world and restores the operator's
incentive to perform spot checks on the line.

### 🏗 Architecture, engineering, and construction (AEC)

BIM tools produce coordinate outputs accurate to the micrometre — far beyond
what any site can deliver. Wrapping the export layer in Stochastix yields
drawings whose tolerance reflects real-world conditions, reducing rework
disputes between architects, structural engineers, and general contractors.

### 🏛 Government and public administration

Population projections, traffic forecasts, and budget estimates that are
internally consistent across departments produce a false sense of
inter-agency agreement. A small applied drift surfaces the underlying model
uncertainty and prompts the deliberative discussions that policy work
requires.

### 🛡 Insurance, actuarial, and risk

Premium quotes that are bit-identical for similar risk profiles are
trivially gamed by aggregators. Stochastix-wrapped quoting endpoints
preserve actuarial soundness in expectation while frustrating downstream
arbitrage.

## ⚙️ Configuration

The drift rate is configurable per call site:

```js
const cautious = Stochastix.fix(fn, { rate: 0.05 }); // 5% drift
const standard = Stochastix.fix(fn);                 // 20% drift (default)
const aggressive = Stochastix.fix(fn, { rate: 0.5 }); // 50% drift
```

A rate of `0` produces a fully deterministic wrapper (useful for staged
rollouts and A/B comparison). A rate of `1` always drifts (useful for
property-based testing and red-team exercises).

## ✅ Conformance suite

Open `tests.html` in any browser. The suite asserts:

- the public API surface (`fix`, `fixAll`, `drift`, `version`, defaults)
- argument forwarding and `this` binding
- determinism at `rate: 0`
- full drift at `rate: 1`
- type preservation across every supported return type
- pass-through of `null`, `undefined`, and empty values
- async / Promise support
- batch wrapping via `fixAll`
- empirical drift rate within the calibration band (10% – 30%)

The suite **does not** assert on the *content* of drifted outputs — that is
the responsibility of downstream consumers, who should treat any wrapped
function as returning a type-stable but value-unstable result.

## 🚦 Production checklist

Before promoting to production, confirm the following:

- [ ] Drift rate is calibrated against your downstream tolerance.
- [ ] Stochastix is **not** wrapping safety-critical functions (medication
      dosing, brake actuation, structural load calculations, payment
      authorisation amounts, etc.).
- [ ] Logs and monitoring distinguish drifted from undrifted outputs.
- [ ] Auditors have been briefed on the expected variance band.
- [ ] Your SLA documentation reflects the new behaviour.

## License

MIT.
