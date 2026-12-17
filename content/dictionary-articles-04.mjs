import {bySlug} from '../backend/dictionary.mjs';

export const homeArticles = {};

const coverDescriptions = {
  kitchen: 'A copper kettle and a white sink in a quiet kitchen with sage cabinets.',
  'childhood-home': 'An old blue front door opens onto a warmly lit hallway with a wooden banister.',
  fence: 'An open wooden gate in a fence leads onto a garden path.',
  floor: 'Soft light falls across the grain and edges of worn wooden floorboards.',
  backyard: 'A wooden swing hangs over a patch of grass behind a house at dusk.',
  attic: 'Light from a small attic window falls on storage boxes beneath the rafters.',
  bathroom: 'A white basin and brass tap against teal tile in a softly lit bathroom.',
  closet: 'Coats hang beside folded clothes in an open wooden wardrobe.',
  fireplace: 'A low fire burns in a brick hearth beside an empty chair.',
  porch: 'Wooden chairs sit under an amber porch light with rain beyond the steps.',
};

function addHomeArticle(slug, content) {
  const entry = bySlug.get(slug);
  const {overview, scenarios, details, life, stories, ...article} = content;
  homeArticles[slug] = {
    ...article,
    coverAlt: coverDescriptions[slug],
    scenarioLink: 'Find your dream scenario',
    overview: {
      heading: overview[0],
      paragraphs: article.intro
        ? [entry.meaning + ' ' + overview[1], ...overview.slice(2)]
        : overview.slice(1),
    },
    titles: scenarios.map(([title]) => title),
    scenes: scenarios.map(([, reading], index) => {
      const original = entry.scenes[index];
      return original ? original + ' ' + reading : reading;
    }),
    details: {
      heading: details[0],
      columns: ['Dream detail', 'One possible reading', 'A question to consider'],
      rows: details.slice(1),
    },
    life: {heading: life[0], sections: life.slice(1)},
    dreams: stories?.[0],
    cases: stories?.slice(1) ?? [],
  };
}

addHomeArticle('garden', {
  intro: "A garden dream can bring up an interest you’re tending, a responsibility that has grown, or a place you want to spend time in. A blooming garden may feel rewarding or demanding. An abandoned, dying, or flooded one can change what you feel able to care for.",
  lead: "What had been left to grow on its own?",
  overview: [
    "A garden can show several kinds of care at once",
    "Walk back through the garden in the order you saw it. Perhaps the neat beds were nearest the house and the first thing you wanted to touch was growing against a neglected wall. **Where your attention went** may tell you which part of the garden you valued beyond its appearance.",
    "Think about who planted it. A row you started yourself may remind you of a choice you want to keep tending. Recognizing someone else’s planting can bring up a promise you inherited, a way of caring they taught you, or gratitude that a place existed before you needed it.",
  ],
  heading: "Three ways a dream garden can grow",
  scenarios: [
    ["Finding something alive in an overlooked bed", "Did you want to water it, move it, or leave it exactly where it had survived? A plant that flourished without you can make restarting an old interest feel easier. If its survival embarrassed you, consider what you assumed needed constant work to stay alive."],
    ["Tidying the beds before company", "Notice what got pulled up. Removing a flower you liked because it spoiled a straight line may recall a recent moment when you made something less personal so other people would understand it. If you enjoyed the work, the visit may simply have given you a reason to finish."],
    ["Picking fruit before it is ripe", "If you picked it because somebody was already reaching for it, the dream may capture the urgency of acting before you feel ready. If you tasted it out of curiosity, the bite can be a low-stakes experiment. Recall whether anyone cared what you did with the rest."],
    ["Walking through a garden in full bloom", "Notice whether you could stop and enjoy it. If you rushed to photograph every bed before the flowers faded, the dream might resemble trying to preserve a good period before you have had time to live in it. If someone handed you a flower, consider whether the pleasure was partly in having something to share."],
    ["Trying to revive plants that have withered", "Check what you did first. You might water every plant, look for a single root still alive, or decide which bed to start again. Each choice describes a different kind of effort after losing momentum. In a current project, identify the part you genuinely still want to bring back."],
    ["Water floods the garden", "What happened when the water reached the roots? A short flood might be a relief after a dry spell. Losing a whole row you planted that morning can make you feel helpless. The difference may be how long a welcome change lasted and how much control you had over where it went."],
  ],
  details: [
    "What was happening in the soil?",
    ["A dry hose", "A hose connects you to a supply somewhere else. If you kept twisting the nozzle, you might recognize the fatigue of adjusting a routine when what you actually need is an hour of help or a dependable source of time.", "Did you check the tap or keep changing the nozzle?"],
    ["Unlabeled seedlings", "You may be willing to care for a new project before you know what it will become. If the missing labels made you panic, think about a situation in which someone expects progress before you know how it will be judged.", "Could you wait until leaves appeared?"],
    ["A path covered by stems", "A once-clear route has become something you have to negotiate. Walking around may feel like a considerate adjustment. Fighting through each morning may capture what it costs to keep using a habit that suited an earlier season.", "Whose feet needed that path?"],
    ["A locked greenhouse", "You can see an environment in which fragile things thrive without being able to enter it. Look for the difference between wanting the plants and wanting access to the steady warmth or shelter somebody else has arranged.", "What would you have done first inside?"],
  ],
  life: [
    "Where this dream might meet daily life",
    ["Rebuilding an enjoyable habit", "Write down one thing you used to do for pleasure and the smallest version of it you could do now. If gardening in the dream felt like an obligation, pick something that has no audience and no record to keep."],
    ["Taking care in a busy household", "List a task you routinely do before anyone notices it needs doing. If you wish someone would help, ask them to take one whole part of it this week. Agree on what finished looks like so you can stop supervising it."],
    ["Making room for a change", "If you were clearing ground, distinguish what you wanted to remove from what you hoped would grow there. In a real schedule, an empty evening may need a purpose as simple as being available to rest."],
  ],
  stories: ["A room with its own pond", ["lotus", "A pond fills an old bedroom. The dreamer enjoys the flowers until the water begins draining and the cleanup comes into view."]],
  action: "Sketch three beds labeled thriving, waiting and ready to clear. Put one current commitment in each. For the waiting one, write down what it needs and whether it actually needs that from you.",
  faq: [
    ["What if the garden was overgrown?", "Remember where your first feeling changed. If you ducked under leaves to reach a favorite bench, the abundance may have felt protective. If branches blocked a gate you needed every day, the problem may be the route."],
    ["Why was I in somebody else’s garden?", "Look for who invited you and what you were allowed to touch. Visiting can be a pleasant break from tending your own plans. Being asked to weed immediately might recall a visit that turns into work."],
    ["What if plants grew in one night?", "Return to the moment you noticed how fast they had grown. Delight might reflect momentum you want to keep. If you worried about where to put them, ask whether a recent opportunity expanded faster than the space you had to give it."],
    ["What might an empty garden mean?", "Bare ground can look like a loss or a beginning, depending on whether you saw uprooted stems or freshly turned soil. Ask whether you arrived to harvest something or to plant it."],
  ],
  hint: "Describe what was growing, who looked after it and where you stopped walking.",
});

addHomeArticle('kitchen', {
  intro: "Dreaming of a kitchen can bring up how you give and receive care, what feels like home, or how you cope when a familiar routine goes wrong. A meal waiting for you, an empty cupboard, and a stove you can’t turn off each point to a different part of the story.",
  lead: "What did you come to the kitchen to do?",
  overview: [
    "Pay attention to who is doing the kitchen work",
    "Somebody notices the pot boiling over, another finds clean plates, and somebody keeps talking in the next room. **Who sees the work** can tell you whether cooking felt like a way to take part or a reason you couldn’t join everyone else.",
    "Follow the smells and sounds before interpreting the setting. A ticking gas ring, a rice cooker opening, or a knife on a familiar board can make a room belong to a particular person. If you could name the person from sound alone, think of what it was like to be around them during an ordinary day.",
    "Give the meal its own role. Preparing food for a holiday may bring up how your family decides what to keep doing across generations. Making a sandwich at midnight can be about taking care of a need before you are ready to talk about it. For a useful waking-life comparison, keep the scale of the scene in mind. A single skipped meal and a dinner you promised to cook for twelve are different kinds of pressure.",
  ],
  heading: "Six kitchen dreams and what changes their meaning",
  scenarios: [
    ["Finding the meal already made", "You may have felt cared for until you learned the meal was something you couldn’t eat. Separate the pleasure of being considered from the feeling of being understood. A simpler question in waking life might be whether people know what kind of help makes your day easier."],
    ["Cooking while everyone else talks", "Listen for whether the conversation could reach you. A half-open door might let you contribute or leave you hearing the laughter after each joke. If you took pride in feeding people, imagine the dream continuing long enough for you to sit down too."],
    ["A recipe no longer works", "You know the motions, yet the dough never comes together. Check whether you still had the same tools and ingredients. The dream may resemble keeping an old routine in a new household, where the thing that needs adjusting is the setup you relied on."],
    ["Fire on the stove", "Go back to the first clue. If you caught a little smoke and knew which knob to turn, you may be remembering how it feels to spot a mistake early and respond. If a crowd arrived before you could see the source, the panic might belong to being watched while handling it. In waking life, compare a problem you could solve quietly with a similar one that grew harder as people started asking for updates."],
    ["An empty cupboard when everyone is hungry", "Who expected you to produce dinner, and was there anywhere nearby to get food? Running out halfway through preparing a meal may bring up the difference between needing another ingredient and needing somebody else to take responsibility. If you opened the cupboard alone and were glad to see it clean, you may be enjoying a chance to decide what belongs on the shelves next."],
    ["Back in the kitchen where you grew up", "Try to recall what you knew without asking. If you reached for a mug and found it in the right place, the room may have given you a kind of ease you miss now. If you expected to be told when to sit and what to eat, the same familiarity may bring up an old division of authority. Think about which of those routines you still choose and which you outgrew."],
  ],
  details: [
    "Tiny jobs that change the scene",
    ["One clean plate", "Deciding who gets it can highlight how you divide a limited resource. If you handed it away without hesitation, consider whether you later found what you needed or simply got used to going without.", "Who noticed your place was empty?"],
    ["The wrong pan on the burner", "Reaching for a handle and finding it hot makes a routine suddenly demand attention. Think of a process someone changed without telling you, especially if you still expected to perform the job at your usual speed.", "Who last used the stove?"],
    ["An overflowing sink", "Water piling up while you wash puts a limit on how much one person can clear. If people kept bringing cups, the important moment may be when the incoming tasks outpaced what you could reasonably finish.", "Could you ask them to stop adding dishes?"],
    ["Someone tasting as you cook", "A person dipping in a spoon can be companionable or intrusive. Note whether they asked and whether their reaction helped you enjoy the job. That little exchange can reveal what kind of involvement you welcome.", "Did you offer a second taste?"],
  ],
  life: [
    "Relating the scene to everyday care",
    ["Letting help arrive earlier", "Pick a regular job you tend to finish alone. Identify one point before the rush when someone else could join in. Inviting them when there is time to talk may feel different from calling them in after the kitchen is already loud."],
    ["Changing a shared routine", "If the equipment or people had changed, describe the job as it works now. Count the steps you still do because somebody taught you that order. Choose one step to simplify and tell anyone who relies on the result."],
    ["Remembering a particular person", "Write down the detail that made the kitchen theirs. Recreate just that detail if it feels welcome, perhaps a favorite mug or the way they cut fruit. You can decide which parts of their routine fit your own life."],
  ],
  action: "Write down who cooked, who ate, and who cleaned up. Compare that arrangement with a recent shared meal. Name one job you would like to take on or ask somebody else to do next time.",
  faq: [
    ["Why was the kitchen completely empty?", "Check whether you expected food, people, or the equipment to make something. An empty counter can be an invitation to begin. Opening every cupboard for a meal you had counted on may feel closer to disappointment."],
    ["What if the food burned?", "Recall what took your attention away. One scorched dish may resemble a job that slipped while you were enjoying yourself elsewhere. If every pot was burning as guests waited, the scene might capture how it feels to be judged on several tasks with the same deadline. Who could have stepped in before the smoke started?"],
    ["What does a messy kitchen mean in a dream?", "Check who made the mess and whose meal is over. Lively evidence of a dinner you enjoyed may feel like an acceptable cost. Scrubbing a stranger’s pots before you can make breakfast can focus the dream on work you inherited before you could meet your own need."],
    ["Why did a stranger know where everything was?", "Their ease may have been welcome if they helped, or strange if they opened a drawer you thought was private. Notice whether you ended the scene feeling supported or displaced."],
    ["Why did I cook a meal I never eat?", "The meal may carry somebody else’s tastes or expectations. Ask who chose it, who showed up, and whether you were interested in tasting it once it was ready."],
  ],
  hint: "Who was in the kitchen, what were they making, and what did you need from them?",
});

