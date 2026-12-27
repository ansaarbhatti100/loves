# The Museum of Us — 3D Interactive Memory Gallery

A fast, lightweight 60fps 3D interactive memory museum built with **Vite + TypeScript + Three.js**, ready for one-click deployment on **GitHub + Vercel**.

## Features
- **Opening Cutscene**: 3D couple avatars where he kneels with a rose bouquet (*"I got you something..."*, *"Just for you."*, *"For you, always. ♡"*), she accepts it, and they walk hand-in-hand down the gallery.
- **Room 1 — Memory Gallery**: Cream marble hall, burgundy pillars, gold frames, warm ceiling strip lights, 8 framed couple memories with captions (including *"Partners in Chaos"*), and smooth doorway transition.
- **Room 2 — Candlelit Proposal Screen**: Pink rose-petal carpet, flickering candles, wax-sealed *"A letter for you"* desk prompt, and the interactive *"Do you love me? ❤️"* screen where clicking `NO` shrinks `NO` and grows `YES` until *"I love you more! ♡"*.
- **Editorial Love Letter Modal**: Blurred 3D backdrop with *"To my favorite person."* correspondence card.
- **Built-in Customizer & Heart QR Generator**: Click **`Show UI`** in the top-left corner to switch between Guided Tour & Free Walk (`WASD` / Touch D-pad), replace photos/captions, edit the letter, upload an MP3 song, and download a scannable **pink heart QR code**.

## Customizing Photos & Music Permanently (Before Deploying)
1. **Replace Photos**: Drop image files named `1.jpg` through `8.jpg` (or `.png` / `.webp`) into `src/assets/photos/`. They are automatically bundled and optimized by Vite!
2. **Edit Text/Captions/Letter**: Edit `src/config/museumConfig.ts` (or customize live via `Show UI`).

## Run Locally
```bash
npm install
npm run dev
```

## Deploy to GitHub & Vercel
1. Push this folder to a GitHub repository.
2. Import the repository in [Vercel](https://vercel.com) — Vercel automatically detects **Vite** (`Build Command: npm run build`, `Output Directory: dist`).
3. Click **Deploy**, copy your live `.vercel.app` URL, open **Show UI → Generate Heart QR Code**, paste the URL, and download your pink heart QR PNG!
