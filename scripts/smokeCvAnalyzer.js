import assert from "node:assert/strict";
import { createRequire } from "node:module";
import {
  analyzeDomainSkillGaps,
  buildDomainSkillGaps,
  detectCandidateDomain,
  expandSkillsWithImplications,
  extractSkillsFromText,
  rankJobsAndFindSkillGaps,
} from "../modules/career/career.engine.js";
import { defaultDomainSkills, defaultJobCirculars } from "../modules/career/career.data.js";
import { toDomainSkillDocument, toDomainSkillRow } from "../modules/career/career.model.js";

/**
 * Strict smoke test for the CV analyzer (domain detection, skill extraction,
 * skill gap analysis).
 *
 *   node scripts/smokeCvAnalyzer.js          # engine + DB-backed service + PDF/DOCX
 *   node scripts/smokeCvAnalyzer.js --no-db  # engine only (no MySQL needed)
 *
 * Every CV below is a realistic multi-line resume with the noise real CVs
 * have (contact lines, education, English words that collide with skill
 * names). For each one we assert:
 *   - the detected domain,
 *   - skills that MUST be extracted,
 *   - skills that must NOT be extracted (false positives),
 *   - skill-gap invariants (no gap the candidate already covers, no gap from
 *     another domain, consistent counts).
 */

const require = createRequire(import.meta.url);
const NO_DB = process.argv.includes("--no-db");

let passed = 0;
let failed = 0;
const check = (label, fn) => {
  try {
    fn();
    passed += 1;
    console.log(`  PASS  ${label}`);
  } catch (error) {
    failed += 1;
    process.exitCode = 1;
    console.error(`  FAIL  ${label}\n        ${error.message.split("\n").join("\n        ")}`);
  }
};

