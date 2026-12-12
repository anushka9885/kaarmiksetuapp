# KaarmikSetu - Connect with Local Workers

KaarmikSetu connects you with trusted local workers — plumbers, electricians, cleaners, carpenters and more.

## Run Locally

The only requirement is **Node.js** (v18+) — [install with nvm](https://github.com/nvm-sh/nvm#installing-and-updating)

```sh
# 1. Clone the repository
git clone <YOUR_GIT_URL>
cd <YOUR_PROJECT_NAME>

# 2. Install dependencies
npm install

# 3. Start the development server
npm run dev
```

Open **http://localhost:8080** in your browser. That's it — no additional setup needed!

The app connects to the cloud backend automatically using the included `.env` configuration. All data (users, messages, job requests) is stored in the cloud and shared between local and deployed versions.

## Install as Mobile App (PWA)

- Open the app in Chrome on your phone
- Tap the **"Install App"** button on the landing page (or use browser menu → "Add to Home Screen")
- The app works like a native mobile app with offline support

## Tech Stack

- **Frontend**: React 18, TypeScript, Vite, Tailwind CSS, shadcn/ui
- **Backend**: Lovable Cloud (Supabase) — database, auth, storage, edge functions
- **PWA**: Service worker for offline support, installable on mobile

## Deploy

### Lovable
Open [Lovable](https://lovable.dev/projects/15bb952c-1d81-4546-a76e-0c8e32e7bab8) → Share → Publish

### Vercel / Netlify
1. Connect your GitHub repo
2. Build command: `npm run build`
3. Output directory: `dist`
4. No environment variables needed — they're baked into the build from `.env`

## Features

- 👷 **Worker profiles** with multi-skill selection, gallery, and availability status
- 🔍 **Customer dashboard** to find and hire workers by skill/location
- 💬 **Real-time messaging** between workers and customers
- 📋 **Job request management** with accept/reject/complete/rate flow
- 📞 **Direct calling** via phone links
- 🌐 **Multi-language** support (English, Hindi, Telugu)
- 🤖 **AI Work Assistant** for guidance
- 🔒 **Secure auth** with role-based access
- 📱 **Mobile-first PWA** — installable, works offline
