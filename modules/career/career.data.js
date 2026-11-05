const daysFromNow = (days) => {
  const date = new Date(Date.now() + days * 24 * 60 * 60 * 1000);
  date.setUTCHours(23, 59, 59, 0);
  return date;
};

/**
 * Relational seed dataset for `domain_skill`.
 * Each row maps (domain_name, skill_name) -> required proficiency_level ('High' | 'Medium' | 'Low').
 */
export const defaultDomainSkills = [
  // --- Software Engineering ---
  { domain_name: "Software Engineering", skill_name: "Python", proficiency_level: "High" },
  { domain_name: "Software Engineering", skill_name: "Django", proficiency_level: "High" },
  { domain_name: "Software Engineering", skill_name: "PostgreSQL", proficiency_level: "High" },
  { domain_name: "Software Engineering", skill_name: "Node.js", proficiency_level: "High" },
  { domain_name: "Software Engineering", skill_name: "Express", proficiency_level: "Medium" },
  { domain_name: "Software Engineering", skill_name: "Java", proficiency_level: "High" },
  { domain_name: "Software Engineering", skill_name: "Spring Boot", proficiency_level: "Medium" },
  { domain_name: "Software Engineering", skill_name: "REST API", proficiency_level: "High" },
  { domain_name: "Software Engineering", skill_name: "MySQL", proficiency_level: "Medium" },
  { domain_name: "Software Engineering", skill_name: "MongoDB", proficiency_level: "Medium" },
  { domain_name: "Software Engineering", skill_name: "Redis", proficiency_level: "Low" },
  { domain_name: "Software Engineering", skill_name: "Go", proficiency_level: "Medium" },
  { domain_name: "Software Engineering", skill_name: "Microservices", proficiency_level: "Medium" },
  { domain_name: "Software Engineering", skill_name: "System Design", proficiency_level: "Medium" },
  { domain_name: "Software Engineering", skill_name: "C#", proficiency_level: "Medium" },
  { domain_name: "Software Engineering", skill_name: ".NET", proficiency_level: "Medium" },
  { domain_name: "Software Engineering", skill_name: "PHP", proficiency_level: "Low" },
  { domain_name: "Software Engineering", skill_name: "Laravel", proficiency_level: "Low" },
  { domain_name: "Software Engineering", skill_name: "FastAPI", proficiency_level: "Medium" },
  { domain_name: "Software Engineering", skill_name: "GraphQL", proficiency_level: "Low" },
  { domain_name: "Software Engineering", skill_name: "Git", proficiency_level: "Low" },

  // --- Frontend Development ---
  { domain_name: "Frontend Development", skill_name: "React", proficiency_level: "High" },
  { domain_name: "Frontend Development", skill_name: "JavaScript", proficiency_level: "High" },
  { domain_name: "Frontend Development", skill_name: "TypeScript", proficiency_level: "High" },
  { domain_name: "Frontend Development", skill_name: "Next.js", proficiency_level: "High" },
  { domain_name: "Frontend Development", skill_name: "HTML", proficiency_level: "High" },
  { domain_name: "Frontend Development", skill_name: "CSS", proficiency_level: "High" },
  { domain_name: "Frontend Development", skill_name: "Tailwind CSS", proficiency_level: "Medium" },
  { domain_name: "Frontend Development", skill_name: "Redux", proficiency_level: "Medium" },
  { domain_name: "Frontend Development", skill_name: "Vue.js", proficiency_level: "Medium" },
  { domain_name: "Frontend Development", skill_name: "Angular", proficiency_level: "Low" },
  { domain_name: "Frontend Development", skill_name: "Testing", proficiency_level: "Medium" },
  { domain_name: "Frontend Development", skill_name: "Jest", proficiency_level: "Low" },

  // --- Machine Learning ---
  { domain_name: "Machine Learning", skill_name: "Python", proficiency_level: "High" },
  { domain_name: "Machine Learning", skill_name: "PyTorch", proficiency_level: "High" },
  { domain_name: "Machine Learning", skill_name: "TensorFlow", proficiency_level: "High" },
  { domain_name: "Machine Learning", skill_name: "Scikit-learn", proficiency_level: "High" },
  { domain_name: "Machine Learning", skill_name: "Machine Learning", proficiency_level: "High" },
  { domain_name: "Machine Learning", skill_name: "Deep Learning", proficiency_level: "High" },
  { domain_name: "Machine Learning", skill_name: "NLP", proficiency_level: "Medium" },
  { domain_name: "Machine Learning", skill_name: "Computer Vision", proficiency_level: "Medium" },
  { domain_name: "Machine Learning", skill_name: "NumPy", proficiency_level: "Medium" },
  { domain_name: "Machine Learning", skill_name: "Pandas", proficiency_level: "Medium" },
  { domain_name: "Machine Learning", skill_name: "Docker", proficiency_level: "Low" },

  // --- Data & Analytics ---
  { domain_name: "Data & Analytics", skill_name: "SQL", proficiency_level: "High" },
  { domain_name: "Data & Analytics", skill_name: "Python", proficiency_level: "High" },
  { domain_name: "Data & Analytics", skill_name: "Pandas", proficiency_level: "High" },
  { domain_name: "Data & Analytics", skill_name: "Power BI", proficiency_level: "High" },
  { domain_name: "Data & Analytics", skill_name: "Tableau", proficiency_level: "High" },
  { domain_name: "Data & Analytics", skill_name: "Data Analysis", proficiency_level: "High" },
  { domain_name: "Data & Analytics", skill_name: "PostgreSQL", proficiency_level: "Medium" },
  { domain_name: "Data & Analytics", skill_name: "Excel", proficiency_level: "Medium" },
  { domain_name: "Data & Analytics", skill_name: "Apache Spark", proficiency_level: "Medium" },
  { domain_name: "Data & Analytics", skill_name: "Airflow", proficiency_level: "Medium" },
  { domain_name: "Data & Analytics", skill_name: "ETL", proficiency_level: "Medium" },
  { domain_name: "Data & Analytics", skill_name: "Data Warehouse", proficiency_level: "Medium" },
  { domain_name: "Data & Analytics", skill_name: "Statistics", proficiency_level: "Low" },
  { domain_name: "Data & Analytics", skill_name: "R", proficiency_level: "Low" },

  // --- DevOps & Cloud ---
  { domain_name: "DevOps & Cloud", skill_name: "AWS", proficiency_level: "High" },
  { domain_name: "DevOps & Cloud", skill_name: "Docker", proficiency_level: "High" },
  { domain_name: "DevOps & Cloud", skill_name: "Kubernetes", proficiency_level: "High" },
  { domain_name: "DevOps & Cloud", skill_name: "Terraform", proficiency_level: "High" },
  { domain_name: "DevOps & Cloud", skill_name: "CI/CD", proficiency_level: "High" },
  { domain_name: "DevOps & Cloud", skill_name: "Linux", proficiency_level: "High" },
  { domain_name: "DevOps & Cloud", skill_name: "GitHub Actions", proficiency_level: "Medium" },
  { domain_name: "DevOps & Cloud", skill_name: "Jenkins", proficiency_level: "Medium" },
  { domain_name: "DevOps & Cloud", skill_name: "Azure", proficiency_level: "Medium" },
  { domain_name: "DevOps & Cloud", skill_name: "GCP", proficiency_level: "Medium" },
  { domain_name: "DevOps & Cloud", skill_name: "Ansible", proficiency_level: "Medium" },
  { domain_name: "DevOps & Cloud", skill_name: "Nginx", proficiency_level: "Low" },
  { domain_name: "DevOps & Cloud", skill_name: "Prometheus", proficiency_level: "Low" },
  { domain_name: "DevOps & Cloud", skill_name: "Grafana", proficiency_level: "Low" },

  // --- Product & Design ---
  { domain_name: "Product & Design", skill_name: "Figma", proficiency_level: "High" },
  { domain_name: "Product & Design", skill_name: "UX Research", proficiency_level: "High" },
  { domain_name: "Product & Design", skill_name: "UI Design", proficiency_level: "High" },
  { domain_name: "Product & Design", skill_name: "Design Systems", proficiency_level: "High" },
  { domain_name: "Product & Design", skill_name: "Prototyping", proficiency_level: "High" },
  { domain_name: "Product & Design", skill_name: "Wireframing", proficiency_level: "High" },
  { domain_name: "Product & Design", skill_name: "User Testing", proficiency_level: "Medium" },
  { domain_name: "Product & Design", skill_name: "Product Strategy", proficiency_level: "Medium" },
  { domain_name: "Product & Design", skill_name: "Usability Testing", proficiency_level: "Medium" },
  { domain_name: "Product & Design", skill_name: "Interaction Design", proficiency_level: "Medium" },
  { domain_name: "Product & Design", skill_name: "Agile", proficiency_level: "Low" },
  { domain_name: "Product & Design", skill_name: "Scrum", proficiency_level: "Low" },
  { domain_name: "Product & Design", skill_name: "Jira", proficiency_level: "Low" },

  // --- Cybersecurity ---
  { domain_name: "Cybersecurity", skill_name: "Network Security", proficiency_level: "High" },
  { domain_name: "Cybersecurity", skill_name: "Penetration Testing", proficiency_level: "High" },
  { domain_name: "Cybersecurity", skill_name: "SIEM", proficiency_level: "High" },
  { domain_name: "Cybersecurity", skill_name: "OWASP", proficiency_level: "High" },
  { domain_name: "Cybersecurity", skill_name: "Incident Response", proficiency_level: "High" },
  { domain_name: "Cybersecurity", skill_name: "Vulnerability Assessment", proficiency_level: "Medium" },
  { domain_name: "Cybersecurity", skill_name: "IAM", proficiency_level: "Medium" },
  { domain_name: "Cybersecurity", skill_name: "Cryptography", proficiency_level: "Medium" },
  { domain_name: "Cybersecurity", skill_name: "Firewall", proficiency_level: "Medium" },
  { domain_name: "Cybersecurity", skill_name: "SOC", proficiency_level: "Medium" },
  { domain_name: "Cybersecurity", skill_name: "ISO 27001", proficiency_level: "Low" },
  { domain_name: "Cybersecurity", skill_name: "Linux", proficiency_level: "Low" },

  // --- Finance ---
  { domain_name: "Finance", skill_name: "Financial Modeling", proficiency_level: "High" },
  { domain_name: "Finance", skill_name: "Excel", proficiency_level: "High" },
  { domain_name: "Finance", skill_name: "Accounting", proficiency_level: "High" },
  { domain_name: "Finance", skill_name: "Corporate Finance", proficiency_level: "High" },
  { domain_name: "Finance", skill_name: "Risk Analysis", proficiency_level: "High" },
  { domain_name: "Finance", skill_name: "Valuation", proficiency_level: "High" },
  { domain_name: "Finance", skill_name: "Budgeting", proficiency_level: "Medium" },
  { domain_name: "Finance", skill_name: "Forecasting", proficiency_level: "Medium" },
  { domain_name: "Finance", skill_name: "Financial Reporting", proficiency_level: "Medium" },
  { domain_name: "Finance", skill_name: "Auditing", proficiency_level: "Medium" },
  { domain_name: "Finance", skill_name: "SAP", proficiency_level: "Low" },
  { domain_name: "Finance", skill_name: "QuickBooks", proficiency_level: "Low" },
  { domain_name: "Finance", skill_name: "SQL", proficiency_level: "Low" },

  // --- Marketing ---
  { domain_name: "Marketing", skill_name: "SEO", proficiency_level: "High" },
  { domain_name: "Marketing", skill_name: "SEM", proficiency_level: "High" },
  { domain_name: "Marketing", skill_name: "Google Analytics", proficiency_level: "High" },
  { domain_name: "Marketing", skill_name: "Social Media Marketing", proficiency_level: "High" },
  { domain_name: "Marketing", skill_name: "Content Strategy", proficiency_level: "High" },
  { domain_name: "Marketing", skill_name: "Copywriting", proficiency_level: "High" },
  { domain_name: "Marketing", skill_name: "Email Marketing", proficiency_level: "Medium" },
  { domain_name: "Marketing", skill_name: "Conversion Optimization", proficiency_level: "Medium" },
  { domain_name: "Marketing", skill_name: "CRM", proficiency_level: "Medium" },
  { domain_name: "Marketing", skill_name: "HubSpot", proficiency_level: "Medium" },
  { domain_name: "Marketing", skill_name: "Google Ads", proficiency_level: "Low" },
  { domain_name: "Marketing", skill_name: "Brand Management", proficiency_level: "Low" },

  // --- 10. Data Engineering & Big Data ---
  { domain_name: "Data Engineering & Big Data", skill_name: "Apache Spark", proficiency_level: "High" },
  { domain_name: "Data Engineering & Big Data", skill_name: "Kafka", proficiency_level: "High" },
  { domain_name: "Data Engineering & Big Data", skill_name: "Airflow", proficiency_level: "High" },
  { domain_name: "Data Engineering & Big Data", skill_name: "Snowflake", proficiency_level: "High" },
  { domain_name: "Data Engineering & Big Data", skill_name: "ETL", proficiency_level: "High" },
  { domain_name: "Data Engineering & Big Data", skill_name: "BigQuery", proficiency_level: "Medium" },
  { domain_name: "Data Engineering & Big Data", skill_name: "dbt", proficiency_level: "Medium" },
  { domain_name: "Data Engineering & Big Data", skill_name: "Data Warehouse", proficiency_level: "Medium" },
  { domain_name: "Data Engineering & Big Data", skill_name: "Hadoop", proficiency_level: "Low" },
  { domain_name: "Data Engineering & Big Data", skill_name: "SQL", proficiency_level: "Low" },

  // --- 11. Mobile App Development ---
  { domain_name: "Mobile App Development", skill_name: "Flutter", proficiency_level: "High" },
  { domain_name: "Mobile App Development", skill_name: "React Native", proficiency_level: "High" },
  { domain_name: "Mobile App Development", skill_name: "Kotlin", proficiency_level: "High" },
  { domain_name: "Mobile App Development", skill_name: "Swift", proficiency_level: "High" },
  { domain_name: "Mobile App Development", skill_name: "Dart", proficiency_level: "High" },
  { domain_name: "Mobile App Development", skill_name: "Android SDK", proficiency_level: "Medium" },
  { domain_name: "Mobile App Development", skill_name: "iOS Development", proficiency_level: "Medium" },
  { domain_name: "Mobile App Development", skill_name: "Firebase", proficiency_level: "Medium" },
  { domain_name: "Mobile App Development", skill_name: "Xcode", proficiency_level: "Low" },
  { domain_name: "Mobile App Development", skill_name: "Gradle", proficiency_level: "Low" },

  // --- 12. QA & Software Testing ---
  { domain_name: "QA & Software Testing", skill_name: "Selenium", proficiency_level: "High" },
  { domain_name: "QA & Software Testing", skill_name: "Cypress", proficiency_level: "High" },
  { domain_name: "QA & Software Testing", skill_name: "Playwright", proficiency_level: "High" },
  { domain_name: "QA & Software Testing", skill_name: "Postman", proficiency_level: "High" },
  { domain_name: "QA & Software Testing", skill_name: "API Testing", proficiency_level: "High" },
  { domain_name: "QA & Software Testing", skill_name: "JMeter", proficiency_level: "Medium" },
  { domain_name: "QA & Software Testing", skill_name: "Appium", proficiency_level: "Medium" },
  { domain_name: "QA & Software Testing", skill_name: "TestNG", proficiency_level: "Medium" },
  { domain_name: "QA & Software Testing", skill_name: "Jira", proficiency_level: "Low" },
  { domain_name: "QA & Software Testing", skill_name: "Bug Tracking", proficiency_level: "Low" },

  // --- 13. Game Development ---
  { domain_name: "Game Development", skill_name: "Unity", proficiency_level: "High" },
  { domain_name: "Game Development", skill_name: "Unreal Engine", proficiency_level: "High" },
  { domain_name: "Game Development", skill_name: "C#", proficiency_level: "High" },
  { domain_name: "Game Development", skill_name: "C++", proficiency_level: "High" },
  { domain_name: "Game Development", skill_name: "3D Modeling", proficiency_level: "Medium" },
  { domain_name: "Game Development", skill_name: "Blender", proficiency_level: "Medium" },
  { domain_name: "Game Development", skill_name: "Shader Programming", proficiency_level: "Medium" },
  { domain_name: "Game Development", skill_name: "OpenGL", proficiency_level: "Low" },
  { domain_name: "Game Development", skill_name: "Physics Simulation", proficiency_level: "Low" },

  // --- 14. Blockchain & Web3 ---
  { domain_name: "Blockchain & Web3", skill_name: "Solidity", proficiency_level: "High" },
  { domain_name: "Blockchain & Web3", skill_name: "Ethereum", proficiency_level: "High" },
  { domain_name: "Blockchain & Web3", skill_name: "Smart Contracts", proficiency_level: "High" },
  { domain_name: "Blockchain & Web3", skill_name: "Web3.js", proficiency_level: "High" },
  { domain_name: "Blockchain & Web3", skill_name: "Hardhat", proficiency_level: "Medium" },
  { domain_name: "Blockchain & Web3", skill_name: "Ethers.js", proficiency_level: "Medium" },
  { domain_name: "Blockchain & Web3", skill_name: "DeFi", proficiency_level: "Medium" },
  { domain_name: "Blockchain & Web3", skill_name: "Rust", proficiency_level: "Low" },
  { domain_name: "Blockchain & Web3", skill_name: "IPFS", proficiency_level: "Low" },

  // --- 15. Embedded Systems & IoT ---
  { domain_name: "Embedded Systems & IoT", skill_name: "Embedded C", proficiency_level: "High" },
  { domain_name: "Embedded Systems & IoT", skill_name: "Microcontrollers", proficiency_level: "High" },
  { domain_name: "Embedded Systems & IoT", skill_name: "RTOS", proficiency_level: "High" },
  { domain_name: "Embedded Systems & IoT", skill_name: "MQTT", proficiency_level: "High" },
  { domain_name: "Embedded Systems & IoT", skill_name: "Arduino", proficiency_level: "Medium" },
  { domain_name: "Embedded Systems & IoT", skill_name: "Raspberry Pi", proficiency_level: "Medium" },
  { domain_name: "Embedded Systems & IoT", skill_name: "PCB Design", proficiency_level: "Medium" },
  { domain_name: "Embedded Systems & IoT", skill_name: "UART", proficiency_level: "Low" },
  { domain_name: "Embedded Systems & IoT", skill_name: "SPI", proficiency_level: "Low" },

  // --- 16. Database Administration ---
  { domain_name: "Database Administration", skill_name: "Oracle DB", proficiency_level: "High" },
  { domain_name: "Database Administration", skill_name: "SQL Server", proficiency_level: "High" },
  { domain_name: "Database Administration", skill_name: "Database Tuning", proficiency_level: "High" },
  { domain_name: "Database Administration", skill_name: "Backup & Recovery", proficiency_level: "High" },
  { domain_name: "Database Administration", skill_name: "PL/SQL", proficiency_level: "Medium" },
  { domain_name: "Database Administration", skill_name: "Replication", proficiency_level: "Medium" },
  { domain_name: "Database Administration", skill_name: "PostgreSQL", proficiency_level: "Medium" },
  { domain_name: "Database Administration", skill_name: "MySQL", proficiency_level: "Low" },
  { domain_name: "Database Administration", skill_name: "MongoDB", proficiency_level: "Low" },

  // --- 17. Network Engineering ---
  { domain_name: "Network Engineering", skill_name: "Cisco", proficiency_level: "High" },
  { domain_name: "Network Engineering", skill_name: "Routing & Switching", proficiency_level: "High" },
  { domain_name: "Network Engineering", skill_name: "BGP", proficiency_level: "High" },
  { domain_name: "Network Engineering", skill_name: "OSPF", proficiency_level: "High" },
  { domain_name: "Network Engineering", skill_name: "VLAN", proficiency_level: "Medium" },
  { domain_name: "Network Engineering", skill_name: "TCP/IP", proficiency_level: "Medium" },
  { domain_name: "Network Engineering", skill_name: "SD-WAN", proficiency_level: "Medium" },
  { domain_name: "Network Engineering", skill_name: "VPN", proficiency_level: "Low" },
  { domain_name: "Network Engineering", skill_name: "Wireshark", proficiency_level: "Low" },

  // --- 18. IT Support & System Administration ---
  { domain_name: "IT Support & System Administration", skill_name: "Active Directory", proficiency_level: "High" },
  { domain_name: "IT Support & System Administration", skill_name: "Windows Server", proficiency_level: "High" },
  { domain_name: "IT Support & System Administration", skill_name: "VMware", proficiency_level: "High" },
  { domain_name: "IT Support & System Administration", skill_name: "PowerShell", proficiency_level: "High" },
  { domain_name: "IT Support & System Administration", skill_name: "Office 365", proficiency_level: "Medium" },
  { domain_name: "IT Support & System Administration", skill_name: "Help Desk", proficiency_level: "Medium" },
  { domain_name: "IT Support & System Administration", skill_name: "DNS", proficiency_level: "Medium" },
  { domain_name: "IT Support & System Administration", skill_name: "DHCP", proficiency_level: "Low" },
  { domain_name: "IT Support & System Administration", skill_name: "ITIL", proficiency_level: "Low" },

  // --- 19. Human Resources (HR) ---
  { domain_name: "Human Resources (HR)", skill_name: "Talent Acquisition", proficiency_level: "High" },
  { domain_name: "Human Resources (HR)", skill_name: "HRIS", proficiency_level: "High" },
  { domain_name: "Human Resources (HR)", skill_name: "Payroll Management", proficiency_level: "High" },
  { domain_name: "Human Resources (HR)", skill_name: "Employee Relations", proficiency_level: "High" },
  { domain_name: "Human Resources (HR)", skill_name: "Performance Management", proficiency_level: "Medium" },
  { domain_name: "Human Resources (HR)", skill_name: "Onboarding", proficiency_level: "Medium" },
  { domain_name: "Human Resources (HR)", skill_name: "Labor Law", proficiency_level: "Medium" },
  { domain_name: "Human Resources (HR)", skill_name: "Workday", proficiency_level: "Low" },
  { domain_name: "Human Resources (HR)", skill_name: "Compensation & Benefits", proficiency_level: "Low" },

  // --- 20. Sales & Business Development ---
  { domain_name: "Sales & Business Development", skill_name: "B2B Sales", proficiency_level: "High" },
  { domain_name: "Sales & Business Development", skill_name: "Lead Generation", proficiency_level: "High" },
  { domain_name: "Sales & Business Development", skill_name: "Salesforce", proficiency_level: "High" },
  { domain_name: "Sales & Business Development", skill_name: "Account Management", proficiency_level: "High" },
  { domain_name: "Sales & Business Development", skill_name: "Pipeline Management", proficiency_level: "Medium" },
  { domain_name: "Sales & Business Development", skill_name: "Contract Negotiation", proficiency_level: "Medium" },
  { domain_name: "Sales & Business Development", skill_name: "Cold Calling", proficiency_level: "Medium" },
  { domain_name: "Sales & Business Development", skill_name: "Client Retention", proficiency_level: "Low" },
  { domain_name: "Sales & Business Development", skill_name: "CRM", proficiency_level: "Low" },

  // --- 21. Project Management ---
  { domain_name: "Project Management", skill_name: "Project Management", proficiency_level: "High" },
  { domain_name: "Project Management", skill_name: "Agile", proficiency_level: "High" },
  { domain_name: "Project Management", skill_name: "Scrum", proficiency_level: "High" },
  { domain_name: "Project Management", skill_name: "PMP", proficiency_level: "High" },
  { domain_name: "Project Management", skill_name: "Stakeholder Management", proficiency_level: "High" },
  { domain_name: "Project Management", skill_name: "Kanban", proficiency_level: "Medium" },
  { domain_name: "Project Management", skill_name: "Jira", proficiency_level: "Medium" },
  { domain_name: "Project Management", skill_name: "MS Project", proficiency_level: "Low" },
  { domain_name: "Project Management", skill_name: "Resource Allocation", proficiency_level: "Low" },

  // --- 22. Supply Chain & Logistics ---
  { domain_name: "Supply Chain & Logistics", skill_name: "Supply Chain Management", proficiency_level: "High" },
  { domain_name: "Supply Chain & Logistics", skill_name: "Inventory Management", proficiency_level: "High" },
  { domain_name: "Supply Chain & Logistics", skill_name: "Procurement", proficiency_level: "High" },
  { domain_name: "Supply Chain & Logistics", skill_name: "Warehouse Management", proficiency_level: "High" },
  { domain_name: "Supply Chain & Logistics", skill_name: "Demand Forecasting", proficiency_level: "Medium" },
  { domain_name: "Supply Chain & Logistics", skill_name: "Vendor Management", proficiency_level: "Medium" },
  { domain_name: "Supply Chain & Logistics", skill_name: "Freight Forwarding", proficiency_level: "Medium" },
  { domain_name: "Supply Chain & Logistics", skill_name: "SAP MM", proficiency_level: "Low" },
  { domain_name: "Supply Chain & Logistics", skill_name: "ERP", proficiency_level: "Low" },

  // --- 23. Operations Management ---
  { domain_name: "Operations Management", skill_name: "Operations Management", proficiency_level: "High" },
  { domain_name: "Operations Management", skill_name: "Process Improvement", proficiency_level: "High" },
  { domain_name: "Operations Management", skill_name: "Lean Six Sigma", proficiency_level: "High" },
  { domain_name: "Operations Management", skill_name: "KPI Tracking", proficiency_level: "High" },
  { domain_name: "Operations Management", skill_name: "SOP Development", proficiency_level: "Medium" },
  { domain_name: "Operations Management", skill_name: "Resource Planning", proficiency_level: "Medium" },
  { domain_name: "Operations Management", skill_name: "Capacity Planning", proficiency_level: "Medium" },
  { domain_name: "Operations Management", skill_name: "Cost Reduction", proficiency_level: "Low" },
  { domain_name: "Operations Management", skill_name: "ERP", proficiency_level: "Low" },

  // --- 24. Customer Success & Support ---
  { domain_name: "Customer Success & Support", skill_name: "Zendesk", proficiency_level: "High" },
  { domain_name: "Customer Success & Support", skill_name: "Customer Retention", proficiency_level: "High" },
  { domain_name: "Customer Success & Support", skill_name: "SLA Management", proficiency_level: "High" },
  { domain_name: "Customer Success & Support", skill_name: "Client Onboarding", proficiency_level: "High" },
  { domain_name: "Customer Success & Support", skill_name: "Intercom", proficiency_level: "Medium" },
  { domain_name: "Customer Success & Support", skill_name: "Escalation Management", proficiency_level: "Medium" },
  { domain_name: "Customer Success & Support", skill_name: "CSAT", proficiency_level: "Medium" },
  { domain_name: "Customer Success & Support", skill_name: "Technical Support", proficiency_level: "Low" },
  { domain_name: "Customer Success & Support", skill_name: "CRM", proficiency_level: "Low" },

  // --- 25. Technical Writing ---
  { domain_name: "Technical Writing", skill_name: "Technical Documentation", proficiency_level: "High" },
  { domain_name: "Technical Writing", skill_name: "API Documentation", proficiency_level: "High" },
  { domain_name: "Technical Writing", skill_name: "Markdown", proficiency_level: "High" },
  { domain_name: "Technical Writing", skill_name: "Swagger", proficiency_level: "High" },
  { domain_name: "Technical Writing", skill_name: "Confluence", proficiency_level: "Medium" },
  { domain_name: "Technical Writing", skill_name: "Copy Editing", proficiency_level: "Medium" },
  { domain_name: "Technical Writing", skill_name: "Information Architecture", proficiency_level: "Medium" },
  { domain_name: "Technical Writing", skill_name: "MadCap Flare", proficiency_level: "Low" },
  { domain_name: "Technical Writing", skill_name: "Git", proficiency_level: "Low" },

  // --- 26. Graphic Design & Multimedia ---
  { domain_name: "Graphic Design & Multimedia", skill_name: "Photoshop", proficiency_level: "High" },
  { domain_name: "Graphic Design & Multimedia", skill_name: "Illustrator", proficiency_level: "High" },
  { domain_name: "Graphic Design & Multimedia", skill_name: "InDesign", proficiency_level: "High" },
  { domain_name: "Graphic Design & Multimedia", skill_name: "Brand Identity", proficiency_level: "High" },
  { domain_name: "Graphic Design & Multimedia", skill_name: "Typography", proficiency_level: "Medium" },
  { domain_name: "Graphic Design & Multimedia", skill_name: "Motion Graphics", proficiency_level: "Medium" },
  { domain_name: "Graphic Design & Multimedia", skill_name: "After Effects", proficiency_level: "Medium" },
  { domain_name: "Graphic Design & Multimedia", skill_name: "Color Theory", proficiency_level: "Low" },
  { domain_name: "Graphic Design & Multimedia", skill_name: "Figma", proficiency_level: "Low" },

  // --- 27. E-Commerce Management ---
  { domain_name: "E-Commerce Management", skill_name: "Shopify", proficiency_level: "High" },
  { domain_name: "E-Commerce Management", skill_name: "WooCommerce", proficiency_level: "High" },
  { domain_name: "E-Commerce Management", skill_name: "Amazon FBA", proficiency_level: "High" },
  { domain_name: "E-Commerce Management", skill_name: "Merchandising", proficiency_level: "High" },
  { domain_name: "E-Commerce Management", skill_name: "Product Cataloging", proficiency_level: "Medium" },
  { domain_name: "E-Commerce Management", skill_name: "Payment Gateways", proficiency_level: "Medium" },
  { domain_name: "E-Commerce Management", skill_name: "Conversion Optimization", proficiency_level: "Medium" },
  { domain_name: "E-Commerce Management", skill_name: "Google Shopping", proficiency_level: "Low" },
  { domain_name: "E-Commerce Management", skill_name: "Inventory Sync", proficiency_level: "Low" },

  // --- 28. Healthcare & Medical Informatics ---
  { domain_name: "Healthcare & Medical Informatics", skill_name: "HL7", proficiency_level: "High" },
  { domain_name: "Healthcare & Medical Informatics", skill_name: "FHIR", proficiency_level: "High" },
  { domain_name: "Healthcare & Medical Informatics", skill_name: "Electronic Health Records", proficiency_level: "High" },
  { domain_name: "Healthcare & Medical Informatics", skill_name: "HIPAA Compliance", proficiency_level: "High" },
  { domain_name: "Healthcare & Medical Informatics", skill_name: "Clinical Data Analysis", proficiency_level: "Medium" },
  { domain_name: "Healthcare & Medical Informatics", skill_name: "Medical Coding", proficiency_level: "Medium" },
  { domain_name: "Healthcare & Medical Informatics", skill_name: "ICD-10", proficiency_level: "Medium" },
  { domain_name: "Healthcare & Medical Informatics", skill_name: "Epic Systems", proficiency_level: "Low" },
  { domain_name: "Healthcare & Medical Informatics", skill_name: "Telemedicine", proficiency_level: "Low" },

  // --- 29. Bioinformatics & Computational Biology ---
  { domain_name: "Bioinformatics & Computational Biology", skill_name: "Genomics", proficiency_level: "High" },
  { domain_name: "Bioinformatics & Computational Biology", skill_name: "Biopython", proficiency_level: "High" },
  { domain_name: "Bioinformatics & Computational Biology", skill_name: "RNA-Seq", proficiency_level: "High" },
  { domain_name: "Bioinformatics & Computational Biology", skill_name: "Sequence Alignment", proficiency_level: "High" },
  { domain_name: "Bioinformatics & Computational Biology", skill_name: "Nextflow", proficiency_level: "Medium" },
  { domain_name: "Bioinformatics & Computational Biology", skill_name: "BLAST", proficiency_level: "Medium" },
  { domain_name: "Bioinformatics & Computational Biology", skill_name: "Proteomics", proficiency_level: "Medium" },
  { domain_name: "Bioinformatics & Computational Biology", skill_name: "Molecular Modeling", proficiency_level: "Low" },
  { domain_name: "Bioinformatics & Computational Biology", skill_name: "R", proficiency_level: "Low" },

  // --- 30. Civil & Structural Engineering ---
  { domain_name: "Civil & Structural Engineering", skill_name: "AutoCAD", proficiency_level: "High" },
  { domain_name: "Civil & Structural Engineering", skill_name: "Revit", proficiency_level: "High" },
  { domain_name: "Civil & Structural Engineering", skill_name: "STAAD.Pro", proficiency_level: "High" },
  { domain_name: "Civil & Structural Engineering", skill_name: "Structural Analysis", proficiency_level: "High" },
  { domain_name: "Civil & Structural Engineering", skill_name: "ETABS", proficiency_level: "Medium" },
  { domain_name: "Civil & Structural Engineering", skill_name: "BIM", proficiency_level: "Medium" },
  { domain_name: "Civil & Structural Engineering", skill_name: "Construction Management", proficiency_level: "Medium" },
  { domain_name: "Civil & Structural Engineering", skill_name: "Quantity Surveying", proficiency_level: "Low" },
  { domain_name: "Civil & Structural Engineering", skill_name: "Primavera P6", proficiency_level: "Low" },

  // --- 31. Mechanical Engineering ---
  { domain_name: "Mechanical Engineering", skill_name: "SolidWorks", proficiency_level: "High" },
  { domain_name: "Mechanical Engineering", skill_name: "ANSYS", proficiency_level: "High" },
  { domain_name: "Mechanical Engineering", skill_name: "Thermodynamics", proficiency_level: "High" },
  { domain_name: "Mechanical Engineering", skill_name: "Finite Element Analysis", proficiency_level: "High" },
  { domain_name: "Mechanical Engineering", skill_name: "CATIA", proficiency_level: "Medium" },
  { domain_name: "Mechanical Engineering", skill_name: "HVAC Design", proficiency_level: "Medium" },
  { domain_name: "Mechanical Engineering", skill_name: "CNC Machining", proficiency_level: "Medium" },
  { domain_name: "Mechanical Engineering", skill_name: "CAD/CAM", proficiency_level: "Low" },
  { domain_name: "Mechanical Engineering", skill_name: "GD&T", proficiency_level: "Low" },

  // --- 32. Electrical & Electronics Engineering ---
  { domain_name: "Electrical & Electronics Engineering", skill_name: "MATLAB", proficiency_level: "High" },
  { domain_name: "Electrical & Electronics Engineering", skill_name: "Simulink", proficiency_level: "High" },
  { domain_name: "Electrical & Electronics Engineering", skill_name: "PLC Programming", proficiency_level: "High" },
  { domain_name: "Electrical & Electronics Engineering", skill_name: "Power Systems", proficiency_level: "High" },
  { domain_name: "Electrical & Electronics Engineering", skill_name: "SCADA", proficiency_level: "Medium" },
  { domain_name: "Electrical & Electronics Engineering", skill_name: "Circuit Analysis", proficiency_level: "Medium" },
  { domain_name: "Electrical & Electronics Engineering", skill_name: "PCB Design", proficiency_level: "Medium" },
  { domain_name: "Electrical & Electronics Engineering", skill_name: "AutoCAD Electrical", proficiency_level: "Low" },
  { domain_name: "Electrical & Electronics Engineering", skill_name: "LabVIEW", proficiency_level: "Low" },

  // --- 33. Legal & Corporate Compliance ---
  { domain_name: "Legal & Corporate Compliance", skill_name: "Corporate Law", proficiency_level: "High" },
  { domain_name: "Legal & Corporate Compliance", skill_name: "Contract Drafting", proficiency_level: "High" },
  { domain_name: "Legal & Corporate Compliance", skill_name: "Regulatory Compliance", proficiency_level: "High" },
  { domain_name: "Legal & Corporate Compliance", skill_name: "Legal Research", proficiency_level: "High" },
  { domain_name: "Legal & Corporate Compliance", skill_name: "GDPR", proficiency_level: "Medium" },
  { domain_name: "Legal & Corporate Compliance", skill_name: "Intellectual Property", proficiency_level: "Medium" },
  { domain_name: "Legal & Corporate Compliance", skill_name: "Due Diligence", proficiency_level: "Medium" },
  { domain_name: "Legal & Corporate Compliance", skill_name: "Litigation Support", proficiency_level: "Low" },
  { domain_name: "Legal & Corporate Compliance", skill_name: "Arbitration", proficiency_level: "Low" },

  // --- 34. Education & Instructional Design ---
  { domain_name: "Education & Instructional Design", skill_name: "Instructional Design", proficiency_level: "High" },
  { domain_name: "Education & Instructional Design", skill_name: "Curriculum Design", proficiency_level: "High" },
  { domain_name: "Education & Instructional Design", skill_name: "E-Learning", proficiency_level: "High" },
  { domain_name: "Education & Instructional Design", skill_name: "Articulate Storyline", proficiency_level: "High" },
  { domain_name: "Education & Instructional Design", skill_name: "LMS Administration", proficiency_level: "Medium" },
  { domain_name: "Education & Instructional Design", skill_name: "Moodle", proficiency_level: "Medium" },
  { domain_name: "Education & Instructional Design", skill_name: "SCORM", proficiency_level: "Medium" },
  { domain_name: "Education & Instructional Design", skill_name: "Assessment Design", proficiency_level: "Low" },
  { domain_name: "Education & Instructional Design", skill_name: "Pedagogy", proficiency_level: "Low" },

  // --- 35. Content Creation & Video Production ---
  { domain_name: "Content Creation & Video Production", skill_name: "Premiere Pro", proficiency_level: "High" },
  { domain_name: "Content Creation & Video Production", skill_name: "DaVinci Resolve", proficiency_level: "High" },
  { domain_name: "Content Creation & Video Production", skill_name: "After Effects", proficiency_level: "High" },
  { domain_name: "Content Creation & Video Production", skill_name: "Scriptwriting", proficiency_level: "High" },
  { domain_name: "Content Creation & Video Production", skill_name: "Color Grading", proficiency_level: "Medium" },
  { domain_name: "Content Creation & Video Production", skill_name: "Storyboarding", proficiency_level: "Medium" },
  { domain_name: "Content Creation & Video Production", skill_name: "Final Cut Pro", proficiency_level: "Medium" },
  { domain_name: "Content Creation & Video Production", skill_name: "YouTube SEO", proficiency_level: "Low" },
  { domain_name: "Content Creation & Video Production", skill_name: "Audio Mixing", proficiency_level: "Low" },
];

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

  // --- Frontend Development ---
  {
    id: "11111111-1111-4111-8111-111111111125",
    company_name: "Aurora UI Systems",
    domain: "Frontend Development",
    job_title: "Senior React & TypeScript Engineer",
    description:
      "Lead frontend architecture using React, TypeScript, Next.js, Tailwind CSS, Redux, and Jest unit testing.",
    required_skills: ["React", "TypeScript", "Next.js", "Tailwind CSS", "Redux", "Jest"],
    location: "Remote",
    work_mode: "Remote",
    application_deadline: daysFromNow(40),
  },
  {
    id: "11111111-1111-4111-8111-111111111126",
    company_name: "CanvasWeb Studio",
    domain: "Frontend Development",
    job_title: "Frontend Web Developer",
    description:
      "Craft pixel-perfect, high-performance user interfaces with HTML, CSS, JavaScript, React, and Vue.js.",
    required_skills: ["HTML", "CSS", "JavaScript", "React", "Vue.js"],
    location: "Dhaka",
    work_mode: "Hybrid",
    application_deadline: daysFromNow(34),
  },

  // --- Machine Learning ---
  {
    id: "11111111-1111-4111-8111-111111111127",
    company_name: "NeuroCore AI",
    domain: "Machine Learning",
    job_title: "Deep Learning & NLP Engineer",
    description:
      "Train and optimize large-scale neural models using Python, PyTorch, TensorFlow, Deep Learning, and NLP.",
    required_skills: ["Python", "PyTorch", "TensorFlow", "Deep Learning", "NLP"],
    location: "Remote",
    work_mode: "Remote",
    application_deadline: daysFromNow(47),
  },
  {
    id: "11111111-1111-4111-8111-111111111128",
    company_name: "VisionSense Labs",
    domain: "Machine Learning",
    job_title: "Applied Machine Learning Engineer",
    description:
      "Build production Computer Vision and Scikit-learn pipelines with Python, NumPy, Pandas, and Docker.",
    required_skills: ["Python", "Machine Learning", "Scikit-learn", "Computer Vision", "NumPy", "Docker"],
    location: "Dhaka",
    work_mode: "Hybrid",
    application_deadline: daysFromNow(51),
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

  // --- 10. Data Engineering & Big Data ---
  {
    id: "11111111-1111-4111-8111-111111111129",
    company_name: "StreamScale Data",
    domain: "Data Engineering & Big Data",
    job_title: "Senior Big Data & Streaming Engineer",
    description:
      "Architect real-time streaming and lakehouse pipelines using Apache Spark, Kafka, Airflow, Snowflake, dbt, and ETL.",
    required_skills: ["Apache Spark", "Kafka", "Airflow", "Snowflake", "dbt", "ETL"],
    location: "Remote",
    work_mode: "Remote",
    application_deadline: daysFromNow(44),
  },

  // --- 11. Mobile App Development ---
  {
    id: "11111111-1111-4111-8111-111111111130",
    company_name: "PocketPulse Mobile",
    domain: "Mobile App Development",
    job_title: "Senior Flutter & React Native Developer",
    description:
      "Build cross-platform iOS and Android apps with Flutter, Dart, React Native, Kotlin, Swift, and Firebase.",
    required_skills: ["Flutter", "Dart", "React Native", "Kotlin", "Swift", "Firebase"],
    location: "Dhaka",
    work_mode: "Hybrid",
    application_deadline: daysFromNow(38),
  },

  // --- 12. QA & Software Testing ---
  {
    id: "11111111-1111-4111-8111-111111111131",
    company_name: "QualityGate Labs",
    domain: "QA & Software Testing",
    job_title: "Lead QA Automation Engineer (SDET)",
    description:
      "Build end-to-end automated test suites using Selenium, Cypress, Playwright, Postman, API Testing, and JMeter.",
    required_skills: ["Selenium", "Cypress", "Playwright", "Postman", "API Testing", "JMeter"],
    location: "Remote",
    work_mode: "Remote",
    application_deadline: daysFromNow(42),
  },

  // --- 13. Game Development ---
  {
    id: "11111111-1111-4111-8111-111111111132",
    company_name: "Nebula Forge Studios",
    domain: "Game Development",
    job_title: "Unity & Unreal Gameplay Programmer",
    description:
      "Develop 3D interactive games, physics systems, and shaders using Unity, Unreal Engine, C#, C++, and Blender.",
    required_skills: ["Unity", "Unreal Engine", "C#", "C++", "3D Modeling", "Shader Programming"],
    location: "Remote",
    work_mode: "Remote",
    application_deadline: daysFromNow(46),
  },

  // --- 14. Blockchain & Web3 ---
  {
    id: "11111111-1111-4111-8111-111111111133",
    company_name: "ChainVault Labs",
    domain: "Blockchain & Web3",
    job_title: "Smart Contract & DeFi Protocol Engineer",
    description:
      "Write and audit EVM smart contracts using Solidity, Ethereum, Smart Contracts, Hardhat, Web3.js, and DeFi protocols.",
    required_skills: ["Solidity", "Ethereum", "Smart Contracts", "Web3.js", "Hardhat", "DeFi"],
    location: "Remote",
    work_mode: "Remote",
    application_deadline: daysFromNow(50),
  },

  // --- 15. Embedded Systems & IoT ---
  {
    id: "11111111-1111-4111-8111-111111111134",
    company_name: "EdgeSense Robotics",
    domain: "Embedded Systems & IoT",
    job_title: "Embedded Firmware & IoT Engineer",
    description:
      "Develop low-power firmware for connected sensors using Embedded C, Microcontrollers, RTOS, MQTT, and PCB Design.",
    required_skills: ["Embedded C", "Microcontrollers", "RTOS", "MQTT", "Arduino", "PCB Design"],
    location: "Dhaka",
    work_mode: "On-site",
    application_deadline: daysFromNow(37),
  },

  // --- 16. Database Administration ---
  {
    id: "11111111-1111-4111-8111-111111111135",
    company_name: "CoreData Enterprise",
    domain: "Database Administration",
    job_title: "Senior Database Administrator (DBA)",
    description:
      "Manage mission-critical clusters with Oracle DB, SQL Server, PostgreSQL, Database Tuning, Backup & Recovery, and Replication.",
    required_skills: ["Oracle DB", "SQL Server", "Database Tuning", "Backup & Recovery", "PL/SQL", "Replication"],
    location: "Dhaka",
    work_mode: "Hybrid",
    application_deadline: daysFromNow(43),
  },

  // --- 17. Network Engineering ---
  {
    id: "11111111-1111-4111-8111-111111111136",
    company_name: "MetroLink Telecom",
    domain: "Network Engineering",
    job_title: "Senior Network Infrastructure Engineer",
    description:
      "Design and operate carrier-grade networks using Cisco, Routing & Switching, BGP, OSPF, VLAN, and SD-WAN.",
    required_skills: ["Cisco", "Routing & Switching", "BGP", "OSPF", "VLAN", "SD-WAN"],
    location: "Dhaka",
    work_mode: "On-site",
    application_deadline: daysFromNow(39),
  },

  // --- 18. IT Support & System Administration ---
  {
    id: "11111111-1111-4111-8111-111111111137",
    company_name: "GlobalDesk IT Services",
    domain: "IT Support & System Administration",
    job_title: "Systems Administrator & IT Support Lead",
    description:
      "Administer enterprise identity and virtualization using Active Directory, Windows Server, VMware, PowerShell, and Office 365.",
    required_skills: ["Active Directory", "Windows Server", "VMware", "PowerShell", "Office 365", "Help Desk"],
    location: "Dhaka",
    work_mode: "On-site",
    application_deadline: daysFromNow(34),
  },

  // --- 19. Human Resources (HR) ---
  {
    id: "11111111-1111-4111-8111-111111111138",
    company_name: "PeopleFirst Advisory",
    domain: "Human Resources (HR)",
    job_title: "HR Business Partner & Talent Lead",
    description:
      "Lead end-to-end Talent Acquisition, HRIS operations, Payroll Management, Employee Relations, and Performance Management.",
    required_skills: ["Talent Acquisition", "HRIS", "Payroll Management", "Employee Relations", "Performance Management", "Onboarding"],
    location: "Dhaka",
    work_mode: "Hybrid",
    application_deadline: daysFromNow(36),
  },

  // --- 20. Sales & Business Development ---
  {
    id: "11111111-1111-4111-8111-111111111139",
    company_name: "Velocity Enterprise Sales",
    domain: "Sales & Business Development",
    job_title: "Enterprise B2B Sales & Growth Manager",
    description:
      "Drive enterprise revenue through B2B Sales, Lead Generation, Salesforce, Account Management, and Contract Negotiation.",
    required_skills: ["B2B Sales", "Lead Generation", "Salesforce", "Account Management", "Pipeline Management", "Contract Negotiation"],
    location: "Dhaka",
    work_mode: "Hybrid",
    application_deadline: daysFromNow(40),
  },

  // --- 21. Project Management ---
  {
    id: "11111111-1111-4111-8111-111111111140",
    company_name: "PrimeDelivery Consulting",
    domain: "Project Management",
    job_title: "Senior Technical Project Manager (PMP / Agile)",
    description:
      "Deliver cross-functional programs on schedule using Project Management, Agile, Scrum, PMP, Stakeholder Management, and Jira.",
    required_skills: ["Project Management", "Agile", "Scrum", "PMP", "Stakeholder Management", "Jira"],
    location: "Dhaka",
    work_mode: "Hybrid",
    application_deadline: daysFromNow(45),
  },

  // --- 22. Supply Chain & Logistics ---
  {
    id: "11111111-1111-4111-8111-111111111141",
    company_name: "TransGlobal Logistics",
    domain: "Supply Chain & Logistics",
    job_title: "Supply Chain & Procurement Manager",
    description:
      "Optimize global distribution via Supply Chain Management, Inventory Management, Procurement, Warehouse Management, and Demand Forecasting.",
    required_skills: ["Supply Chain Management", "Inventory Management", "Procurement", "Warehouse Management", "Demand Forecasting", "Vendor Management"],
    location: "Dhaka",
    work_mode: "On-site",
    application_deadline: daysFromNow(41),
  },

  // --- 23. Operations Management ---
  {
    id: "11111111-1111-4111-8111-111111111142",
    company_name: "Optima Operations Group",
    domain: "Operations Management",
    job_title: "Head of Business Operations & Process Excellence",
    description:
      "Scale operational efficiency with Operations Management, Process Improvement, Lean Six Sigma, KPI Tracking, and SOP Development.",
    required_skills: ["Operations Management", "Process Improvement", "Lean Six Sigma", "KPI Tracking", "SOP Development", "Resource Planning"],
    location: "Dhaka",
    work_mode: "Hybrid",
    application_deadline: daysFromNow(38),
  },

  // --- 24. Customer Success & Support ---
  {
    id: "11111111-1111-4111-8111-111111111143",
    company_name: "ClientJoy SaaS",
    domain: "Customer Success & Support",
    job_title: "Customer Success & Retention Specialist",
    description:
      "Maximize Net Revenue Retention using Zendesk, Customer Retention, SLA Management, Client Onboarding, and Intercom.",
    required_skills: ["Zendesk", "Customer Retention", "SLA Management", "Client Onboarding", "Intercom", "CSAT"],
    location: "Remote",
    work_mode: "Remote",
    application_deadline: daysFromNow(33),
  },

  // --- 25. Technical Writing ---
  {
    id: "11111111-1111-4111-8111-111111111144",
    company_name: "DocuCraft Developer Platforms",
    domain: "Technical Writing",
    job_title: "Senior Technical Writer & API Doc Specialist",
    description:
      "Author developer portals and SDK guides using Technical Documentation, API Documentation, Markdown, Swagger, and Confluence.",
    required_skills: ["Technical Documentation", "API Documentation", "Markdown", "Swagger", "Confluence", "Copy Editing"],
    location: "Remote",
    work_mode: "Remote",
    application_deadline: daysFromNow(47),
  },

  // --- 26. Graphic Design & Multimedia ---
  {
    id: "11111111-1111-4111-8111-111111111145",
    company_name: "VividCanvas Creative",
    domain: "Graphic Design & Multimedia",
    job_title: "Senior Brand & Motion Graphic Designer",
    description:
      "Create visual campaigns and motion assets using Photoshop, Illustrator, InDesign, Brand Identity, Typography, and Motion Graphics.",
    required_skills: ["Photoshop", "Illustrator", "InDesign", "Brand Identity", "Typography", "Motion Graphics"],
    location: "Dhaka",
    work_mode: "Hybrid",
    application_deadline: daysFromNow(35),
  },

  // --- 27. E-Commerce Management ---
  {
    id: "11111111-1111-4111-8111-111111111146",
    company_name: "CartScale Commerce",
    domain: "E-Commerce Management",
    job_title: "E-Commerce Storefront & Marketplace Manager",
    description:
      "Manage multi-channel digital storefronts with Shopify, WooCommerce, Amazon FBA, Merchandising, and Product Cataloging.",
    required_skills: ["Shopify", "WooCommerce", "Amazon FBA", "Merchandising", "Product Cataloging", "Payment Gateways"],
    location: "Remote",
    work_mode: "Remote",
    application_deadline: daysFromNow(42),
  },

  // --- 28. Healthcare & Medical Informatics ---
  {
    id: "11111111-1111-4111-8111-111111111147",
    company_name: "MedBridge Health Systems",
    domain: "Healthcare & Medical Informatics",
    job_title: "Health Informatics & EHR Integration Specialist",
    description:
      "Implement interoperable hospital data pipelines with HL7, FHIR, Electronic Health Records, HIPAA Compliance, and Clinical Data Analysis.",
    required_skills: ["HL7", "FHIR", "Electronic Health Records", "HIPAA Compliance", "Clinical Data Analysis", "ICD-10"],
    location: "Remote",
    work_mode: "Remote",
    application_deadline: daysFromNow(48),
  },

  // --- 29. Bioinformatics & Computational Biology ---
  {
    id: "11111111-1111-4111-8111-111111111148",
    company_name: "GeneVantage Labs",
    domain: "Bioinformatics & Computational Biology",
    job_title: "Computational Biologist & Genomics Scientist",
    description:
      "Analyze high-throughput sequencing data using Genomics, Biopython, RNA-Seq, Sequence Alignment, Nextflow, and BLAST.",
    required_skills: ["Genomics", "Biopython", "RNA-Seq", "Sequence Alignment", "Nextflow", "BLAST"],
    location: "Remote",
    work_mode: "Remote",
    application_deadline: daysFromNow(52),
  },

  // --- 30. Civil & Structural Engineering ---
  {
    id: "11111111-1111-4111-8111-111111111149",
    company_name: "StructuraBuild Engineering",
    domain: "Civil & Structural Engineering",
    job_title: "Senior Structural & BIM Design Engineer",
    description:
      "Lead commercial infrastructure design using AutoCAD, Revit, STAAD.Pro, Structural Analysis, ETABS, and BIM.",
    required_skills: ["AutoCAD", "Revit", "STAAD.Pro", "Structural Analysis", "ETABS", "BIM"],
    location: "Dhaka",
    work_mode: "On-site",
    application_deadline: daysFromNow(44),
  },

  // --- 31. Mechanical Engineering ---
  {
    id: "11111111-1111-4111-8111-111111111150",
    company_name: "AeroMech Industrial",
    domain: "Mechanical Engineering",
    job_title: "Mechanical Design & FEA Simulation Engineer",
    description:
      "Design industrial assemblies and thermal systems using SolidWorks, ANSYS, Thermodynamics, Finite Element Analysis, and HVAC Design.",
    required_skills: ["SolidWorks", "ANSYS", "Thermodynamics", "Finite Element Analysis", "HVAC Design", "CATIA"],
    location: "Dhaka",
    work_mode: "On-site",
    application_deadline: daysFromNow(40),
  },

  // --- 32. Electrical & Electronics Engineering ---
  {
    id: "11111111-1111-4111-8111-111111111151",
    company_name: "VoltGrid Automation",
    domain: "Electrical & Electronics Engineering",
    job_title: "Electrical Power & PLC Automation Engineer",
    description:
      "Design industrial control and power distribution systems with MATLAB, Simulink, PLC Programming, Power Systems, and SCADA.",
    required_skills: ["MATLAB", "Simulink", "PLC Programming", "Power Systems", "SCADA", "Circuit Analysis"],
    location: "Dhaka",
    work_mode: "On-site",
    application_deadline: daysFromNow(45),
  },

  // --- 33. Legal & Corporate Compliance ---
  {
    id: "11111111-1111-4111-8111-111111111152",
    company_name: "LexShield Corporate Counsel",
    domain: "Legal & Corporate Compliance",
    job_title: "Corporate Counsel & Regulatory Compliance Lead",
    description:
      "Oversee commercial governance using Corporate Law, Contract Drafting, Regulatory Compliance, Legal Research, GDPR, and Due Diligence.",
    required_skills: ["Corporate Law", "Contract Drafting", "Regulatory Compliance", "Legal Research", "GDPR", "Due Diligence"],
    location: "Dhaka",
    work_mode: "Hybrid",
    application_deadline: daysFromNow(39),
  },

  // --- 34. Education & Instructional Design ---
  {
    id: "11111111-1111-4111-8111-111111111153",
    company_name: "EduSpark Learning",
    domain: "Education & Instructional Design",
    job_title: "Instructional Designer & Curriculum Specialist",
    description:
      "Design interactive digital courses using Instructional Design, Curriculum Design, E-Learning, Articulate Storyline, Moodle, and SCORM.",
    required_skills: ["Instructional Design", "Curriculum Design", "E-Learning", "Articulate Storyline", "Moodle", "SCORM"],
    location: "Remote",
    work_mode: "Remote",
    application_deadline: daysFromNow(36),
  },

  // --- 35. Content Creation & Video Production ---
  {
    id: "11111111-1111-4111-8111-111111111154",
    company_name: "FramePulse Studios",
    domain: "Content Creation & Video Production",
    job_title: "Senior Video Producer & Post-Production Editor",
    description:
      "Direct and edit high-retention digital video content using Premiere Pro, DaVinci Resolve, After Effects, Scriptwriting, and Color Grading.",
    required_skills: ["Premiere Pro", "DaVinci Resolve", "After Effects", "Scriptwriting", "Color Grading", "Storyboarding"],
    location: "Dhaka",
    work_mode: "Hybrid",
    application_deadline: daysFromNow(34),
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
    proficiency_level: "High",
    priority: "High",
    progress: 20,
    reason: "High proficiency required in Software Engineering (domain_skill).",
  },
  {
    skill: "TypeScript",
    proficiency_level: "High",
    priority: "High",
    progress: 20,
    reason: "High proficiency required in Frontend Development (domain_skill).",
  },
  {
    skill: "Docker",
    proficiency_level: "Medium",
    priority: "Medium",
    progress: 45,
    reason: "Standard containerization requirement across engineering domains.",
  },
];
