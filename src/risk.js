import { config } from './config.js';

const recentUtrs = new Map();

setInterval(() => {
  const now = Date.now();
  const ttl = config.utrMemoryTtlMinutes * 60 * 1000;
  for (const [utr, entry] of recentUtrs.entries()) {
    if (now - entry.firstSeen > ttl) recentUtrs.delete(utr);
  }
}, 60_000).unref();

export function scoreRisk({ ocr, tamper, telegramUser }) {
  const reasons = [];
  let score = 0;

  const fields = ocr.fields || {};

  if (!fields.utr) { score += 25; reasons.push('Missing UTR / transaction reference'); }
  if (!fields.amount) { score += 15; reasons.push('Missing payment amount'); }
  if (!fields.upiId) { score += 10; reasons.push('Missing UPI ID'); }
  if (!fields.time && !fields.date) { score += 10; reasons.push('Missing clear transaction time/date'); }
  if (ocr.confidence < 45) { score += 18; reasons.push('Low OCR confidence'); }

  if (fields.utr) {
    const old = recentUtrs.get(fields.utr);
    if (old) {
      score += 35;
      reasons.push(`Duplicate UTR seen in last ${config.utrMemoryTtlMinutes} minutes`);
    } else {
      recentUtrs.set(fields.utr, {
        firstSeen: Date.now(),
        userId: telegramUser?.id,
        username: telegramUser?.username,
      });
    }
  }

  if (tamper.score >= 70) { score += 35; reasons.push('Image tamper score is high'); }
  else if (tamper.score >= 45) { score += 20; reasons.push('Image tamper score is medium'); }

  reasons.push(...tamper.reasons.slice(0, 4));

  score = Math.max(0, Math.min(100, Math.round(score)));
  const verdict = score >= config.scamScore ? 'SCAM' : score >= config.warnScore ? 'SUSPICIOUS' : 'SAFE';

  return { score, verdict, reasons: [...new Set(reasons)], fields };
}
