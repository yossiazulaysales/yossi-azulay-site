"""Builds the personal "open an event file" form for clients who did not come through the site:
/details/ (he), /details/en/, /details/fr/, /details/es/. Same colours and fonts as the site, presented as an
official office form. Saves a lead (source: link) that the engine turns into a client card + calendar option.
Run: python3 tools/build_details_form.py"""
import pathlib, json
root = pathlib.Path(__file__).resolve().parent.parent

T = {
 'he': dict(dir='rtl', title='טופס פתיחת תיק אירוע | יוסי אזולאי', office='משרד יוסי אזולאי · ניהול והזמנות',
   mazal='מזל טוב!', hello='איזה כיף שבחרתם בנו לאירוע שלכם. כדי לפתוח לכם תיק אירוע במשרד ולשלוח לכם את כל הפרטים, נשמח למלא יחד כמה פרטים.',
   form='טופס פתיחת תיק אירוע', formsub='ממלאים פעם אחת, ומשם אנחנו מטפלים בכל השאר.',
   sec=['פרטי האירוע', 'פרטי קשר', 'עוד קצת עליכם'],
   type='סוג האירוע', date='תאריך האירוע', loc='מקום האירוע', loc_s='אולם או עיר, אם כבר ידוע', names='שמות החתן והכלה / בר המצווה',
   name='שם מלא', phone='טלפון', email='מייל', heard='איך שמעתם עלינו?', heard_s='אם מישהו המליץ, נשמח לדעת',
   notes='משהו נוסף?', notes_s='החזון, האווירה, בקשות מיוחדות', send='שליחה ופתיחת תיק', req='שדה חובה',
   privacy='הפרטים נשמרים בתיק האירוע שלכם במשרד ומשמשים רק לטיפול באירוע.',
   ok_t='תיק האירוע שלכם נפתח', ok_s='קיבלנו את כל הפרטים, והתיק כבר אצלנו במשרד. בשלב הבא נשלח לכם הצעת מחיר מסודרת.',
   wa='לשאלות בוואטסאפ', fail='השליחה לא הצליחה. אפשר לשלוח לנו בוואטסאפ', steps=['פתיחת תיק', 'הצעת מחיר', 'טופס הזמנה', 'האירוע שלכם']),
 'en': dict(dir='ltr', title='Event File Form | Yossi Azulay', office='Yossi Azulay office · Management & bookings',
   mazal='Mazal Tov!', hello='We are so happy you chose us for your event. To open your event file and send you all the details, please fill in a few details.',
   form='Event file form', formsub='Fill it in once, and we take care of the rest.',
   sec=['Event details', 'Contact details', 'A little more about you'],
   type='Event type', date='Event date', loc='Location', loc_s='Venue or city, if you already know', names='Bride & groom’s / Bar Mitzvah names',
   name='Full name', phone='Phone', email='Email', heard='How did you hear about us?', heard_s='If someone sent you our way, we’d love to know',
   notes='Anything else?', notes_s='Your vision, vibe, special requests', send='Send & open my file', req='Required',
   privacy='Your details are kept in your event file at our office and used only to handle your event.',
   ok_t='Your event file is open', ok_s='We received all your details and your file is now with our office. Next, we will send you a detailed quote.',
   wa='Questions on WhatsApp', fail='Sending failed. Please message us on WhatsApp', steps=['File opened', 'Quote', 'Booking form', 'Your event']),
 'fr': dict(dir='ltr', title='Ouverture de dossier | Yossi Azulay', office='Bureau de Yossi Azulay · Gestion et réservations',
   mazal='Mazal Tov !', hello='Nous sommes ravis que vous nous ayez choisis pour votre événement. Pour ouvrir votre dossier et vous envoyer tous les détails, merci de remplir quelques informations.',
   form='Formulaire d’ouverture de dossier', formsub='Vous le remplissez une fois, nous nous occupons du reste.',
   sec=['L’événement', 'Coordonnées', 'Un peu plus sur vous'],
   type='Type d’événement', date='Date de l’événement', loc='Lieu', loc_s='Salle ou ville, si vous savez déjà', names='Noms des mariés / du Bar Mitzvah',
   name='Nom complet', phone='Téléphone', email='E-mail', heard='Comment nous avez-vous connus ?', heard_s='Si quelqu’un vous a recommandés, dites-le-nous',
   notes='Autre chose ?', notes_s='Votre vision, l’ambiance, vos demandes particulières', send='Envoyer et ouvrir mon dossier', req='Obligatoire',
   privacy='Vos informations sont conservées dans votre dossier et servent uniquement à l’organisation de votre événement.',
   ok_t='Votre dossier est ouvert', ok_s='Nous avons bien reçu vos informations, votre dossier est entre nos mains. Prochaine étape : un devis détaillé.',
   wa='Questions sur WhatsApp', fail='Échec de l’envoi. Écrivez-nous sur WhatsApp', steps=['Dossier ouvert', 'Devis', 'Bon de réservation', 'Votre événement']),
 'es': dict(dir='ltr', title='Apertura de expediente | Yossi Azulay', office='Oficina de Yossi Azulay · Gestión y reservas',
   mazal='¡Mazal Tov!', hello='Nos alegra mucho que nos hayan elegido para su evento. Para abrir su expediente y enviarles todos los detalles, complete algunos datos.',
   form='Formulario de apertura de expediente', formsub='Se completa una sola vez, y nosotros nos ocupamos del resto.',
   sec=['El evento', 'Datos de contacto', 'Un poco más sobre ustedes'],
   type='Tipo de evento', date='Fecha del evento', loc='Lugar', loc_s='Salón o ciudad, si ya lo saben', names='Nombres de los novios / del Bar Mitzvá',
   name='Nombre completo', phone='Teléfono', email='Correo electrónico', heard='¿Cómo nos conoció?', heard_s='Si alguien nos recomendó, nos encantaría saberlo',
   notes='¿Algo más?', notes_s='Su idea, el ambiente, peticiones especiales', send='Enviar y abrir expediente', req='Obligatorio',
   privacy='Sus datos se guardan en el expediente de su evento y se usan solo para gestionarlo.',
   ok_t='Su expediente está abierto', ok_s='Recibimos todos sus datos y su expediente ya está en nuestra oficina. A continuación le enviaremos un presupuesto detallado.',
   wa='Preguntas por WhatsApp', fail='No se pudo enviar. Escríbanos por WhatsApp', steps=['Expediente abierto', 'Presupuesto', 'Formulario de reserva', 'Su evento']),
}
ETYPES = [('wedding', {'he':'חתונה – כניסה לחופה','en':'Wedding – Ceremony','fr':'Mariage – Cérémonie','es':'Boda – Ceremonia'}),
 ('tefillin', {'he':'בר מצווה – הנחת תפילין','en':'Bar Mitzvah – Tefillin','fr':'Bar Mitzvah – Téfilines','es':'Bar Mitzvá – Tefilín'}),
 ('aliyah', {'he':'בר מצווה – עלייה לתורה','en':'Bar Mitzvah – Torah reading','fr':'Bar Mitzvah – Montée à la Torah','es':'Bar Mitzvá – Lectura de la Torá'}),
 ('henna', {'he':'חינה – מופע אוריינטלי','en':'Henna – Oriental show','fr':'Henné – Spectacle oriental','es':'Henna – Espectáculo oriental'}),
 ('other', {'he':'אחר','en':'Other','fr':'Autre','es':'Otro'})]
