import { config, assertConfig } from './config.js';
import { telegram } from './telegram.js';

assertConfig();
if (!config.publicUrl) throw new Error('Missing PUBLIC_URL');

const url = `${config.publicUrl.replace(/\/$/, '')}/telegram/webhook/${encodeURIComponent(config.webhookSecret)}`;
const result = await telegram('setWebhook', {
  url,
  allowed_updates: ['message', 'edited_message'],
  drop_pending_updates: true,
});
console.log('Webhook set:', result);
console.log(url);
