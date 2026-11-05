const daysFromNow = (days) => {
  const date = new Date(Date.now() + days * 24 * 60 * 60 * 1000);
  date.setUTCHours(23, 59, 59, 0);
  return date;
};

export const defaultJobCirculars = [
  // --- Software Engineering ---
  {
    id: "11111111-1111-4111-8111-111111111101",
    company_name: "TechNova Solutions",
    domain: "Software Engineering",
    job_title: "Backend Python Engineer",
    description:
      "Design, build, and scale high-throughput backend services and RESTful APIs using Python, Django, and PostgreSQL.",
    required_skills: ["Python", "Django", "PostgreSQL"],
    location: "Dhaka",
    work_mode: "Hybrid",
    application_deadline: daysFromNow(45),
  },
  {
    id: "11111111-1111-4111-8111-111111111102",
    company_name: "Northstar Labs",
    domain: "Software Engineering",
    job_title: "Frontend Engineer (React & Next.js)",
    description:
      "Build responsive, accessible web applications using React, Next.js, TypeScript, Tailwind CSS, and automated testing.",
    required_skills: ["React", "TypeScript", "Next.js", "Tailwind CSS", "Testing"],
    location: "Dhaka",
    work_mode: "Hybrid",
    application_deadline: daysFromNow(30),
  },
  {
    id: "11111111-1111-4111-8111-111111111103",
    company_name: "Vertex Digital",
    domain: "Software Engineering",
    job_title: "Full-Stack JavaScript Developer",
    description:
      "Deliver end-to-end product features across Node.js, Express, React, MySQL, and containerized Docker deployments.",
    required_skills: ["Node.js", "Express", "React", "MySQL", "Docker"],
    location: "Dhaka",
    work_mode: "On-site",
    application_deadline: daysFromNow(60),
  },
  {
    id: "11111111-1111-4111-8111-111111111104",
    company_name: "CloudBridge Enterprise",
    domain: "Software Engineering",
    job_title: "Senior Java Backend Engineer",
    description:
      "Architect distributed enterprise microservices with Java, Spring Boot, PostgreSQL, Redis, and Docker.",
    required_skills: ["Java", "Spring Boot", "PostgreSQL", "Redis", "Docker"],
    location: "Remote",
    work_mode: "Remote",
    application_deadline: daysFromNow(50),
  },
  {
    id: "11111111-1111-4111-8111-111111111111",
    company_name: "Pathao Digital",
    domain: "Software Engineering",
    job_title: "Go & Microservices Engineer",
    description:
      "Build real-time dispatch and payment microservices using Go, PostgreSQL, Redis, Docker, and Kubernetes.",
    required_skills: ["Go", "PostgreSQL", "Redis", "Docker", "Microservices"],
    location: "Dhaka",
    work_mode: "Hybrid",
    application_deadline: daysFromNow(38),
  },
  {
    id: "11111111-1111-4111-8111-111111111112",
    company_name: "FinEdge Systems",
    domain: "Software Engineering",
    job_title: ".NET Core Enterprise Developer",
    description:
      "Develop high-reliability banking APIs and core portals using C#, .NET, SQL, REST API, and Git.",
    required_skills: ["C#", ".NET", "SQL", "REST API", "Git"],
    location: "Dhaka",
    work_mode: "On-site",
    application_deadline: daysFromNow(42),
  },
  {
    id: "11111111-1111-4111-8111-111111111113",
    company_name: "WebCraft Bangladesh",
    domain: "Software Engineering",
    job_title: "Laravel & Vue.js Engineer",
    description:
      "Create modern SaaS platforms and e-commerce backends with PHP, Laravel, Vue.js, MySQL, and REST APIs.",
    required_skills: ["PHP", "Laravel", "Vue.js", "MySQL", "REST API"],
    location: "Dhaka",
    work_mode: "Hybrid",
    application_deadline: daysFromNow(33),
  },
  {
    id: "11111111-1111-4111-8111-111111111114",
    company_name: "HyperScale API Labs",
    domain: "Software Engineering",
    job_title: "Python FastAPI & GraphQL Engineer",
    description:
      "Build low-latency asynchronous data services using Python, FastAPI, GraphQL, MongoDB, and Docker.",
    required_skills: ["Python", "FastAPI", "GraphQL", "MongoDB", "Docker"],
    location: "Remote",
    work_mode: "Remote",
    application_deadline: daysFromNow(48),
  },

  // --- Data & Analytics ---
  {
    id: "11111111-1111-4111-8111-111111111105",
    company_name: "InsightGrid Analytics",
    domain: "Data & Analytics",
    job_title: "Data Analyst & BI Engineer",
    description:
      "Transform business datasets into executive dashboards and predictive insights using Python, SQL, Pandas, Power BI, and PostgreSQL.",
    required_skills: ["Python", "SQL", "Pandas", "Power BI", "PostgreSQL"],
    location: "Remote",
    work_mode: "Remote",
    application_deadline: daysFromNow(40),
  },
  {
    id: "11111111-1111-4111-8111-111111111106",
    company_name: "DeepPulse Systems",
    domain: "Data & Analytics",
    job_title: "Machine Learning Engineer",
    description:
      "Develop and deploy production ML pipelines with Python, PyTorch, Scikit-learn, SQL, and Docker.",
    required_skills: ["Python", "PyTorch", "Scikit-learn", "SQL", "Docker"],
    location: "Remote",
    work_mode: "Remote",
    application_deadline: daysFromNow(55),
  },
  {
    id: "11111111-1111-4111-8111-111111111115",
    company_name: "QuantMetrics Lab",
    domain: "Data & Analytics",
    job_title: "Data Engineer (Spark & Airflow)",
    description:
      "Design scalable ETL pipelines and cloud data warehouses using Python, SQL, Apache Spark, Airflow, and Data Warehouse modeling.",
    required_skills: ["Python", "SQL", "Apache Spark", "Airflow", "ETL", "Data Warehouse"],
    location: "Dhaka",
    work_mode: "Hybrid",
    application_deadline: daysFromNow(52),
  },
  {
    id: "11111111-1111-4111-8111-111111111116",
    company_name: "StrataVision BI",
    domain: "Data & Analytics",
    job_title: "Business Intelligence Specialist",
    description:
      "Partner with leadership teams to build interactive Tableau and Power BI reporting suites backed by SQL and Excel.",
    required_skills: ["SQL", "Tableau", "Power BI", "Excel", "Statistics"],
    location: "Dhaka",
    work_mode: "On-site",
    application_deadline: daysFromNow(28),
  },

  // --- DevOps & Cloud ---
  {
    id: "11111111-1111-4111-8111-111111111107",
    company_name: "SkyScale Infrastructure",
    domain: "DevOps & Cloud",
    job_title: "Cloud & DevOps Engineer",
    description:
      "Automate cloud infrastructure, CI/CD pipelines, and Kubernetes clusters across AWS using Terraform and Linux.",
    required_skills: ["AWS", "Docker", "Kubernetes", "Terraform", "CI/CD", "Linux"],
    location: "Remote",
    work_mode: "Remote",
    application_deadline: daysFromNow(35),
  },
  {
    id: "11111111-1111-4111-8111-111111111117",
    company_name: "OrbitCloud Ops",
    domain: "DevOps & Cloud",
    job_title: "Site Reliability Engineer (SRE)",
    description:
      "Maintain 99.99% production uptime with Kubernetes, Prometheus, Grafana, GitHub Actions, Nginx, and Linux.",
    required_skills: ["Kubernetes", "Prometheus", "Grafana", "GitHub Actions", "Nginx", "Linux"],
    location: "Remote",
    work_mode: "Remote",
    application_deadline: daysFromNow(44),
  },
  {
    id: "11111111-1111-4111-8111-111111111118",
    company_name: "Nexus Cloud Platforms",
    domain: "DevOps & Cloud",
    job_title: "Platform Automation Engineer",
    description:
      "Manage multi-cloud deployments across Azure and GCP with Ansible, Terraform, Docker, and Jenkins CI/CD.",
    required_skills: ["Azure", "GCP", "Ansible", "Terraform", "Docker", "Jenkins"],
    location: "Dhaka",
    work_mode: "Hybrid",
    application_deadline: daysFromNow(37),
  },

  // --- Product & Design ---
  {
    id: "11111111-1111-4111-8111-111111111108",
    company_name: "BrightWorks Studio",
    domain: "Product & Design",
    job_title: "Product Designer (UI/UX)",
    description:
      "Lead user research, wireframing, interactive prototyping, and scalable design systems in Figma.",
    required_skills: ["Figma", "UX Research", "Design Systems", "Prototyping"],
    location: "Remote",
    work_mode: "Remote",
    application_deadline: daysFromNow(25),
  },
  {
    id: "11111111-1111-4111-8111-111111111119",
    company_name: "PixelCraft UX",
    domain: "Product & Design",
    job_title: "Senior UX Researcher & Strategist",
    description:
      "Conduct usability testing, wireframing, and product discovery sprints in collaboration with engineering teams.",
    required_skills: ["UX Research", "User Testing", "Wireframing", "Figma", "Product Strategy"],
    location: "Dhaka",
    work_mode: "Hybrid",
    application_deadline: daysFromNow(36),
  },
  {
    id: "11111111-1111-4111-8111-111111111120",
    company_name: "NovaProduct Venture",
    domain: "Product & Design",
    job_title: "Technical Product Manager",
    description:
      "Drive product roadmap execution, Agile Scrum ceremonies, Jira backlog prioritization, and UX alignment.",
    required_skills: ["Product Strategy", "Agile", "Scrum", "Jira", "UX Research"],
    location: "Dhaka",
    work_mode: "On-site",
    application_deadline: daysFromNow(46),
  },

  // --- Cybersecurity ---
  {
    id: "11111111-1111-4111-8111-111111111109",
    company_name: "ShieldNet Cyber",
    domain: "Cybersecurity",
    job_title: "Security Operations Engineer",
    description:
      "Conduct vulnerability assessments, penetration testing, SIEM monitoring, and OWASP compliance reviews.",
    required_skills: ["Network Security", "SIEM", "Penetration Testing", "OWASP", "Linux"],
    location: "Dhaka",
    work_mode: "Hybrid",
    application_deadline: daysFromNow(40),
  },
  {
    id: "11111111-1111-4111-8111-111111111121",
    company_name: "Sentinel InfoSec",
    domain: "Cybersecurity",
    job_title: "Application Security & IAM Specialist",
    description:
      "Harden cloud identity architecture, incident response playbooks, cryptography standards, and ISO 27001 controls.",
    required_skills: ["IAM", "Incident Response", "Cryptography", "OWASP", "ISO 27001"],
    location: "Remote",
    work_mode: "Remote",
    application_deadline: daysFromNow(49),
  },

  // --- Finance ---
  {
    id: "11111111-1111-4111-8111-111111111110",
    company_name: "Apex Capital Partners",
    domain: "Finance",
    job_title: "Financial Risk Analyst",
    description:
      "Build quantitative financial models, portfolio valuations, and SQL-backed risk reports.",
    required_skills: ["Financial Modeling", "Excel", "SQL", "Risk Analysis", "Valuation"],
    location: "Dhaka",
    work_mode: "On-site",
    application_deadline: daysFromNow(45),
  },
  {
    id: "11111111-1111-4111-8111-111111111122",
    company_name: "Meridian Corporate Advisory",
    domain: "Finance",
    job_title: "Corporate Finance & FP&A Associate",
    description:
      "Lead annual budgeting, rolling forecasts, ERP reporting in SAP, and internal auditing workflows.",
    required_skills: ["Corporate Finance", "Budgeting", "Forecasting", "Excel", "SAP", "Auditing"],
    location: "Dhaka",
    work_mode: "Hybrid",
    application_deadline: daysFromNow(39),
  },

  // --- Marketing ---
  {
    id: "11111111-1111-4111-8111-111111111123",
    company_name: "GrowthPulse Media",
    domain: "Marketing",
    job_title: "Digital Growth & SEO Specialist",
    description:
      "Scale organic and paid acquisition funnels using SEO, SEM, Google Analytics, Conversion Optimization, and Content Strategy.",
    required_skills: ["SEO", "SEM", "Google Analytics", "Conversion Optimization", "Content Strategy"],
    location: "Remote",
    work_mode: "Remote",
    application_deadline: daysFromNow(32),
  },
  {
    id: "11111111-1111-4111-8111-111111111124",
    company_name: "BrandSphere Digital",
    domain: "Marketing",
    job_title: "CRM & Lifecycle Marketing Manager",
    description:
      "Execute automated email campaigns, HubSpot CRM segmentation, copywriting, and social media growth programs.",
    required_skills: ["CRM", "HubSpot", "Email Marketing", "Copywriting", "Social Media Marketing"],
    location: "Dhaka",
    work_mode: "Hybrid",
    application_deadline: daysFromNow(41),
  },
];

export const careerJobs = defaultJobCirculars.map((job) => ({
  id: job.id,
  company_name: job.company_name,
  company: job.company_name,
  domain: job.domain,
  job_title: job.job_title,
  title: job.job_title,
  description: job.description,
  required_skills: job.required_skills,
  skills: job.required_skills,
  location: `${job.location} · ${job.work_mode}`,
  city: job.location,
  work_mode: job.work_mode,
  workMode: job.work_mode,
  application_deadline: job.application_deadline,
  applicationDeadline: job.application_deadline,
  source: "ResumePilot DB",
  match: 0,
  match_score: 0,
  matching_skills: [],
  missing_skills: job.required_skills,
  posted: `Apply by ${job.application_deadline.toISOString().slice(0, 10)}`,
}));

export const careerSkillGaps = [
  {
    skill: "PostgreSQL",
    priority: "High",
    progress: 0,
    reason: "Frequently required in backend and data engineering circulars.",
  },
  {
    skill: "TypeScript",
    priority: "High",
    progress: 0,
    reason: "Appears frequently in modern frontend and full-stack roles.",
  },
  {
    skill: "Docker",
    priority: "Medium",
    progress: 0,
    reason: "Standard containerization requirement across engineering teams.",
  },
];