addHomeArticle('roof', {
  intro: "A roof dream can be about protection, perspective or exposure. Standing on a roof may give you a clearer view or make you aware of the drop. A leaking or collapsing roof asks a different question about how much shelter you still have and who can help restore it.",
  lead: "Did getting higher make you feel safer or more exposed?",
  overview: [
    "The roof can be shelter from below and exposure from above",
    "Start by placing yourself in relation to the roof. From a room you may hear rain and feel grateful it is staying outside. On the tiles, that same water can make getting down a matter of careful footing. **What was protecting whom** changes when you move between those views.",
    "Then look at the route up. You might climb because someone asked you to repair a leak, or discover stairs to a view you had never considered. Notice the first moment when you decided what to do up there. That choice can separate a duty you accepted from a little freedom you found.",
  ],
  heading: "Three different dreams about a roof",
  scenarios: [
    ["Looking over the neighborhood", "From above, you might finally distinguish the houses from one another or find a quiet patch of sky. Ask what you could see clearly with a little distance. If you spent the whole visit watching the edge, the cost of getting that perspective matters too."],
    ["Finding a hole during a storm", "Did you put a bowl beneath it or rush to cover furniture? Your first response can show which part of a shared situation you felt responsible for. Remember whether anyone else stopped their work when they heard the rain coming in."],
    ["Crossing to a neighboring roof", "An easy step from one building to another might feel exhilarating until you wonder whose roof you’re standing on. If the step felt familiar, consider a recent time you moved into another person’s work or responsibilities and had to find out where their rules began."],
    ["A roof collapses while you’re inside", "Recall whether you saw damage beforehand or learned about it when it gave way. Either way, the first person or object you tried to protect may tell you what mattered when the shelter changed. After the fall, did you look for help, rebuild, or discover you could move somewhere safer?"],
    ["Falling or slipping from a roof", "Notice whether the dangerous part was reaching, being hurried, or believing you were already on solid footing. If you were repairing something for someone else, the fall may highlight how exposed that work felt. Imagine what a second pair of hands would have allowed you to do."],
    ["Replacing the roof on a familiar house", "If you chose the materials, the work may feel like taking care of a place you want to keep. If the job seemed never to end, it may bring up how much effort you spend keeping something usable. What could you still do inside while the repairs went on?"],
  ],
  details: [
    "Clues at the top of the building",
    ["A slippery tile", "You can enjoy a wide view until one piece shifts under your feet. The loose tile may recall a specific detail you need to verify before you can relax into a plan that otherwise feels sound.", "Did you test the next step?"],
    ["A ladder left behind", "A route up that also works on the way down gives you a choice about how long to stay. If somebody removed the ladder, recall how quickly the adventure became their decision about your time.", "Who could put it back?"],
    ["Birds gathering on the ridge", "From below, their routine may be a pleasant sign that your house is part of a larger neighborhood. If they gathered where you needed to work, their presence may change which parts of the space feel yours.", "Could you wait for them to leave?"],
    ["Daylight around a patch", "A repair can hold while still letting you see where it was made. Consider a change in your household that has largely worked, even though a small trace of the old problem keeps catching your eye.", "Was water still getting in?"],
  ],
  life: [
    "Connecting height and shelter to waking life",
    ["Time to see the whole situation", "Describe a problem from the level of the room where it happens, then describe it as if looking down from a roof. Which people or constraints become visible in the second account? Name one person you might consult before acting."],
    ["Knowing who helps maintain shelter", "If you were making repairs alone, list the people who rely on what you keep working. Ask one of them to take a specific part of the maintenance and agree when you’ll check how it went."],
    ["Keeping a route back", "If the height was thrilling, name the way you could return. Look for a comparable safeguard before a real experiment, such as trying a different job schedule for a week with a date to check whether it suited you."],
  ],
  stories: ["Holding on to a house in flight", ["house", "The dreamer passes through a roof and grips a brick chimney as the house tilts, revealing three moons."]],
  action: "Draw the roof from inside, then draw yourself outside on top of it. Mark the safest point and the place you wanted to look from. Give yourself a small version of that change of view this week.",
  faq: [
    ["What if I couldn’t get down from the roof?", "Check whether you lacked a route or were afraid to try the one available. Those problems call for different kinds of help. In the dream, who could see you even if they couldn’t reach you?"],
    ["Why did the roof blow off?", "What happened immediately after it lifted? Someone may have scrambled to protect a bed, or stood still because the sky looked beautiful. Your first move tells you how you experienced the sudden exposure."],
    ["What if I was sleeping on the roof?", "Resting there may feel like choosing air and space. If you kept waking to every sound, think of the difference between getting away from noise indoors and finding a place where you can actually rest."],
    ["Does fixing a roof always suggest a problem?", "The repair may have been a satisfying job. Test that feeling against waking life. Did putting the last nail in leave you eager to show someone or worried that nobody would maintain it after you went home?"],
  ],
  hint: "Were you under the roof or on top of it? What could you see, fix or reach from there?",
});

addHomeArticle('wall', {
  intro: "A wall in a dream can provide privacy, block a route, or define a space you share. Notice what changed when the wall appeared or came down. Being relieved to close off a noisy room can feel very different from finding a familiar person on the side you can no longer reach.",
  lead: "What could you still see or hear through the wall?",
  overview: [
    "Start with what the wall lets through",
    "A wall can make a room usable, give a voice privacy, or cut off a route you used to take. Look at **what changed on either side**. Did somebody gain a quiet room while someone else lost daylight? That trade can make the scene easier to understand.",
    "Try to remember whether the wall was solid, thin enough to hear through, or missing a section. You might care about being able to hear a person without having to answer them. Or you may have wished they could hear one sentence even if the wall stayed in place.",
  ],
  heading: "Working beside, across and through a wall",
  scenarios: [
    ["Choosing a color together", "Notice who got to make a final change after you had started. The shared painting may bring up a time when you could negotiate a common space with somebody. If you painted over their choice while they were out, ask what request felt harder to make out loud."],
    ["A friend on the far side", "A voice coming through may offer enough company for the moment. If you kept pressing your ear against the plaster to make out their words, consider whether a relationship has become mostly guesswork. Recall whether you asked for a door or settled for listening."],
    ["A wall disappears from your house", "Check what came in first, such as cool air, an audience, or a view you had forgotten. The room may become larger and less sheltered at the same time. How you responded can help you describe a change you wanted only under certain conditions."],
    ["Standing in front of a wall that blocks the way", "Picture what you came there to reach. A shortcut to home and a path to a person you’re worried about give you different reasons to keep trying. If you could walk around but stayed at the wall, consider what would have felt lost by taking another route."],
    ["A wall falls between two rooms", "Check who crossed the open space first. You may feel closer when you can finally see each other, or uncomfortable once there is nowhere to finish a conversation privately. Ask what you would want the new room to make possible and where you would still want some separation."],
    ["Building a wall with your own hands", "Recall whether you liked the part that already stood and when you knew it was high enough. Muting noise is a goal you can check. If you kept building because someone on the other side might climb over, think about what would have made you trust the boundary enough to stop."],
  ],
  details: [
    "What changed where you met the wall?",
    ["A hairline crack", "A tiny crack can become the only thing you see once you notice it. If it stayed the same, examine how much of the dream you spent waiting for it to widen. You may remember a recent worry that took up more of your attention than its evidence warranted.", "Did it change size while you watched?"],
    ["Two layers of wallpaper", "Peeling away a paper you disliked may reveal a pattern you remember fondly. In a familiar place, discovering a past choice can bring affection and regret close together, especially when you have to decide which layer to keep.", "Which layer looked more like the room you knew?"],
    ["A door outlined in chalk", "Marking a route before it is available can feel hopeful. If you tried to open the drawing, think about a plan whose next step you can picture clearly even though nobody has agreed to make it possible.", "Who would have to cut the opening?"],
    ["Ivy across the bricks", "A wall hidden under leaves may feel less forbidding without becoming easier to cross. Consider whether a difficult arrangement has become pleasanter on the surface while still asking you to find another way around.", "Could you find the edge under the leaves?"],
  ],
  life: [
    "Where to look for a similar boundary",
    ["Protecting useful quiet", "Name one time of day you need fewer interruptions. Say when you will be available again and what counts as urgent. The agreement can protect concentration without requiring other people to guess when to knock."],
    ["Opening a conversation", "If the voice through the wall was difficult to hear, choose one thing you want to understand. Ask a short question that leaves room for the person to tell you what happened. Notice which parts you had been supplying from your own expectations."],
    ["Renovating a shared agreement", "When a wall in the dream belonged to everyone, note who had a say in the changes. Before rearranging a shared rule, ask each person what they use it for. You may need to preserve one part while changing another."],
  ],
  stories: ["A room open to the moon", ["moon", "One wall is gone. Cool air enters the room and the dreamer steps out to see how close the moon has come."]],
  action: "Draw a line and write what you were protecting on one side, then what you were trying to reach on the other. Add a doorway only where it would serve both purposes.",
  faq: [
    ["What if a new wall blocked a familiar route?", "Consider who built it and whether they knew you used that path. The feeling of being overlooked may matter more than the detour, especially if the dream gave everybody else another way through."],
    ["What if I could walk through walls?", "Notice whose walls you crossed and whether anyone minded. Moving freely may feel like getting past a delay. If you startled somebody, the dream may also make you aware of privacy you normally respect."],
    ["Why did I lean on a wall that collapsed?", "Think of the first thing you assumed could hold you. A collapsing surface can resemble discovering how heavily you depended on an arrangement that nobody had agreed to maintain."],
    ["Why could I see through it but not cross?", "You might have felt comfort at being able to watch a familiar person. If you were trying to help, the same clear view could make your lack of access feel sharper. Recall what they did when they saw you."],
  ],
  hint: "Describe what was on each side of the wall and what could pass between them.",
});

addHomeArticle('bedroom', {
  intro: "A bedroom dream may be about rest, privacy, closeness, or who gets access to your personal time. Returning to an old room can bring back a familiar feeling. Finding someone in your current room or discovering the door won’t lock can change what you feel able to do there.",
  lead: "At what point could you relax?",
  overview: [
    "A bedroom reveals what follows you into your own time",
    "A bed you recognize before you see the room may carry a memory of how it felt to stop watching the clock. A comfortable bed can still be hard to use if you’re listening for somebody in the hall. Begin with **what kept you awake inside the dream**.",
    "Compare the room you found with the one you expected. A changed blanket can bring pleasure if you chose it. It can feel intrusive if it was folded over a pile of letters somebody has read. Your reaction can help identify what you consider yours to change.",
    "Look for the difference between access and closeness. An invited guest who waits until you’re ready may make you feel understood. A person you love standing there before you’re dressed can still make you need a minute alone. For a waking comparison, identify the ordinary action their presence changed, such as getting dressed, sleeping, or leaving something where you could find it later.",
  ],
  heading: "What interrupted the feeling of being in your room?",
  scenarios: [
    ["Back in an old bedroom", "See whether you fit the space at your current age. You may be glad your feet still know where to find the floor in the dark. If the room feels smaller, ask what access to quiet or independence you gained since the last time you lived there."],
    ["A meeting at the foot of the bed", "Who seemed to find this arrangement ordinary? You may have been speaking confidently while feeling unable to ask everyone to leave. Set beside a current routine, that gap can help you name when work starts to feel entitled to an answer."],
    ["The door won’t stay closed", "Listen to what you heard each time it swung back. It may have been a child you were already listening for, or voices that didn’t need your attention at all. Those are different reasons for feeling that you cannot take a break."],
    ["Someone is already in your room", "What mattered when you recognized them? If you were pleased to see a friend and offered them a chair, company may have been exactly what you wanted that night. If their bag was on your pillow or your drawers were open, the emotion may concern what they assumed they could use. Name the specific permission you would have wanted them to ask for."],
    ["The bed or furniture has been rearranged", "Try walking the route your body expected, from the door to the light switch. A helpful change might make a new morning routine possible. If you reached for a lamp you use when you wake at night and couldn’t find it, the discomfort may be about changes made without consulting the person who depends on that arrangement. Notice whether you wanted the old layout or a say in the next one."],
    ["Lying in bed without being able to sleep", "Was the problem a noise you expected to stop, a thought you kept returning to, or a person you felt responsible for? If the noise stopped and you still watched the door, the habit of staying alert may be part of the scene. Separate what the bedroom could provide from what would have helped before you got into bed."],
  ],
  details: [
    "What changed around the bed?",
    ["The bed faces the window", "Changing the view may offer a softer beginning to the day. If it exposed you to a building opposite, the same move might make you wonder where you can be seen while you are off duty.", "Did you open the curtains or close them?"],
    ["Furniture moved during your absence", "Even a better arrangement can feel wrong when your body expects the light switch somewhere else. Think of a change that affected your daily routine before anybody gave you a chance to try it.", "Who decided where the furniture went?"],
    ["A bed made for a guest", "Fresh sheets can say somebody has made space for you. If you felt unable to leave a book on the nightstand, you might be balancing gratitude with the wish to feel at home.", "What did you hesitate to put down?"],
    ["A sound under the bed", "Finding a source can end the work of listening. If you never looked, think about whether you needed help to investigate or permission to sleep through a sound you had heard before.", "What finally made you move?"],
  ],
  life: [
    "Give the room a purpose in your waking routine",
    ["Letting the day end", "Pick one message or unfinished task that travels to bed with you. Give it a place to wait, such as a note with the next morning’s first action. Try a closing time your coworkers or housemates can predict."],
    ["Sharing a room without sharing every moment", "Name an ordinary private activity you miss, from reading to sitting quietly. Ask for a short and specific stretch of time. Explain how the other person can reach you if they really need you."],
    ["Keeping a comforting detail", "If you liked being back in a former room, describe the smallest detail that helped. You may be able to turn down a light or swap a blanket without trying to recreate everything about that time."],
  ],
  stories: ["Two bedrooms changed by water", ["lotus", "Water and flowers fill an old bedroom, until the dreamer notices what the room will need once the water drains."], ["koi", "A fish swims in the narrow space beside the bed. The dreamer wonders where it would have more room."]],
  action: "Write down the first thing you noticed in the room and the first interruption. Choose one cue that would make it easier to finish the day and try it for one evening.",
  faq: [
    ["Why did my childhood bedroom look the same?", "A familiar arrangement can help you recall choices you used to make without thinking. See whether the dream let you use the room as you once did or made you compare that freedom with what you have today."],
    ["What if I shared the room with a stranger?", "Consider how you learned what they expected. If they set out two lamps, the room may have felt generous. If they read your things, the same proximity might have felt like a boundary you needed to name."],
    ["Why was my bed missing?", "Look at what occupied the floor. A desk, storage boxes and a clear space each change what the room is for. What did you need to do there when you noticed the bed was gone?"],
    ["What if I was trying to hide in my own bedroom?", "Consider what was supposed to happen if someone found you. Hiding to delay a conversation may feel like buying time. Retreating after you already asked to be left alone can bring up the difficulty of getting a clear boundary respected."],
    ["What if the window was open all night?", "Notice what reached you. A breeze, traffic, and another person’s voice can make the same opening feel restorative, distracting, or unexpectedly companionable."],
  ],
  hint: "Whose bedroom was it, what was different, and could you rest there?",
});