const CVS = [
  {
    name: "Accountant",
    domain: "Finance",
    must: ["IFRS", "Tally", "Taxation", "Reconciliation", "Excel", "Financial Reporting"],
    mustNot: ["Express", "React"],
    text: `ANIKA RAHMAN
Senior Accountant
anika.rahman@mail.com | +880 1711 000000 | Dhaka
PROFILE
Chartered accountancy (CA-CC) with 6 years at BRAC Bank. Express delivery of month-end close.
EXPERIENCE
Accounts Officer, BRAC Bank PLC (2019-2024)
- Prepared financial statements under IFRS; bank reconciliation and general ledger maintenance
- VAT and income tax filing, budgeting and variance analysis
SKILLS
Tally ERP, MS Excel (pivot tables, VLOOKUP), QuickBooks, Accounts Payable
EDUCATION
BBA in Accounting, University of Dhaka`,
  },
  {
    name: "Digital marketer",
    domain: "Marketing",
    must: ["SEO", "Meta Ads", "Google Ads", "Google Analytics", "Email Marketing", "Canva"],
    mustNot: ["React", "Testing"],
    text: `TANVIR HASAN
Digital Marketing Executive
SUMMARY
Performance marketer who grew e-commerce revenue 3x with paid campaigns.
EXPERIENCE
Digital Marketing Executive, ShopUp (2021-Present)
- Ran Facebook Ads and Google AdWords campaigns with 4x ROAS
- On-page SEO, keyword research, GA4 reporting, Mailchimp email campaigns
- Designed creatives in Canva; managed influencer marketing
EDUCATION
BBA in Marketing, North South University`,
  },
  {
    name: "HR executive",
    domain: "Human Resources (HR)",
    must: ["Recruitment", "Payroll Management", "Performance Management", "Labor Law", "HRIS"],
    mustNot: ["Express", "Excel"],
    text: `NUSRAT JAHAN
HR Executive
EXPERIENCE
HR Executive, Pathao Ltd (2020-2024)
- End-to-end recruitment for 200+ hires; employee onboarding and induction
- Payroll processing for 600 staff using HRMS; performance appraisal cycles
- Ensured compliance with Bangladesh Labour Act
- Excel in building relationships with line managers
EDUCATION
MBA (HRM), University of Dhaka`,
  },
  {
    name: "Civil engineer",
    domain: "Civil & Structural Engineering",
    must: ["AutoCAD", "ETABS", "Quantity Surveying", "Site Supervision"],
    mustNot: ["Express", "Excel", "Testing"],
    text: `MD KARIM
Civil Engineer
EXPERIENCE
Site Engineer, Concord Group (2018-2024)
- Structural design of a 12-storey RCC building using ETABS and SAFE
- AutoCAD drawings, BOQ and cost estimation, site supervision
- Soil testing coordination; express delivery of handover documents
- Excel at leading site teams
EDUCATION
B.Sc in Civil Engineering, BUET`,
  },
  {
    name: "Registered nurse",
    domain: "Healthcare & Medical Informatics",
    must: ["Patient Care", "Electronic Health Records", "Infection Control", "BLS"],
    mustNot: ["Testing", "React"],
    text: `FARHANA AKTER
Registered Nurse
EXPERIENCE
Staff Nurse, Square Hospital ICU (2017-2024)
- Patient care for critically ill patients; medication administration
- Vital signs monitoring and documentation in EHR
- Infection control champion; COVID testing coordination
CERTIFICATIONS
BLS, ACLS
EDUCATION
B.Sc in Nursing, Dhaka Nursing College`,
  },
  {
    name: "School teacher",
    domain: "Education & Instructional Design",
    must: ["Lesson Planning", "Classroom Management", "Google Classroom"],
    mustNot: ["React", "Excel"],
    text: `KAMAL UDDIN
Senior Teacher (Mathematics)
EXPERIENCE
Teacher, Viqarunnisa Noon School (2015-2024)
- Lesson planning and classroom management for grades 8-10
- Designed student assessment and exam papers; ran classes on Google Classroom
EDUCATION
M.Sc in Mathematics, Jahangirnagar University`,
  },
  {
    name: "Pharmacist",
    domain: "Healthcare & Medical Informatics",
    must: ["Pharmacovigilance", "Dispensing"],
    mustNot: ["Testing"],
    text: `RUMANA ISLAM
Pharmacist
EXPERIENCE
Hospital Pharmacist, Evercare Hospital (2019-2024)
- Drug dispensing and counselling of patients on interactions
- Pharmacovigilance reporting; quality control of medicines inventory
EDUCATION
B.Pharm, University of Dhaka`,
  },
  {
    name: "Customer service",
    domain: "Customer Success & Support",
    must: ["Customer Service", "Call Center", "CRM"],
    mustNot: ["React", "Express"],
    text: `SHAHED ALI
Customer Service Officer
EXPERIENCE
Customer Service Officer, Grameenphone call center (2020-2024)
- Handled customer complaints and escalations; react quickly to network issues
- Logged tickets in CRM; maintained SLA and customer satisfaction scores
EDUCATION
BA in English, Jagannath University`,
  },
  {
    name: "Sales BD",
    domain: "Sales & Business Development",
    must: ["B2B Sales", "Lead Generation", "Cold Calling", "Salesforce"],
    mustNot: ["React"],
    text: `RIYAD HOSSAIN
Business Development Manager
EXPERIENCE
Business Development Manager, Augmedix (2019-2024)
- B2B sales for enterprise clients; lead generation and prospecting
- Cold calling, Salesforce CRM pipeline, contract negotiation
- Exceeded quarterly targets by 30%`,
  },
  {
    name: "Mechanical engineer",
    domain: "Mechanical Engineering",
    must: ["SolidWorks", "CNC Machining", "HVAC Design"],
    mustNot: ["Testing"],
    text: `ARIF RAHMAN
Mechanical Engineer
EXPERIENCE
Maintenance Engineer, Walton (2018-2024)
- Designed fixtures in SolidWorks; supervised CNC machining
- HVAC system maintenance; preventive maintenance planning
EDUCATION
B.Sc in Mechanical Engineering, KUET`,
  },
  {
    name: "Electrical engineer",
    domain: "Electrical & Electronics Engineering",
    must: ["PLC Programming", "SCADA", "Power Systems"],
    mustNot: ["Testing"],
    text: `SAKIB HASAN
Electrical Engineer
EXPERIENCE
Electrical Engineer, Summit Power (2018-2024)
- PLC programming with Siemens TIA Portal; SCADA monitoring
- Power systems protection, substation maintenance, induction motor testing
EDUCATION
B.Sc in EEE, RUET`,
  },
  {
    name: "Supply chain",
    domain: "Supply Chain & Logistics",
    must: ["Procurement", "Inventory Management", "Vendor Management"],
    mustNot: ["React"],
    text: `MAHMUD HASAN
Supply Chain Manager
EXPERIENCE
Supply Chain Manager, Unilever Bangladesh (2016-2024)
- Procurement and strategic sourcing; supplier management
- Inventory control and warehouse management with SAP ERP
- Coordinated import and export customs clearance`,
  },
  {
    name: "Lawyer",
    domain: "Legal & Corporate Compliance",
    must: ["Contract Drafting", "Legal Research", "Regulatory Compliance"],
    mustNot: [],
    text: `ADV. TASNIM HAQUE
Legal Counsel
EXPERIENCE
Legal Counsel, Robi Axiata (2017-2024)
- Contract drafting and contract review for vendor agreements
- Legal research, regulatory compliance with BTRC, litigation support
EDUCATION
LLB (Hons), University of Dhaka`,
  },
  {
    name: "Graphic designer",
    domain: "Graphic Design & Multimedia",
    must: ["Photoshop", "Illustrator", "Brand Identity"],
    mustNot: [],
    text: `NAFISA KHAN
Graphic Designer
EXPERIENCE
Graphic Designer, Grey Advertising (2019-2024)
- Logo design and brand identity for 30+ clients
- Adobe Photoshop, Adobe Illustrator, InDesign, typography for print design`,
  },
  {
    name: "Backend developer",
    domain: "Software Engineering",
    must: ["Node.js", "Express", "MongoDB", "PostgreSQL", "REST API", "Docker"],
    mustNot: [],
    text: `ARIF CHOWDHURY
Backend Developer
EXPERIENCE
Backend Developer, bKash (2020-2024)
- Built microservices with Node.js, Express.js and TypeScript
- MongoDB and PostgreSQL, Redis caching, RESTful APIs, JWT auth
- Docker, GitHub Actions, AWS EC2
EDUCATION
B.Sc in CSE, BUET`,
  },
  {
    name: "Frontend developer",
    domain: "Frontend Development",
    must: ["React", "TypeScript", "Next.js", "Tailwind CSS"],
    mustNot: [],
    text: `RAFI AHMED
Frontend Developer
EXPERIENCE
Frontend Developer, Shohoz (2021-2024)
- React.js, Next.js and TypeScript single-page apps
- Tailwind CSS, Redux Toolkit, Jest and React Testing Library`,
  },
  {
    name: "Data analyst",
    domain: "Data & Analytics",
    must: ["SQL", "Power BI", "Excel", "Python", "Statistics"],
    mustNot: [],
    text: `SADIA RAHMAN
Data Analyst
EXPERIENCE
Data Analyst, Daraz (2021-2024)
- SQL and Python for reporting; Power BI dashboards with DAX
- Advanced Excel, statistical analysis, A/B testing of campaigns`,
  },
  {
    name: "ML engineer",
    domain: "Machine Learning",
    must: ["PyTorch", "NLP", "Hugging Face", "Computer Vision"],
    mustNot: [],
    text: `TAHMID ISLAM
Machine Learning Engineer
EXPERIENCE
ML Engineer, Brain Station 23 (2021-2024)
- Fine-tuned LLMs with PyTorch and Hugging Face for Bangla NLP
- Computer vision with OpenCV; scikit-learn pipelines; FastAPI serving`,
  },
  {
    name: "DevOps engineer",
    domain: "DevOps & Cloud",
    must: ["AWS", "Kubernetes", "Terraform", "CI/CD", "Helm"],
    mustNot: [],
    text: `JOY DAS
DevOps Engineer
EXPERIENCE
DevOps Engineer, Pathao (2020-2024)
- AWS, Kubernetes (EKS) and Helm charts; Terraform infrastructure as code
- Jenkins and GitHub Actions CI/CD; Prometheus and Grafana monitoring; Linux, Bash`,
  },
  {
    name: "QA engineer",
    domain: "QA & Software Testing",
    must: ["Selenium", "Postman", "API Testing", "Bug Tracking"],
    mustNot: [],
    text: `MIM AKTER
SQA Engineer
EXPERIENCE
SQA Engineer, Therap BD (2020-2024)
- Manual and automation testing with Selenium WebDriver (Java)
- Postman API testing, JIRA defect tracking, regression testing, test cases`,
  },
  {
    name: "Mobile developer",
    domain: "Mobile App Development",
    must: ["Kotlin", "Android SDK", "Firebase"],
    mustNot: [],
    text: `NAYEEM
Android Developer
EXPERIENCE
Android Developer, Sheba.xyz (2021-2024)
- Kotlin, Android Studio, Jetpack Compose, Firebase, Retrofit, MVVM`,
  },
  {
    name: "Security analyst",
    domain: "Cybersecurity",
    must: ["SIEM", "Splunk", "Incident Response", "Burp Suite"],
    mustNot: [],
    text: `FAHIM
Security Analyst
EXPERIENCE
SOC Analyst, City Bank (2020-2024)
- SIEM monitoring with Splunk; incident response; threat hunting
- VAPT using Burp Suite, Nmap and Metasploit; OWASP Top 10`,
  },
  {
    name: "Network engineer",
    domain: "Network Engineering",
    must: ["Cisco", "OSPF", "BGP", "VLAN"],
    mustNot: [],
    text: `RAKIB
Network Engineer (CCNA)
EXPERIENCE
Network Engineer, Link3 Technologies ISP (2019-2024)
- Cisco and MikroTik routing and switching, OSPF, BGP, VLAN, VPN`,
  },
  {
    name: "Project manager",
    domain: "Project Management",
    must: ["PMP", "Scrum", "Stakeholder Management", "Project Management"],
    mustNot: [],
    text: `SHIRIN
Project Manager, PMP
EXPERIENCE
Project Manager, Kaz Software (2018-2024)
- Agile/Scrum delivery with Jira; stakeholder management; risk management
- Microsoft Project schedules; resource management for 3 teams`,
  },
  {
    name: "Video editor",
    domain: "Content Creation & Video Production",
    must: ["Premiere Pro", "DaVinci Resolve", "Color Grading"],
    mustNot: [],
    text: `ZAHID
Video Editor
EXPERIENCE
Video Editor, Ten Minute School (2020-2024)
- Edited lessons in Adobe Premiere Pro and DaVinci Resolve; colour grading; storyboard`,
  },
];

