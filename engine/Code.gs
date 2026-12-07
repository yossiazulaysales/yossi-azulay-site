/* מנוע האוטומציות של מערכת הניהול – יוסי אזולאי
   רץ בחשבון הגוגל של יוסי (yossiazulaysales).
   1. יומן גוגל: כל אירוע במערכת = אירוע ביומן (כל 10 דקות).
   2. תיקיות לקוח בדרייב: תיקייה לכל לקוח, וקליטת קבצים מהמערכת ומהאזור האישי (Web App).
   3. סיכום בוקר במייל ליוסי: מה צריך לעשות היום.
   4. גיבוי שבועי ל-Dropbox (יום ראשון 03:00), אחרי חיבור חד-פעמי.
   הפעלה ראשונה: להריץ את setup ולאשר הרשאות. */

const PROJECT = 'yossi-azulay';
const API_KEY = 'AIzaSyBQg7PvR6yxFbU_Lkpd4MvAq88fROldjZ0';   // מפתח ציבורי של אפליקציית האתר (לא סודי)
const ADMINS = ['yossiazulaysales@gmail.com'];
const OWNER_EMAIL = 'yossiazulaysales@gmail.com';
const CRM_URL = 'https://yossiazulaysales.github.io/yossi-azulay-site/admin.html';
const ROOT_FOLDER = 'מערכת ניהול – יוסי אזולאי';
const STAGE = {lead:'פנייה חדשה',checking:'התאריך פנוי · הכנת הצעה',quote:'הצעת מחיר נשלחה',contract:'חוזה נשלח',deposit:'ממתין למקדמה',
  booked:'סגור · מקדמה התקבלה',prep:'הכנה לאירוע',ready:'טופס אירוע אושר',done:'האירוע בוצע',closed:'סגור סופית',
  nurture:'לא סגר',irrelevant:'לא רלוונטי',taken:'תאריך תפוס'};
const ORDER = ['lead','checking','quote','contract','deposit','booked','prep','ready','done','closed'];
const SIDE = ['nurture','irrelevant','taken'];
const ETYPE = {wedding:'חתונה – כניסה לחופה',tefillin:'בר מצווה – הנחת תפילין',aliyah:'בר מצווה – אירוע',henna:'חינה – מופע אוריינטלי',other:'אירוע'};
const CUR = {ILS:'₪',EUR:'€',USD:'$'};
const TEAMS = {yossi:'יוסי אזולאי',canaries:'יוסי + כנריות',kids:'יוסי + מיוסיקידס',band:'יוסי + נגנים','yossi+band':'יוסי + נגנים',kidscan:'יוסי + קידס + כנריות',other:'אחר'};
const TZ = 'Asia/Jerusalem';

/* ================= הפעלה ================= */
function setup() {
  ScriptApp.getProjectTriggers().forEach(t => ScriptApp.deleteTrigger(t));
  ScriptApp.newTrigger('run').timeBased().everyMinutes(10).create();
  ScriptApp.newTrigger('morningDigest').timeBased().everyDays(1).atHour(8).inTimezone(TZ).create();
  ScriptApp.newTrigger('weeklyBackup').timeBased().onWeekDay(ScriptApp.WeekDay.SUNDAY).atHour(3).inTimezone(TZ).create();
  rootFolder_();
  run();
  Logger.log('הכול מוכן. היומן מסונכרן, סיכום בוקר ב-08:00, גיבוי ביום ראשון ב-03:00.');
}

function run() {
  const lock = LockService.getScriptLock();
  if (!lock.tryLock(5000)) return;
  try {
    try { processLeads_(); } catch (err) { Logger.log('leads: ' + err); }
    const events = loadEvents_();
    syncCalendar_(events);
    syncFolders_(events);
  } finally { lock.releaseLock(); }
}

