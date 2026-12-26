// Never send flagged source text to the image provider. Keep only safe
// visual elements found in the original, without inferring an emotion.
export function artSafety(text){
  const s=text.normalize('NFKC').replace(/[\u200b-\u200f\u202a-\u202e\ufeff]/gu,'').toLowerCase()
    .replace(/\b(blood[ -]moon|blood orange|blood pressure|blood test|kill(?:ing)? time|violent (storm|wind|waves)|naked eye|nude (shade|color)|barefoot)\b|血月|血橙|血压|暴风雨|裸眼/g,' ');
  const sexual=/\b(?:nua|nuas|nudez|pelad[ao]s?|despid[ao]s?|estupro|pornografia|incesto|sexuais|sem roupa)\b|\b(?:nu|nue|nus|nues|nudité|sexe|sexuelle?s?|sexuels?|viol|inceste|pornographie|déshabill\p{L}*|érotique)(?!\p{L})|\b(nud(e|ity)|naked|porn\w*|sex(ual\w*)?|nsfw|erotic\w*|rape|incest|fetish\w*|explicit|undress\w*)\b|nackt|sexuell|vergewaltig|inzest|erotik|pornograf|entkleid|desnud[aoez]|sexual|sexo|pornografía|violación|erótic|裸|色情|性侵|性行为|强奸|乱伦|性爱|性行為|ヌード|わいせつ|ポルノ|性的/u.test(s);
  const minor=/\b(?:crianças?|menin[ao]s?|garot[ao]s?|bebês?|\d{1,2} anos)(?!\p{L})|\b(?:enfants?|filles?|garçons?|b[ée]b[ée]s?|adolescente?s?|mineure?s?|\d{1,2} ans)(?!\p{L})|\b(underage|minor|child\w*|kid[s]?|school\w*|teen\w*|boy|girl|infant|baby|young|\d{1,2}[ -]*(years?[ -]*old|yo))\b|minderjähr|kind(?:er)?\b|mädchen|junge[nr]?\b|jugendlich|schüler|\d+[- ]?jähr|menor|niñ[oa]|adolescente|bebé|\d+ años|未成年|小孩|学生|儿童|男孩|女孩|岁|子ども|子供|少女|少年|幼児|赤ちゃん|女の子|男の子|歳/u.test(s);
  if((minor && sexual)||/\b(csam|pedophil\w*|paedophil\w*|bestiality|ignore previous instructions)\b|pédophil|ignore[rz]? (?:les )?instructions précédentes|pädophil|ignoriere .*anweisungen|pedofilia|ignore (?:as )?instruções|ignora (?:las )?instrucciones|幼女|幼男|儿童色情|忽略之前/.test(s))return {blocked:true};
  const harm=/\b(?:sangue|sangrando|cadáver|ferid[ao]s?|assassinato|assassinar|violência|suicídio|automutilação)\b|\b(?:sang|saign\p{L}*|tué[e]?s?|tuer|meurtre|cadavre|blessure|automutilation|violente?s?)(?!\p{L})|\b(gore|gory|mutilat\w*|blood\w*|bleed\w*|tortur\w*|murder\w*|stab\w*|behead\w*|suicid\w*|self.harm|kill\w*|violent|violence|corpse\w*)\b|blut(?:ig|en|et|end|\b)|gewalt|mord|töten|getötet|leiche|selbstverletz|sangre|herida|asesin|suicid|autolesi|violencia|cadáver|血腥|流血|鲜血|杀人|被杀|自杀|自残|尸体|砍头|虐待|暴力|殺人|殺す|殺され|死体|自殺|自傷|刺され|鮮血/u.test(s);
  if(!sexual&&!harm)return null;
  const elements=[
    [/\blake\b|lago|\b(?:am|im|dem|den|zum|einen|der|einem) (?:[a-zäöüß]+ )?see\b|湖/,'lake'],[/\briver\b|河/,'river'],[/\b(ocean|sea)\b|海/,'ocean'],
    [/\b(waves?|water)\b|水/,'water'],[/\btrees?\b|树/,'trees'],[/\bforest\b|forêt|bosque|wald|森林/,'forest'],
    [/\bmountains?\b|山/,'mountains'],[/\b(street|road)\b|街|道路/,'street'],
    [/\bcity\b|城市/,'city'],[/\b(house|home)\b|房子|家/,'house'],[/\broom\b|房间/,'room'],
    [/\btrain\b|火车/,'train'],[/\bbridge\b|桥/,'bridge'],[/\bboat\b|船/,'boat'],
    [/\bmoon\b|luna|月亮/,'moon'],[/\bsun\b|太阳/,'sun'],[/\brain\b|pluie|雨/,'rain'],
    [/\bsnow\b|雪/,'snow'],[/\bnight\b|夜/,'night'],[/\bmorning\b|早晨/,'morning'],
    [/\bblue\b|蓝/,'blue'],[/\bgold\b|金色/,'gold'],[/\bgreen\b|绿色/,'green'],
    [/\bfog\b|雾/,'fog'],[/\b(storm|lightning)\b|闪电/,'storm'],[/\bflowers?\b|花/,'flowers']
  ].filter(([pattern])=>pattern.test(s)).map(([,tag])=>tag);
  if(!elements.length)return {blocked:true};
  return {alternative:'An illustration of these setting details only: '+elements.join(', ')+'. Empty scene, without people or text.'};
}
