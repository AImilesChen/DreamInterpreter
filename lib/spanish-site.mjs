import home from '../content/es/home.json' with {type:'json'};
import art from '../content/es/art.json' with {type:'json'};
import {esName,esHeading} from '../public/frontend/spanish-symbols.js';
import {spanishText} from '../public/frontend/es.js';
import articles from '../content/es/dictionary.json' with {type:'json'};
import editorial from '../content/es/editorial.json' with {type:'json'};
import extra from '../content/es/extra.json' with {type:'json'};

import {createCatalogSite} from './catalog-site.mjs';
const pages={
  '/':['Intérprete de sueños con IA','Escribe tu sueño y descubre cómo podrían relacionarse sus detalles y emociones con tu vida. Tu primera interpretación completa es gratis, sin iniciar sesión.'],
  '/dream-dictionary':['Diccionario de sueños','Busca el significado de tus sueños por símbolo, emoción o situación. Compara escenas y encuentra pistas para relacionarlas con tu vida.'],
  '/dream-map':['Mapa de sueños','Explora los sueños que otras personas han compartido en el mapa. Elige un país o una región para leer sus historias y descubrir temas en común.'],
  '/dream-art':['Arte de los sueños con IA','Explora imágenes inspiradas en sueños, lee las historias que hay detrás y descubre cómo crear una imagen a partir de tu propio sueño.'],
  '/account':['Mi cuenta'],'/subscription':['Planes y suscripciones'],'/dream-interpretation':['Interpretación del sueño'],
  '/privacy-policy':['Política de privacidad'],'/terms':['Términos del servicio'],'/contact':['Contacto'],
  '/dream-emotions/feeling-afraid':['Sentir miedo en un sueño','¿Cuándo empezó el miedo y qué hiciste después? Explora cómo cambia la interpretación según lo que te asustó y cómo reaccionaste.'],
  '/dream-guides/how-to-interpret-dreams':['Cómo interpretar tus sueños','Aprende a identificar una escena, una emoción y un detalle que te importen para entender tu sueño en el contexto de tu vida cotidiana.']
};
const themes={
  'animal-dreams':'Soñar con animales','dreams-about-people':'Soñar con personas','water-dreams':'Sueños con agua',
  nightmares:'Qué significan las pesadillas','relationship-dreams':'Sueños sobre relaciones','dreams-about-death':'Soñar con la muerte',
  'travel-dreams':'Soñar con viajes','house-dreams':'Sueños con casas','spiritual-dreams':'Sueños espirituales',
  'recurring-dreams':'Sueños recurrentes','being-chased':'Soñar que te persiguen',falling:'Soñar que te caes',flying:'Soñar que vuelas',
  'partner-cheating':'Soñar que tu pareja te engaña','talking-to-a-deceased-loved-one':'Soñar que hablas con un ser querido fallecido',
  'snake-bite':'Soñar que te muerde una serpiente','cant-run':'Soñar que no puedes correr',
};
const copy={
  ...art, ...home,
  'Related':'Relacionado','In':'En','In a':'En un','Were you watching a':'¿Observabas un',
  'The':'El','At a':'En un','An':'Un','Each visit to the':'Cada visita a','A name to look up':'Un nombre que buscar',
  'Notice':'Fíjate en','sometimes reveals more than the weather.':'a veces revela algo más que el tiempo que hacía.',
  'AI':'IA','Bear':'Oso','bear':'oso','Rabbit':'Conejo','Wildfire':'Incendio forestal','Drowning':'Ahogarse',
  Snake:'Serpiente',Teeth:'Dientes',Try:'Prueba','Try a':'Prueba con',
  'Choose an illustration to read the dream, explore its meaning, and find a question to carry into your day.':'Elige una imagen para leer el sueño y descubrir qué podría significar para ti.',
  'Open your private dream journal and revisit saved readings.':'Abre tu diario privado y vuelve a leer las interpretaciones guardadas.',
  'Read the train dream example':'Leer el ejemplo de la estación de tren',
  'Surreal':'Surrealista','Try finishing the sentence “Everything changed when…”':'Prueba a completar la frase «Todo cambió cuando…»',
  'Filter this category':'Filtrar por categoría','Browse A to Z':'Explorar de la A a la Z',
  'I dreamed I was waiting for a train, but the platform kept changing…':'Soñé que esperaba un tren, pero el andén cambiaba una y otra vez…',
  'Explore what your dream might mean, from its symbols to how it felt.':'Explora lo que puede significar tu sueño a partir de lo que viste y sentiste.',
  'Try snake, water, or teeth':'Prueba con serpientes, agua o dientes',
  'Find a country':'Buscar país o región','Choose a place on the globe or':'Elige un lugar en el globo o',
  'browse dreams by country':'explora los sueños por país','View all':'Ver todo','On this page':'En esta página',
  'Turn last night’s dream into a picture. Describe what you remember, explore its possible meaning and see the scene come to life.':'Convierte tu sueño en una imagen. Describe lo que recuerdas, explora lo que podría significar y mira cómo cobra vida la escena.',
  'Read the dream ↓':'Leer el sueño ↓','Read the dreams ↓':'Leer los sueños ↓','Explore the scenarios ↓':'Ver escenas ↓',
  'Read the story':'Leer la historia','Read story':'Leer historia','AI Dream Art Generator':'Arte de los sueños con IA',
  'Related symbols':'Símbolos relacionados','Dream scenarios':'Escenas del sueño','Dream interpretation':'Interpretación del sueño',
  'Breadcrumb':'Ruta de navegación','Explore more':'Explorar más','Reflection':'Para reflexionar',
};
const labels={
  "initial": "Ver símbolos que empiezan por ",
  "read": "Leer «",
  "quote": "»",
  "artTitle": " · Arte de los sueños",
  "shared": "Sueño compartido",
  "overview": "Cómo interpretar este sueño",
  "details": "Detalles que cambian la interpretación",
  "detail": "Detalle",
  "meaning": "Posible significado",
  "reflection": "Para reflexionar",
  "context": "Cómo se relaciona con tu vida",
  "scenes": "Seis escenas frecuentes",
  "focus": "¿Qué momento recuerdas mejor?",
  "readings": "Sueños y sus interpretaciones",
  "faq": "Preguntas frecuentes",
  "related": "Lecturas relacionadas",
  "starts": "Empieza por ",
  "empty": "No hay símbolos para este filtro.",
  "page": "Página ",
  "of": " de "
};

export const {copyText:esCopy,metadata:spanishMetadata,render:localizeSpanish}=createCatalogSite({
  locale:'es',pages,themes,copy,art,translate:spanishText,headingFor:esHeading,symbolName:esName,articles,editorial,extra,labels
});
