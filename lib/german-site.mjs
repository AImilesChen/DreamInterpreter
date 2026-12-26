import themeCopy from '../content/de/themes.json' with {type:'json'};
import home from '../content/de/home.json' with {type:'json'};
import art from '../content/de/art.json' with {type:'json'};
import {deName,deHeading} from '../public/frontend/german-symbols.js';
import {germanText} from '../public/frontend/de.js';
import articles from '../content/de/dictionary.json' with {type:'json'};
import editorial from '../content/de/editorial.json' with {type:'json'};
import extra from '../content/de/extra.json' with {type:'json'};

import {createCatalogSite} from './catalog-site.mjs';
const pages={
  '/':['KI-Traumdeutung','Was bedeutet dein Traum? Beschreibe, was du erlebt und gefühlt hast. Deine erste vollständige Traumdeutung ist kostenlos und ohne Anmeldung möglich.'],
  '/dream-dictionary':['Traumlexikon – 503 Traumsymbole von A bis Z','Finde dein Traumsymbol im Lexikon. Vergleiche typische Szenen und entdecke, wie deine Gefühle und Erfahrungen die Bedeutung verändern können.'],
  '/dream-map':['Traumkarte','Entdecke öffentlich geteilte Träume auf der Weltkarte. Wähle ein Land oder eine Region und lies die Geschichten hinter den Träumen.'],
  '/dream-art':['KI-Traumbilder','Entdecke Traumkunst und die Geschichten hinter den Bildern. Erfahre, wie du mit KI eine Szene aus deinem eigenen Traum als Bild festhalten kannst.'],
  '/account':['Mein Konto'],'/subscription':['Tarife und Abonnements'],'/dream-interpretation':['Deine Traumdeutung'],
  '/privacy-policy':['Datenschutzerklärung'],'/terms':['Nutzungsbedingungen'],'/contact':['Kontakt'],
  '/dream-emotions/feeling-afraid':['Angst im Traum','Wann hat die Angst eingesetzt und wie hast du reagiert? Entdecke, welche Rolle der Auslöser und der Verlauf deines Traums für die Deutung spielen.'],
  '/dream-guides/how-to-interpret-dreams':['Träume deuten – Schritt für Schritt','So findest du eine wichtige Szene, ein Gefühl und ein konkretes Detail, um deinen Traum mit deinem Alltag in Verbindung zu bringen.']
};
const themes={
  'animal-dreams':'Tiere im Traum','dreams-about-people':'Menschen im Traum','water-dreams':'Von Wasser träumen',
  nightmares:'Was bedeuten Albträume?','relationship-dreams':'Träume über Beziehungen','dreams-about-death':'Vom Tod träumen',
  'travel-dreams':'Reisen im Traum','house-dreams':'Von Häusern träumen','spiritual-dreams':'Spirituelle Träume',
  'recurring-dreams':'Wiederkehrende Träume','being-chased':'Im Traum verfolgt werden',falling:'Im Traum fallen',flying:'Im Traum fliegen',
  'partner-cheating':'Vom Fremdgehen des Partners träumen','talking-to-a-deceased-loved-one':'Im Traum mit einem verstorbenen Menschen sprechen',
  'snake-bite':'Schlangenbiss im Traum','cant-run':'Im Traum nicht weglaufen können',
};
const copy={
  ...art,...home,
  Related:'Verwandte Themen',AI:'KI',Bear:'Bär',bear:'Bär',Rabbit:'Kaninchen',Wildfire:'Waldbrand',Drowning:'Ertrinken',
  Snake:'Schlange',Teeth:'Zähne',Try:'Versuch es mit', 'Try a':'Versuch es mit',
  'Choose an illustration to read the dream, explore its meaning, and find a question to carry into your day.':'Wähle ein Bild und entdecke den Traum dahinter, seine mögliche Bedeutung und eine Frage für deinen Alltag.',
  'Open your private dream journal and revisit saved readings.':'Öffne dein privates Traumtagebuch und lies deine gespeicherten Deutungen.',
  'Read the train dream example':'Beispiel am Bahnhof lesen',
  'Try finishing the sentence “Everything changed when…”':'Vervollständige den Satz „Alles änderte sich, als …“',
  'Filter this category':'Kategorie filtern','Browse A to Z':'Von A bis Z',
  'I dreamed I was waiting for a train, but the platform kept changing…':'Ich träumte, ich wartete auf einen Zug, aber das Gleis änderte sich ständig …',
  'Explore what your dream might mean, from its symbols to how it felt.':'Was könnte dein Traum bedeuten? Entdecke, wie Bilder und Gefühle mit deinem Alltag zusammenhängen.',
  'Try snake, water, or teeth':'Zum Beispiel Schlange, Wasser oder Zähne',
  'Find a country':'Land oder Region suchen','Choose a place on the globe or':'Wähle einen Ort auf dem Globus oder',
  'browse dreams by country':'entdecke Träume nach Ländern','View all':'Alle ansehen','On this page':'Auf dieser Seite',
  'Turn last night’s dream into a picture. Describe what you remember, explore its possible meaning and see the scene come to life.':'Mach aus deinem Traum ein Bild. Beschreibe, woran du dich erinnerst, erkunde mögliche Bedeutungen und sieh zu, wie die Szene lebendig wird.',
  'Read the dream ↓':'Traum lesen ↓','Read the dreams ↓':'Träume lesen ↓','Explore the scenarios ↓':'Szenen ansehen ↓',
  'Read the story':'Geschichte lesen','Read story':'Geschichte lesen','AI Dream Art Generator':'KI-Traumbilder',
  'Related symbols':'Verwandte Symbole','Dream scenarios':'Traumszenen','Dream interpretation':'Traumdeutung',
  Breadcrumb:'Brotkrumennavigation','Explore more':'Mehr entdecken',Reflection:'Zum Nachdenken',
};
const labels={
  "initial": "Symbole mit dem Anfangsbuchstaben ",
  "read": "„",
  "quote": "“ lesen",
  "artTitle": " · Traumkunst",
  "shared": "Geteilter Traum",
  "overview": "Wie du diesen Traum deuten kannst",
  "details": "Auf diese Details kommt es an",
  "detail": "Detail",
  "meaning": "Mögliche Bedeutung",
  "reflection": "Zum Nachdenken",
  "context": "Was der Traum mit deinem Alltag zu tun haben könnte",
  "scenes": "Sechs typische Traumszenen",
  "focus": "Woran erinnerst du dich besonders gut?",
  "readings": "Träume und ihre Deutungen",
  "faq": "Häufige Fragen",
  "related": "Verwandte Themen",
  "starts": "Anfangsbuchstabe ",
  "empty": "Keine Symbole für diese Auswahl.",
  "page": "Seite ",
  "of": " von "
};

export const {copyText:deCopy,metadata:germanMetadata,render:localizeGerman}=createCatalogSite({
  locale:'de',themeCopy,pages,themes,copy,art,translate:germanText,headingFor:deHeading,symbolName:deName,articles,editorial,extra,labels
});