addHomeArticle('childhood-home', {
  intro: "Dreaming of your childhood home can bring old family roles, habits, or feelings of belonging into your present life. Walking in with your own key, finding another family inside, or returning to a house that has changed can each bring up a different part of what home meant to you.",
  lead: "How old did you feel when you arrived?",
  overview: [
    "Returning to a house you remember with your whole body",
    "You might find the kitchen in the dark or step over a door frame that no longer exists. **The route you remember by heart** can help you recall what you used to do without thinking, down to which door you closed when you wanted quiet.",
    "Try to notice which version of you the house expected. If you waited for permission to open a cupboard you pay for in waking life, the dream may let you feel an old role directly. If you gave someone else a tour, you may be deciding what that place means from a newer vantage point.",
    "Check whether returning felt comforting, painful, or both. A recognizable garden may be welcome even if you didn’t feel at ease with the people inside. A home you loved may also bring up grief if somebody who made it feel safe isn’t there. Naming the particular person, rule or room you wanted to see again can make the feeling clearer than trying to decide how you feel about your whole childhood.",
  ],
  heading: "Returning, showing someone around and staying overnight",
  scenarios: [
    ["Taking a visitor through the rooms", "Where did you stop to tell a story? You might have shown a partner an ordinary corner where everyone used to leave their shoes. What you wanted them to understand may be a family rule or a daily kindness that never sounds quite right in the abstract."],
    ["Finding another family at home", "Their use of the rooms can be jarring if you pictured the place waiting as you left it. If they invited you in, did you feel your memories had a place there? You may be able to care about a setting that now belongs to somebody else."],
    ["Staying the night as an adult", "Think about what you brought with you and what the house already provided. Finding a coat you grew out of may be strange in a room where you are glad to find your old lamp. The dream can hold affection for a place alongside differences you would insist on today."],
    ["Finding the house rebuilt or demolished", "You may still recognize the route from the street even when the rooms are gone. If you felt relieved to see a brighter house in its place, consider what you would be glad for someone living there now to have. If you tried to point out where a lost room used to be, the dream may touch the wish to have someone understand a memory they can’t physically visit with you."],
    ["Finding a room you never knew was there", "Check whether you opened it at your current age or felt like a child somewhere you weren’t allowed to go. Curiosity may come from realizing you can explore the place on different terms now. Fear might come from expecting the old rules to be enforced. Who could have stopped you, and could you still choose to leave the room?"],
    ["Being asked to follow an old family rule", "Maybe you were waiting to speak until a certain person finished, even though you’ve made your own decisions for years. The dream gives you a concrete way to notice where a habit still comes back quickly. Try locating the moment you had a choice. What would it be like to speak with the voice you use today, and who in the room would be most surprised to hear it?"],
  ],
  details: [
    "Details that tell you which years you are visiting",
    ["A familiar key", "Having the key can feel like lifelong permission. If you chose to knock anyway, you may have been recognizing a different owner or a change in what belonging there means to you.", "Did you want anyone to know you had arrived?"],
    ["A room in the wrong place", "A kitchen upstairs might make you stop before following your old morning route. Notice what you had to do differently to reach the person you expected to find there.", "Could you still go through the house by memory?"],
    ["An object left in a drawer", "A school badge or ticket puts the memory at a particular age. Ask what you believed was about to happen in that year. The object may bring up anticipation you can still recognize, even if the plan changed.", "Who would remember why you kept it?"],
    ["A missing part of the house", "A missing room can be hard to explain to someone who is seeing the place for the first time. If you kept describing what should be there, the dream may capture the wish for someone to recognize a loss they never witnessed.", "Were you looking for something or trying to show somebody?"],
  ],
  life: [
    "Working with a memory you can feel again",
    ["What you want to carry forward", "Choose one ordinary thing that worked well in the house, such as leaving a light on for whoever came back late. Decide whether it would help the people you live with now and try it once."],
    ["Making choices at your current age", "Write a sentence you felt unable to say in the dream. Rewrite it into something you could say today without demanding that somebody agree with your account of the past."],
    ["Making peace with an incomplete memory", "Draw the layout and leave space wherever you don’t remember. If it feels welcome, ask someone who lived there what they remember about one corner. Let their memory add another angle without requiring you to discard your own."],
  ],
  action: "Draw a route from the front door to the room you went to first. Mark the age you felt at each turn, then circle one place where you made a choice you would still make today.",
  faq: [
    ["Why did the house seem much smaller?", "Try locating the exact point where you noticed the scale. You may have reached a latch you once couldn’t touch. That moment can make changes in your ability or independence feel especially concrete."],
    ["What if I left and later came back?", "Look at what changed between visits. Retrieving a thing you forgot can feel very different from returning because the outside world seemed less welcoming than you had hoped. What did you want the second time?"],
    ["Can I miss the house if I disliked living there?", "Yes. You may miss a view from a window, an animal that lived there or a small daily routine. Start with that detail. Being attached to it leaves room for the other things you remember."],
    ["Why do I keep dreaming about my childhood home?", "Compare two visits from memory. Were you always trying to get in, or have you gone from being a child in the house to showing it to someone else? Repetition gives you another look at the same setting, and the differences can show where your relationship with it is changing."],
    ["What if I couldn’t find the house at all?", "Note which landmarks remained. A bus stop or a garden wall may help you see what you were using to find your way back. If someone nearby recognized you, the sense of return may have had more to do with being remembered."],
  ],
  hint: "How old did you feel there? Which part changed, and which part did you know by heart?",
});

addHomeArticle('fence', {
  intro: "Dreaming about a fence can bring up who gets access to a shared space, who makes the rules, or what feels safe inside a boundary. An open gate may welcome you, while a locked gate or a moved fence can change how much choice you have about crossing.",
  lead: "Who could talk, see or cross from either side?",
  overview: [
    "A fence makes the terms of being neighbors visible",
    "A fence with a gate means something different from a fence with the same board nailed across every opening. Look for **where you were supposed to cross** and whether you wanted to. A board high enough to stop a dog may still leave plenty of room for a conversation.",
    "Notice whose side you stood on when you first saw it. Inside, you might be glad a child can play safely. On the street, the same fence might tell you that you can’t cut through as you used to. Both views can matter when you’re making sense of space you share with other people.",
  ],
  heading: "When a fence lets a relationship through",
  scenarios: [
    ["Talking over the fence", "Did you lean in as somebody began speaking, or stand back so you could end the conversation when you needed to? The fence can make an easy kind of contact possible. Consider whether a similar amount of closeness feels comfortable in a current relationship."],
    ["Finding a gap closed", "Remember whether you used the gap openly or hoped nobody would notice. You may miss the shortcut, feel relieved that there is now a clear rule, or want a conversation about who decided. Those responses point to different things you might ask for."],
    ["Patching the fence together", "Look at the point where both people had to hold a board. Shared maintenance may be easier than deciding where the line should go. The part of the job that produced an argument can tell you what each person was trying to protect."],
    ["A locked gate stops you", "Try to remember who you would normally ask for the key. If you could see friends waiting inside, what hurt may be the sense that you didn’t know the terms of joining them. If you were relieved to go elsewhere, the gate might have made a decision you were tired of making."],
    ["Climbing over a fence", "Did you climb to reclaim something or because you could see a quicker route? Notice whether you worried about being seen at the top. Your reaction may resemble taking an initiative you were proud of or getting around a rule you expected to have to explain afterward."],
    ["Finding the fence lowered overnight", "A lower fence might make it easier to wave and harder to keep a pet inside. Both reactions can fit the same dream. In a shared arrangement, name one activity you would enjoy with more access and one where the existing limit still helps."],
  ],
  details: [
    "What did the fence let you do?",
    ["A latch out of reach", "A route may be obvious and still unavailable to you. Being able to watch others open it can make the problem feel less mysterious and more about who has been given access.", "Who could reach it easily?"],
    ["A dog slipping underneath", "A barrier designed for people can miss what a small animal sees. If you chased the dog to keep it safe, think about an agreement that sounds clear until a particular person has to live with it.", "Was the dog trying to leave or visit?"],
    ["A transparent wire fence", "Being able to watch activity across a line may feel friendly, or make it difficult to stop thinking about what you cannot join. See whether the view kept you company or kept you waiting.", "How long did you stay to watch?"],
    ["Fresh boards on only one side", "A fence can look finished to one neighbor and unfinished to the other. That mismatch may recall a change that solved somebody else’s immediate problem and left part of the work with you.", "Which side did you spend the most time looking at?"],
  ],
  life: [
    "Putting a useful boundary into words",
    ["An easy way to end contact", "If talking over the fence felt good, try an invitation with a natural end, like walking to the corner together. Decide when you’ll leave before you begin, so you can pay attention while you’re there."],
    ["Access somebody used to assume", "If a closure surprised you, describe the specific route that changed. Ask what made the other person close it before you propose a new agreement. Some disagreements are easier to discuss once there is a gate everyone can identify."],
    ["A repair you both depend on", "List the jobs attached to a shared rule, including who explains it to visitors and who notices when it stops working. Choose one job to share more explicitly."],
  ],
  action: "Draw the fence with one gate and mark which way it opens. Write one situation in which you’d open that gate and one in which you’d let it stay shut.",
  faq: [
    ["Why was I climbing a fence instead of using the gate?", "Check whether you knew about the gate. You may have thought an ordinary route was unavailable or genuinely preferred the climb. Notice what you expected would happen if you asked to use it."],
    ["What if the fence fell over?", "Check who moved first after it fell. You might have rushed for safety, or stood back and enjoyed an unexpected view. That immediate reaction can show what the fence had been doing for you."],
    ["What if I built a fence around myself?", "Recall what you hoped would stay outside and what you took in with you. A gate that opens from your side might suggest you wanted control over company, even if you were glad to be alone for a while."],
    ["Why was I stuck between two fences?", "Two boundaries can work for the people who made them and leave very little room between. If you recognized the owners, you might ask whether their separate expectations leave you a clear way to move."],
  ],
  hint: "Find the fence line in your memory and describe who could cross, call through or close it.",
});

