import {bySlug} from '../backend/dictionary.mjs';
import {expandedDictionaryArticle} from './expanded-dictionary-article.mjs';
import earlyPeople from './dictionary-articles-11a.mjs';
import familyAndBoss from './dictionary-articles-11b.mjs';
import familiarPeople from './dictionary-articles-11c.mjs';
import peopleScenes from './dictionary-articles-11d.mjs';
import travelA from './dictionary-articles-12a.mjs';
import travelB from './dictionary-articles-12b.mjs';
import travelC from './dictionary-articles-12c.mjs';
import peopleDetails from './dictionary-people-details.mjs';
import travelDetails from './dictionary-travel-details.mjs';
import peoplePractice from './dictionary-people-practice.mjs';
import travelPractice from './dictionary-travel-practice.mjs';
import {followUps} from './dictionary-scene-prompts.mjs';
import additionalFaq from './dictionary-people-travel-faq.mjs';

const split = line => line.split('|').map(part => part.trim());
const lines = text => text.trim().split('\n');
const rows = (text, count) => Object.fromEntries(lines(text).map(line => {
  const [slug, ...columns] = split(line);
  if (columns.length !== count || columns.some(value => !value)) {
    throw new Error('Check the editorial fields for ' + slug);
  }
  return [slug, columns.map(column => column.split(';').map(value => value.trim()))];
}));
const editorDetails = {...rows(peopleDetails, 4), ...rows(travelDetails, 4)};
const editorPractice = {...rows(peoplePractice, 5), ...rows(travelPractice, 5)};
const editorFaq = rows(additionalFaq, 2);

function richArticles(source) {
  return source.trim().split(/^# /m).filter(Boolean).map(block => {
    const [label, intro, ...rest] = lines(block);
    const [slug, coverAlt] = split(label);
    const subject = richPeoplePhrase[slug];
    const paragraph = rest.filter(line => /^[A-Za-z]/.test(line));
    const collect = mark => rest.filter(line => line.startsWith(mark + ' ')).map(line => split(line.slice(2)));
    return [slug, {
      intro, coverAlt,
      overview: ['What does it mean to dream about ' + subject + '?', ...paragraph],
      heading: 'Six dreams about ' + subject,
      scenarios: collect('+'),
      details: ['Details that change the reading', ...collect('*')],
      life: ['Connections to waking life', ...collect('>')],
      faq: collect('?'),
      action: collect('~')[0][0],
    }];
  });
}

function compactArticles(source, people = false) {
  const input = lines(source);
  const articles = [];
  for (let i = 0; i < input.length; i += 7) {
    const [slug, coverAlt, possibleMeaning, action] = split(input[i]);
    const entry = bySlug.get(slug);
    const subject = entry.title.toLowerCase();
    const intro = people ? 'Dreams about ' + personPhrase[slug] + ' can bring up ' +
      possibleMeaning[0].toLowerCase() + possibleMeaning.slice(1) : possibleMeaning;
    const [primary, contrast] = angles[slug];
    const practice = editorPractice[slug];
    const scenarios = input.slice(i + 1, i + 7).map(split);
    articles.push([slug, {
      coverAlt, intro,
      overview: ['What does it mean to dream about ' + (personPhrase[slug] || travelPhrase[slug] || subject) + '?', primary, contrast],
      heading: 'Six dreams about ' + (personPhrase[slug] || travelPhrase[slug] || subject),
      scenarios,
      details: ['Details that change the reading', ...editorDetails[slug]],
      life: ['Connections to waking life', ...practice.slice(0, 3)],
      faq: [...practice.slice(3), ...editorFaq[slug]],
      action,
    }]);
  }
  return articles;
}