// CVs with no real domain evidence must NOT be forced into a domain.
const UNDETECTABLE = [
  {
    name: "Generic CV",
    text: `JOHN DOE
Hard-working and punctual. Good communication skills. Team player.
Hobbies: reading, football, travelling.`,
  },
  { name: "Empty/scanned CV", text: "   " },
];

const domainRows = defaultDomainSkills.map((item) =>
  toDomainSkillDocument(toDomainSkillRow(item)),
);
const engineJobs = defaultJobCirculars.map((job, index) => ({
  ...job,
  id: job.id || `job-${index}`,
  required_skills: job.required_skills || job.skills || [],
}));

const assertSkillSet = (cv, extracted) => {
  const lower = new Set(extracted.map((s) => s.toLowerCase()));
  const missing = cv.must.filter((s) => !lower.has(s.toLowerCase()));
  assert.deepEqual(missing, [], `missing expected skills: ${missing.join(", ")} (got: ${extracted.join(", ")})`);
  const wrong = cv.mustNot.filter((s) => lower.has(s.toLowerCase()));
  assert.deepEqual(wrong, [], `false-positive skills: ${wrong.join(", ")}`);
};

const assertGapInvariants = (domain, extracted, domainAnalysis, skillGaps, jobs) => {
  const covered = new Set(
    expandSkillsWithImplications(extracted).all.map((s) => s.toLowerCase()),
  );
  const domainSkillNames = new Set(
    domainRows
      .filter((row) => row.domain_name.toLowerCase() === domain.toLowerCase())
      .map((row) => row.skill_name.toLowerCase()),
  );
  const domainJobSkills = new Set(
    jobs
      .filter((job) => String(job.domain).toLowerCase() === domain.toLowerCase())
      .flatMap((job) => job.required_skills || job.skills || [])
      .map((s) => s.toLowerCase()),
  );

  assert.equal(domainAnalysis.domain_name, domain, "domain_skill_analysis targets wrong domain");
  assert.equal(
    domainAnalysis.matched_count + domainAnalysis.missing_count,
    domainAnalysis.total_required_skills,
    "matched + missing != total",
  );
  for (const item of domainAnalysis.missing_domain_skills) {
    assert.ok(!covered.has(item.skill_name.toLowerCase()), `"${item.skill_name}" reported missing but CV covers it`);
  }
  for (const item of domainAnalysis.matched_domain_skills) {
    assert.ok(covered.has(item.skill_name.toLowerCase()), `"${item.skill_name}" reported matched but not on CV`);
  }
  for (const gap of skillGaps) {
    const key = gap.skill.toLowerCase();
    assert.ok(!covered.has(key), `skill gap "${gap.skill}" is already covered by the CV`);
    assert.ok(
      domainSkillNames.has(key) || domainJobSkills.has(key),
      `skill gap "${gap.skill}" does not belong to ${domain}`,
    );
  }
  const keys = skillGaps.map((g) => g.skill.toLowerCase());
  assert.equal(new Set(keys).size, keys.length, "duplicate skill gaps");
};