addHomeArticle('floor', {
  intro: "A floor dream can be about steadiness, safety or how much effort it takes to move. Warm boards, a tilted room and a floor that caves in offer different clues. Begin with what you expected your next step to support and how you reacted when the surface changed.",
  lead: "What could you rely on underfoot after your next step?",
  overview: [
    "Read the floor through your feet",
    "You may have found out more about the ground from a cold heel than from looking at the room. Recall **the first step you had to think about**. Something ordinary became unpredictable, or your body finally trusted a place enough to stop checking.",
    "Try to name who could feel the same thing. A sloping floor with everyone bracing against the wall gives you a shared problem. If you alone noticed the tilt, you may recognize the effort of explaining a difficulty that other people can comfortably walk past.",
  ],
  heading: "What happens when the surface changes?",
  scenarios: [
    ["Warm boards under bare feet", "Notice whether you remembered putting your shoes aside or discovered they were gone. You may have chosen to settle in or felt relieved that vulnerability was possible there. If others sounded annoyed by your shoes at the door, remember whether you felt welcomed once you took them off."],
    ["A slope only you can feel", "The way you compensate can be more revealing than the slope. Were you gripping furniture, pretending it was normal, or trying to show somebody where to stand? Imagine what one small adjustment would have done for your balance."],
    ["A board comes loose under your step", "Observe whether the gap reveals a safe lower room or somewhere you can’t see. Worry might be about the next step or about everyone following the route after you. Ask what the dream allowed you to check before you had to move."],
    ["The whole floor falls away", "Where did you look as it gave way? Reaching for a person can feel different from grabbing a beam you trusted more than the ground. When thinking about waking life, name the first support you would still have if one familiar arrangement failed."],
    ["Cleaning a floor as footprints reappear", "A single muddy print gives you a clear job. A fresh trail from the door every time you turn around can make the job feel endless. Recall whether you could keep a clean patch for yourself or whether what you needed was cooperation from the people walking in."],
    ["Trying to walk across broken tile barefoot", "No one may have noticed how slowly you had to move. Check whether they could step freely because they had shoes. The difference can help you identify what preparation, information or protection would make the same route easier for you."],
  ],
  details: [
    "Where you put your weight",
    ["A single creaking board", "Knowing where a sound will happen can help you move confidently at night. If someone expected you to be silent, avoiding the board could feel like knowing just how to keep from disturbing a person.", "Who did you hope wouldn’t hear you?"],
    ["Dust where a rug used to be", "The clean outline shows that something stayed in place for a long time. You might be seeing evidence of a habit you only noticed after it ended, and deciding whether to fill the space again.", "What did you expect to find under its edge?"],
    ["A reflection in polished tile", "An immaculate surface may make you feel proud or afraid to leave a mark. Check whether people could actually use the room, especially if they changed how they walked to preserve its appearance.", "Could you walk across without wiping your feet twice?"],
    ["A loose mat at the entrance", "A small danger in a familiar doorway can demand attention on every visit. If you moved it in the dream, consider whether a minor fix in your daily environment could save repeated effort.", "What stopped somebody from fixing it before?"],
  ],
  life: [
    "Find a steadier place to stand",
    ["Spot one reliable routine", "Name something in your day that usually holds whether or not anybody is watching, like a quiet walk or a predictable check-in. Keep a little time for it when you are planning a difficult week."],
    ["Explain friction others miss", "Describe a recent situation as if showing where the floor tilts. If a task is difficult at one particular step, point out what happens there and which change would make that step easier to use."],
    ["Make the rooms work for their users", "If you spent the dream cleaning or tiptoeing, ask what you wanted the space to be used for. Find one household or work rule you can adjust so people can participate without constant vigilance."],
  ],
  action: "Write down where you were standing before you noticed the floor. Describe the first change you made to your posture. What equivalent support could you add to a routine this week?",
  faq: [
    ["What if the floor felt like it was moving?", "Recall the moment you realized the room itself was moving. If the floor stayed steady beneath you, the dream may be giving you a stable place within a change you couldn’t control."],
    ["Why was there no floor at all?", "You might have stopped in a doorway expecting the ordinary next step. What let you tell whether it was safe to go on? Pay attention to whoever or whatever offered another footing."],
    ["What if I was sweeping somebody else’s floor?", "The sound and pace of sweeping may have felt soothing. If you kept finding more mess left by others, compare who made work for you and who noticed when it was done."],
    ["Why did the floor become grass?", "Think of how the change felt underfoot. Grass could be a relief if you had spent the dream standing on tile. If you needed to keep a room dry, the new surface may have made you imagine different work."],
  ],
  hint: "What was beneath your feet, when did it change, and who else could feel it?",
});

addHomeArticle('backyard', {
  intro: "A backyard dream often starts with what you do where fewer people can see you. Finding an old swing, welcoming strangers out back, or discovering that the boundary has moved can bring up play, privacy, and control over your own time.",
  lead: "What could happen out back that couldn’t happen at the front?",
  overview: [
    "Remember what the yard was used for",
    "A backyard can hold games, drying laundry, a quiet conversation or things the household hasn’t found a place for. Notice **what was allowed to stay unfinished** there. Finding a half-built ramp might bring back the pleasure of working without an audience.",
    "Look back at the house from the yard. Were curtains open, was somebody calling you inside, or could you decide when to come back? The relationship between the room indoors and the open air can show how much freedom the yard gave you.",
  ],
  heading: "Backyard scenes built around freedom and access",
  scenarios: [
    ["Finding a swing or a chalk line", "What age did you feel when you were given a turn? Making up a game may recall a group in which you got to shape what happened. If you recognized writing on the ground and never got to play, ask what belonging would have looked like there."],
    ["A neighbor moves the boundary", "Figure out what was lost, such as a patch of sun, a tree you cared for, or access to a shed. The change may have bothered you because nobody consulted you even if you could have lived with the new line."],
    ["The gate opens onto a party", "You might have enjoyed people finding a casual place to gather. If you had to find chairs for everybody while nobody asked whose yard it was, the scene may help you name when a surprise visit starts to become a job."],
    ["A stranger or animal crosses into the yard", "Look at how close they came to the back door and what you did before trying to get them to leave. Watching a fox from inside might be a welcome surprise. Finding somebody standing next to your open door might make you look for a way to choose how close they can get."],
    ["Digging something up behind the house", "If you had been looking for a lost object, the place you found it might bring back an earlier use of the yard. If you uncovered something by accident while planting, think of a current project that has brought a forgotten obligation or pleasure back to the surface."],
    ["Exploring a backyard that goes on for miles", "The distance can give you room to wander until you lose sight of the house. If you were exhilarated at first and uneasy later, mark where that change happened. What reassurance would let you keep the freedom without having to go all the way back?"],
  ],
  details: [
    "What was waiting outside the back door?",
    ["A muddy trail", "A worn line across the grass can show where people or animals go when nobody directs them. If you protected the grass with boards, think about a repeated need you might accommodate instead of explaining it away.", "Who used the trail most often?"],
    ["A shed you cannot open", "You might know that the tool you need is close by without being able to reach it. Remember whether you wished for a key, wanted somebody to show you how to use what was inside, or considered buying a tool of your own.", "What job were you trying to do?"],
    ["A light on the back step", "The small circle of light may tell you how far you can go while still feeling connected to the house. If someone turned it off, recall whether that felt like a bedtime cue or the end of a welcome.", "Did you want to go inside?"],
    ["An old toy half buried", "You may be recovering something you set aside because you needed the room for other things. If you brushed off the dirt, consider whether the activity itself appeals now or you simply wanted to recognize it.", "What did you do with the toy after finding it?"],
  ],
  life: [
    "Make room for something that happens offstage",
    ["Unscheduled time", "Recall the last time you were free to change your mind halfway through a plan. Try leaving a small gap in your next free afternoon and choose what to do only after it begins."],
    ["Sharing space on purpose", "If people came through an open gate, decide when you enjoy their presence and when you want quiet. A clear invitation for one time of day can make it easier to enjoy both."],
    ["Projects you tucked away", "Choose a half-finished thing you keep seeing. Give it a place where you can use it for ten minutes, or decide to pass it on. Clearing a route to the shed may matter more than cleaning up the whole yard."],
  ],
  action: "Sketch the yard in relation to the back door. Mark a corner you kept for yourself and somewhere you wanted company. Think of one part of your current week that could serve each purpose.",
  faq: [
    ["Why did the yard seem much bigger?", "Find what you were able to do with the extra room. A longer path to run may feel like freedom. A larger lawn to keep tidy may feel like a task that expanded while you weren’t looking."],
    ["What if wild animals came behind the house?", "Check whether you wanted them to stay and how close you were willing to go. Watching one from a step can be inviting. Gathering pets indoors tells a different story about your responsibilities."],
    ["Why was there a stranger digging?", "Recall whether they asked you or looked like they knew what to do. You may be thinking about a part of your life where another person began work before you had decided how to use that space."],
    ["What if I found another house behind ours?", "Explore what that second house offered. If you could go back and forth easily, it may give you a concrete way to imagine living with more flexibility. If one door locked behind you, think about what you had to give up to enter."],
  ],
  hint: "What was happening behind the house, who could get there, and did you want to be seen?",
});

addHomeArticle('basement', {
  intro: "A basement dream can bring attention to stored memories, practical work you rarely see, or something that has been hard to investigate. Compare going down by choice with getting locked in, hearing a noise from above, or finding water rising toward the stairs.",
  lead: "What drew you downstairs, and what could you see once you got there?",
  overview: [
    "The basement is often part of the work that keeps a house going",
    "Look at what the lower level was for. Hot water, a tool bench or bins of old papers may all sit under the rooms people spend their time in. **What the house depended on** gives the setting a more personal meaning than darkness alone.",
    "Count the steps you could see on the way down. If you knew where to put your hand in the dark, the stairs might have been familiar even when what waited below was surprising. Notice whether you brought a light, called somebody, or already knew the way back upstairs.",
  ],
  heading: "Following a sound, finding a workspace and checking the foundation",
  scenarios: [
    ["Discovering a bright workshop", "Which tool did you reach for without asking? It could recall a practical skill you miss having time to use. If you kept checking whether you were allowed in the room, the next question is who you thought owned the right to use it."],
    ["Hearing a noise through the floor", "When you went down, it may have turned out to be the heating system starting or water dripping near the stairs. Pay attention to the feeling as the sound gained a source. What had you been imagining while you waited?" ],
    ["Water reaches the first stair", "The basement may hold objects you only remember when they are threatened. Think about what you moved upstairs first. If you tried to save everything alone, the distance between one trip and the next might bring up the need for help."],
    ["Someone locks the door at the top", "If you could tell who closed it, ask whether you felt forgotten, deliberately kept there, or simply unsure what had happened. Calling upstairs and getting no answer may matter more than the lock itself. Think of one situation in which you need a clearer way to ask for help."],
    ["A secret room opens beyond the storage", "Your first impression may depend on whether the room looked used. An old workbench with worn tools could make an inherited skill feel present. An untouched room you can finally explore might be about what you would try with more space and fewer interruptions."],
    ["Searching the dark with a weak light", "Pay attention to what you decided to check first. If you wanted to know whether a noise came from a pipe, you needed a different kind of light than if you were trying to remember where a keepsake went. Identify the one question you most wanted answered."],
  ],
  details: [
    "What helps you get your bearings downstairs?",
    ["A bare light bulb", "A single light may let you see your task without showing the rest of the room. If you were content with the small circle, a limited next step might feel possible even while the wider situation is hard to judge.", "What could you work on within the light?"],
    ["A shutoff valve", "Knowing how to stop something can relieve pressure immediately. If you searched for the valve and could not identify it, consider whether a process in daily life has an agreed way to pause.", "Did anyone know which way to turn it?"],
    ["Unopened boxes", "Boxes can keep things accessible or postpone a decision for years. Notice whether you knew what was in them and whether you were pleased or bothered when somebody wanted to open one.", "Whose name was on the box?"],
    ["A door to the outside", "A lower room with its own exit changes how long you’re willing to stay. Finding the door can recall a responsibility that became easier once you knew which part was yours and when you could leave.", "Did you try the latch?"],
  ],
  life: [
    "Where lower rooms meet daily responsibilities",
    ["Make an overlooked job visible", "Name one background task you maintain that other people rarely see. Write down what it prevents and how often it needs doing. Decide who could learn it so you aren’t the only person who can respond."],
    ["Investigate something small first", "If a mystery sound bothered you, distinguish the clue from the explanations you imagined. Choose a question you can answer directly or find one person who understands that part of the situation."],
    ["Recover a skill at its own pace", "Choose one object on the imagined workbench. Think of a real project you could use it for in half an hour. A small repair may feel more satisfying than committing immediately to the whole workshop."],
  ],
  stories: ["The basement inside a maze", ["maze", "A chase moves through a parking garage and a succession of rooms, including a basement. Each passage changes where the dreamer has to look for a way out."]],
  action: "Write down what sent you downstairs and what you found once you looked. Identify a real responsibility you'd like to examine in the company of somebody who can share the work.",
  faq: [
    ["Why did the basement have another basement?", "Consider whether each level took you farther from safety or farther into a place you were curious about. If you could turn around at every landing, the depth may describe how much you wanted to investigate."],
    ["What if I was locked downstairs?", "Remember whether somebody held the key or the door simply stuck. Being unable to leave can help you describe the difference between relying on someone to let you go and needing a practical way past an obstacle."],
    ["Does a dark basement mean a bad memory?", "Darkness limits what you can see. You might remember working comfortably in a cellar once your eyes had adjusted. Begin with what you reached for and how it felt to find it or come up empty."],
    ["What if I saw a family member downstairs?", "You may remember them through a regular contribution, like fixing things or keeping a shelf in order. Notice whether the dream offered you company, gave you a job, or left you wishing they would come up to talk."],
  ],
  hint: "Why did you go downstairs? Describe the light, what you found and your route back.",
});

