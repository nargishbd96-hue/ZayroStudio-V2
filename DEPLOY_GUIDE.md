# ZayroStudio Deployment Guide

Free hosting tiers like Render provide only 512MB RAM, which can hit OOM under heavy skin/texture processing and WebSocket loads. This repository includes a ready-to-use `Dockerfile` that runs smoothly on **Hugging Face Spaces (16GB RAM Free)**, **Railway**, **Fly.io**, and **Koyeb**.

---

## Option 1 (Recommended Free — 16GB RAM): Hugging Face Spaces (Docker)
1. Go to [huggingface.co/spaces](https://huggingface.co/spaces) and click **New Space**.
2. Set **Space SDK** to `Docker` (**Blank** template).
3. Choose hardware: `CPU basic · 2 vCPU · 16 GB RAM · Free`.
4. Push or upload all repository files (including `Dockerfile` and `.dockerignore`) to the Space repository (you can connect your GitHub repo or upload directly).
5. In **Settings -> Variables and secrets**, add any required environment variables (`NODE_ENV=production`, `PORT=7860`, plus any API keys as secrets).
6. Hugging Face automatically builds and launches your app at `https://<username>-<space>.hf.space`. Port `7860` is preconfigured in the `Dockerfile`.

---

## Option 2: Railway (Fast GitHub Auto-Deploy)
1. Sign in at [railway.app](https://railway.app) with GitHub.
2. Select **New Project -> Deploy from GitHub repo**.
3. Railway automatically detects `Dockerfile` and injects `PORT`.
4. Under **Settings -> Networking -> Generate Domain**, create your public URL.

---

## Option 3: Fly.io / Koyeb
- **Fly.io**: Run `fly launch` and `fly deploy` in the project folder to deploy with the `Dockerfile`.
- **Koyeb**: Connect your GitHub repo, choose **Builder: Dockerfile**, and set **Port: 7860**.
