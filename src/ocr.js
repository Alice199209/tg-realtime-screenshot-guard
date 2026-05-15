import { createWorker } from 'tesseract.js';

let workerPromise;
async function getWorker() {
  if (!workerPromise) {
    workerPromise = (async () => {
      const worker = await createWorker('eng');
      await worker.setParameters({
        tessedit_char_whitelist: 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789₹.,:/@_- +',
      });
      return worker;
    })();
  }
  return workerPromise;
}

export async function runOcr(buffer) {
  const worker = await getWorker();
  const { data } = await worker.recognize(buffer);
  const text = data?.text || '';
  return {
    text,
    confidence: data?.confidence || 0,
    fields: extractPaymentFields(text),
  };
}

export function extractPaymentFields(text) {
  const normalized = text.replace(/\s+/g, ' ').trim();

  const utrMatch = normalized.match(/(?:UTR|UPI Ref(?:erence)?|Ref(?:erence)? No\.?|Transaction ID|Txn ID)\s*[:#-]?\s*([A-Z0-9]{8,24})/i)
    || normalized.match(/\b([0-9]{10,18})\b/);

  const amountMatch = normalized.match(/(?:₹|Rs\.?|INR)\s*([0-9,.]+)/i)
    || normalized.match(/([0-9,.]+)\s*(?:₹|INR|Rs\.?)/i);

  const upiMatch = normalized.match(/\b[a-zA-Z0-9._-]{2,256}@[a-zA-Z]{2,64}\b/);

  const timeMatch = normalized.match(/\b(?:\d{1,2}[:.]\d{2}\s?(?:AM|PM)?)\b/i);
  const dateMatch = normalized.match(/\b(?:\d{1,2}[/-]\d{1,2}[/-]\d{2,4}|\d{4}[/-]\d{1,2}[/-]\d{1,2})\b/);

  const apps = ['GPay', 'Google Pay', 'PhonePe', 'Paytm', 'BHIM', 'Amazon Pay', 'Freecharge'];
  const app = apps.find(a => normalized.toLowerCase().includes(a.toLowerCase())) || null;

  return {
    utr: utrMatch?.[1] || null,
    amount: amountMatch?.[1] || null,
    upiId: upiMatch?.[0] || null,
    time: timeMatch?.[0] || null,
    date: dateMatch?.[0] || null,
    app,
  };
}