console.log("\n[1] Engine: skill extraction, domain detection, skill gaps (in-memory data)");
for (const cv of CVS) {
  const extraSkills = [
    ...engineJobs.flatMap((job) => job.required_skills),
    ...domainRows.map((row) => row.skill_name),
  ];
  const extracted = extractSkillsFromText(cv.text, extraSkills);
  const detected = detectCandidateDomain(extracted, engineJobs, cv.text, domainRows);

  check(`${cv.name}: domain = ${cv.domain}`, () => {
    assert.equal(detected, cv.domain);
  });
  check(`${cv.name}: skills extracted, no false positives`, () => {
    assertSkillSet(cv, extracted);
  });
  check(`${cv.name}: skill gap invariants`, () => {
    const scopedJobs = rankJobsAndFindSkillGaps({
      jobs: engineJobs,
      candidateSkills: extracted,
      domain: cv.domain,
    });
    const domainAnalysis = analyzeDomainSkillGaps(extracted, cv.domain, domainRows);
    const gaps = buildDomainSkillGaps(scopedJobs, cv.domain, extracted, domainRows);
    assert.ok(domainAnalysis.total_required_skills > 0, "no benchmark rows for domain");
    assertGapInvariants(cv.domain, extracted, domainAnalysis, gaps, engineJobs);
    for (const job of scopedJobs) {
      assert.equal(job.domain, cv.domain, "domain-scoped job from another domain");
    }
  });
}

