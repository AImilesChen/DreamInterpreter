"""English dictionary lookup keys. Keep narrative text and original spellings separately."""
import re
import unicodedata


def clean(value):
    value = unicodedata.normalize("NFKC", value)
    return " ".join(re.sub(r"[\x00-\x1f\u200b-\u200f\ufeff]", " ", value).split())


def key(value):
    value = unicodedata.normalize("NFKD", clean(value).casefold())
    value = "".join(c for c in value if not unicodedata.combining(c))
    return re.sub("[^a-z0-9]+", " ", re.sub("['’‘]", "", value)).strip()


# Only allow known noun forms. A blanket suffix stemmer turns e.g. glass into glas.
FORMS = {}
for noun in """
account ache acrobat alien almond angel ant ape apple aura banana bat bead bean bear bedbug bee beetle
beet bell bird birthday biscuit bite blossom blow boil bolt bone book boot bottle bramble brother bug
building burglar burn button cake camel candle car card cat cedar chain check cherub chestnut chicken
chime clam cloud coal coin corn cow crab cricket crocodile crow crowd curtain cymbal date debt diamond
dock dog dove duck eagle ear earring egg elbow eye eyebrow fable fern fig finger flea flood flower frog
fur gem girl glove grandparent grape gull hand handkerchief hedge herb hill hip hog holiday hook horse
hound icicle idol infant jaw jewel key kidney knot leg lemon lime lip lizard map meal model mole
mountain mussel nail needle net nettle noise noodle number nun nut olive onion orange oyster parent
parsnip pear pearl pebble pickle picture pie pimple pin pipe plum potato profit quilt rabbit raccoon
raisin rat raven rock rook root rope rose sample sardine scale serpent shell shoe skeleton slipper
soldier sponge spoon star statue step stick stone stocking thorn thumb tick tomato top toy tree triplet
turnip twin vegetable vein vessel vine violet vision voice vulture wall wart wave wheel wing witch
worm wreck snake spider dream window door room road boat river house ship school garden forest lock
friend ring train place fishhook ladder bridge lion tiger wolf flower shark whale butterfly
""".split():
    if noun in {"wolf", "potato", "tomato", "butterfly"}:
        continue
    plural = noun + ("es" if noun.endswith(("ch", "sh", "x", "s")) else "s")
    FORMS[plural] = noun

FORMS.update({
    "children": "child", "babies": "baby", "tooth": "teeth", "foot": "feet",
    "mice": "mouse", "geese": "goose", "wolves": "wolf", "leaves": "leaf",
    "knives": "knife", "shelves": "shelf", "loaves": "loaf", "calves": "calf",
    "dishes": "dish", "matches": "match", "taxes": "tax", "flies": "fly",
    "butterflies": "butterfly", "tomatoes": "tomato", "potatoes": "potato",
    "cherries": "cherry", "blackberries": "blackberry", "strawberries": "strawberry",
    "poppies": "poppy", "gooseberries": "gooseberry", "buses": "bus",
    "baby carriages": "baby carriage", "polar bears": "polar bear",
    "cross roads": "crossroads", "jay bird": "jaybird", "pawn shop": "pawnshop",
    "yard stick": "yardstick", "bed bugs": "bedbug", "mocking bird": "mockingbird",
    "finger nails": "fingernail", "fingernails": "fingernail", "tooth picks": "toothpick",
    "theatre": "theater", "jewellery": "jewelry", "neighbour": "neighbor",
    "aeroplane": "airplane", "grey": "gray", "colour": "color",
    "grandpa": "grandfather", "grandma": "grandmother", "spiderweb": "spider web",
    "tornado approaching me": "tornado approaching",
    "enemies": "enemy", "figures": "figure", "faces": "face", "men": "man", "women": "woman",
    "gifts": "gift", "intestines": "intestine", "letters": "letter", "reptiles": "reptile",
    "storms": "storm", "treasures": "treasure", "knees": "knee", "shoulders": "shoulder",
    "pocket book": "pocketbook", "pup": "puppy", "pups": "puppy", "puppies": "puppy",
    "gull": "seagull", "gulls": "seagull", "seagulls": "seagull",
    "bed chamber": "bedroom", "manufactory": "factory", "telephone": "phone",
    "dancing": "dance", "kissing": "kiss", "fighting": "fight",
    "paintings": "paint and painting", "painting": "paint and painting",
    "photographs": "photography", "photograph": "photography",
    "chairs": "chair", "cyclones": "cyclone",
})
# These idioms have a meaning distinct from the base object or action.
# Miller distinguishes corns on feet from corn, and mineral lime from citrus limes.
for ambiguous in ("corns", "limes", "glasses", "pains", "arms", "goods", "customs", "ashes", "clothes", "woods"):
    FORMS.pop(ambiguous, None)


def canonical(value):
    word = key(value)
    if word not in ("dream", "a dream", "dreams", "lucid dream", "lucid dreaming"):
        word = re.sub(r"^dreaming (of|about) ", "", word)
        word = re.sub(r" (?:in a dream|dream meaning|dream)$", "", word)
        word = re.sub(r"^(?:a|an|the) ", "", word)
    # Do not collapse different dream situations into the base symbol.
    return FORMS.get(word, word)


def slug(value):
    return canonical(value).replace(" ", "-")


def title(term):
    exceptions = {"and", "or", "to", "of", "the", "in", "on", "a", "an"}
    return " ".join(w if i and w in exceptions else w.capitalize()
                    for i, w in enumerate(term.split()))


def flags(text):
    patterns = {
        "prediction_language": r"\b(?:foretell\w*|omen\w*|portend\w*|predict\w*|will|prophe\w*)\b",
        "sensitive_topic": r"\b(?:death|dead|dying|suicide|abuse|rape|murder|sex\w*|disease|illness|cancer|pregnan\w*|miscarriage|abortion)\b",
        "ocr_check": r"\{.*?\}|�",
        "period_language": r"\b(?:savage\w*|heathen\w*|negro\w*|lunatic\w*|hysteria|insane|idiot\w*)\b",
    }
    return sorted(k for k, pat in patterns.items() if re.search(pat, text, re.I))