addHomeArticle('attic', {
  intro: "An attic dream can bring up objects, skills or memories that have been kept out of daily use. Opening an old box, discovering an extra room, or finding the loft cleared gives you a different choice about what you want to bring into the present.",
  lead: "What did you carry back down, and what did you leave in storage?",
  overview: [
    "The attic holds things the house made room to keep",
    "Follow **who set the objects aside and who is looking at them now**. A school project you saved may return you to a skill you enjoyed. A trunk you inherited and can’t open may bring up questions about somebody else’s reasons for keeping it.",
    "Think about how you entered. Bringing a ladder can make the search deliberate. Opening a hatch by accident may bring the surprise of coming across a memory while you meant to do something ordinary. What were you going to do before you looked up?",
  ],
  heading: "Sorting an attic in a dream",
  scenarios: [
    ["Opening a box of old drawings", "Look at what you liked about the lines before you read your name. Finding the drawings might renew an interest even if you wince at a page you once thought was your best. Which part of the activity would you enjoy doing with the skills you have now?"],
    ["Finding labels you don’t recognize", "Perhaps you could read every word yet couldn’t place the names. Think about who might have known the story behind the boxes. If opening them felt too personal, you can explore what the mystery evokes without imagining you’ve discovered anything about your family."],
    ["Carrying a trunk down the ladder", "What felt heavy, the trunk or the idea of explaining why you wanted it? A narrow ladder can make bringing a piece of the past into your current rooms surprisingly awkward. Consider whether you needed a whole collection or just one thing you could carry safely."],
    ["A hidden room behind the attic boxes", "A new room may give you a place to sit with things you used to sort in a hurry. If its furniture was somebody else’s and looked untouched, the appeal may instead be to learn how another person lived. Notice which object made you want to stay."],
    ["Finding old photographs you don’t remember", "Look for the person or setting you recognized first. If you felt affection at seeing people before they knew you, the dream might make room for a wider family story. If you strained to place yourself in the picture, consider what you wanted it to confirm about your own memory."],
    ["A cleared attic after a move", "If you came to retrieve one thing, seeing everything gone can make the value of that item surprisingly clear. If you had been dreading a sort, the empty floor may feel like permission to decide what the space is for now. Which first thing would you put there?"],
  ],
  details: [
    "Clues in the loft",
    ["A shaft of sun through dust", "The beam can turn a pile of ordinary things into a place worth looking. If it caught a single forgotten object, consider what made that detail easier to notice now than when you first put it away.", "What did you see only when the light moved?"],
    ["An empty shelf", "An empty shelf may feel like a disappointing gap if you came for a keepsake. If you had been looking for a place to put something, the same space could be an unexpected relief.", "Were you there to collect or store?"],
    ["Footsteps above a quiet room", "A sound from a part of the house you rarely use can make an old concern feel close again. Notice whether you wanted proof of the source or simply an evening when you could stop listening.", "Did anyone else hear it?"],
    ["A low beam across the walkway", "Repeatedly ducking can bring back the feeling of trying to do present-day work in an arrangement made years earlier. You might know exactly where to bend and still wish you could stand straight.", "Was there another route through?"],
  ],
  life: [
    "Deciding what from the past still has a place",
    ["Try one old skill again", "Pick an interest that appeared in the dream. Set a small task you can try with materials you already have. See whether the work feels good before you decide it belongs back in your schedule."],
    ["Ask about one object", "If a family question stayed with you, use a concrete memory as a starting point for a conversation. An object, date or photograph can make it easier to hear what the other person remembers."],
    ["Change what storage is doing for you", "Describe one thing you’re keeping until you find the right time to deal with it. Decide on a date to review it or choose a shelf where you can actually see and use it. A decision about access can be enough."],
  ],
  action: "Imagine you can take three things downstairs. Write why you picked each one. If the third choice was hard, what difference would it make to leave it exactly where it is?",
  faq: [
    ["What if the attic was newly furnished?", "See what the new furniture enables. A chair by a window might change a place for boxes into somewhere you can think. Was someone else welcome to sit there?"],
    ["Why could I only reach it from a different house?", "Look for the detail that still made the attic familiar. A drawing or a smell can bring rooms from separate periods together. What did the second house offer that the first didn’t?"],
    ["What if an animal was living in the attic?", "Ask whether you wanted to make it comfortable or get it out. Check who had to deal with the sounds. That choice can tell you how you felt about sharing a space you otherwise rarely visited."],
    ["What if nothing was left in the attic?", "Remember what you expected to find. If you felt surprisingly light on the way down, the absence may have given you permission to carry less. If you felt grief, name the thing you wanted to see once more."],
  ],
  hint: "Describe how you got up to the attic, what you recognized and what you chose to bring down.",
});

addHomeArticle('bathroom', {
  intro: "A bathroom dream can be about privacy, bodily urgency, or having enough time to tend to a basic need. Searching for a usable toilet, showering without a lock, and finding yourself in a flooded bathroom each put a different obstacle between you and what you came to do.",
  lead: "Could you take care of yourself without explaining why you needed time?",
  overview: [
    "Notice what made a private task difficult or easy",
    "The setting rarely tells the whole story. Washing your hands before dinner is different from looking for the only toilet in a crowd. **What you needed to finish** can help clarify why small details like a lock or a working tap seemed so important.",
    "Think about the space from the other side of the door as well. Someone waiting patiently may leave you free to take your time. Hearing a queue form can make you feel hurried even if nobody touches the handle. How much pressure came from what people did and how much from what you expected?",
  ],
  heading: "When a bathroom offers privacy or makes it hard to find",
  scenarios: [
    ["Finally finding a door that locks", "Were you still alert once the latch clicked? If you listened for steps instead of relaxing, time on your own may be easy to arrange and harder to trust. Recall what you finally got to do when the room was yours."],
    ["Trying to wash while people enter", "Perhaps they wanted to borrow something simple and saw no reason to wait. You may recognize how difficult it feels to protect a brief ordinary need when you think everyone else can make a reasonable case for interrupting."],
    ["A shower with very little water", "You may have turned the handle several times before checking whether anybody else had enough water. The scene can resemble a routine set up for recovery that gives you little to work with. What would have made that time feel restorative?"],
    ["Searching for a toilet you can actually use", "Each door may be unavailable for a different reason. A long queue gives you a timing problem, while a stall with no door gives you a privacy problem. Remember which room you almost accepted. It may show what you were willing to give up once the need became urgent."],
    ["Walking into a dirty bathroom", "Did you feel disgust at the room or resentment toward whoever was meant to keep it usable? A dirty guest bathroom can leave you wishing for somewhere to go, while a neglected sink at home may draw attention to a task that keeps falling to one person. Recall whether you began cleaning or left to find another place."],
    ["Water spills past the bathroom door", "Look at what happened when a private task spilled into the hall. You might need help quickly, or feel embarrassed that the people outside can see how difficult it has become. Which person, if any, made the situation easier once they knew?"],
  ],
  details: [
    "Privacy and comfort in the details",
    ["A mirror covered in steam", "If you were happy to wipe a small circle and stop, the scene may echo relief at looking at only the part you need. If you kept wiping the whole mirror, you might recognize a wish for a much clearer view of how you are doing.", "What did you need to see when it cleared?"],
    ["A stall with a low door", "Having a door can give you only part of the privacy you expected. You may want to name precisely what you want kept separate, especially if everyone else thinks the arrangement already gives you enough space.", "Could people see you or only hear you?"],
    ["No towels in reach", "Finishing the next step may depend on somebody bringing an ordinary item. If asking felt embarrassing, consider whether a little preparation or a direct request would make a private routine easier.", "Who would have been safe to ask?"],
    ["A long line outside", "The queue can make your pace feel like a public decision. Check whether people were actually complaining. If they waited quietly, you may have given yourself less time than the room allowed.", "What told you it was time to leave?"],
  ],
  life: [
    "Protecting time for ordinary needs",
    ["Name an everyday boundary", "Pick one short period when you need a little privacy. Say how long you’ll be and ask people to wait unless they need help right away. Pay attention to whether you can relax once the arrangement is clear."],
    ["Make a shared room easier to use", "If the dream showed several people waiting, think of one routine your household negotiates from scratch every morning. Put spare towels where everyone can find them or agree who has the room first."],
    ["Notice where you rush yourself", "Write down the last time you felt hurried while everyone else was quiet. Try letting one ordinary task take its full time. See what changes when you stop judging its length before it is done."],
  ],
  action: "Name the task you were trying to finish and the exact moment it became difficult. Write one sentence you could use to ask for the amount of time, privacy or practical help that would have changed the scene.",
  faq: [
    ["Why did I keep looking for a usable bathroom?", "Consider the reason each one failed. If a working room was too exposed, the obstacle was privacy. If a private room lacked water, you needed a practical resource. The difference can make a waking concern easier to name."],
    ["What if the bathroom flooded?", "Follow what the water reached first. You might have protected a towel or called to keep somebody from slipping. That first action can identify which part of an otherwise ordinary problem became urgent."],
    ["Why was the bathroom much larger?", "A larger room may feel generous or too exposed to use. If you kept walking to reach a sink, see whether the extra space helped you do anything you came there to do."],
    ["Can a bathroom dream start with needing the toilet?", "It can be worth considering a bodily cue if you woke up needing the bathroom. You can also remember whether urgency brought up embarrassment or frustration inside the scene."],
  ],
  hint: "What did you need to do in the bathroom and what made it hard to finish?",
});

addHomeArticle('ceiling', {
  intro: "A ceiling dream may draw attention to how much room you have, what happens above you, or whether the room still feels safe. A low beam, a spreading leak and a ceiling that opens to the sky change what you can see, do or rely on.",
  lead: "What could you do once you had room above your head?",
  overview: [
    "The height above you changes what is possible in the room",
    "A high ceiling might let you stretch, hear your own voice travel, or start to feel small. A ceiling that seemed low may suit a quiet bedroom and make a crowded room feel close. Look for **the movement you wanted to make** when the height mattered.",
    "Remember whether anything came from above. Listening to somebody moving on another floor feels different from discovering that a beam or a vine can hold your weight. Look at whether the room gave you support, shared somebody else’s presence, or required you to stay on alert.",
  ],
  heading: "Three ways space above your head can change",
  scenarios: [
    ["The ceiling lifts", "What did you reach for as soon as there was room? It may have been a light you wanted to hang or a breath before you said something. If the new height made the room hard to manage, remember a change that offered freedom and called for a new way to use it."],
    ["A low beam keeps making you duck", "One careful bend is an ordinary adjustment. Ducking every time you pass through may begin to feel like part of your role in the house. See who else had to do it and whether the room still served the purpose you were there for."],
    ["Hearing activity through the ceiling", "A familiar footstep might remind you someone is nearby. Irregular noises might keep you monitoring a situation you can’t see. Ask whether you wanted a little reassurance about what was happening or simply a place where their routine wouldn’t reach you."],
    ["The ceiling leaks onto something you need", "Follow the first drip to where it landed. Moving a chair may let you keep using the room; moving a whole bed might show a change you cannot work around comfortably. Look for who could reach the source and whether you expected them to take the leak seriously."],
    ["A ceiling cracks or falls", "Notice whether you were staring at a crack for much of the dream or heard a sudden crash. Waiting can make the collapse feel like the end of a stretch of uncertainty. A sudden fall may turn your attention to how you looked after yourself or somebody else when there wasn’t time to plan."],
    ["Looking up at an open sky", "See whether you had wanted to be outside or only wanted a view. If you could breathe more easily until the weather changed, the dream may hold a wish for openness as well as a need for somewhere covered. What would you have put back above your head?"],
  ],
  details: [
    "What did the ceiling hold or let through?",
    ["A stain that keeps spreading", "A stain can be the first visible trace of work needed somewhere you can’t reach. If you watched it change, think about who actually controls the source and how you could explain what you are seeing.", "Did anybody go upstairs to check?"],
    ["A skylight", "Seeing the sky from inside may make the room feel connected to a world you can’t step into yet. If you kept watching for weather, ask what information would help you prepare before you have to go out.", "Could you open it?"],
    ["Decorative beams", "Beams can make a large room look like somewhere you could settle in. If you wondered whether they really held the roof, the dream may be asking how you tell genuine support from something placed there to reassure you.", "What could you safely hang from them?"],
    ["A crack you only see from bed", "A line can become more visible when you finally stop moving. If it stayed out of sight the rest of the day, consider whether you need a time to look at an issue before bedtime so you can deal with it while you have energy.", "Did it look different in daylight?"],
  ],
  life: [
    "When to ask for more space",
    ["Identify the movement you keep cutting short", "Write down one thing you were trying to do before you ducked. In a comparable situation, make a specific request, such as having a few uninterrupted minutes to finish explaining what you would do next."],
    ["Work out who can reach the source", "If the problem came from above, identify the person with access before trying to hold a bucket underneath it indefinitely. Describe the evidence you saw and the time when it changed."],
    ["Keep the comfort you liked", "If a small room felt good, name how it helped, perhaps quieter voices or fewer people watching. Try bringing that quality into another part of your day where a large space has felt difficult to use."],
  ],
  stories: ["When vines support a dreamer", ["jungle", "Vines anchored in the house’s walls and ceiling prove strong enough to take the dreamer’s weight."]],
  action: "Describe one motion that was available under the ceiling and one that wasn’t. Pick a current routine and consider a small change that would make the second motion feel possible.",
  faq: [
    ["What if the ceiling fell?", "Recall what you did as it came down. Protecting people, stepping into the open air and trying to brace it describe different priorities. Say which one drew your attention first."],
    ["Why did it look like a sky indoors?", "Notice whether the sky followed you as you moved. It may have made a familiar room feel open while you still kept the shelter of walls around you."],
    ["What if I could touch it without standing?", "Check whether the room shrank or you grew. In one version you may have less room and in the other a new reach. What felt different about your ability to use the space?"],
    ["Why did I float against it?", "The surface might have stopped an ascent you were enjoying or given you something to touch after losing your grip. Ask whether you were grateful for the limit or looking for a way past it."],
  ],
  hint: "Describe what the ceiling let you do, what reached you from above and how you felt underneath it.",
});

