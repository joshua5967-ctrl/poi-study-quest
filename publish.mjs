import fs from 'fs';
import path from 'path';
import crypto from 'crypto';
import { execSync } from 'child_process';

const repo = 'joshua5967-ctrl/poi-study-quest';
const rootDir = 'C:\\Users\\joshu\\poi-study-quest';

const run = (cmd, input) => execSync(cmd, { input, encoding: 'utf8', stdio: ['pipe', 'pipe', 'pipe'] }).trim();

function gitBlobSha(buf) {
  const header = Buffer.from(`blob ${buf.length}\0`, 'utf8');
  return crypto.createHash('sha1').update(Buffer.concat([header, buf])).digest('hex');
}

function validateJson(relPath) {
  const fullPath = path.join(rootDir, relPath);
  JSON.parse(fs.readFileSync(fullPath, 'utf8'));
}

function uploadFile(relPath) {
  const fullPath = path.join(rootDir, relPath);
  if (!fs.existsSync(fullPath)) return;
  if (relPath.endsWith('.json')) validateJson(relPath);
  const repoPath = relPath.replace(/\\/g, '/');
  const buf = fs.readFileSync(fullPath);
  const localSha = gitBlobSha(buf);
  let remoteSha = '';
  try {
    const info = JSON.parse(run(`gh api repos/${repo}/contents/${repoPath}`));
    remoteSha = info.sha || '';
  } catch {}
  if (remoteSha && remoteSha === localSha) {
    console.log(`UNCHANGED: ${repoPath}`);
    return;
  }
  const payload = { message: `Checkpoint update ${repoPath}`, content: buf.toString('base64'), branch: 'main' };
  if (remoteSha) payload.sha = remoteSha;
  run(`gh api repos/${repo}/contents/${repoPath} -X PUT --input -`, JSON.stringify(payload));
  console.log(`PUBLISHED: ${repoPath}`);
}

// Phase 0 safe publish order: sessions, recap, knee-care & engine first, active config.json pointer LAST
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
  'recap/recap-quiz.js',
  'recap/john/index.html',
  'recap/john/quiz/index.html',
  'recap/joseph/index.html',
  'recap/joseph/quiz/index.html',
  'knee-care/index.html',
  'index.html',
  'WORKFLOW.md',
  'CHECKPOINT.md',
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
console.log('QUIZ_JOHN=https://joshua5967-ctrl.github.io/poi-study-quest/recap/john/quiz/');
console.log('QUIZ_JOSEPH=https://joshua5967-ctrl.github.io/poi-study-quest/recap/joseph/quiz/');
