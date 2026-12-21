// Placeholder - full data.js content
// This would contain the DEFAULT_PEOPLE, DEFAULT_PROJECTS, DEFAULT_ASSIGNMENTS arrays
// For now, initialize empty storage
if (!localStorage.getItem('advisory-app-people')) localStorage.setItem('advisory-app-people', JSON.stringify([]));
if (!localStorage.getItem('advisory-app-projects')) localStorage.setItem('advisory-app-projects', JSON.stringify([]));
if (!localStorage.getItem('advisory-app-assignments')) localStorage.setItem('advisory-app-assignments', JSON.stringify([]));

function getPeople() { return JSON.parse(localStorage.getItem('advisory-app-people') || '[]'); }
function getProjects() { return JSON.parse(localStorage.getItem('advisory-app-projects') || '[]'); }
function getAssignments() { return JSON.parse(localStorage.getItem('advisory-app-assignments') || '[]'); }
function getAbsences() { return JSON.parse(localStorage.getItem('advisory-app-absences') || '[]'); }