for (const cv of UNDETECTABLE) {
  check(`${cv.name}: no domain forced (was always "Software Engineering")`, () => {
    const extracted = extractSkillsFromText(cv.text, []);
    const detected = detectCandidateDomain(extracted, engineJobs, cv.text, domainRows);
    assert.equal(detected, null);
    assert.deepEqual(buildDomainSkillGaps(engineJobs, null, extracted, domainRows), []);
  });
}

check("implied skills: PostgreSQL ⇒ SQL, Django ⇒ Python, Next.js ⇒ React", () => {
  const { all, inferred } = expandSkillsWithImplications(["PostgreSQL", "Django", "Next.js"]);
  for (const skill of ["SQL", "Python", "React", "JavaScript"]) {
    assert.ok(all.includes(skill), `${skill} not inferred`);
    assert.ok(inferred.includes(skill));
  }
  const match = rankJobsAndFindSkillGaps({
    jobs: [{ id: "x", domain: "Data & Analytics", required_skills: ["SQL", "Python"] }],
    candidateSkills: ["PostgreSQL", "Django"],
  })[0];
  assert.equal(match.match_score, 100);
  assert.deepEqual(match.missing_skills, []);
});

check("ambiguous words: Express/React/Excel/Swift/Unity only count in the right context", () => {
  const noise =
    "Express delivery. React quickly to customers. Excel in teamwork. SWIFT transfers. Unity in the team. Lab flask handling.";
  const extracted = extractSkillsFromText(noise, []);
  for (const skill of ["Express", "React", "Excel", "Swift", "Unity", "Flask"]) {
    assert.ok(!extracted.includes(skill), `${skill} wrongly extracted from plain English`);
  }
  const tech = extractSkillsFromText(
    "Node.js with Express. React and Redux on the web frontend. Swift and SwiftUI for iOS in Xcode. Unity game engine in C#. Flask REST API in Python. MS Excel.",
    [],
  );
  for (const skill of ["Express", "React", "Swift", "Unity", "Flask", "Excel"]) {
    assert.ok(tech.includes(skill), `${skill} not extracted in technical context`);
  }
});

