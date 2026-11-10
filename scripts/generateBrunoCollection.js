import fs from "node:fs";
import path from "node:path";
import { templateData } from "../data/templatesData.js";
import {
  DEMO_DOMAIN,
  DEMO_DOMAIN_SKILL,
  DEMO_JOB,
  DEMO_RESUME,
  DEMO_RESUME_ID,
  DEMO_TEMPLATE_ID,
  DEMO_USER,
  demoResumeText,
} from "../seed/demoData.js";

/**
 * Generates the Bruno API collection from seed/demoData.js.
 *
 *   npm run bruno:generate
 *
 * Output (all under bruno/):
 *   ResumePilot-API/               native Bruno collection -> "Open Collection"
 *     bruno.json, collection.bru, environments/Local.bru, <folders>/*.bru
 *     demo-files/demo-resume.pdf|docx   upload fixtures for /analyse-file
 *   ResumePilot-API.bruno.json     same collection as one JSON file -> "Import Collection"
 *
 * The collection is generated (not hand-edited) so request bodies and
 * environment values always match what `npm run seed:demo` puts in MySQL.
 */

const ROOT = path.join(import.meta.dirname, "..", "bruno");
const COLLECTION_NAME = "ResumePilot API";
const COLLECTION_DIR = path.join(ROOT, "ResumePilot-API");
const JSON_EXPORT = path.join(ROOT, "ResumePilot-API.bruno.json");
const PDF_FILE = "demo-files/demo-resume.pdf";
const DOCX_FILE = "demo-files/demo-resume.docx";

/* ------------------------------------------------------------------------ */
/* Environment                                                               */
/* ------------------------------------------------------------------------ */

const ENVIRONMENTS = {
  Local: {
    baseUrl: "http://localhost:3000",
    demoName: DEMO_USER.name,
    demoEmail: DEMO_USER.email,
    demoPassword: DEMO_USER.password,
    demoResumeId: DEMO_RESUME_ID,
    templateId: DEMO_TEMPLATE_ID,
    domain: DEMO_DOMAIN,
  },
};

/* ------------------------------------------------------------------------ */
/* Test helpers (emit Bruno/Chai test code)                                  */
/* ------------------------------------------------------------------------ */

const statusTest = (code) =>
  `test("status is ${code}", function () {\n  expect(res.getStatus()).to.equal(${code});\n});`;

const bodyTest = (label, expression) =>
  `test(${JSON.stringify(label)}, function () {\n  const body = res.getBody();\n  ${expression}\n});`;

const tests = (...parts) => parts.join("\n\n");

/* ------------------------------------------------------------------------ */
/* Request definitions                                                       */
/* ------------------------------------------------------------------------ */

const json = (value) => ({ json: value });

