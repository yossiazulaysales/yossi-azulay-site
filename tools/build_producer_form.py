"""Builds the producers' form: /producers/ (he), /producers/en/, /producers/fr/, /producers/es/.
Filled by the producer or by Yossi's office. Same look as the event-details form. Each submission opens a
producer event (lead, source: producer) that the engine turns into a card + calendar option. No auto-email.
Run: python3 tools/build_producer_form.py"""
import json
from build_details_form import root, CSS, ETYPES, ENGINE, WA

T = {
 'he': dict(dir='rtl', title='פתיחת אירוע למפיקים | יוסי אזולאי', office='משרד יוסי אזולאי · ניהול והזמנות',
   form='פתיחת אירוע למפיקים', formsub='כל אירוע נפתח בנפרד, כך שהתאריך נרשם אצלנו מסודר. התאריך נשמר עבורכם 7 ימים מרגע שליחת הצעת המחיר.',
   sec=['פרטי המפיק', 'פרטי האירוע', 'הערות'],
   prod='שם המפיק / החברה', phone='טלפון', email='מייל', type='סוג האירוע', date='תאריך האירוע', venue='אולם / מקום', city='עיר',
   hours='שעות', hours_s='הגעת אורחים, חופה', names='שמות החתן והכלה / בר המצווה', notes='הערות', notes_s='צוות, הגברה, בקשות מיוחדות',
   send='פתיחת האירוע', req='שדה חובה', privacy='הפרטים נשמרים אצלנו במשרד ומשמשים רק לטיפול באירוע.',
   ok_t='האירוע נפתח', ok_s='קיבלנו את הפרטים. נחזור אליכם עם אישור תאריך והצעת מחיר.', again='פתיחת אירוע נוסף',
   wa='לשאלות בוואטסאפ', fail='השליחה לא הצליחה. אפשר לשלוח לנו בוואטסאפ'),
 'en': dict(dir='ltr', title='Producers · New Event | Yossi Azulay', office='Yossi Azulay office · Management & bookings',
   form='New event for producers', formsub='Each event is opened separately so the date is properly logged. The date is held for you for 7 days from when the quote is sent.',
   sec=['Producer details', 'Event details', 'Notes'],
   prod='Producer / company name', phone='Phone', email='Email', type='Event type', date='Event date', venue='Venue', city='City',
   hours='Times', hours_s='Guest arrival, ceremony', names='Bride & groom’s / Bar Mitzvah names', notes='Notes', notes_s='Crew, sound, special requests',
   send='Open the event', req='Required', privacy='Details stay with our office and are used only for this event.',
   ok_t='The event is open', ok_s='We received the details. We will get back to you with date confirmation and a quote.', again='Open another event',
   wa='Questions on WhatsApp', fail='Sending failed. Please message us on WhatsApp'),
 'fr': dict(dir='ltr', title='Producteurs · Nouvel événement | Yossi Azulay', office='Bureau de Yossi Azulay · Gestion et réservations',
   form='Nouvel événement pour producteurs', formsub='Chaque événement est ouvert séparément afin que la date soit bien enregistrée. La date vous est réservée 7 jours à partir de l’envoi du devis.',
   sec=['Le producteur', 'L’événement', 'Remarques'],
   prod='Nom du producteur / de la société', phone='Téléphone', email='E-mail', type='Type d’événement', date='Date de l’événement', venue='Salle / lieu', city='Ville',
   hours='Horaires', hours_s='Arrivée des invités, cérémonie', names='Noms des mariés / du Bar Mitzvah', notes='Remarques', notes_s='Équipe, sonorisation, demandes particulières',
   send='Ouvrir l’événement', req='Obligatoire', privacy='Les informations restent chez nous et servent uniquement à cet événement.',
   ok_t='L’événement est ouvert', ok_s='Nous avons bien reçu les détails. Nous revenons vers vous avec la confirmation de la date et un devis.', again='Ouvrir un autre événement',
   wa='Questions sur WhatsApp', fail='Échec de l’envoi. Écrivez-nous sur WhatsApp'),
 'es': dict(dir='ltr', title='Productores · Nuevo evento | Yossi Azulay', office='Oficina de Yossi Azulay · Gestión y reservas',
   form='Nuevo evento para productores', formsub='Cada evento se abre por separado para que la fecha quede bien registrada. La fecha se reserva 7 días desde el envío del presupuesto.',
   sec=['Datos del productor', 'Datos del evento', 'Notas'],
   prod='Nombre del productor / empresa', phone='Teléfono', email='Correo electrónico', type='Tipo de evento', date='Fecha del evento', venue='Salón / lugar', city='Ciudad',
   hours='Horarios', hours_s='Llegada de invitados, ceremonia', names='Nombres de los novios / del Bar Mitzvá', notes='Notas', notes_s='Equipo, sonido, peticiones especiales',
   send='Abrir el evento', req='Obligatorio', privacy='Los datos quedan en nuestra oficina y se usan solo para este evento.',
   ok_t='El evento está abierto', ok_s='Recibimos los datos. Le responderemos con la confirmación de la fecha y un presupuesto.', again='Abrir otro evento',
   wa='Preguntas por WhatsApp', fail='No se pudo enviar. Escríbanos por WhatsApp'),
}

