// n8n Code node — "Prepare prompt" (Inbound workflow)
//
// Collects the message text (from the voice or text branch), the catalog read
// from PostgreSQL, and the Telegram author, then builds the prompt for the AI
// Agent. The catalog is injected so the model can map free speech to catalog ids.
//
// NOTE: the literal prompt text is redacted for portfolio review. The approach
// is described in the README (hard "no-guess" contract + a contrast example).
// The data flow and catalog-injection mechanic are kept intact.

const catalogRows = $input.all().map((i) => i.json);
const trigger = $('Telegram Trigger').first().json;
const isVoice = !!(trigger.message && trigger.message.voice);

let text = '';
if (isVoice) {
  try { text = $('Set text (voice)').first().json.text; } catch (e) { text = ''; }
} else {
  try { text = $('Set text (text)').first().json.text; } catch (e) { text = ''; }
}
if (!text) { text = (trigger.message && trigger.message.text) || ''; }

const chatId = trigger.message.chat.id;
const from = trigger.message.from || {};
const username = from.username || from.first_name || 'unknown';

// The catalog is injected into the prompt so the model can map free speech to catalog ids.
const catalogLines = catalogRows.map((r) => `${r.id}. ${r.name} (${r.unit})`).join('\n');

// Prompt text redacted for portfolio review — see README for the approach.
// The user prompt injects the catalog and the staff message, and asks the model to
// return an array of items by a strict schema: material_id (catalog id or null),
// material_query, mode ('consumed' | 'remaining'), quantity, unit.
const prompt = [
  '[PROMPT REDACTED — see README]',
  catalogLines, // catalog injected here
  text,         // staff message injected here
].join('\n\n');

return [{ json: { prompt, text, chat_id: chatId, username, catalog: catalogRows } }];
