// Editorial search copy for entries whose common query is more specific than the noun.
export const featuredSearch = {
  teeth:{
    zh:['梦见掉牙是什么意思？牙齿松动、碎裂和脱落的区别','梦见牙齿一颗颗掉，或在说话时突然掉牙，担心的可能是不同的事。结合疼痛、旁人的目光和醒来的感受，看看哪些解读更贴近你的近况。'],
    es:['Soñar que se te caen los dientes o se rompen','¿Se te cayó un diente al hablar o se te aflojaron varios a solas? Descubre cómo cambian el significado del sueño el dolor y la mirada de los demás.'],
    de:['Traumdeutung Zähne – wenn Zähne ausfallen oder abbrechen','Ein Zahn wackelt, bricht ab oder fällt beim Sprechen aus. Welche Rolle spielen Schmerzen, die Reaktion anderer und deine Gefühle beim Aufwachen?'],
    pt:['Sonhar com dente caindo, mole ou quebrado','Perder um dente no meio de uma conversa pode ter um sentido diferente de ver vários caírem a sós. Veja como a dor e a reação das pessoas mudam a interpretação.'],
    fr:['Rêver de dents qui tombent, bougent ou se cassent','Une dent tombe en pleine conversation ou plusieurs se détachent sans douleur. Découvrez ce que la présence des autres peut changer dans votre rêve.'],
    ja:['歯が抜ける夢の意味｜一本だけ抜ける、欠ける、痛みがない場合','人前で話しているときに歯が抜ける夢と、一人で抜けた歯を拾い集める夢。痛みや周囲の視線、目覚めたときの気持ちから、その違いを読み解きます。']
  },
  exam:{
    zh:['梦见考试没复习、迟到或答不完，意味着什么？','忘了考试时间、走错考场和复习错科目，焦虑的原因可能各不相同。结合梦里最着急的那一刻，回想最近有什么事让你感到被考验。'],
    es:['Soñar con un examen sin estudiar o llegar tarde','Olvidar la fecha, no encontrar el aula y estudiar otra materia pueden evocar preocupaciones distintas. Compara las escenas con lo que hoy se espera de ti.'],
    de:['Traumdeutung Prüfung – unvorbereitet oder zu spät','Du hast im Traum die Prüfung vergessen oder für das falsche Fach gelernt? Was Zeitdruck und unerwartete Anforderungen mit deinem Alltag verbinden kann.'],
    pt:['Sonhar com prova sem estudar ou chegar atrasado','Esquecer a data, errar a matéria ou não achar a sala pode despertar medos diferentes. Veja o que a prova no sonho lembra sobre as cobranças de hoje.'],
    fr:['Rêver d’un examen sans avoir révisé ou arriver en retard','Vous cherchez la salle ou découvrez que vous avez révisé la mauvaise matière ? Explorez ce que ces rêves évoquent face aux attentes du quotidien.'],
    ja:['試験の夢の意味｜勉強していない、遅刻する、解き終わらない','試験を忘れる夢と、違う科目を勉強していた夢では焦りの理由が違います。卒業後も試験の夢を見るとき、日常のどんな場面と重なるか考えます。']
  },
  'former-partner':{
    zh:['为什么总梦见前任？重逢、争吵和告别的不同含义','分开多年又梦到前任，怀念的也许是熟悉的相处方式。对比重逢、道歉、争吵和告别时的感觉，看看最近有什么事勾起了这段记忆。'],
    es:['¿Por qué sigo soñando con mi ex años después?','Volver a discutir, escuchar una disculpa o despedirte en paz puede despertar emociones distintas. ¿Qué parte de aquella relación reconoces en tu vida actual?'],
    de:['Vom Ex-Partner träumen – Wiedersehen, Streit und Abschied','Warum taucht eine frühere Beziehung nach Jahren wieder im Traum auf? Vergleiche vertraute Gespräche, eine Entschuldigung und den Moment des Abschieds.'],
    pt:['Por que ainda sonho com meu ex ou minha ex?','Um reencontro tranquilo e uma discussão antiga deixam sensações diferentes. Veja o que pode ter trazido uma relação passada de volta aos seus sonhos.'],
    fr:['Pourquoi rêver de son ex des années après la rupture ?','Retrouvailles, dispute ou excuses dans un rêve. Que vous rappelle cette ancienne relation et qu’avez-vous ressenti au réveil ?'],
    ja:['元恋人の夢を何度も見る意味｜再会、けんか、別れの場面','別れて何年もたつのに元恋人が夢に出てくるのはなぜ？ 再会や謝罪、穏やかな別れの場面から、今の生活と昔の記憶のつながりを探ります。']
  }
};

export function entrySearch(locale,slug){
  const copy=featuredSearch[slug]?.[locale];
  return copy && {title:copy[0],description:copy[1]};
}
