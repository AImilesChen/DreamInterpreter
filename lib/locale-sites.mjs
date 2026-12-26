import {spanishMetadata,esCopy,localizeSpanish} from './spanish-site.mjs';
import {germanMetadata,deCopy,localizeGerman} from './german-site.mjs';
import {subjects} from '../public/frontend/spanish-symbols.js';
import {deName} from '../public/frontend/german-symbols.js';

export const catalogSites = {
  es:{metadata:spanishMetadata,copy:esCopy,render:localizeSpanish,hint:slug=>'Soñé con '+subjects[slug]+'…'},
  de:{metadata:germanMetadata,copy:deCopy,render:localizeGerman,hint:slug=>'In meinem Traum ging es um das Thema „'+deName(slug)+'“ …'},
};
