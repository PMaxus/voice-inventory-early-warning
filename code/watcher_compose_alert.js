// n8n Code node — "Compose alert" (Watcher workflow)
//
// Takes the low-stock items aggregated from PostgreSQL and builds one Markdown
// card for the manager: a header with the count and one line per item with its
// current stock and threshold.

const items = $input.first().json.items;

const lines = items.map(
  (i) => `• ${i.name} — ${i.current_stock} ${i.unit} (порог: ${i.threshold})`
);

const plural =
  items.length === 1 ? 'позиция' : items.length < 5 ? 'позиции' : 'позиций';
const header = `📉 *Риск дефицита* (${items.length} ${plural})`;
const text = `${header}\n\n${lines.join('\n')}\n\n_Создай заказ или скорректируй закупку._`;

return [{ json: { text } }];
