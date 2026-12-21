// Dummy dataset shared across pages, persisted to localStorage so added
// projects survive a page reload. Not a real backend.

// A `rate` (charge-out day rate) field is read by the project detail view
// but is left unset until real rate data is available.
const DEFAULT_PEOPLE = [
  { id: "chris",       name: "Chris",     level: "Chief Consulting Officer" },
  { id: "matt",        name: "Matt",      level: "Executive Director" },
  { id: "priya",       name: "Priya",     level: "Executive Director" },
  { id: "daniel-j",    name: "Daniel J",  level: "Executive Director" },
  { id: "reuben",      name: "Reuben",    level: "Senior Manager" },
  { id: "daniel",      name: "Daniel",    level: "Senior Manager" },
  { id: "nadia",       name: "Nadia",     level: "Senior Manager" },
  { id: "oliver",      name: "Oliver",    level: "Senior Manager" },
  { id: "farah",       name: "Farah",     level: "Senior Manager" },
  { id: "tom-h",       name: "Tom H",     level: "Senior Manager" },
  { id: "ruth",        name: "Ruth",      level: "Senior Manager" },
  { id: "ravi",        name: "Ravi",      level: "Senior Manager" },
  { id: "lucas",       name: "Lucas",     level: "Senior Consultant" },
  { id: "hannah",      name: "Hannah",    level: "Senior Consultant" },
  { id: "jay",         name: "Jay",       level: "Senior Consultant" },
  { id: "amara",       name: "Amara",     level: "Senior Consultant" },
  { id: "callum",      name: "Callum",    level: "Senior Consultant" },
  { id: "ines",        name: "Ines",      level: "Senior Consultant" },
  { id: "marcus",      name: "Marcus",    level: "Senior Consultant" },
  { id: "yusuf",       name: "Yusuf",     level: "Senior Consultant" },
  { id: "elena",       name: "Elena",     level: "Senior Consultant" },
  { id: "rory",        name: "Rory",      level: "Senior Consultant" },
  { id: "saskia",      name: "Saskia",    level: "Senior Consultant" },
  { id: "tara",        name: "Tara",      level: "Senior Consultant" },
  { id: "owen",        name: "Owen",      level: "Senior Consultant" },
  { id: "lena",        name: "Lena",      level: "Senior Consultant" },
  { id: "vikram",      name: "Vikram",    level: "Senior Consultant" },
  { id: "orla",        name: "Orla",      level: "Senior Consultant" },
  { id: "alice",       name: "Alice",     level: "Consultant" },
  { id: "sophie",      name: "Sophie",    level: "Consultant" },
  { id: "noor",        name: "Noor",      level: "Consultant" },
  { id: "felix",       name: "Felix",     level: "Consultant" },
  { id: "dara",        name: "Dara",      level: "Consultant" },
  { id: "leo",         name: "Leo",       level: "Consultant" },
  { id: "mina",        name: "Mina",      level: "Consultant" },
  { id: "theo",        name: "Theo",      level: "Consultant" },
  { id: "anya",        name: "Anya",      level: "Consultant" },
  { id: "kofi",        name: "Kofi",      level: "Consultant" },
  { id: "ruby",        name: "Ruby",      level: "Consultant" },
  { id: "jonas",       name: "Jonas",     level: "Consultant" },
  { id: "clara",       name: "Clara",     level: "Consultant" },
  { id: "bea",         name: "Bea",       level: "Consultant" },
  { id: "niall",       name: "Niall",     level: "Consultant" },
  { id: "esme",        name: "Esme",      level: "Consultant" },
  { id: "toby",        name: "Toby",      level: "Consultant" },
  { id: "freya",       name: "Freya",     level: "Consultant" },
  { id: "grace",       name: "Grace",     level: "Analyst" },
  { id: "ben",         name: "Ben",       level: "Analyst" },
  { id: "iris",        name: "Iris",      level: "Analyst" },
  { id: "omar",        name: "Omar",      level: "Analyst" },
  { id: "zara",        name: "Zara",      level: "Analyst" },
  { id: "hugo",        name: "Hugo",      level: "Analyst" },
  { id: "nina",        name: "Nina",      level: "Analyst" },
  { id: "seb",         name: "Seb",       level: "Analyst" },
];

// Seniority order. Not currently read by the UI — kept as the canonical
// ranking for whenever levels need ordering again.
const LEVEL_ORDER = [
  "Chief Consulting Officer",
  "Executive Director",
  "Senior Manager",
  "Senior Consultant",
  "Consultant",
  "Analyst",
];

// People are read-only in the app: headcount is owned upstream and will be
// synced from Rippling. The storage read stays so a future sync can cache
// into it without changing every caller.
const PEOPLE_STORAGE_KEY = "advisory-app-people-v3";

