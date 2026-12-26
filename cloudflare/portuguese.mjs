// Require evidence specific to Portuguese. Short phrases like “una casa” and “uma casa” differ by one letter.
const distinctive=/^(?:sonhei|sonhava|sonhando|sonhar|sonhos?|pesadelos?|acordei|minhas?|meus?|eu|você|voce|não|nao|mãe|mae|coração|avião|aviões|ônibus|estação|cachorros?|dentes?|caindo|preta|preto|cobras?|trem|chuva|grávida|medo|correndo|estava|tinha|depois|então|numa?|uma|com|muito|alguém|irmã|irmão|perseguiam|fugia|ficava|estou|água|avó|avô|percebi|percebeu|seus?|suas?|talvez|também|até|pode|parece|isso|sente|sentiu|foi|tem|das|dos|pela|pelo|aos|nas|ainda|mesmo|havia|quando|viu|queira|precisa|fez|ficou|faz|poderia|há|lembra|vezes)$/u;
export function inPortuguese(words,score,other){
  const hits=words.filter(w=>distinctive.test(w)).length;
  if(!hits||other>score+hits)return false;
  if(words.some(w=>/^(?:soñé|soñar|soñaba|sueño|rêve|rêvé|dreamt|dreamed|geträumt)$/.test(w))&&other>=score)return false;
  return hits>=2 || score>=2 || (!other && words.length<=5 && words.some(w=>/^(?:sonh\p{L}+|pesadelos?|cobras?|dentes?|cachorros?|avião|trem|estação|grávida|mãe|água|avó|avô|chuva|ônibus|medo|preta|preto|caindo|correndo)$/u.test(w)));
}
export function portugueseReport(text){
  const words=text.toLowerCase().match(/\p{L}+/gu)||[];
  const markers=words.filter(w=>distinctive.test(w)).length;
  return markers>=Math.max(2,words.length*.025);
}
