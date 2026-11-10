# API testing with Bruno

A ready-to-run [Bruno](https://www.usebruno.com/) collection for every HTTP endpoint in this backend. It includes demo data, an environment, automatic token handling and tests for each request.

```
bruno/
├── README.md                    ← this guide
├── ResumePilot-API.bruno.json   ← whole collection as one JSON file (Import)
└── ResumePilot-API/             ← native Bruno collection folder (Open) — recommended
    ├── bruno.json
    ├── collection.bru           ← collection-level Bearer auth: {{token}}
    ├── environments/Local.bru   ← baseUrl + demo credentials/ids
    ├── 00 System/   01 Auth/   02 Templates/   03 Resumes/   04 Career/
    └── demo-files/              ← demo-resume.pdf / demo-resume.docx for upload tests
```

> [!IMPORTANT]
> Everything in `bruno/` is **generated** from `seed/demoData.js` by `npm run bruno:generate`. Don't hand-edit the `.bru` files. Change the data or `scripts/generateBrunoCollection.js`, then regenerate.

---

## 1. One-time setup

```bash
npm ci
cp .env.example .env        # set JWT_SECRET, DB_PASSWORD
npm run db:setup            # create database + app user (asks for MySQL root password)
npm run seed:demo           # templates, jobs, domain skills, demo user, demo resume
npm run dev                 # API on http://localhost:3000
```

`npm run seed:demo` is idempotent. Run it whenever you want to reset the demo data. It:

| Seeds | Source |
| --- | --- |
| 10 resume templates | `data/templatesData.js` |
| Job circulars + domain skills | `modules/career/career.data.js` |
| Demo user `demo@resumepilot.dev` / `Demo@12345` (password reset on every run) | `seed/demoData.js` |
| Demo resume with fixed id `de300000-0000-4000-8000-000000000001` | `seed/demoData.js` |

## 2. Load the collection into Bruno

**Option A: Open the folder (recommended)**
1. Bruno → **Open Collection**
2. Choose `bruno/ResumePilot-API`

Edits stay in git, and the upload tests find `demo-files/` automatically.

**Option B: Import the JSON**
1. Bruno → **Import Collection** → **Bruno Collection**
2. Choose `bruno/ResumePilot-API.bruno.json`, then pick a location to save it

For the two *Analyse File* requests, copy `bruno/ResumePilot-API/demo-files/` into the saved collection folder, or pick a file again in the request's **Body** tab.

## 3. Test

1. Pick the **Local** environment from the top-right dropdown.
2. Open **01 Auth → Login - Demo User** and press **Send** (`Ctrl+Enter`).
   The post-response script saves the JWT in the runtime variable `token`. Every protected request inherits `Authorization: Bearer {{token}}` from the collection.
3. Send any other request. Check the **Tests** tab on each response.

**Run everything at once:** right-click the collection → **Run** → **Run Collection**. Folders run in order (`00` → `04`), so login happens before the protected routes.

**From the terminal (CI):**

```bash
npm i -g @usebruno/cli
cd bruno/ResumePilot-API
bru run --env Local
```

## 4. Variables

| Variable | Kind | Set by | Used for |
| --- | --- | --- | --- |
| `baseUrl` | env | `Local.bru` | Server URL (change it for another host/port) |
| `demoName` / `demoEmail` / `demoPassword` | env | `Local.bru` (from `demoData.js`) | Login / duplicate-register tests |
| `demoResumeId` | env | `Local.bru` | **Get Demo Resume** |
| `templateId` | env | `Local.bru` | Template + preview image requests |
| `domain` | env | `Local.bru` | Career filters / analysis |
| `token`, `userId` | runtime | **Login - Demo User** | Bearer auth |
| `registerEmail` | runtime | **Register - New Random User** (pre-request) | Unique email for each run |
| `createdResumeId` | runtime | **Create Resume** | Get / Update / Delete chain |
| `jobDeadline`, `createdJobId` | runtime | **Create Job** | Future deadline (today + 30 days) |

Runtime variables are cleared when Bruno restarts. Just run **Login - Demo User** again.

## 5. Endpoint coverage

| Folder | Requests |
| --- | --- |
| **00 System** | `GET /`, `GET /health`, `GET /ready`, `GET /templates/:id.png`, unknown route → 404 |
| **01 Auth** | `POST /api/auth/register` (new, validation 400, duplicate 400), `POST /api/auth/login` (wrong password 400, demo user), `GET /api/auth/me` (ok, invalid token 401), `POST /api/auth/logout` |
| **02 Templates** | `GET /api/templates`, `GET /api/templates/:id` (ok, 404), `POST /api/templates/seed` 🔒 |
| **03 Resumes** 🔒 | `GET /api/resumes`, `GET /:id` (demo), `POST /` → `GET /:id` → `PUT /:id` → `DELETE /:id` → `GET` 404, invalid token 401 |
| **04 Career** | `GET /api/career/jobs` (all, filtered, invalid 400), `POST /jobs` (ok, 400), `DELETE /jobs/expired`, `GET /domain-skills` (all, by domain), `POST /domain-skills`, `POST /analyse` (ok, 400), `POST /analyse-file` (PDF, DOCX, missing file 400) |

🔒 = requires `token`.

> [!NOTE]
> Side effects: *Register - New Random User* adds a user and *Create Job* adds a job circular each time they run. *Create Resume* creates a resume, and the chain deletes it again. *Seed Templates* replaces the catalogue with the same data. The demo user and demo resume are never deleted.

## 6. Keeping it in sync

```bash
# edit seed/demoData.js (or data/templatesData.js)
npm run seed:demo        # push the data into MySQL
npm run bruno:generate   # rebuild bruno/ (env values, bodies, demo PDF/DOCX)
```

If you add a new route, add it to the `FOLDERS` list in `scripts/generateBrunoCollection.js` and regenerate.

## Troubleshooting

| Symptom | Fix |
| --- | --- |
| `ECONNREFUSED` / no response | Start the API with `npm run dev`. Check that `baseUrl` matches `PORT`. |
| 401 on protected routes | Run **Login - Demo User**. Make sure the **Local** environment is selected. |
| Login → 400 *Invalid credentials* | Run `npm run seed:demo` (it recreates/resets the demo user). |
| **Get Demo Resume** → 404 | Run `npm run seed:demo`, then log in again. |
| *Analyse File* → 400 *Please upload…* | The file path is missing (common after a JSON import). Re-select the file in the Body tab. |
| `{{token}}` sent literally | You haven't logged in in this Bruno session yet. |
