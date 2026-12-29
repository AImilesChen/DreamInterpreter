// Shared by the editor and the Worker. Return UTF-16 offsets for selection,
// never include the matched private text in an API error.
const email=/[a-z\d.!#$%&'*+/=?^_{}|~-]{1,64}@(?:[a-z\d-]{1,63}\.){1,8}[a-z]{2,63}(?![a-z\d-])/iu;
const rules=[
  email,
  /(?:https?:\/\/|www\.)[^\s<>"，。！？]+|\b[a-z\d-]+\.(?:com|org|net|io|xyz|online)\b/i,
  /\b\d{1,6} +(?:(?!(?:on|in|the|by|a|at|down|to|of|across|along|from|near) )[a-z][a-z.'-]{0,32} +){1,4}(?:street|avenue|road|boulevard|lane|drive|st|ave|rd|blvd|ln|dr)\b/i,
  /(?:微信号?|wechat) *[:：] *[a-z][a-z\d_-]{5,19}\b/i
];
const phoneLabel=/(?:\b(?:tel|telephone|phone|mobile|call me|contact me|contact me at|telefon|handy|téléphone|tél|appelle-moi|teléfono|celular|telefone|whatsapp)|电话|手机|電話|携帯)[ .:：-]*(?:is |at |是)?$/iu;

function matchContact(text){
  let first,kind;
  for(const rule of rules){
    const hit=rule.exec(text);
    if(hit&&(!first||hit.index<first.index)){
      first=hit;
      kind=rule===email?'email':'other';
    }
  }
  // Keep lines separate. A time, calendar date or ticket number alone
  // shouldn't turn an ordinary sentence into a phone number.
  for(const hit of text.matchAll(/(?<!\d)(?:\+ *)?\(?(?:\d[ ().-]{0,4}){6,14}\d(?!\d)/g)){
    if(first&&first.index<=hit.index)break;
    const value=hit[0],digits=value.replace(/\D/g,'');
    if(/^(?:\d{4}[ .-]\d{1,2}[ .-]\d{1,2}|\d{1,2}[ .-]\d{1,2}[ .-]\d{4})$/.test(value))continue;
    if(digits.length>=10||value.startsWith('+')||/^\d{4}[ -]\d{4}$/.test(value)||/^\d{3}-\d{4}$/.test(value)||
      phoneLabel.test(text.slice(Math.max(0,hit.index-36),hit.index))){
      first=hit;
      kind='phone';
      break;
    }
  }
  return first && {start:first.index,end:first.index+first[0].length,kind};
}

export function findContact(source){
  if(!source)return null;
  // Retain the original range even for full-width text or invisible separators.
  const text=source.normalize('NFKC').replace(/[\u200b-\u200f\u202a-\u202e\ufeff]/gu,'');
  const hit=matchContact(text);
  if(!hit)return null;
  const {start,end,kind}=hit;
  if(source===text)return hit;
  // Map only the two boundaries, including combining characters and emoji.
  let offset=0,from;
  for(const {segment,index} of new Intl.Segmenter().segment(source)){
    const length=segment.normalize('NFKC').replace(/[\u200b-\u200f\u202a-\u202e\ufeff]/gu,'').length;
    offset+=length;
    if(from===undefined&&offset>start)from=index;
    if(offset>=end)return {start:from,end:index+segment.length,kind};
  }
  return hit;
}