const FOLDERS = [
  {
    name: "00 System",
    docs: "Liveness checks, static assets and the 404 handler. No auth required.",
    requests: [
      {
        name: "Root",
        method: "get",
        url: "{{baseUrl}}/",
        auth: "none",
        tests: tests(
          statusTest(200),
          `test("says hello", function () {\n  expect(res.getBody()).to.equal("Hello World!");\n});`,
        ),
      },
      {
        name: "Health",
        method: "get",
        url: "{{baseUrl}}/health",
        auth: "none",
        tests: tests(statusTest(200), bodyTest("status ok", `expect(body.status).to.equal("ok");`)),
      },
      {
        name: "Ready",
        method: "get",
        url: "{{baseUrl}}/ready",
        auth: "none",
        tests: tests(statusTest(200), bodyTest("status ready", `expect(body.status).to.equal("ready");`)),
      },
      {
        name: "Template Preview Image",
        method: "get",
        url: "{{baseUrl}}/templates/{{templateId}}.png",
        auth: "none",
        docs: "Static file from `public/templates/`.",
        tests: tests(
          statusTest(200),
          `test("is a png", function () {\n  expect(res.getHeader("content-type")).to.contain("image/png");\n});`,
        ),
      },
      {
        name: "Unknown Route (404)",
        method: "get",
        url: "{{baseUrl}}/api/does-not-exist",
        auth: "none",
        tests: tests(statusTest(404), bodyTest("success false", `expect(body.success).to.equal(false);`)),
      },
    ],
  },
  {
    name: "01 Auth",
    docs:
      "Register / login / me / logout.\n\n`Login - Demo User` stores the JWT in the runtime variable `token`, which the collection-level Bearer auth uses for every protected request.",
    requests: [
      {
        name: "Register - New Random User",
        method: "post",
        url: "{{baseUrl}}/api/auth/register",
        auth: "none",
        preScript: `bru.setVar("registerEmail", "bruno_" + Date.now() + "@example.com");`,
        body: json({ name: "Bruno Tester", email: "{{registerEmail}}", password: "secret123" }),
        docs: "Creates a unique user on every run (email is generated in the pre-request script).",
        tests: tests(
          statusTest(201),
          bodyTest("returns user + token", `expect(body.success).to.equal(true);\n  expect(body.token).to.be.a("string");\n  expect(body.user.email).to.equal(bru.getVar("registerEmail"));`),
        ),
      },
      {
        name: "Register - Validation Error (400)",
        method: "post",
        url: "{{baseUrl}}/api/auth/register",
        auth: "none",
        body: json({ name: "", email: "not-an-email", password: "123" }),
        tests: tests(
          statusTest(400),
          bodyTest("has validation errors", `expect(body.errors).to.be.an("array").that.is.not.empty;`),
        ),
      },
      {
        name: "Register - Duplicate Demo Email (400)",
        method: "post",
        url: "{{baseUrl}}/api/auth/register",
        auth: "none",
        body: json({ name: "{{demoName}}", email: "{{demoEmail}}", password: "{{demoPassword}}" }),
        docs: "Requires `npm run seed:demo` so the demo user already exists.",
        tests: tests(
          statusTest(400),
          bodyTest("user already exists", `expect(body.message).to.equal("User already exists");`),
        ),
      },
      {
        name: "Login - Wrong Password (400)",
        method: "post",
        url: "{{baseUrl}}/api/auth/login",
        auth: "none",
        body: json({ email: "{{demoEmail}}", password: "wrong-password" }),
        tests: tests(
          statusTest(400),
          bodyTest("invalid credentials", `expect(body.message).to.equal("Invalid credentials");`),
        ),
      },
      {
        name: "Login - Demo User",
        method: "post",
        url: "{{baseUrl}}/api/auth/login",
        auth: "none",
        body: json({ email: "{{demoEmail}}", password: "{{demoPassword}}" }),
        postScript: `const body = res.getBody();\nif (body && body.token) {\n  bru.setVar("token", body.token);\n  bru.setVar("userId", body.user._id);\n}`,
        docs: "**Run this first.** Saves `token` and `userId` as runtime variables.",
        tests: tests(
          statusTest(201),
          bodyTest("returns token for demo user", `expect(body.token).to.be.a("string");\n  expect(body.user.email).to.equal(bru.getEnvVar("demoEmail"));`),
        ),
      },
      {
        name: "Me",
        method: "get",
        url: "{{baseUrl}}/api/auth/me",
        tests: tests(
          statusTest(200),
          bodyTest("is the demo user", `expect(body.user.email).to.equal(bru.getEnvVar("demoEmail"));\n  expect(body.user).to.not.have.property("password");`),
        ),
      },
      {
        name: "Logout",
        method: "post",
        url: "{{baseUrl}}/api/auth/logout",
        docs: "Clears the auth cookie. JWTs are stateless, so the Bearer `token` variable keeps working afterwards.",
        tests: tests(statusTest(200), bodyTest("success", `expect(body.success).to.equal(true);`)),
      },
      {
        name: "Me - Invalid Token (401)",
        method: "get",
        url: "{{baseUrl}}/api/auth/me",
        auth: "none",
        headers: { Cookie: "token=invalid-token", Authorization: "Bearer invalid-token" },
        docs: "Runs after Logout so the real auth cookie is gone (the server reads the `token` cookie before the Bearer header).",
        tests: statusTest(401),
      },
    ],
  },
  {
    name: "02 Templates",
    docs: "List and get are public. Seed requires auth and **replaces** the catalogue with `data/templatesData.js` (same data as `npm run seed`).",
    requests: [
      {
        name: "List Templates",
        method: "get",
        url: "{{baseUrl}}/api/templates",
        auth: "none",
        tests: tests(
          statusTest(200),
          bodyTest(`has ${templateData.length} templates`, `expect(body.templates).to.be.an("array");\n  expect(body.templates.length).to.be.at.least(1);`),
        ),
      },
      {
        name: "Get Template By Id",
        method: "get",
        url: "{{baseUrl}}/api/templates/{{templateId}}",
        auth: "none",
        tests: tests(statusTest(200), bodyTest("template returned", `expect(body.template).to.be.an("object");`)),
      },
      {
        name: "Get Template - Not Found (404)",
        method: "get",
        url: "{{baseUrl}}/api/templates/does-not-exist",
        auth: "none",
        tests: statusTest(404),
      },
      {
        name: "Seed Templates (auth)",
        method: "post",
        url: "{{baseUrl}}/api/templates/seed",
        body: json({ templates: templateData }),
        docs: "Requires `Login - Demo User`. Idempotent: re-seeds the same catalogue.",
        tests: tests(
          statusTest(200),
          bodyTest("count matches", `expect(body.count).to.equal(${templateData.length});`),
        ),
      },
    ],
  },
  {
    name: "03 Resumes",
    docs:
      "All routes require auth. `Get Demo Resume` reads the seeded resume (`demoResumeId`).\nThe Create -> Get -> Update -> Delete chain works on a *new* resume (`createdResumeId`) so the demo data is never destroyed.",
    requests: [
      {
        name: "List My Resumes",
        method: "get",
        url: "{{baseUrl}}/api/resumes",
        tests: tests(statusTest(200), bodyTest("resumes array", `expect(body.resumes).to.be.an("array");`)),
      },
      {
        name: "Get Demo Resume",
        method: "get",
        url: "{{baseUrl}}/api/resumes/{{demoResumeId}}",
        tests: tests(
          statusTest(200),
          bodyTest("seeded resume", `expect(body.resume._id).to.equal(bru.getEnvVar("demoResumeId"));\n  expect(body.resume.title).to.equal(${JSON.stringify(DEMO_RESUME.title)});`),
        ),
      },
      {
        name: "Create Resume",
        method: "post",
        url: "{{baseUrl}}/api/resumes",
        body: json({ ...DEMO_RESUME, title: "Bruno - Created Resume" }),
        postScript: `const body = res.getBody();\nif (body && body.resume) {\n  bru.setVar("createdResumeId", body.resume._id);\n}`,
        tests: tests(
          statusTest(201),
          bodyTest("all sections present", `expect(body.resume._id).to.be.a("string");\n  expect(body.resume.experiences).to.have.length(${DEMO_RESUME.experiences.length});\n  expect(body.resume.languages).to.have.length(${DEMO_RESUME.languages.length});`),
        ),
      },
      {
        name: "Get Created Resume",
        method: "get",
        url: "{{baseUrl}}/api/resumes/{{createdResumeId}}",
        tests: tests(statusTest(200), bodyTest("same id", `expect(body.resume._id).to.equal(bru.getVar("createdResumeId"));`)),
      },
      {
        name: "Update Created Resume",
        method: "put",
        url: "{{baseUrl}}/api/resumes/{{createdResumeId}}",
        body: json({
          title: "Bruno - Updated Resume",
          templateId: "china-executive-001",
          skills: `${DEMO_RESUME.skills}, Kubernetes`,
        }),
        docs: "Partial update: fields not sent keep their stored value.",
        tests: tests(
          statusTest(200),
          bodyTest("title updated", `expect(body.resume.title).to.equal("Bruno - Updated Resume");\n  expect(body.resume.skills).to.contain("Kubernetes");`),
        ),
      },
      {
        name: "Delete Created Resume",
        method: "delete",
        url: "{{baseUrl}}/api/resumes/{{createdResumeId}}",
        tests: tests(statusTest(200), bodyTest("deleted", `expect(body.success).to.equal(true);`)),
      },
      {
        name: "Get Deleted Resume (404)",
        method: "get",
        url: "{{baseUrl}}/api/resumes/{{createdResumeId}}",
        tests: statusTest(404),
      },
      {
        name: "List Resumes - Invalid Token (401)",
        method: "get",
        url: "{{baseUrl}}/api/resumes",
        auth: "none",
        headers: { Cookie: "token=invalid-token", Authorization: "Bearer invalid-token" },
        tests: statusTest(401),
      },
    ],
  },
  {
    name: "04 Career",
    docs: "Job circulars, domain skills and resume analysis. These routes are public.",
    requests: [
      {
        name: "List Jobs",
        method: "get",
        url: "{{baseUrl}}/api/career/jobs",
        auth: "none",
        tests: tests(
          statusTest(200),
          bodyTest("jobs + domains", `expect(body.jobs).to.be.an("array").that.is.not.empty;\n  expect(body.domains).to.be.an("array");`),
        ),
      },
      {
        name: "List Jobs - Filtered",
        method: "get",
        url: "{{baseUrl}}/api/career/jobs",
        auth: "none",
        query: [
          ["domain", "{{domain}}", true],
          ["location", "Dhaka", true],
          ["mode", "Hybrid", true],
          ["skills", "Node.js,Python,MySQL", true],
          ["q", "engineer", false],
          ["skill", "Python", false],
        ],
        docs: "Toggle the disabled params to try more filters.\n\n- `location`: All | Dhaka | Remote\n- `mode`: All | Remote | Hybrid | On-site\n- `skills`: comma separated candidate skills",
        tests: statusTest(200),
      },
      {
        name: "List Jobs - Invalid Filter (400)",
        method: "get",
        url: "{{baseUrl}}/api/career/jobs",
        auth: "none",
        query: [["location", "Paris", true]],
        tests: tests(statusTest(400), bodyTest("message", `expect(body.message).to.equal("Location filter is invalid");`)),
      },
      {
        name: "Create Job",
        method: "post",
        url: "{{baseUrl}}/api/career/jobs",
        auth: "none",
        preScript: `const deadline = new Date(Date.now() + 30 * 24 * 60 * 60 * 1000);\nbru.setVar("jobDeadline", deadline.toISOString().slice(0, 10));`,
        body: json({ ...DEMO_JOB, application_deadline: "{{jobDeadline}}" }),
        postScript: `const body = res.getBody();\nif (body && body.job) {\n  bru.setVar("createdJobId", body.job.id);\n}`,
        docs: "Adds a new row to `job_circular` on every run (deadline = today + 30 days).",
        tests: tests(statusTest(201), bodyTest("job created", `expect(body.job.id).to.be.a("string");`)),
      },
      {
        name: "Create Job - Validation Error (400)",
        method: "post",
        url: "{{baseUrl}}/api/career/jobs",
        auth: "none",
        body: json({ company_name: "", domain: "", job_title: "", required_skills: [], application_deadline: "nope" }),
        tests: statusTest(400),
      },
      {
        name: "Cleanup Expired Jobs",
        method: "delete",
        url: "{{baseUrl}}/api/career/jobs/expired",
        auth: "none",
        tests: tests(statusTest(200), bodyTest("deletedCount", `expect(body.deletedCount).to.be.a("number");`)),
      },
      {
        name: "List Domain Skills",
        method: "get",
        url: "{{baseUrl}}/api/career/domain-skills",
        auth: "none",
        tests: tests(statusTest(200), bodyTest("domain_skills", `expect(body.domain_skills).to.be.an("array").that.is.not.empty;`)),
      },
      {
        name: "List Domain Skills - By Domain",
        method: "get",
        url: "{{baseUrl}}/api/career/domain-skills",
        auth: "none",
        query: [["domain", "{{domain}}", true]],
        tests: statusTest(200),
      },
      {
        name: "Upsert Domain Skill",
        method: "post",
        url: "{{baseUrl}}/api/career/domain-skills",
        auth: "none",
        body: json(DEMO_DOMAIN_SKILL),
        docs: "Upsert on (domain_name, skill_name): re-running only updates the existing demo row.",
        tests: tests(statusTest(201), bodyTest("saved", `expect(body.domain_skill).to.be.an("object");`)),
      },
      {
        name: "Analyse Resume (JSON)",
        method: "post",
        url: "{{baseUrl}}/api/career/analyse",
        auth: "none",
        body: json({ resume: DEMO_RESUME, domain: DEMO_DOMAIN }),
        tests: tests(
          statusTest(200),
          bodyTest("skills extracted", `expect(body.extracted_skills).to.be.an("array").that.is.not.empty;\n  expect(body.jobs).to.be.an("array");`),
        ),
      },
      {
        name: "Analyse Resume - Invalid Body (400)",
        method: "post",
        url: "{{baseUrl}}/api/career/analyse",
        auth: "none",
        body: json({ resume: "not-an-object" }),
        tests: statusTest(400),
      },
      {
        name: "Analyse File (PDF)",
        method: "post",
        url: "{{baseUrl}}/api/career/analyse-file",
        auth: "none",
        multipart: [
          { name: "resume", type: "file", value: PDF_FILE },
          { name: "domain", type: "text", value: "{{domain}}" },
        ],
        docs: `Uploads \`${PDF_FILE}\` (generated from the demo resume). Pick your own PDF in the Body tab if you like (max 10 MB).`,
        tests: tests(statusTest(200), bodyTest("skills extracted", `expect(body.extracted_skills).to.be.an("array").that.is.not.empty;`)),
      },
      {
        name: "Analyse File (DOCX)",
        method: "post",
        url: "{{baseUrl}}/api/career/analyse-file",
        auth: "none",
        multipart: [
          { name: "resume", type: "file", value: DOCX_FILE },
          { name: "domain", type: "text", value: "{{domain}}" },
        ],
        tests: tests(statusTest(200), bodyTest("skills extracted", `expect(body.extracted_skills).to.be.an("array").that.is.not.empty;`)),
      },
      {
        name: "Analyse File - Missing File (400)",
        method: "post",
        url: "{{baseUrl}}/api/career/analyse-file",
        auth: "none",
        multipart: [{ name: "domain", type: "text", value: "{{domain}}" }],
        tests: statusTest(400),
      },
    ],
  },
];