check("ALL-CAPS resume headings & skill blocks extract React/Express/Angular/Swift/Rust/iOS/Unity", () => {
  const allCaps = `ARIF RAHMAN
FULL STACK SOFTWARE ENGINEER
SKILLS: REACT, EXPRESS, NODE.JS, TYPESCRIPT, ANGULAR, SWIFT, RUST, IOS, UNITY, EXCEL, PYTHON, DOCKER, GIT`;
  const extracted = extractSkillsFromText(allCaps, []);
  for (const skill of ["React", "Express", "Node.js", "TypeScript", "Angular", "Swift", "Rust", "iOS Development", "Unity", "Excel"]) {
    assert.ok(extracted.includes(skill), `${skill} missed in ALL-CAPS resume (got: ${extracted.join(", ")})`);
  }
});

check("short skills C/Go/R/JS/TS extract in tech lists and reject plain-English false positives", () => {
  const noise =
    "John R. Smith and Jane C. Doe work in R&D. Grade C on Cisco IOS. Go to market strategy for TS/SCI compliance.";
  const falsePos = extractSkillsFromText(noise, []);
  for (const skill of ["C", "Go", "R", "JavaScript", "TypeScript", "iOS Development"]) {
    assert.ok(!falsePos.includes(skill), `${skill} wrongly extracted from noise: ${falsePos.join(", ")}`);
  }

  const dev = extractSkillsFromText(
    "Backend & Systems Developer\nSKILLS: Go, C, C++, C#, ASP.NET, JS, TS, Docker, Kubernetes, PostgreSQL, Linux, Git",
    [],
  );
  for (const skill of ["Go", "C", "C++", "C#", ".NET", "JavaScript", "TypeScript"]) {
    assert.ok(dev.includes(skill), `${skill} missed on systems dev CV (got: ${dev.join(", ")})`);
  }
  assert.equal(detectCandidateDomain(dev, engineJobs, "Backend & Systems Developer\nSKILLS: Go, C, C++, C#, ASP.NET, JS, TS, Docker, Kubernetes, PostgreSQL, Linux, Git", domainRows), "Software Engineering");

  const analyst = extractSkillsFromText(
    "Data Analyst\nSKILLS: SQL, Excel, Power BI, Tableau, Python, Pandas, R, Data Visualization, Statistics",
    [],
  );
  assert.ok(analyst.includes("R"), `R missed on Data Analyst CV (got: ${analyst.join(", ")})`);

  const pyReact = extractSkillsFromText(
    "Software Engineer\nSKILLS: Python, Django, React, PostgreSQL, Docker, AWS, Git",
    [],
  );
  assert.ok(pyReact.includes("React"), `React missed on Python+Django+React CV (got: ${pyReact.join(", ")})`);
});