const personPhrase = {
  neighbor:'a neighbor', nurse:'a nurse', stranger:'a stranger', bride:'a bride',
  celebrity:'a celebrity', classmate:'a classmate', daughter:'your daughter',
  doctor:'a doctor', 'former-partner':'a former partner', grandmother:'your grandmother',
  groom:'a groom', 'police-officer':'a police officer', sister:'your sister', son:'your son',
  teacher:'a teacher', twins:'twins',
};
const richPeoplePhrase = {
  baby:'a baby', child:'a child', friend:'a friend', father:'your father', mother:'your mother',
  boss:'your boss', brother:'your brother', colleague:'a colleague', grandfather:'your grandfather',
};
const travelPhrase = {
  road:'a road', suitcase:'a suitcase', car:'a car', bridge:'a bridge',
  map:'a map', elevator:'an elevator', intersection:'an intersection', airplane:'an airplane',
  bicycle:'a bicycle', bus:'a bus', escalator:'an escalator', helicopter:'a helicopter',
  highway:'a highway', motorcycle:'a motorcycle', 'parking-lot':'a parking lot', passport:'a passport',
  'railway-station':'a railway station', ship:'a ship', submarine:'a submarine', taxi:'a taxi',
  'traffic-light':'a traffic light', truck:'a truck', tunnel:'a tunnel',
};
const overviewNotes = `neighbor|A shared address or wall can make somebody present in your routine without making them responsible for your private life. The dream often gains clarity at the first point where either person asks for access or help.|Comfort with proximity is different from wanting a close relationship. If the two of you can exchange a greeting and move on, notice whether that brief recognition is already enough.
nurse|Dreams about nursing often place care in an action small enough to notice. Reaching a cup, explaining a procedure or hearing somebody's response can distinguish kindness from help you don't get a chance to shape.|If you were the helper, look for whether anyone knew when they would relieve you. The scene can describe the burden of tracking details around the clock even if every individual task is manageable.
stranger|Little shared history can leave a gesture carrying a surprising amount of weight. A wave in a public place may feel expected, while a person using the same gesture from inside your home changes what you think they understand about you.|Remember when you began to form an impression and what happened afterward. A first reaction can differ from an interpretation formed when the stranger explains the practical reason for being there.
bride|A bride may be the most visible person in a ceremony and still have limited room to speak. Start with what she chose herself, as that can distinguish wanting a commitment from wanting to make the people around her comfortable.|The reaction does not have to be either joy or doubt. You might want the promise and feel uncomfortable with its delivery. In life this can happen with commitments whose social expectations grow faster than the agreement.
celebrity|A famous person may create attention in the room even when they say almost nothing. Notice what other people expect from them and whether you share that expectation once they begin to act.|The actual person's work can matter if you admire a recognizable skill. If their identity hardly matters beside the crowd, consider what happens to an ordinary choice when performing it becomes public.
classmate|A classmate comes with a shared yardstick, like an assignment or a recognizable age. The dream may show whether being measured together makes you feel supported by peers or less able to see your own path clearly.|When you meet again far from school, what does the classmate still expect of you? An old role might return in the way you speak even when the original source of competition has left the room.
daughter|A changing family relationship can show up at a small point of departure. You might want to hold the doorway open and still hope she will come back later to tell you about what she chose.|If you feel protective, look for what help is actually needed and what only feels unfamiliar to watch. If you feel left behind, there may be a separate wish for time together that has little to do with a practical decision.
doctor|In a dream, a professional's finding can carry weight before you know how it was reached. Start with the part that changed how freely you could act, including when you learned enough to make your own choice.|The consultation also places a value on how much time you have to describe something. Reassurance can feel empty if you still haven't been able to say what feels uncertain. A specific answer may open more room than a broad promise.
former-partner|Dreams can restore the ordinary intimacy of a relationship before your present circumstances enter the scene. The order matters if a habit briefly feels familiar and a remembered conflict or boundary follows it.|Check whether you recognize the person most clearly in how they speak or in what you expected them to do. Those clues can point to memory of a person, a way of being with them, or a pattern that appears in other relationships.
grandmother|Small routines can make care easy to recognize, even after the place or person is no longer available in everyday life. Compare where you wanted to be looked after and where you wanted to learn how she did something.|Two feelings can be present in the same memory. You can miss a person and feel relieved that a recurring duty no longer falls in the same way. Remember which part of the scene prompted the change.
groom|A groom may draw attention to the gap between looking ready for an occasion and privately deciding what to promise. Consider what the ceremony requires publicly and which parts of the decision still need a private conversation.|Distinguish the role expected by the guests from the obligations both people will actually live with. After the celebration ends, an ordinary exchange often gives clearer clues about the relationship's priorities.
police-officer|The same visible authority can reassure somebody who needs help and unsettle somebody who cannot tell what law or rule is applied. Notice what the officer explains and when your sense of choice changes.|The scene may be easier to compare with waking life if you name the procedure involved. Being asked to prove something, being prevented from entering and seeing someone intervene each create a different relationship to power.
sister|Shared references can make a great deal understandable to a sister before you finish explaining. That closeness can also make people assume they already know what you want, particularly in a familiar family role.|Find the moment you acted as a pair and the point one of you chose something independently. If the dream changes after somebody compares you, ask whether either of you had been thinking in those terms beforehand.
son|Some dreams put the need for protection against the wish to watch a person become capable on their own terms. A small scene such as seeing him do a task differently from you can make that tension tangible.|Consider what changes if he asks for help, then what changes if he doesn't. Your part of the relationship can involve staying available while letting him form a separate answer to a question you've both faced.
teacher|A teacher may be the person who sets the pace and the person who can make something understandable. If the dream makes one of those roles feel absent, you may be asked to perform without a usable explanation or given time with no useful feedback.|Recall the exact kind of help the teacher offered. Being given a sample to examine differs from being told you are promising. In waking life, you may want the same kind of concrete attention at a particular stage of learning.
twins|Very similar features can make the differences in each twin's choices easier to see. Watch who makes a request separately and whether the others respond to that person or treat both as having one position.|A pair can offer closeness while making it hard to be addressed individually. Consider who gets to move away alone and whether there is still somewhere they can meet again without giving up that independence.
road|An open road can offer useful room to move while leaving you little guidance. A defined edge or a visible shoulder may be the thing that tells you whether you can travel at your pace and pause when you need to.|Look at the difference between the road's direction and your reason for using it. The view may be beautiful when the journey is voluntary, or tiring if you keep going because nobody has named a sensible rest point.
suitcase|Packing lets you make decisions about what matters before you move. A case you received already full can leave you carrying choices made by somebody else, even if you recognize most of what is in it.|The distinction between losing the bag and putting it down matters. A loss can interrupt a plan you value. Choosing to set the case down may let you notice how much attention it demanded during the trip.
car|In a car dream, independence often depends on ordinary controls working when you ask them to. Notice whether the difficulty arises before movement begins or after you already have speed you want to change.|Compare the person steering with the person who selected the destination. If they disagree, consider what the dream allows each one to say before the next junction. You may want to change an agreement about direction without operating everything yourself.
bridge|The bridge concentrates a whole transition into the length of a crossing. Notice whether you hesitate at the first step, in the middle where both banks are distant, or on arrival when you have to decide whether to keep going.|Its physical details matter when you compare it with life. Strength feels different from width, and seeing a person safely on the other side can provide different reassurance than seeing the whole path for yourself.
map|A map offers more detail than a road sign, but can require time to locate yourself. The dream can express the relief of finally placing your actual circumstances in a plan that had seemed too large to use.|If other people know the route from experience, compare their directions with what you can observe. Feeling lost may hinge on one misunderstood label even though your destination has not changed.
elevator|An elevator separates your choice of floor from the movement that takes you there. The device can do most of the work, and it can also leave you dependent on a signal that tells you where you are.|Notice how you handled the moment after the doors opened. An unexpected destination feels different if you can step back inside immediately. That ability to reverse may explain why a fast shift is exciting in one dream and frightening in another.
intersection|An intersection makes separate routes compete for a little space and time. Being sure where you are going may not solve when it is safe to go, especially if other people have a route you cannot see.|Examine how much is at stake in the turn. A reversible turn can give you information. A route with no way back might reasonably call for waiting until you can see signs or speak to somebody ahead.
airplane|The choice to board can carry special weight because once the plane leaves you have few ways to choose a different direction. Excitement often comes with the relief of entrusting the rest to somebody who knows the route.|When the scene becomes uncomfortable, identify where the uncertainty enters. Preparing to go through a gate uses a different kind of attention from dealing with movement you cannot see or prevent during the flight.
bicycle|A bicycle makes both resources visible. Your muscles supply motion and your attention keeps you upright. A change to the path or somebody else's pace can affect either resource without wiping out the skill you already have.|The pleasure of riding can come from being able to leave the main road, hear your surroundings and stop when the view deserves time. Compare those freedoms with your experience of sharing a route on somebody else's schedule.
bus|A bus offers regular travel with other people while limiting its stops to a workable route. The dream may hinge on being carried reliably or finding the shared schedule doesn't include a place you need to get to.|Notice whether you know how to ask for a stop and whether you can move to the door. A pressure to stay aboard can arise from the crowd or from uncertainty about what comes next if you leave.
escalator|An escalator can provide help without asking much of you after you step on. A crowded one can also remove your freedom to stop at exactly the distance or speed you would use on stairs.|The ends can matter more than the ride. You may manage the moving steps and need time to rebalance where they go flat. That can resemble adjusting after the help you counted on is withdrawn.
helicopter|A view from above can eliminate the immediate problem of a blocked route while bringing a different question into focus. Having access to a place and having permission or room to land there are separate parts of the trip.|Check who asked for the helicopter and what it changed on the ground. A rapid response can provide welcome support or surprise the people who have been making a slower plan work.
highway|Traveling rapidly with other people can make a route efficient and increase the amount of time you need to change your plans. Find out when you first want to leave and how early you can actually move across the lanes.|When highway traffic slows, a dream may highlight depending on the same route as many other people. Check what you can learn or decide while the larger bottleneck stays outside your control.
motorcycle|The movement of the motorcycle gives you direct feedback about direction and speed. Its exposed design makes weather and road surface matter in a different way than they do through a passenger window.|Figure out where the dream feels personal. You may enjoy choosing when to turn and still prefer somebody else to ride with you. The way the group sets the pace can determine whether company makes the ride better.
parking-lot|A parking lot is used before and after another activity and can carry feelings from that transition without becoming the destination itself. Notice whether the private moment inside a car gave you somewhere to reset.|Similarity between rows makes a small useful detail matter. Knowing the location of one marker can save many steps. Look for an ordinary organizational cue you could set before starting an absorbing activity elsewhere.
passport|A small document can affect a whole trip because one part of the system accepts it as proof. The dream may distinguish already knowing who you are from being able to establish it under a particular set of rules.|An unfamiliar checkpoint can bring both nerves and curiosity. Pay attention to whether you understand the question being asked and whether you can submit your own answer rather than relying on somebody else to speak for you.
railway-station|A station can be where several people's plans are coordinated before they split or board together. You may want to notice who knows their platform, who has enough time to wait and who needs a clear answer about a departure.|Even when none of the trains belongs to you, their movement can make you feel late. Look at what you were actually scheduled to take and what would change if you could wait nearby with a better view of the information.
ship|A ship can make an extended journey feel like its own temporary world. You travel while eating, sleeping or sharing responsibilities with people who may view the voyage quite differently.|The distance from shore affects how much support you can call on immediately. Think of the resources already aboard and the person responsible for closing the gap between what the trip promises and what you need each day.
submarine|A submarine can carry you toward details you cannot see from the surface and still keep you within a protective shell. Notice how much you trust what lets you explore without losing contact with the larger world.|Limited air or a short view can tell you when enough is enough. If you need to surface, that moment can preserve what you learned during the descent without requiring you to finish every question below.
taxi|A taxi lets you choose an overall destination while someone else takes responsibility for directions and driving. The arrangement can be reassuring when you both understand the route's purpose and what will change the fare.|A stranger's control may become most visible at the point when you want to ask for a different stop. Consider what you actually know about the agreement and the choice you can still make as the traveler.
traffic-light|A light coordinates actions that may be individually reasonable and unsafe together. Look beyond the color and notice which path you're on, who is crossing and how much room people have to move before it changes.|When signs are unclear, it matters whether other people see the same ambiguity. An agreed hand signal or a clear voice can change your willingness to proceed even though the light itself hasn't improved.
truck|A truck can carry a load that would be impossible to move by hand. The extra carrying capacity changes what you expect to deliver and what you have to consider about stopping, turning and finding a place to unload.|Consider which part of the dream centers on the person driving and which people are relying on the delivery. Expectations about who waits, helps or takes the goods at the end can alter how demanding the whole trip feels.
tunnel|A tunnel narrows your choices for a period and can make the next visible few feet feel particularly important. Its regular sides may be reassuring if you know there's a usable exit and constricting if you keep wondering how long remains.|The first change in light, air or sound may explain why you feel closer before you have proof. If every cue looks identical, the difficult part can be deciding where realistic endurance ends and where you need information.`;
const angles = Object.fromEntries(lines(overviewNotes).map(line => {
  const [slug, ...paragraphs] = split(line);
  return [slug, paragraphs];
}));

