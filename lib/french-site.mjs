import themeCopy from '../content/fr/themes.json' with {type:'json'};
import home from '../content/fr/home.json' with {type:'json'};
import art from '../content/fr/art.json' with {type:'json'};
import {frName,frHeading} from '../public/frontend/french-symbols.js';
import {frenchText} from '../public/frontend/fr.js';
import articles from '../content/fr/dictionary.json' with {type:'json'};
import editorial from '../content/fr/editorial.json' with {type:'json'};
import extra from '../content/fr/extra.json' with {type:'json'};
import {createCatalogSite} from './catalog-site.mjs';

const pages={
  '/':['Interprétation des rêves par IA','Racontez votre rêve et découvrez ce que ses images et vos émotions peuvent révéler sur votre quotidien. Première interprétation complète gratuite, sans inscription.'],
  '/dream-dictionary':['Dictionnaire des rêves de A à Z | 503 symboles','Explorez 503 symboles classés de A à Z. Comparez plusieurs scènes et découvrez comment vos émotions et vos souvenirs donnent un sens à votre rêve.'],
  '/dream-map':['Carte des rêves','Découvrez les rêves partagés sur la carte du monde. Choisissez un pays ou une région et lisez les récits que les internautes ont choisi de publier.'],
  '/dream-art':['Art onirique par IA','Découvrez des rêves illustrés et les récits qui les ont inspirés. Créez une image à partir d’une scène de votre propre rêve.'],
  '/account':['Mon compte'],'/subscription':['Tarifs et abonnements'],'/dream-interpretation':['L’interprétation de votre rêve'],
  '/privacy-policy':['Politique de confidentialité'],'/terms':['Conditions d’utilisation'],'/contact':['Nous contacter'],
  '/dream-emotions/feeling-afraid':['Pourquoi a-t-on peur dans ses rêves ?','À quel moment la peur est-elle apparue dans votre rêve ? Retrouvez ce qui l’a déclenchée et examinez votre réaction pour mieux comprendre cette émotion.'],
  '/dream-guides/how-to-interpret-dreams':['Comment interpréter ses rêves ?','Une méthode pas à pas pour interpréter un rêve à partir d’une scène, d’une émotion et d’un détail que vous pouvez rapprocher de votre vie quotidienne.']
};
const themes={
  'animal-dreams':'Rêver d’animaux','dreams-about-people':'Que représentent les personnes dans nos rêves ?','water-dreams':'Rêver d’eau',
  nightmares:'Comment comprendre ses cauchemars ?','relationship-dreams':'Rêves d’amour et de couple','dreams-about-death':'Rêver de la mort',
  'travel-dreams':'Rêver de voyages','house-dreams':'Que représente la maison dans un rêve ?','spiritual-dreams':'Les rêves spirituels',
  'recurring-dreams':'Pourquoi certains rêves reviennent-ils ?','being-chased':'Rêver qu’on vous poursuit',falling:'Rêver de tomber',flying:'Rêver de voler dans les airs',
  'partner-cheating':'Rêver que votre partenaire vous trompe','talking-to-a-deceased-loved-one':'Rêver de parler à un proche décédé',
  'snake-bite':'Rêver de se faire mordre par un serpent','cant-run':'Rêver de ne pas réussir à courir'
};
const copy={
  ...art,...home,Related:'À découvrir aussi',AI:'IA',Bear:'Ours',bear:'ours',Rabbit:'Lapin',Wildfire:'Feu de forêt',Drowning:'Noyade',
  Snake:'Serpent',Teeth:'Dents',Try:'Essayez', 'Try a':'Essayez',
  'Choose an illustration to read the dream, explore its meaning, and find a question to carry into your day.':'Choisissez une illustration pour lire le rêve, explorer sa signification et trouver une question à garder en tête aujourd’hui.',
  'Open your private dream journal and revisit saved readings.':'Ouvrez votre journal privé pour relire les interprétations enregistrées.',
  'Read the train dream example':'Lire l’exemple du rêve à la gare',
  'Try finishing the sentence “Everything changed when…”':'Complétez la phrase « Tout a changé quand… »',
  'Filter this category':'Filtrer cette catégorie','Browse A to Z':'De A à Z',
  'I dreamed I was waiting for a train, but the platform kept changing…':'J’attendais un train et le numéro du quai changeait sans cesse…',
  'Explore what your dream might mean, from its symbols to how it felt.':'Que révèle votre rêve ? Explorez les liens entre ses images, vos émotions et votre quotidien.',
  'Try snake, water, or teeth':'Par exemple : serpent, eau, dents',
  'Find a country':'Rechercher un pays ou une région','Choose a place on the globe or':'Choisissez un lieu sur le globe ou',
  'browse dreams by country':'explorez les rêves par pays','View all':'Tout voir','On this page':'Sur cette page',
  'Turn last night’s dream into a picture. Describe what you remember, explore its possible meaning and see the scene come to life.':'Donnez vie à votre rêve. Racontez ce dont vous vous souvenez, explorez sa signification et voyez la scène prendre forme.',
  'Read the dream ↓':'Lire le rêve ↓','Read the dreams ↓':'Lire les rêves ↓','Explore the scenarios ↓':'Explorer les scènes ↓',
  'Read the story':'Lire le récit','Read story':'Lire le récit','AI Dream Art Generator':'Art onirique par IA',
  'Related symbols':'Symboles associés','Dream scenarios':'Scènes de rêve','Dream interpretation':'Interprétation des rêves',
  Breadcrumb:'Fil d’Ariane','Explore more':'Pour aller plus loin',Reflection:'Piste de réflexion'
};
const labels={
  initial:'Symboles commençant par ',read:'Lire « ',quote:' »',artTitle:' · Art onirique',shared:'Rêve partagé',
  overview:'Comment interpréter ce rêve ?',details:'Les détails à retenir',detail:'Détail',meaning:'Sens possible',
  reflection:'Question à se poser',context:'Les liens avec votre quotidien',scenes:'Six scènes possibles',
  focus:'Quel détail vous a le plus marqué ?',readings:'Récits de rêves et interprétations',faq:'Questions fréquentes',
  related:'Thèmes associés',starts:'Lettre ',empty:'Aucun symbole pour cette sélection.',page:'Page ',of:' sur '
};
export const {copyText:frCopy,metadata:frenchMetadata,render:localizeFrench}=createCatalogSite({
  locale:'fr',themeCopy,pages,themes,copy,art,translate:frenchText,headingFor:frHeading,symbolName:frName,articles,editorial,extra,labels
});