const COLLECTION_DOCS = `# ResumePilot API

Generated by \`npm run bruno:generate\` from \`seed/demoData.js\`. Do not hand-edit; change the generator instead.

1. \`npm run seed:demo\` then \`npm run dev\`
2. Select the **Local** environment
3. Run **01 Auth / Login - Demo User** (stores \`token\`)
4. Send any request, or run the whole collection with the Runner

Demo login: \`${DEMO_USER.email}\` / \`${DEMO_USER.password}\`

See \`bruno/README.md\` for the full guide.`;

/* ------------------------------------------------------------------------ */
/* .bru serialisation                                                        */
/* ------------------------------------------------------------------------ */

const indent = (text) =>
  String(text)
    .split("\n")
    .map((line) => (line.length ? `  ${line}` : line))
    .join("\n");

const block = (name, content) => `${name} {\n${indent(content)}\n}\n`;

const dict = (entries) =>
  entries.map(([key, value, enabled = true]) => `${enabled ? "" : "~"}${key}: ${value}`).join("\n");

const bodyMode = (req) => (req.body ? "json" : req.multipart ? "multipartForm" : "none");
const authMode = (req) => req.auth ?? "inherit";

const buildUrl = (req) => {
  const enabled = (req.query ?? []).filter(([, , on]) => on);
  if (!enabled.length) return req.url;
  return `${req.url}?${enabled.map(([k, v]) => `${k}=${v}`).join("&")}`;
};

