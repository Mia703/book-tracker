# Shelf

A personal reading tracker. Keep your books on four shelves (Reading, Wish list, Finished and DNF), note your format, dates, rating and comments, and see how many books you finish each year.

## Features

- **Library:** shelf tabs (including All books), search by title, subtitle or author, sort, and filters for format, rating and category. A gallery of covers, with a details panel for the selected book. On a computer, the grid and the panel scroll separately, and you can drag the panel's edge (or use the arrow keys on it) to resize it.
- **Categories:** add categories while editing a book (existing ones are suggested as you type), or manage them all in one place: add, rename, merge and delete.
- **Bulk edit:** choose several books with Select, then move them to a shelf, set their format, add or remove a category, or delete them.
- **Add and edit books** in a side panel, with a live cover preview. Move a book between shelves from the details panel.
- **Stats:** books and pages finished per year, plus each year's split by format and rating.
- **Account:**
  - edit your name
  - export your library as CSV or JSON
  - import from an Excel template, a Shelf CSV, a Goodreads export or the old Book Tracker backup
  - sign out, or delete your account
- **Light and dark mode**, with a toggle saved on each device.
- **Accessible:** designed to meet WCAG 2.2 AA (contrast, keyboard use, focus, labels, reflow down to 320px).
- **Installable:** add it to a phone's home screen. There's no offline mode, so updates reach your phone as soon as Vercel deploys them.

## Sign-in

Sign-in is by email only, with no password, and only the emails in `ALLOWED_EMAILS` can get in. Every allowed email opens the **same** library, so a backup email is a second way into one account, not a second account. Sessions last 30 days in a secure, signed cookie.

## Tech stack

- Next.js 15 (App Router, server actions), React 19 and TypeScript
- Tailwind CSS 4 and Radix Dialog
- Neon Postgres with Drizzle ORM
- ExcelJS and Papa Parse for import and export
- Deployed on Vercel

## Setup

1. Install dependencies:

   ```bash
   npm install
   ```

2. Create a `.env` file (see `.env.example`):

   ```bash
   DATABASE_URL=postgres://...
   ALLOWED_EMAILS=you@example.com,backup@example.com
   SESSION_SECRET=   # at least 32 random characters, e.g. from: openssl rand -base64 32
   ```

   Add the same three settings to the Vercel project (Settings → Environment Variables).

3. Bring the database up to date:

   ```bash
   npm run db:migrate
   ```

4. Start the dev server and open <http://localhost:3000>:

   ```bash
   npm run dev
   ```

## Scripts

| Script | What it does |
|---|---|
| `npm run dev` | Start the dev server |
| `npm run build` | Production build |
| `npm run db:generate` | Create a migration after changing `src/db/schema.ts` |
| `npm run db:migrate` | Apply migrations to the database |
| `npm run template` | Rebuild `public/shelf-import-template.xlsx` |

## Project layout

```
src/
  actions/      server actions: auth, books, account, import
  app/          pages: sign in (/), /library, /account, /stats, /api/export
  components/   UI components
  db/           Drizzle schema and migrations
  lib/          shared types and validation, session handling, import parsing
  middleware.ts redirects signed-out visitors to sign in
```

## License

Book Tracker © 2025 by Amya Moore is licensed under CC BY-NC 4.0. To view a copy of this licence, visit https://creativecommons.org/licenses/by-nc/4.0/
