# Pegboard

A tool library for a street or neighbourhood. The wall shows every tool; when one is borrowed, only its dashed outline stays behind, with the borrower's name and return date. Late fees are charged by the database when a tool comes back.

**Stack:** HTML, CSS, vanilla JavaScript, Node.js (no npm packages), SQLite.

## Run it

Needs Node 22.13 or newer.

    git clone <your-repo-url> && cd pegboard
    npm start

Open http://localhost:3000. The first run creates `pegboard.db` from `db/schema.sql` and `db/seed.sql`. Run `npm run reset` to start over.

## What the SQL does

- A **partial unique index** (`one_open_loan_per_tool`) makes double checkouts impossible, even with two simultaneous requests.
- A **trigger** (`charge_late_fee`) works out late fees when a loan is closed.
- A **view** (`tool_status`) gives every tool a live status of in, out or overdue; the API and the page both read from it.

## Ideas to extend it

Member sign-in, a waiting list per tool, photos of each tool, a CSV export of loans.