function getPeople() {
  var stored = localStorage.getItem(PEOPLE_STORAGE_KEY);
  if (stored) return JSON.parse(stored);
  return DEFAULT_PEOPLE;
}

function savePeople(people) {
  localStorage.setItem(PEOPLE_STORAGE_KEY, JSON.stringify(people));
}

// Kept for pages/scripts that still reference PEOPLE directly.
const PEOPLE = getPeople();

// Opportunity board stages, driven by likelihood of success. Only work likely to
// land is tracked here, so the lowest stage also catches anything below its floor.
const OPPORTUNITY_STAGES = [
  { id: "proposal",   label: "Proposal",         tag: "sky",  accent: "#85A8E3", minLikelihood: 50,  range: "50%" },
  { id: "tentative",  label: "Tentative",        tag: "clay", accent: "#E2832E", minLikelihood: 70,  range: "70%" },
  { id: "verbal",     label: "Verbal agreement", tag: "moss", accent: "#ACB74A", minLikelihood: 90,  range: "90%" },
  { id: "won",        label: "Won",              tag: "moss", accent: "#6F7D2E", minLikelihood: 100, range: null },
];

function stageForLikelihood(likelihood) {
  var value = likelihood == null ? 0 : likelihood;
  var stage = OPPORTUNITY_STAGES[0];
  OPPORTUNITY_STAGES.forEach(function (s) {
    if (value >= s.minLikelihood) stage = s;
  });
  return stage.id;
}

