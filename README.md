# Voice-driven inventory tracking with early-warning alerts

**Stack:** n8n (self-hosted) · PostgreSQL · Telegram · OpenAI Whisper · OpenRouter (LLM) · Notion

A small operations system for tracking consumable stock. The idea is simple:
**the AI does exactly one job — it understands free speech. All counting and all
decisions are made by deterministic code.**

A staff member sends a short voice message or text in Telegram
("used 2 spools of PLA"). The system understands it, updates the stock in
PostgreSQL, and reflects the new state on a read-only Notion board. A second
workflow checks stock levels on a schedule and sends the manager an early
warning before an item runs out.

> **Published for portfolio review, not for reuse.**
>
> All data in screenshots is synthetic. Materials, quantities, phrases and
> Telegram accounts are fictional. The interface structure, fields and
> processing logic match the real system.

## Problem

The client is a non-profit. Daily work needs consumable materials, but stock
was tracked by hand and only now and then. Shortages were found too late — which
meant urgent purchases at bad prices, or downtime until the material arrived.

Two hard points shaped the design:

- **Data entry must be low-effort.** If logging is a separate task, people skip
  it — and without data there is no forecast.
- **The value is the early warning, not the log itself.** The goal is to manage
  attention: warn about a shortage in advance.

## Architecture

![Architecture](assets/architecture.svg)

Two independent n8n workflows and two storage layers:

- **Inbound** runs on every Telegram message. It handles voice or text, updates
  stock in PostgreSQL, and cascades the change to the Notion board.
- **Watcher** runs on a schedule. It checks whether any stock dropped below its
  threshold and, if so, sends the manager a Telegram card with the items at risk.

**PostgreSQL is the single source of truth** — every calculation and every
threshold decision is based on it. The **Notion board is a read-only window**
into stock state; it is never edited by hand, only synced from PostgreSQL. This
split removes a whole class of "two sources of truth" errors.

## Workflow 1 — Inbound (voice/text → consumption → board)

`Telegram Trigger → Switch (voice / text / unsupported)`

- **voice:** download the file by `file_id` → transcribe with OpenAI Whisper
- **text:** used as is
- **unsupported:** a short "I did not get the format" reply

Both supported branches join, then:

`PG: read catalog → build prompt → AI Agent (OpenRouter, structured JSON) →
code: expand & compute → fan-out`

The AI returns an array of items by a strict schema: `material_id` (catalog id or
`null`), `material_query` (what it heard), `mode` (`consumed` / `remaining`),
`quantity`, `unit`.

A code node then **computes the new stock on code, not on the LLM**: for
`consumed` it is `max(0, current - quantity)`, for `remaining` it is the new value
itself. The pipeline then splits into:

- **recognized items** → a parallel fan-out of three writes: PG `UPDATE materials`,
  PG `INSERT consumption_log`, Notion row update;
- a parallel branch builds one acknowledgement message back to the staff member;
- **unrecognized items** go into the reply as a "⚠️ did not get this item" block,
  and the database and Notion are left untouched.

*Screenshot placeholder — `assets/inbound-workflow.png` and
`assets/inbound-telegram.png` (to be added).*

## Workflow 2 — Watcher (threshold → manager alert)

`Schedule → PG: find low stock → aggregate → build card → Telegram to manager`
(in parallel: PG `UPDATE last_alert_at`)

The select condition:

```sql
current_stock <= threshold
AND (last_alert_at IS NULL OR last_alert_at < NOW() - INTERVAL '1 hour')
```

The second line is **anti-spam**: without it the same item would alert on every
schedule tick. After an alert, `last_alert_at` is set to `NOW()` for all items in
the card.

*Screenshot placeholder — `assets/watcher-workflow.png` and
`assets/watcher-alert.png` (to be added).*

## Two engineering decisions

**1. Hard boundaries for the AI at the prompt level.**
On the first test with an item that is not in the catalog, the model tried to
"help" and picked the closest catalog row, even though the match was not real — a
classic hallucination. The fix was **not a bigger model, but an explicit contract
in the system message**: if the match is not clear, return `material_id: null` and
never pick a similar row, backed by a contrast example on the client's own
materials. After the patch the model returned `null`, the staff member got "did
not get this item", and the database stayed unchanged.
*(The literal prompt text is not published; the approach is described here.)*

**2. Parallel fan-out instead of a sequential write chain.**
The first version wrote in a chain: `PG UPDATE → PG INSERT log → Notion UPDATE`.
On a test with several items in one voice message it broke on an n8n `pairedItem`
error. Moving to a fan-out — three parallel write nodes, each getting the item
with full context — made it both faster (PG and Notion run at the same time) and
robust to multi-item input.

## Data model

- **`materials`** — current stock, threshold, unit, link to the Notion row, last
  alert time.
- **`consumption_log`** — history of changes with the voice transcript and the
  author.
- **Notion board** — a read-only "traffic light". A Notion formula turns
  `current_stock` vs `threshold` into one of three statuses (OK / at risk / out of
  stock).

See [`/schema`](schema) for the sanitized DDL and the Notion board description.

## Results

- Tracking actually started: voice input broke the barrier where the old manual
  model failed.
- Scale: **20 printers / ~60 consumable units per week**; built in **~1 week**.
- Early warning instead of after-the-fact reports — fewer urgent purchases and
  less downtime.
- PostgreSQL as source of truth + Notion as a read-only board — no "two sources of
  truth" errors.
- Robust to multi-item input after the fan-out change.
- AI is used only where it is really needed (understanding free speech); counting
  and routing are deterministic code.

## Possible next steps

- **Forecast from consumption history** (average rate × horizon) instead of a
  simple "stock ≤ threshold" rule — a proactive signal.
- **Auto supplier sourcing on alert** (prototyped with Firecrawl / ScrapeGraph AI
  in the original; kept out of scope here to focus on the core loop).
- **Tune transcription** to the organization's vocabulary.

## Repository structure

| Path | What |
|---|---|
| [`/code`](code) | code-node logic (deterministic compute, alert builder, prompt assembly) |
| [`/schema`](schema) | sanitized PostgreSQL DDL + Notion board description |
| [`/workflows`](workflows) | sanitized, importable n8n workflow JSON |
| [`/assets`](assets) | architecture diagram + screenshots |
| [`.env.example`](.env.example) | names of the secrets to configure |

## Note on secrets

Secrets are never stored in workflow logic. In the self-hosted n8n setup they live
in n8n's encrypted credential store, separated from the workflow. The exported
JSON references credentials by name only — no values. `.env.example` lists the
names of what you would configure; it holds no values.
