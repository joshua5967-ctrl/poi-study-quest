(function () {
  const studentKey = document.body.getAttribute('data-student') || 'john';

  const css = `
    :root {
      --bg: #f4f7fb;
      --card: #ffffff;
      --ink: #1e293b;
      --muted: #64748b;
      --border: #e2e8f0;
      --accent: #2563eb;
      --accent-soft: #eff6ff;
      --good: #16a34a;
      --good-soft: #f0fdf4;
      --warn: #d97706;
      --warn-soft: #fffbeb;
      --rose: #e11d48;
      --rose-soft: #fff1f2;
      --purple: #7c3aed;
      --purple-soft: #f5f3ff;
    }
    * { box-sizing: border-box; }
    body {
      margin: 0;
      font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, "Helvetica Neue", Arial, sans-serif;
      background: var(--bg);
      color: var(--ink);
      line-height: 1.6;
      -webkit-font-smoothing: antialiased;
    }
    .wrap {
      max-width: 820px;
      margin: 0 auto;
      padding: 18px 14px 48px;
    }
    .hero {
      background: linear-gradient(135deg, #1e3a8a 0%, #2563eb 100%);
      color: #fff;
      border-radius: 20px;
      padding: 22px 20px;
      box-shadow: 0 10px 28px rgba(37, 99, 235, 0.18);
      margin-bottom: 16px;
    }
    .hero.joseph {
      background: linear-gradient(135deg, #0f766e 0%, #0d9488 100%);
      box-shadow: 0 10px 28px rgba(13, 148, 136, 0.18);
    }
    .hero-top {
      display: flex;
      flex-wrap: wrap;
      justify-content: space-between;
      align-items: center;
      gap: 8px;
      margin-bottom: 8px;
    }
    .badge {
      display: inline-block;
      background: rgba(255,255,255,0.18);
      color: #fff;
      padding: 4px 11px;
      border-radius: 999px;
      font-size: 12px;
      font-weight: 700;
      letter-spacing: 0.2px;
    }
    .hero h1 {
      margin: 4px 0 6px;
      font-size: 24px;
      line-height: 1.25;
    }
    .hero p {
      margin: 0;
      font-size: 14px;
      opacity: 0.94;
    }
    .progress-bar-wrap {
      margin-top: 14px;
      background: rgba(255,255,255,0.2);
      border-radius: 999px;
      height: 10px;
      overflow: hidden;
    }
    .progress-bar-fill {
      height: 100%;
      background: #4ade80;
      border-radius: 999px;
      transition: width 0.3s ease;
    }
    .progress-label {
      font-size: 12px;
      margin-top: 6px;
      opacity: 0.92;
      font-weight: 600;
    }
    .praise-card {
      background: var(--good-soft);
      border: 1.5px solid #bbf7d0;
      border-radius: 16px;
      padding: 14px 16px;
      margin-bottom: 16px;
      font-size: 14px;
      color: #14532d;
    }
    .praise-card strong { color: #166534; }
    .tabs {
      display: flex;
      flex-wrap: wrap;
      gap: 8px;
      margin-bottom: 16px;
    }
    .tab-btn {
      border: 1.5px solid var(--border);
      background: #fff;
      color: var(--ink);
      padding: 8px 13px;
      border-radius: 999px;
      font-size: 13px;
      font-weight: 700;
      cursor: pointer;
      transition: all 0.15s ease;
    }
    .tab-btn.active {
      background: var(--accent);
      border-color: var(--accent);
      color: #fff;
    }
    .joseph-theme .tab-btn.active {
      background: #0d9488;
      border-color: #0d9488;
    }
    .lesson-card {
      background: var(--card);
      border: 1.5px solid var(--border);
      border-radius: 18px;
      padding: 18px 18px 16px;
      margin-bottom: 16px;
      box-shadow: 0 3px 12px rgba(15, 23, 42, 0.04);
    }
    .lesson-card.done {
      border-color: #86efac;
      background: #fcfffd;
    }
    .lesson-head {
      display: flex;
      justify-content: space-between;
      align-items: flex-start;
      gap: 10px;
      margin-bottom: 12px;
    }
    .subj-pill {
      display: inline-block;
      font-size: 12px;
      font-weight: 800;
      padding: 3px 10px;
      border-radius: 999px;
      background: var(--accent-soft);
      color: var(--accent);
      margin-bottom: 6px;
    }
    .lesson-title {
      margin: 0;
      font-size: 18px;
      line-height: 1.3;
      color: var(--ink);
    }
    .sec {
      border-radius: 12px;
      padding: 12px 14px;
      margin-bottom: 10px;
      font-size: 14.5px;
    }
    .sec-title {
      font-size: 12px;
      font-weight: 800;
      text-transform: uppercase;
      letter-spacing: 0.4px;
      margin-bottom: 4px;
    }
    .sec-mistake { background: var(--rose-soft); border-left: 4px solid var(--rose); }
    .sec-mistake .sec-title { color: #be123c; }
    .sec-why { background: var(--warn-soft); border-left: 4px solid var(--warn); }
    .sec-why .sec-title { color: #b45309; }
    .sec-how { background: var(--good-soft); border-left: 4px solid var(--good); }
    .sec-how .sec-title { color: #15803d; }
    .sec-example { background: var(--purple-soft); border-left: 4px solid var(--purple); }
    .sec-example .sec-title { color: #6d28d9; }
    .ex-source {
      font-size: 12.5px;
      color: #5b21b6;
      font-weight: 700;
      margin-bottom: 6px;
    }
    .ex-question {
      background: #fff;
      border: 1px solid #ddd6fe;
      border-radius: 10px;
      padding: 10px 12px;
      font-weight: 700;
      color: #1e1b4b;
      margin-bottom: 10px;
    }
    .step-list {
      margin: 0;
      padding-left: 18px;
    }
    .step-list li {
      margin-bottom: 6px;
    }
    .ex-answer {
      margin-top: 8px;
      padding: 8px 12px;
      background: #ede9fe;
      border-radius: 8px;
      font-weight: 800;
      color: #4c1d95;
    }
    .card-actions {
      display: flex;
      flex-wrap: wrap;
      justify-content: space-between;
      align-items: center;
      gap: 10px;
      margin-top: 12px;
      padding-top: 10px;
      border-top: 1px solid var(--border);
    }
    .audio-btn {
      background: #eff6ff;
      color: #1d4ed8;
      border: 1.5px solid #bfdbfe;
      border-radius: 10px;
      padding: 7px 12px;
      font-size: 13px;
      font-weight: 700;
      cursor: pointer;
    }
    .done-btn {
      background: #f1f5f9;
      color: #334155;
      border: 1.5px solid #cbd5e1;
      border-radius: 10px;
      padding: 8px 14px;
      font-size: 13.5px;
      font-weight: 700;
      cursor: pointer;
      margin-left: auto;
    }
    .done-btn.is-done {
      background: #16a34a;
      border-color: #16a34a;
      color: #fff;
    }
    .footer-note {
      text-align: center;
      font-size: 12.5px;
      color: var(--muted);
      margin-top: 22px;
    }
  `;

  const styleEl = document.createElement('style');
  styleEl.textContent = css;
  document.head.appendChild(styleEl);

  function speakText(text, lang) {
    if (!('speechSynthesis' in window)) return;
    window.speechSynthesis.cancel();
    const u = new SpeechSynthesisUtterance(text);
    u.lang = lang || 'en-GB';
    u.rate = lang === 'zh-CN' ? 0.85 : 0.95;
    window.speechSynthesis.speak(u);
  }

  function esc(str) {
    return String(str || '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  fetch('../weekly-recap.json?v=' + Date.now())
    .then((r) => {
      if (!r.ok) throw new Error('Could not load weekly-recap.json');
      return r.json();
    })
    .then((data) => {
      const student = data.students[studentKey];
      if (!student) throw new Error('Student not found: ' + studentKey);

      const storageKey = 'poi_recap_read_' + data.weekId + '_' + studentKey;
      let readMap = {};
      try {
        readMap = JSON.parse(localStorage.getItem(storageKey) || '{}');
      } catch {}

      let activeSubject = 'All';
      const subjects = ['All', ...Array.from(new Set(student.lessons.map((l) => l.subject)))];

      function render() {
        const total = student.lessons.length;
        const doneCount = student.lessons.filter((l) => readMap[l.id]).length;
        const pct = total ? Math.round((doneCount / total) * 100) : 0;
        const visibleLessons = activeSubject === 'All'
          ? student.lessons
          : student.lessons.filter((l) => l.subject === activeSubject);

        const app = document.getElementById('app');
        app.className = 'wrap ' + (studentKey === 'joseph' ? 'joseph-theme' : 'john-theme');
        app.innerHTML = `
          <div class="hero ${studentKey}">
            <div class="hero-top">
              <span class="badge">${esc(student.levelBadge)}</span>
              <span class="badge">Tutoring Only &bull; No Quizzes</span>
            </div>
            <h1>${esc(student.name)}'s Weekly Tutor Recap</h1>
            <p>${esc(data.weekLabel)} &mdash; ${esc(student.intro)}</p>
            <div class="progress-bar-wrap">
              <div class="progress-bar-fill" style="width:${pct}%"></div>
            </div>
            <div class="progress-label">Lessons read: ${doneCount} / ${total} (${pct}%)</div>
          </div>

          ${student.lifeQuestNote ? `
            <div class="praise-card">
              <strong>Life Quest Shout-Out:</strong> ${esc(student.lifeQuestNote)}
            </div>
          ` : ''}

          <div class="tabs" id="subject-tabs">
            ${subjects.map((s) => {
              const count = s === 'All' ? total : student.lessons.filter((l) => l.subject === s).length;
              return `<button type="button" class="tab-btn ${activeSubject === s ? 'active' : ''}" data-subj="${esc(s)}">${esc(s)} (${count})</button>`;
            }).join('')}
          </div>

          <div id="lessons-container">
            ${visibleLessons.map((l, idx) => {
              const isDone = !!readMap[l.id];
              return `
                <article class="lesson-card ${isDone ? 'done' : ''}">
                  <div class="lesson-head">
                    <div>
                      <span class="subj-pill">${esc(l.subject)} &bull; Lesson ${l.subjectLessonNum}</span>
                      <h2 class="lesson-title">${esc(l.title)}</h2>
                    </div>
                  </div>

                  <div class="sec sec-mistake">
                    <div class="sec-title">1. What the mistake was</div>
                    <div>${esc(l.mistake)}</div>
                  </div>

                  <div class="sec sec-why">
                    <div class="sec-title">2. Why it happens</div>
                    <div>${esc(l.whyItHappens)}</div>
                  </div>

                  <div class="sec sec-how">
                    <div class="sec-title">3. How to get it right</div>
                    <div>${esc(l.howToGetItRight)}</div>
                  </div>

                  <div class="sec sec-example">
                    <div class="sec-title">4. Step-by-Step Worked Example</div>
                    ${l.workedExample.sourceNote ? `<div class="ex-source">${esc(l.workedExample.sourceNote)}</div>` : ''}
                    <div class="ex-question">${esc(l.workedExample.question)}</div>
                    <ol class="step-list">
                      ${l.workedExample.steps.map((st) => `<li>${esc(st)}</li>`).join('')}
                    </ol>
                    <div class="ex-answer">Answer: ${esc(l.workedExample.finalAnswer)}</div>
                  </div>

                  <div class="card-actions">
                    ${l.audio ? `<button type="button" class="audio-btn" data-text="${esc(l.audio.text)}" data-lang="${esc(l.audio.lang)}">&#128266; Listen: ${esc(l.audio.label)}</button>` : '<span></span>'}
                    <button type="button" class="done-btn ${isDone ? 'is-done' : ''}" data-done="${esc(l.id)}">
                      ${isDone ? '&#10003; Finished Reading' : 'Mark as Read'}
                    </button>
                  </div>
                </article>
              `;
            }).join('')}
          </div>

          <div class="footer-note">
            Poi Study Quest &bull; Weekly Tutor Recap (${esc(data.weekLabel)}) &bull; Refreshed every Sunday at 7:00 PM
          </div>
        `;

        app.querySelectorAll('.tab-btn').forEach((btn) => {
          btn.addEventListener('click', () => {
            activeSubject = btn.getAttribute('data-subj');
            render();
          });
        });

        app.querySelectorAll('.audio-btn').forEach((btn) => {
          btn.addEventListener('click', () => {
            speakText(btn.getAttribute('data-text'), btn.getAttribute('data-lang'));
          });
        });

        app.querySelectorAll('.done-btn').forEach((btn) => {
          btn.addEventListener('click', () => {
            const id = btn.getAttribute('data-done');
            readMap[id] = !readMap[id];
            try { localStorage.setItem(storageKey, JSON.stringify(readMap)); } catch {}
            render();
          });
        });
      }

      render();
    })
    .catch((err) => {
      document.getElementById('app').innerHTML = `<div style="padding:24px;font-family:sans-serif;color:#b91c1c;">Unable to load recap: ${err.message}</div>`;
    });
})();
