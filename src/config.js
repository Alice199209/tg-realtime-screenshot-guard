import dotenv from 'dotenv';
dotenv.config();

export const config = {
  port: Number(process.env.PORT || 3000),
  publicUrl: process.env.PUBLIC_URL || '',
  botToken: process.env.TELEGRAM_BOT_TOKEN || '',
  webhookSecret: process.env.TELEGRAM_WEBHOOK_SECRET || 'change-this-secret',
  allowedChatId: process.env.ALLOWED_CHAT_ID || '',
  warnScore: Number(process.env.WARN_SCORE || 60),
  scamScore: Number(process.env.SCAM_SCORE || 80),
  maxImageMb: Number(process.env.MAX_IMAGE_MB || 8),
  utrMemoryTtlMinutes: Number(process.env.UTR_MEMORY_TTL_MINUTES || 10),
  enableAutoReply: String(process.env.ENABLE_AUTO_REPLY || 'true') === 'true',
};

export function assertConfig() {
  if (!config.botToken) throw new Error('Missing TELEGRAM_BOT_TOKEN');
}
