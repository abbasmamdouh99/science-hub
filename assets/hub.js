/* Shared Science Hub code: content, session, Google Sheet API, activity log, icons */
(function () {
  const SKEY = 'sciencehub-session', DKEY = 'sciencehub-draft', QKEY = 'sciencehub-queue';
  const H = window.HUB = {};
  const ls = { get(k) { try { return JSON.parse(localStorage.getItem(k)); } catch (e) { return null; } }, set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) {} }, del(k) { try { localStorage.removeItem(k); } catch (e) {} } };
  H.ls = ls; H.DKEY = DKEY;
  H.esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  H.$ = (s, r = document) => r.querySelector(s); H.$$ = (s, r = document) => [...r.querySelectorAll(s)];
  H.site = () => { const d = /[?&]draft/.test(location.search) ? ls.get(DKEY) : null; return (d && d.site) || window.SITE || { settings: {}, grades: [], materials: [] }; };
  H.api = () => (H.site().settings.apiUrl || '').trim();
  H.call = async (body, timeout = 20000) => {
    const url = H.api(); if (!url) throw new Error('The Google Sheet link is not set up yet.');
    const ctl = new AbortController(), t = setTimeout(() => ctl.abort(), timeout);
    try { const r = await fetch(url, { method: 'POST', body: JSON.stringify(body), signal: ctl.signal, keepalive: body.action === 'log' }); return await r.json(); }
    catch (e) { throw new Error(e.name === 'AbortError' ? 'The connection timed out. Check your internet.' : 'Could not reach the Google Sheet. Check your internet.'); }
    finally { clearTimeout(t); }
  };
  H.session = () => { const s = ls.get(SKEY); if (!s) return null; const exp = +String(s.token || '').split('|')[1]; if (!exp || exp < Date.now()) { ls.del(SKEY); return null; } return s; };
  H.login = async (username, password) => { const r = await H.call({ action: 'login', username, password }); if (!r.ok) throw new Error(r.error || 'Login failed'); ls.set(SKEY, r); return r; };
  H.logout = () => { H.flush(); ls.del(SKEY); };
  H.needLogin = () => !!H.api() && !H.session();
  // activity queue: batched, retried, sent on page hide
  let timer = null, busy = false; const Q = () => ls.get(QKEY) || [];
  H.log = (action, item = '', details = '', score = '') => { const s = H.session(); if (!s || s.teacher || !H.api()) return;
    const q = Q(); q.push({ id: Date.now().toString(36) + Math.random().toString(36).slice(2, 6), action, item: String(item).slice(0, 200), details: String(details).slice(0, 300), score }); ls.set(QKEY, q.slice(-500)); clearTimeout(timer); timer = setTimeout(H.flush, 2500); };
  H.flush = async () => { const s = H.session(), q = Q(); if (busy || !s || !q.length || !H.api()) return; const batch = q.slice(0, 25), ids = new Set(batch.map(e => e.id)); busy = true;
    ls.set(QKEY, q.slice(batch.length)); // take them out first so another open page does not send them twice
    try { const r = await H.call({ action: 'log', token: s.token, events: batch.map(({ id, ...e }) => e) }); if (Q().length) timer = setTimeout(H.flush, 500); }
    catch (e) { ls.set(QKEY, batch.concat(Q().filter(e => !ids.has(e.id)))); timer = setTimeout(H.flush, 15000); }
    finally { busy = false; } };
  addEventListener('pagehide', () => H.flush());
  H.toast = m => { let t = H.$('.toast'); if (!t) { t = document.createElement('div'); t.className = 'toast'; t.setAttribute('role', 'status'); document.body.append(t); } t.textContent = m; t.classList.add('on'); clearTimeout(t._h); t._h = setTimeout(() => t.classList.remove('on'), 2600); };
  H.TYPES = {
    lesson: ['Lesson', 'M4 5h7a3 3 0 0 1 3 3v12a3 3 0 0 0-3-3H4zM20 5h-7a3 3 0 0 0-3 3', '#1d6a94'],
    presentation: ['Presentation','M3 4h18v12H3zM8 20h8M12 16v4', '#b8461f'],
    simulation: ['Simulation', 'M9 3h6M10 3v6l-5 10a2 2 0 0 0 2 3h10a2 2 0 0 0 2-3l-5-10V3', '#1b7547'],
    video: ['Video', 'M4 6h12v12H4zM16 10l4-2v8l-4-2', '#c4302b'],
    worksheet: ['Worksheet', 'M6 3h9l4 4v14H6zM9 12h7M9 16h7M9 8h3', '#9a6b12'],
    game: ['Game', 'M6 9h12a4 4 0 0 1 0 8l-2-2H8l-2 2a4 4 0 0 1 0-8zM8 11v3M6.5 12.5h3', '#6b4fa8'],
    image: ['Picture', 'M4 5h16v14H4zM4 16l5-5 4 4 3-3 4 4M15 9h.01', '#2f8f8f'],
    homework: ['Homework', 'M4 20h16M6 20V9l6-5 6 5v11M10 20v-6h4v6', '#a23b72'],
    link: ['Web link', 'M10 14a4 4 0 0 0 6 0l3-3a4 4 0 0 0-6-6l-1 1M14 10a4 4 0 0 0-6 0l-3 3a4 4 0 0 0 6 6l1-1', '#5d6268'],
    other: ['Other', 'M6 3h9l4 4v14H6z', '#5d6268']
  };
  H.icon = (type, size = 40) => { const t = H.TYPES[type] || H.TYPES.other;
    return `<span class="ti" style="width:${size}px;height:${size}px;background:color-mix(in srgb,${t[2]} 16%,transparent);color:${t[2]}"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${t[1]}"/></svg></span>`; };
  H.ext = src => (String(src).split(/[?#]/)[0].match(/\.([a-z0-9]+)$/i) || [])[1]?.toLowerCase() || '';
  H.isWeb = src => /^https?:\/\//i.test(src);
  H.yt = src => { const m = String(src).match(/(?:youtube\.com\/(?:watch\?v=|embed\/|shorts\/)|youtu\.be\/)([\w-]{11})/); return m && m[1]; };
  H.lessonName = (site, gid, lid) => { const g = site.grades.find(x => x.id === gid); for (const u of g?.units || []) for (const l of u.lessons) if (l.id === lid) return [u.name, l.name]; return null; };
  // Semesters: a grade may list semesters; units and whole-grade materials carry "semester" (missing = Semester 1)
  H.SEMS = [{ id: 's1', name: 'Semester 1' }, { id: 's2', name: 'Semester 2' }];
  H.sems = g => (g && Array.isArray(g.semesters) && g.semesters.length) ? g.semesters : H.SEMS;
  H.semOf = x => (x && x.semester) || 's1';
  H.semName = (g, sid) => (H.sems(g).find(s => s.id === sid) || { name: sid === 's2' ? 'Semester 2' : 'Semester 1' }).name;
  H.matSem = (site, m) => { if (!m.lesson) return H.semOf(m); const g = site.grades.find(x => x.id === m.grade); for (const u of g?.units || []) if (u.lessons.some(l => l.id === m.lesson)) return H.semOf(u); return H.semOf(m); };
  // Volume layout (Semester 2): Volume → Unit → Lesson, each lesson split into four sections
  H.SECTIONS = [{ id: 'explain', name: 'Lesson Explanation' }, { id: 'sim', name: 'Simulations' }, { id: 'worksheet', name: 'Worksheets' }, { id: 'homework', name: 'Homework' }];
  H.secOf = m => (m && m.section && H.SECTIONS.some(s => s.id === m.section)) ? m.section : ({ simulation: 'sim', game: 'sim', worksheet: 'worksheet', homework: 'homework' }[m && m.type] || 'explain');
  H.secName = id => (H.SECTIONS.find(s => s.id === id) || H.SECTIONS[0]).name;
  H.volLayout = (g, sid) => !!(g && Array.isArray(g.semesters) && (g.semesters.find(s => s.id === sid) || {}).layout === 'volumes');
  H.fmtDate = t => new Date(t).toLocaleString(undefined, { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });
})();
