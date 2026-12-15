import {assert} from './policy.mjs';

// Editorial topics only. Never generate a public route from this queue.
const topics = {
  "Wild animals": "lion tiger wolf bear fox deer elephant giraffe zebra monkey gorilla leopard cheetah rhinoceros hippopotamus panda koala kangaroo moose buffalo raccoon squirrel hedgehog bat hyena",
  "Domestic animals": "dog puppy cat kitten horse pony foal donkey mule cow calf bull sheep lamb goat pig rabbit hamster mouse rat guinea-pig ferret camel llama alpaca",
  "Birds": "eagle hawk owl raven crow pigeon dove swan duck goose chicken rooster peacock parrot hummingbird flamingo penguin ostrich sparrow robin seagull vulture stork woodpecker falcon",
  "Aquatic life": "fish shark whale dolphin octopus jellyfish crab lobster seahorse starfish seal walrus turtle crocodile frog tadpole eel stingray goldfish salmon koi pufferfish squid shrimp orca",
  "Small creatures": "spider butterfly moth bee wasp ant mosquito cockroach beetle caterpillar ladybug dragonfly grasshopper cricket worm snail slug scorpion centipede lizard gecko chameleon iguana mantis firefly",
  "Landscapes": "mountain hill cliff canyon cave forest jungle desert island beach valley meadow field swamp volcano glacier waterfall river lake ocean pond stream reef oasis prairie",
  "Sky and weather": "sun moon stars eclipse rainbow lightning thunder tornado hurricane snow hail fog cloud wind blizzard avalanche earthquake tsunami wildfire drought sunrise sunset comet meteor aurora",
  "Plants": "tree roots branch leaf flower rose lily lotus sunflower tulip daisy orchid cactus bamboo grass ivy vine mushroom seed thorn pine-tree oak-tree palm-tree moss cherry-blossom",
  "Home": "house childhood-home apartment kitchen bathroom bedroom attic basement garage hallway balcony garden backyard roof chimney wall floor door window stairs closet ceiling fireplace porch fence",
  "Buildings": "school hospital church temple castle palace hotel library museum prison supermarket restaurant office theater stadium factory barn tower lighthouse cathedral airport mall cafe warehouse laboratory",
  "Travel": "car bus train airplane bicycle motorcycle truck taxi boat ship submarine helicopter elevator escalator bridge tunnel road highway railway-station parking-lot traffic-light intersection map passport suitcase",
  "Personal belongings": "key lock mirror phone computer camera television radio clock watch book letter envelope wallet handbag backpack umbrella candle lamp flashlight glasses comb pen scissors blanket",
  "Clothing": "shoes boots socks dress skirt shirt jacket coat hat crown wedding-dress uniform pants gloves scarf belt ring necklace bracelet earrings mask veil slippers swimsuit suit",
  "Food and drink": "bread cake chocolate milk coffee tea wine honey salt sugar rice egg cheese meat soup sandwich pizza apple banana orange grapes watermelon lemon strawberry ice-cream",
  "People": "mother father sister brother grandmother grandfather son daughter baby twins friend stranger neighbor teacher doctor nurse police-officer boss colleague classmate former-partner bride groom celebrity child",
  "Body": "hair eyes mouth nose ears hands feet fingers nails tongue face skin blood bones heart head legs arms shoulders back neck knees stomach beard eyebrows",
  "Life events": "wedding funeral birthday graduation pregnancy childbirth divorce reunion party concert performance interview exam moving-house vacation competition picnic parade baptism anniversary first-date retirement adoption proposal celebration",
  "Movement": "running swimming climbing jumping dancing singing crying screaming laughing hiding searching floating drowning driving walking crawling escaping chasing fighting kissing hugging waving packing cooking painting",
  "Mystery and fantasy": "ghost angel dragon monster vampire zombie witch wizard giant fairy mermaid unicorn dinosaur alien robot shadow maze portal treasure crystal-ball haunted-house spaceship magic-wand secret-room time-travel",
  "Everyday objects": "chair table bed sofa pillow bathtub toilet sink refrigerator oven washing-machine broom bucket bowl plate cup fork knife spoon bottle box ladder rope hammer anchor"
};
export const candidates = Object.entries(topics).flatMap(([category,words]) =>
  words.split(' ').map(slug=>({slug,category,label:slug.replaceAll('-',' ')})));
const known=new Set(candidates.map(item=>item.slug));

function requireStaff(identity) {
  assert(identity.account,401,'sign_in_required','Sign in to continue.');
  assert(identity.account.staff,403,'staff_required','This workspace requires staff access.');
}

export function staffWorkspace({all,execute,now}) {
  async function summary(identity) {
    requireStaff(identity);
    const [counts]=await all(`SELECT
      (SELECT count(*) FROM accounts) AS accounts,
      (SELECT count(*) FROM subscriptions WHERE status='active' AND period_end>?) AS active,
      (SELECT count(*) FROM support_requests) AS requests,
      (SELECT count(*) FROM support_requests WHERE type='Privacy request') AS privacy,
      (SELECT count(*) FROM support_requests WHERE type='refund') AS refunds`, now());
    return counts;
  }
  async function queue(identity) {
    requireStaff(identity);
    const rows=await all(`SELECT scope,action FROM (
      SELECT scope,action,row_number() OVER (PARTITION BY scope ORDER BY created_at DESC,rowid DESC) AS rn
      FROM staff_actions WHERE scope LIKE 'lexicon:%'
    ) WHERE rn=1`);
    const last=new Map(rows.map(row=>[row.scope.slice(8),row.action]));
    return {items:candidates.map(item=>({...item,status:last.get(item.slug)||'pending'}))};
  }
  async function review(identity,{slug,decision}) {
    requireStaff(identity);
    assert(known.has(slug) && ['shortlist','hold','pending'].includes(decision),400,'invalid_review','Choose a valid topic and review status.');
    await execute('INSERT INTO staff_actions(id,account_id,scope,action,created_at) VALUES (?,?,?,?,?)',
      crypto.randomUUID(),identity.account.id,'lexicon:'+slug,decision,now());
    return {slug,status:decision};
  }
  return {summary,queue,review};
}
