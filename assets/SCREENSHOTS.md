# Screenshots (to be added)

`architecture.svg` is generated and used in the README. The screenshots below are
placeholders — drop the image files here with these names and they will line up
with the README references. **All screenshots must use synthetic data** (fictional
materials, quantities, phrases and Telegram accounts).

| File | What it should show |
|---|---|
| `inbound-workflow.png` | The Inbound workflow in n8n (Telegram Trigger → Switch → voice/text → AI Agent → Expand & compute → fan-out to PG / Notion + ack). |
| `inbound-telegram.png` | Telegram chat with successful tests: a text write-off, a `remaining`-mode message, and a voice message with two items in one phrase (single reply listing both). |
| `inbound-unrecognized.png` | Telegram test of an unrecognized item ("used a roll of copper wire") → "⚠️ did not get this item", with no DB / Notion change. |
| `watcher-workflow.png` | The Watcher workflow in n8n (Schedule → PG find low → Aggregate → Build card → Telegram; parallel PG update `last_alert_at`). |
| `watcher-alert.png` | The "📉 Risk of shortage (N items)" Telegram card with current stock and threshold per item. |
| `postgres-nocodb.png` | The `materials` and `consumption_log` tables (e.g. via a NocoDB viewer) — each phrase turned into a structured row with mode, quantity and the original text. |
| `notion-board.png` | The Notion board with all three statuses at once (🔴 / ⚠️ / ✅) and the Current stock / Threshold / Unit / Category / Status columns. |
