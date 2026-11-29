/* ===== פילוחים וניהול עסקי – מערכת הניהול של יוסי אזולאי =====
   כל המספרים מחושבים מהכרטיסים במערכת. "פנייה" = כרטיס, לפי תאריך הפתיחה שלו.
   נסגר = מקדמה התקבלה והלאה. אבוד = לא סגר / תאריך תפוס / לא רלוונטי. פתוח = כל השאר. */
const ST_FX = {ILS: 1, EUR: 4, USD: 3.7};          // שער מקורב להמרת עסקאות חו"ל לשקלים בפילוחים
const ST_YM = d => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
const stInq = e => e.createdOn || (e.ageDays != null ? ST_YM(addD(-e.ageDays)) : '');
const stWon = e => stIdx(e) >= 5;
const stLost = e => isSide(e);
const stOpen = e => !stWon(e) && !stLost(e);
const stFollow = e => ['quote', 'contract', 'deposit'].includes(e.status) || e.status === 'nurture';
const stDeal = e => { try { const fx = (window.SETTINGS || {})['fx' + e.quote.cur] || ST_FX[e.quote.cur] || 1; return Math.round(totals(e.quote).total * fx); } catch (_) { return 0; } };
const stWonDate = e => { if (!stWon(e)) return ''; const a = e.statusAt || {}; return ['booked', 'prep', 'ready', 'done', 'closed'].map(k => a[k]).filter(Boolean).sort()[0] || ((e.pay || {}).deposit || {}).date || ''; };
const stDays = (a, b) => (a && b) ? Math.round((new Date(b + 'T12:00') - new Date(a + 'T12:00')) / 864e5) : null;
const stMaxStage = e => { let m = stIdx(e); for (const k of Object.keys(e.statusAt || {})) m = Math.max(m, STAGES.findIndex(s => s[0] === k)); if (e.quoteNo || e.quoteSentOn) m = Math.max(m, 2); if (e.contractNo) m = Math.max(m, 3); return m; };
const stTeam = e => { const t = e.team === 'yossi+band' ? 'band' : (e.team || 'yossi'); return t; };
const stKids = e => ['kids', 'kidscan'].includes(stTeam(e)) || !!(((e.quote || {}).items || {}).kids || {}).on;
const stCan = e => ['canaries', 'kidscan'].includes(stTeam(e));
const stSoundUs = e => e.soundBy === 'us' || (e.quote || {}).sound === 'paid';
const stAvg = a => a.length ? Math.round(a.reduce((s, x) => s + x, 0) / a.length) : null;
const stPct = (a, b) => b ? Math.round(a / b * 100) : null;
const stMoney = n => n ? '₪' + Math.round(n).toLocaleString('he-IL') : '—';
const HEB_M = ['ינואר', 'פברואר', 'מרץ', 'אפריל', 'מאי', 'יוני', 'יולי', 'אוגוסט', 'ספטמבר', 'אוקטובר', 'נובמבר', 'דצמבר'];
const HEB_D = ['ראשון', 'שני', 'שלישי', 'רביעי', 'חמישי', 'שישי', 'שבת'];

/* רשימת הכרטיסים לפי שנת הפנייה הנבחרת */
function stYears() { return [...new Set(EVENTS.map(e => stInq(e).slice(0, 4)).filter(Boolean))].sort().reverse(); }
function stList(y) { return EVENTS.filter(e => y === 'all' || stInq(e).slice(0, 4) === String(y)); }

