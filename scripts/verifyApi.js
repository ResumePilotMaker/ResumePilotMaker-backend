import assert from "node:assert/strict";
import { createApp } from "../app.js";
import { closePool, query } from "../db/pool.js";
import { runMigrations } from "../db/migrate.js";
import {
  analyzeDomainSkillGapViaSql,
  detectDomainViaSql,
} from "../modules/career/career.repository.js";

/**
 * End-to-end check that every endpoint still behaves as it did before the
 * MySQL migration.
 *
 *   node scripts/verifyApi.js
 *
 * It drives the real app over HTTP against the real database, so it exercises
 * routing, middleware, services and SQL together — the layers where a
 * regression would actually hide.
 */

let passed = 0;
const check = (label, fn) => {
  try {
    fn();
    console.log(`  PASS  ${label}`);
    passed += 1;
  } catch (error) {
    console.error(`  FAIL  ${label}\n        ${error.message}`);
    process.exitCode = 1;
  }
};

const main = async () => {
  await runMigrations();

  // Port 0 lets the OS pick a free port, so this cannot collide with a dev
  // server the user already has running.
  const server = createApp().listen(0);
  const { port } = server.address();
  const base = `http://127.0.0.1:${port}`;

  // Unique email per run keeps repeated invocations idempotent.
  const email = `verify_${Date.now()}@example.com`;
  const password = "secret123";
  let token = "";
  let resumeId = "";

  const call = async (method, path, { body, auth = true } = {}) => {
    const response = await fetch(`${base}${path}`, {
      method,
      headers: {
        "Content-Type": "application/json",
        ...(auth && token ? { Authorization: `Bearer ${token}` } : {}),
      },
      body: body ? JSON.stringify(body) : undefined,
    });
    const text = await response.text();
    return {
      status: response.status,
      data: text ? JSON.parse(text) : null,
    };
  };

  try {
    console.log("\nTemplates (public)");
    const templates = await call("GET", "/api/templates", { auth: false });
    check("GET /api/templates -> 200 with catalogue", () => {
      assert.equal(templates.status, 200);
      assert.equal(templates.data.success, true);
      assert.ok(templates.data.templates.length > 0);
    });
    check("template keeps its nested styling + tags shape", () => {
      const t = templates.data.templates[0];
      assert.equal(typeof t.id, "string");
      assert.ok(Array.isArray(t.tags), "tags must be an array");
      assert.equal(typeof t.styling, "object");
      assert.equal(t.isActive, true, "isActive must be a real boolean");
    });

    const single = await call("GET", `/api/templates/${templates.data.templates[0].id}`, {
      auth: false,
    });
    check("GET /api/templates/:id -> 200", () => {
      assert.equal(single.status, 200);
      assert.equal(single.data.template.id, templates.data.templates[0].id);
    });

    const missingTemplate = await call("GET", "/api/templates/does-not-exist", {
      auth: false,
    });
    check("GET /api/templates/:id (unknown) -> 404", () => {
      assert.equal(missingTemplate.status, 404);
      assert.equal(missingTemplate.data.message, "Template not found");
    });

    console.log("\nAuth");
    const unauth = await call("GET", "/api/resumes", { auth: false });
    check("GET /api/resumes without token -> 401", () => {
      assert.equal(unauth.status, 401);
    });

    const badRegister = await call("POST", "/api/auth/register", {
      auth: false,
      body: { name: "X", email: "not-an-email", password: "123" },
    });
    check("POST /api/auth/register (invalid) -> 400 with errors[]", () => {
      assert.equal(badRegister.status, 400);
      assert.ok(Array.isArray(badRegister.data.errors));
      assert.ok(badRegister.data.errors[0].msg);
    });

    const registered = await call("POST", "/api/auth/register", {
      auth: false,
      body: { name: "Verify User", email, password },
    });
    check("POST /api/auth/register -> 201 with user + token", () => {
      assert.equal(registered.status, 201);
      assert.equal(registered.data.success, true);
      assert.ok(registered.data.token);
      assert.ok(registered.data.user._id);
      assert.equal(registered.data.user.email, email);
      assert.equal(registered.data.user.password, undefined, "hash must not leak");
    });
    token = registered.data.token;

    const duplicate = await call("POST", "/api/auth/register", {
      auth: false,
      body: { name: "Verify User", email, password },
    });
    check("duplicate email -> 400 'User already exists'", () => {
      assert.equal(duplicate.status, 400);
      assert.equal(duplicate.data.message, "User already exists");
    });

    const wrongPassword = await call("POST", "/api/auth/login", {
      auth: false,
      body: { email, password: "wrong-password" },
    });
    check("login with wrong password -> 400 'Invalid credentials'", () => {
      assert.equal(wrongPassword.status, 400);
      assert.equal(wrongPassword.data.message, "Invalid credentials");
    });

    const loggedIn = await call("POST", "/api/auth/login", {
      auth: false,
      body: { email, password },
    });
    check("POST /api/auth/login -> 201 with token", () => {
      assert.equal(loggedIn.status, 201);
      assert.ok(loggedIn.data.token);
    });
    token = loggedIn.data.token;

    const me = await call("GET", "/api/auth/me");
    check("GET /api/auth/me -> 200 with current user", () => {
      assert.equal(me.status, 200);
      assert.equal(me.data.user.email, email);
      assert.equal(me.data.user.password, undefined);
    });

    console.log("\nResumes");
    const emptyList = await call("GET", "/api/resumes");
    check("GET /api/resumes (new account) -> empty array", () => {
      assert.equal(emptyList.status, 200);
      assert.deepEqual(emptyList.data.resumes, []);
    });

    const created = await call("POST", "/api/resumes", {
      body: {
        title: "Staff Engineer",
        templateId: "china-executive-001",
        summary: "Builds reliable systems.",
        skills: "SQL, Node.js, React",
        personalInfo: {
          fullname: "Verify User",
          email,
          phone: "+880123456789",
          location: "Dhaka",
          website: "https://example.com",
          about: "About me",
          role: "Engineer",
        },
        experiences: [
          { company: "First Co", role: "Dev", duration: "2020", summary: "A" },
          { company: "Second Co", role: "Lead", duration: "2023", summary: "B" },
        ],
        education: [{ school: "Uni", degree: "BSc", duration: "2019" }],
        projects: [{ title: "Proj", tech: "Node", details: "D" }],
        certifications: [{ name: "Cert", issuer: "Org", year: "2024" }],
        languages: [{ name: "Bangla", level: "Native" }],
        customSections: [{ title: "Awards", details: "Some award" }],
      },
    });
    check("POST /api/resumes -> 201 with full nested document", () => {
      assert.equal(created.status, 201);
      const r = created.data.resume;
      assert.ok(r._id);
      assert.equal(r.title, "Staff Engineer");
      assert.equal(r.personalInfo.fullname, "Verify User");
      assert.equal(r.skills, "SQL, Node.js, React");
      assert.equal(r.experiences.length, 2);
      assert.equal(r.education.length, 1);
      assert.equal(r.customSections[0].title, "Awards");
    });
    resumeId = created.data.resume._id;

    check("section order is preserved on write", () => {
      const [first, second] = created.data.resume.experiences;
      assert.equal(first.company, "First Co");
      assert.equal(second.company, "Second Co");
    });

    const fetched = await call("GET", `/api/resumes/${resumeId}`);
    check("GET /api/resumes/:id -> 200, order intact after reload", () => {
      assert.equal(fetched.status, 200);
      assert.equal(fetched.data.resume.experiences[0].company, "First Co");
      assert.equal(fetched.data.resume.experiences[1].company, "Second Co");
    });

    const reordered = await call("PUT", `/api/resumes/${resumeId}`, {
      body: {
        title: "Principal Engineer",
        experiences: [
          { company: "Second Co", role: "Lead", duration: "2023", summary: "B" },
          { company: "First Co", role: "Dev", duration: "2020", summary: "A" },
        ],
      },
    });
    check("PUT /api/resumes/:id -> 200, reorder persists", () => {
      assert.equal(reordered.status, 200);
      assert.equal(reordered.data.resume.title, "Principal Engineer");
      assert.equal(reordered.data.resume.experiences[0].company, "Second Co");
      assert.equal(reordered.data.resume.experiences[1].company, "First Co");
    });
    check("partial update leaves untouched fields intact", () => {
      // `skills` and `education` were not in the PUT body.
      assert.equal(reordered.data.resume.skills, "SQL, Node.js, React");
      assert.equal(reordered.data.resume.education.length, 1);
      assert.equal(reordered.data.resume.personalInfo.fullname, "Verify User");
    });

    const clearedSections = await call("PUT", `/api/resumes/${resumeId}`, {
      body: { languages: [] },
    });
    check("explicitly emptying a section clears it", () => {
      assert.deepEqual(clearedSections.data.resume.languages, []);
      assert.equal(clearedSections.data.resume.experiences.length, 2);
    });

    const notFound = await call("GET", "/api/resumes/00000000-0000-0000-0000-000000000000");
    check("GET /api/resumes/:id (unknown) -> 404 not 500", () => {
      assert.equal(notFound.status, 404);
      assert.equal(notFound.data.message, "Resume not found");
    });

    const malformed = await call("GET", "/api/resumes/!!!not-a-valid-id!!!");
    check("GET /api/resumes/:id (malformed) -> 404 not 500", () => {
      assert.equal(malformed.status, 404);
    });

    console.log("\nOwnership isolation");
    const other = await call("POST", "/api/auth/register", {
      auth: false,
      body: { name: "Other", email: `other_${Date.now()}@example.com`, password },
    });
    const ownerToken = token;
    token = other.data.token;

    const stolen = await call("GET", `/api/resumes/${resumeId}`);
    check("another user cannot read someone else's resume -> 404", () => {
      assert.equal(stolen.status, 404);
    });
    const stolenDelete = await call("DELETE", `/api/resumes/${resumeId}`);
    check("another user cannot delete it -> 404", () => {
      assert.equal(stolenDelete.status, 404);
    });

    token = ownerToken;

    console.log("\nPayload tampering");
    const tampered = await call("PUT", `/api/resumes/${resumeId}`, {
      body: { user: other.data.user._id, _id: "hacked", title: "Still Mine" },
    });
    check("client-supplied user/_id are ignored", () => {
      assert.equal(tampered.status, 200);
      assert.equal(tampered.data.resume._id, resumeId);
      assert.equal(tampered.data.resume.user, registered.data.user._id);
    });

    console.log("\nPersistence");
    const rows = await query(
      `SELECT position, company FROM resume_experiences
        WHERE resume_id = ? ORDER BY position`,
      [resumeId],
    );
    check("section rows are stored relationally with positions", () => {
      assert.equal(rows.length, 2);
      assert.equal(rows[0].position, 0);
      assert.equal(rows[0].company, "Second Co");
      assert.equal(rows[1].position, 1);
    });

    console.log("\nCleanup / cascade");
    const deleted = await call("DELETE", `/api/resumes/${resumeId}`);
    check("DELETE /api/resumes/:id -> 200", () => {
      assert.equal(deleted.status, 200);
      assert.equal(deleted.data.success, true);
    });

    const orphans = await query(
      `SELECT COUNT(*) AS n FROM resume_experiences WHERE resume_id = ?`,
      [resumeId],
    );
    check("child rows are removed by ON DELETE CASCADE", () => {
      assert.equal(Number(orphans[0].n), 0);
    });

    const logout = await call("POST", "/api/auth/logout");
    check("POST /api/auth/logout -> 200", () => {
      assert.equal(logout.status, 200);
    });

    console.log("\nCareer & Job Circulars (Non-AI Engine & Smoke Test)");
    // Creating job circulars is admin-only: promote this run's own test user.
    await query(`UPDATE users SET role = 'admin' WHERE email = ?`, [email]);
    const makeMinimalPdf = (text) => {
      const content = `BT /F1 12 Tf 72 720 Td (${text}) Tj ET`;
      const objs = [
        "1 0 obj\n<< /Type /Catalog /Pages 2 0 R >>\nendobj\n",
        "2 0 obj\n<< /Type /Pages /Kids [3 0 R] /Count 1 >>\nendobj\n",
        "3 0 obj\n<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Contents 4 0 R /Resources << /Font << /F1 5 0 R >> >> >>\nendobj\n",
        `4 0 obj\n<< /Length ${content.length} >>\nstream\n${content}\nendstream\nendobj\n`,
        "5 0 obj\n<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>\nendobj\n",
      ];
      let pdf = "%PDF-1.4\n";
      const offsets = [];
      for (const obj of objs) {
        offsets.push(pdf.length);
        pdf += obj;
      }
      const xrefPos = pdf.length;
      pdf += `xref\n0 ${objs.length + 1}\n0000000000 65535 f \n`;
      for (const off of offsets) {
        pdf += String(off).padStart(10, "0") + " 00000 n \n";
      }
      pdf += `trailer\n<< /Size ${objs.length + 1} /Root 1 0 R >>\nstartxref\n${xrefPos}\n%%EOF`;
      return Buffer.from(pdf);
    };

    const expiredDate = new Date(Date.now() - 5 * 86400_000).toISOString();
    const futureDate = new Date(Date.now() + 30 * 86400_000).toISOString();

    const expiredCircular = await call("POST", "/api/career/jobs", {
      body: {
        company_name: "Expired Legacy Corp",
        domain: "Software Engineering",
        job_title: "Expired Python Developer",
        description: "This posting has already passed its application_deadline.",
        required_skills: ["Python", "Django"],
        application_deadline: expiredDate,
      },
    });
    check("POST /api/career/jobs creates a job_circular row", () => {
      assert.equal(expiredCircular.status, 201);
      assert.ok(expiredCircular.data.job.id);
    });
    const expiredJobId = expiredCircular.data.job.id;

    const activeCircular = await call("POST", "/api/career/jobs", {
      body: {
        company_name: "SmokeTest Systems",
        domain: "Software Engineering",
        job_title: "Backend Python & Django Engineer",
        description: "Requires Python, Django, and PostgreSQL.",
        required_skills: ["Python", "Django", "PostgreSQL"],
        application_deadline: futureDate,
      },
    });
    const activeJobId = activeCircular.data.job.id;

    const jobsResponse = await call("GET", "/api/career/jobs?domain=Software%20Engineering");
    check("expired job_circular rows past application_deadline are excluded from public GET", () => {
      assert.equal(jobsResponse.status, 200);
      assert.equal(
        jobsResponse.data.jobs.some((j) => j.id === expiredJobId),
        false,
        "expired job must not appear in results",
      );
      assert.equal(
        jobsResponse.data.jobs.some((j) => j.id === activeJobId),
        true,
        "active job must appear in results",
      );
    });

    const cleanupRes = await call("DELETE", "/api/career/jobs/expired");
    check("DELETE /api/career/jobs/expired removes expired job_circular rows", () => {
      assert.equal(cleanupRes.status, 200);
      assert.ok(cleanupRes.data.deletedCount >= 1);
    });

    const expiredRemaining = await query(
      `SELECT COUNT(*) AS n FROM job_circular WHERE id = ?`,
      [expiredJobId],
    );
    check("expired job is physically deleted from job_circular table after cleanup", () => {
      assert.equal(Number(expiredRemaining[0].n), 0);
    });

    const pdfBuffer = makeMinimalPdf(
      "Candidate CV: Software Engineer experienced in Python and Django development.",
    );
    const formData = new FormData();
    formData.append(
      "resume",
      new Blob([pdfBuffer], { type: "application/pdf" }),
      "candidate-cv.pdf",
    );
    formData.append("domain", "Software Engineering");

    const uploadResponse = await fetch(`${base}/api/career/analyse-file`, {
      method: "POST",
      headers: { Authorization: `Bearer ${token}` },
      body: formData,
    });
    const uploadData = await uploadResponse.json();

    check("smoke test: PDF CV upload extracts ['Python', 'Django'] without AI", () => {
      assert.equal(uploadResponse.status, 200);
      assert.deepEqual(uploadData.extracted_skills, ["Python", "Django"]);
    });

    check("smoke test: matches against ['Python', 'Django', 'PostgreSQL'] with ~66% score and skill gap ['PostgreSQL']", () => {
      const targetJob = uploadData.jobs.find((j) => j.id === activeJobId);
      assert.ok(targetJob, "target active job must be present in matched jobs");
      assert.deepEqual(targetJob.matching_skills, ["Python", "Django"]);
      assert.deepEqual(targetJob.missing_skills, ["PostgreSQL"]);
      assert.deepEqual(targetJob.skill_gap, ["PostgreSQL"]);
      assert.equal(targetJob.match_percentage, 66);
      assert.equal(targetJob.match_score, 66.67);
      assert.equal(targetJob.match, 67);
    });

    check("smoke test: jobs are sorted by highest match score descending", () => {
      for (let i = 1; i < uploadData.jobs.length; i += 1) {
        assert.ok(
          uploadData.jobs[i - 1].match_score >= uploadData.jobs[i].match_score,
          "jobs must be sorted by match_score DESC",
        );
      }
    });

    const multiDomainPdfs = [
      {
        expectedDomain: "Finance",
        text: "Senior Financial Analyst and Accountant skilled in Financial Modeling, Accounting, Budgeting, Excel, and SQL.",
      },
      {
        expectedDomain: "Product & Design",
        text: "UI/UX Product Designer experienced in Figma, Wireframing, Prototyping, User Testing, and Design Systems.",
      },
      {
        expectedDomain: "Data & Analytics",
        text: "Data Analyst and BI Engineer experienced in Python, SQL, Pandas, Power BI, and Tableau.",
      },
      {
        expectedDomain: "Marketing",
        text: "Digital Marketing Specialist skilled in SEO, Google Analytics, Copywriting, HubSpot, and Social Media Marketing.",
      },
      {
        expectedDomain: "Cybersecurity",
        text: "Cybersecurity Operations Analyst experienced in Penetration Testing, SIEM, OWASP, and Network Security.",
      },
      {
        expectedDomain: "DevOps & Cloud",
        text: "DevOps and Cloud Engineer managing AWS, Kubernetes, Terraform, Docker, and CI/CD pipelines.",
      },
      {
        expectedDomain: "Frontend Development",
        text: "Frontend Developer experienced in React, Next.js, TypeScript, JavaScript, Tailwind CSS, HTML, and CSS.",
      },
      {
        expectedDomain: "Machine Learning",
        text: "Machine Learning Engineer experienced in Python, PyTorch, TensorFlow, Scikit-learn, Deep Learning, and NLP.",
      },
      {
        expectedDomain: "Mobile App Development",
        text: "Mobile App Developer skilled in Flutter, React Native, Kotlin, Swift, Dart, and Firebase.",
      },
      {
        expectedDomain: "QA & Software Testing",
        text: "QA Automation Engineer and SDET skilled in Selenium, Cypress, Playwright, Postman, API Testing, and JMeter.",
      },
      {
        expectedDomain: "Blockchain & Web3",
        text: "Blockchain and Web3 Developer experienced in Solidity, Ethereum, Smart Contracts, Hardhat, Web3.js, and DeFi.",
      },
      {
        expectedDomain: "Human Resources (HR)",
        text: "HR Manager skilled in Talent Acquisition, HRIS, Payroll Management, Employee Relations, and Performance Management.",
      },
      {
        expectedDomain: "Civil & Structural Engineering",
        text: "Structural Engineer experienced in AutoCAD, Revit, STAAD.Pro, Structural Analysis, ETABS, and BIM.",
      },
    ];

    for (const sample of multiDomainPdfs) {
      const sampleForm = new FormData();
      sampleForm.append(
        "resume",
        new Blob([makeMinimalPdf(sample.text)], { type: "application/pdf" }),
        "sample.pdf",
      );
      const res = await fetch(`${base}/api/career/analyse-file`, {
        method: "POST",
        headers: { Authorization: `Bearer ${token}` },
        body: sampleForm,
      });
      const body = await res.json();
      check(`PDF domain detection -> ${sample.expectedDomain}`, () => {
        assert.equal(res.status, 200);
        assert.equal(body.detected_domain, sample.expectedDomain);
        assert.ok(body.jobs.length > 0);
        assert.equal(body.jobs[0].domain, sample.expectedDomain);
        assert.ok(body.domain_skill_analysis);
        assert.equal(body.domain_skill_analysis.domain_name, sample.expectedDomain);
        assert.ok(body.domain_skill_analysis.proficiency_breakdown.High);
        assert.ok(body.domain_skill_analysis.proficiency_breakdown.Medium);
        assert.ok(body.domain_skill_analysis.proficiency_breakdown.Low);
      });
    }

    console.log("\ndomain_skill Table & Relational Workflows");
    const distinctDomainRows = await query(
      `SELECT COUNT(DISTINCT domain_name) AS total_domains, COUNT(*) AS total_skills FROM domain_skill`,
      [],
    );
    check("domain_skill table contains at least 35 distinct domains and 350+ skill rows", () => {
      assert.ok(Number(distinctDomainRows[0].total_domains) >= 35);
      assert.ok(Number(distinctDomainRows[0].total_skills) >= 350);
    });

    const domainSkillsRes = await call(
      "GET",
      "/api/career/domain-skills?domain=Frontend%20Development",
    );
    check("GET /api/career/domain-skills returns High, Medium, Low proficiency rows", () => {
      assert.equal(domainSkillsRes.status, 200);
      assert.ok(domainSkillsRes.data.domain_skills.length > 0);
      const levels = new Set(
        domainSkillsRes.data.domain_skills.map((item) => item.proficiency_level),
      );
      assert.ok(levels.has("High"), "must include High proficiency skills");
      assert.ok(levels.has("Medium"), "must include Medium proficiency skills");
      assert.ok(levels.has("Low"), "must include Low proficiency skills");
    });

    const sqlDetected = await detectDomainViaSql([
      "PyTorch",
      "TensorFlow",
      "Scikit-learn",
      "Deep Learning",
      "NLP",
    ]);
    check("Workflow 1 SQL (detectDomainViaSql) detects 'Machine Learning' from domain_skill", () => {
      assert.ok(sqlDetected.length > 0);
      assert.equal(sqlDetected[0].domain_name, "Machine Learning");
      assert.ok(sqlDetected[0].high_proficiency_matches >= 4);
    });

    const sqlGaps = await analyzeDomainSkillGapViaSql("Frontend Development", [
      "React",
      "JavaScript",
      "HTML",
      "CSS",
    ]);
    check("Workflow 2 SQL (analyzeDomainSkillGapViaSql) classifies Matched vs Missing with High/Medium/Low proficiency", () => {
      assert.ok(sqlGaps.length > 0);
      const reactRow = sqlGaps.find((r) => r.skill_name === "React");
      const tsRow = sqlGaps.find((r) => r.skill_name === "TypeScript");
      const reduxRow = sqlGaps.find((r) => r.skill_name === "Redux");
      const jestRow = sqlGaps.find((r) => r.skill_name === "Jest");
      assert.equal(reactRow.gap_status, "Matched");
      assert.equal(reactRow.proficiency_level, "High");
      assert.equal(tsRow.gap_status, "Missing");
      assert.equal(tsRow.proficiency_level, "High");
      assert.equal(reduxRow.gap_status, "Missing");
      assert.equal(reduxRow.proficiency_level, "Medium");
      assert.equal(jestRow.gap_status, "Missing");
      assert.equal(jestRow.proficiency_level, "Low");
    });

    await query(`DELETE FROM job_circular WHERE id = ?`, [activeJobId]);

    // Test accounts are removed so repeated runs do not accumulate rows.
    await query(`DELETE FROM users WHERE email LIKE 'verify_%@example.com'`);
    await query(`DELETE FROM users WHERE email LIKE 'other_%@example.com'`);

    console.log(
      `\n${passed} checks passed${process.exitCode ? " (with failures above)" : ""}`,
    );
  } finally {
    server.close();
    await closePool();
  }
};

main();