check("stack-aware readiness excludes competing backend stacks once candidate matches a stack", () => {
  const mernSkills = ["JavaScript", "React", "Node.js", "Express", "MongoDB", "REST API", "Git"];
  const analysis = analyzeDomainSkillGaps(mernSkills, "Software Engineering", domainRows);
  const scopedJobs = rankJobsAndFindSkillGaps({
    jobs: engineJobs,
    candidateSkills: mernSkills,
    domain: "Software Engineering",
  });
  const gaps = buildDomainSkillGaps(scopedJobs, "Software Engineering", mernSkills, domainRows);

  assert.ok(analysis.domain_readiness_score >= 45, `expected realistic MERN readiness >= 45%, got ${analysis.domain_readiness_score}%`);
  assertGapInvariants("Software Engineering", mernSkills, analysis, gaps, engineJobs);

  const gapNames = new Set(gaps.map((g) => g.skill));
  for (const competing of ["Python", "Django", "Java", "Spring Boot", "C#", ".NET", "PHP", "Laravel", "Go"]) {
    assert.ok(!gapNames.has(competing), `competing stack "${competing}" should not appear in MERN skill gaps`);
  }
  assert.ok(gapNames.has("PostgreSQL"), "universal core skill PostgreSQL should still appear in MERN gaps");
});

const makeMultiLinePdf = (text) => {
  const esc = (line) => line.replace(/[\\()]/g, (c) => `\\${c}`);
  const lines = text.split("\n");
  const content = [
    "BT /F1 11 Tf 14 TL 50 760 Td",
    ...lines.map((line, i) => `${i === 0 ? "" : "T* "}(${esc(line)}) Tj`),
    "ET",
  ].join("\n");
  const objs = [
    "1 0 obj\n<< /Type /Catalog /Pages 2 0 R >>\nendobj\n",
    "2 0 obj\n<< /Type /Pages /Kids [3 0 R] /Count 1 >>\nendobj\n",
    "3 0 obj\n<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Contents 4 0 R /Resources << /Font << /F1 5 0 R >> >> >>\nendobj\n",
    `4 0 obj\n<< /Length ${Buffer.byteLength(content)} >>\nstream\n${content}\nendstream\nendobj\n`,
    "5 0 obj\n<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>\nendobj\n",
  ];
  let pdf = "%PDF-1.4\n";
  const offsets = [];
  for (const obj of objs) {
    offsets.push(Buffer.byteLength(pdf));
    pdf += obj;
  }
  const xrefPos = Buffer.byteLength(pdf);
  pdf += `xref\n0 ${objs.length + 1}\n0000000000 65535 f \n`;
  for (const off of offsets) pdf += `${String(off).padStart(10, "0")} 00000 n \n`;
  pdf += `trailer\n<< /Size ${objs.length + 1} /Root 1 0 R >>\nstartxref\n${xrefPos}\n%%EOF`;
  return Buffer.from(pdf, "latin1");
};

const makeDocx = async (text) => {
  const JSZip = require("jszip");
  const zip = new JSZip();
  const escXml = (s) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
  const paragraphs = text
    .split("\n")
    .map((line) => `<w:p><w:r><w:t xml:space="preserve">${escXml(line)}</w:t></w:r></w:p>`)
    .join("");
  zip.file(
    "[Content_Types].xml",
    '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/></Types>',
  );
  zip.file(
    "_rels/.rels",
    '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="word/document.xml"/></Relationships>',
  );
  zip.file(
    "word/document.xml",
    `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"><w:body>${paragraphs}</w:body></w:document>`,
  );
  return zip.generateAsync({ type: "nodebuffer" });
};