/* פילוח כללי: לכל ערך – פניות, נסגרו, אבדו, פתוחות, % סגירה (מתוך שהוכרעו), הכנסות, עסקה ממוצעת, ימים לסגירה */
function stBreak(list, keyFn) {
  const m = new Map();
  for (const e of list) {
    let ks = keyFn(e); if (!Array.isArray(ks)) ks = [ks];
    for (const k of ks) {
      if (k == null || k === '') continue;
      const r = m.get(k) || {k, n: 0, won: 0, lost: 0, open: 0, rev: 0, close: []};
      r.n++;
      if (stWon(e)) { r.won++; r.rev += stDeal(e); const d = stDays(stInq(e), stWonDate(e)); if (d != null && d >= 0) r.close.push(d); }
      else if (stLost(e)) r.lost++; else r.open++;
      m.set(k, r);
    }
  }
  return [...m.values()].map(r => Object.assign(r, {rate: stPct(r.won, r.won + r.lost), avg: r.won ? Math.round(r.rev / r.won) : 0, days: stAvg(r.close)}))
    .sort((a, b) => b.n - a.n || b.rev - a.rev);
}
function stTable(title, sub, rows, label, opt = {}) {
  const max = Math.max(1, ...rows.map(r => r.n)), lim = opt.max || 12;
  const body = rows.length ? rows.slice(0, lim).map(r => `<tr><td>${typeof label === 'function' ? label(r.k) : esc(String(r.k))}
    <div class="stbar"><i style="width:${r.n / max * 100}%"></i><i class="w" style="width:${r.won / max * 100}%"></i></div></td>
    <td class="n">${r.n}</td><td class="n">${r.won}</td><td class="n muted">${r.open}</td><td class="n"><b>${r.rate == null ? '—' : r.rate + '%'}</b></td>
    <td class="n">${stMoney(r.rev)}</td><td class="n">${stMoney(r.avg)}</td>${opt.days ? `<td class="n">${r.days == null ? '—' : r.days}</td>` : ''}</tr>`).join('')
    : `<tr><td colspan="8" class="muted">אין עדיין נתונים</td></tr>`;
  return `<div class="panel stp"><h2>${title}</h2>${sub ? `<p class="muted stsub">${sub}</p>` : ''}<div class="scroll"><table class="qtable sttab"><thead><tr><th></th><th class="n">פניות</th><th class="n">נסגרו</th><th class="n">פתוחות</th><th class="n">% סגירה</th><th class="n">הכנסות</th><th class="n">עסקה ממוצעת</th>${opt.days ? '<th class="n">ימים לסגירה</th>' : ''}</tr></thead><tbody>${body}</tbody></table></div>${rows.length > lim ? `<p class="muted stsub">ועוד ${rows.length - lim}</p>` : ''}</div>`;
}

/* תובנות אוטומטיות: רק כשיש מספיק נתונים כדי שהמסקנה תהיה שווה משהו */
function stInsights(list) {
  const out = [], MIN = 4;
  const decided = list.filter(e => stWon(e) || stLost(e)).length;
  if (list.length < 8) out.push(['info', `יש כרגע ${list.length} פניות בתקופה. התובנות נעשות מדויקות יותר ככל שמצטברות פניות (מומלץ 30 ומעלה).`]);
  const src = stBreak(list, e => SRC[e.source] || 'לא סומן').filter(r => r.won + r.lost >= MIN);
  if (src.length >= 2) { const b = [...src].sort((a, c) => c.rate - a.rate); out.push(['up', `המקור שסוגר הכי טוב: ${b[0].k} (${b[0].rate}% סגירה). החלש: ${b[b.length - 1].k} (${b[b.length - 1].rate}%). כדאי להשקיע יותר במקור החזק ולבדוק מה קורה בשיחות מהמקור החלש.`]); }
  const top = stBreak(list, e => SRC[e.source] || 'לא סומן')[0];
  if (top) out.push(['info', `רוב הפניות מגיעות מ${top.k} (${stPct(top.n, list.length)}% מהפניות).`]);
  const prod = stBreak(list.filter(e => e.producer), e => e.producer).filter(r => r.won > 0).sort((a, b) => b.rev - a.rev);
  if (prod[0]) out.push(['up', `המפיק החזק: ${prod[0].k}, ${prod[0].won} אירועים שנסגרו ו-${stMoney(prod[0].rev)} הכנסות. שווה לשמור איתו על קשר חם.`]);
  const ven = stBreak(list, e => (e.venue || '').trim()).filter(r => r.n >= 2).sort((a, b) => b.won - a.won);
  if (ven[0] && ven[0].won) out.push(['up', `המקום החזק: ${ven[0].k} (${ven[0].won} אירועים שנסגרו). כדאי לחזק קשר עם מנהלי האירועים שם.`]);
  const kids = stBreak(list.filter(stWon), e => stKids(e) ? 'with' : 'without');
  const kw = kids.find(r => r.k === 'with'), ko = kids.find(r => r.k === 'without');
  if (kw && ko && kw.won >= 2 && ko.won >= 2) out.push(['info', `עסקה עם מקהלת ילדים: ממוצע ${stMoney(kw.avg)}, בלי: ${stMoney(ko.avg)}. ${kw.avg > ko.avg ? 'שווה להציע ילדים בכל הצעה רלוונטית.' : ''}`]);
  const sp = list.filter(e => e.quoteSentOn && (stWon(e) || stLost(e)));
  const fast = sp.filter(e => stDays(stInq(e), e.quoteSentOn) <= 1), slow = sp.filter(e => stDays(stInq(e), e.quoteSentOn) > 1);
  if (fast.length >= 3 && slow.length >= 3) { const rf = stPct(fast.filter(stWon).length, fast.length), rs = stPct(slow.filter(stWon).length, slow.length); out.push([rf >= rs ? 'up' : 'info', `הצעת מחיר שנשלחה עד יום מהפנייה נסגרת ב-${rf}%, ואחרי יותר מיום ב-${rs}%.${rf > rs ? ' מהירות התגובה משפיעה – כדאי לשלוח הצעה באותו יום.' : ''}`]); }
  const lost = stBreak(list.filter(stLost), e => (SIDE.find(s => s[0] === e.status) || [, e.status])[1]);
  if (lost[0] && decided >= MIN) out.push(['down', `הסיבה הנפוצה לאי-סגירה: "${lost[0].k}" (${lost[0].n} פניות).${lost[0].k === 'תאריך תפוס' ? ' יש ביקוש עודף בתאריכים מסוימים – אפשר לשקול מחיר גבוה יותר בתאריכים המבוקשים.' : ''}`]);
  const fu = EVENTS.filter(e => ['quote', 'contract'].includes(e.status) && (e.quoteSentDays || 0) >= 3).length;
  if (fu) out.push(['down', `${fu} הצעות ממתינות לתשובה 3 ימים ומעלה. כדאי לעשות פולו-אפ היום.`]);
  const months = stBreak(list, e => e.date ? +e.date.slice(5, 7) : null).sort((a, b) => b.n - a.n);
  if (months.length >= 3 && list.length >= 10) out.push(['info', `החודשים העמוסים באירועים: ${months.slice(0, 3).map(r => HEB_M[r.k - 1]).join(', ')}. כדאי לתמחר ולשריין צוות בהתאם.`]);
  return out;
}