const bodyJsonString = (req) => JSON.stringify(req.body.json, null, 2);

const toBru = (req, seq) => {
  const out = [];
  out.push(block("meta", dict([["name", req.name], ["type", "http"], ["seq", seq]])));
  out.push(
    block(
      req.method,
      dict([
        ["url", buildUrl(req)],
        ["body", bodyMode(req)],
        ["auth", authMode(req)],
      ]),
    ),
  );
  if (req.query?.length) {
    out.push(block("params:query", dict(req.query)));
  }
  const headers = { ...(req.body ? { "Content-Type": "application/json" } : {}), ...(req.headers ?? {}) };
  if (Object.keys(headers).length) {
    out.push(block("headers", dict(Object.entries(headers))));
  }
  if (req.body) {
    out.push(block("body:json", bodyJsonString(req)));
  }
  if (req.multipart) {
    out.push(
      block(
        "body:multipart-form",
        dict(req.multipart.map((p) => [p.name, p.type === "file" ? `@file(${p.value})` : p.value])),
      ),
    );
  }
  if (req.preScript) out.push(block("script:pre-request", req.preScript));
  if (req.postScript) out.push(block("script:post-response", req.postScript));
  if (req.tests) out.push(block("tests", req.tests));
  if (req.docs) out.push(block("docs", req.docs));
  return out.join("\n");
};

