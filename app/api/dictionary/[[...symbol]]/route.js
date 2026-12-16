import {dictionaryAPI} from '../../../../backend/dictionary.mjs';

export const dynamic='force-dynamic';
export function GET(request){return dictionaryAPI(request);}
export {GET as HEAD};