const DEFAULT_PROJECTS = [
  // Schroders
  { id: "pricing",                 client: "Schroders",   name: "Pricing",                         likelihood: 100,  value: 721000,  startDate: "2026-06-01",  endDate: "2027-03-31",  linkedOpportunityId: null },
  { id: "integration",             client: "Schroders",   name: "Integration",                     likelihood: 100,  value: 419000,  startDate: "2026-08-01",  endDate: "2027-01-31",  linkedOpportunityId: null },
  { id: "reserving-review",        client: "Schroders",   name: "Reserving Review",                likelihood: 100,  value: 199000,  startDate: "2026-09-01",  endDate: "2026-12-18",  linkedOpportunityId: null },
  { id: "capital-modelling",       client: "Schroders",   name: "Capital Modelling",               likelihood: 100,  value: 377000,  startDate: "2026-10-01",  endDate: "2027-02-26",  linkedOpportunityId: null },
  { id: "audit-support",           client: "Schroders",   name: "Audit Support",                   likelihood: 65,   value: 271000,  startDate: "2026-12-01",  endDate: "2027-04-30",  linkedOpportunityId: "integration" },
  { id: "esg-reporting",           client: "Schroders",   name: "ESG Reporting",                   likelihood: 90,   value: 253000,  startDate: "2027-01-11",  endDate: "2027-04-30",  linkedOpportunityId: null },
  { id: "fund-accounting",         client: "Schroders",   name: "Fund Accounting Review",          likelihood: 100,  value: 284000,  startDate: "2026-05-04",  endDate: "2026-09-25",  linkedOpportunityId: null },
  { id: "transfer-agency",         client: "Schroders",   name: "Transfer Agency Transition",      likelihood: 100,  value: 591000,  startDate: "2026-09-07",  endDate: "2027-01-29",  linkedOpportunityId: null },
  { id: "client-reporting",        client: "Schroders",   name: "Client Reporting Uplift",         likelihood: 100,  value: 428000,  startDate: "2026-10-12",  endDate: "2027-03-12",  linkedOpportunityId: null },
  { id: "op-resilience",           client: "Schroders",   name: "Operational Resilience",          likelihood: 100,  value: 263000,  startDate: "2027-01-04",  endDate: "2027-03-31",  linkedOpportunityId: null },
  { id: "custody-review",          client: "Schroders",   name: "Custody Review",                  likelihood: 55,   value: 305000,  startDate: "2027-02-01",  endDate: "2027-05-31",  linkedOpportunityId: null },
  { id: "reg-change",              client: "Schroders",   name: "Regulatory Change Support",       likelihood: 70,   value: 353000,  startDate: null,          endDate: null,          linkedOpportunityId: null },
  // LGIM
  { id: "risk-compliance",         client: "LGIM",        name: "Risk and Compliance",             likelihood: 100,  value: 535000,  startDate: "2026-11-01",  endDate: "2027-05-31",  linkedOpportunityId: null },
  { id: "data-quality-review",     client: "LGIM",        name: "Data Quality Review",             likelihood: 100,  value: 136000,  startDate: "2026-08-17",  endDate: "2026-11-27",  linkedOpportunityId: null },
  { id: "stress-testing",          client: "LGIM",        name: "Stress Testing",                  likelihood: 100,  value: 233000,  startDate: "2026-11-02",  endDate: "2027-02-26",  linkedOpportunityId: null },
  { id: "risk-appetite",           client: "LGIM",        name: "Risk Appetite Framework",         likelihood: 100,  value: 162000,  startDate: "2026-02-02",  endDate: "2026-05-29",  linkedOpportunityId: null },
  { id: "actuarial-review",        client: "LGIM",        name: "Actuarial Review",                likelihood: 55,   value: 217000,  startDate: null,          endDate: null,          linkedOpportunityId: null },
  { id: "ifrs17-support",          client: "LGIM",        name: "IFRS 17 Support",                 likelihood: 50,   value: 336000,  startDate: null,          endDate: null,          linkedOpportunityId: null },
  { id: "investment-reporting",    client: "LGIM",        name: "Investment Reporting",            likelihood: 100,  value: 261000,  startDate: "2026-04-13",  endDate: "2026-08-21",  linkedOpportunityId: null },
  { id: "liquidity-risk",          client: "LGIM",        name: "Liquidity Risk Framework",        likelihood: 100,  value: 428000,  startDate: "2026-09-14",  endDate: "2027-01-15",  linkedOpportunityId: null },
  { id: "prt-support",             client: "LGIM",        name: "Pension Risk Transfer Support",   likelihood: 100,  value: 452000,  startDate: "2026-11-09",  endDate: "2027-03-19",  linkedOpportunityId: null },
  { id: "climate-scenario",        client: "LGIM",        name: "Climate Scenario Analysis",       likelihood: 75,   value: 406000,  startDate: "2027-02-15",  endDate: "2027-06-30",  linkedOpportunityId: null },
  { id: "op-risk-review",          client: "LGIM",        name: "Operational Risk Review",         likelihood: 60,   value: 287000,  startDate: null,          endDate: null,          linkedOpportunityId: null },
  // RiverStone
  { id: "pc",                      client: "RiverStone",  name: "P&C",                             likelihood: 100,  value: 250000,  startDate: "2026-04-01",  endDate: "2026-08-31",  linkedOpportunityId: null },
  { id: "run-off-reserving",       client: "RiverStone",  name: "Run-off Reserving",               likelihood: 100,  value: 222000,  startDate: "2026-12-21",  endDate: "2027-04-09",  linkedOpportunityId: null },
  { id: "governance-review",       client: "RiverStone",  name: "Governance Review",               likelihood: 100,  value: 113000,  startDate: "2026-11-16",  endDate: "2027-02-12",  linkedOpportunityId: null },
  { id: "data-migration",          client: "RiverStone",  name: "Data Migration",                  likelihood: 70,   value: 315000,  startDate: null,          endDate: null,          linkedOpportunityId: "pc" },
  { id: "actuarial-function",      client: "RiverStone",  name: "Actuarial Function Support",      likelihood: 80,   value: 199000,  startDate: "2027-01-04",  endDate: "2027-03-26",  linkedOpportunityId: null },
  { id: "claims-reserving",        client: "RiverStone",  name: "Claims Reserving Review",         likelihood: 100,  value: 221000,  startDate: "2026-05-11",  endDate: "2026-09-18",  linkedOpportunityId: null },
  { id: "legacy-transfer",         client: "RiverStone",  name: "Legacy Portfolio Transfer",       likelihood: 100,  value: 504000,  startDate: "2026-10-05",  endDate: "2027-02-19",  linkedOpportunityId: null },
  { id: "solvency-monitoring",     client: "RiverStone",  name: "Solvency Monitoring",             likelihood: 100,  value: 293000,  startDate: "2026-12-07",  endDate: "2027-04-16",  linkedOpportunityId: null },
  { id: "capital-optimisation",    client: "RiverStone",  name: "Capital Optimisation",            likelihood: 70,   value: 356000,  startDate: "2027-01-25",  endDate: "2027-05-21",  linkedOpportunityId: null },
  { id: "data-remediation",        client: "RiverStone",  name: "Data Remediation",                likelihood: 55,   value: 265000,  startDate: null,          endDate: null,          linkedOpportunityId: null },
  // Aviva
  { id: "model-validation",        client: "Aviva",       name: "Model Validation",                likelihood: 100,  value: 164000,  startDate: "2026-09-15",  endDate: "2026-12-11",  linkedOpportunityId: null },
  { id: "solvency-reporting",      client: "Aviva",       name: "Solvency II Reporting",           likelihood: 100,  value: 251000,  startDate: "2026-12-14",  endDate: "2027-04-02",  linkedOpportunityId: null },
  { id: "policy-admin-check",      client: "Aviva",       name: "Policy Admin Health Check",       likelihood: 100,  value: 98000,  startDate: "2026-03-02",  endDate: "2026-06-26",  linkedOpportunityId: null },
  { id: "rms",                     client: "Aviva",       name: "RMS",                             likelihood: 60,   value: 307000,  startDate: null,          endDate: null,          linkedOpportunityId: null },
  { id: "regulatory-reporting",    client: "Aviva",       name: "Regulatory Reporting",            likelihood: 75,   value: 353000,  startDate: null,          endDate: null,          linkedOpportunityId: null },
  { id: "pricing-optimisation",    client: "Aviva",       name: "Pricing Optimisation",            likelihood: 60,   value: 295000,  startDate: "2027-01-18",  endDate: "2027-05-28",  linkedOpportunityId: null },
  { id: "capital-review",          client: "Aviva",       name: "Capital Review",                  likelihood: 55,   value: 231000,  startDate: null,          endDate: null,          linkedOpportunityId: null },
  { id: "claims-transformation",   client: "Aviva",       name: "Claims Transformation",           likelihood: 100,  value: 447000,  startDate: "2026-04-06",  endDate: "2026-08-28",  linkedOpportunityId: null },
  { id: "reinsurance-review",      client: "Aviva",       name: "Reinsurance Review",              likelihood: 100,  value: 296000,  startDate: "2026-09-01",  endDate: "2026-12-23",  linkedOpportunityId: null },
  { id: "underwriting-analytics",  client: "Aviva",       name: "Underwriting Analytics",          likelihood: 100,  value: 368000,  startDate: "2026-11-02",  endDate: "2027-03-26",  linkedOpportunityId: null },
  { id: "finance-tom",             client: "Aviva",       name: "Finance Target Operating Model",  likelihood: 100,  value: 555000,  startDate: "2026-12-07",  endDate: "2027-04-30",  linkedOpportunityId: null },
  { id: "longevity-basis",         client: "Aviva",       name: "Longevity Basis Review",          likelihood: 90,   value: 269000,  startDate: "2027-01-11",  endDate: "2027-04-16",  linkedOpportunityId: null },
  { id: "conduct-risk",            client: "Aviva",       name: "Conduct Risk Review",             likelihood: 50,   value: 247000,  startDate: null,          endDate: null,          linkedOpportunityId: null },
];
DEFAULT_PROJECTS.forEach(function (p) { p.phase = stageForLikelihood(p.likelihood); });

