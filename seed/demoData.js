/**
 * Single source of truth for API demo data.
 *
 * Both consumers read from here, so they can never drift apart:
 *   - seed/seedDemo.js                  writes this data into MySQL
 *   - scripts/generateBrunoCollection.js bakes it into the Bruno collection
 *                                        (environment variables + request bodies)
 *
 * Change a value here, then run:
 *   npm run seed:demo && npm run bruno:generate
 */

export const DEMO_USER = Object.freeze({
  name: "Demo User",
  email: "demo@resumepilot.dev",
  password: "Demo@12345",
});

/**
 * Demo ADMIN account (role = admin) for the Bruno "06 Admin" folder.
 * The SUPER admin is never seeded: it comes from SUPER_ADMIN_EMAIL via
 * `npm run create:super-admin`.
 */
export const DEMO_ADMIN = Object.freeze({
  name: "Demo Admin",
  email: "demo-admin@resumepilot.dev",
  password: "Admin@12345",
});

/** Fixed id so the Bruno environment can address the seeded resume directly. */
export const DEMO_RESUME_ID = "de300000-0000-4000-8000-000000000001";

export const DEMO_TEMPLATE_ID = "china-tech-002";

export const DEMO_DOMAIN = "Software Engineering";

/** Domain-skill row used by the upsert request (exists in career.data.js). */
export const DEMO_DOMAIN_SKILL = Object.freeze({
  domain_name: "Software Engineering",
  skill_name: "Node.js",
  proficiency_level: "High",
  is_core: true,
});

/** Body for POST /api/career/jobs. The deadline is filled in at request time. */
export const DEMO_JOB = Object.freeze({
  company_name: "ResumePilot Demo Corp",
  domain: "Software Engineering",
  job_title: "Node.js Backend Engineer (Demo)",
  description:
    "Demo job circular created from the Bruno collection. Build REST APIs with Node.js, Express and MySQL.",
  required_skills: ["Node.js", "Express", "MySQL", "REST API"],
  location: "Dhaka",
  work_mode: "Hybrid",
});

export const DEMO_RESUME = Object.freeze({
  templateId: DEMO_TEMPLATE_ID,
  title: "Demo - Backend Engineer Resume",
  personalInfo: {
    fullname: "Demo User",
    email: "demo@resumepilot.dev",
    phone: "+880 1700-000000",
    location: "Dhaka, Bangladesh",
    website: "https://github.com/demo-user",
    role: "Backend Engineer",
    about:
      "Backend engineer with 4 years of experience building REST APIs and data-heavy services.",
  },
  summary:
    "Backend engineer focused on Node.js, Express, Python and Django. Experienced with MySQL, PostgreSQL, Redis, Docker and AWS. Comfortable owning services end to end, from schema design to CI/CD.",
  skills: "Node.js, Express, Python, Django, MySQL, PostgreSQL, Redis, Docker, AWS, REST API, Git",
  experiences: [
    {
      company: "TechNova Solutions",
      role: "Backend Engineer",
      duration: "2022 - Present",
      summary:
        "Built and scaled REST APIs with Node.js and Express on MySQL. Introduced Redis caching and Docker-based deployments on AWS.",
    },
    {
      company: "Northstar Labs",
      role: "Junior Software Engineer",
      duration: "2020 - 2022",
      summary: "Developed Django services backed by PostgreSQL and wrote automated tests.",
    },
  ],
  education: [
    {
      school: "University of Dhaka",
      degree: "BSc in Computer Science and Engineering",
      duration: "2016 - 2020",
    },
  ],
  projects: [
    {
      title: "ResumePilot",
      tech: "Node.js, Express, MySQL, React",
      details: "Resume builder with templates, career analysis and job matching.",
    },
  ],
  certifications: [
    { name: "AWS Certified Developer - Associate", issuer: "Amazon Web Services", year: "2023" },
  ],
  languages: [
    { name: "English", level: "Fluent" },
    { name: "Bengali", level: "Native" },
  ],
  customSections: [
    { title: "Open Source", details: "Contributor to several Express middleware packages." },
  ],
});

/** Plain-text resume used to generate the demo PDF/DOCX upload files. */
export const demoResumeText = () => {
  const r = DEMO_RESUME;
  return [
    r.personalInfo.fullname,
    `${r.personalInfo.role} | ${r.personalInfo.email} | ${r.personalInfo.location}`,
    "",
    "SUMMARY",
    r.summary,
    "",
    "SKILLS",
    r.skills,
    "",
    "EXPERIENCE",
    ...r.experiences.flatMap((e) => [`${e.role} - ${e.company} (${e.duration})`, e.summary]),
    "",
    "EDUCATION",
    ...r.education.map((e) => `${e.degree} - ${e.school} (${e.duration})`),
    "",
    "PROJECTS",
    ...r.projects.map((p) => `${p.title} (${p.tech}): ${p.details}`),
  ];
};
