import {origin} from './routes.mjs';

export const homeMetadata={
  title:'AI Dream Interpreter – Free Online Dream Interpretation',
  description:'Explore dream symbols, emotions and everyday connections with AI. Get your first full reading free with Google sign-in, or browse the dream dictionary.',
};

export function homeSchema(){
  const url=origin+'/';
  return JSON.stringify({'@context':'https://schema.org','@graph':[
    {'@type':'WebSite','@id':url+'#website',name:'Dream Interpreter',url,inLanguage:'en'},
    {'@type':'WebPage','@id':url+'#webpage',name:homeMetadata.title,description:homeMetadata.description,
      url,inLanguage:'en',isPartOf:{'@id':url+'#website'},mainEntity:{'@id':url+'#interpreter'}},
    {'@type':'SoftwareApplication','@id':url+'#interpreter',name:'AI Dream Interpreter',url,
      operatingSystem:'Web browser',applicationCategory:'LifestyleApplication',
      description:'Explore possible meanings of your dream through its scenes, emotions and symbols.',
      offers:{'@type':'Offer',name:'First full interpretation with Google sign-in',price:0,priceCurrency:'USD'}},
  ]}).replaceAll('<','\\u003c');
}