addHomeArticle('hallway', {
  intro: "A hallway dream can be about moving between places or roles, choosing which option to pursue, or looking for a way out. An endless corridor, a locked door, and a well-lit route to a room you recognize each give you different information about what you could do next.",
  lead: "When did you know where you were going?",
  overview: [
    "A hallway gives choices space to line up beside each other",
    "Remember **which doors you actually considered**. A door with light underneath may offer company. Going straight past it might feel like knowing you can talk tomorrow.",
    "The feel of the walk can matter as much as the doors. A hallway you fly down can give you momentum. A long walk toward a voice whose owner you can’t identify can make each step feel like a decision. Revisit the place where you first set your pace.",
    "Identify what made you hurry. Somebody chasing you changes the walk in a different way from a train announcement or your own wish to arrive first. The source of the pressure matters when you look for a similar situation in your week. You might need time to choose, clearer instructions, or permission to stop in a room where you no longer have to move.",
  ],
  heading: "Three kinds of travel between rooms",
  scenarios: [
    ["Passing doors without opening them", "If you could go back whenever you liked, passing a door may have been an easy way to stay on course. If each door vanished after you passed it, notice whether you wanted more time to choose or simply more information about where each route led."],
    ["Following a sound to the last door", "The distance may have given you time to imagine who would answer. Check what the voice actually said, if anything. What you hoped to hear can tell you more about your expectation than the closed door tells you about another person."],
    ["Arriving back at the same bend", "Recognizing a cracked light fixture can make a loop unmistakable. You might recall a conversation that restarts every time somebody brings up the same detail. Look for one place you could have changed routes before the bend."],
    ["A dark corridor with a light at the end", "The light may be enough to give you a direction while leaving everything underfoot uncertain. If you were calm, you may remember a time when knowing one safe step was enough. If you were trying to get away, the light might have looked promising and made you worry about being visible at the same time. Which mattered more when you reached it, getting there or being able to see who was waiting?"],
    ["Every door is locked", "Try to recall how you knew you were meant to get in. In a workplace or school, a locked room may bring up the problem of needing someone to give you access. At home, a key that no longer works may touch a change in belonging. If you had no particular room in mind, you might have been testing doors because you needed somewhere to pause."],
    ["Being chased through a familiar hallway", "Knowing the turns may make you feel capable until you arrive at a corner that has closed off. The scene can bring up the effort of using an old escape route in a situation that now works differently. Think about what you knew about whoever followed you, whether you ever got a good look, and where you would have gone if you’d been free to slow down."],
  ],
  details: [
    "Details that change the passage",
    ["Light under one door", "The light can make one room easier to choose without showing what happens there. Notice whether you were glad to have a clue or worried you were choosing only the option you could see.", "What did you think was happening inside?"],
    ["Shoes outside several rooms", "Shoes can suggest who is nearby and what kind of visit is expected. You may be able to tell who was welcome before anybody told you where to go.", "Where would you have left yours?"],
    ["A corridor that narrows", "Meeting somebody may go from pleasant to awkward when neither person has room to pass. The tightening space can make you ask how decisions get made when two people need different things at the same time.", "Did either of you step into a doorway to wait?"],
    ["A dead end with a window", "The window offers a view in place of a route. If you finally recognized where you were, the extra walk might still have done something useful. Think about what could be clearer even when a plan has to stop.", "Could you see another route from there?"],
  ],
  life: [
    "Give yourself time between choices",
    ["Put a decision in order", "List the doors that stood out and why each caught your attention. Choose one real option you can learn about this week and one you can deliberately leave for later."],
    ["Hear a person’s actual words", "If you expected somebody behind the door, write down both what you heard and what you filled in. In a real conversation, ask one question about the part you’re unsure of before assuming you know the answer."],
    ["Change a repeated turn", "Name the earliest part of a familiar discussion or routine where you start to expect the ending. Plan one small change there, such as agreeing on what you’re trying to decide before reviewing the entire history."],
  ],
  stories: ["A hallway inside a floating castle", ["castle", "The dreamer drops into a beautiful hallway, passes rooms with dragons and finds a window that reveals the castle floating in the clouds."], ["maze", "Turning through passages brings the dreamer to a hotel, a museum and a basement without a reliable route out."]],
  action: "Draw the hallway as a line with three openings. Put a choice beside each door, then mark the one you would leave closed today. Say when, if ever, you want to come back to it.",
  faq: [
    ["Why was the hallway endless?", "An endless hallway can make moving feel like work in itself. Check whether the doors changed as you went. If they stayed identical, ask what you were using to judge whether you were closer to your goal."],
    ["What if it was a school or hospital corridor?", "Recall why you were there and whether you knew the room number. The hall may evoke being evaluated, looking after somebody, or just trying to find a person who can help."],
    ["Why did the lights go out behind me?", "You may have felt pushed forward because it was harder to retrace your steps. Consider whether you were eager to continue until the option of going back disappeared."],
    ["Why was the hallway crowded?", "Look at whether people were all going your way or passing you in both directions. A shared route can give you confidence that a room is ahead. A crowd moving the other way may leave you trying to protect your pace or make space for somebody who is moving more slowly."],
    ["What if there were no doors at all?", "Notice what the hallway still connected, perhaps a stair or an outside opening. If you were looking for a place to stop and talk, the lack of rooms may matter more than the length of the walk."],
  ],
  hint: "Where did the hallway begin, what doors drew your attention and what made you keep walking?",
});

addHomeArticle('apartment', {
  intro: "An apartment dream can bring up privacy, finding a place of your own, or getting used to other people nearby. Moving into a new unit, returning to an old one, or being unable to find your floor each offers a different clue about what makes a place feel like home.",
  lead: "Which part of the building felt like yours?",
  overview: [
    "Living near other people changes what home sounds like",
    "An apartment can be private from the door inward and shared almost everywhere else. **Whose routines reached you** through a wall, landing or elevator can help you make sense of feeling at home in a place surrounded by strangers.",
    "Notice whether you knew your number before you reached the door. A familiar rug could tell you more than a street address. When the same building keeps changing, look for the small sign you used to recognize where you belong.",
  ],
  heading: "Finding your place within a shared building",
  scenarios: [
    ["Recognizing the person next door by sound", "The laugh may make you feel less alone even if you never see its owner. If you covered your ears whenever it started, the same familiarity might show how difficult it has been to set your own pace in a shared arrangement."],
    ["Trying the key on identical doors", "Imagine getting someone else’s door to open. Would being inside still feel wrong? The key may belong to your role or permission while the room itself needs some feature that tells you where you can relax."],
    ["Moving in without knowing the building", "Figure out which room you unpacked first. You might have set up a lamp before anything else or gone to ask a neighbor where to leave the rubbish. Those are different ways of making temporary space usable."],
    ["Going back to an old apartment", "What did you expect to be able to do there without asking? An old view may give you a sense of distance from a busy part of your life. Waiting to be let into a unit you once rented may instead bring up what changed when an arrangement was no longer yours."],
    ["Finding a larger apartment or a room you missed", "An extra room may feel like a chance to work in peace. If your first thought was how much the place would cost or how you would keep it clean, the new space may feel tied to the job of maintaining it. Notice which use mattered enough to make the larger place appealing."],
    ["Being unable to leave the building", "You might have found a locked lobby or followed corridors that always returned to your unit. Look for who still had freedom to come and go. The scene may focus on a practical rule you need help navigating or a quiet concern that keeps bringing you back to a familiar room."],
  ],
  details: [
    "Small signals of belonging",
    ["An elevator that skips your floor", "Watching your floor pass can feel worse than waiting at the bottom. You are close, know where you want to go and can’t make the system stop. Look for who knows where to ask for help.", "Did the stairway go to your floor?"],
    ["Mail for an earlier tenant", "A stranger’s name can make your own arrangement seem newly temporary. If you enjoyed picturing the people who lived there before, the same envelope may have made the building feel more human.", "What did you plan to do with it?"],
    ["A shared landing", "What happens there can tell you how much contact the building allows. Leaving a plant or holding a door may create an opening for company. Having to answer questions on every return can make it difficult to get home quietly.", "Could you go past without stopping?"],
    ["A view into other kitchens", "Watching somebody cook can offer company at a distance. If you could see them and they could see you, consider when that visibility felt neighborly and when you wanted a blind.", "What did you choose to let others see?"],
  ],
  life: [
    "Making a shared arrangement livable",
    ["Choose your degree of contact", "If somebody’s laugh was reassuring, say hello in a shared space when you have a minute. If it was tiring, identify when the noise is hardest to live with before deciding what request would make sense."],
    ["Make a new place recognizable", "Pick one small routine that confirms you’ve arrived, like leaving your keys in the same bowl or putting on a certain light. See whether that gesture helps you settle before you start unpacking everything else."],
    ["Find where shared decisions happen", "If you couldn’t get an elevator to stop, think of a rule you follow without knowing who set it. Identify one person who can explain it. Ask where there is room to request a change."],
  ],
  stories: ["Neighbors under a strange sky", ["jellyfish", "Outside an apartment complex, residents come out to watch bright shapes overhead. The familiar building becomes part of a shared event."]],
  action: "Make a list of things you heard through the walls and things you could choose inside your door. Identify one shared routine you’d like to discuss and one private routine you’d like to protect.",
  faq: [
    ["Why did I have another apartment in the same building?", "Try deciding which one you would return to if you had a difficult day. A second apartment may be appealing for its view or quiet while the first still feels like somewhere people know you."],
    ["What if the landlord arrived unannounced?", "Pay attention to how they entered and whether you felt able to ask them to leave. The scene can give you language for talking about access that depends on somebody else’s choices."],
    ["Why did the rooms keep changing numbers?", "The labels may be adjusting faster than you can use them. Look for an object or smell you trusted more than the numbers and ask why that seemed like evidence of home."],
    ["What if I was looking at a place I couldn’t afford?", "Notice what the apartment represented in practical terms. If you were drawn to a room with a door that shuts, you may value work space or privacy apart from the whole place you saw."],
  ],
  hint: "Which door was yours and what did the people nearby do that made it feel shared or private?",
});

