"""Join original drafts with the project's pinned candidate IDs."""
from pathlib import Path
import json
import subprocess
import csv

HERE = Path(__file__).resolve().parent
# Keep historical index IDs distinct from public route suggestions.
SENSES = {"nails": "fingernail", "knife": "table-knife"}
CATEGORIES = dict(zip([
    "Wild animals", "Domestic animals", "Birds", "Aquatic life", "Small creatures",
    "Landscapes", "Sky and weather", "Plants", "Home", "Buildings", "Travel",
    "Personal belongings", "Clothing", "Food and drink", "People", "Body",
    "Life events", "Movement", "Mystery and fantasy", "Everyday objects"
], ["Animals"]*5 + ["Nature"]*3 + ["Places"]*2 + ["Actions"] + ["Objects"]*3 +
   ["People", "Body", "Events", "Actions", "People", "Objects"], strict=True))

# Curated links for the 44 drafts predating candidates/*.tsv.
OLD_LINKS = """dog puppy friend
cat kitten house
horse pony field
spider scorpion hiding
mountain climbing valley
forest tree moon
river bridge boat
moon stars eclipse
tree forest roots
house door attic bedroom
childhood-home house grandmother
hallway door house key
garden flower tree
door key house window
stairs elevator house
school book exam
airport airplane suitcase
car driving road
train railway-station clock
airplane airport suitcase
boat river ship ocean
ship ocean boat
elevator stairs escalator
bridge river road
road car intersection
key door lock grandfather
mirror face hair window
phone letter computer
computer office phone
ring wedding fingers
mother father childhood-home
father mother childhood-home
grandmother grandfather mother
grandfather key father hallway
baby child childbirth
friend letter school
boss office colleague
child baby school
hair mirror face comb
wedding ring wedding-dress
interview boss suit
exam school book
running road escaping
swimming river ocean"""
ALIASES = {
    "airplane": ["aeroplane", "aircraft", "plane"], "childhood-home": ["childhood house", "old family home"],
    "grandmother": ["grandma", "granny"], "grandfather": ["grandpa", "grandad", "granddad"],
    "former-partner": ["ex", "ex partner", "ex boyfriend", "ex girlfriend", "ex spouse"],
    "phone": ["cell phone", "mobile phone", "smartphone"], "television": ["tv"],
    "nails": ["fingernail", "fingernails", "nail polish"], "knife": ["table knife", "table knives", "dinner knife"],
    "painting": ["paint", "painting a picture"], "pants": ["trousers"], "glasses": ["eyeglasses", "spectacles"],
    "swimsuit": ["bathing suit"], "elevator": ["lift"], "suitcase": ["luggage"], "sofa": ["couch"],
    "railway-station": ["railroad station", "train station"], "parking-lot": ["car park"],
    "traffic-light": ["traffic lights", "stoplight"], "intersection": ["crossroads"],
    "police-officer": ["police officer", "cop", "police officers"], "ladybug": ["ladybird", "ladybugs", "ladybirds"], "pregnancy": ["pregnant"],
    "childbirth": ["giving birth"], "moving-house": ["moving home", "moving out"],
    "backpack": ["rucksack"], "flashlight": ["electric torch"], "handbag": ["purse"],
    "apartment": ["flat"], "refrigerator": ["fridge"],
    "chasing": ["chasing someone"], "drowning": ["going under water"], "maze": ["labyrinth"],
    "elephant": ["elephants"], "fox": ["foxes"], "bear": ["bears"], "giraffe": ["giraffes"],
    "hippopotamus": ["hippo", "hippos"], "rhinoceros": ["rhino", "rhinos"],
    "shark": ["sharks"], "dolphin": ["dolphins"], "orca": ["killer whale", "killer whales"],
    "rabbit": ["bunny", "bunnies", "rabbits"], "cockroach": ["cockroaches", "roach", "roaches"],
    "bat": ["bats"], "ant": ["ants"], "dragon": ["dragons"], "panda": ["pandas"],
    "ghost": ["ghosts"], "monkey": ["monkeys"], "dragonfly": ["dragonflies"],
    "cactus": ["cacti", "cactuses"], "pine-tree": ["pine trees"], "oak-tree": ["oak trees"],
    "palm-tree": ["palm trees"], "cherry-blossom": ["cherry blossoms", "sakura"],
    "neighbor": ["neighbour", "neighbours"],
    "eagle": ["eagles"], "suit": ["business suit"],
    "waving": ["wave goodbye", "waving goodbye"],
    "zombie": ["zombies"], "socks": ["sock"], "baby": ["babies"],
    "tornado": ["tornadoes"], "earthquake": ["earthquakes"], "tsunami": ["tsunamis"],
    "washing-machine": ["washer"], "stairs": ["staircase", "stairway"],
    "wedding-dress": ["bridal gown", "wedding gown"], "screaming": ["scream"], "hugging": ["hug"],
    "escaping": ["escape"], "crawling": ["crawl"], "jumping": ["jump"], "driving": ["drive"],
    "rainbow": ["rainbows"], "aurora": ["northern lights", "aurora borealis"],
    "party": ["house party"], "cricket": ["cricket insect"], "seal": ["seal animal"],
    "stomach": ["belly"], "child": ["children"], "mouse": ["mice"], "goose": ["geese"],
    "unicorn": ["unicorns"], "octopus": ["octopuses"], "secret-room": ["hidden room"],
}
# Use reviewed count nouns only. Do not stem phrases or generate extra URLs.
REGULAR = set("""
zebra gorilla leopard cheetah koala kangaroo buffalo raccoon squirrel hedgehog hyena
kitten foal donkey mule bull lamb goat pig hamster ferret llama alpaca
hawk owl pigeon swan rooster peacock parrot hummingbird flamingo penguin sparrow robin stork woodpecker falcon
lobster seahorse turtle tadpole eel stingray squid moth wasp caterpillar grasshopper snail slug scorpion
centipede gecko chameleon iguana hill cliff canyon cave jungle desert island valley meadow
field swamp volcano glacier waterfall lake ocean pond stream reef cloud hurricane
blizzard meteor sunflower tulip orchid vine mushroom seed thorn apartment kitchen bathroom
bedroom attic basement garage backyard roof wall floor closet ceiling fireplace porch fence
hospital temple school palace hotel museum prison supermarket restaurant office theater stadium
airport warehouse bicycle motorcycle truck taxi submarine helicopter escalator tunnel
map passport suitcase lock camera television radio clock book letter envelope wallet handbag backpack
umbrella candle lamp flashlight comb pen blanket skirt shirt jacket coat hat crown uniform belt necklace
bracelet mask veil swimsuit suit cake egg apple banana orange lemon sister brother son daughter stranger
neighbor teacher doctor nurse colleague classmate bride groom funeral wedding graduation
concert interview exam vacation competition picnic parade proposal celebration monster vampire
wizard giant dinosaur robot shadow maze portal chair table bed sofa pillow bathtub toilet sink refrigerator
oven broom bucket bowl plate cup fork spoon bottle ladder rope hammer anchor
""".split())
IRREGULAR = {
    "pony":"ponies", "guinea-pig":"guinea pigs", "ostrich":"ostriches", "walrus":"walruses",
    "mosquito":"mosquitoes", "mantis":"mantises", "firefly":"fireflies", "beach":"beaches",
    "oasis":"oases", "branch":"branches", "daisy":"daisies", "lily":"lilies", "balcony":"balconies",
    "library":"libraries", "bus":"buses", "watch":"watches", "dress":"dresses", "scarf":"scarves",
    "sandwich":"sandwiches", "strawberry":"strawberries", "boss":"bosses", "celebrity":"celebrities",
    "party":"parties", "anniversary":"anniversaries", "fairy":"fairies", "box":"boxes",
}
# Historical synonyms can have another sense. Only use the project's intended sense.
RESTRICT = {"nails", "painting", "knife", "party", "arms", "seal", "cricket", "glasses", "watch"}
SCOPE = {
    "nails": "指甲与外观", "knife": "餐桌礼仪与待客场景，历史原文继续隔离",
    "painting": "绘画动作", "party": "社交聚会", "arms": "身体部位",
    "seal": "海豹", "cricket": "蟋蟀", "watch": "手表", "glasses": "眼镜",
    "chasing": "主动追赶，与被追赶的场景稿分开", "calf": "幼牛", "bat": "蝙蝠",
    "orange": "水果"
}