ENGINE = 'https://script.google.com/macros/s/AKfycbxgf-vyvWs3TWF9I361Bhh0WOLfWL4Xn4k3Tt8r9B40dE4xtprB8vE2yoAaJmeUGicQLw/exec'
WA = 'https://wa.me/972549777758'

CSS = """
:root{--wine:#231812;--gold:#b48a56;--gold2:#e6cc9c;--stone:#f2eee6;--line:#e4dccf;--muted:#7a6a5c;
--metal:linear-gradient(115deg,#6b4423 0%,#a8773f 18%,#e9cf9a 38%,#fff1cf 46%,#c9995a 58%,#8a5c2e 78%,#d7b27a 100%)}
*{box-sizing:border-box;min-width:0}html,body{margin:0}
body{background:var(--stone);color:var(--wine);font:300 16.5px/1.65 Jost,Heebo,"Segoe UI",Arial,sans-serif}
[dir=rtl] body{font-family:Heebo,Jost,Arial,sans-serif}
h1,h2,h3{font-family:"Cormorant Garamond","Frank Ruhl Libre",Georgia,serif;font-weight:400;line-height:1.1;margin:0}
[dir=rtl] h1,[dir=rtl] h2,[dir=rtl] h3{font-family:"Frank Ruhl Libre","Cormorant Garamond",serif;font-weight:300}
button,input,textarea{font:inherit;color:inherit}
.cap{font-family:Jost,Heebo,sans-serif;font-weight:400;font-size:12.5px;letter-spacing:.3em;text-transform:uppercase}
[dir=rtl] .cap{letter-spacing:.08em;font-size:13.5px}
.metal{background:var(--metal);-webkit-background-clip:text;background-clip:text;color:transparent}
.top{display:flex;flex-direction:column;align-items:center;gap:6px;padding:28px 20px 0;text-align:center}
.top img{width:46px;height:auto}
.wm{font-family:Cinzel,"Frank Ruhl Libre",serif;font-size:20px;letter-spacing:.26em;color:#8a5c2e;line-height:1}
.top .office{color:var(--muted)}
.hero{max-width:980px;margin:26px auto 0;padding:0 20px;display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1.25fr);gap:clamp(24px,4vw,52px);align-items:center}
.hero figure{margin:0;aspect-ratio:3/2;overflow:hidden;box-shadow:0 22px 50px -28px rgba(35,24,18,.5)}
.hero figure img{width:100%;height:100%;object-fit:cover;object-position:50% 35%;display:block}
.hero h1{font-size:clamp(46px,7vw,76px);margin-bottom:14px}
.hero p{margin:0 0 22px;font-size:18px;color:#3d2c22}
.track{list-style:none;margin:0;padding:0;display:grid;gap:12px}
.track li{display:flex;align-items:center;gap:12px;color:#9a8a7a;font-size:15.5px}
.track b{flex:0 0 28px;height:28px;border-radius:50%;border:1px solid #cdbfa9;display:grid;place-items:center;font-weight:400;font-size:13px}
.track li.on{color:var(--wine)}.track li.on b{background:var(--wine);border-color:var(--wine);color:var(--stone)}
.track li.done b{background:#b08d3e;border-color:#b08d3e;color:#fff}
.sheet{max-width:860px;margin:clamp(36px,6vw,64px) auto 56px;padding:0 20px}
.card{background:#fffdf9;border:1px solid var(--line);padding:clamp(24px,5vw,52px);position:relative}
.card::before{content:"";position:absolute;inset:0 0 auto 0;height:3px;background:var(--metal)}
.head{display:flex;justify-content:space-between;align-items:flex-end;gap:16px;flex-wrap:wrap;border-bottom:1px solid var(--line);padding-bottom:18px;margin-bottom:8px}
.head h2{font-size:clamp(28px,4vw,38px)}.head p{margin:6px 0 0;color:var(--muted)}
.head .no{color:var(--muted);white-space:nowrap}
fieldset{border:0;padding:0;margin:30px 0 0;display:grid;gap:22px}
legend{display:flex;align-items:center;gap:12px;width:100%;margin-bottom:18px;color:#8a5c2e}
legend span{font-family:"Cormorant Garamond",serif;font-size:22px;color:var(--gold)}
legend::after{content:"";flex:1;height:1px;background:var(--line)}
label,.lbl{display:grid;gap:6px;font-size:13px;letter-spacing:.14em;text-transform:uppercase;color:var(--muted);font-weight:400}
[dir=rtl] label,[dir=rtl] .lbl{letter-spacing:.04em;font-size:14px}
label small{text-transform:none;letter-spacing:0;color:#9a8a7a;font-size:13.5px}
input,textarea{border:0;border-bottom:1px solid #b8a990;border-radius:0;padding:10px 0;background:transparent;font:300 18px Jost,Heebo,sans-serif;color:var(--wine);min-height:46px;letter-spacing:0;text-transform:none;width:100%}
input:focus,textarea:focus{outline:0;border-bottom-color:#8a5c2e}
input.bad{border-bottom-color:#a3301f}
textarea{min-height:80px;resize:vertical}
.two{display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1fr);gap:22px}
.req{color:#8a5c2e}
.chips{display:flex;flex-wrap:wrap;gap:8px}
.chips label{display:inline-flex;align-items:center;gap:8px;border:1px solid #cdbfa9;padding:9px 16px;cursor:pointer;color:var(--wine);text-transform:none;letter-spacing:0;font-size:15px}
.chips label:has(input:checked){border-color:var(--wine);background:var(--wine);color:var(--stone)}
.chips input{position:absolute;opacity:0;width:1px;height:1px}
.foot{margin-top:34px;display:flex;align-items:center;justify-content:space-between;gap:18px;flex-wrap:wrap;border-top:1px solid var(--line);padding-top:24px}
.foot small{color:#9a8a7a;font-size:13.5px;max-width:380px}
.btn-gold{background:var(--metal);background-size:200% 100%;color:#1d140f;border:0;padding:15px 30px;min-height:48px;text-decoration:none;display:inline-flex;align-items:center;gap:10px;transition:background-position .8s ease;cursor:pointer}
.btn-gold:hover{background-position:100% 0}.btn-gold[disabled]{opacity:.6;cursor:wait}
.ok{text-align:center;display:grid;justify-items:center;gap:12px;padding:20px 0}
.ok .seal{width:68px;height:68px;border-radius:50%;background:var(--metal);display:grid;place-items:center;color:#1d140f;font-size:30px}
.ok h2{font-size:clamp(30px,4.5vw,42px)}.ok p{max-width:460px;margin:0 0 8px;color:#3d2c22}
.toast{position:fixed;inset-inline:0;bottom:22px;margin:auto;width:max-content;max-width:90vw;background:var(--wine);color:var(--stone);padding:12px 20px;font-size:15px;opacity:0;transition:opacity .3s;pointer-events:none}
.toast.on{opacity:1}
@media (max-width:720px){.hero{grid-template-columns:minmax(0,1fr)}.hero figure{aspect-ratio:3/2}.two{grid-template-columns:minmax(0,1fr)}.foot{flex-direction:column;align-items:stretch}.btn-gold{justify-content:center}}
"""

