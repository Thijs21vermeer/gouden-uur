// The appointment book: one line per client, with her portrait. On the start screen and after an appointment.
import { t } from './text.js';
import { portraitArt } from './icons.js';

const el = (tag, cls, html) => { const e = document.createElement(tag); if (cls) e.className = cls; if (html != null) e.innerHTML = html; return e; };
const own = (c, k) => c.text?.nl?.[k];
// chairs: { id: { at, step, free } } who was not finished yet: she goes on where she was, and only a second click on "Opnieuw" throws her hair away.
// list: clients.  visits: { id: canvas with the photo afterwards } from this session.  now: who is in the chair.  pick(client, fresh).  back(): optional way back
export function bookPage({ list, visits = {}, chairs = {}, now = null, title, pick, back }) {
  const page = el('section', 'book'), head = el('header', '', `<h2>${title || t('book.title')}</h2>${title ? '' : `<p>${t('book.sub')}</p>`}`), ol = el('ol'); page.append(head, ol);
  for (const c of list) {
    const b = el('button', 'visit'), pic = el('span', 'face'), shot = visits[c.id]; b.type = 'button'; if (shot) { const k = el('canvas'); k.width = shot.width; k.height = shot.height; k.getContext('2d').drawImage(shot, 0, 0); pic.append(k); } else if (c.portrait) { const i = new Image(); i.alt = ''; i.onerror = () => { pic.innerHTML = portraitArt(c.look); }; i.src = c.portrait; pic.append(i); } else pic.innerHTML = portraitArt(c.look);
    const sits = chairs[c.id], line = own(c, 'line') || c.job, where = sits && (sits.free ? t('book.sitsFree') : t('book.sits', { n: sits.step + 1, step: own(c, 'steps')?.[sits.at] || t('steps.' + sits.at) })), text = el('span', '', where || line), who = el('span', 'who', `<b>${c.full}</b>`); who.append(text); b.append(el('time', '', c.time), pic, who);
    if (!sits && (shot || c.id === now)) b.append(el('em', '', t(c.id === now ? 'book.again' : 'book.been'))); b.onclick = () => pick(c, false); const li = el('li', sits ? 'sits' : ''); li.append(b);
    if (sits) { const f = el('button', 'plain', t('book.fresh')); f.type = 'button'; f.onclick = () => { if (f.dataset.sure) return pick(c, true); f.dataset.sure = 1; f.textContent = t('book.yes'); text.textContent = t('book.sure'); }; li.append(f); } ol.append(li);
  }
  if (back) { const b = el('button', 'plain', t('book.back')); b.type = 'button'; b.onclick = back; page.append(b); } return page;
}
