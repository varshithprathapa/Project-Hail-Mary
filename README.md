# Project-Hail-Mary
# ReplyForge — AI Email Reply Generator

## What's in this folder

```
index.html                          markup only
style.css                           all styling
app.js                              frontend logic — calls our own backend, never Groq directly
netlify/functions/generate-reply.js backend function — holds the Groq key, talks to Groq
netlify.toml                        tells Netlify where the function lives
.gitignore                          keeps secrets out of git
.env.example                        template for local secrets (copy to .env, never commit .env)
```

## Why it's split this way

The browser only ever talks to `/.netlify/functions/generate-reply`. The Groq API key lives
only inside that function, on Netlify's servers, set as an environment variable — it is never
present in any file the browser downloads, so it can't be stolen from page source or dev tools.

## One-time setup

### 1. Push this to GitHub
Replace the contents of your existing repo with these files, commit, and push as usual.

### 2. Connect the repo to Netlify (instead of drag-and-drop)
In Netlify: **Add new site → Import an existing project → connect to GitHub → pick this repo**.
Leave build settings as default (no build command needed, publish directory `.`).

### 3. Add your Groq key as an environment variable in Netlify
**Site settings → Environment variables → Add a variable**
- Key: `GROQ_API_KEY`
- Value: your real Groq key (the one starting with `gsk_...`)

Deploy. From now on every push to GitHub auto-deploys.

### 4. (Important) Rotate your Groq key
Your previous key was pasted in chat and lived in browser-visible code before this fix.
Go to console.groq.com → API Keys → delete the old key → create a new one → use the new
one as the `GROQ_API_KEY` value above.

### 5. Lock down Firestore
In Firebase Console → Firestore Database → Rules, replace test-mode rules with rules that
restrict access (ask for this next — happy to write them once you're ready).

## Local development (optional, for testing before pushing)

```
npm install -g netlify-cli
cp .env.example .env
# paste your real Groq key into .env
netlify dev
```

This runs the site and the backend function together on your machine, reading the key from `.env`.
