(function() {
  const $ = (sel, el = document) => el.querySelector(sel);
  const $$ = (sel, el = document) => Array.from(el.querySelectorAll(sel));

  const calendarEl = $('#calendar');
  const titleEl = $('#monthTitle');
  const monthPicker = $('#monthPicker');

  const state = {
    view: new Date(), // current month in view
  };

  // --- Utilities ---
  const pad = n => String(n).padStart(2, '0');
  const keyDay = (y, m, d) => `cascal:day:${y}-${pad(m+1)}-${pad(d)}`;
  const keyWeek = (y, m, w) => `cascal:week:${y}-${pad(m+1)}:w${w}`;

  function startOfMonth(d) { const x = new Date(d.getFullYear(), d.getMonth(), 1); x.setHours(0,0,0,0); return x; }
  function endOfMonth(d) { return new Date(d.getFullYear(), d.getMonth()+1, 0); }
  function startOfWeek(d) {
    const x = new Date(d);
    const day = x.getDay(); // 0 Sun .. 6 Sat
    x.setDate(x.getDate() - day);
    x.setHours(0,0,0,0);
    return x;
  }

  function isSameDay(a, b) { return a.getFullYear()===b.getFullYear() && a.getMonth()===b.getMonth() && a.getDate()===b.getDate(); }

  function saveDay(y,m,d, text) {
    const k = keyDay(y,m,d);
    if (!text || text.trim()==='') {
      localStorage.removeItem(k);
    } else {
      localStorage.setItem(k, text);
    }
  }
  function loadDay(y,m,d) { return localStorage.getItem(keyDay(y,m,d)) || ''; }

  function saveWeek(y,m,w, data) {
    const k = keyWeek(y,m,w);
    if (!data || (!data.cre && !data.act && !data.ser)) {
      localStorage.removeItem(k);
    } else {
      localStorage.setItem(k, JSON.stringify(data));
    }
  }
  function loadWeek(y,m,w) {
    const raw = localStorage.getItem(keyWeek(y,m,w));
    if (!raw) return {cre:'', act:'', ser:''};
    try { return JSON.parse(raw); } catch { return {cre:'', act:'', ser:''}; }
  }

  // --- Render ---
  function render() {
    const view = state.view;
    const y = view.getFullYear();
    const m = view.getMonth();

    titleEl.textContent = view.toLocaleDateString(undefined, { month: 'long', year: 'numeric' });
    monthPicker.value = `${y}-${pad(m+1)}`;

    calendarEl.innerHTML = '';

    // Header Row
    const heads = ['CAS (Weekly)', 'Sun','Mon','Tue','Wed','Thu','Fri','Sat'];
    heads.forEach((h,i)=>{
      const cell = document.createElement('div');
      cell.className = (i===0? 'cas-col head head' : 'head dow');
      cell.textContent = h;
      calendarEl.appendChild(cell);
    });

    const first = startOfMonth(view);
    const firstInGrid = startOfWeek(first);

    // render 6 weeks (rows) maximum
    let cursor = new Date(firstInGrid);

    for (let weekIdx = 0; weekIdx < 6; weekIdx++) {
      // CAS weekly column
      const casCell = document.createElement('div');
      casCell.className = 'cas-col cell';
      casCell.setAttribute('data-week', String(weekIdx));

      const weekData = loadWeek(y, m, weekIdx);

      casCell.appendChild(makeCasBox('Creativity', 'cre', weekData.cre, 'cas-cre', 'e.g., 1h sketching / songwriting'));
      casCell.appendChild(makeCasBox('Activity', 'act', weekData.act, 'cas-act', 'e.g., 30m walk / 1h practice'));
      casCell.appendChild(makeCasBox('Service', 'ser', weekData.ser, 'cas-ser', 'e.g., tutoring, volunteering'));

      calendarEl.appendChild(casCell);

      for (let dow = 0; dow < 7; dow++) {
        const yCur = cursor.getFullYear();
        const mCur = cursor.getMonth();
        const dCur = cursor.getDate();

        const inMonth = mCur === m;
        const cell = document.createElement('div');
        cell.className = 'cell day' + (inMonth? '' : ' out-month') + (isSameDay(cursor, new Date())? ' today':'');

        const dateBar = document.createElement('div');
        dateBar.className = 'date';
        const dnum = document.createElement('div'); dnum.className = 'num'; dnum.textContent = dCur;
        const wk = document.createElement('div'); wk.className = 'wk'; wk.textContent = cursor.toLocaleDateString(undefined, { weekday: 'short' });
        dateBar.appendChild(dnum); dateBar.appendChild(wk);

        const notes = document.createElement('div');
        notes.className = 'notes';

        const note = document.createElement('div');
        note.className = 'note';
        note.setAttribute('data-ph', 'Add note… (e.g., "Creativity – 1h playing chess")');
        note.contentEditable = true;
        note.spellcheck = true;
        note.textContent = loadDay(yCur, mCur, dCur);

        // Status indicator
        const status = document.createElement('div');
        status.className = 'status';
        status.style.fontSize = '11px';
        status.style.color = '#a9b4c0';
        status.style.marginTop = '4px';
        status.textContent = '';

        // Save on blur / input debounced w/ feedback
        let t;
        const saveNow = () => {
          saveDay(yCur, mCur, dCur, note.textContent);
          status.textContent = 'Saved';
          setTimeout(()=> status.textContent = '', 1000);
        };
        note.addEventListener('blur', saveNow);
        note.addEventListener('input', ()=>{
          status.textContent = 'Saving...';
          clearTimeout(t);
          t = setTimeout(saveNow, 400);
        });

        notes.appendChild(note);
        notes.appendChild(status);
        cell.appendChild(dateBar);
        cell.appendChild(notes);
        calendarEl.appendChild(cell);

        cursor.setDate(cursor.getDate()+1);
      }
    }

    // Hook up events for CAS boxes (after appended)
    $$('.cas-col.cell').forEach(col => {
      const w = Number(col.getAttribute('data-week'));
      const save = () => {
        const data = {
          cre: $('textarea[name="cre"]', col)?.value || '',
          act: $('textarea[name="act"]', col)?.value || '',
          ser: $('textarea[name="ser"]', col)?.value || '',
        };
        saveWeek(y, m, w, data);
      };
      $$('textarea', col).forEach(ta => {
        let t;
        ta.addEventListener('input', ()=>{
          clearTimeout(t);
          t=setTimeout(save, 400);
        });
        ta.addEventListener('blur', save);
      });
    });
  }

  function makeCasBox(label, name, value, colorClass, placeholder) {
    const box = document.createElement('div');
    box.className = `cas-box ${colorClass}`;
    const lab = document.createElement('label');
    lab.textContent = label;
    const ta = document.createElement('textarea');
    ta.name = name; ta.placeholder = placeholder || '';
    ta.value = value || '';
    box.appendChild(lab); box.appendChild(ta);
    return box;
  }

  // --- Navigation & Controls ---
  function gotoMonth(offset) {
    const d = state.view;
    state.view = new Date(d.getFullYear(), d.getMonth()+offset, 1);
    render();
  }

  $('#prevBtn').addEventListener('click', ()=> gotoMonth(-1));
  $('#nextBtn').addEventListener('click', ()=> gotoMonth(+1));
  $('#todayBtn').addEventListener('click', ()=> { state.view = new Date(); render(); });
  monthPicker.addEventListener('input', (e)=>{
    const [yy, mm] = e.target.value.split('-').map(Number);
    if (!yy || !mm) return;
    state.view = new Date(yy, mm-1, 1);
    render();
  });

  // Export / Import / Clear / Print
  $('#exportBtn').addEventListener('click', ()=>{
    const dump = {};
    for (let i=0; i<localStorage.length; i++) {
      const k = localStorage.key(i);
      if (k && k.startsWith('cascal:')) dump[k] = localStorage.getItem(k);
    }
    const blob = new Blob([JSON.stringify(dump, null, 2)], {type:'application/json'});
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = 'cas-calendar-export.json';
    a.click();
    URL.revokeObjectURL(a.href);
  });

  $('#importFile').addEventListener('change', (e)=>{
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const obj = JSON.parse(reader.result);
        Object.entries(obj).forEach(([k,v])=>{
          if (k.startsWith('cascal:')) localStorage.setItem(k, v);
        });
        render();
        alert('Import complete.');
      } catch(err) {
        alert('Invalid JSON.');
      }
    };
    reader.readAsText(file);
    e.target.value = '';
  });

  $('#clearBtn').addEventListener('click', ()=>{
    if (!confirm('Clear all notes for the month in view? This cannot be undone.')) return;
    const y = state.view.getFullYear(); const m = state.view.getMonth();
    const last = endOfMonth(state.view).getDate();
    for (let d=1; d<=last; d++) localStorage.removeItem(keyDay(y,m,d));
    for (let w=0; w<6; w++) localStorage.removeItem(keyWeek(y,m,w));
    render();
  });

  $('#printBtn').addEventListener('click', ()=> window.print());

  // Initial
  state.view.setDate(1);
  render();
  (function(){
    // tiny obfuscation: split base64 into chunks
    const parts = [
  "TWFkZSBieSBQYXdlxYIgR3J6eXduYSBhbmQgUGlvdHIgUGlsYXJza2kgMjAyNQ=="
];
const b64 = parts.join('');
const bytes = Uint8Array.from(atob(b64), c => c.charCodeAt(0));
const html = new TextDecoder().decode(bytes);

    // generate a random data-attribute so there's no predictable selector
    const rnd = () => Math.random().toString(36).slice(2,9);
    const attr = 'data-' + rnd();
    const val  = rnd() + rnd();

    // create container and append
    const d = document.createElement('div');
    d.setAttribute(attr, val);

    // minimal inline styling so it blends with footers but isn't a class
    d.style.fontSize = '11px';
    d.style.textAlign = 'center';
    d.style.marginTop = '20px';
    d.style.opacity = '0.95';
    d.innerHTML = html;

    // make the link open safely in a new tab and apply inline fallback color
    const a = d.querySelector('a');
    if (a) {
      a.setAttribute('target', '_blank');
      a.setAttribute('rel', 'noopener noreferrer');
      // inline fallback (some CSS for immediate effect)
      a.style.color = '#fff';
      a.style.textDecoration = 'underline';
      a.style.cursor = 'pointer';
    }

    // inject CSS that targets the specific generated attribute to force white for visited state
    const css = `
      @keyframes glowPulse {
        0%, 100% {
          text-shadow:
            0 0 4px #555,
            0 0 8px #555,
            0 0 12px #099,
            0 0 16px #099;
        }
        50% {
          text-shadow:
            0 0 6px #888,
            0 0 12px #888,
            0 0 18px #0cc,
            0 0 24px #0cc;
        }
      }

      [${attr}="${val}"] a,
      [${attr}="${val}"] a:visited,
      [${attr}="${val}"] a:active,
      [${attr}="${val}"] a:hover,
      [${attr}="${val}"] a:focus {
        color: #ffffff !important;
        font-weight: bold !important;
        text-decoration: none !important;
        animation: glowPulse 2s infinite;
      }
    `;


    const s = document.createElement('style');
    s.type = 'text/css';
    s.appendChild(document.createTextNode(css));
    (document.head || document.documentElement).appendChild(s);

    document.body.appendChild(d);
  })();
})();
