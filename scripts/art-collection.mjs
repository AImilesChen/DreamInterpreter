import {reports} from '../content/dream-reports.mjs';

// Editorial works only. None are shared_posts, account images or model prompts.
export const themes=['Nature','Animals','Fantasy','Nightmares','Flying','Water','Surreal'];
export const collection=[
  ["koi","Animals Water Fantasy",1200],
  ["door","Surreal Water",1000,"tide"],
  ["spaceship","Flying Surreal",1150],
  ["aurora","Nature Water",1100],
  ["house","Flying Fantasy Surreal",760],
  ["lighthouse","Water Nature",1240],
  ["moon","Water Fantasy",1150],
  ["train","Surreal Nightmares",750,"platform"],
  ["eclipse","Nature Surreal",1040],
  ["boat","Water Surreal",920],
  ["forest","Nature Fantasy",1250],
  ["clock","Nightmares Surreal",1050],
  ["jellyfish","Animals Water Fantasy Nightmares",1260],
  ["mountain","Nature Nightmares",940],
  ["butterfly","Animals Flying Nature",1190],
  ["castle","Fantasy Flying",1050],
  ["snake","Animals Fantasy",1240],
  ["comet","Flying Nature",830],
  ["window","Water Surreal",1150],
  ["hot-air-balloon","Flying Fantasy",1240],
  ["maze","Nightmares Surreal",1000],
  ["lotus","Water Nature",940],
  ["whale","Animals Flying Surreal",1000,"sky-whale"],
  ["stairs","Fantasy Surreal",1260]
].map(([id,tags,height,asset=id])=>({
  id,title:reports[id].title,tags:tags.split(' '),height,asset,
  symbol:id==='hot-air-balloon'?'floating':id
}));

export const featured=['moon','whale','spaceship','aurora'];
