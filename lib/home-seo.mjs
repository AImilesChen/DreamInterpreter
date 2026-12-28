import {origin} from './routes.mjs';
import {localeCodes,localePath,locales} from '../public/frontend/locale.js';
import {homeCopy} from '../content/home-copy.mjs';
import {aboutCopy} from '../content/about.mjs';

export const brand='Dream Interpreter';
export const homeMetadata={title:homeCopy.en.title,description:homeCopy.en.description};
const languages=localeCodes.map(code=>locales[code].lang);
const siteId=origin+'/#website';
const publisherId=origin+'/about#operator';
const appId=origin+'/#interpreter';
const ref=id=>({'@id':id});
const site={'@type':'WebSite','@id':siteId,name:brand,url:origin+'/',inLanguage:languages,publisher:ref(publisherId)};
const publisher={'@type':'Person','@id':publisherId,name:'mileschen',url:origin+'/about'};
const graph=nodes=>JSON.stringify({'@context':'https://schema.org','@graph':nodes}).replaceAll('<','\\u003c');

export function homeSchema(locale='en'){
  const url=origin+localePath('/',locale);
  const {title,description,offer}=homeCopy[locale];
  return graph([site,
    {'@type':'WebPage','@id':url+'#webpage',name:title,description,url,inLanguage:locales[locale].lang,
      isPartOf:ref(siteId),mainEntity:ref(appId),publisher:ref(publisherId)},
    {'@type':'SoftwareApplication','@id':appId,name:brand,alternateName:'AI Dream Interpreter',
      url:origin+'/',operatingSystem:'Web browser',applicationCategory:'LifestyleApplication',
      inLanguage:languages,description,publisher:ref(publisherId),
      offers:{'@type':'Offer',name:offer,price:0,priceCurrency:'USD',url}},
    publisher]);
}

export function aboutSchema(locale){
  const url=origin+localePath('/about',locale);
  const {title,description}=aboutCopy[locale];
  return graph([site,{'@type':'AboutPage','@id':url+'#webpage',name:title,description,url,
    inLanguage:locales[locale].lang,isPartOf:ref(siteId),about:ref(siteId),publisher:ref(publisherId)},publisher]);
}
