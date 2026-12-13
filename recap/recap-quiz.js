(function () {
  const studentKey = document.body.getAttribute('data-student') || 'john';

  const QUIZZES = {
    john: {
      name: 'John',
      badge: 'Standard 4 • Recap Check Quiz',
      weekLabel: 'Week of 8–13 Dec 2026',
      recapUrl: '../',
      questions: [
        {
          id: 'jq1', subject: 'Math • Lesson 1', type: 'input',
          prompt: 'John has RM 50. He buys a storybook for RM 18 and a pencil case for RM 14. How much money is left? (Type number only)',
          placeholder: 'Type number (RM)',
          accepted: ['18', 'rm18', 'rm 18'],
          answerShow: 'RM 18',
          explain: 'From Math Lesson 1: Step 1 = 18 + 14 = RM 32 spent. Step 2 = 50 − 32 = RM 18 left.'
        },
        {
          id: 'jq2', subject: 'Math • Lesson 2', type: 'input',
          prompt: 'John starts reading at 4:20 PM and reads for 45 minutes. What time does he finish? (Example: 5:05 PM)',
          placeholder: 'Type time (e.g. 5:05 PM)',
          accepted: ['5:05 pm', '5:05pm', '5.05 pm', '5.05pm', '5:05'],
          answerShow: '5:05 PM',
          explain: 'From Math Lesson 2: 4:20 PM + 40 min = 5:00 PM (Bridge), then + 5 min = 5:05 PM.'
        },
        {
          id: 'jq3', subject: 'Science • Lesson 1', type: 'input',
          prompt: 'Two North poles (N + N) of two magnets are placed close together. Do they ATTRACT or REPEL? (Type 1 word)',
          placeholder: 'Type attract or repel',
          accepted: ['repel', 'they repel', 'repels'],
          answerShow: 'REPEL',
          explain: 'From Science Lesson 1: Same poles (N + N) push away = REPEL.'
        },
        {
          id: 'jq4', subject: 'Science • Lesson 2', type: 'input',
          prompt: 'A material that lets almost ALL light pass through clearly (like clear glass) is called _____. (Type 1 word)',
          placeholder: 'Type 1 science word',
          accepted: ['transparent'],
          answerShow: 'Transparent',
          explain: 'From Science Lesson 2: Transparent lets almost ALL light pass through clearly.'
        },
        {
          id: 'jq5', subject: 'Chinese • Lesson 1', type: 'order',
          prompt: "Tap the blocks in order to build the Chinese sentence from your recap: 'Today I help Mum sweep the floor.'",
          tokens: ['扫地。', '我', '今天', '帮妈妈'],
          answerOrder: ['今天', '我', '帮妈妈', '扫地。'],
          answerShow: '今天我帮妈妈扫地。',
          explain: 'From Chinese Lesson 1: TIME (今天) + WHO (我) + HELP WHO (帮妈妈) + ACTION (扫地)。'
        },
        {
          id: 'jq6', subject: 'Chinese • Lesson 2', type: 'input',
          prompt: "Complete the Chinese word for 'clean' from your recap: 干___ (Type 1 character)",
          placeholder: 'Type 1 character (e.g. 净)',
          accepted: ['净', '干净'],
          answerShow: '净 (干净)',
          explain: 'From Chinese Lesson 2: 净 has two water drops (冫) for washing clean → 干净.'
        },
        {
          id: 'jq7', subject: 'Bahasa Melayu • Lesson 1', type: 'input',
          prompt: 'Dia tidak pergi ke sekolah _____ demam panas. (Type 1 word)',
          placeholder: 'Type 1 BM word',
          accepted: ['kerana'],
          answerShow: 'kerana',
          explain: "From BM Lesson 1: 'kerana' means because (gives the reason)."
        },
        {
          id: 'jq8', subject: 'Bahasa Melayu • Lesson 2', type: 'input',
          prompt: 'Ayah membeli tiga _____ buku cerita untuk John. (Type 1 word)',
          placeholder: 'Type 1 BM word',
          accepted: ['buah'],
          answerShow: 'buah',
          explain: "From BM Lesson 2: Books (buku) always use the penjodoh bilangan 'buah'."
        },
        {
          id: 'jq9', subject: 'English • Lesson 1', type: 'input',
          prompt: 'Our family demo starts _____ 4:00 PM today. (Type at, on, or in)',
          placeholder: 'Type at, on, or in',
          accepted: ['at'],
          answerShow: 'at',
          explain: 'From English Lesson 1: Exact clock times (4:00 PM) always use AT.'
        },
        {
          id: 'jq10', subject: 'English • Lesson 2', type: 'input',
          prompt: 'John _____ not rush when he checks his Math answers. (Type do or does)',
          placeholder: 'Type do or does',
          accepted: ['does'],
          answerShow: 'does',
          explain: 'From English Lesson 2: 1 person (John / he) uses DOES + base verb (rush).'
        }
      ]
    },
    joseph: {
      name: 'Joseph',
      badge: 'Form 1 • Recap Check Quiz',
      weekLabel: 'Week of 8–13 Dec 2026',
      recapUrl: '../',
      questions: [
        {
          id: 'pq1', subject: 'English • Lesson 1', type: 'input',
          prompt: 'The list of Saturday chores _____ pinned on the fridge. (Type is or are)',
          placeholder: 'Type is or are',
          accepted: ['is'],
          answerShow: 'is',
          explain: "From English Lesson 1: Bracket out [of Saturday chores] → main noun 'list' is singular → is."
        },
        {
          id: 'pq2', subject: 'English • Lesson 2', type: 'input',
          prompt: 'Joseph did not _____ (realise) he had missed a minus sign until he checked his working. (Type the correct verb form)',
          placeholder: 'Type base verb',
          accepted: ['realise'],
          answerShow: 'realise',
          explain: "From English Lesson 2: 'did' already holds the past tense, so use the base verb 'realise'."
        },
        {
          id: 'pq3', subject: 'Math • Lesson 1', type: 'input',
          prompt: 'RM 96 is shared between Joseph and John in the ratio 5 : 3. How much MORE does Joseph get than John? (Type number only)',
          placeholder: 'Type number (RM)',
          accepted: ['24', 'rm24', 'rm 24'],
          answerShow: 'RM 24',
          explain: 'From Math Lesson 1: 8 parts = RM 96 → 1 part = RM 12 → Difference (5 − 3 = 2 parts) = RM 24.'
        },
        {
          id: 'pq4', subject: 'Math • Lesson 2', type: 'input',
          prompt: 'A badminton racket costs RM 90. It has a 20% discount today. What is the sale price? (Type number only)',
          placeholder: 'Type number (RM)',
          accepted: ['72', 'rm72', 'rm 72'],
          answerShow: 'RM 72',
          explain: 'From Math Lesson 2: 20% of RM 90 = RM 18 discount → Sale price = 90 − 18 = RM 72.'
        },
        {
          id: 'pq5', subject: 'Science • Lesson 1', type: 'mcq',
          prompt: 'Why does a plant cell have a fixed, regular shape while an animal cell does not?',
          options: [
            'Because a plant cell has a rigid cell wall, while an animal cell does not.',
            'Because an animal cell has no nucleus.',
            'Because a plant cell has no cell membrane.',
            'Because animal cells contain chloroplasts.'
          ],
          answer: 0,
          answerShow: 'Because a plant cell has a rigid cell wall, while an animal cell does not.',
          explain: 'From Science Lesson 1: Only plant cells have a rigid cellulose cell wall.'
        },
        {
          id: 'pq6', subject: 'Science • Lesson 2', type: 'input',
          prompt: 'Which hazard symbol warns that a chemical can burn skin or corrode metal (like concentrated acid)? (Type 1 word)',
          placeholder: 'Type 1 hazard word',
          accepted: ['corrosive'],
          answerShow: 'Corrosive',
          explain: 'From Science Lesson 2: Corrosive chemicals burn skin and corrode metal.'
        },
        {
          id: 'pq7', subject: 'Chinese • Lesson 1', type: 'mcq',
          prompt: '选择最合适的关联词：_____每天认真复习，成绩_____一定会进步。',
          options: [
            '只要……就……',
            '虽然……但是……',
            '因为……所以……',
            '不但……而且……'
          ],
          answer: 0,
          answerShow: '只要……就……',
          explain: 'From Chinese Lesson 1: 只要……就…… (As long as [condition], then [result]).'
        },
        {
          id: 'pq8', subject: 'Chinese • Lesson 2', type: 'input',
          prompt: 'Complete the sentence from your recap: 放假时，我们要合理_____时间。(Type 2 characters)',
          placeholder: 'Type 2 characters (e.g. 安排)',
          accepted: ['安排'],
          answerShow: '安排 (ān pái)',
          explain: 'From Chinese Lesson 2: 安排 (ān pái) means to arrange or plan time.'
        },
        {
          id: 'pq9', subject: 'Bahasa Melayu • Lesson 1', type: 'order',
          prompt: 'Susun perkataan menjadi ayat pasif yang betul daripada recap anda:',
          tokens: ['oleh', 'disusun', 'Nota sains itu', 'Joseph', 'dengan kemas.'],
          answerOrder: ['Nota sains itu', 'disusun', 'oleh', 'Joseph', 'dengan kemas.'],
          answerShow: 'Nota sains itu disusun oleh Joseph dengan kemas.',
          explain: 'From BM Lesson 1: Formula Ayat Pasif = [Objek] + [di-...] + [oleh] + [Pelaku].'
        },
        {
          id: 'pq10', subject: 'Bahasa Melayu • Lesson 2', type: 'mcq',
          prompt: 'Berdasarkan petikan di dalam recap, apakah DUA kebaikan menyemak semula struktur ayat?',
          options: [
            'Mengelakkan kesilapan tatabahasa / kehilangan markah DAN memastikan maksud ayat mudah difahami.',
            'Mengelakkan kesilapan tatabahasa sahaja.',
            'Memastikan maksud ayat mudah difahami sahaja.',
            'Supaya dapat menyiapkan peperiksaan tanpa membaca soalan.'
          ],
          answer: 0,
          answerShow: 'Mengelakkan kesilapan tatabahasa / kehilangan markah DAN memastikan maksud ayat mudah difahami.',
          explain: 'From BM Lesson 2: When asked for DUA kebaikan, you must include BOTH points!'
        }
      ]
    }
  };

  const quiz = QUIZZES[studentKey] || QUIZZES.john;
  const css = `
    * { box-sizing: border-box; }
    body { margin: 0; font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Arial, sans-serif; background: #f4f7fb; color: #1e293b; line-height: 1.55; }
    .wrap { max-width: 780px; margin: 0 auto; padding: 18px 14px 48px; }
    .hero { background: linear-gradient(135deg, #1e3a8a 0%, #2563eb 100%); color: #fff; border-radius: 20px; padding: 20px; margin-bottom: 16px; box-shadow: 0 10px 26px rgba(37,99,235,0.18); }
    .hero.joseph { background: linear-gradient(135deg, #0f766e 0%, #0d9488 100%); box-shadow: 0 10px 26px rgba(13,148,136,0.18); }
    .badge { display: inline-block; background: rgba(255,255,255,0.18); padding: 4px 11px; border-radius: 999px; font-size: 12px; font-weight: 700; margin-bottom: 8px; }
    .hero h1 { margin: 4px 0 6px; font-size: 23px; }
    .hero p { margin: 0; font-size: 14px; opacity: 0.94; }
    .back-link { display: inline-block; margin-top: 10px; color: #fff; font-weight: 700; font-size: 13px; text-decoration: underline; }
    .q-card { background: #fff; border: 1.5px solid #e2e8f0; border-radius: 16px; padding: 16px; margin-bottom: 14px; box-shadow: 0 2px 10px rgba(15,23,42,0.04); }
    .q-card.correct { border-color: #4ade80; background: #f0fdf4; }
    .q-card.wrong { border-color: #fb7185; background: #fff1f2; }
    .q-pill { display: inline-block; font-size: 11.5px; font-weight: 800; padding: 3px 10px; border-radius: 999px; background: #eff6ff; color: #1d4ed8; margin-bottom: 8px; }
    .q-prompt { font-size: 16px; font-weight: 700; margin-bottom: 10px; color: #0f172a; }
    .q-input { width: 100%; padding: 11px 13px; border: 1.5px solid #cbd5e1; border-radius: 10px; font-size: 15px; font-family: inherit; }
    .opt-btn { display: block; width: 100%; text-align: left; padding: 10px 12px; margin-bottom: 8px; border: 1.5px solid #cbd5e1; border-radius: 10px; background: #f8fafc; font-size: 14.5px; font-weight: 600; cursor: pointer; }
    .opt-btn.selected { border-color: #2563eb; background: #dbeafe; color: #1e3a8a; }
    .order-box { background: #f8fafc; border: 1.5px dashed #94a3b8; border-radius: 10px; padding: 10px; min-height: 46px; margin-bottom: 10px; display: flex; flex-wrap: wrap; gap: 6px; align-items: center; }
    .tok-btn { padding: 7px 12px; border-radius: 8px; border: 1.5px solid #93c5fd; background: #eff6ff; color: #1e40af; font-weight: 700; font-size: 14.5px; cursor: pointer; }
    .tok-btn.used { opacity: 0.35; cursor: default; }
    .tok-picked { padding: 6px 11px; border-radius: 8px; background: #2563eb; color: #fff; font-weight: 700; font-size: 14.5px; border: none; cursor: pointer; }
    .submit-btn { width: 100%; padding: 14px; border: none; border-radius: 14px; background: #16a34a; color: #fff; font-size: 16px; font-weight: 800; cursor: pointer; margin-top: 8px; }
    .result-box { background: #fff; border: 2px solid #2563eb; border-radius: 16px; padding: 18px; margin-top: 16px; }
    .result-score { font-size: 22px; font-weight: 900; margin-bottom: 6px; }
    .copy-box { width: 100%; font-family: monospace; font-size: 12.5px; padding: 10px; border-radius: 10px; border: 1px solid #cbd5e1; background: #f8fafc; margin-top: 10px; }
    .copy-btn { margin-top: 8px; padding: 9px 14px; border: none; border-radius: 10px; background: #2563eb; color: #fff; font-weight: 700; cursor: pointer; }
    .fb { margin-top: 10px; font-size: 13.5px; font-weight: 700; padding: 8px 10px; border-radius: 8px; background: rgba(255,255,255,0.8); }
  `;
  const st = document.createElement('style');
  st.textContent = css;
  document.head.appendChild(st);

  const answers = {};
  const orderState = {};
  let submitted = false;
  let results = {};

  function esc(s) {
    return String(s || '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  }

  function norm(s) {
    return String(s || '').trim().toLowerCase().replace(/\s+/g, ' ');
  }

  function render() {
    const app = document.getElementById('app');
    const score = Object.values(results).filter(Boolean).length;
    const total = quiz.questions.length;
    const passed = score >= 8;

    let reportText = '';
    if (submitted) {
      const missedList = quiz.questions.filter(q => !results[q.id]).map(q => q.subject).join(', ') || 'None!';
      reportText = `Weekly Recap Check Quiz (${quiz.weekLabel})\nStudent: ${quiz.name}\nScore: ${score}/${total} (${Math.round((score / total) * 100)}%) — ${passed ? 'PASSED' : 'RE-READ RECAP'}\nMissed Lessons: ${missedList}`;
    }

    app.className = 'wrap';
    app.innerHTML = `
      <div class="hero ${studentKey}">
        <span class="badge">${esc(quiz.badge)}</span>
        <h1>${esc(quiz.name)}'s Recap Check Quiz (10 Qs)</h1>
        <p>${esc(quiz.weekLabel)} &mdash; Every question comes straight from your Weekly Tutor Recap!</p>
        <a class="back-link" href="${quiz.recapUrl}">&larr; Back to Weekly Tutor Recap Lessons</a>
      </div>

      ${quiz.questions.map((q, idx) => {
        const cls = submitted ? (results[q.id] ? 'correct' : 'wrong') : '';
        let inputHtml = '';
        if (q.type === 'input') {
          inputHtml = `<input type="text" class="q-input" data-inp="${q.id}" placeholder="${esc(q.placeholder)}" value="${esc(answers[q.id] || '')}" ${submitted ? 'disabled' : ''} />`;
        } else if (q.type === 'mcq') {
          inputHtml = q.options.map((opt, oi) => `
            <button type="button" class="opt-btn ${answers[q.id] === oi ? 'selected' : ''}" data-mcq="${q.id}" data-oi="${oi}" ${submitted ? 'disabled' : ''}>${esc(opt)}</button>
          `).join('');
        } else if (q.type === 'order') {
          const picked = orderState[q.id] || [];
          inputHtml = `
            <div class="order-box">
              ${picked.length ? picked.map((ti, pos) => `<button type="button" class="tok-picked" data-unpick="${q.id}" data-pos="${pos}" ${submitted ? 'disabled' : ''}>${esc(q.tokens[ti])}</button>`).join('') : '<span style="color:#64748b;font-size:13px;">Tap blocks below in order...</span>'}
            </div>
            <div style="display:flex;flex-wrap:wrap;gap:6px;">
              ${q.tokens.map((tok, ti) => {
                const used = picked.includes(ti);
                return `<button type="button" class="tok-btn ${used ? 'used' : ''}" data-pick="${q.id}" data-ti="${ti}" ${used || submitted ? 'disabled' : ''}>${esc(tok)}</button>`;
              }).join('')}
            </div>
          `;
        }

        return `
          <div class="q-card ${cls}">
            <span class="q-pill">Q${idx + 1} &bull; ${esc(q.subject)}</span>
            <div class="q-prompt">${esc(q.prompt)}</div>
            ${inputHtml}
            ${submitted ? `<div class="fb">${results[q.id] ? '&#10004; Correct!' : `&#10008; Answer: ${esc(q.answerShow)}`} &mdash; ${esc(q.explain)}</div>` : ''}
          </div>
        `;
      }).join('')}

      ${!submitted
        ? `<button type="button" class="submit-btn" id="submit-quiz">Submit Recap Quiz (10 Qs)</button>`
        : `
          <div class="result-box">
            <div class="result-score">${passed ? '&#127881; Great job!' : '&#128214; Re-read the Recap!'} Score: ${score} / ${total} (${Math.round((score / total) * 100)}%)</div>
            <div>${passed ? 'You proved you read and understood this week\'s tutor recap! Copy the report below and send it to Dad.' : 'Review the missed lessons in your recap, then tap Retry Quiz below.'}</div>
            <textarea class="copy-box" rows="4" readonly id="rep-box">${esc(reportText)}</textarea>
            <div style="display:flex;gap:10px;flex-wrap:wrap;">
              <button type="button" class="copy-btn" id="copy-rep">Copy Score Report</button>
              <button type="button" class="copy-btn" style="background:#0f766e;" id="retry-quiz">Retry Quiz</button>
            </div>
          </div>
        `
      }
    `;

    app.querySelectorAll('[data-inp]').forEach(el => {
      el.addEventListener('input', () => { answers[el.getAttribute('data-inp')] = el.value; });
    });
    app.querySelectorAll('[data-mcq]').forEach(el => {
      el.addEventListener('click', () => {
        answers[el.getAttribute('data-mcq')] = Number(el.getAttribute('data-oi'));
        render();
      });
    });
    app.querySelectorAll('[data-pick]').forEach(el => {
      el.addEventListener('click', () => {
        const id = el.getAttribute('data-pick');
        const ti = Number(el.getAttribute('data-ti'));
        orderState[id] = orderState[id] || [];
        if (!orderState[id].includes(ti)) orderState[id].push(ti);
        render();
      });
    });
    app.querySelectorAll('[data-unpick]').forEach(el => {
      el.addEventListener('click', () => {
        const id = el.getAttribute('data-unpick');
        const pos = Number(el.getAttribute('data-pos'));
        orderState[id].splice(pos, 1);
        render();
      });
    });

    const subBtn = document.getElementById('submit-quiz');
    if (subBtn) {
      subBtn.addEventListener('click', () => {
        results = {};
        for (const q of quiz.questions) {
          if (q.type === 'input') {
            results[q.id] = q.accepted.map(norm).includes(norm(answers[q.id] || ''));
          } else if (q.type === 'mcq') {
            results[q.id] = answers[q.id] === q.answer;
          } else if (q.type === 'order') {
            const built = (orderState[q.id] || []).map(i => q.tokens[i]).join('');
            results[q.id] = built === q.answerOrder.join('');
          }
        }
        submitted = true;
        render();
        window.scrollTo({ top: document.body.scrollHeight, behavior: 'smooth' });
      });
    }

    const copyBtn = document.getElementById('copy-rep');
    if (copyBtn) {
      copyBtn.addEventListener('click', () => {
        const box = document.getElementById('rep-box');
        box.select();
        navigator.clipboard && navigator.clipboard.writeText(box.value);
        copyBtn.textContent = 'Copied!';
      });
    }
    const retryBtn = document.getElementById('retry-quiz');
    if (retryBtn) {
      retryBtn.addEventListener('click', () => {
        submitted = false;
        results = {};
        render();
        window.scrollTo({ top: 0, behavior: 'smooth' });
      });
    }
  }

  render();
})();
