// data/templatesData.js

export const templateData = [
  {
    id: "china-executive-001",
    name: "Executive Obsidian",
    layoutStyle: "Modern • C-Suite",
    category: "Executive",
    tags: ["executive", "leadership", "ats-friendly", "c-suite"],
    description:
      "Commanding single-column executive layout with deep obsidian header and gold accent rule, engineered for directors, VPs, and C-suite leaders.",
    styling: {
      canvas: "bg-white shadow-2xl font-sans",
      header: "bg-slate-900 text-white p-8 border-b-4 border-amber-500",
      name: "text-3xl sm:text-4xl font-black tracking-tight text-white",
      role: "text-base sm:text-lg font-medium text-amber-300 mt-1.5 tracking-wide",
      heading:
        "text-xs font-extrabold uppercase tracking-widest text-slate-900 border-b-2 border-slate-900 pb-1.5",
      skillContainer: "flex flex-wrap gap-2 mt-3",
      skillBadge:
        "bg-slate-900 text-white px-3 py-1 rounded-md text-xs font-semibold tracking-wide",
    },
    previewImage: "/templates/china-executive-001.png",
    isActive: true,
    version: 2,
    popularity: 96,
  },
  {
    id: "china-tech-002",
    name: "Silicon Valley Tech",
    layoutStyle: "Modern • ATS Tech",
    category: "Tech",
    tags: ["software", "engineering", "data-science", "ats-safe"],
    description:
      "High-signal technical resume layout built for software engineers, DevOps architects, and data scientists, prioritizing skills and project impact.",
    styling: {
      canvas: "bg-white shadow-xl font-sans",
      header:
        "bg-gradient-to-r from-blue-600 via-indigo-600 to-violet-600 text-white p-8",
      name: "text-3xl sm:text-4xl font-black tracking-tight text-white",
      role: "text-base sm:text-lg font-medium text-blue-100 mt-1.5",
      heading:
        "text-xs font-extrabold uppercase tracking-widest text-indigo-700 border-b-2 border-indigo-500/80 pb-1.5",
      skillContainer: "flex flex-wrap gap-2 mt-3",
      skillBadge:
        "bg-indigo-50 text-indigo-800 border border-indigo-200 px-3 py-1 rounded-lg text-xs font-semibold",
    },
    previewImage: "/templates/china-tech-002.png",
    isActive: true,
    version: 2,
    popularity: 94,
  },
  {
    id: "china-corporate-003",
    name: "Zurich Corporate",
    layoutStyle: "Classic • Corporate",
    category: "Corporate",
    tags: ["corporate", "management", "operations", "consulting"],
    description:
      "Structured corporate resume with authoritative royal-blue typography and crisp section dividers for consulting, operations, and enterprise roles.",
    styling: {
      canvas: "bg-white shadow-lg font-sans",
      header: "bg-blue-900 text-white p-7 border-b-4 border-blue-500",
      name: "text-3xl font-bold tracking-tight text-white",
      role: "text-base font-medium text-blue-200 mt-1",
      heading:
        "text-xs font-bold uppercase tracking-wider text-blue-900 border-b-2 border-blue-700 pb-1.5",
      skillContainer: "flex flex-wrap gap-1.5 mt-2.5",
      skillBadge:
        "bg-blue-50 text-blue-800 border border-blue-200 px-2.5 py-1 rounded-md text-xs font-semibold",
    },
    previewImage: "/templates/china-corporate-003.png",
    isActive: true,
    version: 2,
    popularity: 90,
  },
  {
    id: "china-creative-004",
    name: "Studio Editorial",
    layoutStyle: "Creative • Editorial",
    category: "Creative",
    tags: ["design", "product", "ui-ux", "brand"],
    description:
      "Editorial layout with vibrant studio gradient header and vertical section accents for product designers, UX leads, and creative directors.",
    styling: {
      canvas: "bg-white shadow-2xl rounded-2xl overflow-hidden font-sans",
      header:
        "bg-gradient-to-r from-rose-600 via-pink-600 to-orange-500 text-white p-8",
      name: "text-4xl font-black tracking-tight text-white",
      role: "text-lg font-medium text-rose-100 mt-1.5",
      heading:
        "text-sm font-extrabold uppercase tracking-wider text-slate-900 border-l-4 border-rose-500 pl-3 py-0.5",
      skillContainer: "flex flex-wrap gap-2 mt-3",
      skillBadge:
        "bg-rose-50 text-rose-700 border border-rose-200 px-3 py-1 rounded-full text-xs font-semibold",
    },
    previewImage: "/templates/china-creative-004.png",
    isActive: true,
    version: 2,
    popularity: 87,
  },
  {
    id: "china-finance-005",
    name: "Wall Street Financial",
    layoutStyle: "Modern • Financial",
    category: "Corporate",
    tags: ["finance", "banking", "accounting", "investment"],
    description:
      "Refined emerald-and-serif layout tailored for investment banking, corporate finance, auditing, and chartered accounting professionals.",
    styling: {
      canvas: "bg-white shadow-xl font-serif",
      header: "bg-emerald-900 text-white p-7 border-b-4 border-emerald-500",
      name: "text-3xl font-serif font-bold tracking-tight text-white",
      role: "text-base font-sans font-medium text-emerald-200 mt-1",
      heading:
        "text-xs font-sans font-bold uppercase tracking-widest text-emerald-900 border-b-2 border-emerald-800 pb-1.5",
      skillContainer: "flex flex-wrap gap-2 mt-3 font-sans",
      skillBadge:
        "bg-emerald-50 text-emerald-900 border border-emerald-200 px-3 py-1 rounded-md text-xs font-semibold",
    },
    previewImage: "/templates/china-finance-005.png",
    isActive: true,
    version: 2,
    popularity: 89,
  },
  {
    id: "china-academic-006",
    name: "Oxford Academic CV",
    layoutStyle: "Classic • Scholarly",
    category: "Executive",
    tags: ["academic", "research", "faculty", "publications"],
    description:
      "Formal scholarly curriculum vitae with classic crimson accents and serif typography for researchers, lecturers, and fellowship applicants.",
    styling: {
      canvas: "bg-white shadow-lg font-serif",
      header: "bg-red-950 text-white p-7 border-b-4 border-red-700",
      name: "text-3xl font-serif font-bold tracking-wide text-white",
      role: "text-base font-sans font-medium text-red-200 mt-1",
      heading:
        "text-xs font-sans font-bold uppercase tracking-widest text-red-950 border-b-2 border-red-900 pb-1.5",
      skillContainer: "flex flex-wrap gap-1.5 mt-2.5 font-sans",
      skillBadge:
        "bg-red-50 text-red-950 border border-red-200 px-2.5 py-1 rounded text-xs font-medium",
    },
    previewImage: "/templates/china-academic-006.png",
    isActive: true,
    version: 2,
    popularity: 84,
  },
  {
    id: "china-sales-007",
    name: "Revenue & Growth",
    layoutStyle: "Modern • High-Impact",
    category: "Corporate",
    tags: ["sales", "marketing", "growth", "business-development"],
    description:
      "Metric-driven layout with warm amber-orange accents designed for account executives, growth marketers, and commercial leads.",
    styling: {
      canvas: "bg-white shadow-xl font-sans",
      header:
        "bg-gradient-to-r from-amber-600 via-orange-600 to-red-600 text-white p-8",
      name: "text-3xl sm:text-4xl font-black tracking-tight text-white",
      role: "text-base sm:text-lg font-medium text-amber-100 mt-1.5",
      heading:
        "text-xs font-extrabold uppercase tracking-wider text-slate-900 border-b-2 border-orange-500 pb-1.5",
      skillContainer: "flex flex-wrap gap-2 mt-3",
      skillBadge:
        "bg-orange-50 text-orange-800 border border-orange-200 px-3 py-1 rounded-lg text-xs font-semibold",
    },
    previewImage: "/templates/china-sales-007.png",
    isActive: true,
    version: 2,
    popularity: 85,
  },
  {
    id: "china-minimal-008",
    name: "Nordic Minimalist",
    layoutStyle: "Minimal • Clean ATS",
    category: "Tech",
    tags: ["minimal", "ats-friendly", "clean", "monochrome"],
    description:
      "Ultra-clean monochrome single-column architecture with maximum whitespace and zero visual noise for strict ATS parsing.",
    styling: {
      canvas: "bg-white shadow-lg font-sans",
      header: "bg-slate-50 border-b-2 border-slate-900 p-7 text-slate-900",
      name: "text-3xl sm:text-4xl font-black tracking-tight text-slate-900",
      role: "text-base font-semibold text-slate-600 mt-1",
      heading:
        "text-xs font-extrabold text-slate-900 uppercase tracking-widest border-b border-slate-300 pb-1.5",
      skillContainer: "flex flex-wrap gap-2 mt-2.5",
      skillBadge:
        "bg-white text-slate-800 border border-slate-300 px-2.5 py-1 rounded text-xs font-semibold",
    },
    previewImage: "/templates/china-minimal-008.png",
    isActive: true,
    version: 2,
    popularity: 92,
  },
  {
    id: "china-healthcare-009",
    name: "Clinical & Healthcare",
    layoutStyle: "Modern • Clinical",
    category: "Executive",
    tags: ["healthcare", "medical", "clinical", "biotech"],
    description:
      "Calm, high-legibility clinical layout with teal accents for physicians, clinical researchers, healthcare administrators, and biotech specialists.",
    styling: {
      canvas: "bg-white shadow-xl font-sans",
      header: "bg-teal-800 text-white p-8 border-b-4 border-teal-400",
      name: "text-3xl sm:text-4xl font-bold tracking-tight text-white",
      role: "text-base sm:text-lg font-medium text-teal-100 mt-1.5",
      heading:
        "text-xs font-bold uppercase tracking-widest text-teal-900 border-b-2 border-teal-700 pb-1.5",
      skillContainer: "flex flex-wrap gap-2 mt-3",
      skillBadge:
        "bg-teal-50 text-teal-900 border border-teal-200 px-3 py-1 rounded-full text-xs font-semibold",
    },
    previewImage: "/templates/china-healthcare-009.png",
    isActive: true,
    version: 2,
    popularity: 82,
  },
  {
    id: "china-legal-010",
    name: "Chambers Legal Counsel",
    layoutStyle: "Classic • Authoritative",
    category: "Executive",
    tags: ["legal", "counsel", "compliance", "policy"],
    description:
      "Authoritative navy-and-serif layout designed for legal counsel, corporate attorneys, compliance officers, and public policy advisors.",
    styling: {
      canvas: "bg-white shadow-2xl font-serif",
      header: "bg-slate-950 text-white p-7 border-b-4 border-blue-800",
      name: "text-3xl font-serif font-bold tracking-wide text-white",
      role: "text-base font-sans font-medium text-slate-300 mt-1",
      heading:
        "text-xs font-sans font-bold uppercase tracking-widest text-slate-900 border-b-2 border-slate-800 pb-1.5",
      skillContainer: "flex flex-wrap gap-1.5 mt-2.5 font-sans",
      skillBadge:
        "bg-slate-100 text-slate-900 border border-slate-300 px-2.5 py-1 rounded text-xs font-semibold",
    },
    previewImage: "/templates/china-legal-010.png",
    isActive: true,
    version: 2,
    popularity: 80,
  },
];