addHomeArticle('balcony', {
  intro: "In a balcony dream, the distance between you and the scene below can feel freeing, lonely, or frightening. Having a view, worrying about a fall, and watching people you want to join are different experiences. Recall whether you could choose to go inside or down to the ground.",
  lead: "Did you want to stay where you could see everything or go down and join in?",
  overview: [
    "A balcony keeps you close enough to see and far enough to choose",
    "From a balcony you may be halfway out of a room and still have the door at your back. Return to **the moment you stepped across the threshold**. Did you want a breath, a better view, or a way to be near a gathering without having to speak?",
    "Notice what the railing allowed. Resting your arms can make a view feel safe and ordinary. Looking past a flimsy rail can make you aware of how much trust the position requires. The difference may show up before you ever look at the people below.",
  ],
  heading: "Watching, waving and looking for a way down",
  scenarios: [
    ["Someone waves back across the street", "Try to remember whether you thought you had been noticed before the wave. The pleasure may be in a brief sign of recognition that asks for nothing else. If the person kept pointing to the street, you may have wanted to know whether they were inviting you down."],
    ["Watching friends dance below", "If you could hear the music clearly, you may have been happy participating from the edge. Feeling left out might come from realizing there was no stair down. Think of a gathering where the difference between choosing your distance and having it imposed mattered."],
    ["A railing bends beneath your hand", "You may have moved back on your own or called for somebody to steady you. Remember whether the height was enjoyable before you tested the rail. An uncertain safeguard can change how you feel about an otherwise exciting opportunity."],
    ["Falling from the balcony", "Start with the instant before you fell. Leaning to call to someone may describe getting too far into their situation, while a floor giving way during an ordinary conversation may feel like losing support without warning. Who noticed, and what did you look for to stop the fall?"],
    ["Seeing a view you want to share", "Perhaps you came out looking for a little room and found a scene you wanted someone else to see. Notice who you thought of first. Sharing a view can mean wanting company for an experience you already enjoy, or wanting a person to see something you have struggled to describe from the ground."],
    ["The door locks behind you", "An outdoor pause becomes different once you have to wait for someone else. If people inside could see you but didn’t move, the feeling may involve being misunderstood. If they didn’t know you were there, think about what signal would have made asking for help practical."],
  ],
  details: [
    "What the balcony let you notice",
    ["A door open behind you", "An open route can make it possible to enjoy the view for longer. Being able to go inside when you like may recall an arrangement you can accept because you have a clear way to pause it.", "Who could close the door?"],
    ["Looking into the wrong courtyard", "You may have climbed to get a better look at one place and arrived above another. If you stayed curious, consider where a real detour let you see how something works even though it didn’t answer your original question.", "What did you learn from the new view?"],
    ["A wide balcony with no chairs", "Having space without a place to stop may make a visit feel provisional. If you leaned against something and stayed anyway, the dream may show what makes a brief pause feel long enough.", "Was there anyone you wanted to sit with?"],
    ["A plant tipped over the edge", "A small transition from sheltered ledge to open air can suddenly matter when something you value slips. Notice whether you focused on retrieving it or on making sure nobody below would be hurt.", "Who was underneath you?"],
  ],
  life: [
    "Adjust how close you are to the action",
    ["Stay on the edge by choice", "Choose a gathering you enjoy more when you can come and go. Give yourself a way to take a short break, then notice whether having that option changes how you participate."],
    ["Ask for a route into the group", "If you wished you were downstairs, name one concrete thing you could join. Ask to help pick the music or meet one friend before the crowd arrives. The first useful invitation may be more specific than being told you’re always welcome."],
    ["Check what makes a vantage point safe", "When a view depended on a weak railing, identify the support you were assuming. Before taking on more risk in a real situation, ask who can answer your questions or what would let you step away."],
  ],
  stories: ["Two unexpected views from the edge", ["moon", "A missing wall opens a room to cool air and a moon close enough to examine."], ["canyon", "The dreamer tries one balcony after another for a view of the Grand Canyon. Each angle reveals only a little of what they came to see."]],
  action: "Imagine that you can see the dream from both the balcony and the ground. Give each version a sentence about what you could participate in, then decide which vantage point suits one current situation.",
  faq: [
    ["What if I was afraid to take the first step?", "Notice whether you could see the drop from inside or only after stepping outside. You may have needed to know what supported the balcony before committing to the view."],
    ["Why was the balcony completely enclosed?", "Glass can let you watch a busy street without hearing it. If that felt peaceful, protection may have mattered more than direct contact. If you reached for a handle, recall what you wanted to hear or feel."],
    ["What if someone couldn’t hear me from below?", "You might have needed to get closer, or simply wait until they looked up. Name what you wanted them to know and whether you needed an answer in that moment."],
    ["Why did the balcony have no way back inside?", "The first sign may be the sound of a door closing rather than the height. Being stuck in a place you chose for a moment can help you see why it mattered to keep control over when to return."],
  ],
  hint: "What could you see or hear from the balcony, and could you choose when to step back inside?",
});

addHomeArticle('chimney', {
  intro: "A chimney dream can bring up signs of home and warmth, a concern that needs an outlet, or a route that is difficult to use. Smoke above a familiar house, smoke filling the room, and a chimney you try to climb each give you a different relationship to what is happening inside.",
  lead: "What could you tell from the smoke, and what did you have to go inside to find out?",
  overview: [
    "Follow the route between the fire and the sky",
    "A chimney can tell you there is life in a house before you see anybody. It can also carry heat and smoke somewhere out of your immediate view. **What needed somewhere to go** may be easier to identify if you remember whether the air was clear inside.",
    "Place yourself on the ground, at the hearth, or beside the bricks on the roof. Each view gives you a different piece of the same story. If you saw smoke from afar, ask what you hoped it meant about the people you were going to find.",
  ],
  heading: "Reading smoke, warmth and the passage itself",
  scenarios: [
    ["Smoke coming from a distant house", "Notice what you felt sure of by the time you reached the door. You may have hoped that a person was waiting or that you could rest after the walk. If the smoke turned out to come from the house next door, the disappointment may help you name what you wanted."],
    ["Waiting by an unlit hearth", "A chimney above it suggests the room was built to be warm. If nobody arrived with wood, recall whether you could light it yourself or wanted the person who usually did. The scene can hold a practical need and a wish for their presence at the same time."],
    ["The smoke comes back into the room", "Look at whether one person kept adding fuel while somebody else reached for a window. If you have been working harder at a process that keeps bringing the same problem back, ask what would allow it to leave instead of filling the room."],
    ["Flames come out of the chimney", "Check how you learned there was a problem. If a neighbor saw it before you did, the dream may bring up a situation whose effects are clearer to somebody outside. If you were the first to call for help, name what told you the usual amount of smoke had changed."],
    ["Climbing a chimney to find a way out", "If you had to leave your shoes or a bag below to fit, the climb may be about what you could get through with. Remember whether finding air at the top felt like gaining more choices or needing to admit that the familiar door was unavailable."],
    ["A quiet chimney on a cold day", "A chimney without smoke can feel neutral until you remember who usually lit the fire. If nobody was home, ask whether you wanted the predictable warmth you associate with that person or wanted to know that they were still doing well."],
  ],
  details: [
    "Signals that travel through the chimney",
    ["Soot at the fireplace edge", "A trace of soot may show how often a room has been used. If you couldn’t wipe it off completely, think about a form of care you value even if it leaves evidence of the work behind.", "Did the marks make the room feel neglected or lived in?"],
    ["A loose brick high up", "You may only see the problem from a particular angle. If you were the first to notice it, recall whether you had a safe way to tell the people who depended on the chimney.", "Who could reach the brick without taking a risk?"],
    ["Wind that changes the smoke", "Seeing smoke blow toward you may make a warm place harder to approach. Consider a signal that became difficult to read because of the circumstances in which it reached you.", "Did waiting a moment change what you could see?"],
    ["A blocked flue", "Trying to clear a path may involve a different skill from keeping a fire going. The dream can help you distinguish the task everyone sees from the less visible maintenance that makes it work.", "Who knew what was blocking it?"],
  ],
  life: [
    "What the chimney may suggest about communication",
    ["Check a signal before acting on it", "If you followed smoke expecting somebody to be home, identify a current assumption you made from a distance. Ask a simple question at the next chance you get and be willing to hear a different story."],
    ["Find a usable outlet", "If smoke kept returning, choose a concern that recurs in one setting. Try giving it a place and time to be discussed with somebody who can do something about it. See what becomes easier to handle afterward."],
    ["Recognize who keeps things working", "List the steps a person usually takes before you arrive to a warm room or a smooth handoff. Find one step you could learn or one way you could tell them you’ve noticed the work."],
  ],
  stories: ["Holding on by the chimney", ["house", "Holding on to the brick chimney of a flying house gives the dreamer a point of contact while the view of the sky changes."]],
  action: "Write three short lines about what was happening at the hearth, in the passage, and above the roof. Which part did you actually see? Choose one signal you could check more directly in an everyday situation.",
  faq: [
    ["Why did the chimney smoke when there was no fire?", "Think about what told you it belonged to that house. A puzzling sign can prompt you to ask where it came from. What evidence would have helped you decide whether to investigate?"],
    ["What if I climbed into the chimney?", "Remember whether it was a way in or a way out. The passage may have felt ingenious while it worked, then cramped when you needed room to turn around. Ask what made the regular entrance unavailable."],
    ["What if birds nested at the top?", "The chimney might have become useful to a creature that had no use for the room below. Recall whether you wanted to make room for the nest or you needed to use the chimney soon."],
    ["Why did the chimney stand after the house was gone?", "It may have been the easiest part to recognize. What did you picture around it when you saw it? That detail may carry a remembered routine even after the rooms associated with it have changed."],
  ],
  hint: "Where were you when you noticed the chimney, and what told you what was happening inside?",
});

addHomeArticle('closet', {
  intro: "A closet dream can be about getting ready for a role, keeping part of your life private, or deciding what you want to save. An old outfit that still fits, someone going through your things, and a closet full of clothes you can’t wear may all bring up different feelings.",
  lead: "What did you expect to take out, put away or spare from view?",
  overview: [
    "A closet can hold several versions of a person’s day",
    "The garment on the nearest hanger might be something you put on without thinking. Something at the back may belong to an occasion you no longer expect to attend. Remember **what you were getting ready to do** before you opened the door.",
    "Also note who controlled the space. Reach for a coat from your own closet and you may already know what you’ll find. If someone opens it in front of visitors, the same contents are suddenly part of a story the visitor can tell about you.",
  ],
  heading: "Choosing what to wear and what to keep private",
  scenarios: [
    ["Finding an old favorite", "Did you slip it on for how it felt or carry it out to show somebody? The garment may recall pleasure in a former routine or a confidence you still want other people to recognize. Think of one quality of that outfit you could use today."],
    ["Nothing fits the occasion", "Try to name who described the dress code, or whether you invented it yourself. An impossible search can reflect a request no one made very clear. It can also give you a chance to ask whether the event interests you once you stop trying to look the part."],
    ["A visitor opens the closet", "What did you prefer to keep out of sight? A messy stack can feel embarrassing for an instant. A gift hidden there may make the same intrusion troubling because it takes a moment of your choosing away from you."],
    ["Hiding in the closet", "What would happen if you came out on your own? You might be playing, taking a breath before a conversation, or waiting for someone to stop looking. Focus on whether the moment felt chosen. What would you have needed before you felt ready to open the door yourself?"],
    ["Discovering a closet filled beyond reach", "See what made you keep searching. If you knew exactly what you needed, the problem may be access to something useful you already have. If every garment looked like a choice you could make, stopping the search may matter more than clearing the whole closet."],
    ["Finding a closet empty before you have to leave", "An empty rail can be a relief after sorting through clothes you no longer want. If you were already late and had nothing to wear, it may reflect having a date to show up without enough time or information to prepare. Who had told you what to expect?"],
  ],
  details: [
    "Details worth pulling forward",
    ["An outfit still on its hanger", "There may be a future day you keep preparing for even though it has no date. Seeing the hanger can help you ask whether you want to make the occasion happen or would be glad to use the outfit for something simpler.", "Who did you expect to see when you wore it?"],
    ["A jammed sliding door", "You might be able to see what you need and still be unable to pull it out. The friction may recall a simple choice made difficult by an arrangement that offers no room to move.", "Did moving one thing clear a path?"],
    ["More hangers than clothes", "Bare hangers can be satisfying after a sort. If you couldn’t remember giving anything away, the emptiness might feel like losing access to a familiar way of getting ready.", "Were you trying to fill the space or fit something in it?"],
    ["Clothes mixed with someone else’s", "Being able to borrow something may make the morning easier. Looking for a shirt while sorting through things that are out of place can make a shared arrangement feel harder to manage.", "Could you tell which garments were yours?"],
  ],
  life: [
    "Choosing what belongs in reach",
    ["Dress for a real need", "Before the next difficult occasion, write what you want to be able to do there, such as move comfortably or meet someone without feeling conspicuous. Use that practical goal to make one part of getting ready easier."],
    ["Let an old role have a smaller place", "If you found a garment from a former job or relationship, decide what you still value about the person who wore it. Try putting one of those habits to use without needing to return to the whole arrangement."],
    ["Name the boundary around a shared space", "If someone opened a door you consider private, describe when they should ask first. When space is shared, agree on a shelf or a container you each know the other person will leave alone."],
  ],
  action: "Picture three hangers for what you use now, what you’re saving, and what you’d like more room for. Put one real commitment or activity on each and choose what deserves the place closest to your reach.",
  faq: [
    ["Why was there another room inside the closet?", "Notice what you could do there once you entered. A reading chair could feel like discovering privacy in a small area. A second rack of things to sort may feel like finding more work where you expected an easy choice."],
    ["What if I hid inside the closet?", "Listen for what you were waiting to hear before coming out. A pause can feel useful when you can decide when it ends. Hiding may feel different if somebody is standing at the door deciding for you."],
    ["Why did all the clothes belong to someone else?", "Consider whether they were available to borrow or had simply taken up every hanger. That difference can reveal whether you felt supported by another person’s presence or struggled to find a place for your things."],
    ["What if I opened it and everything fell out?", "Notice what you tried to catch first. One precious item in a pile may say more about what matters than the overall mess. Pick a place in daily life where you would like that one thing to be easier to reach."],
  ],
  hint: "What did you come for when you opened the closet, and what did you make room for or keep inside?",
});

