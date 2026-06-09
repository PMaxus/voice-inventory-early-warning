// n8n Code node — "Expand & compute" (Inbound workflow)
//
// Core of the case: the LLM only UNDERSTANDS the message. This node does the
// math. It takes the array of items the AI returned, expands it into one n8n
// item per material, and computes the new stock with deterministic code:
//   - mode "consumed"  -> new = max(0, current - quantity)
//   - mode "remaining" -> new = quantity (the reported value itself)
// Unrecognized items (material_id == null, or id not in catalog) are marked
// recognized:false and never touch the database.

const aiOut = $input.first().json;
const items = (aiOut.output && aiOut.output.items) || aiOut.items || [];

const catalog = $('Prepare prompt').first().json.catalog;
const chatId = $('Prepare prompt').first().json.chat_id;
const username = $('Prepare prompt').first().json.username;
const transcript = $('Prepare prompt').first().json.text;

const out = [];

for (const it of items) {
  // AI could not map the phrase to a catalog id -> do not guess, do not write.
  if (it.material_id == null) {
    out.push({
      json: {
        recognized: false,
        material_query: it.material_query || 'неизвестная позиция',
        ack_line: `⚠️ Не понял позицию: "${it.material_query || 'n/a'}"`,
        chat_id: chatId,
      },
    });
    continue;
  }

  const mat = catalog.find((m) => Number(m.id) === Number(it.material_id));
  if (!mat) {
    out.push({
      json: {
        recognized: false,
        material_query: it.material_query || String(it.material_id),
        ack_line: `⚠️ id=${it.material_id} нет в каталоге`,
        chat_id: chatId,
      },
    });
    continue;
  }

  const cur = Number(mat.current_stock);
  const qty = Number(it.quantity);

  let newStock;
  let delta;
  if (it.mode === 'remaining') {
    newStock = qty;
    delta = +(cur - newStock).toFixed(2);
  } else {
    newStock = Math.max(0, +(cur - qty).toFixed(2));
    delta = qty;
  }
  newStock = +newStock.toFixed(2);

  out.push({
    json: {
      recognized: true,
      material_id: Number(mat.id),
      material_name: mat.name,
      notion_page_id: mat.notion_page_id,
      unit: mat.unit,
      mode: it.mode || 'consumed',
      quantity: qty,
      previous_stock: cur,
      new_stock: newStock,
      delta: delta,
      transcript,
      reported_by: username,
      chat_id: chatId,
      ack_line: `✅ ${mat.name}: ${cur} → ${newStock} ${mat.unit} (${
        it.mode === 'remaining' ? 'остаток' : 'списано'
      } ${delta})`,
    },
  });
}

return out;