def page(lang):
    t = T[lang]
    chips = ''.join(f'<label><input type="radio" name="etype" value="{k}"{" checked" if k=="wedding" else ""}>{v[lang]}</label>' for k, v in ETYPES)
    R = '<span class="req">*</span>'
    js = json.dumps({'lang': lang, 'ok_t': t['ok_t'], 'ok_s': t['ok_s'], 'again': t['again'], 'wa': t['wa'], 'fail': t['fail'], 'req': t['req'],
                     'labels': {k: t[k] for k in ['prod', 'phone', 'date']}, 'types': {k: v['he'] for k, v in ETYPES}}, ensure_ascii=False)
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
<main class="sheet" style="margin-top:28px"><div class="card" id="card">
 <div class="head"><div><h2>{t["form"]}</h2><p>{t["formsub"]}</p></div></div>
 <form id="f" novalidate>
  <fieldset><legend><span>01</span>{t["sec"][0]}</legend>
   <label><span>{t["prod"]} {R}</span><input name="prod" required autocomplete="organization"></label>
   <div class="two"><label><span>{t["phone"]} {R}</span><input name="phone" type="tel" dir="ltr" required autocomplete="tel"></label>
   <label>{t["email"]}<input name="email" type="email" dir="ltr" autocomplete="email"></label></div>
  </fieldset>
  <fieldset><legend><span>02</span>{t["sec"][1]}</legend>
   <div class="lbl"><span>{t["type"]} {R}</span><div class="chips">{chips}</div></div>
   <div class="two"><label><span>{t["date"]} {R}</span><input name="date" type="date" required></label>
   <label>{t["hours"]}<small>{t["hours_s"]}</small><input name="hours"></label></div>
   <div class="two"><label>{t["venue"]}<input name="venue"></label><label>{t["city"]}<input name="city"></label></div>
   <label>{t["names"]}<input name="names"></label>
  </fieldset>
  <fieldset><legend><span>03</span>{t["sec"][2]}</legend>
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
const card=document.getElementById('card'),formHtml=card.innerHTML;
const toast=m=>{{const t=document.getElementById('toast');t.textContent=m;t.classList.add('on');setTimeout(()=>t.classList.remove('on'),3200)}};
const keep={{}};   // producer details are kept for "open another event"
document.addEventListener('submit',async e=>{{
 if(e.target.id!=='f')return;e.preventDefault();const f=e.target;
 const d=Object.fromEntries(new FormData(f));for(const k in d)d[k]=String(d[k]).trim();
 for(const k of ['prod','phone','date']){{const el=f.elements[k];el.classList.toggle('bad',!d[k]);if(!d[k]){{el.focus();toast(C.req+': '+C.labels[k]);return}}}}
 const btn=f.querySelector('button');btn.disabled=true;
 Object.assign(keep,{{prod:d.prod,phone:d.phone,email:d.email}});
 const lead={{source:'producer',lang:C.lang,producer:d.prod,name:d.prod,phone:d.phone,email:d.email||'',etype:d.etype||'wedding',date:d.date,venue:d.venue||'',city:d.city||'',hours:d.hours||'',names:d.names||'',notes:d.notes||''}};
 const store=addDoc(collection(db,'leads'),Object.assign({{}},lead,{{status:'new',createdAt:serverTimestamp()}})).then(ref=>{{fetch('{ENGINE}',{{method:'POST',headers:{{'Content-Type':'text/plain;charset=utf-8'}},body:JSON.stringify({{lead:ref.id}}),keepalive:true}}).catch(()=>{{}});return ref}});
 const body={{_subject:'פנייה ממפיק: '+d.prod+' · '+d.date,_template:'table',_captcha:'false','מפיק':d.prod,'טלפון':d.phone,'מייל':d.email||'','סוג אירוע':C.types[d.etype]||'','תאריך':d.date,'שעות':d.hours||'','מקום':d.venue||'','עיר':d.city||'','שמות':d.names||'','הערות':d.notes||''}};
 if(d.email)body._replyto=d.email;
 const mail=fetch('https://formsubmit.co/ajax/Yossiazulaysales@gmail.com',{{method:'POST',headers:{{'Content-Type':'application/json',Accept:'application/json'}},body:JSON.stringify(body)}}).then(r=>{{if(!r.ok)throw 0}});
 const rs=await Promise.allSettled([store,mail]);
 if(rs.some(r=>r.status==='fulfilled')){{
  card.innerHTML=`<div class="ok"><div class="seal">✓</div><h2>${{C.ok_t}}</h2><p>${{C.ok_s}}</p><div style="display:flex;gap:14px;flex-wrap:wrap;justify-content:center"><button class="btn-gold cap" type="button" id="again">${{C.again}}</button><a class="cap" style="align-self:center;color:#8a5c2e" href="{WA}" target="_blank" rel="noopener">${{C.wa}}</a></div></div>`;
  document.getElementById('again').onclick=()=>{{card.innerHTML=formHtml;const nf=document.getElementById('f');for(const k in keep)nf.elements[k].value=keep[k]||'';nf.elements.date.focus()}};
  window.scrollTo({{top:0,behavior:'smooth'}});
 }} else {{btn.disabled=false;toast(C.fail);window.open('{WA}','_blank')}}
}});
</script>
</body>
</html>
'''

for lang in T:
    d = root/('producers' if lang == 'he' else f'producers/{lang}')
    d.mkdir(parents=True, exist_ok=True)
    (d/'index.html').write_text(page(lang), encoding='utf-8')
print('built producer form:', ', '.join(T))