const PROJECTS_STORAGE_KEY = "advisory-app-projects-v6";

function getProjects() {
  var stored = localStorage.getItem(PROJECTS_STORAGE_KEY);
  // A copy of the defaults, so editing a project never rewrites DEFAULT_PROJECTS,
  // which the data editor's "Reset to defaults" relies on staying pristine.
  var projects = stored ? JSON.parse(stored) : JSON.parse(JSON.stringify(DEFAULT_PROJECTS));
  // Stage follows likelihood, so work it out fresh: saved data can predate a change to the bands.
  projects.forEach(function (p) { p.phase = stageForLikelihood(p.likelihood); });
  return projects;
}

function saveProjects(projects) {
  localStorage.setItem(PROJECTS_STORAGE_KEY, JSON.stringify(projects));
}

function addProject(project) {
  var projects = getProjects();
  project.id = project.name.toLowerCase().replace(/[^a-z0-9]+/g, "-") + "-" + Date.now();
  project.phase = stageForLikelihood(project.likelihood);
  projects.push(project);
  saveProjects(projects);
  return projects;
}

function updateProject(projectId, changes) {
  var projects = getProjects();
  var project = projects.find(function (p) { return p.id === projectId; });
  if (project) {
    Object.assign(project, changes);
    project.phase = stageForLikelihood(project.likelihood);
  }
  saveProjects(projects);
  return projects;
}

function removeProject(projectId) {
  var projects = getProjects().filter(function (p) { return p.id !== projectId; });
  saveProjects(projects);
  return projects;
}

// Build an id -> record lookup. Render loops must use this rather than calling
// getPeople()/getProjects() per row: at 250+ people that re-parses storage on
// every iteration and turns a render into an O(n^2) operation.
function indexById(records) {
  var index = {};
  records.forEach(function (r) { index[r.id] = r; });
  return index;
}

const DEFAULT_ACCOUNT_REVENUE = [
  { account: "Schroders",  value: 740000 },
  { account: "Aviva",      value: 520000 },
  { account: "LGIM",       value: 380000 },
  { account: "RiverStone", value: 290000 },
];

const ACCOUNT_REVENUE_STORAGE_KEY = "advisory-app-account-revenue-v2";

// Mutated in place rather than reassigned, so every existing reader of
// ACCOUNT_REVENUE (an array method call on the live binding) keeps working.
var ACCOUNT_REVENUE = (function () {
  var stored = localStorage.getItem(ACCOUNT_REVENUE_STORAGE_KEY);
  return stored ? JSON.parse(stored) : DEFAULT_ACCOUNT_REVENUE.slice();
})();

