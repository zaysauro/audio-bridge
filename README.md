<div align="center">

# 🎙️ AudioBridge

### Drop-in audio transcription as a service: a web UI plus a simple HTTP API.

Upload an audio file (or send a URL) and get back text, language, duration and timestamped segments, powered by **Whisper Large V3 Turbo** on Groq. Built to be plugged into chatbots, CRMs and internal tools.

[![Next.js](https://img.shields.io/badge/Next.js-App_Router-000000?style=for-the-badge&logo=nextdotjs)](app)
[![TypeScript](https://img.shields.io/badge/TypeScript-3178C6?style=for-the-badge&logo=typescript&logoColor=white)](tsconfig.json)
[![Groq](https://img.shields.io/badge/Groq-Whisper_v3_Turbo-F55036?style=for-the-badge)](https://console.groq.com)
[![Vercel](https://img.shields.io/badge/Vercel-Blob-000000?style=for-the-badge&logo=vercel)](https://vercel.com/docs/storage/vercel-blob)

</div>

---

## ✨ Why

Every product eventually needs "turn this voice note into text". AudioBridge is a small, independent service you deploy once and call from anywhere:

- ⚡ **Fast:** `whisper-large-v3-turbo` via the Groq API
- 🧩 **Simple API:** one upload handshake, one transcribe call
- 🕒 **Timestamps:** segments with start/end times when the provider returns them
- 🧹 **Ephemeral:** temporary files are deleted after each transcription attempt
- 🔐 **Server-side keys:** the Groq key never reaches the browser

## 🔌 API

| Method | Endpoint | Description |
|---|---|---|
| `GET` | `/api/v1/health` | Health check |
| `POST` | `/api/upload` | Handshake for direct upload to Vercel Blob |
| `POST` | `/api/transcribe` | JSON with the blob URL, optional language and optional context |
| `POST` | `/api/v1/transcribe-direct` | Direct transcription endpoint |

The response includes **text, language, duration and segments** with timestamps when available. API documentation lives at `/docs`.

## 🚀 Run it

```bash
npm install
npm run dev
```

### Environment variables

| Variable | Required | Purpose |
|---|---|---|
| `GROQ_API_KEY` | ✅ | Transcription. Get one free at [console.groq.com/keys](https://console.groq.com/keys) |
| `BLOB_READ_WRITE_TOKEN` | ✅ | Temporary upload storage on Vercel Blob |
| `AUDIO_BRIDGE_API_KEY` | optional | Shared bearer token to protect the transcription endpoint |

On Vercel: create a Blob Store, add the variables, and redeploy after changing them.

## ⚠️ Limits and security

- Current upload/transcription limit: **25 MB**.
- Groq's free tier has per-organization limits and may return HTTP 429 when the quota is hit. See [Groq rate limits](https://console.groq.com/docs/rate-limits).
- There's no multi-user auth, per-client API keys, quotas, history or usage metering yet. Add those before running it as a multi-tenant platform or processing confidential recordings.

## 🗺️ Ideas for next steps

- [ ] Per-client API keys and quotas
- [ ] Speaker diarization
- [ ] Webhook callbacks for long files
- [ ] Pluggable providers (local Whisper, OpenAI, etc.)

<div align="center">

**Useful for your stack? ⭐ Star it and send a PR with your integration.**

</div>