def key(row):
    return SENSES.get(row["project_slug"], row["normalized"])


def check_inventory(plan):
    # The static JS module exposes candidate data without calling any service.
    js = "import('./backend/editorial.mjs').then(({candidates})=>process.stdout.write(JSON.stringify(candidates)))"
    actual = json.loads(subprocess.check_output(["node","-e",js], cwd=HERE.parents[2]))
    local = [dict(slug=r["project_slug"], label=r["label"], category=r["category"]) for r in plan]
    if actual != local or len(set(key(r) for r in plan)) != 500:
        raise ValueError("Reconcile candidate list and reference snapshot")
    for label in CATEGORIES:
        if sum(c["category"] == label for c in actual) != 25:
            raise ValueError(label)


def join_plan(cards, plan):
    check_inventory(plan)
    by_id = {r["project_slug"]: key(r) for r in plan}
    with (HERE / "snippets.tsv").open(encoding="utf8") as f:
        entries = list(csv.reader(f, delimiter="\t", quoting=csv.QUOTE_NONE))
    snippets = dict(entries)
    if len(snippets) != len(entries) or snippets.keys() - by_id.keys():
        raise ValueError("Duplicate or unknown snippet")
    drafts = {}
    for index, category in enumerate(CATEGORIES, 1):
        path = HERE / "candidates" / f"{index:02d}.tsv"
        with path.open(encoding="utf8") as f:
            for slug, links, meaning, first, second, question in csv.reader(f, delimiter="\t", quoting=csv.QUOTE_NONE):
                if slug in drafts or not any(r["project_slug"] == slug and r["category"] == category for r in plan):
                    raise ValueError(f"Duplicate or misplaced draft {slug}")
                drafts[slug] = dict(meaning=meaning, scenes=[first, second], question=question,
                                    project_links=links.split(), origin="candidate-draft")
    old = {slug: links for slug,*links in (s.split() for s in OLD_LINKS.splitlines())}
    if len(drafts)!=456 or len(old)!=44 or drafts.keys() & old.keys() or drafts.keys() | old.keys() != by_id.keys():
        raise ValueError("Candidate coverage mismatch")
    cards["nail"]["planned_category"] = None
    cards["nail"]["aliases"] = ["hardware nail"]
    if (ALIASES.keys() | SCOPE.keys() | REGULAR | IRREGULAR.keys()) - by_id.keys():
        raise ValueError("Alias or sense outside the candidate list")
    for row in plan:
        slug, title, category = row["project_slug"], row["label"].title(), row["category"]
        k = by_id[slug]
        c = cards.setdefault(k, dict(slug=k, aliases=[], source_ids=[], source_flags=[],
                                    publishable=False, review="needs_review"))
        if slug in drafts:
            if c.get("kind") == "individual":
                raise ValueError(f"Would overwrite {k}")
            c.update(drafts[slug])
            c["seo"] = dict(title=title+" Dream Meaning")
        else:
            if c.get("kind") != "individual":
                raise ValueError(f"Missing original {slug}")
            c["project_links"] = old[slug]
        aliases = set() if slug in RESTRICT else set(c["aliases"])
        aliases.update([row["label"], *ALIASES.get(slug, [])])
        if slug in REGULAR:
            aliases.add(row["label"]+"s")
        if slug in IRREGULAR:
            aliases.add(IRREGULAR[slug])
        if slug == "arms":
            aliases.add("arm")
        if slug == "knife":
            title = "Table Knife"
        if slug in ("knife","nails","seal","cricket","watch","arms","party"):
            c["seo"]["title"] = title + " Dream Meaning" + {
                "nails":" – Fingernails and Appearance", "seal":" – The Animal in Water and on Land",
                "cricket":" – Hearing the Insect", "watch":" – A Wristwatch and Your Time",
                "arms":" – Reaching and Holding", "party":" – Social Gatherings"
            }.get(slug, "")
        description = snippets.get(slug, c["meaning"]+" "+c["question"])
        if not 85 <= len(description) <= 160 or description.count("?")>1:
            raise ValueError(f"Review full snippet for {slug}")
        c["seo"]["description"] = description
        c.update(kind="individual", project_slug=slug, title=title, planned_category=category,
                 category=CATEGORIES[category], aliases=sorted(aliases),
                 related=[by_id[t] for t in c["project_links"]], sense=SCOPE.get(slug, ""),
                 canonical_path="/dream-dictionary/"+slug)
        # Individual copy is independent of the shared group angle.
        c.setdefault("topic", None)
    for line in (HERE/"related.txt").read_text("utf8").splitlines():
        source, *targets = line.split()
        card = cards[by_id[source]]
        for dest in targets:
            if dest not in card["project_links"]:
                card["project_links"].append(dest)
                card["related"].append(by_id[dest])
    return [cards[by_id[r["project_slug"]]] for r in plan]


def export_plan(cards, write, table, encode):
    public_keys = ["title", "aliases", "meaning", "scenes", "question", "origin", "seo", "canonical_path",
                   "source_ids", "source_flags", "review", "publishable", "sense"]
    rows = [dict(slug=c["project_slug"], category=c["planned_category"], related=c["project_links"],
                 **{k:c[k] for k in public_keys}) for c in cards]
    write("plan-500.jsonl", "".join(encode(r)+"\n" for r in rows))
    table("plan-500.csv", [["slug","category","title","aliases","meaning","scene_1","scene_2","question",
        "related","seo_title","seo_description","canonical_path","origin","reference_ids","sense","review","publishable"],
        *[[r["slug"],r["category"],r["title"]," | ".join(r["aliases"]),r["meaning"],*r["scenes"],r["question"],
           " | ".join(r["related"]),r["seo"]["title"],r["seo"]["description"],r["canonical_path"],r["origin"],
           " | ".join(r["source_ids"]),r["sense"],r["review"],0] for r in rows]])
