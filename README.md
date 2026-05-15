# TG Realtime Screenshot Guard

Telegram 群組即時付款截圖審核 Bot：

- 群組有人貼圖片時自動分析
- 不存圖片、不寫入 uploads/temp、不用資料庫
- 圖片只存在記憶體 Buffer，分析完立即釋放
- OCR 讀 UTR / 金額 / UPI ID / 時間 / 支付 App
- 影像偽造啟發式偵測：壓縮異常、邊緣密度、尺寸/截圖比例、EXIF 缺失等
- 同 UTR 短時間重複警告，僅存在記憶體 Map
- 發出 TG 群組警示

> 注意：這是風控輔助工具，不應被當成付款成功的唯一證據。真正付款請用銀行/支付平台後台核對。

## 安裝

```bash
npm install
cp .env.example .env
```

填入 `.env`：

```env
TELEGRAM_BOT_TOKEN=你的 Bot Token
PUBLIC_URL=https://你的公開網域
TELEGRAM_WEBHOOK_SECRET=自訂密碼
```

## 啟動

```bash
npm run start
```

## 設定 Telegram Webhook

```bash
npm run set:webhook
```

Webhook 路徑：

```txt
/telegram/webhook/:secret
```

## 本機測試

可以用 Cloudflare Tunnel / ngrok：

```bash
cloudflared tunnel --url http://localhost:3000
```

把產生的 HTTPS URL 放到 `PUBLIC_URL`。

## 隱私設計

這個專案沒有：

- `fs.writeFile`
- `uploads/`
- `temp/`
- database
- S3 / Cloudinary

Telegram 圖片下載後只放在 memory buffer：

```js
const imageBuffer = await downloadTelegramFile(fileId)
// analyze(imageBuffer)
// end of request: imageBuffer becomes collectible by GC
```

UTR 重複偵測只用短期記憶體 Map，預設 10 分鐘後清除。

## 風險輸出

- SAFE：低風險
- SUSPICIOUS：可疑，建議人工核對
- SCAM：高風險，立即警示

