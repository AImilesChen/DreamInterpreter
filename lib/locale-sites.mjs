import {portugueseMetadata,ptCopy,localizePortuguese} from './portuguese-site.mjs';
import {ptDream} from '../public/frontend/portuguese-symbols.js';
import {frenchMetadata,frCopy,localizeFrench} from './french-site.mjs';
import {frDream} from '../public/frontend/french-symbols.js';
import {japaneseMetadata,jaCopy,localizeJapanese} from './japanese-site.mjs';
import {jaDream} from '../public/frontend/japanese-symbols.js';
import {spanishMetadata,esCopy,localizeSpanish} from './spanish-site.mjs';
import {germanMetadata,deCopy,localizeGerman} from './german-site.mjs';
import {subjects} from '../public/frontend/spanish-symbols.js';
import {deName} from '../public/frontend/german-symbols.js';

export const catalogSites = {
  pt:{metadata:portugueseMetadata,copy:ptCopy,render:localizePortuguese,hint:slug=>'Sonhei '+ptDream(slug)+'…'},
  fr:{metadata:frenchMetadata,copy:frCopy,render:localizeFrench,hint:slug=>'J’ai rêvé '+frDream(slug)+'…'},
  es:{metadata:spanishMetadata,copy:esCopy,render:localizeSpanish,hint:slug=>'Soñé con '+subjects[slug]+'…'},
  ja:{metadata:japaneseMetadata,copy:jaCopy,render:localizeJapanese,hint:slug=>jaDream(slug)+'を見ました。…'},
  de:{metadata:germanMetadata,copy:deCopy,render:localizeGerman,hint:slug=>'In meinem Traum ging es um das Thema „'+deName(slug)+'“ …'},
};
