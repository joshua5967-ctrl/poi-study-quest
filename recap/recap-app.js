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
    .wrap { max-width: 820px; margin: 0 auto; padding: 18px 14px 48px; }
    .hero {
      background: linear-gradient(135deg, #1e3a8a 0%, #2563eb 100%);
      color: #fff; border-radius: 20px; padding: 22px 20px;
      box-shadow: 0 10px 28px rgba(37, 99, 235, 0.18); margin-bottom: 16px;
    }
    .hero.joseph {
      background: linear-gradient(135deg, #0f766e 0%, #0d9488 100%);
      box-shadow: 0 10px 28px rgba(13, 148, 136, 0.18);
    }
    .hero-top { display: flex; flex-wrap: wrap; justify-content: space-between; align-items: center; gap: 8px; margin-bottom: 8px; }
    .badge { display: inline-block; background: rgba(255,255,255,0.18); color: #fff; padding: 4px 11px; border-radius: 999px; font-size: 12px; font-weight: 700; }
    .hero h1 { margin: 4px 0 6px; font-size: 24px; line-height: 1.25; }
    .hero p { margin: 0; font-size: 14px; opacity: 0.94; }
    .progress-bar-wrap { margin-top: 14px; background: rgba(255,255,255,0.2); border-radius: 999px; height: 10px; overflow: hidden; }
    .progress-bar-fill { height: 100%; background: #4ade80; border-radius: 999px; transition: width 0.3s ease; }
    .progress-label { font-size: 12px; margin-top: 6px; opacity: 0.92; font-weight: 600; }
    .praise-card { background: var(--good-soft); border: 1.5px solid #bbf7d0; border-radius: 16px; padding: 14px 16px; margin-bottom: 16px; font-size: 14px; color: #14532d; }
    .praise-card strong { color: #166534; }
    .tabs { display: flex; flex-wrap: wrap; gap: 8px; margin-bottom: 16px; }
    .tab-btn { border: 1.5px solid var(--border); background: #fff; color: var(--ink); padding: 8px 13px; border-radius: 999px; font-size: 13px; font-weight: 700; cursor: pointer; transition: all 0.15s ease; }
    .tab-btn.active { background: var(--accent); border-color: var(--accent); color: #fff; }
    .joseph-theme .tab-btn.active { background: #0d9488; border-color: #0d9488; }
    .lesson-card { background: var(--card); border: 1.5px solid var(--border); border-radius: 18px; padding: 18px 18px 16px; margin-bottom: 18px; box-shadow: 0 3px 12px rgba(15, 23, 42, 0.04); }
    .lesson-card.done { border-color: #86efac; background: #fcfffd; }
    .lesson-head { display: flex; justify-content: space-between; align-items: flex-start; gap: 10px; margin-bottom: 12px; }
    .subj-pill { display: inline-block; font-size: 12px; font-weight: 800; padding: 3px 10px; border-radius: 999px; background: var(--accent-soft); color: var(--accent); margin-bottom: 6px; }
    .lesson-title { margin: 0; font-size: 18px; line-height: 1.3; color: var(--ink); }

    /* Visual Animation Stage */
    .anim-stage {
      background: linear-gradient(180deg, #f8fafc 0%, #eef2ff 100%);
      border: 1.5px solid #c7d2fe;
      border-radius: 14px;
      padding: 12px 12px 10px;
      margin-bottom: 12px;
      overflow: hidden;
    }
    .anim-header {
      display: flex; justify-content: space-between; align-items: center; gap: 8px; margin-bottom: 6px;
    }
    .anim-label {
      font-size: 11.5px; font-weight: 800; text-transform: uppercase; letter-spacing: 0.45px; color: #3730a3;
    }
    .replay-btn {
      background: #ffffff; border: 1.5px solid #a5b4fc; color: #3730a3;
      border-radius: 999px; padding: 3px 10px; font-size: 11.5px; font-weight: 700; cursor: pointer;
    }
    .replay-btn:active { transform: scale(0.96); }
    .anim-svg { width: 100%; height: auto; display: block; max-height: 195px; }

    /* Keyframe Library */
    @keyframes popIn { 0% { opacity: 0; transform: scale(0.8); } 100% { opacity: 1; transform: scale(1); } }
    @keyframes fadeSlideUp { 0% { opacity: 0; transform: translateY(10px); } 100% { opacity: 1; transform: translateY(0); } }
    @keyframes slideRight { 0% { opacity: 0; transform: translateX(-28px); } 100% { opacity: 1; transform: translateX(0); } }
    @keyframes slideLeft { 0% { opacity: 0; transform: translateX(28px); } 100% { opacity: 1; transform: translateX(0); } }
    @keyframes pulseGlow { 0%, 100% { filter: drop-shadow(0 0 0 rgba(37,99,235,0)); } 50% { filter: drop-shadow(0 0 7px rgba(37,99,235,0.6)); } }
    @keyframes repelL { 0%, 20% { transform: translateX(0); } 55%, 85% { transform: translateX(-26px); } 100% { transform: translateX(0); } }
    @keyframes repelR { 0%, 20% { transform: translateX(0); } 55%, 85% { transform: translateX(26px); } 100% { transform: translateX(0); } }
    @keyframes attractL { 0%, 20% { transform: translateX(0); } 55%, 85% { transform: translateX(18px); } 100% { transform: translateX(0); } }
    @keyframes attractR { 0%, 20% { transform: translateX(0); } 55%, 85% { transform: translateX(-18px); } 100% { transform: translateX(0); } }
    @keyframes beamFlow { 0% { stroke-dashoffset: 36; } 100% { stroke-dashoffset: 0; } }
    @keyframes trainRoll { 0% { opacity: 0; transform: translateX(-40px); } 100% { opacity: 1; transform: translateX(0); } }
    @keyframes strikeFade { 0%, 25% { opacity: 1; } 60%, 100% { opacity: 0.28; } }
    @keyframes drawLine { 0% { stroke-dashoffset: 220; } 100% { stroke-dashoffset: 0; } }
    @keyframes peelOff { 0%, 30% { opacity: 1; transform: translate(0, 0) rotate(0deg); } 80%, 100% { opacity: 0; transform: translate(16px, -18px) rotate(22deg); } }
    @keyframes cellFlex { 0%, 100% { rx: 46; ry: 34; } 50% { rx: 52; ry: 28; } }
    @keyframes dripDown { 0% { transform: translateY(0); opacity: 0.2; } 50% { opacity: 1; } 100% { transform: translateY(18px); opacity: 0; } }
    @keyframes flicker { 0%, 100% { transform: scaleY(1); } 50% { transform: scaleY(1.14); } }
    @keyframes scanMove { 0%, 15% { transform: translateX(0); } 50%, 65% { transform: translateX(165px); } 100% { transform: translateX(0); } }
    @keyframes swapObj { 0%, 20% { transform: translateX(0); } 65%, 100% { transform: translateX(-235px); } }
    @keyframes swapSub { 0%, 20% { transform: translateX(0); } 65%, 100% { transform: translateX(235px); } }

    .a-s1 { opacity: 0; animation: fadeSlideUp 0.55s ease forwards 0.15s; }
    .a-s2 { opacity: 0; animation: fadeSlideUp 0.55s ease forwards 0.85s; }
    .a-s3 { opacity: 0; animation: fadeSlideUp 0.55s ease forwards 1.6s; }
    .a-s4 { opacity: 0; animation: fadeSlideUp 0.55s ease forwards 2.35s; }
    .a-pop1 { opacity: 0; transform-box: fill-box; transform-origin: center; animation: popIn 0.5s ease forwards 0.25s; }
    .a-pop2 { opacity: 0; transform-box: fill-box; transform-origin: center; animation: popIn 0.5s ease forwards 1.0s; }
    .a-pop3 { opacity: 0; transform-box: fill-box; transform-origin: center; animation: popIn 0.5s ease forwards 1.75s; }
    .a-pop4 { opacity: 0; transform-box: fill-box; transform-origin: center; animation: popIn 0.5s ease forwards 2.4s; }
    .a-pulse { animation: pulseGlow 2.2s ease-in-out infinite; }
    .a-beam { stroke-dasharray: 8 4; animation: beamFlow 1.1s linear infinite; }
    .a-arc { stroke-dasharray: 220; stroke-dashoffset: 220; animation: drawLine 0.9s ease forwards 0.5s; }
    .a-arc2 { stroke-dasharray: 220; stroke-dashoffset: 220; animation: drawLine 0.8s ease forwards 1.45s; }
    .a-repel-l { animation: repelL 3s ease-in-out infinite; }
    .a-repel-r { animation: repelR 3s ease-in-out infinite; }
    .a-attr-l { animation: attractL 3s ease-in-out infinite; }
    .a-attr-r { animation: attractR 3s ease-in-out infinite; }
    .a-train1 { opacity: 0; animation: trainRoll 0.55s ease forwards 0.15s; }
    .a-train2 { opacity: 0; animation: trainRoll 0.55s ease forwards 0.65s; }
    .a-train3 { opacity: 0; animation: trainRoll 0.55s ease forwards 1.15s; }
    .a-train4 { opacity: 0; animation: trainRoll 0.55s ease forwards 1.65s; }
    .a-strike { animation: strikeFade 2.6s ease forwards; }
    .a-peel { transform-box: fill-box; transform-origin: center; animation: peelOff 2.6s ease forwards 0.5s; }
    .a-flex { animation: cellFlex 2.8s ease-in-out infinite; }
    .a-drip { animation: dripDown 1.6s ease-in infinite; }
    .a-flame { transform-box: fill-box; transform-origin: bottom center; animation: flicker 0.9s ease-in-out infinite; }
    .a-scan { animation: scanMove 4.2s ease-in-out infinite; }
    .a-swap-obj { animation: swapObj 3.2s ease forwards 0.4s; }
    .a-swap-sub { animation: swapSub 3.2s ease forwards 0.4s; }

    .sec { border-radius: 12px; padding: 12px 14px; margin-bottom: 10px; font-size: 14.5px; }
    .sec-title { font-size: 12px; font-weight: 800; text-transform: uppercase; letter-spacing: 0.4px; margin-bottom: 4px; }
    .sec-mistake { background: var(--rose-soft); border-left: 4px solid var(--rose); }
    .sec-mistake .sec-title { color: #be123c; }
    .sec-why { background: var(--warn-soft); border-left: 4px solid var(--warn); }
    .sec-why .sec-title { color: #b45309; }
    .sec-how { background: var(--good-soft); border-left: 4px solid var(--good); }
    .sec-how .sec-title { color: #15803d; }
    .sec-example { background: var(--purple-soft); border-left: 4px solid var(--purple); }
    .sec-example .sec-title { color: #6d28d9; }
    .ex-source { font-size: 12.5px; color: #5b21b6; font-weight: 700; margin-bottom: 6px; }
    .ex-question { background: #fff; border: 1px solid #ddd6fe; border-radius: 10px; padding: 10px 12px; font-weight: 700; color: #1e1b4b; margin-bottom: 10px; }
    .step-list { margin: 0; padding-left: 18px; }
    .step-list li { margin-bottom: 6px; }
    .ex-answer { margin-top: 8px; padding: 8px 12px; background: #ede9fe; border-radius: 8px; font-weight: 800; color: #4c1d95; }
    .card-actions { display: flex; flex-wrap: wrap; justify-content: space-between; align-items: center; gap: 10px; margin-top: 12px; padding-top: 10px; border-top: 1px solid var(--border); }
    .audio-btn { background: #eff6ff; color: #1d4ed8; border: 1.5px solid #bfdbfe; border-radius: 10px; padding: 7px 12px; font-size: 13px; font-weight: 700; cursor: pointer; }
    .done-btn { background: #f1f5f9; color: #334155; border: 1.5px solid #cbd5e1; border-radius: 10px; padding: 8px 14px; font-size: 13.5px; font-weight: 700; cursor: pointer; margin-left: auto; }
    .done-btn.is-done { background: #16a34a; border-color: #16a34a; color: #fff; }
    .footer-note { text-align: center; font-size: 12.5px; color: var(--muted); margin-top: 22px; }
  `;

  const styleEl = document.createElement('style');
  styleEl.textContent = css;
  document.head.appendChild(styleEl);

  function getAnimationSVG(type) {
    const svgs = {
      'money-2step': `
        <svg class="anim-svg" viewBox="0 0 520 155" xmlns="http://www.w3.org/2000/svg">
          <g class="a-s1">
            <rect x="12" y="18" width="118" height="46" rx="10" fill="#dbeafe" stroke="#3b82f6" stroke-width="2"/>
            <text x="71" y="38" text-anchor="middle" font-size="11" font-weight="700" fill="#1e40af">Storybook</text>
            <text x="71" y="55" text-anchor="middle" font-size="14" font-weight="800" fill="#1d4ed8">RM 18</text>
            <text x="142" y="47" text-anchor="middle" font-size="18" font-weight="800" fill="#2563eb">+</text>
            <rect x="154" y="18" width="118" height="46" rx="10" fill="#dbeafe" stroke="#3b82f6" stroke-width="2"/>
            <text x="213" y="38" text-anchor="middle" font-size="11" font-weight="700" fill="#1e40af">Pencil Case</text>
            <text x="213" y="55" text-anchor="middle" font-size="14" font-weight="800" fill="#1d4ed8">RM 14</text>
          </g>
          <g class="a-s2">
            <text x="290" y="47" text-anchor="middle" font-size="18" font-weight="800" fill="#15803d">=</text>
            <rect x="308" y="14" width="198" height="54" rx="12" fill="#dcfce7" stroke="#16a34a" stroke-width="2.5"/>
            <text x="407" y="36" text-anchor="middle" font-size="11" font-weight="800" fill="#166534">STEP 1: ADD ITEMS FIRST</text>
            <text x="407" y="56" text-anchor="middle" font-size="16" font-weight="800" fill="#15803d">Total Spent = RM 32</text>
          </g>
          <g class="a-s3">
            <rect x="12" y="88" width="150" height="52" rx="12" fill="#fef3c7" stroke="#d97706" stroke-width="2"/>
            <text x="87" y="109" text-anchor="middle" font-size="11" font-weight="800" fill="#92400e">WALLET HAD</text>
            <text x="87" y="129" text-anchor="middle" font-size="16" font-weight="800" fill="#b45309">RM 50</text>
            <text x="182" y="121" text-anchor="middle" font-size="22" font-weight="900" fill="#dc2626">−</text>
            <rect x="200" y="88" width="120" height="52" rx="12" fill="#dcfce7" stroke="#16a34a" stroke-width="2"/>
            <text x="260" y="109" text-anchor="middle" font-size="11" font-weight="800" fill="#166534">SPENT</text>
            <text x="260" y="129" text-anchor="middle" font-size="16" font-weight="800" fill="#15803d">RM 32</text>
            <text x="338" y="121" text-anchor="middle" font-size="20" font-weight="900" fill="#4f46e5">=</text>
            <rect x="356" y="86" width="150" height="56" rx="12" fill="#4f46e5" class="a-pulse"/>
            <text x="431" y="108" text-anchor="middle" font-size="11" font-weight="700" fill="#e0e7ff">STEP 2: LEFT</text>
            <text x="431" y="130" text-anchor="middle" font-size="18" font-weight="900" fill="#ffffff">RM 18</text>
          </g>
        </svg>`,

      'clock-bridge': `
        <svg class="anim-svg" viewBox="0 0 520 150" xmlns="http://www.w3.org/2000/svg">
          <line x1="40" y1="108" x2="480" y2="108" stroke="#94a3b8" stroke-width="4" stroke-linecap="round"/>
          <g class="a-pop1">
            <circle cx="70" cy="108" r="10" fill="#2563eb"/>
            <text x="70" y="136" text-anchor="middle" font-size="13" font-weight="800" fill="#1e3a8a">4:20 PM</text>
          </g>
          <path d="M 70 100 Q 195 14 320 100" fill="none" stroke="#f59e0b" stroke-width="4" class="a-arc"/>
          <g class="a-s2">
            <rect x="148" y="24" width="96" height="26" rx="13" fill="#fef3c7" stroke="#f59e0b" stroke-width="2"/>
            <text x="196" y="41" text-anchor="middle" font-size="12" font-weight="800" fill="#b45309">+40 min</text>
            <circle cx="320" cy="108" r="12" fill="#f59e0b" class="a-pulse"/>
            <text x="320" y="136" text-anchor="middle" font-size="13" font-weight="800" fill="#b45309">5:00 PM (Bridge!)</text>
          </g>
          <path d="M 320 100 Q 385 45 450 100" fill="none" stroke="#16a34a" stroke-width="4" class="a-arc2"/>
          <g class="a-s3">
            <rect x="355" y="42" width="76" height="25" rx="12" fill="#dcfce7" stroke="#16a34a" stroke-width="2"/>
            <text x="393" y="59" text-anchor="middle" font-size="12" font-weight="800" fill="#15803d">+5 min</text>
            <circle cx="450" cy="108" r="12" fill="#16a34a"/>
            <text x="450" y="136" text-anchor="middle" font-size="14" font-weight="900" fill="#15803d">5:05 PM</text>
          </g>
        </svg>`,

      'magnet-poles': `
        <svg class="anim-svg" viewBox="0 0 520 155" xmlns="http://www.w3.org/2000/svg">
          <text x="130" y="22" text-anchor="middle" font-size="12" font-weight="800" fill="#be123c">SAME POLES (N + N) → REPEL</text>
          <g class="a-repel-l">
            <rect x="44" y="34" width="42" height="34" rx="4" fill="#3b82f6"/><text x="65" y="56" text-anchor="middle" font-size="14" font-weight="800" fill="#fff">S</text>
            <rect x="86" y="34" width="42" height="34" rx="4" fill="#ef4444"/><text x="107" y="56" text-anchor="middle" font-size="14" font-weight="800" fill="#fff">N</text>
          </g>
          <g class="a-repel-r">
            <rect x="138" y="34" width="42" height="34" rx="4" fill="#ef4444"/><text x="159" y="56" text-anchor="middle" font-size="14" font-weight="800" fill="#fff">N</text>
            <rect x="180" y="34" width="42" height="34" rx="4" fill="#3b82f6"/><text x="201" y="56" text-anchor="middle" font-size="14" font-weight="800" fill="#fff">S</text>
          </g>
          <text x="133" y="92" text-anchor="middle" font-size="12" font-weight="800" fill="#e11d48">← Push Away! →</text>

          <line x1="262" y1="14" x2="262" y2="142" stroke="#cbd5e1" stroke-width="2" stroke-dasharray="5 5"/>

          <text x="392" y="22" text-anchor="middle" font-size="12" font-weight="800" fill="#15803d">DIFFERENT (N + S) → ATTRACT</text>
          <g class="a-attr-l">
            <rect x="292" y="34" width="42" height="34" rx="4" fill="#3b82f6"/><text x="313" y="56" text-anchor="middle" font-size="14" font-weight="800" fill="#fff">S</text>
            <rect x="334" y="34" width="42" height="34" rx="4" fill="#ef4444"/><text x="355" y="56" text-anchor="middle" font-size="14" font-weight="800" fill="#fff">N</text>
          </g>
          <g class="a-attr-r">
            <rect x="406" y="34" width="42" height="34" rx="4" fill="#3b82f6"/><text x="427" y="56" text-anchor="middle" font-size="14" font-weight="800" fill="#fff">S</text>
            <rect x="448" y="34" width="42" height="34" rx="4" fill="#ef4444"/><text x="469" y="56" text-anchor="middle" font-size="14" font-weight="800" fill="#fff">N</text>
          </g>
          <text x="392" y="92" text-anchor="middle" font-size="12" font-weight="800" fill="#16a34a">→ Pull Together! ←</text>
          <rect x="78" y="110" width="364" height="32" rx="10" fill="#eef2ff" stroke="#818cf8" stroke-width="1.5"/>
          <text x="260" y="130" text-anchor="middle" font-size="12.5" font-weight="800" fill="#312e81">Remember: Like = REPEL (R-eject) • Unlike = ATTRACT</text>
        </svg>`,

      'light-beam': `
        <svg class="anim-svg" viewBox="0 0 520 158" xmlns="http://www.w3.org/2000/svg">
          <rect x="14" y="20" width="46" height="22" rx="5" fill="#475569"/><text x="37" y="35" text-anchor="middle" font-size="10" font-weight="800" fill="#fde047">TORCH</text>
          <line x1="60" y1="31" x2="430" y2="31" stroke="#f59e0b" stroke-width="4" class="a-beam"/>
          <rect x="210" y="14" width="16" height="34" rx="3" fill="#bae6fd" fill-opacity="0.6" stroke="#0284c7" stroke-width="2"/>
          <text x="455" y="35" text-anchor="middle" font-size="12" font-weight="800" fill="#0369a1">TRANSPARENT</text>
          <text x="320" y="23" text-anchor="middle" font-size="10.5" font-weight="700" fill="#0284c7">ALL light passes clearly</text>

          <rect x="14" y="68" width="46" height="22" rx="5" fill="#475569"/><text x="37" y="83" text-anchor="middle" font-size="10" font-weight="800" fill="#fde047">TORCH</text>
          <line x1="60" y1="79" x2="210" y2="79" stroke="#f59e0b" stroke-width="4" class="a-beam"/>
          <line x1="226" y1="79" x2="385" y2="73" stroke="#fbbf24" stroke-width="2" opacity="0.65" class="a-beam"/>
          <line x1="226" y1="79" x2="385" y2="87" stroke="#fbbf24" stroke-width="2" opacity="0.65" class="a-beam"/>
          <rect x="210" y="62" width="16" height="34" rx="3" fill="#cbd5e1" stroke="#64748b" stroke-width="2"/>
          <text x="455" y="83" text-anchor="middle" font-size="12" font-weight="800" fill="#64748b">TRANSLUCENT</text>
          <text x="315" y="70" text-anchor="middle" font-size="10.5" font-weight="700" fill="#64748b">SOME blurry light</text>

          <rect x="14" y="116" width="46" height="22" rx="5" fill="#475569"/><text x="37" y="131" text-anchor="middle" font-size="10" font-weight="800" fill="#fde047">TORCH</text>
          <line x1="60" y1="127" x2="208" y2="127" stroke="#f59e0b" stroke-width="4" class="a-beam"/>
          <rect x="210" y="110" width="18" height="34" rx="3" fill="#78350f"/>
          <rect x="234" y="113" width="140" height="28" rx="6" fill="#1e293b" opacity="0.85"/>
          <text x="304" y="131" text-anchor="middle" font-size="11" font-weight="800" fill="#f8fafc">DARK SHADOW</text>
          <text x="455" y="131" text-anchor="middle" font-size="12" font-weight="800" fill="#78350f">OPAQUE</text>
        </svg>`,

      'cn-train': `
        <svg class="anim-svg" viewBox="0 0 520 145" xmlns="http://www.w3.org/2000/svg">
          <line x1="16" y1="112" x2="504" y2="112" stroke="#64748b" stroke-width="4" stroke-dasharray="10 6"/>
          <g class="a-train1">
            <rect x="20" y="34" width="106" height="62" rx="12" fill="#f59e0b"/>
            <text x="73" y="56" text-anchor="middle" font-size="11" font-weight="800" fill="#fef3c7">1. TIME FIRST!</text>
            <text x="73" y="82" text-anchor="middle" font-size="22" font-weight="900" fill="#fff">今天</text>
            <circle cx="42" cy="104" r="8" fill="#1e293b"/><circle cx="104" cy="104" r="8" fill="#1e293b"/>
          </g>
          <g class="a-train2">
            <line x1="126" y1="74" x2="144" y2="74" stroke="#475569" stroke-width="4"/>
            <rect x="144" y="34" width="90" height="62" rx="12" fill="#2563eb"/>
            <text x="189" y="56" text-anchor="middle" font-size="11" font-weight="800" fill="#dbeafe">2. WHO</text>
            <text x="189" y="82" text-anchor="middle" font-size="22" font-weight="900" fill="#fff">我</text>
            <circle cx="164" cy="104" r="8" fill="#1e293b"/><circle cx="214" cy="104" r="8" fill="#1e293b"/>
          </g>
          <g class="a-train3">
            <line x1="234" y1="74" x2="252" y2="74" stroke="#475569" stroke-width="4"/>
            <rect x="252" y="34" width="114" height="62" rx="12" fill="#7c3aed"/>
            <text x="309" y="56" text-anchor="middle" font-size="11" font-weight="800" fill="#ede9fe">3. HELP WHO</text>
            <text x="309" y="82" text-anchor="middle" font-size="21" font-weight="900" fill="#fff">帮妈妈</text>
            <circle cx="274" cy="104" r="8" fill="#1e293b"/><circle cx="344" cy="104" r="8" fill="#1e293b"/>
          </g>
          <g class="a-train4">
            <line x1="366" y1="74" x2="384" y2="74" stroke="#475569" stroke-width="4"/>
            <rect x="384" y="34" width="114" height="62" rx="12" fill="#16a34a"/>
            <text x="441" y="56" text-anchor="middle" font-size="11" font-weight="800" fill="#dcfce7">4. ACTION</text>
            <text x="441" y="82" text-anchor="middle" font-size="22" font-weight="900" fill="#fff">扫地。</text>
            <circle cx="406" cy="104" r="8" fill="#1e293b"/><circle cx="476" cy="104" r="8" fill="#1e293b"/>
          </g>
          <text x="260" y="135" text-anchor="middle" font-size="12" font-weight="800" fill="#334155">Chinese Rule: TIME rides at the front — NEVER at the end!</text>
        </svg>`,

      'cn-radical': `
        <svg class="anim-svg" viewBox="0 0 520 148" xmlns="http://www.w3.org/2000/svg">
          <g class="a-s1">
            <rect x="16" y="18" width="228" height="114" rx="14" fill="#eff6ff" stroke="#3b82f6" stroke-width="2"/>
            <text x="130" y="38" text-anchor="middle" font-size="12" font-weight="800" fill="#1d4ed8">干净 (gān jìng = clean)</text>
            <rect x="32" y="48" width="54" height="50" rx="8" fill="#bae6fd"/><text x="59" y="82" text-anchor="middle" font-size="26" font-weight="900" fill="#0369a1">冫</text>
            <text x="102" y="80" text-anchor="middle" font-size="20" font-weight="900" fill="#2563eb">+</text>
            <rect x="116" y="48" width="50" height="50" rx="8" fill="#dbeafe"/><text x="141" y="82" text-anchor="middle" font-size="26" font-weight="900" fill="#1e40af">争</text>
            <text x="178" y="80" text-anchor="middle" font-size="18" font-weight="900" fill="#16a34a">=</text>
            <text x="210" y="84" text-anchor="middle" font-size="30" font-weight="900" fill="#15803d" class="a-pulse">净</text>
            <text x="130" y="120" text-anchor="middle" font-size="11" font-weight="700" fill="#1e3a8a">2 water drops (冫) wash clean!</text>
          </g>
          <g class="a-s2">
            <rect x="274" y="18" width="230" height="114" rx="14" fill="#fef3c7" stroke="#d97706" stroke-width="2"/>
            <text x="389" y="38" text-anchor="middle" font-size="12" font-weight="800" fill="#92400e">扫地 (sǎo dì = sweep floor)</text>
            <rect x="290" y="48" width="54" height="50" rx="8" fill="#fde68a"/><text x="317" y="82" text-anchor="middle" font-size="26" font-weight="900" fill="#b45309">扌</text>
            <text x="360" y="80" text-anchor="middle" font-size="20" font-weight="900" fill="#d97706">+</text>
            <rect x="374" y="48" width="50" height="50" rx="8" fill="#fef08a"/><text x="399" y="82" text-anchor="middle" font-size="26" font-weight="900" fill="#92400e">彐</text>
            <text x="436" y="80" text-anchor="middle" font-size="18" font-weight="900" fill="#16a34a">=</text>
            <text x="468" y="84" text-anchor="middle" font-size="30" font-weight="900" fill="#15803d" class="a-pulse">扫</text>
            <text x="389" y="120" text-anchor="middle" font-size="11" font-weight="700" fill="#92400e">Hand (扌) holding a broom (彐)!</text>
          </g>
        </svg>`,

      'bm-bridge': `
        <svg class="anim-svg" viewBox="0 0 520 148" xmlns="http://www.w3.org/2000/svg">
          <g class="a-s1">
            <rect x="14" y="24" width="168" height="54" rx="12" fill="#dbeafe" stroke="#3b82f6" stroke-width="2"/>
            <text x="98" y="46" text-anchor="middle" font-size="11.5" font-weight="800" fill="#1e3a8a">Dia tidak ke sekolah</text>
            <text x="98" y="65" text-anchor="middle" font-size="10.5" fill="#1d4ed8">(What happened)</text>
          </g>
          <g class="a-pop2">
            <rect x="196" y="22" width="128" height="58" rx="14" fill="#16a34a" class="a-pulse"/>
            <text x="260" y="48" text-anchor="middle" font-size="17" font-weight="900" fill="#fff">kerana</text>
            <text x="260" y="68" text-anchor="middle" font-size="11" font-weight="700" fill="#dcfce7">= BECAUSE</text>
          </g>
          <g class="a-s3">
            <rect x="338" y="24" width="168" height="54" rx="12" fill="#fef3c7" stroke="#f59e0b" stroke-width="2"/>
            <text x="422" y="46" text-anchor="middle" font-size="12" font-weight="800" fill="#92400e">demam panas.</text>
            <text x="422" y="65" text-anchor="middle" font-size="10.5" fill="#b45309">(THE REASON!)</text>
          </g>
          <g class="a-s4">
            <rect x="30" y="96" width="142" height="36" rx="10" fill="#fff" stroke="#cbd5e1" stroke-width="1.5"/>
            <text x="101" y="119" text-anchor="middle" font-size="12" font-weight="800" fill="#15803d">kerana = because</text>
            <rect x="189" y="96" width="142" height="36" rx="10" fill="#fff" stroke="#cbd5e1" stroke-width="1.5"/>
            <text x="260" y="119" text-anchor="middle" font-size="12" font-weight="800" fill="#2563eb">dengan = with</text>
            <rect x="348" y="96" width="142" height="36" rx="10" fill="#fff" stroke="#cbd5e1" stroke-width="1.5"/>
            <text x="419" y="119" text-anchor="middle" font-size="12" font-weight="800" fill="#7c3aed">dan = and</text>
          </g>
        </svg>`,

      'bm-classifier': `
        <svg class="anim-svg" viewBox="0 0 520 148" xmlns="http://www.w3.org/2000/svg">
          <g class="a-pop1">
            <rect x="18" y="20" width="150" height="110" rx="14" fill="#dbeafe" stroke="#2563eb" stroke-width="2.5" class="a-pulse"/>
            <text x="93" y="46" text-anchor="middle" font-size="18" font-weight="900" fill="#1d4ed8">buah</text>
            <text x="93" y="76" text-anchor="middle" font-size="24">📚 🏠 🚗</text>
            <text x="93" y="108" text-anchor="middle" font-size="11" font-weight="700" fill="#1e40af">buku, rumah, kereta</text>
          </g>
          <g class="a-pop2">
            <rect x="185" y="20" width="150" height="110" rx="14" fill="#fef3c7" stroke="#d97706" stroke-width="2"/>
            <text x="260" y="46" text-anchor="middle" font-size="18" font-weight="900" fill="#b45309">batang</text>
            <text x="260" y="76" text-anchor="middle" font-size="24">✏️ 📏 🌳</text>
            <text x="260" y="108" text-anchor="middle" font-size="11" font-weight="700" fill="#92400e">pensel, pembaris</text>
          </g>
          <g class="a-pop3">
            <rect x="352" y="20" width="150" height="110" rx="14" fill="#dcfce7" stroke="#16a34a" stroke-width="2"/>
            <text x="427" y="46" text-anchor="middle" font-size="18" font-weight="900" fill="#15803d">ekor</text>
            <text x="427" y="76" text-anchor="middle" font-size="24">🐱 🐟 🐦</text>
            <text x="427" y="108" text-anchor="middle" font-size="11" font-weight="700" fill="#166534">kucing, ikan, burung</text>
          </g>
        </svg>`,

      'eng-triangle': `
        <svg class="anim-svg" viewBox="0 0 520 156" xmlns="http://www.w3.org/2000/svg">
          <g class="a-pop1">
            <polygon points="260,12 185,56 335,56" fill="#2563eb" class="a-pulse"/>
            <text x="260" y="43" text-anchor="middle" font-size="15" font-weight="900" fill="#fff">AT</text>
            <text x="420" y="42" text-anchor="middle" font-size="12" font-weight="800" fill="#1d4ed8">Exact Clock: at 4:00 PM</text>
          </g>
          <g class="a-pop2">
            <polygon points="182,60 338,60 375,102 145,102" fill="#0d9488"/>
            <text x="260" y="87" text-anchor="middle" font-size="15" font-weight="900" fill="#fff">ON</text>
            <text x="438" y="86" text-anchor="middle" font-size="12" font-weight="800" fill="#0f766e">Days: on Saturday</text>
          </g>
          <g class="a-pop3">
            <polygon points="142,106 378,106 415,146 105,146" fill="#7c3aed"/>
            <text x="260" y="132" text-anchor="middle" font-size="15" font-weight="900" fill="#fff">IN</text>
            <text x="448" y="132" text-anchor="middle" font-size="11.5" font-weight="800" fill="#6d28d9">Months: in Dec</text>
          </g>
          <text x="64" y="82" text-anchor="middle" font-size="11.5" font-weight="800" fill="#475569">Smallest</text>
          <text x="64" y="100" text-anchor="middle" font-size="14" font-weight="900" fill="#475569">↓</text>
          <text x="64" y="118" text-anchor="middle" font-size="11.5" font-weight="800" fill="#475569">Biggest</text>
        </svg>`,

      'eng-does': `
        <svg class="anim-svg" viewBox="0 0 520 148" xmlns="http://www.w3.org/2000/svg">
          <g class="a-s1">
            <rect x="18" y="18" width="228" height="112" rx="14" fill="#dcfce7" stroke="#16a34a" stroke-width="2.5"/>
            <text x="132" y="42" text-anchor="middle" font-size="12" font-weight="800" fill="#166534">1 PERSON (He / She / John)</text>
            <rect x="38" y="54" width="188" height="36" rx="10" fill="#16a34a" class="a-pulse"/>
            <text x="132" y="77" text-anchor="middle" font-size="15" font-weight="900" fill="#fff">DOES not rush ✓</text>
            <text x="132" y="114" text-anchor="middle" font-size="11.5" font-weight="700" fill="#dc2626">Never "does not rushes" ✗</text>
          </g>
          <g class="a-s2">
            <rect x="274" y="18" width="228" height="112" rx="14" fill="#eff6ff" stroke="#3b82f6" stroke-width="2"/>
            <text x="388" y="42" text-anchor="middle" font-size="12" font-weight="800" fill="#1e40af">I / You / We / They (2+)</text>
            <rect x="294" y="54" width="188" height="36" rx="10" fill="#2563eb"/>
            <text x="388" y="77" text-anchor="middle" font-size="15" font-weight="900" fill="#fff">DO not rush ✓</text>
            <text x="388" y="114" text-anchor="middle" font-size="11.5" font-weight="700" fill="#1e3a8a">Keep the action verb plain!</text>
          </g>
        </svg>`,

      'sva-of': `
        <svg class="anim-svg" viewBox="0 0 520 155" xmlns="http://www.w3.org/2000/svg">
          <g class="a-s1">
            <text x="42" y="54" font-size="18" font-weight="800" fill="#1e293b">The</text>
            <rect x="82" y="30" width="52" height="34" rx="8" fill="#dcfce7" stroke="#16a34a" stroke-width="2.5" class="a-pulse"/>
            <text x="108" y="53" text-anchor="middle" font-size="19" font-weight="900" fill="#15803d">list</text>
          </g>
          <g class="a-strike">
            <rect x="142" y="30" width="194" height="34" rx="8" fill="#ffe4e6" stroke="#f43f5e" stroke-width="1.5" stroke-dasharray="4 3"/>
            <text x="239" y="53" text-anchor="middle" font-size="16" font-weight="700" fill="#be123c">[ of Saturday chores ]</text>
            <line x1="148" y1="47" x2="330" y2="47" stroke="#e11d48" stroke-width="2.5"/>
          </g>
          <g class="a-pop3">
            <rect x="348" y="28" width="52" height="38" rx="10" fill="#16a34a"/>
            <text x="374" y="53" text-anchor="middle" font-size="20" font-weight="900" fill="#fff">IS</text>
            <text x="412" y="53" font-size="17" font-weight="700" fill="#1e293b">pinned.</text>
          </g>
          <path d="M 108 66 Q 241 118 374 68" fill="none" stroke="#16a34a" stroke-width="3.5" class="a-arc2"/>
          <g class="a-s4">
            <rect x="86" y="108" width="348" height="34" rx="10" fill="#f0fdf4" stroke="#86efac" stroke-width="1.5"/>
            <text x="260" y="129" text-anchor="middle" font-size="12.5" font-weight="800" fill="#166534">Bracket out "of ..." → Match ONLY the noun BEFORE "of"!</text>
          </g>
        </svg>`,

      'did-base': `
        <svg class="anim-svg" viewBox="0 0 520 148" xmlns="http://www.w3.org/2000/svg">
          <g class="a-s1">
            <rect x="28" y="42" width="118" height="48" rx="12" fill="#fef3c7" stroke="#f59e0b" stroke-width="2.5" class="a-pulse"/>
            <text x="87" y="72" text-anchor="middle" font-size="20" font-weight="900" fill="#b45309">did not</text>
            <rect x="40" y="14" width="94" height="22" rx="11" fill="#f59e0b"/>
            <text x="87" y="29" text-anchor="middle" font-size="10.5" font-weight="800" fill="#fff">PAST TENSE ★</text>
          </g>
          <g class="a-s2">
            <rect x="176" y="42" width="132" height="48" rx="12" fill="#dcfce7" stroke="#16a34a" stroke-width="2.5"/>
            <text x="242" y="72" text-anchor="middle" font-size="21" font-weight="900" fill="#15803d">realise</text>
          </g>
          <g class="a-peel">
            <rect x="304" y="42" width="34" height="48" rx="8" fill="#fecdd3" stroke="#e11d48" stroke-width="2"/>
            <text x="321" y="72" text-anchor="middle" font-size="20" font-weight="900" fill="#be123c">d</text>
          </g>
          <g class="a-s3">
            <text x="424" y="64" text-anchor="middle" font-size="13" font-weight="800" fill="#15803d">✓ Plain BASE verb</text>
            <text x="424" y="84" text-anchor="middle" font-size="12" font-weight="700" fill="#64748b">(no -ed needed!)</text>
            <rect x="52" y="106" width="416" height="30" rx="10" fill="#eff6ff" stroke="#93c5fd" stroke-width="1.5"/>
            <text x="260" y="126" text-anchor="middle" font-size="12" font-weight="800" fill="#1e40af">One Past Mark Rule: "did" holds past tense → next verb stays plain!</text>
          </g>
        </svg>`,

      'ratio-bar': `
        <svg class="anim-svg" viewBox="0 0 520 156" xmlns="http://www.w3.org/2000/svg">
          <text x="16" y="34" font-size="12" font-weight="800" fill="#1e3a8a">Joseph (5)</text>
          <g class="a-s1">
            <rect x="92" y="16" width="54" height="30" rx="6" fill="#3b82f6"/><text x="119" y="36" text-anchor="middle" font-size="12" font-weight="800" fill="#fff">12</text>
            <rect x="150" y="16" width="54" height="30" rx="6" fill="#3b82f6"/><text x="177" y="36" text-anchor="middle" font-size="12" font-weight="800" fill="#fff">12</text>
            <rect x="208" y="16" width="54" height="30" rx="6" fill="#3b82f6"/><text x="235" y="36" text-anchor="middle" font-size="12" font-weight="800" fill="#fff">12</text>
            <rect x="266" y="16" width="54" height="30" rx="6" fill="#f59e0b" class="a-pulse"/><text x="293" y="36" text-anchor="middle" font-size="12" font-weight="900" fill="#fff">12</text>
            <rect x="324" y="16" width="54" height="30" rx="6" fill="#f59e0b" class="a-pulse"/><text x="351" y="36" text-anchor="middle" font-size="12" font-weight="900" fill="#fff">12</text>
          </g>
          <text x="16" y="76" font-size="12" font-weight="800" fill="#0f766e">John (3)</text>
          <g class="a-s2">
            <rect x="92" y="58" width="54" height="30" rx="6" fill="#14b8a6"/><text x="119" y="78" text-anchor="middle" font-size="12" font-weight="800" fill="#fff">12</text>
            <rect x="150" y="58" width="54" height="30" rx="6" fill="#14b8a6"/><text x="177" y="78" text-anchor="middle" font-size="12" font-weight="800" fill="#fff">12</text>
            <rect x="208" y="58" width="54" height="30" rx="6" fill="#14b8a6"/><text x="235" y="78" text-anchor="middle" font-size="12" font-weight="800" fill="#fff">12</text>
          </g>
          <g class="a-s3">
            <rect x="266" y="58" width="112" height="30" rx="8" fill="#fef3c7" stroke="#f59e0b" stroke-width="2" stroke-dasharray="4 3"/>
            <text x="322" y="77" text-anchor="middle" font-size="12" font-weight="900" fill="#b45309">2 parts MORE = RM 24</text>
            <rect x="394" y="18" width="112" height="68" rx="12" fill="#eef2ff" stroke="#6366f1" stroke-width="2"/>
            <text x="450" y="40" text-anchor="middle" font-size="11" font-weight="800" fill="#4338ca">8 parts = RM 96</text>
            <text x="450" y="60" text-anchor="middle" font-size="13" font-weight="900" fill="#312e81">1 part = RM 12</text>
            <text x="450" y="77" text-anchor="middle" font-size="10.5" font-weight="700" fill="#4338ca">(96 ÷ 8)</text>
          </g>
          <text x="260" y="132" text-anchor="middle" font-size="12" font-weight="800" fill="#334155">Step 1: Add parts (8) → Step 2: Divide (RM 12) → Step 3: Multiply diff (2 × 12 = RM 24)</text>
        </svg>`,

      'pct-discount': `
        <svg class="anim-svg" viewBox="0 0 520 148" xmlns="http://www.w3.org/2000/svg">
          <g class="a-s1">
            <rect x="18" y="24" width="134" height="72" rx="14" fill="#dbeafe" stroke="#2563eb" stroke-width="2"/>
            <text x="85" y="48" text-anchor="middle" font-size="11" font-weight="800" fill="#1e40af">ORIGINAL PRICE</text>
            <text x="85" y="78" text-anchor="middle" font-size="22" font-weight="900" fill="#1d4ed8">RM 90</text>
          </g>
          <g class="a-s2">
            <text x="172" y="68" text-anchor="middle" font-size="22" font-weight="900" fill="#e11d48">−</text>
            <rect x="192" y="24" width="144" height="72" rx="14" fill="#ffe4e6" stroke="#e11d48" stroke-width="2"/>
            <text x="264" y="45" text-anchor="middle" font-size="11" font-weight="800" fill="#be123c">20% DISCOUNT</text>
            <text x="264" y="67" text-anchor="middle" font-size="17" font-weight="900" fill="#e11d48">RM 18 off</text>
            <text x="264" y="85" text-anchor="middle" font-size="10.5" font-weight="700" fill="#9f1239">(10% = 9 → ×2 = 18)</text>
          </g>
          <g class="a-s3">
            <text x="356" y="68" text-anchor="middle" font-size="22" font-weight="900" fill="#16a34a">=</text>
            <rect x="374" y="20" width="132" height="80" rx="14" fill="#16a34a" class="a-pulse"/>
            <text x="440" y="46" text-anchor="middle" font-size="11" font-weight="800" fill="#dcfce7">SALE PRICE</text>
            <text x="440" y="78" text-anchor="middle" font-size="24" font-weight="900" fill="#fff">RM 72</text>
          </g>
          <text x="260" y="130" text-anchor="middle" font-size="12" font-weight="800" fill="#334155">Don't stop at RM 18! Always subtract Discount from Original Price.</text>
        </svg>`,

      'cell-compare': `
        <svg class="anim-svg" viewBox="0 0 520 156" xmlns="http://www.w3.org/2000/svg">
          <g>
            <text x="130" y="20" text-anchor="middle" font-size="12.5" font-weight="800" fill="#15803d">PLANT CELL (Fixed Shape)</text>
            <rect x="52" y="30" width="156" height="86" rx="10" fill="#bbf7d0" stroke="#15803d" stroke-width="5" class="a-pulse"/>
            <rect x="64" y="40" width="132" height="66" rx="6" fill="#dcfce7" stroke="#22c55e" stroke-width="1.5"/>
            <circle cx="96" cy="72" r="14" fill="#6366f1"/><text x="96" y="76" text-anchor="middle" font-size="9" font-weight="800" fill="#fff">Nuc</text>
            <ellipse cx="152" cy="58" rx="13" ry="7" fill="#16a34a"/><ellipse cx="160" cy="84" rx="13" ry="7" fill="#16a34a"/>
            <text x="130" y="136" text-anchor="middle" font-size="11.5" font-weight="800" fill="#166534">Has CELL WALL + Chloroplasts</text>
          </g>
          <line x1="260" y1="16" x2="260" y2="144" stroke="#cbd5e1" stroke-width="2" stroke-dasharray="4 4"/>
          <g>
            <text x="390" y="20" text-anchor="middle" font-size="12.5" font-weight="800" fill="#1d4ed8">ANIMAL CELL (Irregular)</text>
            <ellipse cx="390" cy="74" rx="50" ry="34" fill="#dbeafe" stroke="#2563eb" stroke-width="2.5" class="a-flex"/>
            <circle cx="384" cy="74" r="14" fill="#6366f1"/><text x="384" y="78" text-anchor="middle" font-size="9" font-weight="800" fill="#fff">Nuc</text>
            <text x="390" y="136" text-anchor="middle" font-size="11.5" font-weight="800" fill="#1e40af">NO Cell Wall → Soft &amp; Flexible</text>
          </g>
        </svg>`,

      'lab-hazard': `
        <svg class="anim-svg" viewBox="0 0 520 150" xmlns="http://www.w3.org/2000/svg">
          <g class="a-pop1">
            <rect x="20" y="16" width="146" height="118" rx="14" fill="#fff1f2" stroke="#e11d48" stroke-width="2"/>
            <text x="93" y="38" text-anchor="middle" font-size="12" font-weight="900" fill="#be123c">CORROSIVE</text>
            <circle cx="93" cy="56" r="5" fill="#e11d48" class="a-drip"/>
            <rect x="52" y="84" width="82" height="10" rx="3" fill="#64748b"/>
            <text x="93" y="118" text-anchor="middle" font-size="10.5" font-weight="700" fill="#9f1239">Burns skin / metal</text>
          </g>
          <g class="a-pop2">
            <rect x="187" y="16" width="146" height="118" rx="14" fill="#fffbeb" stroke="#f59e0b" stroke-width="2"/>
            <text x="260" y="38" text-anchor="middle" font-size="12" font-weight="900" fill="#b45309">FLAMMABLE</text>
            <path d="M260 50 C274 66 276 84 260 94 C244 84 246 66 260 50 Z" fill="#f97316" class="a-flame"/>
            <text x="260" y="118" text-anchor="middle" font-size="10.5" font-weight="700" fill="#92400e">Catches fire easily</text>
          </g>
          <g class="a-pop3">
            <rect x="354" y="16" width="146" height="118" rx="14" fill="#f0fdf4" stroke="#16a34a" stroke-width="2"/>
            <text x="427" y="38" text-anchor="middle" font-size="12" font-weight="900" fill="#15803d">SAFE HABIT ✓</text>
            <text x="427" y="76" text-anchor="middle" font-size="28">🥽 🧪↗</text>
            <text x="427" y="118" text-anchor="middle" font-size="10.5" font-weight="700" fill="#166534">Goggles + point away</text>
          </g>
        </svg>`,

      'cn-connector': `
        <svg class="anim-svg" viewBox="0 0 520 148" xmlns="http://www.w3.org/2000/svg">
          <g class="a-s1">
            <rect x="16" y="16" width="218" height="52" rx="12" fill="#dbeafe" stroke="#2563eb" stroke-width="2"/>
            <text x="125" y="38" text-anchor="middle" font-size="14" font-weight="900" fill="#1d4ed8">只要 每天认真复习</text>
            <text x="125" y="57" text-anchor="middle" font-size="10.5" font-weight="700" fill="#1e40af">As long as (Condition)</text>
          </g>
          <text x="256" y="48" text-anchor="middle" font-size="20" font-weight="900" fill="#16a34a" class="a-pulse">→</text>
          <g class="a-s2">
            <rect x="278" y="16" width="226" height="52" rx="12" fill="#dcfce7" stroke="#16a34a" stroke-width="2"/>
            <text x="391" y="38" text-anchor="middle" font-size="14" font-weight="900" fill="#15803d">成绩 就 一定会进步</text>
            <text x="391" y="57" text-anchor="middle" font-size="10.5" font-weight="700" fill="#166534">Then (Result)</text>
          </g>
          <g class="a-s3">
            <rect x="16" y="84" width="488" height="48" rx="12" fill="#f5f3ff" stroke="#7c3aed" stroke-width="2"/>
            <text x="260" y="105" text-anchor="middle" font-size="13.5" font-weight="900" fill="#5b21b6">约瑟 不但 完成了功课，而且 还帮助弟弟。</text>
            <text x="260" y="123" text-anchor="middle" font-size="11" font-weight="700" fill="#6d28d9">Same subject (约瑟) goes BEFORE 不但……而且…… (Not only... but also...)</text>
          </g>
        </svg>`,

      'cn-anpai': `
        <svg class="anim-svg" viewBox="0 0 520 146" xmlns="http://www.w3.org/2000/svg">
          <text x="260" y="24" text-anchor="middle" font-size="13" font-weight="900" fill="#1e3a8a">安排 (ān pái) = Line up in order / Plan</text>
          <g class="a-train1">
            <rect x="26" y="42" width="140" height="54" rx="12" fill="#dbeafe" stroke="#2563eb" stroke-width="2"/>
            <text x="96" y="66" text-anchor="middle" font-size="15" font-weight="900" fill="#1d4ed8">Slot 1: 学习</text>
            <text x="96" y="85" text-anchor="middle" font-size="11" fill="#1e40af">9:00 AM Study</text>
          </g>
          <g class="a-train2">
            <rect x="190" y="42" width="140" height="54" rx="12" fill="#dcfce7" stroke="#16a34a" stroke-width="2"/>
            <text x="260" y="66" text-anchor="middle" font-size="15" font-weight="900" fill="#15803d">Slot 2: 运动</text>
            <text x="260" y="85" text-anchor="middle" font-size="11" fill="#166534">4:30 PM Sports</text>
          </g>
          <g class="a-train3">
            <rect x="354" y="42" width="140" height="54" rx="12" fill="#fef3c7" stroke="#d97706" stroke-width="2"/>
            <text x="424" y="66" text-anchor="middle" font-size="15" font-weight="900" fill="#b45309">Slot 3: 休息</text>
            <text x="424" y="85" text-anchor="middle" font-size="11" fill="#92400e">8:00 PM Rest</text>
          </g>
          <text x="260" y="126" text-anchor="middle" font-size="12.5" font-weight="800" fill="#312e81">合理安排时间 (Plan time reasonably) — NOT 安静 (quiet) or 安全 (safe)</text>
        </svg>`,

      'bm-pasif': `
        <svg class="anim-svg" viewBox="0 0 520 156" xmlns="http://www.w3.org/2000/svg">
          <text x="260" y="20" text-anchor="middle" font-size="11.5" font-weight="800" fill="#475569">Watch Active flip into AYAT PASIF:</text>
          <g class="a-swap-sub">
            <rect x="26" y="34" width="128" height="44" rx="10" fill="#dbeafe" stroke="#2563eb" stroke-width="2"/>
            <text x="90" y="61" text-anchor="middle" font-size="14" font-weight="800" fill="#1d4ed8">oleh Joseph</text>
          </g>
          <g class="a-pulse">
            <rect x="190" y="34" width="140" height="44" rx="10" fill="#fef3c7" stroke="#d97706" stroke-width="2.5"/>
            <text x="260" y="61" text-anchor="middle" font-size="15" font-weight="900" fill="#b45309">di-susun</text>
          </g>
          <g class="a-swap-obj">
            <rect x="366" y="34" width="128" height="44" rx="10" fill="#dcfce7" stroke="#16a34a" stroke-width="2.5"/>
            <text x="430" y="61" text-anchor="middle" font-size="13.5" font-weight="900" fill="#15803d">Nota sains itu</text>
          </g>
          <g class="a-s3">
            <rect x="26" y="98" width="468" height="44" rx="12" fill="#f0fdf4" stroke="#16a34a" stroke-width="2"/>
            <text x="260" y="117" text-anchor="middle" font-size="13" font-weight="900" fill="#15803d">Formula: [1. OBJEK] + [2. di-...] + [3. oleh] + [4. PELAKU]</text>
            <text x="260" y="134" text-anchor="middle" font-size="11.5" font-weight="700" fill="#166534">Nota sains itu disusun oleh Joseph dengan kemas.</text>
          </g>
        </svg>`,

      'bm-dua': `
        <svg class="anim-svg" viewBox="0 0 520 152" xmlns="http://www.w3.org/2000/svg">
          <rect x="18" y="18" width="484" height="86" rx="12" fill="#ffffff" stroke="#cbd5e1" stroke-width="2"/>
          <rect x="32" y="34" width="176" height="30" rx="8" fill="#dbeafe" stroke="#3b82f6" stroke-width="2"/>
          <text x="120" y="54" text-anchor="middle" font-size="12" font-weight="800" fill="#1d4ed8">Isi 1: Elak hilang markah</text>
          <rect x="218" y="37" width="66" height="24" rx="12" fill="#fef3c7" stroke="#f59e0b" stroke-width="1.5"/>
          <text x="251" y="53" text-anchor="middle" font-size="11.5" font-weight="900" fill="#b45309">serta</text>
          <rect x="294" y="34" width="194" height="30" rx="8" fill="#dcfce7" stroke="#16a34a" stroke-width="2"/>
          <text x="391" y="54" text-anchor="middle" font-size="12" font-weight="800" fill="#15803d">Isi 2: Maksud mudah difahami</text>
          <g class="a-scan">
            <circle cx="120" cy="76" r="14" fill="none" stroke="#7c3aed" stroke-width="3.5"/>
            <line x1="130" y1="86" x2="142" y2="96" stroke="#7c3aed" stroke-width="4" stroke-linecap="round"/>
          </g>
          <text x="260" y="132" text-anchor="middle" font-size="12.5" font-weight="800" fill="#5b21b6">DUA kebaikan = Keep scanning past "serta / selain itu" to grab BOTH points!</text>
        </svg>`
    };
    return svgs[type] || '';
  }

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
      .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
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
      try { readMap = JSON.parse(localStorage.getItem(storageKey) || '{}'); } catch {}

      let webhookUrl = '';
      fetch('../../config.json?v=' + Date.now()).then(r => r.json()).then(c => { webhookUrl = c.webhookUrl || ''; }).catch(() => {});
      function todayMYT() {
        try { return new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Kuala_Lumpur' }).format(new Date()); }
        catch { return new Date().toISOString().slice(0, 10); }
      }
      function logRecapEvent(evt) {
        if (!webhookUrl) return;
        fetch(webhookUrl, {
          method: 'POST',
          headers: { 'Content-Type': 'text/plain;charset=utf-8' },
          body: JSON.stringify({ events: [evt] })
        }).catch(() => {});
      }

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
              <span class="badge">Animated Tutor Recap &bull; No Quizzes</span>
            </div>
            <h1>${esc(student.name)}'s Weekly Tutor Recap</h1>
            <p>${esc(data.weekLabel)} &mdash; ${esc(student.intro)}</p>
            <div class="progress-bar-wrap">
              <div class="progress-bar-fill" style="width:${pct}%"></div>
            </div>
            <div class="progress-label">Lessons read: ${doneCount} / ${total} (${pct}%)</div>
          </div>

          ${student.lifeQuestNote ? `<div class="praise-card"><strong>Life Quest Shout-Out:</strong> ${esc(student.lifeQuestNote)}</div>` : ''}

          <div class="tabs" id="subject-tabs">
            ${subjects.map((s) => {
              const count = s === 'All' ? total : student.lessons.filter((l) => l.subject === s).length;
              return `<button type="button" class="tab-btn ${activeSubject === s ? 'active' : ''}" data-subj="${esc(s)}">${esc(s)} (${count})</button>`;
            }).join('')}
          </div>

          <div id="lessons-container">
            ${visibleLessons.map((l) => {
              const isDone = !!readMap[l.id];
              const animHtml = l.anim ? getAnimationSVG(l.anim) : '';
              return `
                <article class="lesson-card ${isDone ? 'done' : ''}">
                  <div class="lesson-head">
                    <div>
                      <span class="subj-pill">${esc(l.subject)} &bull; Lesson ${l.subjectLessonNum}</span>
                      <h2 class="lesson-title">${esc(l.title)}</h2>
                    </div>
                  </div>

                  ${animHtml ? `
                    <div class="anim-stage" data-anim-box="${esc(l.id)}">
                      <div class="anim-header">
                        <span class="anim-label">&#127916; Visual Concept Animation</span>
                        <button type="button" class="replay-btn" data-replay="${esc(l.id)}" data-anim-type="${esc(l.anim)}">&#8635; Replay</button>
                      </div>
                      <div class="anim-canvas">${animHtml}</div>
                    </div>
                  ` : ''}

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
            Poi Study Quest &bull; Animated Weekly Tutor Recap (${esc(data.weekLabel)}) &bull; Refreshed every Sunday at 7:00 PM
          </div>
        `;

        app.querySelectorAll('.tab-btn').forEach((btn) => {
          btn.addEventListener('click', () => { activeSubject = btn.getAttribute('data-subj'); render(); });
        });

        app.querySelectorAll('.replay-btn').forEach((btn) => {
          btn.addEventListener('click', () => {
            const id = btn.getAttribute('data-replay');
            const type = btn.getAttribute('data-anim-type');
            const canvas = app.querySelector(`[data-anim-box="${id}"] .anim-canvas`);
            if (!canvas) return;
            canvas.innerHTML = '';
            void canvas.offsetWidth;
            canvas.innerHTML = getAnimationSVG(type);
          });
        });

        app.querySelectorAll('.audio-btn').forEach((btn) => {
          btn.addEventListener('click', () => { speakText(btn.getAttribute('data-text'), btn.getAttribute('data-lang')); });
        });

        app.querySelectorAll('.done-btn').forEach((btn) => {
          btn.addEventListener('click', () => {
            const id = btn.getAttribute('data-done');
            readMap[id] = !readMap[id];
            try { localStorage.setItem(storageKey, JSON.stringify(readMap)); } catch {}
            if (readMap[id]) {
              const lesson = student.lessons.find((x) => x.id === id);
              const doneNow = student.lessons.filter((x) => readMap[x.id]).length;
              const totNow = student.lessons.length;
              logRecapEvent({
                eventId: 'recap_read_' + data.weekId + '_' + studentKey + '_' + id + '_' + Date.now(),
                type: 'tutor',
                date: todayMYT(),
                player: student.name,
                category: 'Weekly Recap',
                skill: lesson ? (lesson.subject + ' L' + lesson.subjectLessonNum + ': ' + lesson.title) : id,
                detail: 'Read ' + doneNow + '/' + totNow + ' lessons (' + data.weekLabel + ')',
                response: doneNow + '/' + totNow,
                outcome: doneNow === totNow ? 'RECAP_ALL_READ' : 'RECAP_LESSON_READ'
              });
            }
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
