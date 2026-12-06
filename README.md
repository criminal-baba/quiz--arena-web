# Quiz Arena player site

The website players use. They create an account, join a room, play 15 timed questions, then see their result, history and free coins. It works in English and Bangla and is built phone first.

Built with React, Vite, TypeScript and Tailwind.

## What you need

- Node 24 or newer.
- The API running (`quiz-arena-api`). The site shows nothing useful without it.
- No global `pnpm`. Use it through Corepack, which comes with Node.

Settings are in `.env.development` (see `.env.example`):

| Setting | Meaning |
|---|---|
| `VITE_API_URL` | Where the API is. Default `http://localhost:8000` |
| `VITE_GUEST_LOGIN` | `true` shows a "Continue as guest" button, for testing only |

## Run

Install once:

```powershell
corepack pnpm install
```

Start the site:

```powershell
corepack pnpm dev
```

Open `http://localhost:5173`. Use `localhost`, not `127.0.0.1`, or sign-in cookies won't work.

## Build

```powershell
corepack pnpm build
```

Serve the finished build at `http://localhost:4173`:

```powershell
corepack pnpm preview
```

## Check

```powershell
corepack pnpm test
```

```powershell
corepack pnpm lint
```

```powershell
corepack pnpm format:check
```

After a build, check the file sizes against the speed limits:

```powershell
corepack pnpm size
```

Colours are named in `src/styles.css`.
