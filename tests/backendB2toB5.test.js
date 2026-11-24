import assert from "node:assert/strict";
import test from "node:test";
import { createApp } from "../app.js";
import { closePool, query } from "../db/pool.js";
import { runMigrations } from "../db/migrate.js";

const RUN = Date.now();
const futureDate = (days = 30) => new Date(Date.now() + days * 86400_000).toISOString();
const pastDate = (days = 3) => new Date(Date.now() - days * 86400_000).toISOString();

let srv;
const cleanup = {
  emails: [],
  templateSlugs: [],
  jobIds: [],
  domains: [],
};

const api = async (method, path, { body, token } = {}) => {
  const res = await fetch(`${srv.baseUrl}${path}`, {
    method,
    headers: {
      "Content-Type": "application/json",
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
    },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  const text = await res.text();
  return { status: res.status, data: text ? JSON.parse(text) : null };
};

test.before(async () => {
  await runMigrations();
  const app = createApp({
    rateLimits: { windowMs: 60_000, authMax: 200, passwordMax: 200, analyseMax: 200 },
  });
  srv = await new Promise((resolve) => {
    const server = app.listen(0, "127.0.0.1", () => {
      resolve({
        baseUrl: `http://127.0.0.1:${server.address().port}`,
        close: () => new Promise((done) => server.close(done)),
      });
    });
  });
});

test.after(async () => {
  try {
    for (const id of cleanup.jobIds) {
      await query(`DELETE FROM job_circular WHERE id = ?`, [id]);
    }
    for (const domain of cleanup.domains) {
      await query(`DELETE FROM job_circular WHERE domain = ?`, [domain]);
      await query(`DELETE FROM domain_skill WHERE domain_name = ?`, [domain]);
    }
    for (const slug of cleanup.templateSlugs) {
      await query(`DELETE FROM resumes WHERE template_id = ?`, [slug]);
      await query(`DELETE FROM templates WHERE slug = ?`, [slug]);
    }
    for (const email of cleanup.emails) {
      await query(`DELETE FROM users WHERE email = ?`, [email]);
    }
  } finally {
    await srv?.close();
    await closePool();
  }
});

test("B2: auth validation trims whitespace names, resume validation guards limits, and duplicate clones cleanly", async () => {
  const blankName = await api("POST", "/api/auth/register", {
    body: { name: "   ", email: `b2_blank_${RUN}@example.com`, password: "password123" },
  });
  assert.equal(blankName.status, 400);

  const emailA = `b2_a_${RUN}@example.com`;
  const emailB = `b2_b_${RUN}@example.com`;
  cleanup.emails.push(emailA, emailB);

  const regA = await api("POST", "/api/auth/register", {
    body: { name: "  Alice B2  ", email: emailA, password: "password123" },
  });
  assert.equal(regA.status, 201);
  assert.equal(regA.data.user.name, "Alice B2");
  const tokenA = regA.data.token;

  const regB = await api("POST", "/api/auth/register", {
    body: { name: "Bob B2", email: emailB, password: "password123" },
  });
  assert.equal(regB.status, 201);
  const tokenB = regB.data.token;

  // Invalid resume payloads must return 400 (never 500)
  const tooLongTitle = await api("POST", "/api/resumes", {
    token: tokenA,
    body: { title: "A".repeat(300) },
  });
  assert.equal(tooLongTitle.status, 400);

  const badExperiences = await api("POST", "/api/resumes", {
    token: tokenA,
    body: { experiences: "not-an-array" },
  });
  assert.equal(badExperiences.status, 400);

  const tooManyRows = await api("POST", "/api/resumes", {
    token: tokenA,
    body: { experiences: Array.from({ length: 55 }, () => ({ company: "X" })) },
  });
  assert.equal(tooManyRows.status, 400);

  // Create valid resume and duplicate it
  const created = await api("POST", "/api/resumes", {
    token: tokenA,
    body: {
      title: "Backend Engineer",
      templateId: "china-tech-002",
      summary: "Python and Node.js backend engineer.",
      skills: "Python, Django, PostgreSQL, Node.js",
      personalInfo: { fullname: "Alice B2", role: "Backend Engineer", location: "Dhaka" },
      experiences: [
        { company: "Alpha", role: "Lead", duration: "2023-Now", summary: "Led API team" },
        { company: "Beta", role: "Dev", duration: "2021-2023", summary: "Built services" },
      ],
    },
  });
  assert.equal(created.status, 201);
  const srcId = created.data.resume._id;

  // Another user cannot duplicate Alice's resume
  const stolenDup = await api("POST", `/api/resumes/${srcId}/duplicate`, { token: tokenB });
  assert.equal(stolenDup.status, 404);

  const dup = await api("POST", `/api/resumes/${srcId}/duplicate`, { token: tokenA });
  assert.equal(dup.status, 201);
  assert.notEqual(dup.data.resume._id, srcId);
  assert.equal(dup.data.resume.title, "Backend Engineer (Copy)");
  assert.equal(dup.data.resume.templateId, "china-tech-002");
  assert.equal(dup.data.resume.experiences.length, 2);
  assert.equal(dup.data.resume.experiences[0].company, "Alpha");
  assert.equal(dup.data.resume.experiences[1].company, "Beta");
});

test("B3: non-destructive GET jobs, dynamic locations, clean copy, and saved CV analysis history", async () => {
  const email = `b3_admin_${RUN}@example.com`;
  cleanup.emails.push(email);
  const reg = await api("POST", "/api/auth/register", {
    body: { name: "Career Tester", email, password: "password123" },
  });
  assert.equal(reg.status, 201);
  const token = reg.data.token;
  await query(`UPDATE users SET role = 'admin' WHERE email = ?`, [email]);

  // Unknown domain rejected on legacy /api/career/jobs too
  const badDomainJob = await api("POST", "/api/career/jobs", {
    token,
    body: {
      company_name: "Ghost Co",
      domain: `NonExistent_${RUN}`,
      job_title: "Dev",
      required_skills: ["Python"],
      application_deadline: futureDate(10),
    },
  });
  assert.equal(badDomainJob.status, 400);

  // Create one Chittagong active job + one expired job
  const ctgJob = await api("POST", "/api/admin/jobs", {
    token,
    body: {
      company_name: "Port City Tech",
      domain: "Software Engineering",
      job_title: "Backend Engineer CTG",
      required_skills: ["Python", "Django", "PostgreSQL"],
      location: "Chittagong",
      work_mode: "Hybrid",
      application_deadline: futureDate(15),
    },
  });
  assert.equal(ctgJob.status, 201);
  cleanup.jobIds.push(ctgJob.data.job.id);

  const expJob = await api("POST", "/api/admin/jobs", {
    token,
    body: {
      company_name: "Old Corp",
      domain: "Software Engineering",
      job_title: "Expired Role",
      required_skills: ["Python"],
      location: "Sylhet",
      work_mode: "On-site",
      application_deadline: pastDate(5),
    },
  });
  assert.equal(expJob.status, 201);
  cleanup.jobIds.push(expJob.data.job.id);

  // Public GET filters by Chittagong (was rejected before) and exposes dynamic locations
  const filtered = await api("GET", "/api/career/jobs?location=Chittagong");
  assert.equal(filtered.status, 200);
  assert.ok(Array.isArray(filtered.data.locations));
  assert.ok(filtered.data.locations.includes("Chittagong"));
  assert.ok(filtered.data.jobs.some((j) => j.id === ctgJob.data.job.id));
  assert.ok(!filtered.data.jobs.some((j) => j.id === expJob.data.job.id));

  // Expired job MUST STILL EXIST for admin review after public GET
  const adminList = await api("GET", "/api/admin/jobs?include_expired=true", { token });
  assert.equal(adminList.status, 200);
  assert.ok(
    adminList.data.jobs.some((j) => j.id === expJob.data.job.id),
    "Public GET must not physically delete expired jobs",
  );

  // CV Analysis saves history for signed-in users and contains ZERO raw 'domain_skill' jargon
  const analysed = await api("POST", "/api/career/analyse", {
    token,
    body: {
      resume: {
        title: "My Python CV",
        personalInfo: { role: "Backend Engineer" },
        skills: "Python, Django, Git",
        summary: "Built REST APIs with Python and Django.",
      },
    },
  });
  assert.equal(analysed.status, 200);
  assert.ok(analysed.data.saved_analysis_id, "Logged-in analysis must persist snapshot");
  assert.ok(!String(analysed.data.analysis.summary).includes("domain_skill"));
  for (const gap of analysed.data.analysis.skill_gaps) {
    assert.ok(!String(gap.reason).includes("domain_skill"), `raw jargon leaked: ${gap.reason}`);
  }

  const hist = await api("GET", "/api/career/history", { token });
  assert.equal(hist.status, 200);
  assert.equal(hist.data.latest.id, analysed.data.saved_analysis_id);
  assert.equal(hist.data.latest.detectedDomain, "Software Engineering");
  assert.ok(hist.data.history.length >= 1);

  const delHist = await api("DELETE", `/api/career/history/${analysed.data.saved_analysis_id}`, {
    token,
  });
  assert.equal(delHist.status, 200);
});

test("B4 & B5: multi-layout template design tokens, DB index, and safe Admin delete endpoints", async () => {
  // Check resumes.idx_resumes_template_id exists
  const idx = await query(
    `SELECT 1 FROM information_schema.STATISTICS
      WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'resumes'
        AND INDEX_NAME = 'idx_resumes_template_id' LIMIT 1`,
  );
  assert.equal(idx.length, 1, "idx_resumes_template_id must exist");

  // Public templates sorted by popularity DESC and expose structured design tokens
  const pubTemplates = await api("GET", "/api/templates");
  assert.equal(pubTemplates.status, 200);
  const list = pubTemplates.data.templates;
  assert.ok(list.length >= 10);
  for (let i = 1; i < list.length; i += 1) {
    assert.ok(
      list[i - 1].popularity >= list[i].popularity,
      "Templates must be sorted by popularity DESC",
    );
  }
  const layouts = new Set(list.map((t) => t.design?.layout).filter(Boolean));
  assert.ok(layouts.size >= 5, `Expected distinct layout archetypes, got: ${[...layouts].join(", ")}`);

  const email = `b5_admin_${RUN}@example.com`;
  cleanup.emails.push(email);
  const reg = await api("POST", "/api/auth/register", {
    body: { name: "Admin B5", email, password: "password123" },
  });
  const token = reg.data.token;
  await query(`UPDATE users SET role = 'admin' WHERE email = ?`, [email]);

  // Create custom template with design tokens & reject invalid design
  const badDesign = await api("POST", "/api/admin/templates", {
    token,
    body: {
      id: `bad-design-${RUN}`,
      name: "Bad Design",
      category: "Tech",
      design: { layout: "invalid-layout", accent: "not-a-hex" },
    },
  });
  assert.equal(badDesign.status, 400);

  const tplSlug = `b5-tpl-${RUN}`;
  cleanup.templateSlugs.push(tplSlug);
  const createdTpl = await api("POST", "/api/admin/templates", {
    token,
    body: {
      id: tplSlug,
      name: "B5 Custom Layout",
      category: "Tech",
      design: {
        layout: "swiss-minimal",
        accent: "#2563EB",
        fontHeading: "IBM Plex Sans",
        skillStyle: "inline",
        density: "compact",
      },
    },
  });
  assert.equal(createdTpl.status, 201);
  assert.equal(createdTpl.data.template.design.layout, "swiss-minimal");
  assert.equal(createdTpl.data.template.design.accent, "#2563EB");

  // Create resume referencing tplSlug -> DELETE template must return 409
  const resUsingTpl = await api("POST", "/api/resumes", {
    token,
    body: { title: "Uses Custom Tpl", templateId: tplSlug },
  });
  assert.equal(resUsingTpl.status, 201);

  const blockedDel = await api("DELETE", `/api/admin/templates/${tplSlug}`, { token });
  assert.equal(blockedDel.status, 409);

  // Delete resume -> DELETE template now succeeds (200)
  await api("DELETE", `/api/resumes/${resUsingTpl.data.resume._id}`, { token });
  const allowedDel = await api("DELETE", `/api/admin/templates/${tplSlug}`, { token });
  assert.equal(allowedDel.status, 200);

  // Domain skill delete + last-skill protection when jobs reference domain
  const testDomain = `B5 Domain ${RUN}`;
  cleanup.domains.push(testDomain);
  const domRes = await api("POST", "/api/admin/domains", {
    token,
    body: {
      domain_name: testDomain,
      skills: [
        { skill_name: "Skill One", proficiency_level: "High" },
        { skill_name: "Skill Two", proficiency_level: "Medium" },
      ],
    },
  });
  assert.equal(domRes.status, 201);
  const [skill1, skill2] = domRes.data.skills;

  const domJob = await api("POST", "/api/admin/jobs", {
    token,
    body: {
      company_name: "B5 Corp",
      domain: testDomain,
      job_title: "B5 Role",
      required_skills: ["Skill One"],
      application_deadline: futureDate(10),
    },
  });
  assert.equal(domJob.status, 201);
  const domJobId = domJob.data.job.id;

  // Deleting 1 of 2 skills succeeds
  const delSkill1 = await api("DELETE", `/api/admin/domain-skills/${skill1.id}`, { token });
  assert.equal(delSkill1.status, 200);

  // Deleting last skill while job exists -> 409
  const delLastBlocked = await api("DELETE", `/api/admin/domain-skills/${skill2.id}`, { token });
  assert.equal(delLastBlocked.status, 409);

  // DELETE /api/admin/jobs/:id removes the job, then last skill can be deleted
  const delJob = await api("DELETE", `/api/admin/jobs/${domJobId}`, { token });
  assert.equal(delJob.status, 200);
  const delJobAgain = await api("DELETE", `/api/admin/jobs/${domJobId}`, { token });
  assert.equal(delJobAgain.status, 404);

  const delLastOk = await api("DELETE", `/api/admin/domain-skills/${skill2.id}`, { token });
  assert.equal(delLastOk.status, 200);
});
