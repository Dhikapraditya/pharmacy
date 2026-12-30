# PharmaCare Frontend — Staff Portal, Inventory UI & Android QR POS

Built with **Next.js (App Router) + TypeScript + Tailwind CSS**.

## Quick Start

1. Copy `.env.local.example` to `.env.local` and confirm your backend URL:
   ```env
   NEXT_PUBLIC_API_URL=http://localhost:4000/api/v1
   ```
2. Install dependencies:
   ```bash
   npm install
   ```
3. Run development server:
   ```bash
   npm run dev
   ```

## Android Camera QR Scanning (HTTPS Requirement)

Android Chrome blocks `navigator.mediaDevices.getUserMedia()` on non-HTTPS LAN IPs (only `localhost` and `https://` are allowed).

For live testing on an Android phone over LAN:
- **Option A:** Run Next.js with local self-signed HTTPS:
  ```bash
  npm run dev:https
  ```
- **Option B:** Tunnel port `3000` (and backend port `4000`) with `ngrok` or `cloudflared`:
  ```bash
  ngrok http 3000
  ```

A manual barcode/SKU input fallback is always rendered auto-focused above the POS cart.

## Ownership Boundaries (Member 3)
- `src/lib/api.ts`, `src/context/AuthContext.tsx`, `src/components/*`
- `src/app/staff-login/`
- `src/app/(staff)/` (Dashboard, POS, Inventory Module A, Sales Module C, Reports, Admin Users)
- `app/(public)/` and `app/(customer)/` are intentionally left untouched for Member 4.