const fileName = (name) => `${name.replace(/[\\/:*?"<>|]/g, "-")}.bru`;

/* ------------------------------------------------------------------------ */
/* Bruno JSON export serialisation                                           */
/* ------------------------------------------------------------------------ */

const toJsonItem = (req, seq) => ({
  type: "http-request",
  name: req.name,
  seq,
  request: {
    url: buildUrl(req),
    method: req.method.toUpperCase(),
    headers: Object.entries({
      ...(req.body ? { "Content-Type": "application/json" } : {}),
      ...(req.headers ?? {}),
    }).map(([name, value]) => ({ name, value, enabled: true })),
    params: (req.query ?? []).map(([name, value, enabled]) => ({
      name,
      value,
      enabled,
      type: "query",
    })),
    body: {
      mode: bodyMode(req),
      json: req.body ? bodyJsonString(req) : null,
      text: null,
      xml: null,
      sparql: null,
      formUrlEncoded: [],
      multipartForm: (req.multipart ?? []).map((p) => ({
        name: p.name,
        value: p.type === "file" ? [p.value] : p.value,
        enabled: true,
        type: p.type,
      })),
    },
    auth: { mode: authMode(req) },
    script: { req: req.preScript ?? "", res: req.postScript ?? "" },
    vars: { req: [], res: [] },
    assertions: [],
    tests: req.tests ?? "",
    docs: req.docs ?? "",
  },
});

