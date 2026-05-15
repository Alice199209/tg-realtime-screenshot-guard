import fetch from 'node-fetch';
import { config } from './config.js';

const api = `https://api.telegram.org/bot${config.botToken}`;

export async function telegram(method, payload = {}) {
  const res = await fetch(`${api}/${method}`, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify(payload),
  });
  const json = await res.json();
  if (!json.ok) throw new Error(`Telegram ${method} failed: ${JSON.stringify(json)}`);
  return json.result;
}

export async function getFile(fileId) {
  return telegram('getFile', { file_id: fileId });
}

export async function downloadTelegramFile(fileId) {
  const file = await getFile(fileId);
  const url = `https://api.telegram.org/file/bot${config.botToken}/${file.file_path}`;
  const res = await fetch(url);
  if (!res.ok) throw new Error(`Failed to download Telegram file: ${res.status}`);
  const arr = await res.arrayBuffer();
  return Buffer.from(arr);
}

export async function sendMessage(chatId, text, replyToMessageId) {
  return telegram('sendMessage', {
    chat_id: chatId,
    text,
    parse_mode: 'HTML',
    disable_web_page_preview: true,
    ...(replyToMessageId ? { reply_to_message_id: replyToMessageId } : {}),
  });
}

export function pickLargestPhoto(message) {
  const photos = message.photo || [];
  if (!photos.length) return null;
  return photos.reduce((a, b) => (a.file_size || 0) > (b.file_size || 0) ? a : b);
}
