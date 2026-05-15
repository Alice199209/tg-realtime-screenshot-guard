export function htmlEscape(s = '') {
  return String(s).replace(/[&<>'"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', "'": '&#39;', '"': '&quot;' }[c]));
}

export function formatAlert({ risk, ocr, tamper, message }) {
  const user = message.from || {};
  const name = user.username ? `@${user.username}` : `${user.first_name || ''} ${user.last_name || ''}`.trim() || user.id;
  const fields = risk.fields || {};

  const emoji = risk.verdict === 'SCAM' ? '🚨' : risk.verdict === 'SUSPICIOUS' ? '⚠️' : '✅';
  const title = `${emoji} <b>Payment Screenshot Check: ${risk.verdict}</b>`;

  const lines = [
    title,
    `Risk Score: <b>${risk.score}/100</b>`,
    `User: <b>${htmlEscape(name)}</b>`,
    '',
    '<b>Extracted</b>',
    `UTR: ${htmlEscape(fields.utr || 'not found')}`,
    `Amount: ${htmlEscape(fields.amount || 'not found')}`,
    `UPI ID: ${htmlEscape(fields.upiId || 'not found')}`,
    `App: ${htmlEscape(fields.app || 'unknown')}`,
    `Date/Time: ${htmlEscape([fields.date, fields.time].filter(Boolean).join(' ') || 'not found')}`,
    '',
    '<b>Reasons</b>',
    ...(risk.reasons.length ? risk.reasons.map(r => `• ${htmlEscape(r)}`) : ['• No major issue found']),
    '',
    `<b>Image</b>: ${tamper.meta.width || '?'}x${tamper.meta.height || '?'} ${htmlEscape(tamper.meta.format || '')}, EXIF: ${tamper.meta.hasExif ? 'yes' : 'no'}`,
    '',
    'Reminder: verify final payment status in bank/payment dashboard, not only by screenshot.',
  ];

  return lines.join('\n');
}
