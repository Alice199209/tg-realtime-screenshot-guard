import Fastify from 'fastify';
import cors from '@fastify/cors';
import { config, assertConfig } from './config.js';
import { downloadTelegramFile, pickLargestPhoto, sendMessage } from './telegram.js';
import { runOcr } from './ocr.js';
import { analyzeImageTamper } from './tamper.js';
import { scoreRisk } from './risk.js';
import { formatAlert } from './format.js';

assertConfig();
const app = Fastify({ logger: true, bodyLimit: config.maxImageMb * 1024 * 1024 + 1024 * 1024 });
await app.register(cors, { origin: true });

app.get('/', async () => ({
  ok: true,
  service: 'TG Realtime Screenshot Guard',
  storage: 'stateless-memory-only',
}));

app.post('/telegram/webhook/:secret', async (req, reply) => {
  if (req.params.secret !== config.webhookSecret) {
    reply.code(403);
    return { ok: false, error: 'bad secret' };
  }

  const update = req.body;
  const message = update.message || update.edited_message;
  if (!message) return { ok: true, skipped: 'no message' };

  const chatId = String(message.chat?.id || '');
  if (config.allowedChatId && chatId !== String(config.allowedChatId)) {
    return { ok: true, skipped: 'chat not allowed' };
  }

  const photo = pickLargestPhoto(message);
  if (!photo) return { ok: true, skipped: 'no photo' };

  if ((photo.file_size || 0) > config.maxImageMb * 1024 * 1024) {
    if (config.enableAutoReply) {
      await sendMessage(chatId, `⚠️ Image too large. Max allowed: ${config.maxImageMb}MB`, message.message_id);
    }
    return { ok: true, skipped: 'too large' };
  }

  let imageBuffer;
  try {
    imageBuffer = await downloadTelegramFile(photo.file_id);
    const [ocr, tamper] = await Promise.all([
      runOcr(imageBuffer),
      analyzeImageTamper(imageBuffer),
    ]);
    const risk = scoreRisk({ ocr, tamper, telegramUser: message.from });

    if (config.enableAutoReply && risk.verdict !== 'SAFE') {
      await sendMessage(chatId, formatAlert({ risk, ocr, tamper, message }), message.message_id);
    }

    return { ok: true, verdict: risk.verdict, score: risk.score };
  } finally {
    // Do not store image. Drop reference so GC can reclaim memory.
    imageBuffer = null;
  }
});

app.listen({ port: config.port, host: '0.0.0.0' });
