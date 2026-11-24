import { createRequire } from "node:module";
import { defaultDomainSkills } from "./career.data.js";
import { PROFICIENCY_WEIGHTS } from "./career.model.js";

const require = createRequire(import.meta.url);
const skillsDictionary = require("./skillsDictionary.json");

export const normalise = (value) => String(value || "").trim().toLowerCase();

const escapeRegex = (str) => str.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

/**
 * Builds a regex that matches a skill phrase as a whole token in lowercase text,
 * correctly handling punctuation in skill names such as "C#", "C++", ".NET",
 * "Next.js", "Node.js", and "CI/CD", while preventing false substring matches
 * (e.g. "Java" inside "JavaScript", or "SQL" inside "PostgreSQL").
 */
const buildSkillRegex = (phrase) => {
  const lower = normalise(phrase);

  // Special guard for ambiguous short words in English resumes (paired with SKILL_GUARDS):
  if (lower === "c") {
    return /(?<![a-z0-9.#+\-/])c(?![a-z0-9+#.])/i;
  }
  if (lower === "go") {
    return /(?<![a-z0-9])(?:golang|go\s+lang|go)(?![a-z0-9+#])/i;
  }
  if (lower === "r") {
    return /(?<![a-z0-9.&/])(?:r\s+programming|rstudio|r\s+studio|r)(?![a-z0-9+#.&/])/i;
  }
  if (lower === "testing") {
    // Do not match "user testing", "usability testing", "penetration testing", or "a/b testing" as Software Engineering "Testing"
    return /(?<!user\s)(?<!usability\s)(?<!penetration\s)(?<!a\/b\s)(?<!hypothesis\s)(?<!covid\s)(?<!lab\s)(?<!laboratory\s)(?<!blood\s)(?<!material\s)(?<!soil\s)(?<![a-z0-9])testing(?![a-z0-9+#])/i;
  }

  const escaped = escapeRegex(lower).replace(/\s+/g, "\\s+");
  return new RegExp(`(?<![a-z0-9])${escaped}(?![a-z0-9+#])`, "i");
};

/**
 * Context guards for skill names that are also ordinary English words or
 * collide with other professions ("Express delivery", "react to complaints",
 * "Excel in teamwork", "SWIFT transfer", "unity in the team", "lab flask").
 *
 * - `pattern` runs on the ORIGINAL-case text and must match (supports both
 *   Title Case and ALL-CAPS resume headings/skill blocks while rejecting
 *   lowercase plain-English verbs).
 * - `context` (optional) must also appear somewhere in the CV for the skill to
 *   count — e.g. "Express" only counts on a CV that also mentions Node/JS.
 * Explicit aliases (expressjs, reactjs, unity3d, ...) bypass these guards.
 */
const WEB_CONTEXT =
  /node|javascript|typescript|\bjs\b|\bts\b|mern|mean stack|mongo|npm|front-?end|back-?end|full-?stack|html|css|web\s+(?:app|service|dev|site|portal|ui)|jsx|redux|next\.?js|vite|api|django|flask|fastapi|spring|laravel|postgres|mysql|docker|software\s+(?:engineer|developer)/i;
const SKILL_GUARDS = {
  c: {
    pattern: new RegExp(
      [
        "(?<![A-Za-z0-9.#+\\-/])(?:C|c)\\s+programming(?![A-Za-z0-9])",
        "(?<![A-Za-z0-9.#+\\-/])(?:C|c)\\s+language(?![A-Za-z0-9])",
        "(?<![A-Za-z0-9.#+\\-/])C\\s*[,/|]\\s*C\\+\\+",
        "C\\+\\+\\s*[,/|]\\s*C(?![A-Za-z0-9+#.\\-])",
        "(?<![A-Za-z0-9.#+\\-/])C(?=\\s*[,/|]\\s*(?:C\\+\\+|Java|Python|Go|Golang|Rust|JavaScript|TypeScript|Assembly|Linux|Embedded|SQL|PHP|C#)\\b)",
        "(?:C\\+\\+|Java|Python|Go|Golang|Rust|JavaScript|TypeScript|C#)\\s*[,/|]\\s*C(?![A-Za-z0-9+#.\\-])",
      ].join("|"),
    ),
    context:
      /c\+\+|java|python|golang|linux|embedded|data structures|algorithm|computer science|cse|software|developer|engineer|compiler|systems/i,
  },
  go: {
    pattern: new RegExp(
      [
        "(?<![A-Za-z0-9])(?:Golang|golang|GOLANG|Go\\s+lang|GO\\s+LANG)(?![A-Za-z0-9])",
        "(?<![A-Za-z0-9])(?:Go|GO)(?=\\s*[,/|;)]|\\s+(?:microservices|backend|developer|engineer|programming|routines|goroutines)\\b)(?!\\s+(?:to|live|through|beyond|from|with|for|on|in|at|up|down|out|into|market)\\b)",
        "(?:Python|Java|Rust|C\\+\\+|C#|Node\\.js|TypeScript|JavaScript|Docker|Kubernetes|PostgreSQL|Redis|Linux|Skills\\s*:)\\s*[,/|;&\\n]?\\s*(?:Go|GO)(?![A-Za-z0-9])",
        "(?:in|using|with)\\s+Go(?=\\s+(?:and|,|\\.|;|\\n|$))",
      ].join("|"),
    ),
    context:
      /golang|kubernetes|docker|microservices|backend|back-?end|systems|postgresql|redis|linux|api|grpc|software\s+(?:engineer|developer)|c\+\+|rust|python|node\.?js|typescript/i,
  },
  r: {
    pattern: new RegExp(
      [
        "(?<![A-Za-z0-9])(?:R\\s+programming|RStudio|R\\s+Studio)(?![A-Za-z0-9])",
        "(?:Python|SQL|Pandas|Tableau|Power\\s+BI|SPSS|SAS|MATLAB|Stata|Bioconductor|Genomics|Statistics|Excel)\\s*[,/|;&]\\s*R(?![A-Za-z0-9+#.&/])",
        "(?<![A-Za-z0-9.&/])R(?=\\s*[,/|;&]\\s*(?:Python|SQL|Pandas|Tableau|Power\\s+BI|SPSS|SAS|MATLAB|Stata|Data\\s+Visualization|Statistics|Machine\\s+Learning|Bioconductor|Genomics)\\b)",
      ].join("|"),
    ),
    context:
      /python|sql|pandas|statistics|statistical|data\s+(?:analy|scien|visual)|power\s+bi|tableau|spss|rstudio|bioconductor|genomics|bioinformatics|machine\s+learning/i,
  },
  js: {
    pattern: /(?<![A-Za-z0-9.])(?:JS|js)(?![A-Za-z0-9])/,
    context: WEB_CONTEXT,
  },
  ts: {
    pattern: /(?<![A-Za-z0-9.])TS(?![A-Za-z0-9/])/,
    context:
      /javascript|\bjs\b|node|react|angular|vue|next\.?js|express|nest|front-?end|back-?end|full-?stack|web|docker|postgres|developer|engineer/i,
  },
  express: {
    pattern:
      /(?<![A-Za-z0-9])(?:Express|EXPRESS)(?:\.?js|JS)?(?![A-Za-z0-9])(?!\s+(?:delivery|entry|courier|mail|lane|interest|consent)\b)/,
    context: /node|javascript|typescript|\bjs\b|\bts\b|mern|mean stack|mongo|npm|back-?end|full-?stack|react|web\s+app/i,
  },
  react: {
    pattern:
      /(?<![A-Za-z0-9])(?:React|REACT)(?:\.?js|JS)?(?![A-Za-z0-9])(?!\s+(?:to|quickly|promptly|swiftly|fast|positively)\b)/,
    context: WEB_CONTEXT,
  },
  angular: {
    pattern: /(?<![A-Za-z0-9])(?:Angular|ANGULAR)(?:JS|\.js)?(?![A-Za-z0-9])/,
    context: WEB_CONTEXT,
  },
  excel: {
    pattern: new RegExp(
      [
        "(?<![A-Za-z0-9])Excel(?![A-Za-z0-9])(?!\\s+(?:in|at|as|with|under|through|on)\\b)",
        "(?<![a-z0-9])(?:ms|microsoft|advanced|basic)\\s+excel(?![a-z0-9])",
        "(?<![a-z0-9])excel(?=\\s*[,/|;&]\\s*(?:ms\\s+)?(?:word|power\\s?point|access|outlook|google\\s+sheets))",
        "(?<![a-z0-9])(?:word|power\\s?point|access|outlook)\\s*[,/|;&]\\s*excel(?![a-z0-9])",
      ].join("|"),
      "i",
    ),
    caseSensitive: false,
    // The first alternative is case-sensitive in spirit: lowercase "excel" as a verb is rejected below.
    reject: /(?<![A-Za-z])excel(?:s|led|ling)?\s+(?:in|at|as|with|under|through|on)\b/,
  },
  swift: {
    pattern:
      /(?<![A-Za-z0-9])(?:Swift|SWIFT)(?:UI)?(?![A-Za-z0-9])(?!\s+(?:transfer|transfers|code|bic|payment|payments|wire)\b)/,
    context: /ios|xcode|apple|swiftui|cocoa|objective-c|iphone|mobile\s+app/i,
  },
  unity: {
    pattern:
      /(?<![A-Za-z0-9])(?:Unity|UNITY)(?:3D)?(?![A-Za-z0-9])(?!\s+(?:in|of|among|with|for|across|between)\b)/,
    context:
      /game|unreal|c#|c\+\+|3d|vr\b|ar\b|gameplay|engine|blender|shader|opengl|xcode|ios|swift|kotlin|typescript|software\s+engineer/i,
  },
  helm: { pattern: /(?<![A-Za-z0-9])Helm(?![A-Za-z0-9])/i, context: /kubernetes|k8s|chart/i },
  flask: { pattern: /(?<![A-Za-z0-9])Flask(?![A-Za-z0-9])/i, context: /python|django|fastapi|rest|api|back-?end/i },
  bash: { pattern: /(?<![A-Za-z0-9])Bash(?![A-Za-z0-9])/i, context: /linux|shell|unix|script|terminal|devops/i },
  dart: { pattern: /(?<![A-Za-z0-9])Dart(?![A-Za-z0-9])/i, context: /flutter|mobile|android|programming/i },
  rust: {
    pattern: /(?<![A-Za-z0-9])(?:Rust|RUST)(?![A-Za-z0-9])/,
    context: /programming|cargo|wasm|developer|engineer|c\+\+|golang|solidity|systems|backend|docker|git/i,
  },
  markdown: { pattern: /(?<![A-Za-z0-9])Markdown(?![A-Za-z0-9])/i, context: /git|documentation|readme|technical writ|api|docs/i },
  sem: { pattern: /(?<![A-Za-z0-9])SEM(?![A-Za-z0-9])/, context: /marketing|ads|ppc|seo|google|campaign/i },
  sap: { pattern: /(?<![A-Za-z0-9])SAP(?![A-Za-z0-9])/ },
  soc: { pattern: /(?<![A-Za-z0-9])SOC(?![A-Za-z0-9])(?!\s*2)/ },
  iam: { pattern: /(?<![A-Za-z0-9])IAM(?![A-Za-z0-9])/ },
  bim: { pattern: /(?<![A-Za-z0-9])BIM(?![A-Za-z0-9])/ },
  postman: { pattern: /(?<![A-Za-z0-9])Postman(?![A-Za-z0-9])/i, context: /api|rest|test|http|endpoint/i },
  selenium: { pattern: /(?<![A-Za-z0-9])Selenium(?![A-Za-z0-9])/i, context: /test|automation|webdriver|qa|java|python|browser/i },
  testing: {
    pattern: /testing/i,
    context: /software|unit test|automat|jest|cypress|selenium|playwright|test case|\bs?qa\b|\bapi\b|bug|software developer|web developer|front-?end|back-?end|react|javascript|python|\bjava\b/i,
  },
  accounting: { pattern: /(?<![A-Za-z0-9])accounting(?![A-Za-z0-9])(?!\s+for\b)/i },
  onboarding: { pattern: /(?<!user\s)(?<!customer\s)(?<!client\s)(?<!app\s)(?<![A-Za-z0-9])onboarding(?![A-Za-z0-9])/i },
  "computer vision": { pattern: /computer\s+vision/i },
  ios: {
    pattern: /(?<![A-Za-z0-9])(?:iOS|IOS)(?![A-Za-z0-9])/,
    reject: /cisco\s+ios/i,
  },
  ccna: { pattern: /(?<![A-Za-z0-9])CCNA(?![A-Za-z0-9])/i },
  nursing: { pattern: /(?<![A-Za-z0-9])nursing(?![A-Za-z0-9])/i },
};

const passesGuard = (lowerSkill, originalText) => {
  const guard = SKILL_GUARDS[lowerSkill];
  if (!guard) return true;
  if (!guard.pattern.test(originalText)) return false;
  if (guard.reject) {
    // Strip verb usages ("excel in", "excelled at") then require a real match.
    const stripped = originalText.replace(new RegExp(guard.reject.source, "gi"), " ");
    if (!guard.pattern.test(stripped)) return false;
  }
  if (guard.context && !guard.context.test(originalText)) return false;
  return true;
};

/**
 * Flattens the master dictionary + any additional skills from DB job circulars
 * into a deduplicated map of lowercase -> canonical skill name.
 */
export const getMasterSkillsMap = (extraSkills = []) => {
  const canonicalMap = new Map();

  for (const domainSkills of Object.values(skillsDictionary.domains || {})) {
    for (const skill of domainSkills) {
      const key = normalise(skill);
      if (key && !canonicalMap.has(key)) {
        canonicalMap.set(key, skill);
      }
    }
  }

  for (const skill of extraSkills) {
    const clean = String(skill || "").trim();
    const key = normalise(clean);
    if (key && !canonicalMap.has(key)) {
      canonicalMap.set(key, clean);
    }
  }

  return canonicalMap;
};

/**
 * Non-AI Dictionary-Based Keyword Extraction.
 *
 * Matches the CV text against the master skill dictionary (and aliases) to
 * build the candidate's `extracted_skills` array. Ambiguous English words are
 * validated against case and surrounding context to avoid false positives.
 */
export const extractSkillsFromText = (rawText = "", extraSkills = []) => {
  const originalText = String(rawText || "");
  const text = originalText.toLowerCase();
  if (!text.trim()) return [];

  const canonicalMap = getMasterSkillsMap(extraSkills);
  const matchedByPosition = new Map();

  for (const [lowerSkill, canonicalSkill] of canonicalMap.entries()) {
    const regex = buildSkillRegex(lowerSkill);
    const match = regex.exec(text);
    if (match && passesGuard(lowerSkill, originalText)) {
      matchedByPosition.set(canonicalSkill, match.index);
    }
  }

  for (const [alias, canonicalSkill] of Object.entries(skillsDictionary.aliases || {})) {
    const regex = buildSkillRegex(alias);
    const match = regex.exec(text);
    if (!match) continue;
    if (!passesGuard(normalise(alias), originalText)) continue;
    const previous = matchedByPosition.get(canonicalSkill);
    if (previous === undefined || match.index < previous) {
      matchedByPosition.set(canonicalSkill, match.index);
    }
  }

  return [...matchedByPosition.entries()]
    .sort((a, b) => a[1] - b[1])
    .map(([skill]) => skill);
};

/**
 * Skills that are logically implied by a more specific skill on the CV.
 * Someone who lists "PostgreSQL" knows SQL; "Django" implies Python; etc.
 * Used so job matching / skill gaps don't report a gap the candidate clearly
 * covers.
 */
const SKILL_IMPLICATIONS = {
  PostgreSQL: ["SQL"],
  MySQL: ["SQL"],
  "SQL Server": ["SQL"],
  "Oracle DB": ["SQL"],
  "PL/SQL": ["SQL"],
  BigQuery: ["SQL"],
  Snowflake: ["SQL"],
  Django: ["Python"],
  Flask: ["Python"],
  FastAPI: ["Python"],
  Pandas: ["Python"],
  NumPy: ["Python"],
  PyTorch: ["Python", "Deep Learning", "Machine Learning"],
  TensorFlow: ["Python", "Deep Learning", "Machine Learning"],
  Keras: ["Python", "Deep Learning", "Machine Learning"],
  "Scikit-learn": ["Python", "Machine Learning"],
  "Deep Learning": ["Machine Learning"],
  Biopython: ["Python"],
  "Spring Boot": ["Java"],
  Express: ["Node.js", "JavaScript"],
  NestJS: ["Node.js", "TypeScript", "JavaScript"],
  "Node.js": ["JavaScript"],
  TypeScript: ["JavaScript"],
  "Next.js": ["React", "JavaScript"],
  React: ["JavaScript"],
  "Vue.js": ["JavaScript"],
  Angular: ["TypeScript", "JavaScript"],
  Redux: ["React", "JavaScript"],
  "React Native": ["React", "JavaScript"],
  "Tailwind CSS": ["CSS"],
  SASS: ["CSS"],
  Bootstrap: ["CSS"],
  Laravel: ["PHP"],
  Flutter: ["Dart"],
  "Kali Linux": ["Linux"],
  Ubuntu: ["Linux"],
  "GitHub Actions": ["CI/CD", "Git"],
  "GitLab CI": ["CI/CD", "Git"],
  Jenkins: ["CI/CD"],
  ArgoCD: ["CI/CD", "Kubernetes"],
  Helm: ["Kubernetes"],
  "AWS EC2": ["AWS"],
  "Docker Compose": ["Docker"],
  Jest: ["Testing"],
  Cypress: ["Testing"],
  Playwright: ["Testing"],
  Selenium: ["Testing"],
  "Penetration Testing": ["Ethical Hacking"],
  Hardhat: ["Ethereum", "Smart Contracts"],
  "Ethers.js": ["Ethereum"],
  "Web3.js": ["Ethereum"],
  Solidity: ["Smart Contracts", "Ethereum"],
  "Lean Six Sigma": ["Process Improvement"],
  Kaizen: ["Process Improvement"],
  "Power BI": ["Data Analysis"],
  Tableau: ["Data Analysis"],
  ETABS: ["Structural Analysis"],
  "STAAD.Pro": ["Structural Analysis"],
  SAP2000: ["Structural Analysis"],
  "Civil 3D": ["AutoCAD"],
  "AutoCAD Mechanical": ["AutoCAD", "CAD/CAM"],
  Recruitment: ["Talent Acquisition"],
  "Key Account Management": ["Account Management"],
  "Customer Service": ["Technical Support"],
  "Microsoft 365": ["Office 365"],
  "Office 365": ["Microsoft 365"],
  ESP32: ["Microcontrollers"],
  STM32: ["Microcontrollers", "Embedded C"],
  Arduino: ["Microcontrollers"],
  FreeRTOS: ["RTOS"],
  CCNA: ["Cisco", "Routing & Switching", "TCP/IP"],
  "Accounts Payable": ["Accounting"],
  "Accounts Receivable": ["Accounting"],
  "General Ledger": ["Accounting", "Bookkeeping"],
  Tally: ["Bookkeeping", "Accounting"],
  QuickBooks: ["Bookkeeping", "Accounting"],
  "Lesson Planning": ["Curriculum Design"],
  "Google Classroom": ["LMS Administration", "E-Learning"],
  Moodle: ["LMS Administration"],
};

const IMPLICATION_LOOKUP = new Map(
  Object.entries(SKILL_IMPLICATIONS).map(([skill, implied]) => [normalise(skill), implied]),
);

/**
 * Expands explicit CV skills with the skills they logically imply.
 * Returns { all, inferred } where `inferred` excludes anything stated
 * explicitly.
 */
export const expandSkillsWithImplications = (skills = []) => {
  const seen = new Map();
  for (const skill of skills) {
    const key = normalise(skill);
    if (key && !seen.has(key)) seen.set(key, String(skill).trim());
  }
  const explicitKeys = new Set(seen.keys());
  const queue = [...seen.keys()];
  while (queue.length > 0) {
    const key = queue.shift();
    for (const implied of IMPLICATION_LOOKUP.get(key) || []) {
      const impliedKey = normalise(implied);
      if (!seen.has(impliedKey)) {
        seen.set(impliedKey, implied);
        queue.push(impliedKey);
      }
    }
  }
  const all = [...seen.values()];
  const inferred = [...seen.entries()]
    .filter(([key]) => !explicitKeys.has(key))
    .map(([, value]) => value);
  return { all, inferred };
};

const expandedSkillSet = (skills = []) =>
  new Set(expandSkillsWithImplications(skills).all.map(normalise).filter(Boolean));

/**
 * Strict Set Theory Job Match & Skill Gap Calculation (No AI).
 *
 * - Intersection: Candidate Skills ∩ Job Required Skills = Matching Skills
 * - Score: (Count of Matching Skills / Count of Job Required Skills) * 100
 * - Skill Gap (Difference): Job Required Skills - Candidate Skills = Missing Skills
 *
 * Candidate skills are expanded with logically implied skills first
 * (e.g. PostgreSQL ⇒ SQL), so a job is not reported as missing "SQL" for a
 * candidate who lists PostgreSQL.
 */
export const computeJobMatch = (candidateSkills = [], job = {}) => {
  const requiredSkills = Array.isArray(job.required_skills)
    ? job.required_skills
    : Array.isArray(job.skills)
      ? job.skills
      : [];

  const candidateSet = expandedSkillSet(candidateSkills);

  const matchingSkills = requiredSkills.filter((skill) =>
    candidateSet.has(normalise(skill)),
  );
  const missingSkills = requiredSkills.filter(
    (skill) => !candidateSet.has(normalise(skill)),
  );

  const rawScore =
    requiredSkills.length > 0
      ? (matchingSkills.length / requiredSkills.length) * 100
      : 0;

  const matchScore = Number(rawScore.toFixed(2));
  const matchRounded = Math.round(rawScore);
  const matchFloored = Math.floor(rawScore);

  return {
    ...job,
    required_skills: requiredSkills,
    skills: requiredSkills,
    matching_skills: matchingSkills,
    matchingSkills,
    missing_skills: missingSkills,
    missingSkills,
    skill_gap: missingSkills,
    skillGap: missingSkills,
    match_score: matchScore,
    matchScore,
    match_percentage: matchFloored,
    match: matchRounded,
  };
};

// Precompute how many domains each skill appears in across both `domain_skill`
// and `skillsDictionary` so domain-unique skills (e.g. Figma, Pandas, Terraform,
// OWASP, Accounting, SEO, Django, PyTorch, Next.js) carry high specificity weight
// while cross-domain skills (e.g. Python, SQL, Docker) do not bias toward one domain.
const buildSkillDomainFrequency = (domainSkillRows = defaultDomainSkills) => {
  const domainsBySkill = new Map();

  for (const [domain, skills] of Object.entries(skillsDictionary.domains || {})) {
    for (const skill of skills) {
      const key = normalise(skill);
      if (!key) continue;
      if (!domainsBySkill.has(key)) domainsBySkill.set(key, new Set());
      domainsBySkill.get(key).add(normalise(domain));
    }
  }

  for (const row of domainSkillRows) {
    const key = normalise(row.skill_name ?? row.skill);
    const domain = normalise(row.domain_name ?? row.domain);
    if (!key || !domain) continue;
    if (!domainsBySkill.has(key)) domainsBySkill.set(key, new Set());
    domainsBySkill.get(key).add(domain);
  }

  const freq = new Map();
  for (const [key, domainSet] of domainsBySkill.entries()) {
    freq.set(key, domainSet.size);
  }
  return freq;
};

const DEFAULT_SKILL_DOMAIN_FREQ = buildSkillDomainFrequency(defaultDomainSkills);

// Minimum evidence required before we claim a domain. Below this the CV is
// reported as "not detected" instead of silently defaulting to one domain.
export const MIN_DOMAIN_SCORE = 3.5;

const KEYWORD_BASE_SCORE = 4;
const KEYWORD_HEADLINE_BONUS = 8;
const KEYWORD_REPEAT_BONUS = 1;
const KEYWORD_REPEAT_CAP = 3;

const CONTACT_NOISE_LINE =
  /^(?:contact(?:\s+info(?:rmation)?)?|curriculum\s+vitae|resume|cv|personal\s+(?:info(?:rmation)?|details)|phone|mobile|email|address|location|links?|social|portfolio|website)\s*:?$/i;
const PURE_CONTACT_VALUE =
  /^(?:[\w.+-]+@[\w.-]+\.[a-z]{2,}|(?:\+?\d[\d\s\-().]{6,})|(?:https?:\/\/|www\.|linkedin\.com\/|github\.com\/)\S+)(?:\s*[|,•·/]\s*(?:[\w.+-]+@[\w.-]+\.[a-z]{2,}|(?:\+?\d[\d\s\-().]{6,})|(?:https?:\/\/|www\.|linkedin\.com\/|github\.com\/)\S+|[A-Za-z\s,]{2,24}))*$/i;

/**
 * The headline of a CV (name, current title, first summary line) is the
 * strongest signal of what the candidate does. We skip pure contact/label lines
 * (common at the top of 2-column PDF extractions) and take the first meaningful
 * lines (max ~550 chars) as the headline zone.
 */
const extractHeadline = (rawText = "") => {
  const lines = String(rawText)
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter((line) => line && !CONTACT_NOISE_LINE.test(line) && !PURE_CONTACT_VALUE.test(line));
  if (lines.length >= 3) {
    return lines.slice(0, 8).join(" \n ").slice(0, 550).toLowerCase();
  }
  // Single-line text (e.g. JSON resumes joined with spaces): first ~350 chars.
  return String(rawText).slice(0, 350).toLowerCase();
};

const keywordRegexCache = new Map();
const keywordRegex = (keyword) => {
  const key = normalise(keyword);
  if (!keywordRegexCache.has(key)) {
    keywordRegexCache.set(
      key,
      new RegExp(
        `(?<![a-z0-9])${escapeRegex(key).replace(/\s+/g, "\\s+")}(?![a-z0-9])`,
        "gi",
      ),
    );
  }
  const regex = keywordRegexCache.get(key);
  regex.lastIndex = 0;
  return regex;
};

/**
 * WORKFLOW 1: Domain Detection using `domain_skill` proficiency weights & specificity.
 *
 * Ranks all job domains by combining:
 *  1. Role / title keywords in the CV (headline hits weigh most),
 *  2. Skills matched against `domain_skill` (proficiency weight × core boost ×
 *     specificity — a skill unique to one domain counts far more than a
 *     cross-domain one like Python or Excel),
 *  3. Extra dictionary-only skills for the domain (low weight),
 *  4. Best single job-circular match ratio in the domain.
 */
export const rankDomainsBySkillMatch = (
  extractedSkills = [],
  jobs = [],
  rawText = "",
  domainSkillRows = defaultDomainSkills,
) => {
  const activeDomainSkills =
    Array.isArray(domainSkillRows) && domainSkillRows.length > 0
      ? domainSkillRows
      : defaultDomainSkills;

  const candidateSet = new Set(extractedSkills.map(normalise).filter(Boolean));
  const lowerText = String(rawText || "").toLowerCase();
  const headline = extractHeadline(rawText);
  const skillFreq =
    activeDomainSkills === defaultDomainSkills
      ? DEFAULT_SKILL_DOMAIN_FREQ
      : buildSkillDomainFrequency(activeDomainSkills);

  // Group `domain_skill` rows by domain_name (these are the gap benchmarks)
  const rowsByDomain = new Map();
  for (const row of activeDomainSkills) {
    const domain = row.domain_name ?? row.domain;
    if (!domain) continue;
    if (!rowsByDomain.has(domain)) rowsByDomain.set(domain, []);
    rowsByDomain.get(domain).push({ ...row, benchmark: true });
  }

  // Merge dictionary skills for every domain. Dictionary-only skills are
  // evidence for detection but are not counted as benchmark requirements.
  for (const [domain, skills] of Object.entries(skillsDictionary.domains || {})) {
    if (!rowsByDomain.has(domain)) rowsByDomain.set(domain, []);
    const rows = rowsByDomain.get(domain);
    const known = new Set(rows.map((r) => normalise(r.skill_name ?? r.skill)));
    for (const skill of skills) {
      if (known.has(normalise(skill))) continue;
      rows.push({
        domain_name: domain,
        skill_name: skill,
        proficiency_level: "Low",
        weight: 1.5,
        is_core: false,
        benchmark: false,
      });
    }
  }

  // Best single-job match ratio per domain
  const bestJobRatioByDomain = new Map();
  for (const job of jobs) {
    if (!job?.domain) continue;
    const required = job.required_skills || job.skills || [];
    if (required.length === 0) continue;
    const matchedCount = required.filter((s) => candidateSet.has(normalise(s))).length;
    if (matchedCount > 0) {
      const ratio = matchedCount / required.length;
      const prevBest = bestJobRatioByDomain.get(job.domain) || 0;
      if (ratio > prevBest) {
        bestJobRatioByDomain.set(job.domain, ratio);
      }
    }
  }

  const domainKeywordsObj = skillsDictionary.domainKeywords || {};
  const rankings = [];

  for (const [domain, rows] of rowsByDomain.entries()) {
    let skillScore = 0;
    let keywordScore = 0;
    let weightedProficiencyScore = 0;
    let totalDomainWeight = 0;
    let highMatches = 0;
    const matchedSkills = [];
    const matchedKeywords = [];

    for (const row of rows) {
      const skillName = row.skill_name ?? row.skill;
      const key = normalise(skillName);
      const level = row.proficiency_level ?? row.proficiencyLevel ?? "Medium";
      const weight = Number(row.weight ?? PROFICIENCY_WEIGHTS[level] ?? 2);
      const isCore = Boolean(row.is_core ?? row.isCore ?? level === "High");
      if (row.benchmark) totalDomainWeight += weight;

      if (candidateSet.has(key)) {
        matchedSkills.push({
          skill_name: skillName,
          proficiency_level: level,
          weight,
        });
        if (row.benchmark) {
          weightedProficiencyScore += weight;
          if (level === "High") highMatches += 1;
        }

        const domainCount = skillFreq.get(key) || 1;
        const specificityMultiplier = domainCount === 1 ? 1.8 : 1 / domainCount;
        const coreBoost = isCore ? 1.35 : 1.0;
        skillScore += weight * coreBoost * specificityMultiplier;
      }
    }

    // Role / title / domain context keywords in raw CV text
    if (lowerText) {
      const keywords = [...new Set((domainKeywordsObj[domain] || []).map(normalise))];
      for (const kw of keywords) {
        if (!kw) continue;
        const occurrences = (lowerText.match(keywordRegex(kw)) || []).length;
        if (occurrences === 0) continue;
        let points = KEYWORD_BASE_SCORE;
        points += Math.min(occurrences - 1, KEYWORD_REPEAT_CAP) * KEYWORD_REPEAT_BONUS;
        if (keywordRegex(kw).test(headline)) points += KEYWORD_HEADLINE_BONUS;
        keywordScore += points;
        matchedKeywords.push(kw);
      }
    }

    let score = skillScore + keywordScore;

    // Best single-job circular match ratio in this domain
    const bestRatio = bestJobRatioByDomain.get(domain) || 0;
    if (bestRatio > 0) {
      score += bestRatio * 4.0;
    }

    const coveragePct =
      totalDomainWeight > 0
        ? Number(((weightedProficiencyScore / totalDomainWeight) * 100).toFixed(2))
        : 0;

    if (score > 0) {
      rankings.push({
        domain_name: domain,
        score: Number(score.toFixed(2)),
        skill_score: Number(skillScore.toFixed(2)),
        keyword_score: Number(keywordScore.toFixed(2)),
        matched_skill_count: matchedSkills.length,
        weighted_proficiency_score: weightedProficiencyScore,
        high_proficiency_matches: highMatches,
        domain_coverage_pct: coveragePct,
        matched_skills: matchedSkills,
        matched_keywords: matchedKeywords,
      });
    }
  }

  rankings.sort((a, b) => {
    if (b.score !== a.score) return b.score - a.score;
    if (b.high_proficiency_matches !== a.high_proficiency_matches) {
      return b.high_proficiency_matches - a.high_proficiency_matches;
    }
    return b.domain_coverage_pct - a.domain_coverage_pct;
  });

  return rankings;
};

/**
 * Confidence of the top-ranked domain, based on absolute evidence and the
 * margin over the runner-up.
 */
export const domainConfidence = (rankings = []) => {
  const top = rankings[0];
  if (!top || top.score < MIN_DOMAIN_SCORE) {
    return { level: "None", score: 0, margin: 0 };
  }
  const second = rankings[1]?.score || 0;
  const margin = (top.score - second) / top.score;
  let level = "Low";
  if (top.score >= 15 && margin >= 0.35) level = "High";
  else if (top.score >= 7 && margin >= 0.15) level = "Medium";
  return {
    level,
    score: Number(Math.min(100, (top.score / (top.score + second)) * 100).toFixed(1)),
    margin: Number(margin.toFixed(2)),
  };
};

/**
 * Deterministically infers the candidate's primary domain using `domain_skill`.
 * Returns `null` when the CV holds too little evidence for any domain — the
 * caller must NOT silently substitute a default domain.
 */
export const detectCandidateDomain = (
  extractedSkills = [],
  jobs = [],
  rawText = "",
  domainSkillRows = defaultDomainSkills,
) => {
  const rankings = rankDomainsBySkillMatch(
    extractedSkills,
    jobs,
    rawText,
    domainSkillRows,
  );
  if (rankings.length === 0 || rankings[0].score < MIN_DOMAIN_SCORE) {
    return null;
  }
  return rankings[0].domain_name;
};

const LEVEL_ORDER = { High: 0, Medium: 1, Low: 2 };
const PROGRESS_BY_LEVEL = { High: 20, Medium: 50, Low: 75 };

/**
 * Mutually competing technology tracks within broad multi-stack domains.
 *
 * Each domain maps to one or more track groups; each track group is a list of
 * alternative ecosystems (e.g. Node.js/Express vs Python/Django vs Java/Spring).
 * Once a candidate demonstrates proficiency in >= 1 track of a group, competing
 * unmatched tracks are excluded from readiness penalties and skill-gap noise
 * while universal domain skills (e.g. REST API, SQL, Git, System Design) and
 * missing skills within the candidate's own track remain required.
 *
 * When a candidate matches 0 tracks in a group (e.g. blank CV or career
 * switcher), nothing is excluded so full domain benchmarks remain visible.
 */
const FRONTEND_FRAMEWORK_TRACKS = [
  ["react", "next.js", "redux"],
  ["vue.js"],
  ["angular"],
];

const DOMAIN_STACK_TRACKS = {
  "software engineering": [
    [
      ["python", "django", "fastapi", "flask"],
      ["node.js", "express", "nestjs"],
      ["java", "spring boot"],
      ["c#", ".net"],
      ["php", "laravel"],
      ["go"],
      ["ruby on rails"],
    ],
    FRONTEND_FRAMEWORK_TRACKS,
  ],
  "frontend development": [FRONTEND_FRAMEWORK_TRACKS],
  "devops & cloud": [
    [["aws", "aws ec2"], ["azure"], ["gcp"]],
    [["github actions"], ["jenkins"], ["gitlab ci"]],
  ],
  "mobile app development": [
    [
      ["flutter", "dart"],
      ["react native"],
      ["kotlin", "android sdk", "gradle", "jetpack compose"],
      ["swift", "ios development", "xcode", "swiftui"],
    ],
  ],
  "game development": [
    [
      ["unity", "c#"],
      ["unreal engine", "c++"],
    ],
  ],
  "data & analytics": [[["power bi"], ["tableau"]]],
  "qa & software testing": [
    [["selenium", "testng"], ["cypress"], ["playwright"]],
  ],
  "machine learning": [[["pytorch"], ["tensorflow", "keras"]]],
};

const getExcludedCompetingSkills = (targetDomain, candidateSet) => {
  const groups = DOMAIN_STACK_TRACKS[normalise(targetDomain)];
  if (!groups || !candidateSet || candidateSet.size === 0) {
    return new Set();
  }

  const excluded = new Set();
  for (const trackGroup of groups) {
    const matchedTracks = trackGroup.filter((track) =>
      track.some((skill) => candidateSet.has(skill)),
    );
    if (matchedTracks.length === 0) continue;

    const matchedSkillKeys = new Set(matchedTracks.flat());
    for (const track of trackGroup) {
      if (matchedTracks.includes(track)) continue;
      for (const skill of track) {
        if (!matchedSkillKeys.has(skill) && !candidateSet.has(skill)) {
          excluded.add(skill);
        }
      }
    }
  }
  return excluded;
};

/**
 * WORKFLOW 2: Domain Skill Gap Analysis against `domain_skill`.
 *
 * Compares the skills found in the user's CV against the required skills and
 * their proficiency levels (`High`, `Medium`, `Low`) in the `domain_skill`
 * table for the target domain to identify what skills the user has matched
 * vs. what skills they are missing or need to improve.
 */
export const analyzeDomainSkillGaps = (
  candidateSkills = [],
  targetDomain = null,
  domainSkillRows = defaultDomainSkills,
) => {
  const activeDomainSkills =
    Array.isArray(domainSkillRows) && domainSkillRows.length > 0
      ? domainSkillRows
      : defaultDomainSkills;

  const explicitSet = new Set(candidateSkills.map(normalise).filter(Boolean));
  const candidateSet = expandedSkillSet(candidateSkills);
  const cleanDomain = normalise(targetDomain);

  const allDomainRows = activeDomainSkills
    .filter((row) => normalise(row.domain_name ?? row.domain) === cleanDomain)
    .sort((a, b) => {
      const levelA = a.proficiency_level ?? a.proficiencyLevel ?? "Medium";
      const levelB = b.proficiency_level ?? b.proficiencyLevel ?? "Medium";
      if ((LEVEL_ORDER[levelA] ?? 1) !== (LEVEL_ORDER[levelB] ?? 1)) {
        return (LEVEL_ORDER[levelA] ?? 1) - (LEVEL_ORDER[levelB] ?? 1);
      }
      return String(a.skill_name ?? a.skill).localeCompare(
        String(b.skill_name ?? b.skill),
      );
    });

  const excludedCompeting = getExcludedCompetingSkills(targetDomain, candidateSet);
  const skippedAlternativeSkills = [];
  const filteredRows = allDomainRows.filter((row) => {
    const skillName = row.skill_name ?? row.skill;
    if (excludedCompeting.has(normalise(skillName))) {
      skippedAlternativeSkills.push(skillName);
      return false;
    }
    return true;
  });
  const domainRows = filteredRows.length > 0 ? filteredRows : allDomainRows;

  const matchedDomainSkills = [];
  const missingDomainSkills = [];
  const breakdown = {
    High: { total: 0, matched: 0, missing: 0, matched_skills: [], missing_skills: [] },
    Medium: { total: 0, matched: 0, missing: 0, matched_skills: [], missing_skills: [] },
    Low: { total: 0, matched: 0, missing: 0, matched_skills: [], missing_skills: [] },
  };

  let totalWeight = 0;
  let matchedWeight = 0;

  for (const row of domainRows) {
    const skillName = row.skill_name ?? row.skill;
    const level = row.proficiency_level ?? row.proficiencyLevel ?? "Medium";
    const weight = Number(row.weight ?? PROFICIENCY_WEIGHTS[level] ?? 2);
    const isCore = Boolean(row.is_core ?? row.isCore ?? level === "High");
    const bucket = breakdown[level] || breakdown.Medium;

    bucket.total += 1;
    totalWeight += weight;

    if (candidateSet.has(normalise(skillName))) {
      bucket.matched += 1;
      bucket.matched_skills.push(skillName);
      matchedWeight += weight;
      matchedDomainSkills.push({
        skill_name: skillName,
        skill: skillName,
        domain_name: row.domain_name ?? row.domain ?? targetDomain,
        proficiency_level: level,
        weight,
        is_core: isCore,
        status: "Matched",
        inferred: !explicitSet.has(normalise(skillName)),
      });
    } else {
      bucket.missing += 1;
      bucket.missing_skills.push(skillName);
      const recommendation =
        level === "High"
          ? `Critical gap — High proficiency required for core ${targetDomain} roles.`
          : level === "Medium"
            ? `Moderate gap — Medium proficiency recommended to strengthen ${targetDomain} competency.`
            : `Foundational / bonus gap — Low proficiency required as a supporting skill in ${targetDomain}.`;

      missingDomainSkills.push({
        skill_name: skillName,
        skill: skillName,
        domain_name: row.domain_name ?? row.domain ?? targetDomain,
        proficiency_level: level,
        priority: level,
        weight,
        is_core: isCore,
        status: "Missing",
        recommendation,
      });
    }
  }

  const readinessScore =
    totalWeight > 0 ? Number(((matchedWeight / totalWeight) * 100).toFixed(2)) : 0;

  return {
    domain_name: targetDomain,
    total_required_skills: domainRows.length,
    matched_count: matchedDomainSkills.length,
    missing_count: missingDomainSkills.length,
    domain_readiness_score: readinessScore,
    matched_domain_skills: matchedDomainSkills,
    missing_domain_skills: missingDomainSkills,
    skipped_alternative_skills: skippedAlternativeSkills,
    proficiency_breakdown: breakdown,
  };
};

/**
 * Combines `domain_skill` proficiency levels (`High`, `Medium`, `Low`) with
 * active `job_circular` demand counts to produce prioritized skill gaps.
 */
export const buildDomainSkillGaps = (
  matchedJobs = [],
  targetDomain = "All",
  candidateSkills = [],
  domainSkillRows = defaultDomainSkills,
) => {
  const activeDomainSkills =
    Array.isArray(domainSkillRows) && domainSkillRows.length > 0
      ? domainSkillRows
      : defaultDomainSkills;

  // No target domain (CV domain could not be detected) → no domain benchmark to
  // compare against. Returning another domain's gaps would be misleading.
  if (!targetDomain) return [];

  const candidateSet = expandedSkillSet(candidateSkills);
  const excludedCompeting = getExcludedCompetingSkills(targetDomain, candidateSet);
  const isSpecificDomain = normalise(targetDomain) !== "all";

  // Only inspect circulars of the target domain. Never fall back to other
  // domains' circulars — that leaked e.g. backend skills into an HR CV's gaps.
  const jobsToInspect = isSpecificDomain
    ? matchedJobs.filter((j) => normalise(j.domain) === normalise(targetDomain))
    : matchedJobs;
  const gapMap = new Map();

  // 1. Seed gapMap from `domain_skill` table for targetDomain (if specific domain)
  if (targetDomain && normalise(targetDomain) !== "all") {
    for (const row of activeDomainSkills) {
      if (normalise(row.domain_name ?? row.domain) !== normalise(targetDomain)) {
        continue;
      }
      const skillName = row.skill_name ?? row.skill;
      const key = normalise(skillName);
      if (!key || candidateSet.has(key) || excludedCompeting.has(key)) continue;

      const level = row.proficiency_level ?? row.proficiencyLevel ?? "Medium";
      gapMap.set(key, {
        skill: skillName,
        proficiency_level: level,
        weight: Number(row.weight ?? PROFICIENCY_WEIGHTS[level] ?? 2),
        is_core: Boolean(row.is_core ?? row.isCore ?? level === "High"),
        count: 0,
        roles: [],
        domains: new Set([row.domain_name ?? row.domain]),
        fromDomainTable: true,
      });
    }
  }

  // 2. Enrich with missing skills across active `job_circular` rows
  for (const job of jobsToInspect) {
    for (const missing of job.missing_skills || []) {
      const key = normalise(missing);
      if (!key || candidateSet.has(key) || excludedCompeting.has(key)) continue;

      // Look up proficiency level in domain_skill if not already in gapMap
      let domainRow = null;
      if (!gapMap.has(key)) {
        domainRow =
          activeDomainSkills.find(
            (r) =>
              normalise(r.skill_name ?? r.skill) === key &&
              normalise(r.domain_name ?? r.domain) === normalise(job.domain || targetDomain),
          ) || null;
        // A skill's proficiency in ANOTHER domain (e.g. Docker = High in DevOps)
        // says nothing about how critical it is here, so it is not borrowed.
      }

      const defaultLevel = domainRow
        ? (domainRow.proficiency_level ?? domainRow.proficiencyLevel ?? "Medium")
        : "Medium";

      const entry = gapMap.get(key) || {
        skill: missing,
        proficiency_level: defaultLevel,
        weight: Number(domainRow?.weight ?? PROFICIENCY_WEIGHTS[defaultLevel] ?? 2),
        is_core: Boolean(domainRow?.is_core ?? defaultLevel === "High"),
        count: 0,
        roles: [],
        domains: new Set(),
        fromDomainTable: Boolean(domainRow),
      };

      entry.count += 1;
      if (entry.roles.length < 2) {
        entry.roles.push(
          `${job.job_title || job.title} (${job.company_name || job.company})`,
        );
      }
      if (job.domain) {
        entry.domains.add(job.domain);
      }
      gapMap.set(key, entry);
    }
  }

  return [...gapMap.values()]
    .sort((a, b) => {
      // Prioritize skills demanded by active circulars AND by High > Medium > Low proficiency level
      // Priority = domain benchmark importance (High 3 / Medium 2 / Low 1)
      // + number of active circulars demanding the skill.
      const priority = (entry) =>
        (3 - (LEVEL_ORDER[entry.proficiency_level] ?? 1)) * (entry.fromDomainTable ? 1.5 : 1) +
        entry.count;
      const priorityDiff = priority(b) - priority(a);
      if (priorityDiff !== 0) return priorityDiff;
      const levelDiff =
        (LEVEL_ORDER[a.proficiency_level] ?? 1) -
        (LEVEL_ORDER[b.proficiency_level] ?? 1);
      if (levelDiff !== 0) return levelDiff;
      if (b.count !== a.count) return b.count - a.count;
      return a.skill.localeCompare(b.skill);
    })
    .slice(0, 10)
    .map((entry) => {
      const level = entry.proficiency_level || "Medium";
      const domainLabel =
        targetDomain && normalise(targetDomain) !== "all"
          ? targetDomain
          : [...entry.domains].join(", ") || "target";

      const circularReason =
        entry.count > 0
          ? `Missing in ${entry.count} ${domainLabel} circular${entry.count > 1 ? "s" : ""}: ${entry.roles.join(", ")}.`
          : `Standard ${domainLabel} domain skill benchmark.`;

      return {
        skill: entry.skill,
        proficiency_level: level,
        proficiencyLevel: level,
        priority: level,
        weight: entry.weight,
        is_core: entry.is_core,
        demandCount: entry.count,
        progress: PROGRESS_BY_LEVEL[level] ?? 50,
        reason: `${level} priority skill for ${domainLabel}. ${circularReason}`,
      };
    });
};

/**
 * Filters, computes Set Theory match scores & skill gaps, and sorts jobs by
 * highest match score descending.
 */
export const rankJobsAndFindSkillGaps = ({
  jobs = [],
  candidateSkills = [],
  domain = "All",
  query = "",
  location = "All",
  mode = "All",
  skill = "",
} = {}) => {
  const term = normalise(query);
  const requestedSkill = normalise(skill);
  const requestedDomain = normalise(domain);

  const filtered = jobs.filter((job) => {
    const matchesDomain =
      !requestedDomain ||
      requestedDomain === "all" ||
      normalise(job.domain) === requestedDomain;

    const jobSkills = job.required_skills || job.skills || [];
    const matchesText =
      !term ||
      [
        job.job_title,
        job.title,
        job.company_name,
        job.company,
        job.domain,
        job.description,
        job.location,
        ...jobSkills,
      ].some((value) => normalise(value).includes(term));

    const matchesLocation =
      !location ||
      location === "All" ||
      (location === "Remote"
        ? (job.work_mode || job.workMode) === "Remote"
        : normalise(job.location).includes(normalise(location)));

    const matchesMode =
      !mode || mode === "All" || (job.work_mode || job.workMode) === mode;

    const matchesSkill =
      !requestedSkill ||
      jobSkills.some((value) => normalise(value).includes(requestedSkill));

    return (
      matchesDomain &&
      matchesText &&
      matchesLocation &&
      matchesMode &&
      matchesSkill
    );
  });

  const scored = filtered.map((job) => computeJobMatch(candidateSkills, job));

  scored.sort((a, b) => {
    if (b.match_score !== a.match_score) {
      return b.match_score - a.match_score;
    }
    if (b.matching_skills.length !== a.matching_skills.length) {
      return b.matching_skills.length - a.matching_skills.length;
    }
    return a.missing_skills.length - b.missing_skills.length;
  });

  return scored;
};