const runServiceChecks = async () => {
  const service = await import("../modules/career/career.service.js");
  const { closePool } = await import("../db/pool.js");
  const { loadDomainSkills, loadJobs } = await import("../modules/career/career.provider.js");

  try {
    const [dbJobs] = await Promise.all([loadJobs({ domain: "" }), loadDomainSkills({ domain: "" })]);

    console.log("\n[2] Service (real MySQL domain_skill + job_circular): analyseResume()");
    for (const cv of CVS) {
      const result = await service.analyseResume({ summary: cv.text });
      check(`${cv.name}: API detected_domain = ${cv.domain}`, () => {
        assert.equal(result.detected_domain, cv.domain);
        assert.equal(result.selected_domain, cv.domain);
        assertSkillSet(cv, result.extracted_skills);
        assertGapInvariants(cv.domain, result.extracted_skills, result.domain_skill_analysis, result.skill_gaps, dbJobs);
        for (const job of result.domain_jobs) assert.equal(job.domain, cv.domain);
        assert.ok(["High", "Medium", "Low"].includes(result.domain_confidence.level));
      });
    }

    for (const cv of UNDETECTABLE.filter((item) => item.text.trim())) {
      const result = await service.analyseResume({ summary: cv.text });
      check(`${cv.name}: API returns detected_domain = null and no gaps`, () => {
        assert.equal(result.detected_domain, null);
        assert.equal(result.selected_domain, null);
        assert.deepEqual(result.skill_gaps, []);
        assert.equal(result.domain_confidence.level, "None");
      });
    }

    const manual = await service.analyseResume({ summary: UNDETECTABLE[0].text }, { domain: "Marketing" });
    check("manual target domain overrides detection and produces Marketing gaps", () => {
      assert.equal(manual.selected_domain, "Marketing");
      assert.ok(manual.skill_gaps.length > 0);
      assert.equal(manual.domain_skill_analysis.domain_name, "Marketing");
    });

    const structured = await service.analyseResume({
      title: "My CV",
      personalInfo: { role: "HR Executive", about: "People-first HR professional" },
      skills: "Recruitment, Payroll, HRIS, Excel",
      experiences: [{ role: "HR Executive", company: "Acme", summary: "Talent acquisition and onboarding" }],
      education: [{ degree: "MBA in HRM", school: "University of Dhaka" }],
    });
    check("saved (JSON) resume: HR role detected from personalInfo + skills", () => {
      assert.equal(structured.detected_domain, "Human Resources (HR)");
      assert.ok(structured.extracted_skills.includes("Payroll Management"));
    });

    console.log("\n[3] File pipeline: multi-line PDF and DOCX parsing → analysis");
    const fileCases = CVS.filter((cv) =>
      ["Accountant", "Registered nurse", "Civil engineer", "Backend developer", "Digital marketer", "School teacher"].includes(cv.name),
    );
    for (const cv of fileCases) {
      const pdf = await service.analysePdf({ buffer: makeMultiLinePdf(cv.text), originalname: "cv.pdf" });
      check(`PDF ${cv.name}: domain = ${cv.domain}`, () => {
        assert.equal(pdf.source, "pdf");
        assert.equal(pdf.detected_domain, cv.domain);
        assertSkillSet(cv, pdf.extracted_skills);
      });
      const docx = await service.analyseDocx({ buffer: await makeDocx(cv.text), originalname: "cv.docx" });
      check(`DOCX ${cv.name}: domain = ${cv.domain}`, () => {
        assert.equal(docx.source, "docx");
        assert.equal(docx.detected_domain, cv.domain);
        assertSkillSet(cv, docx.extracted_skills);
      });
    }
  } finally {
    await closePool();
  }
};

if (!NO_DB) {
  try {
    await runServiceChecks();
  } catch (error) {
    failed += 1;
    process.exitCode = 1;
    console.error(`\n  FAIL  service/DB checks crashed: ${error.message}`);
  }
}

console.log(`\n${passed} passed, ${failed} failed`);
