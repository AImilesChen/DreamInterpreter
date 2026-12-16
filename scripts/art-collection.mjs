import {reports} from '../content/dream-reports.mjs';

// Editorial works only. None are shared_posts, account images or model prompts.
export const themes=['Nature','Animals','Fantasy','Nightmares','Flying','Water','Surreal'];
export const collection=[
  ["koi","Animals Water Fantasy"],
  ["door","Surreal Water"],
  ["spaceship","Flying Surreal"],
  ["aurora","Nature Water"],
  ["house","Flying Fantasy Surreal"],
  ["lighthouse","Water Nature"],
  ["moon","Water Fantasy"],
  ["train","Surreal Nightmares"],
  ["eclipse","Nature Surreal"],
  ["boat","Water Surreal"],
  ["forest","Nature Fantasy"],
  ["clock","Nightmares Surreal"],
  ["jellyfish","Animals Water Fantasy Nightmares"],
  ["mountain","Nature Nightmares"],
  ["butterfly","Animals Flying Nature"],
  ["castle","Fantasy Flying"],
  ["snake","Animals Fantasy"],
  ["comet","Flying Nature"],
  ["window","Water Surreal"],
  ["hot-air-balloon","Flying Fantasy"],
  ["maze","Nightmares Surreal"],
  ["lotus","Water Nature"],
  ["whale","Animals Flying Surreal"],
  ["stairs","Fantasy Surreal"]
].map(([id,tags])=>({
  id,title:reports[id].title,topic:reports[id].topic,alt:reports[id].alt,tags:tags.split(' '),height:410,asset:id,
  symbol:id==='hot-air-balloon'?'floating':id
}));

export const featured=['moon','whale','spaceship','aurora'];
