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
          id: 'jq1', anim: 'q-money', subject: 'Math • Lesson 1', type: 'input',
          prompt: 'John has RM 50. He buys a storybook for RM 18 and a pencil case for RM 14. How much money is left? (Type number only)',
          placeholder: 'Type number (RM)',
          accepted: ['18', 'rm18', 'rm 18'],
          answerShow: 'RM 18',
          explain: 'From Math Lesson 1: Step 1 = 18 + 14 = RM 32 spent. Step 2 = 50 − 32 = RM 18 left.'
        },
        {
          id: 'jq2', anim: 'q-clock', subject: 'Math • Lesson 2', type: 'input',
          prompt: 'John starts reading at 4:20 PM and reads for 45 minutes. What time does he finish? (Example: 5:05 PM)',
          placeholder: 'Type time (e.g. 5:05 PM)',
          accepted: ['5:05 pm', '5:05pm', '5.05 pm', '5.05pm', '5:05'],
          answerShow: '5:05 PM',
          explain: 'From Math Lesson 2: 4:20 PM + 40 min = 5:00 PM (Bridge), then + 5 min = 5:05 PM.'
        },
        {
          id: 'jq3', anim: 'q-magnet', subject: 'Science • Lesson 1', type: 'input',
          prompt: 'Two North poles (N + N) of two magnets are placed close together. Do they ATTRACT or REPEL? (Type 1 word)',
          placeholder: 'Type attract or repel',
          accepted: ['repel', 'they repel', 'repels'],
          answerShow: 'REPEL',
          explain: 'From Science Lesson 1: Same poles (N + N) push away = REPEL.'
        },
        {
          id: 'jq4', anim: 'q-light', subject: 'Science • Lesson 2', type: 'input',
          prompt: 'A material that lets almost ALL light pass through clearly (like clear glass) is called _____. (Type 1 word)',
          placeholder: 'Type 1 science word',
          accepted: ['transparent'],
          answerShow: 'Transparent',
          explain: 'From Science Lesson 2: Transparent lets almost ALL light pass through clearly.'
        },
        {
          id: 'jq5', anim: 'q-cn-train', subject: 'Chinese • Lesson 1', type: 'order',
          prompt: "Tap the blocks in order to build the Chinese sentence from your recap: 'Today I help Mum sweep the floor.'",
          tokens: ['扫地。', '我', '今天', '帮妈妈'],
          answerOrder: ['今天', '我', '帮妈妈', '扫地。'],
          answerShow: '今天我帮妈妈扫地。',
          explain: 'From Chinese Lesson 1: TIME (今天) + WHO (我) + HELP WHO (帮妈妈) + ACTION (扫地)。'
        },
        {
          id: 'jq6', anim: 'q-cn-clean', subject: 'Chinese • Lesson 2', type: 'input',
          prompt: "Complete the Chinese word for 'clean' from your recap: 干___ (Type 1 character)",
          placeholder: 'Type 1 character (e.g. 净)',
          accepted: ['净', '干净'],
          answerShow: '净 (干净)',
          explain: 'From Chinese Lesson 2: 净 has two water drops (冫) for washing clean → 干净.'
        },
        {
          id: 'jq7', anim: 'q-bm-reason', subject: 'Bahasa Melayu • Lesson 1', type: 'input',
          prompt: 'Dia tidak pergi ke sekolah _____ demam panas. (Type 1 word)',
          placeholder: 'Type 1 BM word',
          accepted: ['kerana'],
          answerShow: 'kerana',
          explain: "From BM Lesson 1: 'kerana' means because (gives the reason)."
        },
        {
          id: 'jq8', anim: 'q-bm-book', subject: 'Bahasa Melayu • Lesson 2', type: 'input',
          prompt: 'Ayah membeli tiga _____ buku cerita untuk John. (Type 1 word)',
          placeholder: 'Type 1 BM word',
          accepted: ['buah'],
          answerShow: 'buah',
          explain: "From BM Lesson 2: Books (buku) always use the penjodoh bilangan 'buah'."
        },
        {
          id: 'jq9', anim: 'q-eng-time', subject: 'English • Lesson 1', type: 'input',
          prompt: 'Our family demo starts _____ 4:00 PM today. (Type at, on, or in)',
          placeholder: 'Type at, on, or in',
          accepted: ['at'],
          answerShow: 'at',
          explain: 'From English Lesson 1: Exact clock times (4:00 PM) always use AT.'
        },
        {
          id: 'jq10', anim: 'q-eng-does', subject: 'English • Lesson 2', type: 'input',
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
          id: 'pq1', anim: 'q-sva-of', subject: 'English • Lesson 1', type: 'input',
          prompt: 'The list of Saturday chores _____ pinned on the fridge. (Type is or are)',
          placeholder: 'Type is or are',
          accepted: ['is'],
          answerShow: 'is',
          explain: "From English Lesson 1: Bracket out [of Saturday chores] → main noun 'list' is singular → is."
        },
        {
          id: 'pq2', anim: 'q-did-not', subject: 'English • Lesson 2', type: 'input',
          prompt: 'Joseph did not _____ (realise) he had missed a minus sign until he checked his working. (Type the correct verb form)',
          placeholder: 'Type base verb',
          accepted: ['realise'],
          answerShow: 'realise',
          explain: "From English Lesson 2: 'did' already holds the past tense, so use the base verb 'realise'."
        },
        {
          id: 'pq3', anim: 'q-ratio', subject: 'Math • Lesson 1', type: 'input',
          prompt: 'RM 96 is shared between Joseph and John in the ratio 5 : 3. How much MORE does Joseph get than John? (Type number only)',
          placeholder: 'Type number (RM)',
          accepted: ['24', 'rm24', 'rm 24'],
          answerShow: 'RM 24',
          explain: 'From Math Lesson 1: 8 parts = RM 96 → 1 part = RM 12 → Difference (5 − 3 = 2 parts) = RM 24.'
        },
        {
          id: 'pq4', anim: 'q-discount', subject: 'Math • Lesson 2', type: 'input',
          prompt: 'A badminton racket costs RM 90. It has a 20% discount today. What is the sale price? (Type number only)',
          placeholder: 'Type number (RM)',
          accepted: ['72', 'rm72', 'rm 72'],
          answerShow: 'RM 72',
          explain: 'From Math Lesson 2: 20% of RM 90 = RM 18 discount → Sale price = 90 − 18 = RM 72.'
        },
        {
          id: 'pq5', anim: 'q-cell', subject: 'Science • Lesson 1', type: 'mcq',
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
          id: 'pq6', anim: 'q-hazard', subject: 'Science • Lesson 2', type: 'input',
          prompt: 'Which hazard symbol warns that a chemical can burn skin or corrode metal (like concentrated acid)? (Type 1 word)',
          placeholder: 'Type 1 hazard word',
          accepted: ['corrosive'],
          answerShow: 'Corrosive',
          explain: 'From Science Lesson 2: Corrosive chemicals burn skin and corrode metal.'
        },
        {
          id: 'pq7', anim: 'q-cn-cond', subject: 'Chinese • Lesson 1', type: 'mcq',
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
          id: 'pq8', anim: 'q-cn-time', subject: 'Chinese • Lesson 2', type: 'input',
          prompt: 'Complete the sentence from your recap: 放假时，我们要合理_____时间。(Type 2 characters)',
          placeholder: 'Type 2 characters (e.g. 安排)',
          accepted: ['安排'],
          answerShow: '安排 (ān pái)',
          explain: 'From Chinese Lesson 2: 安排 (ān pái) means to arrange or plan time.'
        },
        {
          id: 'pq9', anim: 'q-bm-pasif', subject: 'Bahasa Melayu • Lesson 1', type: 'order',
          prompt: 'Susun perkataan menjadi ayat pasif yang betul daripada recap anda:',
          tokens: ['oleh', 'disusun', 'Nota sains itu', 'Joseph', 'dengan kemas.'],
          answerOrder: ['Nota sains itu', 'disusun', 'oleh', 'Joseph', 'dengan kemas.'],
          answerShow: 'Nota sains itu disusun oleh Joseph dengan kemas.',
          explain: 'From BM Lesson 1: Formula Ayat Pasif = [Objek] + [di-...] + [oleh] + [Pelaku].'
        },
        {
          id: 'pq10', anim: 'q-bm-dua', subject: 'Bahasa Melayu • Lesson 2', type: 'mcq',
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

  function getQuizAnimSVG(type) {
    const svgs = {
      'q-money': `
        <svg class="anim-svg" viewBox="0 0 500 115" xmlns="http://www.w3.org/2000/svg">
          <g class="a-s1">
            <rect x="14" y="18" width="98" height="44" rx="10" fill="#dbeafe" stroke="#3b82f6" stroke-width="2"/>
            <text x="63" y="37" text-anchor="middle" font-size="10.5" font-weight="700" fill="#1e40af">Storybook</text>
            <text x="63" y="53" text-anchor="middle" font-size="13.5" font-weight="800" fill="#1d4ed8">RM 18</text>
            <text x="125" y="46" text-anchor="middle" font-size="18" font-weight="800" fill="#2563eb">+</text>
            <rect x="138" y="18" width="98" height="44" rx="10" fill="#dbeafe" stroke="#3b82f6" stroke-width="2"/>
            <text x="187" y="37" text-anchor="middle" font-size="10.5" font-weight="700" fill="#1e40af">Pencil Case</text>
            <text x="187" y="53" text-anchor="middle" font-size="13.5" font-weight="800" fill="#1d4ed8">RM 14</text>
          </g>
          <g class="a-s2">
            <text x="252" y="46" text-anchor="middle" font-size="18" font-weight="800" fill="#15803d">=</text>
            <rect x="268" y="18" width="102" height="44" rx="10" fill="#dcfce7" stroke="#16a34a" stroke-width="2"/>
            <text x="319" y="37" text-anchor="middle" font-size="10" font-weight="800" fill="#166534">TOTAL SPENT</text>
            <text x="319" y="54" text-anchor="middle" font-size="14" font-weight="900" fill="#15803d">?</text>
          </g>
          <g class="a-s3">
            <rect x="386" y="18" width="100" height="44" rx="10" fill="#fef3c7" stroke="#d97706" stroke-width="2" class="a-pulse"/>
            <text x="436" y="37" text-anchor="middle" font-size="10" font-weight="800" fill="#92400e">RM 50 − SPENT</text>
            <text x="436" y="54" text-anchor="middle" font-size="15" font-weight="900" fill="#b45309">= RM ?</text>
          </g>
          <text x="250" y="94" text-anchor="middle" font-size="11.5" font-weight="800" fill="#334155">Step 1: Add both items first → Step 2: Subtract from RM 50</text>
        </svg>`,
      'q-clock': `
        <svg class="anim-svg" viewBox="0 0 500 115" xmlns="http://www.w3.org/2000/svg">
          <line x1="36" y1="80" x2="464" y2="80" stroke="#94a3b8" stroke-width="3.5" stroke-linecap="round"/>
          <circle cx="70" cy="80" r="8" fill="#2563eb"/><text x="70" y="102" text-anchor="middle" font-size="12" font-weight="800" fill="#1e3a8a">4:20 PM</text>
          <path d="M 70 72 Q 190 12 310 72" fill="none" stroke="#f59e0b" stroke-width="3.5" class="a-arc"/>
          <text x="190" y="28" text-anchor="middle" font-size="11.5" font-weight="800" fill="#b45309">+ ? min to o'clock</text>
          <circle cx="310" cy="80" r="9" fill="#f59e0b" class="a-pulse"/><text x="310" y="102" text-anchor="middle" font-size="12" font-weight="800" fill="#b45309">5:00 PM</text>
          <path d="M 310 72 Q 375 34 440 72" fill="none" stroke="#16a34a" stroke-width="3.5" class="a-arc2"/>
          <text x="375" y="42" text-anchor="middle" font-size="11" font-weight="800" fill="#15803d">+ leftover</text>
          <circle cx="440" cy="80" r="9" fill="#16a34a"/><text x="440" y="102" text-anchor="middle" font-size="12.5" font-weight="900" fill="#15803d">?:?? PM</text>
        </svg>`,
      'q-magnet': `
        <svg class="anim-svg" viewBox="0 0 500 105" xmlns="http://www.w3.org/2000/svg">
          <g class="a-repel-l">
            <rect x="86" y="24" width="52" height="36" rx="5" fill="#3b82f6"/><text x="112" y="47" text-anchor="middle" font-size="15" font-weight="800" fill="#fff">S</text>
            <rect x="138" y="24" width="52" height="36" rx="5" fill="#ef4444"/><text x="164" y="47" text-anchor="middle" font-size="15" font-weight="800" fill="#fff">N</text>
          </g>
          <g class="a-repel-r">
            <rect x="310" y="24" width="52" height="36" rx="5" fill="#ef4444"/><text x="336" y="47" text-anchor="middle" font-size="15" font-weight="800" fill="#fff">N</text>
            <rect x="362" y="24" width="52" height="36" rx="5" fill="#3b82f6"/><text x="388" y="47" text-anchor="middle" font-size="15" font-weight="800" fill="#fff">S</text>
          </g>
          <text x="250" y="48" text-anchor="middle" font-size="18" font-weight="900" fill="#4f46e5">?</text>
          <text x="250" y="88" text-anchor="middle" font-size="12" font-weight="800" fill="#334155">Two SAME poles (N + N) face each other...</text>
        </svg>`,
      'q-light': `
        <svg class="anim-svg" viewBox="0 0 500 105" xmlns="http://www.w3.org/2000/svg">
          <rect x="26" y="34" width="54" height="24" rx="6" fill="#475569"/><text x="53" y="50" text-anchor="middle" font-size="10.5" font-weight="800" fill="#fde047">TORCH</text>
          <line x1="80" y1="46" x2="365" y2="46" stroke="#f59e0b" stroke-width="5" class="a-beam"/>
          <rect x="210" y="20" width="18" height="52" rx="4" fill="#bae6fd" fill-opacity="0.65" stroke="#0284c7" stroke-width="2.5"/>
          <rect x="372" y="28" width="110" height="36" rx="10" fill="#eff6ff" stroke="#2563eb" stroke-width="2" class="a-pulse"/>
          <text x="427" y="51" text-anchor="middle" font-size="13" font-weight="900" fill="#1d4ed8">?</text>
          <text x="250" y="92" text-anchor="middle" font-size="11.5" font-weight="800" fill="#0369a1">Almost ALL light passes through clearly!</text>
        </svg>`,
      'q-cn-train': `
        <svg class="anim-svg" viewBox="0 0 500 105" xmlns="http://www.w3.org/2000/svg">
          <line x1="20" y1="78" x2="480" y2="78" stroke="#64748b" stroke-width="3" stroke-dasharray="8 5"/>
          <g class="a-train1"><rect x="28" y="20" width="96" height="46" rx="10" fill="#f59e0b"/><text x="76" y="48" text-anchor="middle" font-size="12" font-weight="800" fill="#fff">1. TIME</text></g>
          <g class="a-train2"><rect x="142" y="20" width="96" height="46" rx="10" fill="#2563eb"/><text x="190" y="48" text-anchor="middle" font-size="12" font-weight="800" fill="#fff">2. WHO</text></g>
          <g class="a-train3"><rect x="256" y="20" width="102" height="46" rx="10" fill="#7c3aed"/><text x="307" y="48" text-anchor="middle" font-size="12" font-weight="800" fill="#fff">3. HELP WHO</text></g>
          <g class="a-train4"><rect x="376" y="20" width="96" height="46" rx="10" fill="#16a34a"/><text x="424" y="48" text-anchor="middle" font-size="12" font-weight="800" fill="#fff">4. ACTION</text></g>
          <text x="250" y="98" text-anchor="middle" font-size="11.5" font-weight="800" fill="#334155">Build the Chinese sentence in Train Order!</text>
        </svg>`,
      'q-cn-clean': `
        <svg class="anim-svg" viewBox="0 0 500 105" xmlns="http://www.w3.org/2000/svg">
          <g class="a-s1">
            <rect x="90" y="18" width="70" height="52" rx="10" fill="#dbeafe" stroke="#2563eb" stroke-width="2"/>
            <text x="125" y="54" text-anchor="middle" font-size="28" font-weight="900" fill="#1e40af">干</text>
            <text x="180" y="52" text-anchor="middle" font-size="22" font-weight="900" fill="#475569">+</text>
            <rect x="200" y="18" width="70" height="52" rx="10" fill="#f0fdf4" stroke="#16a34a" stroke-width="2.5" stroke-dasharray="5 3" class="a-pulse"/>
            <text x="235" y="53" text-anchor="middle" font-size="24" font-weight="900" fill="#15803d">?</text>
            <rect x="294" y="20" width="128" height="48" rx="10" fill="#eff6ff" stroke="#93c5fd" stroke-width="1.5"/>
            <text x="358" y="41" text-anchor="middle" font-size="11.5" font-weight="800" fill="#1d4ed8">Clue: 冫(2 water drops)</text>
            <text x="358" y="58" text-anchor="middle" font-size="11" font-weight="700" fill="#1e3a8a">washes things clean!</text>
          </g>
          <text x="250" y="94" text-anchor="middle" font-size="11.5" font-weight="800" fill="#334155">gān jìng = clean</text>
        </svg>`,
      'q-bm-reason': `
        <svg class="anim-svg" viewBox="0 0 500 105" xmlns="http://www.w3.org/2000/svg">
          <rect x="16" y="22" width="160" height="46" rx="10" fill="#dbeafe" stroke="#3b82f6" stroke-width="2"/>
          <text x="96" y="49" text-anchor="middle" font-size="11.5" font-weight="800" fill="#1e3a8a">Dia tidak ke sekolah</text>
          <rect x="190" y="20" width="120" height="50" rx="12" fill="#f0fdf4" stroke="#16a34a" stroke-width="2.5" class="a-pulse"/>
          <text x="250" y="46" text-anchor="middle" font-size="16" font-weight="900" fill="#15803d">?</text>
          <text x="250" y="62" text-anchor="middle" font-size="10" font-weight="700" fill="#166534">(because)</text>
          <rect x="324" y="22" width="160" height="46" rx="10" fill="#fef3c7" stroke="#f59e0b" stroke-width="2"/>
          <text x="404" y="49" text-anchor="middle" font-size="12" font-weight="800" fill="#92400e">demam panas (Reason)</text>
          <text x="250" y="92" text-anchor="middle" font-size="11.5" font-weight="800" fill="#334155">Which BM kata hubung means "because"?</text>
        </svg>`,
      'q-bm-book': `
        <svg class="anim-svg" viewBox="0 0 500 105" xmlns="http://www.w3.org/2000/svg">
          <rect x="52" y="20" width="90" height="48" rx="10" fill="#dbeafe" stroke="#2563eb" stroke-width="2"/>
          <text x="97" y="50" text-anchor="middle" font-size="16" font-weight="900" fill="#1d4ed8">tiga</text>
          <rect x="160" y="18" width="130" height="52" rx="12" fill="#fef3c7" stroke="#d97706" stroke-width="2.5" class="a-pulse"/>
          <text x="225" y="49" text-anchor="middle" font-size="18" font-weight="900" fill="#b45309">?</text>
          <rect x="308" y="20" width="140" height="48" rx="10" fill="#dcfce7" stroke="#16a34a" stroke-width="2"/>
          <text x="378" y="49" text-anchor="middle" font-size="14" font-weight="800" fill="#15803d">📚 buku cerita</text>
          <text x="250" y="92" text-anchor="middle" font-size="11.5" font-weight="800" fill="#334155">Which penjodoh bilangan goes with buku (books)?</text>
        </svg>`,
      'q-eng-time': `
        <svg class="anim-svg" viewBox="0 0 500 105" xmlns="http://www.w3.org/2000/svg">
          <polygon points="150,12 95,42 205,42" fill="#2563eb" class="a-pulse"/><text x="150" y="33" text-anchor="middle" font-size="12" font-weight="900" fill="#fff">AT (?)</text>
          <polygon points="92,45 208,45 232,72 68,72" fill="#0d9488"/><text x="150" y="64" text-anchor="middle" font-size="12" font-weight="900" fill="#fff">ON</text>
          <polygon points="65,75 235,75 258,100 42,100" fill="#7c3aed"/><text x="150" y="92" text-anchor="middle" font-size="12" font-weight="900" fill="#fff">IN</text>
          <rect x="275" y="22" width="205" height="56" rx="12" fill="#eff6ff" stroke="#3b82f6" stroke-width="2"/>
          <text x="377" y="46" text-anchor="middle" font-size="15" font-weight="900" fill="#1d4ed8">_____ 4:00 PM</text>
          <text x="377" y="66" text-anchor="middle" font-size="11" font-weight="700" fill="#1e40af">(Exact clock time!)</text>
        </svg>`,
      'q-eng-does': `
        <svg class="anim-svg" viewBox="0 0 500 105" xmlns="http://www.w3.org/2000/svg">
          <rect x="42" y="20" width="128" height="48" rx="10" fill="#dbeafe" stroke="#2563eb" stroke-width="2"/>
          <text x="106" y="44" text-anchor="middle" font-size="15" font-weight="900" fill="#1d4ed8">John (1 person)</text>
          <text x="106" y="60" text-anchor="middle" font-size="10.5" font-weight="700" fill="#1e40af">= He</text>
          <rect x="188" y="20" width="110" height="48" rx="10" fill="#f0fdf4" stroke="#16a34a" stroke-width="2.5" class="a-pulse"/>
          <text x="243" y="50" text-anchor="middle" font-size="17" font-weight="900" fill="#15803d">?</text>
          <rect x="316" y="20" width="142" height="48" rx="10" fill="#f8fafc" stroke="#94a3b8" stroke-width="2"/>
          <text x="387" y="49" text-anchor="middle" font-size="14" font-weight="800" fill="#334155">not rush</text>
          <text x="250" y="92" text-anchor="middle" font-size="11.5" font-weight="800" fill="#334155">1 person (He / She / John) → do or does?</text>
        </svg>`,
      'q-sva-of': `
        <svg class="anim-svg" viewBox="0 0 500 105" xmlns="http://www.w3.org/2000/svg">
          <text x="36" y="46" font-size="16" font-weight="800" fill="#1e293b">The</text>
          <rect x="74" y="24" width="52" height="32" rx="8" fill="#dcfce7" stroke="#16a34a" stroke-width="2.5" class="a-pulse"/>
          <text x="100" y="45" text-anchor="middle" font-size="17" font-weight="900" fill="#15803d">list</text>
          <g class="a-strike">
            <rect x="134" y="24" width="188" height="32" rx="8" fill="#ffe4e6" stroke="#f43f5e" stroke-width="1.5" stroke-dasharray="4 3"/>
            <text x="228" y="45" text-anchor="middle" font-size="14.5" font-weight="700" fill="#be123c">[ of Saturday chores ]</text>
          </g>
          <rect x="334" y="22" width="58" height="36" rx="8" fill="#eff6ff" stroke="#2563eb" stroke-width="2"/>
          <text x="363" y="46" text-anchor="middle" font-size="17" font-weight="900" fill="#1d4ed8">?</text>
          <text x="404" y="45" font-size="15" font-weight="700" fill="#1e293b">pinned.</text>
          <path d="M 100 58 Q 231 94 363 60" fill="none" stroke="#16a34a" stroke-width="3" class="a-arc2"/>
          <text x="250" y="96" text-anchor="middle" font-size="11" font-weight="800" fill="#166534">Ignore [of ...] and match the noun BEFORE "of"!</text>
        </svg>`,
      'q-did-not': `
        <svg class="anim-svg" viewBox="0 0 500 105" xmlns="http://www.w3.org/2000/svg">
          <rect x="52" y="26" width="126" height="44" rx="10" fill="#fef3c7" stroke="#f59e0b" stroke-width="2.5" class="a-pulse"/>
          <text x="115" y="54" text-anchor="middle" font-size="18" font-weight="900" fill="#b45309">did not</text>
          <text x="202" y="54" text-anchor="middle" font-size="18" font-weight="900" fill="#475569">+</text>
          <rect x="224" y="26" width="146" height="44" rx="10" fill="#f0fdf4" stroke="#16a34a" stroke-width="2.5"/>
          <text x="297" y="54" text-anchor="middle" font-size="17" font-weight="900" fill="#15803d">? (base verb)</text>
          <text x="250" y="92" text-anchor="middle" font-size="11.5" font-weight="800" fill="#1e40af">"did" already carries past tense — keep the next verb plain!</text>
        </svg>`,
      'q-ratio': `
        <svg class="anim-svg" viewBox="0 0 500 115" xmlns="http://www.w3.org/2000/svg">
          <text x="14" y="30" font-size="11.5" font-weight="800" fill="#1e3a8a">Joseph (5)</text>
          <rect x="86" y="14" width="48" height="26" rx="5" fill="#3b82f6"/>
          <rect x="138" y="14" width="48" height="26" rx="5" fill="#3b82f6"/>
          <rect x="190" y="14" width="48" height="26" rx="5" fill="#3b82f6"/>
          <rect x="242" y="14" width="48" height="26" rx="5" fill="#f59e0b" class="a-pulse"/>
          <rect x="294" y="14" width="48" height="26" rx="5" fill="#f59e0b" class="a-pulse"/>
          <text x="14" y="66" font-size="11.5" font-weight="800" fill="#0f766e">John (3)</text>
          <rect x="86" y="50" width="48" height="26" rx="5" fill="#14b8a6"/>
          <rect x="138" y="50" width="48" height="26" rx="5" fill="#14b8a6"/>
          <rect x="190" y="50" width="48" height="26" rx="5" fill="#14b8a6"/>
          <rect x="242" y="50" width="100" height="26" rx="6" fill="#fef3c7" stroke="#f59e0b" stroke-width="2" stroke-dasharray="4 3"/>
          <text x="292" y="67" text-anchor="middle" font-size="11.5" font-weight="900" fill="#b45309">2 parts = RM ?</text>
          <rect x="358" y="16" width="128" height="58" rx="10" fill="#eef2ff" stroke="#6366f1" stroke-width="2"/>
          <text x="422" y="38" text-anchor="middle" font-size="11" font-weight="800" fill="#4338ca">8 parts = RM 96</text>
          <text x="422" y="58" text-anchor="middle" font-size="12" font-weight="900" fill="#312e81">1 part = 96 ÷ 8</text>
          <text x="250" y="102" text-anchor="middle" font-size="11.5" font-weight="800" fill="#334155">Find 1 part first, then multiply by the 2 extra parts!</text>
        </svg>`,
      'q-discount': `
        <svg class="anim-svg" viewBox="0 0 500 105" xmlns="http://www.w3.org/2000/svg">
          <rect x="22" y="18" width="124" height="54" rx="12" fill="#dbeafe" stroke="#2563eb" stroke-width="2"/>
          <text x="84" y="39" text-anchor="middle" font-size="10.5" font-weight="800" fill="#1e40af">ORIGINAL</text>
          <text x="84" y="60" text-anchor="middle" font-size="18" font-weight="900" fill="#1d4ed8">RM 90</text>
          <text x="164" y="51" text-anchor="middle" font-size="20" font-weight="900" fill="#e11d48">−</text>
          <rect x="182" y="18" width="136" height="54" rx="12" fill="#ffe4e6" stroke="#e11d48" stroke-width="2"/>
          <text x="250" y="39" text-anchor="middle" font-size="10.5" font-weight="800" fill="#be123c">20% DISCOUNT</text>
          <text x="250" y="60" text-anchor="middle" font-size="15" font-weight="900" fill="#e11d48">20% of 90 = ?</text>
          <text x="336" y="51" text-anchor="middle" font-size="20" font-weight="900" fill="#16a34a">=</text>
          <rect x="354" y="18" width="124" height="54" rx="12" fill="#dcfce7" stroke="#16a34a" stroke-width="2.5" class="a-pulse"/>
          <text x="416" y="39" text-anchor="middle" font-size="10.5" font-weight="800" fill="#166534">SALE PRICE</text>
          <text x="416" y="60" text-anchor="middle" font-size="18" font-weight="900" fill="#15803d">RM ?</text>
          <text x="250" y="94" text-anchor="middle" font-size="11" font-weight="800" fill="#334155">Step 1: Find 20% of RM 90 → Step 2: Subtract from RM 90</text>
        </svg>`,
      'q-cell': `
        <svg class="anim-svg" viewBox="0 0 500 105" xmlns="http://www.w3.org/2000/svg">
          <text x="125" y="18" text-anchor="middle" font-size="11.5" font-weight="800" fill="#15803d">PLANT CELL (Fixed Shape)</text>
          <rect x="56" y="26" width="138" height="58" rx="8" fill="#bbf7d0" stroke="#15803d" stroke-width="4.5" class="a-pulse"/>
          <circle cx="96" cy="55" r="11" fill="#6366f1"/>
          <text x="148" y="59" text-anchor="middle" font-size="11" font-weight="800" fill="#166534">Rigid?</text>
          <line x1="250" y1="12" x2="250" y2="94" stroke="#cbd5e1" stroke-width="2" stroke-dasharray="4 4"/>
          <text x="375" y="18" text-anchor="middle" font-size="11.5" font-weight="800" fill="#1d4ed8">ANIMAL CELL (Flexible)</text>
          <ellipse cx="375" cy="55" rx="44" ry="26" fill="#dbeafe" stroke="#2563eb" stroke-width="2.5" class="a-flex"/>
          <circle cx="370" cy="55" r="11" fill="#6366f1"/>
        </svg>`,
      'q-hazard': `
        <svg class="anim-svg" viewBox="0 0 500 105" xmlns="http://www.w3.org/2000/svg">
          <rect x="130" y="12" width="240" height="74" rx="12" fill="#fff1f2" stroke="#e11d48" stroke-width="2.5" class="a-pulse"/>
          <circle cx="205" cy="30" r="5" fill="#e11d48" class="a-drip"/>
          <rect x="165" y="56" width="80" height="10" rx="3" fill="#64748b"/>
          <text x="310" y="52" text-anchor="middle" font-size="15" font-weight="900" fill="#be123c">? Hazard</text>
          <text x="250" y="99" text-anchor="middle" font-size="11.5" font-weight="800" fill="#9f1239">Concentrated acid drips on skin &amp; corrodes metal...</text>
        </svg>`,
      'q-cn-cond': `
        <svg class="anim-svg" viewBox="0 0 500 105" xmlns="http://www.w3.org/2000/svg">
          <rect x="20" y="20" width="205" height="48" rx="10" fill="#dbeafe" stroke="#2563eb" stroke-width="2"/>
          <text x="122" y="42" text-anchor="middle" font-size="13.5" font-weight="900" fill="#1d4ed8">____ 每天认真复习</text>
          <text x="122" y="59" text-anchor="middle" font-size="10.5" font-weight="700" fill="#1e40af">(As long as / Condition)</text>
          <text x="248" y="49" text-anchor="middle" font-size="20" font-weight="900" fill="#16a34a" class="a-pulse">→</text>
          <rect x="272" y="20" width="208" height="48" rx="10" fill="#dcfce7" stroke="#16a34a" stroke-width="2"/>
          <text x="376" y="42" text-anchor="middle" font-size="13.5" font-weight="900" fill="#15803d">成绩 ____ 一定会进步</text>
          <text x="376" y="59" text-anchor="middle" font-size="10.5" font-weight="700" fill="#166534">(Then / Result)</text>
          <text x="250" y="92" text-anchor="middle" font-size="11.5" font-weight="800" fill="#334155">Pick the matching Condition → Result connector pair!</text>
        </svg>`,
      'q-cn-time': `
        <svg class="anim-svg" viewBox="0 0 500 105" xmlns="http://www.w3.org/2000/svg">
          <g class="a-train1"><rect x="30" y="20" width="130" height="46" rx="10" fill="#dbeafe" stroke="#2563eb" stroke-width="2"/><text x="95" y="48" text-anchor="middle" font-size="13" font-weight="800" fill="#1d4ed8">1. 学习 (Study)</text></g>
          <g class="a-train2"><rect x="185" y="20" width="130" height="46" rx="10" fill="#dcfce7" stroke="#16a34a" stroke-width="2"/><text x="250" y="48" text-anchor="middle" font-size="13" font-weight="800" fill="#15803d">2. 运动 (Sports)</text></g>
          <g class="a-train3"><rect x="340" y="20" width="130" height="46" rx="10" fill="#fef3c7" stroke="#d97706" stroke-width="2"/><text x="405" y="48" text-anchor="middle" font-size="13" font-weight="800" fill="#b45309">3. 休息 (Rest)</text></g>
          <text x="250" y="92" text-anchor="middle" font-size="12" font-weight="800" fill="#312e81">合理 _____ 时间 (Arrange / plan time in order)</text>
        </svg>`,
      'q-bm-pasif': `
        <svg class="anim-svg" viewBox="0 0 500 105" xmlns="http://www.w3.org/2000/svg">
          <rect x="20" y="22" width="108" height="42" rx="10" fill="#dcfce7" stroke="#16a34a" stroke-width="2" class="a-pulse"/><text x="74" y="48" text-anchor="middle" font-size="12" font-weight="900" fill="#15803d">1. OBJEK</text>
          <rect x="142" y="22" width="102" height="42" rx="10" fill="#fef3c7" stroke="#d97706" stroke-width="2"/><text x="193" y="48" text-anchor="middle" font-size="12" font-weight="900" fill="#b45309">2. di-...</text>
          <rect x="258" y="22" width="84" height="42" rx="10" fill="#dbeafe" stroke="#2563eb" stroke-width="2"/><text x="300" y="48" text-anchor="middle" font-size="12" font-weight="900" fill="#1d4ed8">3. oleh</text>
          <rect x="356" y="22" width="124" height="42" rx="10" fill="#ede9fe" stroke="#7c3aed" stroke-width="2"/><text x="418" y="48" text-anchor="middle" font-size="12" font-weight="900" fill="#5b21b6">4. PELAKU + ...</text>
          <text x="250" y="92" text-anchor="middle" font-size="11.5" font-weight="800" fill="#334155">Follow the 4-Slot Ayat Pasif Formula!</text>
        </svg>`,
      'q-bm-dua': `
        <svg class="anim-svg" viewBox="0 0 500 105" xmlns="http://www.w3.org/2000/svg">
          <rect x="28" y="18" width="170" height="36" rx="8" fill="#dbeafe" stroke="#3b82f6" stroke-width="2"/>
          <text x="113" y="41" text-anchor="middle" font-size="12" font-weight="800" fill="#1d4ed8">Isi 1 (Point 1)</text>
          <rect x="212" y="22" width="76" height="28" rx="12" fill="#fef3c7" stroke="#f59e0b" stroke-width="1.5"/>
          <text x="250" y="40" text-anchor="middle" font-size="11.5" font-weight="900" fill="#b45309">serta / dan</text>
          <rect x="302" y="18" width="170" height="36" rx="8" fill="#dcfce7" stroke="#16a34a" stroke-width="2"/>
          <text x="387" y="41" text-anchor="middle" font-size="12" font-weight="800" fill="#15803d">Isi 2 (Point 2)</text>
          <g class="a-scan"><circle cx="115" cy="54" r="12" fill="none" stroke="#7c3aed" stroke-width="3"/><line x1="124" y1="63" x2="134" y2="72" stroke="#7c3aed" stroke-width="3.5" stroke-linecap="round"/></g>
          <text x="250" y="94" text-anchor="middle" font-size="11.5" font-weight="800" fill="#5b21b6">Question asks for DUA kebaikan → include BOTH points!</text>
        </svg>`
    };
    return svgs[type] || '';
  }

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
    .q-card { background: #fff; border: 1.5px solid #e2e8f0; border-radius: 16px; padding: 16px; margin-bottom: 16px; box-shadow: 0 2px 10px rgba(15,23,42,0.04); }
    .q-card.correct { border-color: #4ade80; background: #f0fdf4; }
    .q-card.wrong { border-color: #fb7185; background: #fff1f2; }
    .q-pill { display: inline-block; font-size: 11.5px; font-weight: 800; padding: 3px 10px; border-radius: 999px; background: #eff6ff; color: #1d4ed8; margin-bottom: 8px; }
    .q-prompt { font-size: 16px; font-weight: 700; margin-bottom: 10px; color: #0f172a; }
    .anim-stage { background: linear-gradient(180deg, #f8fafc 0%, #eef2ff 100%); border: 1.5px solid #c7d2fe; border-radius: 12px; padding: 9px 10px 7px; margin-bottom: 12px; overflow: hidden; }
    .anim-header { display: flex; justify-content: space-between; align-items: center; gap: 8px; margin-bottom: 4px; }
    .anim-label { font-size: 11px; font-weight: 800; text-transform: uppercase; letter-spacing: 0.4px; color: #3730a3; }
    .replay-btn { background: #fff; border: 1.5px solid #a5b4fc; color: #3730a3; border-radius: 999px; padding: 2px 9px; font-size: 11px; font-weight: 700; cursor: pointer; }
    .anim-svg { width: 100%; height: auto; display: block; max-height: 135px; }
    @keyframes fadeSlideUp { 0% { opacity: 0; transform: translateY(8px); } 100% { opacity: 1; transform: translateY(0); } }
    @keyframes pulseGlow { 0%, 100% { filter: drop-shadow(0 0 0 rgba(37,99,235,0)); } 50% { filter: drop-shadow(0 0 7px rgba(37,99,235,0.55)); } }
    @keyframes repelL { 0%, 20% { transform: translateX(0); } 55%, 85% { transform: translateX(-24px); } 100% { transform: translateX(0); } }
    @keyframes repelR { 0%, 20% { transform: translateX(0); } 55%, 85% { transform: translateX(24px); } 100% { transform: translateX(0); } }
    @keyframes beamFlow { 0% { stroke-dashoffset: 36; } 100% { stroke-dashoffset: 0; } }
    @keyframes trainRoll { 0% { opacity: 0; transform: translateX(-30px); } 100% { opacity: 1; transform: translateX(0); } }
    @keyframes drawLine { 0% { stroke-dashoffset: 220; } 100% { stroke-dashoffset: 0; } }
    @keyframes strikeFade { 0%, 25% { opacity: 1; } 60%, 100% { opacity: 0.3; } }
    @keyframes cellFlex { 0%, 100% { rx: 44; ry: 26; } 50% { rx: 50; ry: 21; } }
    @keyframes dripDown { 0% { transform: translateY(0); opacity: 0.2; } 50% { opacity: 1; } 100% { transform: translateY(18px); opacity: 0; } }
    @keyframes scanMove { 0%, 15% { transform: translateX(0); } 50%, 65% { transform: translateX(185px); } 100% { transform: translateX(0); } }
    .a-s1 { opacity: 0; animation: fadeSlideUp 0.5s ease forwards 0.1s; }
    .a-s2 { opacity: 0; animation: fadeSlideUp 0.5s ease forwards 0.65s; }
    .a-s3 { opacity: 0; animation: fadeSlideUp 0.5s ease forwards 1.2s; }
    .a-pulse { animation: pulseGlow 2.2s ease-in-out infinite; }
    .a-repel-l { animation: repelL 3s ease-in-out infinite; }
    .a-repel-r { animation: repelR 3s ease-in-out infinite; }
    .a-beam { stroke-dasharray: 8 4; animation: beamFlow 1.1s linear infinite; }
    .a-train1 { opacity: 0; animation: trainRoll 0.45s ease forwards 0.1s; }
    .a-train2 { opacity: 0; animation: trainRoll 0.45s ease forwards 0.45s; }
    .a-train3 { opacity: 0; animation: trainRoll 0.45s ease forwards 0.8s; }
    .a-train4 { opacity: 0; animation: trainRoll 0.45s ease forwards 1.15s; }
    .a-arc { stroke-dasharray: 220; stroke-dashoffset: 220; animation: drawLine 0.85s ease forwards 0.35s; }
    .a-arc2 { stroke-dasharray: 220; stroke-dashoffset: 220; animation: drawLine 0.8s ease forwards 1.05s; }
    .a-strike { animation: strikeFade 2.6s ease forwards; }
    .a-flex { animation: cellFlex 2.8s ease-in-out infinite; }
    .a-drip { animation: dripDown 1.6s ease-in infinite; }
    .a-scan { animation: scanMove 4.2s ease-in-out infinite; }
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
  let syncStatus = '';
  let webhookUrl = '';
  fetch('../../../config.json?v=' + Date.now()).then(r => r.json()).then(c => { webhookUrl = c.webhookUrl || ''; }).catch(() => {});
  function todayMYT() {
    try { return new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Kuala_Lumpur' }).format(new Date()); }
    catch { return new Date().toISOString().slice(0, 10); }
  }
  function sendQuizToTracker(score, total, pct, passed, missedList) {
    if (!webhookUrl) {
      syncStatus = 'Tracker URL unavailable — please Copy & send to Dad.';
      render();
      return;
    }
    syncStatus = 'Saving score to Tracker...';
    render();
    const evt = {
      eventId: 'recap_quiz_' + studentKey + '_' + Date.now(),
      type: 'tutor',
      date: todayMYT(),
      player: quiz.name,
      category: 'Recap Quiz',
      skill: quiz.weekLabel + ' (10 Qs)',
      detail: 'Missed: ' + missedList,
      response: score + '/' + total + ' (' + pct + '%)',
      outcome: passed ? 'RECAP_PASSED' : 'RECAP_RETRY'
    };
    fetch(webhookUrl, {
      method: 'POST',
      headers: { 'Content-Type': 'text/plain;charset=utf-8' },
      body: JSON.stringify({ events: [evt] })
    })
      .then(r => r.json())
      .then(res => {
        syncStatus = (res && res.ok) ? 'Saved to Tracker ✓' : 'Tracker did not confirm — please Copy & send to Dad.';
        render();
      })
      .catch(() => {
        syncStatus = 'Offline or blocked — please Copy & send to Dad.';
        render();
      });
  }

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
        <p>${esc(quiz.weekLabel)} &mdash; Animated quiz straight from your Weekly Tutor Recap!</p>
        <a class="back-link" href="${quiz.recapUrl}">&larr; Back to Weekly Tutor Recap Lessons</a>
      </div>

      ${quiz.questions.map((q, idx) => {
        const cls = submitted ? (results[q.id] ? 'correct' : 'wrong') : '';
        const animHtml = q.anim ? getQuizAnimSVG(q.anim) : '';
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
            ${animHtml ? `
              <div class="anim-stage" data-anim-box="${esc(q.id)}">
                <div class="anim-header">
                  <span class="anim-label">&#127916; Visual Hint Animation</span>
                  <button type="button" class="replay-btn" data-replay="${esc(q.id)}" data-anim-type="${esc(q.anim)}">&#8635; Replay</button>
                </div>
                <div class="anim-canvas">${animHtml}</div>
              </div>
            ` : ''}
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
            ${syncStatus ? `<div style="font-size:13px;font-weight:800;margin-bottom:8px;color:${syncStatus.includes('✓') ? '#15803d' : '#b45309'};">${esc(syncStatus)}</div>` : ''}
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

    app.querySelectorAll('.replay-btn').forEach(btn => {
      btn.addEventListener('click', () => {
        const id = btn.getAttribute('data-replay');
        const type = btn.getAttribute('data-anim-type');
        const canvas = app.querySelector(`[data-anim-box="${id}"] .anim-canvas`);
        if (!canvas) return;
        canvas.innerHTML = '';
        void canvas.offsetWidth;
        canvas.innerHTML = getQuizAnimSVG(type);
      });
    });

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
        const sc = Object.values(results).filter(Boolean).length;
        const tot = quiz.questions.length;
        const pct = Math.round((sc / tot) * 100);
        const ok = sc >= 8;
        const missed = quiz.questions.filter(q => !results[q.id]).map(q => q.subject).join(', ') || 'None!';
        render();
        sendQuizToTracker(sc, tot, pct, ok, missed);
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
