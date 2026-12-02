# Shelf: build plan

The Book Tracker rebuild, done on `claude-working-branch`. It follows the mockups agreed in December 2026.

## Goals

- Rebrand to **Shelf**, with the editorial gallery layout, an accessible pink palette, and a manual light/dark toggle.
- Meet **WCAG 2.2 AA** throughout.
- Keep **email-only login** (no password), limited to the owner's main and backup emails.
- Remove Google Books, duplicate code, and known bugs.

## 1. Database

- Keep the `users`, `books` and `reading_progress` tables.
- Add a unique index on `reading_progress.book_id` so each book has exactly one reading record.
- Make `reading_format` nullable in the schema, to match the live database. Ten existing rows have no format. New books must still choose one, because the form and import both require it.
- Give the one book that has no reading record (`The Deal`) a Wish list record so it shows up again.
- Duplicate books (same title and first author) are blocked in the app when adding or importing.

## 2. Login and security

- `ALLOWED_EMAILS` (comma-separated) lists who can sign in. Every allowed email opens the **same** library, so a backup email isn't a second account.
- On first sign-in, if no account exists yet, the app asks for your first and last name and creates it.
- Sessions use an HMAC-signed, `httpOnly`, `secure`, `SameSite=Lax` cookie that lasts 30 days, signed with `SESSION_SECRET`.
- Middleware redirects signed-out visitors to the login page.
- Every server action and route reads the user from the cookie. User IDs are never accepted from the browser.
- The public Sign up and Delete account pages are removed. Old `/pages/*` URLs redirect to the new ones.

## 3. Server code

- One module per area under `src/actions/`: `auth`, `books`, `account` and `import`. The old duplicate action files are deleted.
- One shared `BookInput` type, and validation rules used by both the form and the server.
- `GET /api/export?format=csv|json` downloads the whole library. The CSV uses the same headings as the import template, so it can be imported again as-is.
- Import accepts `.xlsx` or `.csv` in three layouts: the Shelf template or export, a Goodreads export, and the old Xata backup (`Books.csv`).
  - Step 1 parses the file and shows a preview with any errors per row.
  - Step 2 saves the valid rows, skipping duplicates.

## 4. Interface

- Design tokens (light and dark) live in `globals.css`. The theme toggle is saved per device, with no flash when the page loads.
- **Library (`/library`)**
  - Logo row: Shelf, the theme toggle, Stats, Account, and Add book.
  - Shelf tabs: All books, Reading, Wish list, Finished, DNF.
  - Search, sort, and filters for format and rating.
  - A gallery grid of covers.
  - The details panel: a large cover, then title, author and format; the Shelf dropdown; dates, pages and rating; comments; and Edit and Delete. On phones it opens as a bottom sheet.
- **Add / edit book:** a side sheet with a live cover preview. Date fields depend on the shelf. Errors appear next to each field, with a summary at the top.
- **Account (`/account`):** your details, export, import (with the required columns listed and an Excel template), sign out, and delete account (confirmed by typing your email).
- **Stats (`/stats`):** books and pages finished per year, plus each year's split by format and rating.
- **PWA:** a web app manifest and icons so the site can be added to a phone's home screen. No offline caching, so updates arrive straight away.

## 5. Clean-up

- Remove Formik, Yup, the date picker, the accordion and popover libraries, and the other unused shadcn components.
- Rename the package to `shelf`, rewrite the README, and drop the Google image allow-list.

## 6. Verification

- `next lint` and `next build` pass.
- Browser test with a throwaway allowed test email, which is deleted afterwards, covering:
  - login
  - add, edit, move and delete a book
  - search and sort
  - import and export
  - stats
  - delete account
  - both themes
  - phone width
  - keyboard focus

## Settings needed in Vercel and `.env`

| Variable | Value |
|---|---|
| `DATABASE_URL` | already set |
| `ALLOWED_EMAILS` | `you@example.com,backup@example.com` |
| `SESSION_SECRET` | a long random string, e.g. from `openssl rand -base64 32` |