/* ================= Firestore ================= */
const FS = `https://firestore.googleapis.com/v1/projects/${PROJECT}/databases/(default)/documents`;
function fsReq_(method, path, body) {
  const opt = {method, headers: {Authorization: 'Bearer ' + ScriptApp.getOAuthToken()}, muteHttpExceptions: true, contentType: 'application/json'};
  if (body) opt.payload = JSON.stringify(body);
  const r = UrlFetchApp.fetch(FS + path, opt);
  const c = r.getResponseCode();
  if (c === 404) return null;
  if (c >= 300) throw new Error('Firestore ' + c + ': ' + r.getContentText().slice(0, 300));
  return JSON.parse(r.getContentText() || '{}');
}
function fsList_(coll) {
  const out = []; let tok = '';
  do {
    const j = fsReq_('get', `/${coll}?pageSize=300` + (tok ? '&pageToken=' + tok : ''));
    ((j && j.documents) || []).forEach(d => out.push(d));
    tok = (j && j.nextPageToken) || '';
  } while (tok);
  return out;
}
function toVal_(v) {
  if (v === null || v === undefined) return {nullValue: null};
  if (typeof v === 'boolean') return {booleanValue: v};
  if (typeof v === 'number') return Number.isInteger(v) ? {integerValue: String(v)} : {doubleValue: v};
  if (Array.isArray(v)) return {arrayValue: {values: v.map(toVal_)}};
  if (typeof v === 'object') { const f = {}; Object.keys(v).forEach(k => f[k] = toVal_(v[k])); return {mapValue: {fields: f}}; }
  return {stringValue: String(v)};
}
function fromVal_(v) {
  if (!v) return null;
  if ('stringValue' in v) return v.stringValue;
  if ('integerValue' in v) return Number(v.integerValue);
  if ('doubleValue' in v) return v.doubleValue;
  if ('booleanValue' in v) return v.booleanValue;
  if ('timestampValue' in v) return v.timestampValue;
  if ('arrayValue' in v) return (v.arrayValue.values || []).map(fromVal_);
  if ('mapValue' in v) { const o = {}; const f = v.mapValue.fields || {}; Object.keys(f).forEach(k => o[k] = fromVal_(f[k])); return o; }
  return null;
}
function fsGet_(path) { const d = fsReq_('get', path); if (!d) return null; const o = {}; const f = d.fields || {}; Object.keys(f).forEach(k => o[k] = fromVal_(f[k])); return o; }
/* כתיבה חלקית: מעדכנת רק את השדות שנשלחו */
function fsMerge_(path, obj) {
  const fields = {}; Object.keys(obj).forEach(k => fields[k] = toVal_(obj[k]));
  const mask = Object.keys(obj).map(k => 'updateMask.fieldPaths=' + encodeURIComponent(k)).join('&');
  return fsReq_('patch', path + '?' + mask, {fields});
}
function loadEvents_() {
  return fsList_('events').map(d => {
    const raw = d.fields && d.fields.data && d.fields.data.stringValue;
    if (!raw) return null;
    const e = JSON.parse(raw); e._id = d.name.split('/').pop(); return e;
  }).filter(Boolean);
}

/* ================= 0. פנייה מהאתר -> כרטיס לקוח + מייל לינקים =================
   האתר שומר פנייה ב-leads וקורא למנוע מיד. המנוע "תופס" את הפנייה (פעם אחת בלבד),
   פותח כרטיס לקוח ב-events ושולח ללקוח מייל עם קישור לסרטונים, בשפה שלו. */
