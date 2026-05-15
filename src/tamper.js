import sharp from 'sharp';
import crypto from 'crypto';

export async function analyzeImageTamper(buffer) {
  const image = sharp(buffer, { failOn: 'none' });
  const meta = await image.metadata();

  const gray = await image.clone().resize({ width: 512, withoutEnlargement: true }).greyscale().raw().toBuffer({ resolveWithObject: true });
  const { data, info } = gray;
  const edgeScore = estimateEdgeDensity(data, info.width, info.height);
  const noiseScore = estimateLocalNoise(data, info.width, info.height);
  const jpegSuspicion = estimateCompressionSuspicion(buffer, meta);
  const dimensionSuspicion = estimateDimensionSuspicion(meta);
  const exifSuspicion = meta.exif ? 0 : 8;

  const perceptualHash = crypto.createHash('sha1').update(await image.clone().resize(32, 32).greyscale().raw().toBuffer()).digest('hex');

  const score = clamp(
    edgeScore * 0.22 +
    noiseScore * 0.28 +
    jpegSuspicion * 0.25 +
    dimensionSuspicion * 0.15 +
    exifSuspicion,
    0,
    100
  );

  const reasons = [];
  if (edgeScore > 55) reasons.push('High text-edge density; possible edited text regions');
  if (noiseScore > 55) reasons.push('Inconsistent local noise; possible pasted/edited area');
  if (jpegSuspicion > 55) reasons.push('Compression pattern looks suspicious');
  if (dimensionSuspicion > 30) reasons.push('Image dimensions/aspect ratio do not look like a normal phone screenshot');
  if (!meta.exif) reasons.push('No EXIF metadata found; common for screenshots but also common after editing');

  return {
    score: Math.round(score),
    reasons,
    meta: {
      width: meta.width,
      height: meta.height,
      format: meta.format,
      sizeBytes: buffer.length,
      hasExif: Boolean(meta.exif),
      perceptualHash,
    },
  };
}

function estimateEdgeDensity(data, width, height) {
  let edges = 0;
  let total = 0;
  for (let y = 1; y < height - 1; y++) {
    for (let x = 1; x < width - 1; x++) {
      const i = y * width + x;
      const gx = Math.abs(data[i - 1] - data[i + 1]);
      const gy = Math.abs(data[i - width] - data[i + width]);
      if (gx + gy > 70) edges++;
      total++;
    }
  }
  return clamp((edges / Math.max(total, 1)) * 300, 0, 100);
}

function estimateLocalNoise(data, width, height) {
  const block = 32;
  const variances = [];
  for (let by = 0; by < height; by += block) {
    for (let bx = 0; bx < width; bx += block) {
      let sum = 0, sumSq = 0, n = 0;
      for (let y = by; y < Math.min(by + block, height); y++) {
        for (let x = bx; x < Math.min(bx + block, width); x++) {
          const v = data[y * width + x];
          sum += v; sumSq += v * v; n++;
        }
      }
      const mean = sum / n;
      variances.push(sumSq / n - mean * mean);
    }
  }
  const avg = variances.reduce((a, b) => a + b, 0) / Math.max(variances.length, 1);
  const spread = Math.sqrt(variances.reduce((a, b) => a + Math.pow(b - avg, 2), 0) / Math.max(variances.length, 1));
  return clamp(spread / 5, 0, 100);
}

function estimateCompressionSuspicion(buffer, meta) {
  const bpp = buffer.length / Math.max((meta.width || 1) * (meta.height || 1), 1);
  let score = 0;
  if (meta.format === 'jpeg') score += 25;
  if (bpp < 0.08) score += 35;
  if (bpp > 1.2) score += 15;
  return clamp(score, 0, 100);
}

function estimateDimensionSuspicion(meta) {
  const w = meta.width || 0;
  const h = meta.height || 0;
  if (!w || !h) return 60;
  const ratio = Math.max(w, h) / Math.min(w, h);
  let score = 0;
  if (Math.max(w, h) < 900) score += 35;
  if (ratio < 1.5 || ratio > 2.5) score += 35;
  return clamp(score, 0, 100);
}

function clamp(n, min, max) { return Math.max(min, Math.min(max, n)); }