const toJsonCollection = () => ({
  name: COLLECTION_NAME,
  version: "1",
  items: FOLDERS.map((folder, i) => ({
    type: "folder",
    name: folder.name,
    seq: i + 1,
    root: { meta: { name: folder.name, seq: i + 1 }, docs: folder.docs ?? "" },
    items: folder.requests.map((req, j) => toJsonItem(req, j + 1)),
  })),
  environments: Object.entries(ENVIRONMENTS).map(([name, vars]) => ({
    name,
    variables: Object.entries(vars).map(([key, value]) => ({
      name: key,
      value: String(value),
      enabled: true,
      secret: false,
      type: "text",
    })),
  })),
  root: {
    request: {
      auth: { mode: "bearer", bearer: { token: "{{token}}" } },
      headers: [],
      script: {},
      vars: {},
      tests: "",
    },
    docs: COLLECTION_DOCS,
  },
  brunoConfig: {
    version: "1",
    name: COLLECTION_NAME,
    type: "collection",
    ignore: ["node_modules", ".git"],
  },
});

/* ------------------------------------------------------------------------ */
/* Demo upload files                                                          */
/* ------------------------------------------------------------------------ */

/** Minimal single-page PDF with real (extractable) text. */
const buildPdf = (lines) => {
  const esc = (s) => s.replace(/\\/g, "\\\\").replace(/\(/g, "\\(").replace(/\)/g, "\\)");
  const wrap = (s, width = 90) => {
    const words = s.split(" ");
    const out = [];
    let line = "";
    for (const w of words) {
      if ((line + " " + w).trim().length > width) {
        out.push(line.trim());
        line = w;
      } else line += ` ${w}`;
    }
    out.push(line.trim());
    return out;
  };
  const textOps = lines
    .flatMap((l) => (l ? wrap(l) : [""]))
    .map((l) => `(${esc(l)}) Tj T*`)
    .join("\n");
  const stream = `BT\n/F1 10 Tf\n13 TL\n50 800 Td\n${textOps}\nET`;
  const objects = [
    "<< /Type /Catalog /Pages 2 0 R >>",
    "<< /Type /Pages /Kids [3 0 R] /Count 1 >>",
    "<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595 842] /Resources << /Font << /F1 5 0 R >> >> /Contents 4 0 R >>",
    `<< /Length ${Buffer.byteLength(stream, "latin1")} >>\nstream\n${stream}\nendstream`,
    "<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>",
  ];
  let pdf = "%PDF-1.4\n";
  const offsets = [];
  objects.forEach((obj, i) => {
    offsets.push(Buffer.byteLength(pdf, "latin1"));
    pdf += `${i + 1} 0 obj\n${obj}\nendobj\n`;
  });
  const xrefAt = Buffer.byteLength(pdf, "latin1");
  pdf += `xref\n0 ${objects.length + 1}\n0000000000 65535 f \n`;
  pdf += offsets.map((o) => `${String(o).padStart(10, "0")} 00000 n \n`).join("");
  pdf += `trailer\n<< /Size ${objects.length + 1} /Root 1 0 R >>\nstartxref\n${xrefAt}\n%%EOF\n`;
  return Buffer.from(pdf, "latin1");
};