function saveAccountRevenue(rows) {
  ACCOUNT_REVENUE.length = 0;
  Array.prototype.push.apply(ACCOUNT_REVENUE, rows);
  localStorage.setItem(ACCOUNT_REVENUE_STORAGE_KEY, JSON.stringify(ACCOUNT_REVENUE));
}

// Resourcing: who's on what, and upcoming changes. Dummy data, "today" ~ Nov 2026.
//
// The book reads as though it has been run properly to this point: every signed
// project that is running, or starts shortly, has someone on it from its first
// day to its last. Nothing in the pipeline is staffed, because it is not sold
// yet — that, plus the handful of people between jobs, is what the Resourcing
// tab is for.
const DEFAULT_ASSIGNMENTS = [
  // Risk Appetite Framework — LGIM
  { personId: "lucas",     projectId: "risk-appetite",           start: "2026-02-02",  end: "2026-05-29" },
  { personId: "chris",     projectId: "risk-appetite",           start: "2026-02-02",  end: "2026-05-29" },
  { personId: "hannah",    projectId: "risk-appetite",           start: "2026-02-02",  end: "2026-05-29" },
  // Governance Review — RiverStone
  { personId: "lucas",     projectId: "governance-review",       start: "2026-11-16",  end: "2027-02-12" },
  { personId: "ines",      projectId: "governance-review",       start: "2026-11-16",  end: "2027-02-12" },
  { personId: "sophie",    projectId: "governance-review",       start: "2026-11-16",  end: "2027-02-12" },
  // Model Validation — Aviva
  { personId: "sophie",    projectId: "model-validation",        start: "2026-09-15",  end: "2026-11-06" },
  { personId: "priya",     projectId: "model-validation",        start: "2026-09-15",  end: "2026-12-11" },
  { personId: "hannah",    projectId: "model-validation",        start: "2026-09-15",  end: "2026-12-11" },
  // Fund Accounting Review — Schroders
  { personId: "ines",      projectId: "fund-accounting",         start: "2026-05-04",  end: "2026-09-25" },
  { personId: "daniel",    projectId: "fund-accounting",         start: "2026-05-04",  end: "2026-09-25" },
  { personId: "marcus",    projectId: "fund-accounting",         start: "2026-05-04",  end: "2026-09-25" },
  { personId: "dara",      projectId: "fund-accounting",         start: "2026-05-04",  end: "2026-09-25" },
  // Claims Reserving Review — RiverStone
  { personId: "hugo",      projectId: "claims-reserving",        start: "2026-05-11",  end: "2026-09-18" },
  { personId: "nadia",     projectId: "claims-reserving",        start: "2026-05-11",  end: "2026-09-18" },
  { personId: "yusuf",     projectId: "claims-reserving",        start: "2026-05-11",  end: "2026-09-18" },
  // Policy Admin Health Check — Aviva
  { personId: "matt",      projectId: "policy-admin-check",      start: "2026-03-02",  end: "2026-06-26" },
  // P&C — RiverStone
  { personId: "priya",     projectId: "pc",                      start: "2026-04-01",  end: "2026-08-31" },
  { personId: "jay",       projectId: "pc",                      start: "2026-04-01",  end: "2026-08-31" },
  // Claims Transformation — Aviva
  { personId: "daniel-j",  projectId: "claims-transformation",   start: "2026-04-06",  end: "2026-08-28" },
  { personId: "amara",     projectId: "claims-transformation",   start: "2026-04-06",  end: "2026-08-28" },
  { personId: "alice",     projectId: "claims-transformation",   start: "2026-04-06",  end: "2026-08-28" },
  { personId: "noor",      projectId: "claims-transformation",   start: "2026-04-06",  end: "2026-08-28" },
  // Investment Reporting — LGIM
  { personId: "reuben",    projectId: "investment-reporting",    start: "2026-04-13",  end: "2026-08-21" },
  { personId: "callum",    projectId: "investment-reporting",    start: "2026-04-13",  end: "2026-08-21" },
  { personId: "felix",     projectId: "investment-reporting",    start: "2026-04-13",  end: "2026-08-21" },
  // Pricing — Schroders
  { personId: "oliver",    projectId: "pricing",                 start: "2026-06-01",  end: "2026-11-27" },
  { personId: "elena",     projectId: "pricing",                 start: "2026-06-01",  end: "2026-12-04" },
  { personId: "leo",       projectId: "pricing",                 start: "2026-06-01",  end: "2027-03-31" },
  // Integration — Schroders
  { personId: "farah",     projectId: "integration",             start: "2026-08-01",  end: "2026-12-09" },
  { personId: "rory",      projectId: "integration",             start: "2026-08-01",  end: "2027-01-31" },
  { personId: "mina",      projectId: "integration",             start: "2026-08-01",  end: "2027-01-31" },
  // Data Quality Review — LGIM
  { personId: "tom-h",     projectId: "data-quality-review",     start: "2026-08-17",  end: "2026-11-27" },
  { personId: "saskia",    projectId: "data-quality-review",     start: "2026-08-17",  end: "2026-11-27" },
  // Reserving Review — Schroders
  { personId: "ruth",      projectId: "reserving-review",        start: "2026-09-01",  end: "2026-12-18" },
  { personId: "tara",      projectId: "reserving-review",        start: "2026-09-01",  end: "2026-12-18" },
  // Reinsurance Review — Aviva
  { personId: "ravi",      projectId: "reinsurance-review",      start: "2026-09-01",  end: "2026-12-23" },
  { personId: "owen",      projectId: "reinsurance-review",      start: "2026-09-01",  end: "2026-12-23" },
  { personId: "theo",      projectId: "reinsurance-review",      start: "2026-09-01",  end: "2026-12-23" },
  // Transfer Agency Transition — Schroders
  { personId: "chris",     projectId: "transfer-agency",         start: "2026-09-07",  end: "2027-01-29" },
  { personId: "lena",      projectId: "transfer-agency",         start: "2026-09-07",  end: "2027-01-29" },
  { personId: "anya",      projectId: "transfer-agency",         start: "2026-09-07",  end: "2027-01-29" },
  { personId: "kofi",      projectId: "transfer-agency",         start: "2026-09-07",  end: "2027-01-29" },
  { personId: "vikram",    projectId: "transfer-agency",         start: "2026-09-07",  end: "2027-01-29" },
  // Liquidity Risk Framework — LGIM
  { personId: "matt",      projectId: "liquidity-risk",          start: "2026-09-14",  end: "2027-01-15" },
  { personId: "orla",      projectId: "liquidity-risk",          start: "2026-09-14",  end: "2027-01-15" },
  { personId: "ruby",      projectId: "liquidity-risk",          start: "2026-09-14",  end: "2027-01-15" },
  { personId: "jonas",     projectId: "liquidity-risk",          start: "2026-09-14",  end: "2027-01-15" },
  // Capital Modelling — Schroders
  { personId: "daniel-j",  projectId: "capital-modelling",       start: "2026-10-01",  end: "2027-02-26" },
  { personId: "jay",       projectId: "capital-modelling",       start: "2026-10-01",  end: "2027-02-26" },
  { personId: "clara",     projectId: "capital-modelling",       start: "2026-10-01",  end: "2027-02-26" },
  // Legacy Portfolio Transfer — RiverStone
  { personId: "reuben",    projectId: "legacy-transfer",         start: "2026-10-05",  end: "2027-02-19" },
  { personId: "amara",     projectId: "legacy-transfer",         start: "2026-10-05",  end: "2027-02-19" },
  { personId: "bea",       projectId: "legacy-transfer",         start: "2026-10-05",  end: "2027-02-19" },
  { personId: "niall",     projectId: "legacy-transfer",         start: "2026-10-05",  end: "2027-02-19" },
  // Client Reporting Uplift — Schroders
  { personId: "daniel",    projectId: "client-reporting",        start: "2026-10-12",  end: "2027-03-12" },
  { personId: "callum",    projectId: "client-reporting",        start: "2026-10-12",  end: "2027-03-12" },
  { personId: "esme",      projectId: "client-reporting",        start: "2026-10-12",  end: "2027-03-12" },
  { personId: "toby",      projectId: "client-reporting",        start: "2026-10-12",  end: "2027-03-12" },
  // Risk and Compliance — LGIM
  { personId: "nadia",     projectId: "risk-compliance",         start: "2026-11-01",  end: "2027-05-31" },
  { personId: "marcus",    projectId: "risk-compliance",         start: "2026-11-01",  end: "2027-05-31" },
  { personId: "freya",     projectId: "risk-compliance",         start: "2026-11-01",  end: "2027-05-31" },
  // Stress Testing — LGIM
  { personId: "grace",     projectId: "stress-testing",          start: "2026-11-02",  end: "2027-02-26" },
  { personId: "yusuf",     projectId: "stress-testing",          start: "2026-11-02",  end: "2027-02-26" },
  // Underwriting Analytics — Aviva
  { personId: "ben",       projectId: "underwriting-analytics",  start: "2026-11-02",  end: "2027-03-26" },
  { personId: "iris",      projectId: "underwriting-analytics",  start: "2026-11-02",  end: "2027-03-26" },
  { personId: "omar",      projectId: "underwriting-analytics",  start: "2026-11-02",  end: "2027-03-26" },
  // Pension Risk Transfer Support — LGIM
  { personId: "zara",      projectId: "prt-support",             start: "2026-11-09",  end: "2027-03-19" },
  { personId: "nina",      projectId: "prt-support",             start: "2026-11-09",  end: "2027-03-19" },
  { personId: "seb",       projectId: "prt-support",             start: "2026-11-09",  end: "2027-03-19" },
  { personId: "alice",     projectId: "prt-support",             start: "2026-11-09",  end: "2027-03-19" },
  // Finance Target Operating Model — Aviva
  { personId: "tom-h",     projectId: "finance-tom",             start: "2026-12-07",  end: "2027-04-30" },
  { personId: "saskia",    projectId: "finance-tom",             start: "2026-12-07",  end: "2027-04-30" },
  { personId: "hugo",      projectId: "finance-tom",             start: "2026-12-07",  end: "2027-04-30" },
  { personId: "noor",      projectId: "finance-tom",             start: "2026-12-07",  end: "2027-04-30" },
  { personId: "felix",     projectId: "finance-tom",             start: "2026-12-07",  end: "2027-04-30" },
  // Solvency Monitoring — RiverStone
  { personId: "dara",      projectId: "solvency-monitoring",     start: "2026-12-07",  end: "2027-04-16" },
  // Solvency II Reporting — Aviva
  { personId: "priya",     projectId: "solvency-reporting",      start: "2026-12-14",  end: "2027-04-02" },
  { personId: "hannah",    projectId: "solvency-reporting",      start: "2026-12-14",  end: "2027-04-02" },
  // Run-off Reserving — RiverStone
  { personId: "ruth",      projectId: "run-off-reserving",       start: "2026-12-21",  end: "2027-04-09" },
  { personId: "tara",      projectId: "run-off-reserving",       start: "2026-12-21",  end: "2027-04-09" },
  // Operational Resilience — Schroders
  { personId: "ravi",      projectId: "op-resilience",           start: "2027-01-04",  end: "2027-03-31" },
  { personId: "owen",      projectId: "op-resilience",           start: "2027-01-04",  end: "2027-03-31" },
  { personId: "theo",      projectId: "op-resilience",           start: "2027-01-04",  end: "2027-03-31" },
];

