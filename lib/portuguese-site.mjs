import themeCopy from '../content/pt/themes.json' with {type:'json'};
import home from '../content/pt/home.json' with {type:'json'};
import art from '../content/pt/art.json' with {type:'json'};
import {ptName,ptHeading} from '../public/frontend/portuguese-symbols.js';
import {portugueseText} from '../public/frontend/pt.js';
import articles from '../content/pt/dictionary.json' with {type:'json'};
import editorial from '../content/pt/editorial.json' with {type:'json'};
import extra from '../content/pt/extra.json' with {type:'json'};
import {createCatalogSite} from './catalog-site.mjs';

const pages={
  '/':['Interpretação de sonhos com IA','Conte seu sonho e descubra como as cenas e emoções podem se relacionar com sua vida. Leia a primeira interpretação completa grátis, sem cadastro.'],
  '/dream-dictionary':['Dicionário dos sonhos de A a Z | 503 símbolos','Descubra o que significa sonhar com cobra, água, dentes e outros símbolos. Compare cenas e emoções em 503 verbetes do dicionário dos sonhos.'],
  '/dream-map':['Mapa dos sonhos','Explore os sonhos compartilhados no mapa mundial. Escolha um país ou região para ler as histórias que as pessoas decidiram publicar.'],
  '/dream-art':['Arte dos sonhos com IA','Explore sonhos ilustrados e as histórias por trás das imagens. Transforme uma cena do seu próprio sonho em uma ilustração com IA.'],
  '/account':['Minha conta'],'/subscription':['Planos e preços'],'/dream-interpretation':['Interpretação do seu sonho'],
  '/privacy-policy':['Política de Privacidade'],'/terms':['Termos de Uso'],'/contact':['Fale conosco'],
  '/dream-emotions/feeling-afraid':['Por que sinto medo nos sonhos?','Em que momento o medo surgiu no seu sonho? Relembre o que aconteceu antes e como você reagiu para entender melhor essa emoção.'],
  '/dream-guides/how-to-interpret-dreams':['Como interpretar sonhos passo a passo','Aprenda a interpretar seus sonhos a partir de uma cena, uma emoção e um detalhe que você pode relacionar ao dia a dia.']
};
const themes={
  'animal-dreams':'O que significa sonhar com animais?','dreams-about-people':'Por que sonhamos com certas pessoas?','water-dreams':'Sonhos com água e suas possíveis interpretações',
  nightmares:'O que significam os pesadelos?','relationship-dreams':'Sonhos com relacionamentos','dreams-about-death':'O que significa sonhar com morte?',
  'travel-dreams':'Sonhar com viagem','house-dreams':'O que a casa representa nos sonhos?','spiritual-dreams':'Sonhos espirituais',
  'recurring-dreams':'Por que tenho sonhos recorrentes?','being-chased':'O que significa sonhar que alguém está me perseguindo?',falling:'Sonhar que está caindo',flying:'Sonhar que está voando',
  'partner-cheating':'Sonhar com traição no relacionamento','talking-to-a-deceased-loved-one':'Sonhar que conversa com alguém que já morreu',
  'snake-bite':'Sonhar com picada de cobra','cant-run':'Sonhar que não consegue correr'
};
const copy={
  ...art,...home,Related:'Veja também',AI:'IA',Bear:'Urso',bear:'urso',Rabbit:'Coelho',Wildfire:'Incêndio florestal',Drowning:'Afogamento',
  Snake:'Cobra',Teeth:'Dentes',Try:'Experimente', 'Try a':'Experimente',
  'Choose an illustration to read the dream, explore its meaning, and find a question to carry into your day.':'Escolha uma ilustração para ler o sonho, explorar seu significado e levar uma pergunta para o seu dia.',
  'Read the train dream example':'Ver exemplo do sonho na estação',
  'Try finishing the sentence “Everything changed when…”':'Complete a frase “Tudo mudou quando…”',
  'Filter this category':'Filtrar nesta categoria','Browse A to Z':'Explorar de A a Z',
  'Try snake, water, or teeth':'Experimente cobra, água ou dentes',
  'Find a country':'Buscar país ou região','Choose a place on the globe or':'Escolha um lugar no globo ou',
  'browse dreams by country':'explore sonhos por país','View all':'Ver tudo','On this page':'Nesta página',
  'Read the dream ↓':'Ler o sonho ↓','Read the dreams ↓':'Ler os sonhos ↓','Explore the scenarios ↓':'Explorar as cenas ↓',
  'Read the story':'Ler a história','Read story':'Ler a história','AI Dream Art Generator':'Arte dos sonhos com IA',
  'Related symbols':'Símbolos relacionados','Dream scenarios':'Cenas de sonhos','Dream interpretation':'Interpretação de sonhos',
  Breadcrumb:'Caminho de navegação','Explore more':'Explore mais',Reflection:'Reflexão'
};
const labels={
  initial:'Símbolos que começam com ',read:'Ler “',quote:'”',artTitle:' · Arte dos sonhos',shared:'Sonho compartilhado',
  overview:'Como interpretar este sonho?',details:'Detalhes que fazem diferença',detail:'Detalhe',meaning:'Possível significado',
  reflection:'Pergunta para refletir',context:'Relações com o dia a dia',scenes:'Seis cenas possíveis',
  focus:'Que detalhe mais chamou sua atenção?',readings:'Relatos de sonhos e interpretações',faq:'Perguntas frequentes',
  related:'Temas relacionados',starts:'Letra ',empty:'Nenhum símbolo encontrado.',page:'Página ',of:' de '
};
export const {copyText:ptCopy,metadata:portugueseMetadata,render:localizePortuguese}=createCatalogSite({
  locale:'pt',themeCopy,pages,themes,copy,art,translate:portugueseText,headingFor:ptHeading,symbolName:ptName,articles,editorial,extra,labels
});