const CRC_TABLE = Array.from({ length: 256 }, (_, n) => {
  let c = n;
  for (let k = 0; k < 8; k += 1) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
  return c >>> 0;
});
const crc32 = (buf) => {
  let c = 0xffffffff;
  for (const byte of buf) c = CRC_TABLE[(c ^ byte) & 0xff] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
};

/** Uncompressed ("stored") ZIP — enough for a valid DOCX container. */
const buildZip = (files) => {
  const locals = [];
  const centrals = [];
  let offset = 0;
  for (const [name, content] of files) {
    const nameBuf = Buffer.from(name, "utf8");
    const data = Buffer.from(content, "utf8");
    const crc = crc32(data);
    const local = Buffer.alloc(30);
    local.writeUInt32LE(0x04034b50, 0);
    local.writeUInt16LE(20, 4);
    local.writeUInt16LE(0, 6);
    local.writeUInt16LE(0, 8);
    local.writeUInt16LE(0, 10);
    local.writeUInt16LE(33, 12);
    local.writeUInt32LE(crc, 14);
    local.writeUInt32LE(data.length, 18);
    local.writeUInt32LE(data.length, 22);
    local.writeUInt16LE(nameBuf.length, 26);
    local.writeUInt16LE(0, 28);
    locals.push(local, nameBuf, data);

    const central = Buffer.alloc(46);
    central.writeUInt32LE(0x02014b50, 0);
    central.writeUInt16LE(20, 4);
    central.writeUInt16LE(20, 6);
    central.writeUInt16LE(0, 8);
    central.writeUInt16LE(0, 10);
    central.writeUInt16LE(0, 12);
    central.writeUInt16LE(33, 14);
    central.writeUInt32LE(crc, 16);
    central.writeUInt32LE(data.length, 20);
    central.writeUInt32LE(data.length, 24);
    central.writeUInt16LE(nameBuf.length, 28);
    central.writeUInt32LE(offset, 42);
    centrals.push(central, nameBuf);

    offset += local.length + nameBuf.length + data.length;
  }
  const centralBuf = Buffer.concat(centrals);
  const end = Buffer.alloc(22);
  end.writeUInt32LE(0x06054b50, 0);
  end.writeUInt16LE(files.length, 8);
  end.writeUInt16LE(files.length, 10);
  end.writeUInt32LE(centralBuf.length, 12);
  end.writeUInt32LE(offset, 16);
  return Buffer.concat([...locals, centralBuf, end]);
};