const ASSIGNMENTS_STORAGE_KEY = "advisory-app-assignments-v3";

// Seeded from storage so an assignment made in the tool survives a reload.
// Mutated in place rather than reassigned, so every existing reader of
// ASSIGNMENTS keeps working against the same array.
var ASSIGNMENTS = (function () {
  var stored = localStorage.getItem(ASSIGNMENTS_STORAGE_KEY);
  return stored ? JSON.parse(stored) : DEFAULT_ASSIGNMENTS.slice();
})();

function saveAssignments() {
  localStorage.setItem(ASSIGNMENTS_STORAGE_KEY, JSON.stringify(ASSIGNMENTS));
}

function addAssignment(assignment) {
  ASSIGNMENTS.push(assignment);
  saveAssignments();
  return ASSIGNMENTS;
}

// Replaces the whole list (rather than appending), for the data editor where
// a row can be changed or removed as well as added.
function setAssignments(rows) {
  ASSIGNMENTS.length = 0;
  Array.prototype.push.apply(ASSIGNMENTS, rows);
  saveAssignments();
}

// Merge overlapping date ranges so someone double-booked is not counted twice.
function mergeRanges(ranges) {
  if (!ranges.length) return [];
  var sorted = ranges.slice().sort(function (a, b) { return a[0] - b[0]; });
  var out = [sorted[0].slice()];
  sorted.slice(1).forEach(function (r) {
    var last = out[out.length - 1];
    if (r[0] <= last[1]) last[1] = Math.max(last[1], r[1]);
    else out.push(r.slice());
  });
  return out;
}

