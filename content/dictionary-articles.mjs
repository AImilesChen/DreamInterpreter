import {batchTwo} from './dictionary-articles-02.mjs';
import landscapesA from './dictionary-articles-03a.mjs';
import landscapesB from './dictionary-articles-03b.mjs';
import landscapesC from './dictionary-articles-03c.mjs';
import {homeArticles} from './dictionary-articles-04.mjs';
import {personalBelongingsArticles} from './dictionary-articles-05.mjs';
import {bodyArticles} from './dictionary-articles-06.mjs';
import {plantAndMovementArticles} from './dictionary-articles-07-08.mjs';
import {weatherAndLifeArticles} from './dictionary-articles-09-10.mjs';
import {peopleAndTravelArticles} from './dictionary-articles-11-12.mjs';
import {objectsAndPlacesArticles} from './dictionary-articles-13-14.mjs';
import {clothingAndFoodArticles} from './dictionary-articles-15-16.mjs';
import {animalArticles} from './dictionary-articles-17-18.mjs';
import {birdAndAquaticArticles} from './dictionary-articles-19-20.mjs';
import {smallCreaturesAndFantasyArticles} from './dictionary-articles-21-22.mjs';

export const dedicatedCovers = {
  "garage": "A raised garage door reveals a vintage car, bicycle and warmly lit workbench.",
  "hallway": "Rows of wooden doors line a long hallway with an arched window and red runner.",
  "waterfall": "A waterfall spills over mossy rock into a deep green pool.",
  "jungle": "Sunlight filters through hanging vines and tangled roots in a tropical jungle.",
  "apartment": "Individual rooms glow through the windows of a brick apartment building at dusk.",
  "balcony": "A chair and red geraniums stand on a curved iron balcony overlooking the town at dawn.",
  "basement": "Wooden stairs lead into a stone basement where a high window lights an old trunk.",
  "beach": "Footprints follow the curve of a sandy beach beside breaking waves.",
  "bedroom": "Morning light falls on an unmade bed beside a billowing bedroom curtain.",
  "ceiling": "Blue reflections surround a brass pendant on an ornate plaster ceiling.",
  "chimney": "A wisp of smoke rises from a brick chimney above snow-dusted tiles.",
  "garden": "A gravel path winds through clipped hedges and flowers to a wooden garden gate.",
  "hill": "A winding path climbs a grassy hill to a lone tree at the summit.",
  "pond": "Willow branches hang over a quiet pond dotted with white water lilies.",
  "roof": "Warm light falls across a terracotta tiled roof and a small skylight.",
  "wall": "Branches cast dappled shadows on an old brick wall at the end of a garden path."
};

