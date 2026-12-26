// Only applied to the site's editorial sources during offline compilation.
// Never apply lexical replacements to a user's dream or saved reading.
const instructions={
  Considere:'Considera',Piense:'Piensa',Observe:'Observa',Compare:'Compara',Elija:'Elige',
  Elije:'Elige',Miren:'Mira',Mire:'Mira',Consulte:'Consulta',Indique:'Indica',Verifique:'Verifica',
  Identifique:'Identifica',Escriba:'Escribe',Anote:'Anota',Decida:'Decide',Nome:'Nombra',
  Compruebe:'Comprueba',Recuerde:'Recuerda',Busque:'Busca',Pregunte:'Pregunta',Pregúntele:'Pregúntale',
  Pregúntese:'Pregúntate',Haga:'Haz',Intente:'Intenta',Encuentre:'Encuentra',Deje:'Deja',Enumere:'Enumera',
  Explique:'Explica',Noten:'Observa',Denle:'Dale',Recuerden:'Recuerda',Pídale:'Pídele',Trate:'Trata',
  Tenga:'Ten',Asegúrese:'Asegúrate',Dibuje:'Dibuja',Imagínese:'Imagínate',Imagínense:'Imagínate',
  Busquen:'Busca',Describa:'Describe',Revise:'Revisa',Imagine:'Imagina',Comience:'Empieza',
  Inténtelo:'Inténtalo',Escuche:'Escucha',Seleccione:'Selecciona',Reflexione:'Reflexiona',
  Averigüe:'Averigua',Preste:'Presta',Tome:'Toma',Distinga:'Distingue',Reconozca:'Reconoce',
  Fíjese:'Fíjate',Nómbrelo:'Nómbralo',Hable:'Habla',Vea:'Mira',
  Describan:'Describe',Lea:'Lee',Compárelo:'Compáralo',Vuelva:'Vuelve',
  Pregúntense:'Pregúntate',Fíjate:'Fíjate',Diga:'Di',Note:'Observa',Separe:'Separa',
};
const start=/(^|[.?!] )(\p{Lu}\p{Ll}+)(?= )/gu;
const words={
  'una verdadera compromiso':'un compromiso real','la mapa':'el mapa','una mapa':'un mapa',
  'el cuenta':'la cuenta','Un mariposas':'Una mariposa','Un mariposa':'Una mariposa',
  'repentamente':'repentinamente',
  'en su vida diaria':'en tu vida diaria','en su vida cotidiana':'en tu vida cotidiana',
  'para usted':'para ti','a usted':'a ti','de usted':'de ti','con usted':'contigo',
  'entre ustedes y':'entre tú y',
  'usted puede':'puedes','usted tiene':'tienes','usted está':'estás','usted se siente':'te sientes',
  'que usted eligió':'que elegiste','que usted eligiera':'que eligieras',
  'que usted conoce':'que conoces','que usted desea':'que deseas','que usted quiere':'que quieres'
};
const phrases=new RegExp('(?<!\\p{L})('+Object.keys(words).sort((a,b)=>b.length-a.length).join('|')+')(?!\\p{L})','gu');
export function proofread(es,context,source){
  let text=es.replace(start,(match,prefix,word)=>prefix+(Object.hasOwn(instructions,word)?instructions[word]:word))
    .replace(phrases,match=>words[match]);
  if(context==='train'||/train|railway|station|platform number/i.test(source)&&context==='editorial'){
    text=text.replaceAll('de la plataforma','del andén').replace(/\ba la plataforma/g,'al andén')
      .replaceAll('una plataforma ferroviaria','un andén').replaceAll('Una antigua plataforma ferroviaria','Un antiguo andén')
      .replaceAll('una plataforma tranquila','un andén tranquilo').replaceAll('una plataforma y','un andén y').replaceAll('la plataforma','el andén')
      .replaceAll('La plataforma','El andén').replaceAll('de plataforma','de andén').replaceAll('su plataforma','su andén')
      .replaceAll('andén adecuada','andén adecuado').replaceAll('andén equivocada','andén equivocado');
  }
  return text;
}