/* ===== לוח הבקרה: מספרי מפתח ===== */
function stDashTop() {
  const y = String(new Date().getFullYear()), mo = ST_YM(new Date()).slice(0, 7), ly = String(+y - 1);
  const yr = EVENTS.filter(e => stInq(e).slice(0, 4) === y), mon = EVENTS.filter(e => stInq(e).slice(0, 7) === mo);
  const lyN = EVENTS.filter(e => stInq(e).slice(0, 4) === ly).length;
  const wonY = EVENTS.filter(e => stWonDate(e).slice(0, 4) === y), wonM = EVENTS.filter(e => stWonDate(e).slice(0, 7) === mo);
  const dec = yr.filter(e => stWon(e) || stLost(e));
  const open = EVENTS.filter(stOpen), fol = EVENTS.filter(e => stOpen(e) && stFollow(e) || e.status === 'nurture');
  const src = stBreak(yr, e => SRC[e.source] || 'לא סומן'), mx = Math.max(1, ...src.map(r => r.n));
  return `<div class="kpis">
  <div class="kpi"><span>פניות שנכנסו השנה</span><b>${yr.length}</b><small>החודש: ${mon.length}${lyN ? ` · שנה שעברה: ${lyN}` : ''}</small></div>
  <div class="kpi"><span>נסגרו השנה</span><b>${wonY.length}</b><small>החודש: ${wonM.length}</small></div>
  <div class="kpi"><span>אחוז סגירה השנה</span><b>${dec.length ? stPct(yr.filter(stWon).length, dec.length) + '%' : '—'}</b><small>מתוך ${dec.length} פניות שהוכרעו</small></div>
  <div class="kpi"><span>הכנסות שנסגרו השנה</span><b>${stMoney(wonY.reduce((s, e) => s + stDeal(e), 0))}</b><small>עסקה ממוצעת: ${stMoney(stAvg(wonY.map(stDeal)))}</small></div>
 </div>
 <div class="kpis">
  <div class="kpi"><span>בטיפול עכשיו</span><b>${open.length}</b><small>${EVENTS.filter(e => e.status === 'lead').length} חדשות · ${EVENTS.filter(e => e.status === 'checking').length} בבדיקת זמינות</small></div>
  <div class="kpi" style="${fol.length ? 'border-color:var(--warn)' : ''}"><span>בפולו-אפ</span><b>${fol.length}</b><small>הצעה/חוזה ממתינים לתשובה · לא סגרו</small></div>
  <div class="kpi"><span>אירועים סגורים קדימה</span><b>${EVENTS.filter(e => days(e.date) >= 0 && stIdx(e) >= 5 && stIdx(e) < 8).length}</b><small>מקדמה התקבלה, האירוע עוד לא היה</small></div>
  <div class="kpi"><span>אבדו השנה</span><b>${yr.filter(stLost).length}</b><small>${SIDE.map(s => s[1].split(' ·')[0] + ' ' + yr.filter(e => e.status === s[0]).length).join(' · ')}</small></div>
 </div>
 <div class="panel" style="margin-bottom:16px"><div class="row" style="justify-content:space-between"><h2 style="margin:0">מקורות הפניות השנה</h2><button class="btn sm" type="button" data-nav="stats">לכל הפילוחים ←</button></div>
  ${src.length ? src.map(r => `<div class="row" style="gap:8px;margin:6px 0"><span style="width:110px;font-size:14px">${esc(r.k)}</span><div class="stbar" style="flex:1;margin:0"><i style="width:${r.n / mx * 100}%"></i><i class="w" style="width:${r.won / mx * 100}%"></i></div><span style="width:150px;font-size:14px;text-align:end">${r.n} פניות · ${r.won} נסגרו${r.rate != null ? ' · ' + r.rate + '%' : ''}</span></div>`).join('') : '<p class="muted">עדיין אין פניות השנה</p>'}
  <p class="muted stsub">הפס הבהיר: פניות. הפס הכהה: נסגרו.</p></div>`;
}