// The first day from `from` (a Date at midnight) that a dated project has nobody on
// it, or null when there's nothing to find: no dates to measure against, already
// finished, or staffed from start to end. One definition, shared by the Resourcing
// tab's "Projects needing resourcing" and the opportunity board, so they always agree.
//
// "Nobody on it" is deliberately a question of zero cover, not of headcount: the app
// holds no view on how many people a project ought to have, so dropping from three
// people to two is a resourcing decision, not a gap. `ignore` leaves one assignment
// out, which is how a removal can be checked before it is made.
function firstUncoveredDate(p, from, ignore) {
  if (!p.startDate || !p.endDate) return null;
  var start = new Date(p.startDate);
  var end = new Date(p.endDate);
  if (end < from) return null;

  // Only the part of the run still ahead of us matters; a gap last month
  // cannot be resourced now.
  var begin = start > from ? start : from;
  var to = new Date(end.getTime() + 86400000);          // exclusive bound
  if (to <= begin) return null;

  var booked = mergeRanges(ASSIGNMENTS.filter(function (a) {
    return a.projectId === p.id && a !== ignore;
  }).map(function (a) {
    var s = new Date(a.start);
    var e = a.end ? new Date(new Date(a.end).getTime() + 86400000) : to;
    return [Math.max(s, begin), Math.min(e, to)];
  }).filter(function (r) { return r[1] > r[0]; }));

  var cursor = begin.getTime();
  for (var i = 0; i < booked.length; i++) {
    if (booked[i][0] > cursor) break;
    cursor = Math.max(cursor, booked[i][1]);
  }
  return cursor >= to.getTime() ? null : new Date(cursor);
}

