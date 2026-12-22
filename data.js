// Data for the dashboard, in the shape the two Excel workbooks hold it.
//
// SAMPLE_DATA below is dummy data standing in for the workbooks until loading is
// settled: one object per workbook row, with the same columns. Whatever supplies
// the data later (the real workbooks, a database) only has to produce this shape
// and hand it to applyDataset(); nothing else in the app changes.
//
//   people       People workbook (HR): email, name, level, start, end
//   projects     Commercial workbook, Projects tab
//   assignments  Commercial workbook, Assignments tab. `who` is a person's name,
//                or a role marked "(TBC)" when nobody is named yet. A blank start
//                or end means the project's own date.
//
// Edits made in the dashboard are kept by Store (below), in this browser only.

const SAMPLE_DATA = {
  people: [
    { email: "chris@novatus.example", name: "Chris", level: "Chief Consulting Officer", start: "2016-09-02", end: null },
    { email: "matt@novatus.example", name: "Matt", level: "Executive Director", start: "2016-07-24", end: null },
    { email: "priya@novatus.example", name: "Priya", level: "Executive Director", start: "2016-07-02", end: null },
    { email: "daniel-j@novatus.example", name: "Daniel J", level: "Executive Director", start: "2018-02-02", end: null },
    { email: "reuben@novatus.example", name: "Reuben", level: "Senior Manager", start: "2017-11-04", end: null },
    { email: "daniel@novatus.example", name: "Daniel", level: "Senior Manager", start: "2018-04-25", end: null },
    { email: "nadia@novatus.example", name: "Nadia", level: "Senior Manager", start: "2020-08-15", end: null },
    { email: "oliver@novatus.example", name: "Oliver", level: "Senior Manager", start: "2019-07-26", end: null },
    { email: "farah@novatus.example", name: "Farah", level: "Senior Manager", start: "2017-11-13", end: null },
    { email: "tom-h@novatus.example", name: "Tom H", level: "Senior Manager", start: "2020-10-21", end: null },
    { email: "ruth@novatus.example", name: "Ruth", level: "Senior Manager", start: "2018-03-05", end: null },
    { email: "ravi@novatus.example", name: "Ravi", level: "Senior Manager", start: "2018-04-15", end: null },
    { email: "lucas@novatus.example", name: "Lucas", level: "Senior Consultant", start: "2021-07-11", end: null },
    { email: "hannah@novatus.example", name: "Hannah", level: "Senior Consultant", start: "2020-08-07", end: null },
    { email: "jay@novatus.example", name: "Jay", level: "Senior Consultant", start: "2020-11-26", end: null },
    { email: "amara@novatus.example", name: "Amara", level: "Senior Consultant", start: "2020-04-19", end: null },
    { email: "callum@novatus.example", name: "Callum", level: "Senior Consultant", start: "2021-08-02", end: null },
    { email: "ines@novatus.example", name: "Ines", level: "Senior Consultant", start: "2019-03-06", end: null },
    { email: "marcus@novatus.example", name: "Marcus", level: "Senior Consultant", start: "2023-01-25", end: null },
    { email: "yusuf@novatus.example", name: "Yusuf", level: "Senior Consultant", start: "2021-11-19", end: null },
    { email: "elena@novatus.example", name: "Elena", level: "Senior Consultant", start: "2020-12-26", end: null },
    { email: "rory@novatus.example", name: "Rory", level: "Senior Consultant", start: "2019-10-05", end: null },
    { email: "saskia@novatus.example", name: "Saskia", level: "Senior Consultant", start: "2019-06-14", end: null },
    { email: "tara@novatus.example", name: "Tara", level: "Senior Consultant", start: "2022-07-10", end: null },
    { email: "owen@novatus.example", name: "Owen", level: "Senior Consultant", start: "2023-01-29", end: null },
    { email: "lena@novatus.example", name: "Lena", level: "Senior Consultant", start: "2021-09-12", end: null },
    { email: "vikram@novatus.example", name: "Vikram", level: "Senior Consultant", start: "2019-03-22", end: null },
    { email: "orla@novatus.example", name: "Orla", level: "Senior Consultant", start: "2022-07-21", end: null },
    { email: "alice@novatus.example", name: "Alice", level: "Consultant", start: "2021-09-27", end: null },
    { email: "sophie@novatus.example", name: "Sophie", level: "Consultant", start: "2025-07-12", end: null },
    { email: "noor@novatus.example", name: "Noor", level: "Consultant", start: "2024-06-17", end: null },
    { email: "felix@novatus.example", name: "Felix", level: "Consultant", start: "2023-08-01", end: null },
    { email: "dara@novatus.example", name: "Dara", level: "Consultant", start: "2021-12-07", end: null },
    { email: "leo@novatus.example", name: "Leo", level: "Consultant", start: "2021-03-17", end: null },
    { email: "mina@novatus.example", name: "Mina", level: "Consultant", start: "2022-07-17", end: null },
    { email: "theo@novatus.example", name: "Theo", level: "Consultant", start: "2023-12-01", end: null },
    { email: "anya@novatus.example", name: "Anya", level: "Consultant", start: "2025-02-07", end: null },
    { email: "kofi@novatus.example", name: "Kofi", level: "Consultant", start: "2021-01-08", end: null },
    { email: "ruby@novatus.example", name: "Ruby", level: "Consultant", start: "2023-09-05", end: null },
    { email: "jonas@novatus.example", name: "Jonas", level: "Consultant", start: "2025-01-09", end: null },
    { email: "clara@novatus.example", name: "Clara", level: "Consultant", start: "2024-09-27", end: null },
    { email: "bea@novatus.example", name: "Bea", level: "Consultant", start: "2022-12-03", end: null },
    { email: "niall@novatus.example", name: "Niall", level: "Consultant", start: "2021-09-30", end: null },
    { email: "esme@novatus.example", name: "Esme", level: "Consultant", start: "2021-02-18", end: null },
    { email: "toby@novatus.example", name: "Toby", level: "Consultant", start: "2021-04-04", end: null },
    { email: "freya@novatus.example", name: "Freya", level: "Consultant", start: "2024-11-27", end: null },
    { email: "grace@novatus.example", name: "Grace", level: "Analyst", start: "2025-03-10", end: null },
    { email: "ben@novatus.example", name: "Ben", level: "Analyst", start: "2023-05-27", end: null },
    { email: "iris@novatus.example", name: "Iris", level: "Analyst", start: "2023-11-15", end: null },
    { email: "omar@novatus.example", name: "Omar", level: "Analyst", start: "2025-09-12", end: null },
    { email: "zara@novatus.example", name: "Zara", level: "Analyst", start: "2024-01-05", end: null },
    { email: "hugo@novatus.example", name: "Hugo", level: "Analyst", start: "2025-04-07", end: null },
    { email: "nina@novatus.example", name: "Nina", level: "Analyst", start: "2023-07-03", end: null },
    { email: "seb@novatus.example", name: "Seb", level: "Analyst", start: "2023-02-26", end: null },
    { email: "ally@novatus.example", name: "Ally", level: "Analyst", start: "2027-01-11", end: null },
    { email: "sam@novatus.example", name: "Sam", level: "Analyst", start: "2027-02-01", end: null },
    { email: "priya-r@novatus.example", name: "Priya R", level: "Senior Consultant", start: "2027-02-15", end: null },
    { email: "tom@novatus.example", name: "Tom", level: "Consultant", start: "2022-02-28", end: "2027-01-08" },
    { email: "mia@novatus.example", name: "Mia", level: "Consultant", start: "2021-12-28", end: "2027-01-29" },
    { email: "harvey@novatus.example", name: "Harvey", level: "Senior Manager", start: "2017-02-05", end: "2027-02-26" },
  ],

  projects: [
    { account: "Schroders", name: "Pricing", status: "Active", probability: null, start: "2026-06-01", end: "2027-03-31", feeType: "T&M", fixedFee: null },
    { account: "Schroders", name: "Integration", status: "Active", probability: null, start: "2026-08-01", end: "2027-01-31", feeType: "T&M", fixedFee: null },
    { account: "Schroders", name: "Reserving Review", status: "Active", probability: null, start: "2026-09-01", end: "2026-12-18", feeType: "Fixed Fee", fixedFee: 199000 },
    { account: "Schroders", name: "Capital Modelling", status: "Active", probability: null, start: "2026-10-01", end: "2027-02-26", feeType: "T&M", fixedFee: null },
    { account: "Schroders", name: "Audit Support", status: "Pipeline", probability: 0.65, start: "2026-12-01", end: "2027-04-30", feeType: "T&M", fixedFee: null },
    { account: "Schroders", name: "ESG Reporting", status: "Pipeline", probability: 0.9, start: "2027-01-11", end: "2027-04-30", feeType: "Fixed Fee", fixedFee: 253000 },
    { account: "Schroders", name: "Fund Accounting Review", status: "Active", probability: null, start: "2026-05-04", end: "2026-09-25", feeType: "T&M", fixedFee: null },
    { account: "Schroders", name: "Transfer Agency Transition", status: "Active", probability: null, start: "2026-09-07", end: "2027-01-29", feeType: "T&M", fixedFee: null },
    { account: "Schroders", name: "Client Reporting Uplift", status: "Active", probability: null, start: "2026-10-12", end: "2027-03-12", feeType: "Fixed Fee", fixedFee: 428000 },
    { account: "Schroders", name: "Operational Resilience", status: "Confirmed", probability: null, start: "2027-01-04", end: "2027-03-31", feeType: "T&M", fixedFee: null },
    { account: "Schroders", name: "Custody Review", status: "Pipeline", probability: 0.55, start: "2027-02-01", end: "2027-05-31", feeType: "T&M", fixedFee: null },
    { account: "Schroders", name: "Regulatory Change Support", status: "Pipeline", probability: 0.7, start: null, end: null, feeType: "T&M", fixedFee: null },
    { account: "LGIM", name: "Risk and Compliance", status: "Active", probability: null, start: "2026-11-01", end: "2027-05-31", feeType: "T&M", fixedFee: null },
    { account: "LGIM", name: "Data Quality Review", status: "Active", probability: null, start: "2026-08-17", end: "2026-11-27", feeType: "T&M", fixedFee: null },
    { account: "LGIM", name: "Stress Testing", status: "Active", probability: null, start: "2026-11-02", end: "2027-02-26", feeType: "Fixed Fee", fixedFee: 233000 },
    { account: "LGIM", name: "Risk Appetite Framework", status: "Active", probability: null, start: "2026-02-02", end: "2026-05-29", feeType: "T&M", fixedFee: null },
    { account: "LGIM", name: "Actuarial Review", status: "Pipeline", probability: 0.55, start: null, end: null, feeType: "Fixed Fee", fixedFee: 217000 },
    { account: "LGIM", name: "IFRS 17 Support", status: "Pipeline", probability: 0.5, start: null, end: null, feeType: "Fixed Fee", fixedFee: 336000 },
    { account: "LGIM", name: "Investment Reporting", status: "Active", probability: null, start: "2026-04-13", end: "2026-08-21", feeType: "T&M", fixedFee: null },
    { account: "LGIM", name: "Liquidity Risk Framework", status: "Active", probability: null, start: "2026-09-14", end: "2027-01-15", feeType: "T&M", fixedFee: null },
    { account: "LGIM", name: "Pension Risk Transfer Support", status: "Active", probability: null, start: "2026-11-09", end: "2027-03-19", feeType: "Fixed Fee", fixedFee: 452000 },
    { account: "LGIM", name: "Climate Scenario Analysis", status: "Pipeline", probability: 0.75, start: "2027-02-15", end: "2027-06-30", feeType: "Fixed Fee", fixedFee: 406000 },
    { account: "LGIM", name: "Operational Risk Review", status: "Pipeline", probability: 0.6, start: null, end: null, feeType: "Fixed Fee", fixedFee: 287000 },
    { account: "RiverStone", name: "P&C", status: "Active", probability: null, start: "2026-04-01", end: "2026-08-31", feeType: "Fixed Fee", fixedFee: 250000 },
    { account: "RiverStone", name: "Run-off Reserving", status: "Active", probability: null, start: "2026-12-21", end: "2027-04-09", feeType: "T&M", fixedFee: null },
    { account: "RiverStone", name: "Governance Review", status: "Active", probability: null, start: "2026-11-16", end: "2027-02-12", feeType: "T&M", fixedFee: null },
    { account: "RiverStone", name: "Data Migration", status: "Pipeline", probability: 0.7, start: null, end: null, feeType: "Fixed Fee", fixedFee: 315000 },
    { account: "RiverStone", name: "Actuarial Function Support", status: "Pipeline", probability: 0.8, start: "2027-01-04", end: "2027-03-26", feeType: "Fixed Fee", fixedFee: 199000 },
    { account: "RiverStone", name: "Claims Reserving Review", status: "Active", probability: null, start: "2026-05-11", end: "2026-09-18", feeType: "T&M", fixedFee: null },
    { account: "RiverStone", name: "Legacy Portfolio Transfer", status: "Active", probability: null, start: "2026-10-05", end: "2027-02-19", feeType: "Fixed Fee", fixedFee: 504000 },
    { account: "RiverStone", name: "Solvency Monitoring", status: "Active", probability: null, start: "2026-12-07", end: "2027-04-16", feeType: "T&M", fixedFee: null },
    { account: "RiverStone", name: "Capital Optimisation", status: "Pipeline", probability: 0.7, start: "2027-01-25", end: "2027-05-21", feeType: "Fixed Fee", fixedFee: 356000 },
    { account: "RiverStone", name: "Data Remediation", status: "Pipeline", probability: 0.55, start: null, end: null, feeType: "Fixed Fee", fixedFee: 265000 },
    { account: "Aviva", name: "Model Validation", status: "Active", probability: null, start: "2026-09-15", end: "2026-12-11", feeType: "T&M", fixedFee: null },
    { account: "Aviva", name: "Solvency II Reporting", status: "Active", probability: null, start: "2026-12-14", end: "2027-04-02", feeType: "T&M", fixedFee: null },
    { account: "Aviva", name: "Policy Admin Health Check", status: "Active", probability: null, start: "2026-03-02", end: "2026-06-26", feeType: "Fixed Fee", fixedFee: 98000 },
    { account: "Aviva", name: "RMS", status: "Pipeline", probability: 0.6, start: null, end: null, feeType: "Fixed Fee", fixedFee: 307000 },
    { account: "Aviva", name: "Regulatory Reporting", status: "Pipeline", probability: 0.75, start: null, end: null, feeType: "Fixed Fee", fixedFee: 353000 },
    { account: "Aviva", name: "Pricing Optimisation", status: "Pipeline", probability: 0.6, start: "2027-01-18", end: "2027-05-28", feeType: "T&M", fixedFee: null },
    { account: "Aviva", name: "Capital Review", status: "Pipeline", probability: 0.55, start: null, end: null, feeType: "Fixed Fee", fixedFee: 231000 },
    { account: "Aviva", name: "Claims Transformation", status: "Active", probability: null, start: "2026-04-06", end: "2026-08-28", feeType: "T&M", fixedFee: null },
    { account: "Aviva", name: "Reinsurance Review", status: "Active", probability: null, start: "2026-09-01", end: "2026-12-23", feeType: "Fixed Fee", fixedFee: 296000 },
    { account: "Aviva", name: "Underwriting Analytics", status: "Active", probability: null, start: "2026-11-02", end: "2027-03-26", feeType: "T&M", fixedFee: null },
    { account: "Aviva", name: "Finance Target Operating Model", status: "Active", probability: null, start: "2026-12-07", end: "2027-04-30", feeType: "T&M", fixedFee: null },
    { account: "Aviva", name: "Longevity Basis Review", status: "Pipeline", probability: 0.9, start: "2027-01-11", end: "2027-04-16", feeType: "T&M", fixedFee: null },
    { account: "Aviva", name: "Conduct Risk Review", status: "Pipeline", probability: 0.5, start: null, end: null, feeType: "Fixed Fee", fixedFee: 247000 },
    { account: "Aviva", name: "Operational Resilience Review", status: "Lost", probability: null, lostReason: "Went with a competitor", start: "2026-11-02", end: "2027-01-29", feeType: "Fixed Fee", fixedFee: 180000 },
    { account: "Schroders", name: "Data Governance", status: "Lost", probability: null, lostReason: "Budget cancelled", start: "2027-01-04", end: "2027-03-26", feeType: "T&M", fixedFee: null },
  ],

  assignments: [
    { project: "Schroders | Data Governance", who: "Lucas", start: null, end: null, rate: 1100 },
    { project: "Schroders | Data Governance", who: "Consultant (TBC)", start: null, end: null, rate: 800 },
    { project: "LGIM | Risk Appetite Framework", who: "Lucas", start: null, end: null, rate: 1100 },
    { project: "LGIM | Risk Appetite Framework", who: "Chris", start: null, end: null, rate: 2400 },
    { project: "LGIM | Risk Appetite Framework", who: "Hannah", start: null, end: null, rate: 1100 },
    { project: "RiverStone | Governance Review", who: "Lucas", start: null, end: null, rate: 1100 },
    { project: "RiverStone | Governance Review", who: "Ines", start: null, end: null, rate: 1100 },
    { project: "RiverStone | Governance Review", who: "Sophie", start: null, end: null, rate: 800 },
    { project: "Aviva | Model Validation", who: "Sophie", start: null, end: "2026-11-06", rate: 800 },
    { project: "Aviva | Model Validation", who: "Priya", start: null, end: null, rate: 2000 },
    { project: "Aviva | Model Validation", who: "Hannah", start: null, end: null, rate: 1100 },
    { project: "Schroders | Fund Accounting Review", who: "Ines", start: null, end: null, rate: 1100 },
    { project: "Schroders | Fund Accounting Review", who: "Daniel", start: null, end: null, rate: 1500 },
    { project: "Schroders | Fund Accounting Review", who: "Marcus", start: null, end: null, rate: 1100 },
    { project: "Schroders | Fund Accounting Review", who: "Dara", start: null, end: null, rate: 800 },
    { project: "RiverStone | Claims Reserving Review", who: "Hugo", start: null, end: null, rate: 550 },
    { project: "RiverStone | Claims Reserving Review", who: "Nadia", start: null, end: null, rate: 1500 },
    { project: "RiverStone | Claims Reserving Review", who: "Yusuf", start: null, end: null, rate: 1100 },
    { project: "Aviva | Policy Admin Health Check", who: "Matt", start: null, end: null, rate: null },
    { project: "RiverStone | P&C", who: "Priya", start: null, end: null, rate: null },
    { project: "RiverStone | P&C", who: "Jay", start: null, end: null, rate: null },
    { project: "Aviva | Claims Transformation", who: "Daniel J", start: null, end: null, rate: 2000 },
    { project: "Aviva | Claims Transformation", who: "Amara", start: null, end: null, rate: 1100 },
    { project: "Aviva | Claims Transformation", who: "Alice", start: null, end: null, rate: 800 },
    { project: "Aviva | Claims Transformation", who: "Noor", start: null, end: null, rate: 800 },
    { project: "LGIM | Investment Reporting", who: "Reuben", start: null, end: null, rate: 1500 },
    { project: "LGIM | Investment Reporting", who: "Callum", start: null, end: null, rate: 1100 },
    { project: "LGIM | Investment Reporting", who: "Felix", start: null, end: null, rate: 800 },
    { project: "Schroders | Pricing", who: "Oliver", start: null, end: "2026-11-27", rate: 1500 },
    { project: "Schroders | Pricing", who: "Elena", start: null, end: "2026-12-04", rate: 1100 },
    { project: "Schroders | Pricing", who: "Leo", start: null, end: null, rate: 800 },
    { project: "Schroders | Integration", who: "Farah", start: null, end: "2026-12-09", rate: 1500 },
    { project: "Schroders | Integration", who: "Rory", start: null, end: null, rate: 1100 },
    { project: "Schroders | Integration", who: "Mina", start: null, end: null, rate: 800 },
    { project: "LGIM | Data Quality Review", who: "Tom H", start: null, end: null, rate: 1500 },
    { project: "LGIM | Data Quality Review", who: "Saskia", start: null, end: null, rate: 1100 },
    { project: "Schroders | Reserving Review", who: "Ruth", start: null, end: null, rate: null },
    { project: "Schroders | Reserving Review", who: "Tara", start: null, end: null, rate: null },
    { project: "Aviva | Reinsurance Review", who: "Ravi", start: null, end: null, rate: null },
    { project: "Aviva | Reinsurance Review", who: "Owen", start: null, end: null, rate: null },
    { project: "Aviva | Reinsurance Review", who: "Theo", start: null, end: null, rate: null },
    { project: "Schroders | Transfer Agency Transition", who: "Chris", start: null, end: null, rate: 2400 },
    { project: "Schroders | Transfer Agency Transition", who: "Lena", start: null, end: null, rate: 1100 },
    { project: "Schroders | Transfer Agency Transition", who: "Anya", start: null, end: null, rate: 800 },
    { project: "Schroders | Transfer Agency Transition", who: "Kofi", start: null, end: null, rate: 800 },
    { project: "Schroders | Transfer Agency Transition", who: "Vikram", start: null, end: null, rate: 1100 },
    { project: "LGIM | Liquidity Risk Framework", who: "Matt", start: null, end: null, rate: 2000 },
    { project: "LGIM | Liquidity Risk Framework", who: "Orla", start: null, end: null, rate: 1100 },
    { project: "LGIM | Liquidity Risk Framework", who: "Ruby", start: null, end: null, rate: 800 },
    { project: "LGIM | Liquidity Risk Framework", who: "Jonas", start: null, end: null, rate: 800 },
    { project: "Schroders | Capital Modelling", who: "Daniel J", start: null, end: null, rate: 2000 },
    { project: "Schroders | Capital Modelling", who: "Jay", start: null, end: null, rate: 1100 },
    { project: "Schroders | Capital Modelling", who: "Clara", start: null, end: null, rate: 800 },
    { project: "RiverStone | Legacy Portfolio Transfer", who: "Reuben", start: null, end: null, rate: null },
    { project: "RiverStone | Legacy Portfolio Transfer", who: "Amara", start: null, end: null, rate: null },
    { project: "RiverStone | Legacy Portfolio Transfer", who: "Bea", start: null, end: null, rate: null },
    { project: "RiverStone | Legacy Portfolio Transfer", who: "Niall", start: null, end: null, rate: null },
    { project: "Schroders | Client Reporting Uplift", who: "Daniel", start: null, end: null, rate: null },
    { project: "Schroders | Client Reporting Uplift", who: "Callum", start: null, end: null, rate: null },
    { project: "Schroders | Client Reporting Uplift", who: "Esme", start: null, end: null, rate: null },
    { project: "Schroders | Client Reporting Uplift", who: "Toby", start: null, end: null, rate: null },
    { project: "LGIM | Risk and Compliance", who: "Nadia", start: null, end: null, rate: 1500 },
    { project: "LGIM | Risk and Compliance", who: "Marcus", start: null, end: null, rate: 1100 },
    { project: "LGIM | Risk and Compliance", who: "Freya", start: null, end: null, rate: 800 },
    { project: "LGIM | Stress Testing", who: "Grace", start: null, end: null, rate: null },
    { project: "LGIM | Stress Testing", who: "Yusuf", start: null, end: null, rate: null },
    { project: "Aviva | Underwriting Analytics", who: "Ben", start: null, end: null, rate: 550 },
    { project: "Aviva | Underwriting Analytics", who: "Iris", start: null, end: null, rate: 550 },
    { project: "Aviva | Underwriting Analytics", who: "Omar", start: null, end: null, rate: 550 },
    { project: "LGIM | Pension Risk Transfer Support", who: "Zara", start: null, end: null, rate: null },
    { project: "LGIM | Pension Risk Transfer Support", who: "Nina", start: null, end: null, rate: null },
    { project: "LGIM | Pension Risk Transfer Support", who: "Seb", start: null, end: null, rate: null },
    { project: "LGIM | Pension Risk Transfer Support", who: "Alice", start: null, end: null, rate: null },
    { project: "Aviva | Finance Target Operating Model", who: "Tom H", start: null, end: null, rate: 1500 },
    { project: "Aviva | Finance Target Operating Model", who: "Saskia", start: null, end: null, rate: 1100 },
    { project: "Aviva | Finance Target Operating Model", who: "Hugo", start: null, end: null, rate: 550 },
    { project: "Aviva | Finance Target Operating Model", who: "Noor", start: null, end: null, rate: 800 },
    { project: "Aviva | Finance Target Operating Model", who: "Felix", start: null, end: null, rate: 800 },
    { project: "RiverStone | Solvency Monitoring", who: "Dara", start: null, end: null, rate: 800 },
    { project: "Aviva | Solvency II Reporting", who: "Priya", start: null, end: null, rate: 2000 },
    { project: "Aviva | Solvency II Reporting", who: "Hannah", start: null, end: null, rate: 1100 },
    { project: "RiverStone | Run-off Reserving", who: "Ruth", start: null, end: null, rate: 1500 },
    { project: "RiverStone | Run-off Reserving", who: "Tara", start: null, end: null, rate: 1100 },
    { project: "Schroders | Operational Resilience", who: "Ravi", start: null, end: null, rate: 1500 },
    { project: "Schroders | Operational Resilience", who: "Owen", start: null, end: null, rate: 1100 },
    { project: "Schroders | Operational Resilience", who: "Theo", start: null, end: null, rate: 800 },
    { project: "Schroders | Integration", who: "Tom", start: null, end: null, rate: 800 },
    { project: "Schroders | Capital Modelling", who: "Mia", start: null, end: null, rate: 800 },
    { project: "Schroders | Client Reporting Uplift", who: "Harvey", start: null, end: null, rate: null },
    { project: "RiverStone | Governance Review", who: "Ally", start: "2027-01-11", end: null, rate: 550 },
    { project: "RiverStone | Solvency Monitoring", who: "Priya R", start: "2027-02-15", end: null, rate: 1100 },
    { project: "Schroders | Audit Support", who: "Senior Manager (TBC)", start: null, end: null, rate: 1500 },
    { project: "Schroders | Audit Support", who: "Consultant (TBC)", start: null, end: null, rate: 800 },
    { project: "Schroders | ESG Reporting", who: "Senior Manager (TBC)", start: null, end: null, rate: null },
    { project: "Schroders | ESG Reporting", who: "Consultant (TBC)", start: null, end: null, rate: null },
    { project: "Schroders | Custody Review", who: "Senior Manager (TBC)", start: null, end: null, rate: 1500 },
    { project: "Schroders | Custody Review", who: "Consultant (TBC)", start: null, end: null, rate: 800 },
    { project: "Schroders | Regulatory Change Support", who: "Senior Manager (TBC)", start: null, end: null, rate: 1500 },
    { project: "Schroders | Regulatory Change Support", who: "Consultant (TBC)", start: null, end: null, rate: 800 },
    { project: "LGIM | Actuarial Review", who: "Senior Manager (TBC)", start: null, end: null, rate: null },
    { project: "LGIM | Actuarial Review", who: "Consultant (TBC)", start: null, end: null, rate: null },
    { project: "LGIM | IFRS 17 Support", who: "Senior Manager (TBC)", start: null, end: null, rate: null },
    { project: "LGIM | IFRS 17 Support", who: "Consultant (TBC)", start: null, end: null, rate: null },
    { project: "LGIM | Climate Scenario Analysis", who: "Senior Manager (TBC)", start: null, end: null, rate: null },
    { project: "LGIM | Climate Scenario Analysis", who: "Consultant (TBC)", start: null, end: null, rate: null },
    { project: "LGIM | Operational Risk Review", who: "Senior Manager (TBC)", start: null, end: null, rate: null },
    { project: "LGIM | Operational Risk Review", who: "Consultant (TBC)", start: null, end: null, rate: null },
    { project: "RiverStone | Data Migration", who: "Senior Manager (TBC)", start: null, end: null, rate: null },
    { project: "RiverStone | Data Migration", who: "Consultant (TBC)", start: null, end: null, rate: null },
    { project: "RiverStone | Actuarial Function Support", who: "Senior Manager (TBC)", start: null, end: null, rate: null },
    { project: "RiverStone | Actuarial Function Support", who: "Consultant (TBC)", start: null, end: null, rate: null },
    { project: "RiverStone | Capital Optimisation", who: "Senior Manager (TBC)", start: null, end: null, rate: null },
    { project: "RiverStone | Capital Optimisation", who: "Consultant (TBC)", start: null, end: null, rate: null },
    { project: "RiverStone | Data Remediation", who: "Senior Manager (TBC)", start: null, end: null, rate: null },
    { project: "RiverStone | Data Remediation", who: "Consultant (TBC)", start: null, end: null, rate: null },
    { project: "Aviva | RMS", who: "Senior Manager (TBC)", start: null, end: null, rate: null },
    { project: "Aviva | RMS", who: "Consultant (TBC)", start: null, end: null, rate: null },
    { project: "Aviva | Regulatory Reporting", who: "Senior Manager (TBC)", start: null, end: null, rate: null },
    { project: "Aviva | Regulatory Reporting", who: "Consultant (TBC)", start: null, end: null, rate: null },
    { project: "Aviva | Pricing Optimisation", who: "Senior Manager (TBC)", start: null, end: null, rate: 1500 },
    { project: "Aviva | Pricing Optimisation", who: "Consultant (TBC)", start: null, end: null, rate: 800 },
    { project: "Aviva | Capital Review", who: "Senior Manager (TBC)", start: null, end: null, rate: null },
    { project: "Aviva | Capital Review", who: "Consultant (TBC)", start: null, end: null, rate: null },
    { project: "Aviva | Longevity Basis Review", who: "Senior Manager (TBC)", start: null, end: null, rate: 1500 },
    { project: "Aviva | Longevity Basis Review", who: "Consultant (TBC)", start: null, end: null, rate: 800 },
    { project: "Aviva | Conduct Risk Review", who: "Senior Manager (TBC)", start: null, end: null, rate: null },
    { project: "Aviva | Conduct Risk Review", who: "Consultant (TBC)", start: null, end: null, rate: null },
  ],
};