const VIDEOS_URL = 'https://yossi-azulay.com/videos/';
const MAIL_T = {
  he: {s: 'יוסי אזולאי · תודה על הפנייה', hi: n => 'שלום ' + n + ',', l: [
    'תודה שפניתם אלינו — זה כבוד גדול עבורנו להיות חלק מהאירוע המיוחד שלכם.',
    'מצרפים כאן מבחר קטעי וידאו מהופעות, שייתנו לכם תחושה של הסגנון והאווירה שלנו:'],
    e: ['אשמח לתאם שיחת טלפון, לעבור יחד על הפרטים ולתת לכם את כל המידע הרלוונטי לאירוע.', 'מחכה לשיחה,', 'איתמר לשנסקי']},
  en: {s: 'Yossi Azulay · Thank you for your inquiry', hi: n => 'Dear ' + n + ',', l: [
    'Thank you for contacting us — we\'re honored to be considered for your special event.',
    'Please find below a selection of video clips showcasing performances that will give you a sense of our style and atmosphere:'],
    e: ['I\'d be happy to arrange a phone call to discuss the details and provide all the relevant information for your event.', 'Looking forward to speaking with you,', 'Itamar Lashansky']},
  fr: {s: 'Yossi Azulay · Merci pour votre demande', hi: n => 'Bonjour ' + n + ',', l: [
    'Merci de nous avoir contactés — c\'est un honneur d\'être envisagés pour votre événement.',
    'Vous trouverez ci-dessous une sélection de vidéos de nos prestations, qui vous donneront une idée de notre style et de notre ambiance :'],
    e: ['Je serais ravi d\'organiser un appel téléphonique pour discuter des détails et vous donner toutes les informations utiles pour votre événement.', 'Au plaisir d\'échanger avec vous,', 'Itamar Lashansky']},
  es: {s: 'Yossi Azulay · Gracias por su consulta', hi: n => 'Estimado/a ' + n + ':', l: [
    'Gracias por contactarnos — es un honor que nos tengan en cuenta para su evento especial.',
    'A continuación encontrará una selección de videos de nuestras actuaciones, que le darán una idea de nuestro estilo y ambiente:'],
    e: ['Con gusto coordinaré una llamada para hablar de los detalles y darle toda la información relevante para su evento.', 'Quedo a la espera de hablar con usted,', 'Itamar Lashansky']}
};
function sendLinksMail_(to, name, lang) {
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(to || '')) return false;
  const T = MAIL_T[lang] || MAIL_T.en, rtl = lang === 'he';
  const link = VIDEOS_URL + (lang && lang !== 'he' ? '?lang=' + lang : '');
  const nm = String(name || '').trim() || (rtl ? 'לכם' : '');
  const body = [T.hi(nm), '', T.l[0], T.l[1], link, '', T.e[0], '', T.e[1], T.e[2]].join('\n');
  const p = s => '<p style="margin:0 0 14px">' + esc_(s) + '</p>';
  const html = '<div dir="' + (rtl ? 'rtl' : 'ltr') + '" style="font-family:Arial,sans-serif;font-size:15px;line-height:1.6;color:#222;text-align:' + (rtl ? 'right' : 'left') + '">' +
    p(T.hi(nm)) + p(T.l[0]) + p(T.l[1]) +
    '<p style="margin:0 0 18px"><a href="' + link + '" style="color:#9a7b2f;font-weight:bold">' + link + '</a></p>' +
    p(T.e[0]) + '<p style="margin:0">' + esc_(T.e[1]) + '<br>' + esc_(T.e[2]) + '</p></div>';
  MailApp.sendEmail({to, subject: T.s, body, htmlBody: html, name: 'Yossi Azulay', replyTo: OWNER_EMAIL});
  return true;
}
function newId_() { return 'E' + Date.now().toString(36) + Math.floor(Math.random() * 46656).toString(36); }
function processLeads_(onlyId) {
  const docs = onlyId ? [fsReq_('get', '/leads/' + onlyId)].filter(Boolean) : fsList_('leads');
  let count = null;
  docs.forEach(d => {
    const id = d.name.split('/').pop(), f = d.fields || {}, l = {};
    Object.keys(f).forEach(k => l[k] = fromVal_(f[k]));
    if (l.status !== 'new' || l.eventId) return;
    try {   // תפיסה אטומית: מצליחה רק אם אף אחד לא נגע בפנייה בינתיים
      fsReq_('patch', '/leads/' + id + '?updateMask.fieldPaths=status&updateMask.fieldPaths=claimedBy&currentDocument.updateTime=' + encodeURIComponent(d.updateTime),
        {fields: {status: {stringValue: 'work'}, claimedBy: {stringValue: 'engine'}}});
    } catch (_) { return; }
    if (count === null) count = fsList_('events').length;
    const lang = l.lang || 'he', he = lang === 'he', prod = l.source === 'producer';
    const created = String(l.createdAt || new Date().toISOString());
    const createdOn = Utilities.formatDate(new Date(created), TZ, 'yyyy-MM-dd');
    const at = Utilities.formatDate(new Date(), TZ, 'HH:mm');
    const e = {id: newId_(), clientNo: 'C-' + (1001 + count++), quoteNo: '', contractNo: '', client: l.name || '—', couple: l.names || '',
      ctype: prod ? 'producer' : he ? 'private' : 'abroad', producer: prod ? (l.producer || l.name || '') : undefined,
      etype: l.etype || 'wedding', date: l.date || '', hours: l.hours || '', venue: l.venue || '', city: l.city || l.loc || '',
      country: he ? 'ישראל' : '', phone: l.phone || '', email: l.email || '', lang, source: prod ? 'producer' : 'form', team: 'yossi', status: 'lead',
      contract: 'none', music: '', sound: '', suppliers: [], createdOn, fromLink: l.source === 'link' || undefined,
      notes: [l.heard ? 'שמעו עלינו: ' + l.heard : '', l.notes || ''].filter(Boolean).join(' · '),
      log: [{t: prod ? 'פנייה ממפיק דרך טופס המפיקים' : l.source === 'link' ? 'נפתחה מטופס פרטי האירוע (קישור אישי)' : 'נפתחה מטופס באתר', at}]};
    let mailed = false;
    if (!prod) try { mailed = sendLinksMail_(e.email, e.client, lang); } catch (err) { e.log.unshift({t: 'מייל הלינקים לא נשלח: ' + String(err).slice(0, 80), at}); }
    if (mailed) { e.linksMailedOn = createdOn; e.log.unshift({t: 'נשלח ללקוח מייל עם קישור לסרטונים', at}); }
    const j = JSON.stringify(e), now = new Date().toISOString();
    fsReq_('patch', '/events/' + e.id + '?currentDocument.exists=false', {fields: {data: {stringValue: j}, client: {stringValue: e.client},
      status: {stringValue: 'lead'}, date: {stringValue: e.date}, updatedAt: {timestampValue: now}}});
    fsMerge_('/leads/' + id, {eventId: e.id});
  });
}

/* ================= עזרים ================= */
function money_(n, cur) { return n ? Number(n).toLocaleString('en-US') + ' ' + (CUR[cur] || '₪') : ''; }
function day_(iso) { return Utilities.parseDate(iso, TZ, 'yyyy-MM-dd'); }
function todayIso_() { return Utilities.formatDate(new Date(), TZ, 'yyyy-MM-dd'); }
function daysTo_(iso) { return Math.round((day_(iso) - day_(todayIso_())) / 864e5); }
function daysSince_(iso) { return iso ? -daysTo_(iso) : null; }
function fmt_(iso) { return iso ? iso.split('-').reverse().join('/') : ''; }
function isSide_(e) { return SIDE.indexOf(e.status) >= 0; }
function idx_(e) { return ORDER.indexOf(e.status); }

