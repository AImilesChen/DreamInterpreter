import batch from './batch.json' with {type:'json'};
import {chineseSymbols as reviewed} from './symbols.mjs';

// Keep reviewed articles out of machine translation and give them precedence.
export const chineseDictionary = {...reviewed,...batch};
for(const id of Object.keys(reviewed)){
  if(Object.hasOwn(batch,id))throw Error('Duplicate reviewed entry: '+id);
}