// ---- From rows to what the views read ----------------------------------------
// The views read a handful of globals. They are filled in place rather than
// replaced, so a later reload does not leave any reader holding a stale array.

// Named people on work. Role placeholders are kept apart (ROLE_ASSIGNMENTS) so
// every view that looks a person up by id never meets a row with no person.
var ASSIGNMENTS = [];
var ROLE_ASSIGNMENTS = [];
var JOINERS_LEAVERS = [];       // worked out from the people file, not entered
var ACCOUNT_REVENUE = [];       // signed revenue by account, worked out from projects
// Absences are left out of the MVP. The revenue view still reads this list, and
// an empty one means no leave is deducted.
var ABSENCES = [];
// Problems found in the data, for the warnings panel.
var DATA_WARNINGS = [];
var _lost = [];

var _allPeople = [];
var _employed = [];
var _projects = [];

function setContents(target, rows) {
  target.length = 0;
  Array.prototype.push.apply(target, rows);
}

function applyDataset(ds) {
  _allPeople = ds.people;
  _employed = ds.employed;
  _projects = ds.projects;
  _lost = ds.lost || [];
  setContents(ASSIGNMENTS, ds.assignments);
  setContents(ROLE_ASSIGNMENTS, ds.roleAssignments);
  setContents(JOINERS_LEAVERS, ds.joinersLeavers);
  setContents(ACCOUNT_REVENUE, ds.accountRevenue);
  setContents(DATA_WARNINGS, ds.warnings);
}