/* ===== עמוד הפילוחים ===== */
function aStats() {
  const ys = stYears(), y = S.sy || ys[0] || String(new Date().getFullYear());
  const list = stList(y), won = list.filter(stWon), lost = list.filter(stLost), dec = won.length + lost.length;
  const prev = y === 'all' ? [] : stList(String(+y - 1));
  const rev = won.reduce((s, e) => s + stDeal(e), 0);
  const closeD = won.map(e => stDays(stInq(e), stWonDate(e))).filter(d => d != null && d >= 0);
  const leadD = list.filter(e => e.date).map(e => stDays(stInq(e), e.date)).filter(d => d != null && d >= 0);
  const qD = list.filter(e => e.quoteSentOn).map(e => stDays(stInq(e), e.quoteSentOn)).filter(d => d != null && d >= 0);
  const cmp = (a, b) => b ? ` <small class="${a >= b ? 'stup' : 'stdn'}">${a >= b ? '▲' : '▼'} ${Math.abs(stPct(a - b, b))}%</small>` : '';
  /* משפך: כמה פניות הגיעו לכל שלב */
  const fun = [['פנייה', 0], ['בדיקת זמינות', 1], ['הצעת מחיר', 2], ['חוזה', 3], ['ממתין למקדמה', 4], ['נסגר', 5]].map(([l, i]) => [l, list.filter(e => stMaxStage(e) >= i || (i <= 4 && stWon(e))).length]);
  /* חודשים */
  const byM = Array.from({length: 12}, (_, i) => ({m: i, n: 0, w: 0, p: 0}));
  for (const e of list) { const d = stInq(e); if (d) { byM[+d.slice(5, 7) - 1].n++; if (stWon(e)) byM[+d.slice(5, 7) - 1].w++; } }
  for (const e of prev) { const d = stInq(e); if (d) byM[+d.slice(5, 7) - 1].p++; }
  const mmax = Math.max(1, ...byM.map(r => Math.max(r.n, r.p)));
  const ins = stInsights(list);
  const team = {yossi: 'יוסי לבד', canaries: 'יוסי + כנריות', kids: 'יוסי + ילדים', band: 'יוסי + נגנים', kidscan: 'יוסי + ילדים + כנריות', other: 'אחר'};
  const priceB = e => { const v = stDeal(e); return !v ? null : v < 7000 ? 'עד ₪7,000' : v < 10000 ? '₪7,000–10,000' : v < 15000 ? '₪10,000–15,000' : v < 25000 ? '₪15,000–25,000' : '₪25,000 ומעלה'; };
  const leadB = e => { const d = stDays(stInq(e), e.date); return d == null || d < 0 ? null : d < 30 ? 'פחות מחודש' : d < 90 ? '1–3 חודשים' : d < 180 ? '3–6 חודשים' : d < 365 ? '6–12 חודשים' : 'שנה ומעלה'; };
  const qB = e => { if (!e.quoteSentOn) return null; const d = stDays(stInq(e), e.quoteSentOn); return d == null ? null : d <= 0 ? 'באותו יום' : d === 1 ? 'למחרת' : d <= 3 ? '2–3 ימים' : '4 ימים ומעלה'; };
  const order = (rows, keys) => keys.map(k => rows.find(r => r.k === k)).filter(Boolean);
  return `<div class="mhead"><h1>פילוחים וניהול עסקי</h1><label class="row" style="gap:8px"><span class="muted">שנת פנייה</span><select class="inp" id="stYear" style="width:auto">${ys.map(v => `<option ${v === y ? 'selected' : ''}>${v}</option>`).join('')}<option value="all" ${y === 'all' ? 'selected' : ''}>כל השנים</option></select></label></div>
  <div class="kpis">
   <div class="kpi"><span>פניות</span><b>${list.length}${cmp(list.length, prev.length)}</b><small>${prev.length ? 'שנה קודמת: ' + prev.length : '&nbsp;'}</small></div>
   <div class="kpi"><span>נסגרו · אחוז סגירה</span><b>${won.length} · ${dec ? stPct(won.length, dec) + '%' : '—'}</b><small>${lost.length} אבדו · ${list.filter(stOpen).length} עדיין פתוחות</small></div>
   <div class="kpi"><span>הכנסות שנסגרו</span><b>${stMoney(rev)}</b><small>עסקה ממוצעת ${stMoney(won.length ? rev / won.length : 0)}</small></div>
   <div class="kpi"><span>מהירות</span><b>${qD.length ? stAvg(qD) + ' ימים' : '—'}</b><small>עד הצעת מחיר · ${closeD.length ? stAvg(closeD) + ' ימים עד סגירה' : 'סגירה: אין נתון'} · ${leadD.length ? 'פונים ' + Math.round(stAvg(leadD) / 30) + ' חודשים מראש' : ''}</small></div>
  </div>
  <div class="grid2" style="margin-bottom:16px">
   <div class="panel"><h2>תובנות לשיפור</h2>${ins.length ? `<div class="alist">${ins.map(([k, t]) => `<div class="aitem"><span class="dot" style="background:${k === 'up' ? 'var(--ok)' : k === 'down' ? 'var(--bad)' : 'var(--acc)'}"></span><div class="t">${esc(t)}</div></div>`).join('')}</div>` : '<p class="muted">אין עדיין מספיק נתונים לתובנות.</p>'}</div>
   <div class="panel"><h2>משפך המכירה</h2><p class="muted stsub">כמה מהפניות הגיעו לכל שלב. כאן רואים איפה "נופלות" הפניות.</p>
    ${fun.map(([l, n], i) => `<div class="row" style="gap:8px;margin:6px 0"><span style="width:110px;font-size:14px">${l}</span><div class="stbar" style="flex:1;margin:0"><i class="w" style="width:${list.length ? n / list.length * 100 : 0}%"></i></div><span style="width:110px;font-size:14px;text-align:end">${n}${i && fun[i - 1][1] ? ` · ${stPct(n, fun[i - 1][1])}% מהשלב הקודם` : ''}</span></div>`).join('')}</div>
  </div>
  <div class="panel" style="margin-bottom:16px"><h2>פניות לפי חודש ${y === 'all' ? '' : y}</h2><p class="muted stsub">פס בהיר: פניות · כהה: נסגרו${prev.length ? ' · קו: אותו חודש בשנה הקודמת' : ''}</p>
   <div class="stmonths">${byM.map(r => `<div class="stm"><div class="stcol"><i style="height:${r.n / mmax * 100}%"></i><i class="w" style="height:${r.w / mmax * 100}%"></i>${prev.length ? `<em style="bottom:${r.p / mmax * 100}%"></em>` : ''}</div><b>${r.n || ''}</b><small>${HEB_M[r.m].slice(0, 3)}</small></div>`).join('')}</div></div>
  <div class="stgrid">
   ${stTable('לפי מקור הפנייה', 'מאיפה מגיעות הפניות, ואיזה מקור באמת סוגר', stBreak(list, e => SRC[e.source] || 'לא סומן'), null, {days: 1})}
   ${stTable('לפי סוג אירוע', '', stBreak(list, e => (ETYPES[e.etype] || {}).he || e.etype), null, {days: 1})}
   ${stTable('לפי סוג לקוח', 'פרטי · מפיק · חו״ל', stBreak(list, e => (CTYPE[e.ctype] || [e.ctype])[0]), null, {days: 1})}
   ${stTable('המפיקים החזקים', 'ממוין לפי מספר פניות. הכנסות = עסקאות שנסגרו', stBreak(list.filter(e => e.producer), e => e.producer), null, {max: 15})}
   ${stTable('המקומות החזקים (אולמות)', 'באילו מקומות אנחנו הכי הרבה', stBreak(list, e => (e.venue || '').trim()), null, {max: 15})}
   ${stTable('לפי עיר', '', stBreak(list, e => (e.city || '').trim()), null, {max: 12})}
   ${stTable('לפי מדינה', 'ארץ מול חו״ל', stBreak(list, e => (e.country || '').trim() || (e.ctype === 'abroad' ? 'חו״ל' : 'ישראל')))}
   ${stTable('מי הפנה את מי (ממליצים)', 'מתוך השדה "הומלץ על ידי" בכרטיס', stBreak(list, e => (e.referredBy || '').trim()), null, {max: 15})}
   ${stTable('לפי הרכב', 'יוסי לבד, כנריות, ילדים, נגנים', stBreak(list, e => team[stTeam(e)] || stTeam(e)))}
   ${stTable('מקהלת ילדים', 'האם הילדים היו חלק מהעסקה', stBreak(list, e => stKids(e) ? 'עם ילדים' : 'בלי ילדים'))}
   ${stTable('כנריות', '', stBreak(list, e => stCan(e) ? 'עם כנריות' : 'בלי כנריות'))}
   ${stTable('הגברה', 'הגברה שלנו מול הגברה חיצונית (של האולם / ההפקה)', stBreak(list, e => stSoundUs(e) ? 'הגברה שלנו' : 'הגברה חיצונית'))}
   ${stTable('תוספות בהצעה', 'כמה פניות כללו כל תוספת, ומה קרה איתן', stBreak(list, e => ADDONS.filter(a => (((e.quote || {}).items || {})[a.id] || {}).on).map(a => a.he)))}
   ${stTable('הנחה', 'האם הנחה עוזרת לסגור', stBreak(list.filter(e => e.quoteNo || e.quoteSentOn), e => (e.quote || {}).discount > 0 ? 'עם הנחה' : 'בלי הנחה'))}
   ${stTable('לפי גובה העסקה', 'באיזה טווח מחיר סוגרים יותר', order(stBreak(list, priceB), ['עד ₪7,000', '₪7,000–10,000', '₪10,000–15,000', '₪15,000–25,000', '₪25,000 ומעלה']))}
   ${stTable('מהירות שליחת הצעת מחיר', 'האם תגובה מהירה סוגרת יותר', order(stBreak(list, qB), ['באותו יום', 'למחרת', '2–3 ימים', '4 ימים ומעלה']))}
   ${stTable('כמה זמן מראש פונים', 'מהפנייה ועד תאריך האירוע', order(stBreak(list, leadB), ['פחות מחודש', '1–3 חודשים', '3–6 חודשים', '6–12 חודשים', 'שנה ומעלה']))}
   ${stTable('לפי חודש האירוע (עונתיות)', 'מתי האירועים עצמם', stBreak(list, e => e.date ? +e.date.slice(5, 7) : null).sort((a, b) => a.k - b.k), k => HEB_M[k - 1], {max: 12})}
   ${stTable('לפי יום בשבוע של האירוע', '', stBreak(list, e => e.date ? new Date(e.date + 'T12:00').getDay() : null).sort((a, b) => a.k - b.k), k => 'יום ' + HEB_D[k])}
   ${stTable('לפי שפת הלקוח', '', stBreak(list, e => ({he: 'עברית', en: 'אנגלית', fr: 'צרפתית', es: 'ספרדית'})[e.lang] || e.lang))}
   ${stTable('למה לא נסגר', 'הפניות שאבדו, לפי סיבה', stBreak(list.filter(stLost), e => (SIDE.find(s => s[0] === e.status) || [, e.status])[1]))}
   ${stTable('איפה נופלות הפניות שאבדו', 'השלב האחרון שהפנייה הגיעה אליו לפני שאבדה', stBreak(list.filter(stLost), e => (STAGES[Math.max(0, stMaxStage(e))] || [, '—'])[1]))}
  </div>
  <p class="muted stsub" style="margin-top:14px">הסברים: "% סגירה" מחושב מתוך הפניות שכבר הוכרעו (נסגרו או אבדו), בלי הפתוחות. הכנסות בחו״ל מומרות לשקלים לפי שער מקורב (יורו 4, דולר 3.7). זמני סגירה ומשפך נמדדים במדויק מהיום והלאה, כי המערכת מתחילה עכשיו לרשום את התאריך של כל מעבר שלב.</p>`;
}