// Booked leave, inclusive of both dates. Time here is capacity that can't be
// billed, so it explains part of a month's figure.
const DEFAULT_ABSENCES = [
  { personId: "reuben",    start: "2026-10-26", end: "2026-10-30", type: "Annual leave" },
  { personId: "matt",      start: "2026-10-19", end: "2026-10-23", type: "Annual leave" },
  { personId: "hannah",    start: "2026-10-19", end: "2026-10-23", type: "Annual leave" },
  { personId: "ben",       start: "2026-11-23", end: "2026-11-27", type: "Annual leave" },
  { personId: "nadia",     start: "2026-11-16", end: "2026-11-20", type: "Annual leave" },
  { personId: "amara",     start: "2026-11-09", end: "2026-11-13", type: "Annual leave" },
  { personId: "felix",     start: "2026-11-30", end: "2026-12-04", type: "Annual leave" },
  { personId: "grace",     start: "2026-12-14", end: "2026-12-18", type: "Annual leave" },
  { personId: "chris",     start: "2026-12-21", end: "2026-12-31", type: "Annual leave" },
  { personId: "lucas",     start: "2026-12-24", end: "2026-12-31", type: "Annual leave" },
  { personId: "daniel",    start: "2026-12-21", end: "2026-12-31", type: "Annual leave" },
  { personId: "priya",     start: "2026-12-21", end: "2026-12-31", type: "Annual leave" },
  { personId: "oliver",    start: "2027-01-11", end: "2027-01-15", type: "Annual leave" },
  { personId: "mina",      start: "2027-02-15", end: "2027-02-19", type: "Annual leave" },
  { personId: "iris",      start: "2027-02-08", end: "2027-02-12", type: "Annual leave" },
  { personId: "callum",    start: "2027-03-01", end: "2027-03-05", type: "Annual leave" },
];

const ABSENCES_STORAGE_KEY = "advisory-app-absences-v3";

var ABSENCES = (function () {
  var stored = localStorage.getItem(ABSENCES_STORAGE_KEY);
  return stored ? JSON.parse(stored) : DEFAULT_ABSENCES.slice();
})();

function saveAbsences(rows) {
  ABSENCES.length = 0;
  Array.prototype.push.apply(ABSENCES, rows);
  localStorage.setItem(ABSENCES_STORAGE_KEY, JSON.stringify(ABSENCES));
}

// `project` on a joiner is what they're resourced to start on; on a leaver it's
// what they're rolling off (both optional). backfillRequired only applies to leavers.
const DEFAULT_JOINERS_LEAVERS = [
  { name: "Ally",  type: "joiner", level: "Analyst",           date: "2026-11-23", project: "Governance Review" },
  { name: "Sam",   type: "joiner", level: "Analyst",           date: "2026-12-01", project: null },
  { name: "Priya R", type: "joiner", level: "Senior Consultant", date: "2026-12-07", project: "Solvency Monitoring" },
  { name: "Tom",   type: "leaver", level: "Consultant",        date: "2026-09-30", project: "Integration", backfillRequired: true },
  { name: "Mia",   type: "leaver", level: "Consultant",        date: "2026-11-13", project: "Capital Modelling", backfillRequired: true },
  { name: "Harvey", type: "leaver", level: "Senior Manager",   date: "2026-12-18", project: "Transfer Agency Transition", backfillRequired: true },
];

const JOINERS_LEAVERS_STORAGE_KEY = "advisory-app-joiners-leavers-v3";

var JOINERS_LEAVERS = (function () {
  var stored = localStorage.getItem(JOINERS_LEAVERS_STORAGE_KEY);
  return stored ? JSON.parse(stored) : DEFAULT_JOINERS_LEAVERS.slice();
})();

function saveJoinersLeavers(rows) {
  JOINERS_LEAVERS.length = 0;
  Array.prototype.push.apply(JOINERS_LEAVERS, rows);
  localStorage.setItem(JOINERS_LEAVERS_STORAGE_KEY, JSON.stringify(JOINERS_LEAVERS));
}