// Page-only editorial material. The compact dictionary API owns the core reading.
export const articles = new Map(Object.entries({
  ...batchTwo,
  ...landscapesA,
  ...landscapesB,
  ...landscapesC,
  ...homeArticles,
  ...personalBelongingsArticles,
  ...bodyArticles,
  ...plantAndMovementArticles,
  ...weatherAndLifeArticles,
  ...peopleAndTravelArticles,
  ...objectsAndPlacesArticles,
  ...clothingAndFoodArticles,
  ...animalArticles,
  ...birdAndAquaticArticles,
  ...smallCreaturesAndFantasyArticles,
  snake: {
    lead: "Did the snake make you want to step back or lean closer?",
    overview: {
      heading: "What does it mean to dream about a snake?",
      paragraphs: [
        "A snake crossing your path gives you a decision to make. You can wait, turn back or watch where it goes. A snake already curled up in your coat gives you very little time to choose. That difference in **how close it came** can explain why one encounter stays with you for days.",
        "Try telling the dream twice. First describe what the snake did. Then describe **what you expected it to do**. You might discover that the whole chase took place in the few seconds you spent imagining what would happen if you moved.",
        "Leave room for a more affectionate reading, too. For someone who once cared for a snake, the weight of its body resting in their hands might bring back an afternoon with a much loved pet. **Your first association** deserves a place alongside the fear or wonder you felt."
      ]
    },
    heading: "Six ways a snake can appear in a dream",
    titles: ["Seeing a snake nearby","Being chased or bitten by a snake","Watching a snake shed its skin","A snake inside the house","Holding a snake","A snake that speaks"],
    details: {
      heading: "What stood out about the snake?",
      columns: ["Dream detail","One possible reading","A question to consider"],
      rows: [
        ["A coiled snake","A motionless coil leaves the next move to you. If you stood there rehearsing every possible outcome, you may recognize the strain of waiting for someone’s reaction before making a simple request.","Did you feel you had time to decide?"],
        ["A tiny snake","A snake small enough to miss can suddenly make you protective. Clearing a path for it might recall the first time you defended an idea that was still too new to explain well.","Did you keep others from stepping on it?"],
        ["A very large snake","A snake stretched across the hallway can make you plan every step around it. If everyone else moved freely, think about a person whose mood you monitor more closely than anyone else seems to.","Could you walk past without disturbing it?"],
        ["Several snakes","Tracking several snakes means looking away from one to check another. The instant one vanishes may feel like the end of a busy day when you can name everything you finished except the task you meant to prioritize.","Which one did you lose sight of?"],
        ["A snake in water","Only a small part of the animal breaks the surface. If you kept guessing its direction, you may know the feeling of trying to read a conversation from a few words you happened to hear.","Could you tell which way it was swimming?"],
        ["An empty enclosure","An open lid may send you searching for a beloved pet or checking every dark corner for danger. Those reactions suggest different concerns about a responsibility you thought you had settled.","Were you worried for the snake or for yourself?"]
      ]
    },
    life: {
      heading: "When a snake dream feels familiar",
      sections: [
        ["An unspoken concern","Perhaps you spent the dream trying to get a friend to look down. In a meeting, you might have had a similar experience trying to draw attention to a small error. Write down what you observed separately from what you think could happen. The observation may be easier for a colleague to respond to."],
        ["Deciding whom to trust","When a familiar person hands you a snake and says it’s harmless, the handoff can be the most revealing moment. How much say did you have? If this recalls a favor you felt obliged to accept, try naming the question you wish you’d asked before agreeing. A dream can’t establish someone else’s intentions."],
        ["Outgrowing a role","Finding a shed skin in a drawer could bring back the feeling of trying on clothes from a former job. You may miss the confidence that came with knowing exactly what to do. Choose one skill from that time you still enjoy using and think of a small occasion to use it again."]
      ]
    },
    dreams: 'A snake that brought comfort',
    cases: [
      ['snake','A serpent in golden armor returns with words of reassurance. After waking, the dreamer goes looking for the unfamiliar name it spoke.']
    ],
    action: 'Describe the snake’s movements once without adjectives. Then add the first word you felt when you saw it. The gap between “it lay beside me” and “I felt trapped” can help you spot where you need more room in a current situation.',
    faq: [
      ["What if the snake was in my bed?","A bed is a place where you expect to let your guard down. If you kept checking the sheets, think about what has been hard to put aside at bedtime. If the snake curled up beside you peacefully, its warmth or quiet presence may have mattered more than the surprise."],
      ["Why does the same snake keep appearing?","Compare your distance from it on each visit. A snake you once ran from might now be one you can stand beside. If your response is changing, ask what has become easier to face lately. A repeated image alone can’t tell you whether someone is trustworthy."],
      ["Does a black snake mean something bad?","A dark snake on a pale floor is easy to spot. In a dark hallway you might only notice it when it moves. The contrast can tell you how much warning you felt you had. Its color alone gives you no reason to expect bad news."],
      ["What if the snake bites someone else?","Recall your position. You may have seen the snake first and been unable to get their attention, or arrived afterward and known exactly how to help. Those moments can bring up very different feelings about how responsible you feel for another person’s choices."],
      ["Why did I feel sad when the snake died?","You might have spent much of the dream watching it find shelter or trying to protect it from a crowd. Sadness can make sense after that small investment of care. Ask what you admired about the animal while it was alive and moving."],
      ["What if I turned into the snake?","Remember the first thing your new body could do. Slipping through a narrow opening might have felt like a clever escape. Watching people jump away from you could feel lonely. Whose reaction made you most aware of the change?"]
    ],
    hint: "Where did you first see the snake? What did it do, and how did you respond?"
  },
  water: {
    lead: 'Where were you when the water reached you?',
    overview: {
      heading: 'What does it mean to dream about water?',
      paragraphs: [
        'One way to read a water dream is to follow **the boundary between you and the water**. A river viewed from a bridge gives you room to watch. Once you’re standing in it, you have to make decisions about your footing, your direction and how far you’re willing to go.',
        '**Your own history matters here.** Someone who grew up swimming in the sea might hear waves and think of summer mornings with family. Someone remembering a flooded kitchen might hear the same sound and start looking for towels. Which memory came back first when you woke up?',
        'Then look for **the moment the feeling shifted**. If you were happy to float until you saw your clothes drifting away, the detail worth exploring may be what it costs you to relax when there’s still something to look after.'
      ]
    },
    heading: 'Six common water dreams',
    titles: ['Looking at calm water', 'Waves or rising water', 'Swimming or crossing', 'Dreaming of drowning', 'Floating in deep water', 'Muddy or dirty water'],
    details: {
      heading: 'How the details change the meaning',
      columns: ['Water in the dream', 'One possible reading', 'A question to consider'],
      rows: [
        ["Clear water","Seeing every stone on the bottom can make a crossing feel possible. If you still waited at the edge, perhaps you already have the facts about a decision and need time to feel ready for it.","Did you step in once you could see the stones?"],
        ["Dark water","Darkness lets your imagination fill in the depth. If you pictured a hidden world, uncertainty may feel inviting. If you drew your feet back, consider what you’d like to know before trusting a new situation.","What did you imagine was underneath?"],
        ["Rising water","A puddle becomes a flood when it reaches something you care about. Water creeping under a study door might recall the moment that extra hours at work began to cost you evenings with your family.","At what point did you start to move?"],
        ["Receding water","The first breath of relief can give way to dismay when you see what the tide left behind. You might recognize the work that begins after a busy period, when there’s finally time to deal with what you put aside.","What appeared on the shore as the water went out?"],
        ["Warm water","Being held in warmth can recall the ease of being looked after. If you knew people were waiting outside, notice how quickly the pleasure of resting gave way to feeling responsible for everyone else.","Did you want to stay a little longer?"],
        ["Cold water","A sudden chill can make you feel wide awake or very exposed. Diving in by choice might reflect an appetite for a fresh start, while an unexpected splash could echo being rushed into something before you were ready.","After the first shock, did you feel alert or exposed?"]
      ]
    },
    life: {
      heading: 'Water dreams and your waking life',
      sections: [
        ['Work and stress', 'You mop the floor, turn around and find the same puddle back again. If that feels like opening your inbox after a long afternoon of answering messages, consider where the water was coming from. One conversation about who handles new requests might give you more breathing room than another evening spent catching up.'],
        ['Relationships and family', 'Two people in the same boat can have very different ideas about when to head back. If you were rowing while someone else chose the direction, think about the last plan you made together. Who got to decide, and who did the work? One way to start that conversation is to ask how you each pictured the trip going.'],
        ['A change in your life', 'Walking away from a house as the tide comes in can feel sad even when you know the way uphill. If you’ve recently moved or left a familiar job, the part you miss might be surprisingly small. A neighbor who used to wave every morning can explain why the empty porch stayed with you longer than the flood.']
      ]
    },
    dreams: 'Three dreams where water enters a room',
    cases: [
      ['window','Waves reach a high hotel window. Just as the water pushes the family back, the whole building begins to move.'],
      ['lotus','A pond fills an old bedroom. As the water drains, delight gives way to thoughts of the cleanup.'],
      ['koi','A fish swims beside the bed. The dreamer can see it moving but can’t feel the water.']
    ],
    action: 'Finish the sentence “I felt safe until…” or “I felt better when…” with one detail from the dream. Think of the last time you felt that shift while awake. What helped you then?',
    faq: [
      ['What does it mean to dream of clear water?', 'Clear water can suggest that you finally have a good view of what lies ahead. What you saw through it matters, too. Seeing a sandy path might make a crossing feel inviting. Seeing just how far down the bottom is could make you hesitate, even with all the information you wanted.'],
      ['Why do I keep dreaming about water?', 'Compare two visits to the same place. Perhaps last time you stood on the bank and this time you stepped in. Write down what changed, who was there and how the dream ended. If the scene stays exactly the same, look at what was happening on the days when it returned.'],
      ['What if I dream about a flood but feel calm?', 'You may have been somewhere safe, known exactly what to do or felt glad to see an empty riverbed fill again. Try to place the calm in time. Feeling steady while helping someone leave is different from the quiet that comes once everyone is accounted for.'],
      ['Does a dream about drowning predict danger?', 'A frightening dream doesn’t tell you what will happen next. If you woke up shaken, give yourself a moment to notice where you are before trying to interpret it. Later, you might ask whether the hardest part was losing your footing, being unable to speak or waiting for someone to notice.'],
      ['Is dreaming about water a good or bad sign?', 'The same rain can spoil an outdoor wedding and save a garden after weeks of heat. Start with what you wanted to happen before the water appeared. Did it help you get there, interrupt your plans or give you a welcome reason to stop?'],
      ['Why was there water inside my house?', 'Think about what the room normally lets you do. A flooded kitchen might leave you wondering how to feed everyone, while water under the bedroom door might interrupt the only quiet hour of your day. If the water felt welcome, what did it let you do at home that you usually have to leave to enjoy?']
    ],
    hint: 'Where was the water, how did it move, and what did you do as it changed?'
  },
  teeth: {
    lead: "What were you about to say or do?",
    overview: {
      heading: "What does it mean to dream about teeth?",
      paragraphs: [
        "Some tooth dreams start with a sound. You hear a click halfway through a bite, or a word comes out strangely. Others begin when you see a gap in a photograph. **The way you found out** gives you a clue about what felt at stake.",
        "Teeth do several jobs in the same day. You use them to eat with friends, form words and smile for pictures. Think about **the activity that stopped**. Having to leave a table where you finally felt included might be the hardest part of the whole dream.",
        "It can also help to follow the missing tooth. You might spend the rest of the night crawling under chairs to find it, or tuck it into your pocket and go on with your day. **What you wanted to save** could be a piece of yourself, a good impression or simply the chance to finish dinner in peace."
      ]
    },
    heading: "Six dreams about losing or changing teeth",
    titles: ["Loose or missing teeth","A chipped or broken tooth","Teeth growing back","Teeth crumbling into pieces","Pulling out a tooth","Someone fixing your teeth"],
    details: {
      heading: "Small details about your teeth",
      columns: ["What you noticed","One possible reading","A question to consider"],
      rows: [
        ["A front tooth","A gap at the front can make even a friendly greeting feel risky. Looking at one particular person for a reaction may reveal whose opinion was on your mind before the tooth came loose.","Whose face did you look at first?"],
        ["A back tooth","Nobody sees the damage until you try to eat. If you quietly moved food to the other side, consider where you’ve made a private adjustment that lets everyone else carry on as usual.","Could anyone at the table tell what happened?"],
        ["Teeth in your palm","The loss becomes something you can count and show another person. Feeling calmer once you could see the teeth might recall the relief of finally having words for a problem that’s been difficult to explain.","Did you show someone or close your hand?"],
        ["A tooth in a pocket","Putting the tooth away lets you finish what you’re doing. If you kept reaching into your pocket, an unfinished matter may still be asking for attention even as you get through ordinary tasks.","When did you remember it was there?"],
        ["A loose replacement","A repair can look perfect in a mirror and still shift under pressure. This might feel familiar after an apology or a new agreement that you’re glad to have but haven’t yet had occasion to rely on.","Did you trust it enough to take another bite?"],
        ["A mirror","A mirror can confirm your fear or surprise you with a perfectly ordinary smile. If you kept checking anyway, think of a small public mistake that you replayed long after the conversation moved on.","Did your reflection match what you felt?"]
      ]
    },
    life: {
      heading: "The conversations behind a teeth dream",
      sections: [
        ["Speaking up","Suppose you lost a tooth just as a group turned to hear your opinion. Think back to a recent meeting where you had something to add. Did the thought of interrupting make you hesitate? You might write down the point you still want to make and find a quieter way to share it with one person."],
        ["Being photographed","A dream about covering your mouth for a family picture might remind you of how quickly you check yourself in photographs. Try recalling the rest of the frame. Who had an arm around you? Remembering what the picture marked can bring back a part of the occasion that got lost while you were examining your smile."],
        ["Doing things for yourself","Losing a tooth can bring back memories of being small enough to call an adult over to inspect it. If you spent the dream looking for a particular person, what did they usually offer? You might miss having someone who could make a fuss over you for a few minutes when an ordinary day went wrong."]
      ]
    },
    dreams: "The teeth that were still there",
    cases: [["teeth","Loose teeth collect in a hand. A second check turns up something stranger still. Every gap the dreamer expects to find is already filled."]],
    action: 'If a tooth came loose as you began to speak, write down the sentence you were about to finish. Try saying it quietly to yourself. Does the difficult part feel like finding the words, or wondering how someone will react?',
    faq: [
      ["Why did my teeth fall out one by one?","A long sequence gives you time to anticipate the next loss. If you kept checking each tooth, consider where a small setback has left you waiting for another one. If you calmly gathered them, you might recognize your own way of staying organized when plans change."],
      ["What if my teeth fell out without pain?","You may remember the unfamiliar gap more clearly than the loss itself. What did you do with it? Testing it with your tongue, smiling at someone and feeling relieved that a troublesome tooth is gone each suggest a different relationship to change."],
      ["What if all my teeth fell out at once?","A sudden loss leaves little time to prepare. Look for the first ordinary thing you tried to do afterward. Asking for directions, tasting food or laughing with a friend can reveal which everyday freedom you most wanted back in that moment."],
      ["Why was I spitting teeth into the sink?","A sink offers somewhere private to deal with a mess. Were you trying to count the teeth before they disappeared down the drain, or hoping to wash everything away before someone came in? The answer may distinguish a wish to understand what changed from a wish to put it behind you."],
      ["Does dreaming of missing teeth predict a loss?","A dream about a missing tooth gives you no reliable information about future events. If you woke up thinking about someone you miss, try recalling which part of the scene brought them to mind. That association may be worth exploring in its own right."],
      ["Why did everyone else have perfect teeth?","A contrast like that can put you in the position of comparing your private experience with what other people show in public. Were they actually looking at you? Sometimes the most striking part of a group photo is how little anyone else seems to notice the detail you can’t stop checking."]
    ],
    hint: "What changed about your teeth? What were you doing just before you noticed?"
  },
  moon: {
    lead: "Did you want to show someone what you saw?",
    overview: {
      heading: "What does it mean to dream about the moon?",
      paragraphs: [
        "The moon might be the only thing in a dream that stays where you left it. Every time you turn down a different street, there it is above the rooftops. **Having a steady point to look for** can feel precious when everything on the ground keeps changing.",
        "In another dream the moon rises in the wrong direction. You call a friend to the window, eager for someone to confirm what you see. The scene turns on **who shares the discovery**. Would the sight feel as wonderful if you had to keep it to yourself?",
        "Follow the light back to earth for a moment. A silver patch on a pillow, an empty swimming pool or a face you recognize across a field may hold the most personal part of the dream. **What the moon lit up** can be as revealing as the moon itself."
      ]
    },
    heading: "Six ways the moon changes a dream",
    titles: ["Sharing a distant view","Waiting for moonlight","Seeing several moons","A moon close enough to touch","Moonlight on water","A moon in daylight"],
    details: {
      heading: "Reading the sky you remember",
      columns: ["A detail in the sky","One possible reading","A question to consider"],
      rows: [
        ["A thin crescent","If a sliver of light was enough to guide you, a small sign of progress may mean a great deal right now. If you strained to see the road, you may be trying to make a decision on too little information.","What could you make out once the crescent appeared?"],
        ["A ring around the moon","A halo can make the moon look protected or impossibly remote. If you wanted to stand inside that circle with someone, consider where you’ve been watching a close group from the edges and hoping for an invitation.","Did the ring seem to draw you in or keep you out?"],
        ["A red moon","A familiar moon turning red can make a change impossible to ignore. If you woke someone to share the sight, you may want company in your excitement. If you shut the curtains, you might recognize the wish for one ordinary evening during an unsettled week.","Who did you want beside you when the color changed?"],
        ["A fast orbit","A whole night racing by can echo the experience of watching a child grow up or seeing a long visit come to an end. Relief as the moon hurried along could point to a different wish, to get through a difficult wait.","What did you want to finish before morning?"],
        ["A moon behind glass","A window lets you enjoy the view while staying warm and unseen. If you kept trying to open it, a safe distance may have begun to feel limiting, much like following friends’ travels and wishing you could join them.","What could you have done outside that you couldn’t do inside?"],
        ["A reflected moon","In the water, a light you could never reach in the sky is close enough to touch. If you drew back for fear of disturbing it, think of a promising friendship or creative idea you’re still reluctant to test.","What happened to the image when you moved?"]
      ]
    },
    life: {
      heading: "Moonlight in everyday life",
      sections: [
        ["Missing someone","If the first thing you wanted was to call someone who lives far away, remember what you usually share with them. Perhaps it’s a running joke about the view from your street. Sending a small detail from an ordinary evening can be a way to resume a conversation without having to catch up on everything at once."],
        ["A private achievement","Imagine seeing an extraordinary sky on a night when everyone else is asleep. That mix of delight and loneliness can feel familiar after finishing a long project on your own. Think about who saw the early attempts. They may be the person most likely to appreciate why this particular evening matters."],
        ["Finding time alone","Moonlight may have made a room usable without waking anyone else. What did you do with that quiet? If it was the first time all day you could hear yourself think, try setting aside ten minutes for that same activity before the house settles down for the night."]
      ]
    },
    dreams: 'Three different views of the moon',
    cases: [
      ['moon','A wall is gone. From the open room the dreamer can see ripples on the surface of a setting moon.'],
      ['house','A flying house tilts to reveal three moons. One seems to be made of white latticework.'],
      ['comet','Three moons or three phases at once? A crowded sky makes the dreamer pause before reaching for a camera.']
    ],
    action: 'Write down one small thing you noticed today that you normally pass by. If someone came to mind in the dream, you might send them that observation and ask what they noticed today.',
    faq: [
      ["What does a huge full moon mean in a dream?","An enormous moon makes something far away feel close enough to touch. Were you drawn to a detail on its surface, or did it fill so much of the sky that you wanted to get away? Think about what has been taking up that much of your attention lately."],
      ["What if the moon disappeared while I was watching?","A moon setting slowly may give you time to say goodbye to a lovely view. A sudden disappearance can leave you searching the sky. Consider whether the ending felt expected and whether you had time to share the moment."],
      ["Why did the moon follow me?","As you moved from place to place, the moon may have been your only constant companion. Notice whether you looked back to make sure it was there or tried to hide from its light. Company and scrutiny can feel surprisingly close in a dream."],
      ["What does a broken moon mean?","A crack across something you expect to see every night can make a whole landscape feel uncertain. Did you try to catch the pieces or keep looking at the space they left? Think about a familiar routine that recently changed and what you miss about it."],
      ["What if I dreamed I was standing on the moon?","Turn your attention to the view back home. Seeing the whole Earth at once might bring relief from the small demands of the day. Searching for one particular street could reveal how much you miss the details that make a place yours."],
      ["Can a moon dream tell me when something will happen?","The phase of a dream moon can give a scene a sense of timing, but it can’t give you a dependable date for an event. If you were counting the nights until a full moon, the anticipation itself might be what you remember most."]
    ],
    hint: "How many moons could you see? What did the light reveal, and who was there?"
  },
  house: {
    lead: "Which part of the house did you recognize first?",
    overview: {
      heading: "What does it mean to dream about a house?",
      paragraphs: [
        "You can know exactly where the light switch is in a house you’ve never visited. That small certainty can make a dream house feel like yours long before you recognize anything about the building. Start with **what you knew by heart**.",
        "The place may follow rules from an earlier time. You might be paying the bills and still find yourself asking permission to invite a friend over. Remember **who had the last word** about the rooms. That can give you a way into the dream if the layout makes very little sense.",
        "Try walking through it once more in memory. Skip the floor plan for now and follow **where you felt free to settle**. Maybe the grand front room stayed empty while everyone squeezed onto the back steps. The part you called home might have been wherever you could sit without being on your best behavior."
      ]
    },
    heading: "Six houses you might recognize from a dream",
    titles: ["An old room in a new home","Finding a hidden room","A house that takes flight","A house full of strangers","Repairs that never end","Moving out of an empty house"],
    details: {
      heading: "What the rooms can tell you",
      columns: ["Part of the house","One possible reading","A question to consider"],
      rows: [
        ["The front steps","Greeting someone outside gives you a moment to decide whether to invite them in. If you stayed on the steps talking, you may have found a comfortable distance from someone you’re happy to see in small doses.","Who did you go out to greet?"],
        ["A crowded kitchen","A kitchen full of voices may bring back the pleasure of family gatherings. If every hand reached past you for a plate, consider whether you’re usually the person who makes the gathering possible while missing most of the conversation.","Did anyone save you a seat?"],
        ["A locked bedroom","Locking your own room can bring a welcome pause from other people’s needs. Finding someone else has locked it can feel like returning home after a long absence and discovering your place in the household has changed.","Whose key was in the lock?"],
        ["A basement","Going downstairs for a practical reason and finding an old possession can revive an interest you once packed away. Your impulse to carry it upstairs might tell you how much room you’d like it to have in your life now.","What did you bring back up?"],
        ["An unfinished staircase","You can see the next floor clearly but the steps end halfway up. A new role can feel like that when the destination is clear and nobody has explained how you’re supposed to get there.","Where did the stairs stop?"],
        ["A missing roof","An open sky over your bed could be a rare pleasure until the first drop of rain. The turning point may capture the moment a freer living arrangement begins to feel a little too exposed.","Were you watching stars or waiting for rain?"]
      ]
    },
    life: {
      heading: "Living with change at home",
      sections: [
        ["Returning to family","You may be the adult who organized the whole visit and still end up in your old seat at dinner, listening to everyone make decisions for you. If a childhood home dream brings that feeling back, try choosing one part of the next visit you’d like to arrange differently. Even deciding when to leave can make a difference."],
        ["Making space for two","When a partner moves in, a perfectly ordinary shelf can become a surprisingly personal subject. If the dream involved someone rearranging your belongings, identify one thing you wanted left in place. Explaining the memory attached to it may be easier than trying to settle how the entire room should look."],
        ["Settling after a move","A house can be fully furnished and still feel borrowed. Which ordinary gesture made the dream house yours? If it was hanging a coat beside the door or hearing music from the kitchen, you might try bringing one familiar habit into the new place before deciding what else it needs."]
      ]
    },
    dreams: 'When home changes shape',
    cases: [
      ['house','The roof becomes a place to ride. Holding on to a chimney, the dreamer asks the house for one more trip.'],
      ['moon','One wall is missing. Instead of looking for a way to close the gap, the dreamer steps out into the cool air.'],
      ['lotus','An old room slowly takes the place of a lotus pond. Familiar furniture reappears under the water.']
    ],
    action: 'Sketch the room from memory, including the doorway. Circle one thing you miss about being there. You might be able to bring back a small part of it, like an unhurried breakfast at the kitchen table.',
    faq: [
      ["Why do I keep dreaming about a house I used to live in?","Look for the age you seem to be inside it. Visiting as an adult with your own keys feels different from waiting for someone to let you in. An old address can help you notice how much freedom or responsibility you have now."],
      ["What if I own the house in the dream but have never seen it before?","Notice what convinced you it was yours. You might know where the cups are kept or feel responsible for fixing a leak. Those details can point toward what makes a new role feel like it belongs to you."],
      ["Why do I dream about a house with endless rooms?","An endless house can be wonderful to explore until you need to find your way back to someone. Recall the moment you stopped opening doors for fun. The difference between curiosity and obligation may explain why the very same house feels inviting one night and exhausting the next."],
      ["What if my house collapsed in the dream?","Think about where you were standing afterward and who stood with you. A sudden collapse may capture the feeling of losing a familiar arrangement. It doesn’t predict damage to your home. The first thing you tried to recover can give the scene a more personal meaning."],
      ["Why was I cleaning someone else’s house?","You may have known exactly how to make the place comfortable for them. Did they ask you to help, and did they notice when you finished? If you kept cleaning long after wanting to leave, consider how you usually decide when you’ve done enough for someone."],
      ["What does a beautiful but empty mansion mean?","Try choosing a place to sit. If you felt afraid to leave a mark on the furniture, the dream might touch on the distance between admiring a way of life and feeling comfortable living it. If you started planning a party, the space may have felt full of possibility."]
    ],
    hint: "What did the house look like? Which rooms felt familiar, and what had changed?"
  },
  train: {
    lead: "Which moment stayed with you, boarding or getting off?",
    overview: {
      heading: "What does it mean to dream about a train?",
      paragraphs: [
        "A timetable can be comforting. All you have to do is get to the right platform and someone else will take you the rest of the way. That same timetable can feel unforgiving when you’re halfway up the stairs with a heavy bag. Start with **how much time you thought you had**.",
        "Then look at the ticket. A journey you chose months ago might take you somewhere you no longer want to go. **Who chose the destination** can explain why you’re running so hard in one part of the dream and quietly hoping for a delay in another.",
        "Trains also put strangers beside one another for a little while. Perhaps you barely remember the scenery but could describe the person across the aisle perfectly. Consider **what you could say on that train** that you’d find harder to say to someone you see every day."
      ]
    },
    heading: "Six train journeys and what they might mean",
    titles: ["Arriving early","Missing the train","Riding past your stop","Changing trains","A train that won’t move","Watching someone leave"],
    details: {
      heading: "Clues from the journey",
      columns: ["Travel detail","One possible reading","A question to consider"],
      rows: [
        ["A one-way ticket","A ticket with no return date can feel like permission to linger. If you immediately began calculating the fare back, the freedom to change your mind may matter as much as the chance to leave.","Did you wish you’d booked the trip home?"],
        ["An empty carriage","A whole carriage to yourself may be bliss after a crowded day. Sitting close to the connecting door, though, could indicate how much easier it is to relax when you know someone is within reach.","Where did you choose to sit?"],
        ["A heavy suitcase","A case you packed willingly can become a burden when you have to change platforms. Think of a commitment that suited the first stage of a plan and whether it still belongs on the next leg.","What would you have left on the platform?"],
        ["A quiet carriage","When even a cough seems loud, asking for a little help can feel like an imposition. Relief at hearing another passenger speak could recall waiting for someone else to ask the question on everyone’s mind.","Who broke the silence first?"],
        ["A tunnel","Without a view you have to rely on the sound and motion of the train. If those small signs reassured you, consider what evidence of progress you can still recognize while waiting for a result.","Did you trust the route in the dark?"],
        ["A missing ticket","You remember paying, yet you can’t produce the ticket. The uncomfortable part might be having to justify your place in a group after doing all the work you were told would get you there.","Did anyone recognize you?"]
      ]
    },
    life: {
      heading: "The schedules we live by",
      sections: [
        ["Timing a career move","The last train of the night can make a job offer feel like the only one you’ll ever see. Before taking that urgency at face value, find out what actually closes when the deadline passes. There may be another intake in the spring, or the part you care about might be available through a different route."],
        ["Keeping promises","If you missed a train while waiting for a friend, you may recognize a familiar negotiation. How long do you wait before going ahead alone? Agreeing on a meeting point at the other end can keep a shared plan intact while giving each of you a little more freedom about how to get there."],
        ["A familiar commute","A carriage full of people in familiar coats can bring back an entire chapter of your life. If you no longer make that trip, think about what happened between home and work. Perhaps you miss the half hour with a book more than the destination. Where could that quiet interval fit into your day now?"]
      ]
    },
    dreams: 'A stop beyond the familiar route',
    cases: [
      ['train','The dreamer barely catches the train and misses the stop again. This time, someone at the next station seems to recognize them.']
    ],
    action: 'Put your next deadline on paper beside the reason for it. If the date came from someone else, check whether it is fixed before you reorganize your week around it.',
    faq: [
      ["What if I got on the wrong train?","Think about how you found out. A stranger pointing to your ticket might bring up embarrassment. Recognizing an unfamiliar landscape on your own may recall a quiet moment when you realized a plan was taking you somewhere unexpected."],
      ["Why would I keep returning to the same station?","A station can become familiar even when the journey changes. On each visit, notice who is waiting and whether you have a ticket. Repeatedly waiting for someone else to arrive may remind you of a decision you have put on hold."],
      ["Why did the train leave without my family?","The doors may have closed before you realized you were separated. Think about who knew the route and who had the tickets. If you were worried that everyone else would be stranded, the dream may touch on how often you’re the one who keeps a group organized."],
      ["What if the train went off the tracks?","A route that seemed settled can change in an instant in a dream. Notice whether you were trying to find out what happened, locate someone or work out another way home. A vivid derailment gives you no reason to expect a real accident."],
      ["Why was I driving the train?","From the front you can see where you’re going, but the people behind you may be out of sight. If you kept worrying about their comfort or whether they were ready to leave, consider what information you’d like from people who rely on your decisions."],
      ["What does it mean to travel backward on a train?","You may be moving toward a destination while seeing only the places you’ve just passed. Some people enjoy the long view back. Others want to turn around and see what’s coming. Which view would have made the journey easier for you?"]
    ],
    hint: "Where were you going? Did you catch the train, and where did you end up?"
  },
  mountain: {
    lead: "Were you looking at the summit or back at the people behind you?",
    overview: {
      heading: "What does it mean to dream about a mountain?",
      paragraphs: [
        "A mountain gives you two ways of measuring distance. Looking up, you can see the long way you still have to go. Looking back, you can barely make out the town where you started. **Which way you were facing** may explain why the same stretch of trail felt discouraging one moment and extraordinary the next.",
        "There’s also a difference between **wanting the view and wanting the climb**. You might dream of reaching the top by cable car and feel cheated of the walk. Or you might spend the whole ascent wishing someone would offer you a lift.",
        "Look for the point where **the group had to make a decision**. A change in the weather, a tired companion or the discovery of a second path can bring out what you were willing to give up to keep going. Who got to decide whether the summit was worth it?"
      ]
    },
    heading: "Six moments on a mountain",
    titles: ["Taking the slower trail","Reaching the summit","Slipping near the top","Turning back in fog","Climbing without a path","Flying over the peaks"],
    details: {
      heading: "How the terrain changes the climb",
      columns: ["On the trail","One possible reading","A question to consider"],
      rows: [
        ["Snow over rock","A familiar route can look completely new under snow. Following someone else’s prints might bring relief if a change at work or home has made your usual way of finding your bearings less useful.","Were there tracks you could follow?"],
        ["A well-worn trail","A worn path offers reassurance that others have made the climb. If you kept looking across at unmarked slopes, you might be curious about how much of an inherited ambition you’d choose for yourself.","Did you want to be first?"],
        ["Clouds below you","Looking down on clouds can make the effort feel worthwhile and leave your companions out of sight. A milestone can feel surprisingly lonely when the people who encouraged you aren’t there to see the view.","Who did you want to call?"],
        ["A narrow ledge","Every step demands attention when there’s barely room for your feet. A small decision can take on a similar weight when you’ve promised a result and left yourself very little time to correct a mistake.","Did you have room to turn around?"],
        ["A heavy pack","Supplies can be comforting until you realize how much of the pack belongs to other people. If handing something back made the climb enjoyable again, consider which shared task could use a fairer division.","What were you carrying for someone else?"],
        ["A cabin in sight","A light in the distance gives you a destination close enough to reach before nightfall. Walking straight past it might bring up how hard it is to take an available break when you’re measuring success by the summit.","Did you stop or walk past the light?"]
      ]
    },
    life: {
      heading: "The pace of a climb in daily life",
      sections: [
        ["A long project","If the summit kept disappearing behind another ridge, take a look at how you’ve been describing the finish of your project. “When it’s good enough” can move every time you get closer. Write down what would count as a finished first version and who needs to see it. That gives you a place to pause and look back."],
        ["Sharing the route","Perhaps you spent the climb checking whether a quieter member of the group was still behind you. On a shared project at home, you might have become responsible for noticing when everyone needs a break. Try asking each person which part they’d like to lead. Someone else may be glad to set the pace for a stretch."],
        ["Coming home afterward","You trained for the ascent, planned the route and knew where you would sleep. Now the mountain is behind you and tomorrow looks unusually empty. After a big event, it may help to arrange one small occasion to share what happened. A walk with someone who remembers when you started could give the experience a fitting end."]
      ]
    },
    dreams: 'A climb with family',
    cases: [
      ['mountain','Near the summit the snow feels like fine sand. A climber slips into a crack and calls out to their father. He comes back, but the climber’s hand is still out of reach.']
    ],
    action: 'If you needed a hand on the climb, put the request into one sentence. “Could you look at the last page with me?” gives someone a specific way to help when the finish line is close.',
    faq: [
      ["What if I only saw the mountain from a distance?","A distant mountain can be a landmark that tells you where you are. Did you feel a pull to climb it, or was seeing it enough? You may find that a long-term ambition is useful for direction even if you have no wish to start today."],
      ["Why was going down harder than climbing up?","The summit gives you a clear place to aim for. Going down may ask you to watch every step while you are already tired. Think about what still needs care after the most visible part of a project is over."],
      ["Why couldn’t I reach the top?","Did the mountain keep getting taller, or did something on the trail keep drawing you away? A changing goal and an interesting detour can both leave you short of the summit. Which part of the unfinished journey would you choose to continue tonight?"],
      ["What if I was alone on a mountain?","Being alone might give you the pleasure of stopping whenever the light changes. It might also leave you wishing for a second opinion about the route. Look for the moment you first noticed the silence and what you wanted to hear then."],
      ["What does a mountain crumbling mean?","A landmark you rely on has changed shape. Did you look for familiar people, search for another route or watch the landscape settle? Your response may recall a time when you had to make new plans after something you took for granted changed."],
      ["Why did I dream about a mountain I know?","A real place can bring back a specific season, traveling companion or version of yourself. Compare the dream with the last time you saw the mountain awake. A new path or a missing person may matter more to you than the height of the peak."]
    ],
    hint: "Where were you on the mountain? Who was climbing with you, and what happened next?"
  },
  koi: {
    lead: "Was there enough room for the fish to move?",
    overview: {
      heading: "What does it mean to dream about koi fish?",
      paragraphs: [
        "A koi pond can look like a picture until one fish changes direction and swims straight toward you. In that moment you become part of the scene. **What the fish seemed to expect from you** may be the beginning of a useful reading.",
        "Consider how you knew it was a koi. Perhaps the patch of orange behind its head brought back a particular garden, or you knew the fish by a name you hadn’t used for years. **The memory behind a marking** can be wonderfully precise, even when the rest of the dream is hazy.",
        "Then picture the space around the fish. A large koi in a small bowl might leave you looking for somewhere to put it. The same fish disappearing into a wide pond might leave you wishing it would come back. **Having room to swim** can feel different from either side of the water."
      ]
    },
    heading: "Six encounters with koi",
    titles: ["Recognizing one fish","Watching the koi scatter","Finding a koi indoors","A koi swimming upstream","Moving a koi to a pond","A koi leaps out of water"],
    details: {
      heading: "The details of the pond",
      columns: ["What caught your eye","One possible reading","A question to consider"],
      rows: [
        ["A pair swimming together","Two fish seem perfectly matched until one changes course. Watching the second slow down or go its own way might bring to mind how you and a companion adjust when one of you develops a new interest.","Who turned first, and did the other follow?"],
        ["One fish apart","A fish alone in open water may look wonderfully free. Tucked under a leaf, it might stir a wish to check on someone who’s been quiet lately, even if you’re unsure whether they’d welcome company.","Was the lone koi exploring or hiding?"],
        ["Water too cloudy to see through","A faint ripple can feel precious when you can’t see the fish. You may know that experience from tending a long project where the first small response is the only evidence your efforts are taking hold.","What made you sure the koi were below?"],
        ["A torn net","A hole in the net can mean losing a fish you meant to move or giving it an unexpected escape. Your first reaction may reveal how easily a wish to keep something safe turns into a wish to keep it close.","Were you trying to catch a fish or let it go?"],
        ["Food left floating","Food left untouched breaks a familiar exchange. If you kept scattering more, consider whether you’ve been repeating a gesture of care when what you really want is a sign of how the other person is doing.","Did you wait, add more or look for the fish?"],
        ["A reflection on the surface","Leaning in to see the fish may bring your own face into focus instead. That small frustration might recall trying to understand someone else while your worries about how you appear keep getting in the way.","Could you see the koi when you leaned closer?"]
      ]
    },
    life: {
      heading: "Small habits of care in waking life",
      sections: [
        ["Showing up regularly","A fish waiting at the same spot every morning may bring to mind a person you see only in passing. A few words at the gate can become a dependable part of a day. If you miss a connection like that, consider returning to a shared place at the hour you used to meet there."],
        ["A hobby that grew","Perhaps you meant to admire a pond and spent the rest of the dream finding a larger container. A hobby can quietly acquire a timetable, a budget and a list of errands. Think about which task you would gladly share with someone so that you could spend a little more time enjoying what drew you in."],
        ["Giving someone space","If the koi only came close once you sat still, think of a conversation in which you’ve been doing most of the talking. Letting a question hang for a few seconds may feel awkward at first. The other person might welcome a chance to find their own words before you offer another suggestion."]
      ]
    },
    dreams: 'A fish in an unlikely place',
    cases: [
      ['koi','A koi glides through the gap between a bed and a wall. The dreamer starts looking for a room where the fish might have more space.']
    ],
    action: 'Think about something you’ve recently taken on because it gave you pleasure. What does it need from you now? Set aside a little room for one recurring task before you decide to take on more.',
    faq: [
      ["Does the color of the koi matter?","Start with the reason you remember it. A flash of orange may have helped you follow one fish through dark water. A pattern you recognize from a family pond may take you back to a particular afternoon. Your association gives that color its place in the dream."],
      ["What if I was feeding the koi by hand?","Notice how long you waited for the first fish to approach. The satisfying moment may have been earning its trust. If dozens crowded your hand and the food ran out, you might recognize the strain of being needed by several people at once."],
      ["Does a koi dream mean good luck?","If you already associate koi with good fortune, seeing one may bring a real feeling of hope. What did you want to go well as you watched it? The dream might help you name a wish, though it can’t tell you how a particular event will turn out."],
      ["What if I found a dead koi?","Finding a fish you knew can feel like losing a small daily appointment. You might miss feeding it, checking for it or showing it to a visitor. If you felt responsible, remember what you actually knew in the dream before drawing conclusions about yourself."],
      ["Why was I swimming beside the koi?","Being in the pond lets you experience the movement of the group from inside. Were you able to keep up, or did the fish slow down to let you join them? You might recognize the pleasure of being included in an activity you usually watch from the sidelines."],
      ["What if the koi turned into a different animal?","Look for what stayed recognizable through the change. You might have known it by its markings or by the way it came to greet you. That continuity can be especially moving when someone familiar to you is taking on a role you’ve never seen them in before."]
    ],
    hint: "Where were the koi swimming? What drew your eye to one fish or to the group?"
  },
  forest: {
    lead: "What made you stop walking?",
    overview: {
      heading: "What does it mean to dream of a forest?",
      paragraphs: [
        "A familiar wood looks different on the way back. The branch you ducked under is behind you and the trail splits in a place you don’t remember. A forest dream can capture **the moment a familiar route becomes uncertain**, even when you haven’t wandered very far.",
        "Listen to the sounds around you. A friend calling from beyond the trees might be exactly what you were hoping to hear. It might also mean your few minutes alone are over. **Whether you wanted to be found** can change the way you understand the walk.",
        "Think about what the trees kept out. A thick canopy might hide the sky, quiet the noise of traffic or shelter you from the rain. When you picture the edge of the forest, pay attention to **what was waiting outside**. Sometimes that’s where the reason for going in becomes clear."
      ]
    },
    heading: "Six paths through a forest dream",
    titles: ["Recognizing a tree","Losing the trail","Reaching a clearing","Running through the woods","A path lit by a lantern","Building a shelter"],
    details: {
      heading: "Finding your bearings among the trees",
      columns: ["What you remember","One possible reading","A question to consider"],
      rows: [
        ["Closely spaced trunks","You might fit easily between the trees until your bag catches on a branch. A route that suits you can become difficult when you’re trying to bring every obligation from an earlier stage of life along with you.","What were you trying to carry through?"],
        ["Sunlight on the ground","Following a moving patch of sun can turn a walk into a search for the next opening. Sitting down in it instead might recall the pleasure of letting a good moment last without planning what comes next.","Did you stop in it or follow it?"],
        ["A fallen tree","A trunk across your path might force a tiring detour. The same trunk across a stream can give you a way over, much like a canceled plan that unexpectedly frees time for something you’ve missed.","Was it a barrier or a bridge?"],
        ["Footprints in the mud","Fresh tracks can make an empty wood feel less lonely. If you hurried to catch up, you may recognize the wish to find someone who has already made a choice you’re considering.","Did the tracks lead in or out?"],
        ["Birdsong going quiet","When the birds fall silent, a footstep you barely noticed becomes distinct. That change can recall a room going quiet as you enter and the uncertainty of deciding whether the silence has anything to do with you.","What sound did you hear next?"],
        ["A fence among trees","A fence can make a place you’ve been enjoying feel suddenly off limits. Finding a gate might bring the relief of discovering that a group you assumed was closed to newcomers actually welcomes a visit.","Was there a gate you could use?"]
      ]
    },
    life: {
      heading: "The woods and your waking life",
      sections: [
        ["Learning the unwritten rules","A new workplace can feel like a forest where everyone knows the shortcuts. If you spent the dream looking for a sign, try asking a colleague to walk you through one ordinary task from beginning to end. The most useful detail may be something so familiar to them that it never occurred to them to mention it."],
        ["Time away from others","A dream where you step off the path to let a noisy group go by might feel like a rare moment of peace. Look at the gaps in your calendar. Are any of them yours to use without explaining where you’ll be? A short walk between two busy parts of the day might give you a little of that quiet."],
        ["Choosing a direction","At a fork in the trail you may have wanted to know where both paths ended before choosing either. If a decision has you waiting for that much certainty, ask what you could learn by trying one option briefly. A visit, a conversation or an afternoon of practice could tell you something a map can’t."]
      ]
    },
    dreams: 'A place worth finding again',
    cases: [
      ['forest','A wish to return to a clearing makes the dreamer realize they are already dreaming. A lantern draws them deeper into the woods.']
    ],
    action: 'Name the landmark you trusted most. If you are learning your way around something new, choose one equally dependable point of reference for tomorrow, like a person you can ask or a place to meet.',
    faq: [
      ["What does a dark forest mean if I felt safe?","Darkness can feel private when you know the path by touch or sound. If you relaxed as the trees closed around you, think about where you can go to spend time away from other people’s expectations."],
      ["What if I kept walking past the same tree?","The tree may be how you discovered you were going in circles. What did you try on the next pass? If you recognize a similar loop in a decision, try asking a different question before taking the same route again."],
      ["What does a forest fire mean in a dream?","Notice how far away the fire was and what made you aware of it. A distant glow and a sudden need to find someone in the smoke can leave very different impressions. What did you most want to make sure would still be there afterward?"],
      ["Why was I looking for a house in the woods?","A house can give a long search a very specific ending. Were you hoping someone would open the door or looking for a place where nobody knew you? The answer can help you distinguish a longing for company from a wish for privacy."],
      ["What if the forest was covered in snow?","Snow can make a familiar path hard to recognize while showing exactly where you’ve been. Did you follow old tracks or enjoy leaving the first marks on an untouched surface? Think about how it felt to have such a visible record of your choices."],
      ["Why did the trees start talking?","Try remembering the sound before trying to recover the words. A chorus of overlapping voices might recall being surrounded by advice. One voice you recognized in the rustle of leaves might bring back a person you associate with a particular place or season."]
    ],
    hint: "What could you see between the trees? Were you following a trail or trying to find one?"
  },
  door: {
    lead: "Could you open it from your side?",
    overview: {
      heading: "What does it mean to dream about a door?",
      paragraphs: [
        "There are two sides to being locked out. You might be standing in the rain, hoping somebody will hear you knock. Or you might be inside at last, relieved to hear the bolt slide into place. Begin with **which side felt safe**.",
        "A door also gives you a moment to decide how much of yourself to show. You can speak through it, open it just a crack or invite someone all the way in. **How far you opened it** might say something about the kind of contact you wanted with the person waiting outside.",
        "Now picture the space beyond the frame. Perhaps you expected a kitchen and found a beach. When the surprise wears off, are you eager to explore or already checking the handle behind you? **Knowing you can return** sometimes makes it possible to enjoy the first step into a new place."
      ]
    },
    heading: "Six moments at a doorway",
    titles: ["Leaving a door ajar","Finding a hidden door","A door locks behind you","A door that won’t close","Holding a door for others","The wrong person answers"],
    details: {
      heading: "What made this door different?",
      columns: ["Feature of the door","One possible reading","A question to consider"],
      rows: [
        ["A glass door","A glass door can put you close enough to see everyone laugh without hearing the joke. Think of a time when you could follow a group’s plans from a distance but still wished someone would ask you along.","Could the people inside see you too?"],
        ["A revolving door","You have to match the pace of the people already inside. Missing your exit by a second can echo a conversation that moves so quickly you keep waiting for another chance to make your point.","Did someone else set the speed?"],
        ["A low doorway","Ducking to enter can feel playful in a childhood hideout and uncomfortable in a formal room. The difference may help you notice where you’re happy to adapt and where you feel expected to make yourself smaller.","Did you mind having to duck?"],
        ["A broken handle","The entrance is familiar and the problem is right there in your hand. You may recognize the frustration of having permission to begin a project while still waiting for something as ordinary as access to a file.","Who knew another way to open it?"],
        ["An unfamiliar nameplate","Seeing another name at an old address can make a change feel final. If you wanted to tell the new occupant about the house, you may be looking for someone to remember what happened there with you.","Did you check the number again?"],
        ["A door without a wall","A freestanding door gives you the option of walking around it. Waiting for permission anyway might reveal a rule you learned long ago and still follow even though nobody is there to enforce it.","What made you wait at the threshold?"]
      ]
    },
    life: {
      heading: "Choices and boundaries in everyday life",
      sections: [
        ["Privacy at home","Think about the difference between someone knocking and someone knocking as they walk in. The few seconds in between give you a chance to answer. If you spent the dream trying to get that pause, consider asking for one specific change at home, such as waiting for a reply before opening your door."],
        ["An invitation","Maybe the door was wide open and you still waited on the step. It can be hard to tell whether a general invitation includes you personally, especially when everyone inside seems to know one another. A message to the host asking who else will be there might give you the introductions you need to feel at ease."],
        ["Leaving an option open","If you spent the dream making sure you had a key for the way back, think about a recent offer you’ve been reluctant to accept. Find out which parts of the arrangement can be revised. Knowing you could return to your old hours after a trial period might change how you feel about trying a different schedule."]
      ]
    },
    dreams: 'A different beach behind each door',
    cases: [
      ['door','A road lined with doors offers a choice of beaches. A familiar name leads into crowded hotel corridors, and suddenly the way back matters.']
    ],
    action: 'Try naming one condition that would make a choice feel easier to live with. If you wanted to keep the way back open, you might ask to try a new arrangement for a week and set a date to review it.',
    faq: [
      ["What if the key fits but the door won’t open?","Having the right key can make the delay especially frustrating. Consider where you have done everything you were asked to do and are still waiting. What would help you find out what is holding things up?"],
      ["Why did I hear knocking but see nobody?","Listen again in memory. A familiar rhythm may have made you expect a particular visitor. An insistent knock might have felt like an interruption. Your impulse to answer, wait or walk away can tell you how welcome that contact felt."],
      ["What does a red door mean in a dream?","A red door might stand out as the one entrance you can recognize from a distance. It might also be the exact color of a place you used to visit. Start with where you’ve seen that shade before and whether it made the door feel inviting."],
      ["Why do I dream about someone trying to get in?","Listen for what you knew about the visitor. Were they asking to be let in or acting as if they already had permission? The dream may reflect the feeling of having too little say over an interruption. It can’t tell you what another person actually intends."],
      ["What if the door opened by itself?","An entrance opening just as you approach can feel like a welcome. The same movement behind your back might make you turn around to see who was there. Recall whether you had been hoping the door would open before it began to move."],
      ["Why did every door lead back to the same room?","You may have tried very different routes and still found yourself facing the same unfinished conversation or waiting person. Look for the one detail that changed each time you returned. Did you eventually do something in the room that you had been avoiding on the first visit?"]
    ],
    hint: "Where did the door lead? Who could open it, and could you go back?"
  },
  spaceship: {
    intro: 'A spaceship dream can bring the excitement of going somewhere new into conflict with the pull of home.',
    lead: 'How did it feel to look back?',
    heading: 'What happened on the spaceship?',
    titles: ['Flying the ship', 'Looking back at Earth', 'Feeling trapped'],
    scenes: [
      'Choosing a destination can feel like freedom. Being handed the controls mid-flight might echo a responsibility you never expected.',
      'Seeing Earth from above could bring fresh affection for everyday life. Was there someone you wanted to show the view to?',
      'With the whole universe outside and very little room inside the cabin, even a short stretch of privacy can feel precious.'
    ],
    dreams: 'Dreams about spaceships',
    cases: [['stranded'],['orbit-town'],['spaceship']],
    hero: 'spaceship',
    action: 'Start with the moment you remember most clearly. A sound, a face or a single feeling is enough.',
    faq: [
      ['What if I watched a spaceship take off without me?', 'Notice your first reaction as it left. Disappointment might point to a chance you wanted. Relief might suggest that someone else’s idea of adventure didn’t fit what you needed.'],
      ['Why do I keep dreaming of the same ship?', 'A spaceship may combine the thrill of distance with the need for a reliable place to live. On each visit, note who is aboard, where you’re headed and whether you can leave. The detail that changes may tell you more than the familiar ship.']
    ],
    hint: 'Where was the spaceship going? Who was with you, and how did you feel?'
  }
}));

for (const [slug,coverAlt] of Object.entries(dedicatedCovers)) {
  articles.set(slug,{...articles.get(slug),coverAlt});
}
