// The shared sentences speak of 'haar'. For a man in the chair (hij: true in his client file) they say 'zijn' and 'hem'. Only for what the salon says about the client, never for what a client says.
const OF = 'haar|hoofd|hoofdhuid|schouders|nek|voorhoofd|gezicht|hals|huid|neus|kin|wang|wangen|oor|oren|oog|ogen|wenkbrauw|wenkbrauwen|wimper|wimpers|hand|handen|vingers|nagel|nagels|krullen|lip|lippen|jukbeenderen|make-up|look|kapsel|wens|eigen|punten|achterhoofd|slaap|slapen';
export const over = (s, who) => (!who?.hij || !s ? s : String(s)
  .replace(/\blaat haar haar\b/g, 'laat hem zijn')
  .replace(new RegExp(`\\b([Hh])aar (${OF})\\b`, 'g'), (m, h, w) => (h === 'H' ? 'Zijn ' : 'zijn ') + w)
  .replace(/\b(om|naast|achter|bij|voor|met|aan|van|laat|geef|help|kies|vraag) haar\b/gi, '$1 hem')
  .replace(/\b(draai) haar om\b/gi, '$1 hem om')
  .replace(/\bZe (vertelt|mag|wil|zit|komt|is)\b/g, 'Hij $1').replace(/\bze (vertelt|zit|komt)\b/g, 'hij $1'));