def page(lang):
    t = T[lang]
    chips = ''.join(f'<label><input type="radio" name="etype" value="{k}"{" checked" if k=="wedding" else ""}>{v[lang]}</label>' for k, v in ETYPES)
    R = '<span class="req">*</span>'
    track = ''.join(f'<li class="{"on" if i==0 else ""}"><b>{i+1}</b><span>{s}</span></li>' for i, s in enumerate(t['steps']))
    js = json.dumps({'lang': lang, 'ok_t': t['ok_t'], 'ok_s': t['ok_s'], 'wa': t['wa'], 'fail': t['fail'], 'req': t['req'],
                     'labels': {k: t[k] for k in ['date', 'loc', 'phone', 'email', 'heard']},
                     'types': {k: v['he'] for k, v in ETYPES}}, ensure_ascii=False)
    return f'''<!doctype html>
<html lang="{lang}" dir="{t["dir"]}">
<head>
<base href="/">
<meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex">
<title>{t["title"]}</title>
<link rel="icon" href="/favicon.ico"><link rel="apple-touch-icon" href="/apple-touch-icon.png">
<link rel="preconnect" href="https://fonts.googleapis.com">
<link href="https://fonts.googleapis.com/css2?family=Cinzel:wght@400;500&family=Cormorant+Garamond:wght@400;500&family=Frank+Ruhl+Libre:wght@300;400&family=Heebo:wght@300;400;500&family=Jost:wght@300;400&display=swap" rel="stylesheet">
<style>{CSS}</style>
</head>
<body>
<header class="top"><img src="logo-mark.png" alt=""><div class="wm">YOSSI AZULAY</div><div class="cap office">{t["office"]}</div></header>
<section class="hero">
 <figure><img src="details-chuppah.webp" alt="" width="1400" height="932"></figure>
 <div><h1 class="metal">{t["mazal"]}</h1><p>{t["hello"]}</p><ol class="track" id="track">{track}</ol></div>
</section>
<main class="sheet"><div class="card" id="card">
 <div class="head"><div><h2>{t["form"]}</h2><p>{t["formsub"]}</p></div></div>
 <form id="f" novalidate>
  <fieldset><legend><span>01</span>{t["sec"][0]}</legend>
   <div class="lbl"><span>{t["type"]} {R}</span><div class="chips">{chips}</div></div>
   <div class="two"><label><span>{t["date"]} {R}</span><input name="date" type="date" required></label>
   <label><span>{t["loc"]} {R}</span><input name="loc" required placeholder="{t["loc_s"]}"></label></div>
   <label>{t["names"]}<input name="names"></label>
  </fieldset>
  <fieldset><legend><span>02</span>{t["sec"][1]}</legend>
   <label>{t["name"]}<input name="name" autocomplete="name"></label>
   <div class="two"><label><span>{t["phone"]} {R}</span><input name="phone" type="tel" dir="ltr" required autocomplete="tel"></label>
   <label><span>{t["email"]} {R}</span><input name="email" type="email" dir="ltr" required autocomplete="email"></label></div>
  </fieldset>
  <fieldset><legend><span>03</span>{t["sec"][2]}</legend>
   <label><span>{t["heard"]} {R}</span><small>{t["heard_s"]}</small><input name="heard" required></label>
   <label>{t["notes"]}<small>{t["notes_s"]}</small><textarea name="notes" rows="3"></textarea></label>
  </fieldset>
  <div class="foot"><small>{t["privacy"]}</small><button class="btn-gold cap" type="submit">{t["send"]}</button></div>
 </form>
</div></main>
<div class="toast" id="toast" role="status"></div>
<script type="module">
import {{initializeApp}} from "https://www.gstatic.com/firebasejs/10.12.2/firebase-app.js";
import {{getFirestore,collection,addDoc,serverTimestamp}} from "https://www.gstatic.com/firebasejs/10.12.2/firebase-firestore.js";
const db=getFirestore(initializeApp({{apiKey:"AIzaSyBQg7PvR6yxFbU_Lkpd4MvAq88fROldjZ0",authDomain:"yossi-azulay.firebaseapp.com",projectId:"yossi-azulay",storageBucket:"yossi-azulay.firebasestorage.app",messagingSenderId:"884186379961",appId:"1:884186379961:web:9d6559a66c97fc7ead8d68"}}));
const C={js};
const f=document.getElementById('f'),toast=m=>{{const t=document.getElementById('toast');t.textContent=m;t.classList.add('on');setTimeout(()=>t.classList.remove('on'),3200)}};
f.addEventListener('submit',async e=>{{
 e.preventDefault();
 const d=Object.fromEntries(new FormData(f));for(const k in d)d[k]=String(d[k]).trim();
 for(const k of ['date','loc','phone','email','heard']){{const el=f.elements[k];el.classList.toggle('bad',!d[k]);if(!d[k]){{el.focus();toast(C.req+': '+C.labels[k]);return}}}}
 const btn=f.querySelector('button');btn.disabled=true;
 const lead={{source:'link',lang:C.lang,etype:d.etype||'wedding',date:d.date,loc:d.loc,name:d.name||'',phone:d.phone,email:d.email,heard:d.heard,names:d.names||'',notes:d.notes||''}};
 const store=addDoc(collection(db,'leads'),Object.assign({{}},lead,{{status:'new',createdAt:serverTimestamp()}})).then(ref=>{{fetch('{ENGINE}',{{method:'POST',headers:{{'Content-Type':'text/plain;charset=utf-8'}},body:JSON.stringify({{lead:ref.id}}),keepalive:true}}).catch(()=>{{}});return ref}});
 const body={{_subject:'טופס פתיחת תיק: '+(d.name||'')+' · '+d.date,_template:'table',_captcha:'false','שפה':C.lang,'סוג אירוע':C.types[d.etype]||'','תאריך':d.date,'מקום':d.loc,'שם':d.name||'','טלפון':d.phone,'מייל':d.email,'שמעו עלינו':d.heard,'שמות':d.names||'','הערות':d.notes||'',_replyto:d.email}};
 const mail=fetch('https://formsubmit.co/ajax/Yossiazulaysales@gmail.com',{{method:'POST',headers:{{'Content-Type':'application/json',Accept:'application/json'}},body:JSON.stringify(body)}}).then(r=>{{if(!r.ok)throw 0}});
 const rs=await Promise.allSettled([store,mail]);
 if(rs.some(r=>r.status==='fulfilled')){{
  document.getElementById('card').innerHTML=`<div class="ok"><div class="seal">✓</div><h2>${{C.ok_t}}</h2><p>${{C.ok_s}}</p><a class="btn-gold cap" href="{WA}" target="_blank" rel="noopener">${{C.wa}}</a></div>`;
  const tr=document.querySelectorAll('#track li');tr[0].className='done';tr[1].className='on';
  window.scrollTo({{top:0,behavior:'smooth'}});
 }} else {{btn.disabled=false;toast(C.fail);window.open('{WA}','_blank')}}
}});
</script>
</body>
</html>
'''

for lang in T:
    d = root/('details' if lang == 'he' else f'details/{lang}')
    d.mkdir(parents=True, exist_ok=True)
    (d/'index.html').write_text(page(lang), encoding='utf-8')
print('built details form:', ', '.join(T))