const related = Object.fromEntries(lines(`
baby child mother father daughter
child baby school playground teacher
friend colleague classmate stranger sister
father grandfather mother son teacher
mother grandmother father daughter homecoming
boss colleague office exam teacher
brother sister twins grandfather friend
colleague boss office classmate teamwork
grandfather grandmother father mother clock
neighbor house door window friend
nurse hospital doctor medicine child
stranger neighbor friend crowd door
bride wedding groom dress ring
celebrity performance concert theater friend
classmate school teacher exam colleague
daughter child mother father son
doctor nurse hospital blood
former-partner divorce friend wedding
grandmother grandfather mother kitchen family-reunion
groom wedding bride suit ring
police-officer uniform prison passport
sister brother twins mother friend
son child father daughter brother
teacher school classmate exam classroom
twins brother sister baby mirror
road car intersection highway bridge
suitcase passport railway-station airplane backpack
car road traffic-light parking-lot highway
bridge road river crossing tunnel
map road intersection passport railway-station
elevator escalator stairs office hotel
intersection road traffic-light highway car
airplane airport passport suitcase helicopter
bicycle road motorcycle hill car
bus railway-station ticket taxi road
escalator elevator stairs railway-station mall
helicopter airplane airport flying mountain
highway road car intersection truck
motorcycle bicycle road highway car
parking-lot car truck road key
passport airport suitcase airplane map
railway-station train bus suitcase clock
ship boat ocean harbor submarine
submarine ship ocean diving boat
taxi bus car road suitcase
traffic-light intersection car road highway
truck car highway road parking-lot
tunnel bridge road cave subway
`).map(line => {
  const [slug, ...links] = line.split(' ');
  return [slug, links.filter(link => bySlug.has(link))];
}));

const input = [
  ...richArticles(earlyPeople), ...richArticles(familyAndBoss), ...richArticles(familiarPeople),
  ...compactArticles(peopleScenes, true),
  ...compactArticles(travelA), ...compactArticles(travelB), ...compactArticles(travelC),
];

export const peopleAndTravelArticles = Object.fromEntries(input.map(([slug, content]) => {
  const entry = bySlug.get(slug);
  const intro = content.intro;
  const topic = content.scenarios[0][0].toLowerCase();
  const seoDescription = intro.length >= 105 && intro.length <= 170
    ? intro : 'Explore ' + entry.title.toLowerCase() + ' dream meanings, including ' + topic + '. Compare six possible readings with your feelings and everyday life.';
  const scenarios = content.scenarios.map(([label, reading], index) => {
    const followUp = followUps.get(slug + ':' + (index + 1));
    return [label, followUp ? reading + ' ' + followUp : reading];
  });
  return [slug, expandedDictionaryArticle(entry, {
    ...content, scenarios, seoDescription, lead:entry.question, hint:entry.question, related:related[slug],
  }, {includeDictionaryText:false})];
}));
