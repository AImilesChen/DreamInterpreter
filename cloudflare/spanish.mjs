// Match the narrative, never the URL. A single "me" occurs in both languages.
export function inSpanish(value){
  const words=value.toLowerCase().match(/\p{L}+/gu)||[];
  let es=0,en=0;
  for(const word of words){
    if(/^(soñé|soñe|soñaba|soñando|sueño|soñar|desperté|desperte|tenía|sentía|perseguía|estaba|había|llovía|corría|podía|veía)$/.test(word))es+=2;
    else if(/^(que|de|del|las?|los?|el|una?|unos|mis?|él|ella|al|por|para|era|en|con|y|se|pero|yo|hacia|habia|casa|dientes|caian|vi|sin|cuando|muy|me|miedo|algo|agua|entre|mientras|como|mi|perro|gato)$/.test(word))es++;
    else if(/^(i|my|dreamed|dreamt|the|was|in|with|and|when|then|an|we|felt|it|you|your|of|at|to|that|from|is|had|saw)$/.test(word))en++;
  }
  return es>=2 && es>en;
}
export function spanishReport(text){
  const words=text.toLowerCase().match(/\p{L}+/gu)||[];
  const markers=words.filter(w=>/^(tu|tus|tú|te|quizá|puede|podría|tal|una?|es|que|de|del|para|por|hay|como|la|las|el|los|en|y|con|si|sin|estás|sueño)$/.test(w)).length;
  return !/\p{Script=Han}/u.test(text) && markers>=Math.max(1,words.length/14);
}