const buildDocx = (lines) => {
  const xmlEsc = (s) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
  const paragraphs = lines
    .map((l) => `<w:p><w:r><w:t xml:space="preserve">${xmlEsc(l)}</w:t></w:r></w:p>`)
    .join("");
  return buildZip([
    [
      "[Content_Types].xml",
      `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/></Types>`,
    ],
    [
      "_rels/.rels",
      `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="word/document.xml"/></Relationships>`,
    ],
    [
      "word/document.xml",
      `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"><w:body>${paragraphs}</w:body></w:document>`,
    ],
  ]);
};

/* ------------------------------------------------------------------------ */
/* Write                                                                     */
/* ------------------------------------------------------------------------ */

const write = (relative, content) => {
  const target = path.join(COLLECTION_DIR, relative);
  fs.mkdirSync(path.dirname(target), { recursive: true });
  fs.writeFileSync(target, content);
};

const generate = () => {
  // Remove only generated content; anything else under bruno/ (README) stays.
  fs.rmSync(COLLECTION_DIR, { recursive: true, force: true });

  write(
    "bruno.json",
    `${JSON.stringify(toJsonCollection().brunoConfig, null, 2)}\n`,
  );
  write(
    "collection.bru",
    [
      block("auth", dict([["mode", "bearer"]])),
      block("auth:bearer", dict([["token", "{{token}}"]])),
      block("docs", COLLECTION_DOCS),
    ].join("\n"),
  );

  for (const [name, vars] of Object.entries(ENVIRONMENTS)) {
    write(`environments/${name}.bru`, block("vars", dict(Object.entries(vars))));
  }

  let requestCount = 0;
  FOLDERS.forEach((folder, i) => {
    write(
      `${folder.name}/folder.bru`,
      [
        block("meta", dict([["name", folder.name], ["seq", i + 1]])),
        block("auth", dict([["mode", "inherit"]])),
        folder.docs ? block("docs", folder.docs) : "",
      ]
        .filter(Boolean)
        .join("\n"),
    );
    folder.requests.forEach((req, j) => {
      write(`${folder.name}/${fileName(req.name)}`, toBru(req, j + 1));
      requestCount += 1;
    });
  });

  const lines = demoResumeText();
  write(PDF_FILE, buildPdf(lines));
  write(DOCX_FILE, buildDocx(lines));

  fs.writeFileSync(JSON_EXPORT, `${JSON.stringify(toJsonCollection(), null, 2)}\n`);

  console.log(`Bruno collection: ${path.relative(process.cwd(), COLLECTION_DIR)}/ (${requestCount} requests)`);
  console.log(`Bruno JSON:       ${path.relative(process.cwd(), JSON_EXPORT)}`);
  console.log(`Demo uploads:     ${PDF_FILE}, ${DOCX_FILE}`);
};

generate();