/* ================= 1. יומן גוגל ================= */
function calText_(e) {
  const d = e.doc || {}, q = e.quote || {}, p = e.pay || {};
  const where = e.venue || e.city || '';
  const opt = ['lead', 'checking', 'quote', 'contract', 'deposit'].indexOf(e.status) >= 0;
  const title = [opt ? 'אופציה' : '', STAGE[e.status] || e.status, ETYPE[e.etype] || '', where ? 'ב"' + where + '"' : '', e.client || '', e.phone || ''].filter(Boolean).join(' · ');
  const fee = q.basePrice || d.fee || '';
  const times = [d.startTime && 'התחלת אירוע ' + d.startTime, d.showTime && 'מופע ' + d.showTime, d.endTime && 'סיום ' + d.endTime, e.hours].filter(Boolean).join(' · ');
  const dep = p.deposit || {}, bal = p.balance || {};
  const lines = [
    ['איש קשר + טלפון', [e.client, e.couple, e.phone].filter(Boolean).join(' · ')],
    ['מייל', e.email],
    ['מקום', [e.venue, e.city, e.country].filter(Boolean).join(', ')],
    ['שעות', times],
    ['צוות', d.team || [TEAMS[e.team] || '', e.extraMusicians].filter(Boolean).join(' + ')],
    ['מנהל מופע', e.showManager],
    ['הצעת מחיר מס׳', e.quoteNo],
    ['טופס הזמנה מס׳', e.contractNo],
    ['חוזה', e.contract === 'signed' ? 'חתום' : e.contract === 'sent' ? 'נשלח' : ''],
    ['מחיר', money_(fee, q.cur || d.cur)],
    ['מקדמה', dep.received ? 'התקבלה' + (dep.method ? ' · ' + dep.method : '') + (dep.date ? ' · ' + fmt_(dep.date) : '') : ''],
    ['חשבונית מקדמה', dep.receipt && dep.receipt !== 'pending' ? dep.receipt : ''],
    ['יתרה', bal.received ? 'התקבלה' + (bal.date ? ' · ' + fmt_(bal.date) : '') : ''],
    ['הגברה', e.sound],
    ['טיסות', e.flightsInfo],
    ['מלונות', e.hotelsInfo],
    ['מוסיקה', e.music],
    ['הערות', e.notes],
  ].filter(x => x[1]).map(x => x[0] + ': ' + x[1]);
  lines.push('', 'במערכת: ' + CRM_URL);
  const color = isSide_(e) ? CalendarApp.EventColor.GRAY : opt ? CalendarApp.EventColor.YELLOW : CalendarApp.EventColor.GREEN;
  return {title, desc: lines.join('\n'), loc: [e.venue, e.city, e.country].filter(Boolean).join(', '), color};
}
function syncCalendar_(events) {
  const cal = CalendarApp.getDefaultCalendar();
  const P = PropertiesService.getScriptProperties();
  const map = JSON.parse(P.getProperty('gcal') || '{}');
  const seen = {};
  events.forEach(e => {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(e.date || '')) return;
    seen[e._id] = 1;
    const t = calText_(e);
    const h = Utilities.base64Encode(Utilities.computeDigest(Utilities.DigestAlgorithm.MD5, [t.title, t.desc, t.loc, e.date, t.color].join('|'), Utilities.Charset.UTF_8));
    const m = map[e._id];
    if (m && m.h === h) return;
    let ce = null;
    if (m && m.c) { try { ce = cal.getEventById(m.c); } catch (_) {} }
    if (!ce) ce = cal.createAllDayEvent(t.title, day_(e.date), {description: t.desc, location: t.loc});
    else { ce.setTitle(t.title); ce.setDescription(t.desc); ce.setLocation(t.loc); ce.setAllDayDate(day_(e.date)); }
    try { ce.setColor(t.color); } catch (_) {}
    map[e._id] = {c: ce.getId(), h};
  });
  if (events.length) Object.keys(map).forEach(id => {        // אירוע שנמחק מהמערכת נמחק גם מהיומן (רק אירועים שהמנוע יצר)
    if (seen[id]) return;
    try { const ce = cal.getEventById(map[id].c); if (ce) ce.deleteEvent(); } catch (_) {}
    delete map[id];
  });
  P.setProperty('gcal', JSON.stringify(map));
}

