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




