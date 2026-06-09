# Notion board — read-only showcase

The Notion board is a **read-only window** into stock state. It is never edited by
hand: the Inbound workflow updates the `Current stock` field of the linked row
after every change (the row is matched by `notion_page_id` stored in PostgreSQL).

Keeping PostgreSQL as the source of truth and Notion as a pure mirror removes the
"two sources of truth" class of errors.

## Columns

| Column | Type | Source |
|---|---|---|
| Name | Title | the material name |
| Current stock | Number | synced from PostgreSQL by the Inbound workflow |
| Threshold | Number | the early-warning level |
| Unit | Text / Select | unit of measure (spool, liter, piece, ...) |
| Category | Select | grouping for readability |
| Status | Formula | traffic light, computed in Notion (see below) |
| Last updated | Last edited time | shows the data is live |

## Status formula (traffic light)

`Status` is a **Notion formula**, computed inside Notion from `Current stock` and
`Threshold`. It returns one of three states so the manager gets one clear window:

- ✅ **OK** — `current_stock` comfortably above `threshold`
- ⚠️ **At risk** — `current_stock` at or near `threshold`
- 🔴 **Out of stock** — `current_stock` at zero

The exact thresholds for "near" are a Notion formula detail and are tuned per
client; the principle is `current_stock` vs `threshold`.