// Today's team: started, and not yet gone. A joiner next month is not on the
// bench today, and someone who left last month is not on it either.
function getPeople() { return _employed.slice(); }

// Everyone in the people file, including future joiners and past leavers.
function getAllPeople() { return _allPeople.slice(); }

function getProjects() { return _projects.slice(); }

// Opportunities marked Lost: kept for the record, never part of any total.
function getLostProjects() { return _lost.slice(); }

// ---- Store ------------------------------------------------------------------
// Where the editable data lives. For the prototype that is this browser's
// localStorage, seeded from SAMPLE_DATA, so edits survive a refresh but are not
// shared with anyone else. This is the seam for Snowflake: swap load/persist for
// calls to the API and nothing else in the app has to change.
var Store = (function () {
  var KEY = "novatus-finance-prototype-v1";
  var state = null;

  function clone(o) { return JSON.parse(JSON.stringify(o)); }
  function keyOf(p) { return String(p.account || "").trim() + " | " + String(p.name || "").trim(); }

  function load() {
    try {
      var saved = JSON.parse(localStorage.getItem(KEY));
      if (saved && saved.raw && saved.raw.projects) return saved;
    } catch (e) { /* nothing saved, or storage unavailable */ }
    return { raw: clone(SAMPLE_DATA), log: [] };
  }
  function persist() {
    try { localStorage.setItem(KEY, JSON.stringify(state)); } catch (e) { /* storage unavailable */ }
  }
  function rebuild() { applyDataset(Calc.buildDataset(state.raw, new Date())); }
  function note(action, project, detail) {
    state.log.unshift({ when: new Date().toISOString(), action: action, project: project, detail: detail || "" });
    if (state.log.length > 200) state.log.length = 200;
  }
  function findIndex(key) {
    for (var i = 0; i < state.raw.projects.length; i++) if (keyOf(state.raw.projects[i]) === key) return i;
    return -1;
  }

  state = load();
  rebuild();

  return {
    keyOf: keyOf,
    rawPeople: function () { return state.raw.people.slice(); },
    rawProjects: function () { return state.raw.projects.slice(); },
    project: function (key) { var i = findIndex(key); return i < 0 ? null : clone(state.raw.projects[i]); },
    assignmentsFor: function (key) {
      return state.raw.assignments.filter(function (a) { return a.project === key; }).map(clone);
    },
    log: function () { return state.log.slice(); },

    // Save a project and its whole team in one go. `originalKey` is the key it
    // had when opened (null for a new one), so renaming does not orphan its rows.
    saveProject: function (originalKey, proj, rows) {
      var newKey = keyOf(proj), i = originalKey ? findIndex(originalKey) : -1;
      if (i >= 0) state.raw.projects[i] = proj; else state.raw.projects.push(proj);
      state.raw.assignments = state.raw.assignments.filter(function (a) {
        return a.project !== originalKey && a.project !== newKey;
      }).concat(rows.map(function (r) {
        return { project: newKey, who: r.who, start: r.start || null, end: r.end || null, rate: r.rate == null ? null : r.rate };
      }));
      note(i >= 0 ? "Updated" : "Created", newKey, rows.length + (rows.length === 1 ? " person" : " people") + " on the team");
      persist(); rebuild();
    },
    removeProject: function (key) {
      var i = findIndex(key);
      if (i < 0) return;
      state.raw.projects.splice(i, 1);
      state.raw.assignments = state.raw.assignments.filter(function (a) { return a.project !== key; });
      note("Deleted", key, "");
      persist(); rebuild();
    },
    reset: function () {
      try { localStorage.removeItem(KEY); } catch (e) { /* storage unavailable */ }
      state = { raw: clone(SAMPLE_DATA), log: [] };
      rebuild();
    },
  };
})();

// Build an id -> record lookup. Render loops must use this rather than calling
// getPeople()/getProjects() per row.
function indexById(records) {
  var index = {};
  records.forEach(function (r) { index[r.id] = r; });
  return index;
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
// people to two is a resourcing decision, not a gap. A role placeholder is not cover:
// it is the opening itself.
function firstUncoveredDate(p, from) {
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
    return a.projectId === p.id;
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