addHomeArticle('fireplace', {
  intro: "A fireplace dream may bring up warmth, companionship, or the work of keeping everyone comfortable. Being offered a seat, finding a cold hearth, and struggling to contain a fire point to different experiences of welcome, absence, and responsibility.",
  lead: "Who had room by the fire, and who kept it going?",
  overview: [
    "Warmth in a dream often comes with a particular arrangement",
    "Look at the chairs, the distance from the flames and what someone had to do to keep the room warm. **Where you were invited to sit** can be as revealing as the fire. A person sliding a chair toward you may make you feel included before anybody says a word.",
    "Remember whether you could leave your seat. If you felt responsible for every log, warmth may have depended on your constant attention. If somebody else minded the fire, ask what you were able to do once you weren’t the one watching the embers.",
  ],
  heading: "The company and work around the hearth",
  scenarios: [
    ["Someone makes room for you", "Perhaps you were offered the place nearest the heat, or a stool with space to talk. Recall which kind of welcome you wanted. Being seen may look like a good seat, a quiet place at the edge, or a chore somebody offers to do beside you."],
    ["An empty chair opposite the fire", "If you turned toward it every time somebody spoke, your body may remember where a person used to sit. The warmth you felt can coexist with missing them, and the dream can help you recall the kind of company they gave you."],
    ["Trying to keep embers alive all night", "You might be waiting for someone else to arrive, or unsure whether the fire will start again once it goes out. Check whether you stayed because watching it felt satisfying or because you believed nobody else would take a turn."],
    ["Coming home to a fireplace that won’t light", "Notice whether you knew how to light it and lacked fuel or were waiting for someone to do it with you. A missing practical ingredient can be easy to name. If the ritual depended on a person you miss, the first cold minute may tell you what that time together offered."],
    ["Sparks jump out of the hearth", "Look at what you protected first, perhaps a rug, a child’s chair, or the way to the door. Your reaction can tell you when a source of comfort began to make demands. If everyone kept talking while you watched the sparks, recall whether you felt able to interrupt."],
    ["Sitting by a fire alone", "Being alone doesn’t tell you whether the room felt lonely. Perhaps you liked being the only one who could decide how long to stay. If you kept turning toward the door, consider who you hoped would come in and what kind of company you were waiting for."],
  ],
  details: [
    "How warmth moves through the scene",
    ["A cold seat at the edge", "You can belong to a gathering and still be on the side where the heat doesn’t reach. If you could have moved but didn’t, consider whether you wanted somebody to notice what would make it easier for you to stay.", "Was there a chair closer in?"],
    ["Too many logs at once", "A bigger fire can be useful in an icy room and exhausting when everyone was already comfortable. Think about help that arrived in an amount that changed the task.", "Who was warm before the extra wood went on?"],
    ["A crackling sound behind you", "Hearing the fire without seeing it can make a room feel alive, or keep you alert if you can’t check it. Notice whether you trusted a person watching it across the room.", "Did somebody else have a clear view?"],
    ["Cold ashes the next morning", "The fire has done its work, and someone may be left to clear it. See whether clearing the ashes felt like ending a visit, preparing for the next one or doing the only part of the gathering nobody thanked you for.", "Who helped put the room back in order?"],
  ],
  life: [
    "Identify what makes company feel warm",
    ["Ask for a place near others", "Pick a time you were glad someone made room for you. Do something similarly concrete next time you host or join a group, such as bringing a chair closer or inviting somebody into an existing conversation."],
    ["Share the maintenance of a routine", "If you were feeding the fire alone, name a gathering or ordinary task that relies on your attention. Ask another person to take a turn from beginning to end and decide when you’ll next be responsible for it."],
    ["Give a remembered person a place", "If the empty chair stayed in mind, write down one story you remember telling there. You might share that story with somebody else or keep it in a journal. Let the detail that helps you remember guide what you choose."],
  ],
  action: "Draw the fireplace and mark where everybody sat. Add one change that would have felt welcoming to you. See whether you can arrange a small version of it at your next gathering or evening alone.",
  faq: [
    ["What if I couldn’t light the fire?", "Remember which part was missing, whether dry wood, a spark or somebody who knew the routine. A difficult start may point to one small condition you needed before the room could feel comfortable."],
    ["Why did the fire give off no heat?", "You could see it burning and still feel cold. In the dream, did anyone notice? That gap can help you describe which kind of care was visible and which kind you actually needed."],
    ["What if the fireplace was outdoors?", "Note whether the fire became a meeting point or the only shelter you could find. A place to gather can feel pleasant in open air and precarious if you have nowhere else to go."],
    ["Why was I afraid to go near the warmth?", "Try to locate the distance where the heat first felt like too much. The room may have offered something appealing that you wanted in smaller amounts, or offered it under circumstances you couldn’t control."],
  ],
  hint: "Where did you sit, how warm was it there and who took care of the fire?",
});

addHomeArticle('garage', {
  intro: "A garage dream can bring up preparing to leave, making space to repair something, or getting access to a resource you need. A blocked car, an open garage door, and not finding your vehicle in a parking garage make the next step difficult for different reasons.",
  lead: "Could the thing you wanted to use actually get out?",
  overview: [
    "A garage can prepare you to leave or make leaving take longer",
    "A garage often does several jobs with the same floor space. A car needs a clear route, a repair needs a bench and a stack of boxes needs somewhere to sit. **Which job came first** in the dream may tell you why the space felt useful or difficult.",
    "Look for whether you were arriving, fixing something, or going somewhere. The same open door can tell one person they’re safely home and make another wonder if they left their tools exposed. Recalling your next action can help you read the scene.",
  ],
  heading: "Getting out, putting things away and getting something working",
  scenarios: [
    ["Clearing the route to a bicycle", "Did the first clear path make you want to ride immediately? You may miss the activity itself or the ability to do it without organizing several other things first. Think of one step you could remove from the routine so getting started takes less energy."],
    ["A car boxed in by storage", "Check who put the boxes there and what you would need to move before departure. The obstacle may be a set of obligations that made sense when you put them there. You can decide which still need to be carried and whose help you need to move them."],
    ["Sharing a bay with somebody repairing a machine", "Perhaps you could hand them tools, or their project had taken the last space you needed. Pay attention to whether you actually discussed the space. The dream can help you describe how much room each task really needs."],
    ["Can’t find your car in a parking garage", "See which clue you trusted, a letter, the floor number, or a view through a window. Missing one familiar marker can make all the rows look the same. In a current choice between similar options, identify what evidence would actually confirm you had found the right one."],
    ["An open garage door when you thought it was shut", "A clear exit might be convenient if you were in a hurry. The same opening can make you wonder which possessions people could reach while you were inside. Notice whether you wanted the door closed all the time or simply wanted a reliable way to know who had opened it."],
    ["Finding room to repair the car yourself", "Working on it might feel satisfying when tools fit and people allow you time. If you never get past loosening one bolt, the frustration could be about a plan stalled by one missing resource. What could you ask a more experienced person to help you identify?"],
  ],
  details: [
    "What is in reach and what is in the way?",
    ["A door stops midway", "There may be a way out for a person and too little clearance for what they came to use. That difference is worth noticing if other people say access is open and you keep running into a practical limit.", "What could make it through the gap?"],
    ["One set of keys on the bench", "Knowing where the keys are can make a complicated departure feel possible. If somebody else usually keeps them, you may be seeing what changes when you can decide when to go.", "Did anyone expect the keys back by a certain time?"],
    ["Tools marked with names", "A label can make borrowing easy when everybody respects it. If a tool you needed still had a familiar name on it but was missing, ask whether you relied on an arrangement no one had agreed to keep.", "Could you ask its owner directly?"],
    ["A row of numbered bays", "In a large parking garage, numbers may matter more than the view. Getting lost can point to the practical difficulty of telling similar choices apart when you can remember only a single clue.", "What detail helped you find the correct level?"],
  ],
  life: [
    "Clear only the space you actually need",
    ["Make a departure practical", "Name one thing you’ve been ready to do in theory. Put the tool or first step where you can reach it tomorrow, and clear only the route it needs. Notice which other tasks can wait."],
    ["Agree on a shared working area", "If a project took up the whole bay, tell the other person what you need the floor or the bench for and when. Ask what they need left in place before you start moving it."],
    ["Choose one unresolved job", "Label a single overdue box, repair or recurring task by what it would take to finish. Decide whether you need a tool, a date or another person. Do the smallest part that lets you make the next decision."],
  ],
  stories: ["Getting through a parking garage under pressure", ["maze", "The chase begins in a multilevel parking garage where each turn carries the group into a different kind of room."]],
  action: "Mark the object you came for and the first thing you would have to move. Imagine you can move just that thing today. Would that give you enough room to begin?",
  faq: [
    ["Why did my garage keep filling up?", "Try to remember who brought each new item and why it was set down there. The problem may be moving things out or agreeing which things should come in."],
    ["What if the car was gone when I opened the door?", "Ask what you had planned to do before you looked. If the loss was a relief, there might have been something about the trip you wanted to change. If you needed to leave, look for another way you considered getting there."],
    ["Why did I park in somebody else’s garage?", "Notice whether they invited you or you mistook it for your own. You may be thinking about who offers you shelter while a plan is unfinished, and how welcome you are to stay there."],
    ["What if I knew how to fix something I can’t fix in real life?", "Consider what made working on it feel possible. In the dream you may have had time, a clear place to put the pieces, or someone beside you. One of those conditions might be worth recreating."],
  ],
  hint: "Were you arriving, trying to leave, or trying to repair something? Describe what got in the way.",
});

addHomeArticle('porch', {
  intro: "A porch dream can be about being welcomed, taking your time before going in, or finding a way to leave a visit. Being left at a locked door feels different from choosing to stay outdoors by the light or lingering over a goodbye with someone you wanted to see.",
  lead: "Had you arrived, or were you still waiting to be invited in?",
  overview: [
    "Life on the porch can continue between arriving and leaving",
    "A porch offers space to sit together before deciding whether to go indoors. Remember **what could happen without crossing the threshold**. A short exchange at the rail can feel like all the company you wanted that day.",
    "Notice the change of light between the street and the house. A lamp can make the step easy to find or leave you visible while nobody answers the door. Your response may depend on whether you thought someone had left the light on for you.",
  ],
  heading: "Goodbyes, waiting and company on the steps",
  scenarios: [
    ["A goodbye keeps starting over", "Which person brought up a new subject after the first farewell? A long goodbye can feel like another chance to say something, or a visit that has become difficult to end. Ask whether you wanted a second conversation more than a longer first one."],
    ["Waiting outside a lit house", "You may have enjoyed the sense that somebody was just inside. If you were unsure whether to knock again, think of a time you needed a clear invitation before you felt comfortable going any farther."],
    ["Meeting a neighbor on the steps", "You might have liked having no plan beyond talking until one of you needed to leave. If they asked to come farther in, the question itself may help you remember how much of a visit you wanted."],
    ["The front door stays locked after you knock", "Notice whether you heard someone on the other side or had no idea if the house was occupied. Each makes for a different wait. If you felt free to leave a note and come back, the porch may offer a way to reach someone without staking everything on an answer right now."],
    ["Watching a storm from under the porch roof", "Listen to what the weather sounded like at the point where you stayed dry. Watching it together might be a rare moment when nobody has to pretend to be busy. If you needed to get home soon, the shelter might feel useful while leaving your next move unresolved."],
    ["A visitor arrives after dark", "What told you that the person was welcome or that you needed to keep the door closed? Recognizing a voice can change a shadow into someone you know. If that reassurance never came, the scene may help you name what information you wanted before deciding how far to let a surprise into your evening."],
  ],
  details: [
    "Signals at the edge of the house",
    ["A porch swing still moving", "A seat moving after someone has gone can make absence feel very recent. If you sat in it yourself, you may have been trying the pace of a familiar moment rather than waiting for the person to return.", "Whom did you expect to find there?"],
    ["One uneven step", "You might step over it automatically and then remember to warn a visitor. Think of a local habit you understand so well that you forget it is new to somebody just arriving.", "Who needed you to point it out?"],
    ["A parcel by the door", "The object can arrive days before you get an answer about who left it. If you stayed outside to examine it, consider what information you wanted before you were ready to bring a surprise into your day.", "What told you the parcel belonged there?"],
    ["Rain just beyond the roof", "Being sheltered with rain inches away can make a pause feel welcome. If you needed to get somebody else inside, the same roof may have reminded you exactly where your ability to protect people ended.", "Who else could fit under the shelter?"],
  ],
  life: [
    "Make arrivals and endings easier to read",
    ["Invite somebody for the length you mean", "Try offering a short visit with a simple activity, like tea before you leave for an errand. A predictable end can make it easier to enjoy a little company even during a busy week."],
    ["Ask whether you’re expected", "If you spent the dream waiting, think of a real situation in which a quiet invitation has been difficult to recognize. Ask when to come or whether a reply is needed. A specific answer can save time spent guessing."],
    ["Give yourself another chance to say it", "If the goodbye kept extending, write what you were hoping to say before the other person left. Pick a suitable chance to bring it up directly rather than waiting for another departure."],
  ],
  action: "Write the sentence you were thinking as you stood on the porch. Then imagine hearing somebody say it plainly. Would you answer at the door, invite them to stay a little, or agree to talk another day?",
  faq: [
    ["Why did I refuse to go inside?", "Recall what the porch let you keep, such as cool air, the option to leave or a conversation between just two people. You may have wanted a visit with a clear edge."],
    ["What if the porch light went off?", "It could have been a sign that nobody expected another visitor. Check whether the door stayed open or somebody called your name. The other signals matter when you remember what the change meant to you."],
    ["Why did I sit alone on a neighbor’s porch?", "The room you borrowed may have offered a perspective you didn’t have at home. If you felt uneasy about being discovered, ask whether you had permission to be there or just hoped nobody would mind."],
    ["What if I couldn’t step back down?", "You may have reached a comfortable place and lost the easy route away. Identify whether you needed a hand, more light or more time to decide when you wanted to leave."],
  ],
  hint: "Who was on the porch, which way were you going, and what made you stay a little longer?",
});
