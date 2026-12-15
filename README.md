---
title: R2k · Rome 2 Kolkata
emoji: 🚊
colorFrom: red
colorTo: yellow
sdk: docker
app_port: 7860
pinned: false
---

# R2k — Travel & Place-Hunting Platform

Budget-first Kolkata travel planner, place hunter, and live companion powered by the [shewiser/R2k](https://huggingface.co/shewiser/R2k) travel LLM and Open-Meteo live weather.

## Environment Variables (Optional in Space Settings)
- `HF_TOKEN` — Hugging Face Inference token for cloud LLM scoring & chat (falls back cleanly to deterministic ranking if unset)
- `LLM_MODEL` — Override remote model ID (defaults to `Qwen/Qwen2.5-7B-Instruct` when `HF_TOKEN` is set)
- `LLM_API_URL` / `LLM_API_KEY` — Any OpenAI-compatible inference endpoint
