# ResumePilot backend

Express 5 API backed by MySQL. It provides authentication, resume and template APIs, and the data services used by the React web app and Electron desktop app.

📚 **Documentation:** [Backend architecture & internals](docs/BACKEND.md) · [API reference](docs/API.md) · [Bruno collection](bruno/README.md)

## Requirements

- Node.js 22.12+ LTS (or 20.19+) and npm
- MySQL Server 8.0+ running locally (default `127.0.0.1:3306`)
- Git, if cloning the repository

## First-time Windows setup

Run these commands in PowerShell from the backend repository folder:

```powershell
npm ci
Copy-Item .env.example .env
notepad .env
```

Set a private random `JWT_SECRET` (at least 32 random characters) and choose a local `DB_PASSWORD` in `.env`. The example defaults target a local MySQL instance and database `resume_builder`. Keep `CORS_ORIGIN=http://localhost:5173` for the Vite web frontend. Do not commit or share `.env`.

Ensure the MySQL Windows service is running, then initialize the database and app account:

```powershell
npm run db:setup
```

Enter the local MySQL root password when prompted. It is used only for setup and is not stored in `.env`; the app itself uses the scoped `DB_USER` and `DB_PASSWORD` from `.env`. The setup script creates the database and grants the app account only the database-level privileges it needs.

Add starter templates and start the API:

```powershell
npm run seed
npm run dev
```

The API listens at `http://localhost:3000`. On server startup, schema migrations run automatically. Leave this terminal open while using the frontend. For a production-style process use `npm start` (no automatic file watching).

## Connect the frontend

The frontend repository is separate. See its [friend setup guide](../ResumePilotMaker-Frontend/SETUP_FOR_FRIEND.md) for full MySQL, API, browser, and Electron instructions. In short, run the frontend with `npm run dev` on `http://localhost:5173`; `CORS_ORIGIN` in this backend's `.env` must allow that origin. Electron's API requests are made in its main process and do not use browser CORS.

For an Electron installer on another machine, the API must be independently hosted and reachable over HTTPS (or run locally on that machine). Configure the desktop client with `%APPDATA%\ResumePilot\config.json`, for example `{ "apiUrl": "https://api.example.com" }`. The installer does not contain this API or its MySQL database.

## Scripts

| Command | Purpose |
| --- | --- |
| `npm run dev` | Development API with nodemon |
| `npm start` | Start API without nodemon |
| `npm run db:setup` | Create database and scoped app user; prompts for MySQL root password |
| `npm run seed` | Insert starter resume templates |
| `npm run seed:demo` | Seed templates, jobs, domain skills, demo user, demo admin and demo resume for API testing (idempotent) |
| `npm run bruno:generate` | Regenerate the Bruno API collection in `bruno/` from `seed/demoData.js` |
| `npm run verify` | Run API verification checks; use only with a disposable local database because checks may create and clean test records |
| `npm run previews` | Generate template preview assets |
| `npm run create:super-admin` | Create/promote the super admin from `SUPER_ADMIN_EMAIL` / `SUPER_ADMIN_PASSWORD` in `.env` |
| `npm run smoke:api` | Strict smoke test of account, admin and super-admin APIs |
| `npm run smoke:cv` | Strict smoke test of the CV analyzer |

## API testing (Bruno)

A complete [Bruno](https://www.usebruno.com/) collection for every endpoint lives in [`bruno/`](bruno/README.md). Quick start: `npm run seed:demo`, `npm run dev`, open `bruno/ResumePilot-API` in Bruno, select the **Local** environment and run **01 Auth / Login - Demo User**. See [bruno/README.md](bruno/README.md) for the full guide.

## Troubleshooting

- **`ECONNREFUSED` for MySQL:** start the MySQL service and verify `DB_HOST`/`DB_PORT`.
- **Access denied during setup:** retry with the correct local MySQL root password. Then verify the `.env` app user/password values and rerun `npm run db:setup` if you changed them.
- **`Unknown column ...` errors:** stop the API and start it again so the startup migrations can apply. Confirm the app is connected to the expected `DB_NAME`.
- **Browser CORS error:** set `CORS_ORIGIN` to the exact Vite origin (normally `http://localhost:5173`) and restart the backend.
- **Missing tables/templates:** run `npm run db:setup`, then `npm run seed`.

Never commit `.env`, credentials, `node_modules`, or generated output. `.env.example` contains placeholders only; each developer creates their own `.env` and installs from `package-lock.json` using `npm ci`.
