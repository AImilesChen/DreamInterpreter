import {proofread} from './es-proofread.mjs';
import reviewed from './es-reviewed.json' with {type:'json'};
import station from './es-station.json' with {type:'json'};
import home from '../../content/es/home.json' with {type:'json'};
import fs from 'node:fs';
import {entries} from '../../backend/dictionary.mjs';
import {sourceFor,hash,read,save,work} from './catalog.mjs';
const cache=new URL('es/',work);
const target=new URL('../../content/es/',import.meta.url);
const pending=[];
const preview=process.argv.includes('--partial');
// Keep location and protocol identifiers out of the downloadable interface copy.
function loader(group){
  const file=new URL(group+'.jsonl',cache);
  const dictionary=new Map(fs.readFileSync(file,'utf8').split(/\r?\n/).filter(Boolean).map(line=>JSON.parse(line)));
  function lookup(value,context=group){
    if(Array.isArray(value))return value.map(v=>lookup(v,context));
    if(!value)return value;
    const key=hash(['en','es','hy15-tú-v1',context,value]);
    const es=key==='22d4ba6df83a1d6e44b95b152749c9f5965b5b50d8fc5ed74342b891bb5d76c1'
      ? 'Cuando guardas una reflexión o creas una imagen, se guardan el sueño y su interpretación en tu diario privado. Puedes activar y desactivar el guardado automático de nuevas interpretaciones completas en cualquier momento. Conservamos tus sueños, fechas, títulos, interpretaciones, etiquetas de emociones, favoritos y reflexiones hasta que los elimines. Los resúmenes mensuales privados cotejan palabras con el diccionario sin consultar a una IA externa. Los archivos descargados permanecen en tu dispositivo. Puedes editar o eliminar cada reflexión. Las reflexiones no se envían a servicios de IA ni se incluyen en la galería. Solo tú puedes abrir tu diario en el sitio. El operador puede acceder a los datos almacenados para prestar asistencia o mantener el servicio. Escribir o editar una entrada no la envía a DeepSeek. Si solicitas una interpretación desde el diario, vinculamos el resultado a la entrada. Editarla conserva las interpretaciones anteriores y su texto original. Al eliminarla, se borran el texto y las interpretaciones vinculadas de la base de datos activa. Para aplicar los límites conservamos registros de uso sin el texto de los sueños. Las copias de seguridad siguen los plazos del proveedor de alojamiento.' :dictionary.get(key);
    if(!es&&!/^AD AE AF/.test(value)){pending.push([context,key,value]);return value;}
    if(!es)return value;
    const clean=es.replace(/^Traducción al español:\s*/i,'').replaceAll('**','').replace('判決aste','juzgaste').replaceAll('Dream Map','Mapa de sueños').replaceAll('Dream Art','Arte de los sueños').trim();
    return group==='ui'?clean:proofread(clean,context,value);
  }
  return lookup;
}
for(const group of ['ui','editorial','extra']){
  if(!fs.existsSync(new URL(group+'.jsonl',cache)))continue;
  const lookup=loader(group);
  const pairs=read(new URL(group+'.json',cache)).map(v=>[v,lookup(v)]);
  const data=Object.fromEntries(pairs);
  for(const key of Object.keys(data)){
    if(Object.hasOwn(home,key))data[key]=home[key];
    if(Object.hasOwn(reviewed,key))data[key]=reviewed[key];
  }
  if(group==='ui'){
    for(const key of Object.keys(data))if(/^(?:AD AE |RU CA |IT GB |\(prefers-|Su$|Mo$|Tu$|We$|Th$|Fr$|Sa$|on$|Feature$|MultiLineString$|ArrowDown$|ArrowUp$|Enter$|Escape$|px|translate\(|header a|slot-feedback|active$|gold$|read return|back left|Map\.|Popup\.)/.test(key))delete data[key];
    if(!pending.length||preview)fs.writeFileSync(new URL('../../public/frontend/spanish-copy.js',import.meta.url),'export default '+JSON.stringify(data,null,2)+';\n');
  }else if(!pending.length||preview)save(new URL(group+'.json',target),data);
}
const translate=loader('dictionary'),articles={};
for(const entry of entries){
  const source=sourceFor(entry);
  const item={};
  for(const [key,value] of Object.entries(source))item[key]=key==='links'?value:translate(value,entry.slug);
  articles[entry.slug]=item;
}
Object.assign(articles['railway-station'],station);
articles.spaceship.scenes.push(
  ['La nave vuelve a la Tierra','Después del viaje, ¿qué te alegraba volver a ver? Piensa en algo cotidiano que echas de menos cuando sales de tu rutina.'],
  ['Una señal entre el ruido','Si esperabas una respuesta desde casa, recuerda si la señal te tranquilizó. Quizá te importe más saber que alguien te escucha que recibir instrucciones.'],
  ['Ves tu ciudad desde el espacio','Desde arriba, las calles conocidas se vuelven pequeñas. ¿Hay alguna decisión que puedas ver con más claridad al tomar un poco de distancia?']);
save(new URL('pending.json',cache),pending);
console.log('Pending',pending.length,pending.slice(0,3).map(([k,,v])=>[k,v.slice(0,70)]));
if(!pending.length||preview)save(new URL('dictionary.json',target),articles);
else process.exitCode=1;