/* ================= 2. תיקיות לקוח בדרייב ================= */
function rootFolder_() {
  const P = PropertiesService.getScriptProperties();
  const id = P.getProperty('root');
  if (id) { try { return DriveApp.getFolderById(id); } catch (_) {} }
  const it = DriveApp.getFoldersByName(ROOT_FOLDER);
  const f = it.hasNext() ? it.next() : DriveApp.createFolder(ROOT_FOLDER);
  P.setProperty('root', f.getId());
  return f;
}
function folderName_(e) {
  return [e.date || 'ללא תאריך', (e.client || 'לקוח').replace(/[\/\\:*?"<>|]/g, ' ').trim(), e.contractNo || e.quoteNo || ''].filter(Boolean).join(' · ');
}
function clientFolder_(e) {
  const P = PropertiesService.getScriptProperties();
  const map = JSON.parse(P.getProperty('folders') || '{}');
  const name = folderName_(e);
  let f = null;
  if (map[e._id]) { try { f = DriveApp.getFolderById(map[e._id]); } catch (_) {} }
  if (!f) { f = rootFolder_().createFolder(name); map[e._id] = f.getId(); P.setProperty('folders', JSON.stringify(map)); }
  else if (f.getName() !== name) f.setName(name);
  return f;
}
/* תיקייה נפתחת ללקוח מהשלב "הצעת מחיר" והלאה, והקישור אליה נשמר במערכת */
function syncFolders_(events) {
  const P = PropertiesService.getScriptProperties();
  const done = JSON.parse(P.getProperty('foldersLinked') || '{}');
  events.forEach(e => {
    if (isSide_(e) || idx_(e) < 2) return;
    const f = clientFolder_(e);
    const name = f.getName();
    if (done[e._id] === name) return;
    fsMerge_('/engine/' + e._id, {folderId: f.getId(), folderUrl: f.getUrl(), folderName: name, updated: new Date().toISOString()});
    done[e._id] = name;
  });
  P.setProperty('foldersLinked', JSON.stringify(done));
  if (!events.length) return;               // כרטיס שנמחק מהמערכת: התיקייה שלו עוברת לפח (אפשר לשחזר 30 יום)
  const ids = {}; events.forEach(e => ids[e._id] = 1);
  const fm = JSON.parse(P.getProperty('folders') || '{}');
  let ch = false;
  Object.keys(fm).forEach(id => {
    if (ids[id]) return;
    try { DriveApp.getFolderById(fm[id]).setTrashed(true); } catch (_) {}
    try { fsReq_('delete', '/engine/' + id); } catch (_) {}
    delete fm[id]; delete done[id]; ch = true;
  });
  if (ch) { P.setProperty('folders', JSON.stringify(fm)); P.setProperty('foldersLinked', JSON.stringify(done)); }
}

/* ================= ניקוי לקוחות בדיקה (הרצה ידנית אחת) =================
   listEvents מציג את כל הכרטיסים. cleanupTests מוחק את כרטיסי הבדיקה, את הפניות שלהם ואת האזור האישי;
   ההרצה הבאה של run מוחקת מהיומן ומעבירה את התיקיות לפח. */
function listEvents() { loadEvents_().forEach(e => Logger.log([e._id, e.client, e.status, e.date].join(' | '))); }
const TEST_NAMES = ['פנייה חדשה', 'בדיקה – דנה ואורי', 'בדיקה – משפחת לוי', 'בדיקה – Cohen (פריז)', 'בדיקה – פנייה ראשונה למערכת'];
function cleanupTests() {
  const gone = {};
  loadEvents_().forEach(e => { if (TEST_NAMES.indexOf(String(e.client || '').trim()) >= 0 || /^בדיקה/.test(String(e.client || '').trim())) { gone[e._id] = 1; fsReq_('delete', '/events/' + e._id); Logger.log('נמחק: ' + e.client); } });
  fsList_('portal').forEach(d => { const id = fromVal_((d.fields || {}).eventId); if (gone[id]) fsReq_('delete', '/' + d.name.split('/documents/')[1]); });
  fsList_('leads').forEach(d => { const f = d.fields || {}, id = fromVal_(f.eventId), n = String(fromVal_(f.name) || '');
    if (gone[id] || /בדיקה/.test(n)) fsReq_('delete', '/' + d.name.split('/documents/')[1]); });
  const P = PropertiesService.getScriptProperties(), cal = CalendarApp.getDefaultCalendar();   // יומן ותיקיות: ישירות, גם אם לא נשארו כרטיסים
  const gm = JSON.parse(P.getProperty('gcal') || '{}'), fm = JSON.parse(P.getProperty('folders') || '{}'), dn = JSON.parse(P.getProperty('foldersLinked') || '{}');
  Object.keys(gone).forEach(id => {
    if (gm[id]) { try { const ce = cal.getEventById(gm[id].c); if (ce) ce.deleteEvent(); } catch (_) {} delete gm[id]; }
    if (fm[id]) { try { DriveApp.getFolderById(fm[id]).setTrashed(true); } catch (_) {} delete fm[id]; delete dn[id]; }
    try { fsReq_('delete', '/engine/' + id); } catch (_) {}
  });
  P.setProperty('gcal', JSON.stringify(gm)); P.setProperty('folders', JSON.stringify(fm)); P.setProperty('foldersLinked', JSON.stringify(dn));
  Logger.log('נמחקו ' + Object.keys(gone).length + ' כרטיסי בדיקה');
}

/* ================= קליטת קבצים (Web App) =================
   שולחים POST עם JSON: {auth:{idToken} או {token}, eventId, kind, name, mime, data(base64)}
   - מהמערכת: idToken של יוסי (נבדק מול Firebase)
   - מהאזור האישי: הטוקן האישי של הלקוח (נבדק מול portal/{token}) */
function doPost(req) {
  try {
    const b = JSON.parse(req.postData.contents);
    if (b.lead) {        // האתר מודיע על פנייה חדשה: פותחים כרטיס ושולחים מייל מיד
      const lock = LockService.getScriptLock();
      if (!lock.tryLock(20000)) return json_({ok: false, error: 'busy'});
      try { processLeads_(String(b.lead).replace(/[^\w-]/g, '')); } finally { lock.releaseLock(); }
      return json_({ok: true});
    }
    let eventId = null, who = '';
    if (b.auth && b.auth.idToken) {
      const r = UrlFetchApp.fetch('https://identitytoolkit.googleapis.com/v1/accounts:lookup?key=' + API_KEY,
        {method: 'post', contentType: 'application/json', payload: JSON.stringify({idToken: b.auth.idToken}), muteHttpExceptions: true});
      const u = (JSON.parse(r.getContentText()).users || [])[0];
      if (!u || ADMINS.indexOf(u.email) < 0 || !u.emailVerified) return json_({ok: false, error: 'auth'});
      eventId = b.eventId; who = 'admin';
    } else if (b.auth && b.auth.token) {
      const p = fsGet_('/portal/' + encodeURIComponent(b.auth.token));
      if (!p || !p.eventId) return json_({ok: false, error: 'token'});
      eventId = p.eventId; who = 'client';
    } else return json_({ok: false, error: 'auth'});
    const raw = fsReq_('get', '/events/' + eventId);
    if (!raw) return json_({ok: false, error: 'event'});
    const e = JSON.parse(raw.fields.data.stringValue); e._id = eventId;
    const bytes = Utilities.base64Decode(b.data);
    if (bytes.length > 15 * 1024 * 1024) return json_({ok: false, error: 'size'});
    const kinds = {chat: 'שיחות', ref: 'אסמכתאות', receipt: 'קבלות', contract: 'חוזים', quote: 'הצעות מחיר', supplier: 'חשבוניות ספקים', other: 'קבצים'};
    const folder = clientFolder_(e);
    const sub = kinds[b.kind] || kinds.other;
    const it = folder.getFoldersByName(sub);
    const target = it.hasNext() ? it.next() : folder.createFolder(sub);
    const file = target.createFile(Utilities.newBlob(bytes, b.mime || 'application/octet-stream', (b.name || 'file').replace(/[\/\\]/g, '_')));
    const rec = {id: file.getId(), name: file.getName(), url: file.getUrl(), kind: b.kind || 'other', by: who, at: new Date().toISOString()};
    let text = '';
    if (b.kind === 'chat' && /^image\//.test(b.mime || '')) { try { text = ocr_(bytes, b.mime); } catch (err) { Logger.log('ocr: ' + err); } }
    const cur = fsGet_('/engine/' + eventId) || {};
    const files = (cur.files || []).concat([rec]);
    fsMerge_('/engine/' + eventId, {files, folderId: folder.getId(), folderUrl: folder.getUrl(), folderName: folder.getName()});
    return json_({ok: true, file: rec, text});
  } catch (err) {
    return json_({ok: false, error: String(err).slice(0, 200)});
  }
}
/* זיהוי טקסט מצילום מסך: גוגל דרייב ממיר את התמונה למסמך (OCR), קוראים את הטקסט ומוחקים את המסמך הזמני */
function ocr_(bytes, mime) {
  const tok = ScriptApp.getOAuthToken(), bd = 'yA' + Date.now();
  const head = Utilities.newBlob('--' + bd + '\r\nContent-Type: application/json; charset=UTF-8\r\n\r\n' +
    JSON.stringify({name: 'ocr-tmp', mimeType: 'application/vnd.google-apps.document'}) + '\r\n--' + bd + '\r\nContent-Type: ' + mime + '\r\n\r\n').getBytes();
  const tail = Utilities.newBlob('\r\n--' + bd + '--').getBytes();
  let r = null;
  for (const lang of ['iw', 'he', '']) {   // גוגל מזהה עברית בקוד iw; אם לא – בלי שפה
    r = UrlFetchApp.fetch('https://www.googleapis.com/upload/drive/v3/files?uploadType=multipart' + (lang ? '&ocrLanguage=' + lang : ''),
      {method: 'post', contentType: 'multipart/related; boundary=' + bd, payload: head.concat(bytes).concat(tail), headers: {Authorization: 'Bearer ' + tok}, muteHttpExceptions: true});
    if (r.getResponseCode() < 300) break;
  }
  if (r.getResponseCode() >= 300) throw new Error(r.getContentText().slice(0, 300));
  const id = JSON.parse(r.getContentText()).id;
  try {
    const t = UrlFetchApp.fetch('https://www.googleapis.com/drive/v3/files/' + id + '/export?mimeType=text/plain', {headers: {Authorization: 'Bearer ' + tok}, muteHttpExceptions: true});
    return t.getContentText().replace(/^\uFEFF/, '').replace(/^_{5,}\s*/m, '').trim().slice(0, 6000);
  } finally { UrlFetchApp.fetch('https://www.googleapis.com/drive/v3/files/' + id, {method: 'delete', headers: {Authorization: 'Bearer ' + tok}, muteHttpExceptions: true}); }
}
function doGet() { return json_({ok: true, service: 'yossi-azulay-engine'}); }
function json_(o) { return ContentService.createTextOutput(JSON.stringify(o)).setMimeType(ContentService.MimeType.JSON); }

/* ================= 3. סיכום בוקר ================= */
function digestItems_(events) {
  const out = [];
  const add = (e, txt, urgent) => out.push({e, txt, urgent});
  events.forEach(e => {
    if (isSide_(e) || e.status === 'closed') return;
    const i = idx_(e), p = e.pay || {}, dep = p.deposit || {}, bal = p.balance || {};
    const to = e.date ? daysTo_(e.date) : null;
    const age = daysSince_(e.createdOn);
    if (i <= 1 && age !== null && age >= 1) add(e, `פנייה מלפני ${age} ימים בלי הצעת מחיר`, age >= 3);
    const qs = daysSince_(e.quoteSentOn);
    if (e.status === 'quote' && qs !== null) {
      if (qs >= 2 && !e.fu1) add(e, 'פולו-אפ ראשון על הצעת המחיר', qs >= 4);
      if (qs >= 7 && !e.fu2) add(e, qs === 7 ? 'פולו-אפ שני + שריון התאריך מסתיים היום' : 'פולו-אפ שני (שריון התאריך הסתיים)', true);
    }
    const cs = daysSince_(e.contractSentOn);
    if (cs !== null && cs >= 2 && !dep.received && i < 5) add(e, `טופס הזמנה נשלח לפני ${cs} ימים, מקדמה עוד לא התקבלה`, true);
    ['deposit', 'balance', 'flights'].forEach(k => { const x = p[k] || {}; if (x.received && x.receipt === 'pending') add(e, `להפיק קבלה ב-YAZ (${({deposit:'מקדמה',balance:'יתרה',flights:'טיסות'})[k]})`, true); });
    if (to !== null && i >= 5) {
      if (to === 45) add(e, '45 יום לאירוע: לוודא הגברה ובמה', false);
      if (to === 30) add(e, '30 יום לאירוע: מוזיקה סגורה + טופס אירוע ללקוח', false);
      if (to === 28 && !e.call) add(e, 'שיחת טלפון עם הלקוח על כל הפרטים', false);
      if (to <= 14 && to > 5 && !bal.received && !(e.sent || {}).balance) add(e, `${to} ימים לאירוע: תזכורת יתרה`, false);
      if (to <= 5 && to >= 0 && !bal.received) add(e, `${to} ימים לאירוע והיתרה לא התקבלה`, true);
      if (to === 1) add(e, 'מחר האירוע', true);
      if (to === 0) add(e, 'היום האירוע', true);
      if (to === -1) add(e, 'תודה + בקשת המלצה', false);
      if ((e.ctype === 'abroad' || (e.quote || {}).abroad) && to <= -2 && !e.flightReport) add(e, 'דו״ח טיסה: להפיק במערכת של יקי (רו״ח)', to <= -7);
      const cr = crew_(e);
      const notCoord = cr.filter(c => !c.coord).map(c => c.l);
      if (notCoord.length && to <= 60 && to >= 0 && (to === 60 || (60 - to) % 5 === 0 || to <= 14)) add(e, 'לתאם צוות: ' + notCoord.join(', '), to <= 14);
      if (cr.length && (to === 2 || to === 1) && !(e.sent || {}).crewBrief) add(e, 'לשלוח לצוות הנחיות (שעות, לבוש, שירים): במערכת, לשונית ספקים > הודעת הנחיות לצוות', true);
      const noInv = cr.filter(c => !c.inv || !c.filed).map(c => c.l);
      if (noInv.length && to <= -2) add(e, 'צוות: חשבונית + תיוק חסרים (' + noInv.join(', ') + ')', to <= -7);
    }
  });
  return out.sort((a, b) => (b.urgent - a.urgent) || String(a.e.date).localeCompare(String(b.e.date)));
}
function morningDigest() {
  const events = loadEvents_();
  const items = digestItems_(events);
  const leads = events.filter(e => e.status === 'lead').length;
  const upcoming = events.filter(e => !isSide_(e) && e.date && daysTo_(e.date) >= 0 && daysTo_(e.date) <= 14 && idx_(e) >= 5)
    .sort((a, b) => a.date.localeCompare(b.date));
  if (!items.length && !upcoming.length) return;
  const row = it => `<tr><td style="padding:8px 10px;border-bottom:1px solid #eee;color:${it.urgent ? '#a3301f' : '#2b211c'}">${it.urgent ? '● ' : ''}${esc_(it.txt)}</td><td style="padding:8px 10px;border-bottom:1px solid #eee"><b>${esc_(it.e.client || '')}</b><br><span style="color:#806b5e">${fmt_(it.e.date)} · ${esc_(ETYPE[it.e.etype] || '')}</span></td></tr>`;
  const html = `<div dir="rtl" style="font-family:Arial,sans-serif;color:#2b211c;max-width:640px">
   <h2 style="font-weight:400;margin:0 0 4px">בוקר טוב, יוסי</h2>
   <p style="color:#806b5e;margin:0 0 16px">${items.length} דברים לטיפול היום · ${leads} פניות חדשות על הלוח</p>
   ${items.length ? `<table style="border-collapse:collapse;width:100%;font-size:14px">${items.map(row).join('')}</table>` : ''}
   ${upcoming.length ? `<h3 style="font-weight:400;margin:22px 0 6px">אירועים בשבועיים הקרובים</h3><ul style="padding-right:18px;margin:0">${upcoming.map(e => `<li>${fmt_(e.date)} · ${esc_(e.client)} · ${esc_(e.venue || e.city || '')}</li>`).join('')}</ul>` : ''}
   <p style="margin-top:22px"><a href="${CRM_URL}" style="background:#2b211c;color:#f5f0e8;padding:10px 20px;border-radius:999px;text-decoration:none">פתיחת מערכת הניהול</a></p></div>`;
  MailApp.sendEmail({to: OWNER_EMAIL, subject: `סיכום בוקר · ${items.length} לטיפול`, htmlBody: html, name: 'מערכת ניהול – יוסי אזולאי'});
}
function crew_(e) {
  const t = e.team === 'yossi+band' ? 'band' : e.team, L = [];
  if (t === 'canaries' || t === 'kidscan') L.push(['canaries', 'כנריות']);
  if (t === 'kids' || t === 'kidscan') L.push(['kids', 'מיוסיקידס']);
  if (t === 'band') L.push(['band', 'נגנים']);
  if ((e.extraMusicians || '').trim()) L.push(['extra', 'נגנים נוספים']);
  return L.map(([k, l]) => Object.assign({k, l}, (e.crew || {})[k] || {}));
}
function esc_(s) { return String(s == null ? '' : s).replace(/[&<>"]/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;'}[c])); }

/* ================= 4. גיבוי שבועי ל-Dropbox =================
   חיבור חד-פעמי: ב"הגדרות הפרויקט" > "מאפייני סקריפט" מוסיפים DROPBOX_KEY ו-DROPBOX_SECRET,
   פותחים את הקישור שמחזירה dropboxLink(), מאשרים, ומדביקים את הקוד ב-DROPBOX_CODE, ואז מריצים dropboxConnect. */
function dropboxLink() {
  const key = PropertiesService.getScriptProperties().getProperty('DROPBOX_KEY');
  const url = 'https://www.dropbox.com/oauth2/authorize?client_id=' + key + '&response_type=code&token_access_type=offline';
  Logger.log(url); return url;
}
function dropboxConnect() {
  const P = PropertiesService.getScriptProperties();
  const r = UrlFetchApp.fetch('https://api.dropboxapi.com/oauth2/token', {method: 'post', muteHttpExceptions: true,
    payload: {code: P.getProperty('DROPBOX_CODE'), grant_type: 'authorization_code', client_id: P.getProperty('DROPBOX_KEY'), client_secret: P.getProperty('DROPBOX_SECRET')}});
  const j = JSON.parse(r.getContentText());
  if (!j.refresh_token) throw new Error('Dropbox: ' + r.getContentText().slice(0, 200));
  P.setProperty('DROPBOX_REFRESH', j.refresh_token); P.deleteProperty('DROPBOX_CODE');
  Logger.log('Dropbox מחובר. מריץ גיבוי ראשון…'); weeklyBackup();
}
function dropboxToken_() {
  const P = PropertiesService.getScriptProperties();
  const rt = P.getProperty('DROPBOX_REFRESH'); if (!rt) return null;
  const r = UrlFetchApp.fetch('https://api.dropboxapi.com/oauth2/token', {method: 'post', muteHttpExceptions: true,
    payload: {refresh_token: rt, grant_type: 'refresh_token', client_id: P.getProperty('DROPBOX_KEY'), client_secret: P.getProperty('DROPBOX_SECRET')}});
  return JSON.parse(r.getContentText()).access_token || null;
}
function weeklyBackup() {
  const snap = {exportedAt: new Date().toISOString(), events: loadEvents_(),
    leads: fsList_('leads').map(d => { const o = {}; const f = d.fields || {}; Object.keys(f).forEach(k => o[k] = fromVal_(f[k])); o._id = d.name.split('/').pop(); return o; }),
    engine: fsList_('engine').map(d => { const o = {}; const f = d.fields || {}; Object.keys(f).forEach(k => o[k] = fromVal_(f[k])); o._id = d.name.split('/').pop(); return o; })};
  const body = JSON.stringify(snap, null, 1);
  const name = 'גיבוי ' + todayIso_() + '.json';
  // עותק גם בדרייב, בתיקיית "גיבויים"
  const root = rootFolder_(); const it = root.getFoldersByName('גיבויים');
  (it.hasNext() ? it.next() : root.createFolder('גיבויים')).createFile(name, body, 'application/json');
  const tok = dropboxToken_();
  if (!tok) { Logger.log('Dropbox עוד לא מחובר: הגיבוי נשמר בדרייב בלבד.'); return; }
  const r = UrlFetchApp.fetch('https://content.dropboxapi.com/2/files/upload', {method: 'post', muteHttpExceptions: true, contentType: 'application/octet-stream',
    headers: {Authorization: 'Bearer ' + tok, 'Dropbox-API-Arg': JSON.stringify({path: '/backup-' + todayIso_() + '.json', mode: 'overwrite'})},
    payload: Utilities.newBlob(body).getBytes()});
  if (r.getResponseCode() !== 200) throw new Error('Dropbox upload ' + r.getResponseCode() + ': ' + r.getContentText().slice(0, 200));
}

/* בדיקת זיהוי טקסט: מריצים מהעורך על צילום השיחה האחרון שהועלה, ורואים ביומן הביצוע את התוצאה או את השגיאה */
function testOcr() {
  const it = DriveApp.searchFiles("mimeType contains 'image/' and trashed = false");
  let f = null; while (it.hasNext()) { const x = it.next(); if (!f || x.getDateCreated() > f.getDateCreated()) f = x; }
  if (!f) { Logger.log('לא נמצאה תמונה'); return; }
  Logger.log('קובץ: ' + f.getName() + ' · ' + f.getMimeType() + ' · ' + f.getSize() + ' bytes');
  try { const t = ocr_(f.getBlob().getBytes(), f.getMimeType()); Logger.log('טקסט (' + t.length + ' תווים):\n' + t.slice(0, 1500)); }
  catch (err) { Logger.log('שגיאה: ' + err); }
}
