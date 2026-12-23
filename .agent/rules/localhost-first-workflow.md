---
trigger: always_on
---

# Localhost-First Development Workflow

- Always develop, edit, and verify changes locally using `http://localhost:5173` (`npm run dev`), connected to the main Supabase database via `.env`.
- Do **NOT** push to GitHub / deploy to Vercel or sync the living Google Doc after every individual edit.
- Wait until the user explicitly says **"deploy"** (or asks to push live) before committing, pushing to `main` (Vercel production deploy), deploying Edge Functions, and syncing `docs/SLATE_PRODUCT_SPEC.md` to the Google Doc.
- Keep both the production domain (`https://slate-pi-five.vercel.app`) and `http://localhost:5173` allowed in Edge Function CORS allowlists so local testing never breaks any feature.
