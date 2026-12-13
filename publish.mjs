import fs from 'fs';
import path from 'path';
import { execSync } from 'child_process';

const repo = 'joshua5967-ctrl/poi-study-quest';
const rootDir = 'C:\\Users\\joshu\\poi-study-quest';

const run = (cmd, input) => execSync(cmd, { input, encoding: 'utf8', stdio: ['pipe', 'pipe', 'pipe'] }).trim();

function validateJson(relPath) {
  const fullPath = path.join(rootDir, relPath);
  const raw = fs.readFileSync(fullPath, 'utf8');
  JSON.parse(raw);
}

function uploadFile(relPath) {
  const fullPath = path.join(rootDir, relPath);
  if (!fs.existsSync(fullPath)) return;
  if (relPath.endsWith('.json')) validateJson(relPath);
  const repoPath = relPath.replace(/\\/g, '/');
  let sha = '';
  try {
    const info = JSON.parse(run(`gh api repos/${repo}/contents/${repoPath}`));
    sha = info.sha || '';
  } catch {}
  const content = fs.readFileSync(fullPath).toString('base64');
  const payload = { message: `Update ${repoPath}`, content, branch: 'main' };
  if (sha) payload.sha = sha;
  run(`gh api repos/${repo}/contents/${repoPath} -X PUT --input -`, JSON.stringify(payload));
  console.log(`PUBLISHED: ${repoPath}`);
}

// Phase 0 safe publish order: sessions, recap & engine first, active config.json pointer LAST
const orderedFiles = [];
const sessionsDir = path.join(rootDir, 'sessions');
if (fs.existsSync(sessionsDir)) {
  for (const f of fs.readdirSync(sessionsDir).sort()) {
    if (f.endsWith('.json')) orderedFiles.push(path.join('sessions', f));
  }
}
orderedFiles.push(
  'recap/weekly-recap.json',
  'recap/recap-app.js',
  'recap/john/index.html',
  'recap/joseph/index.html',
  'index.html',
  'WORKFLOW.md',
  'apps_script/Code.gs',
  'publish.mjs',
  'config.json'
);

for (const f of orderedFiles) {
  uploadFile(f);
}

console.log('LIVE_URL=https://joshua5967-ctrl.github.io/poi-study-quest/');
console.log('RECAP_JOHN=https://joshua5967-ctrl.github.io/poi-study-quest/recap/john/');
console.log('RECAP_JOSEPH=https://joshua5967-ctrl.github.io/poi-study-quest/recap/joseph/');
