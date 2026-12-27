// Follow-up questions specific to the interpretations in batches 11 and 12.
const prompts = `
baby 6 Was the faster growth welcome or rushed?
father 6 Which part of the relationship felt worth preserving?
boss 4 How recently did anyone confirm that expectation? | 5 In the dream, who else could make a choice? | 6 Who decides what can safely wait?
brother 1 Notice who chose which end to carry. | 3 Could he have corrected it himself afterward? | 4 What did you enjoy about being asked? | 5 Did anybody need to understand why it mattered? | 6 How long did the change feel possible?
colleague 1 Decide what you want to answer independently. | 3 The moment you notice the omission matters. | 5 Who receives the result from them next? | 6 Notice what still needs judgment as well.
grandfather 3 What detail would you tell another person? | 5 Give him time to describe his preference.
neighbor 1 Did you know what returning it involved? | 2 When did you think they would stop? | 3 Would you have liked to keep talking? | 5 Were those encounters predictable or by chance? | 6 What do both of you need to know?
nurse 1 What would a useful response start with? | 3 Which step would you want explained first? | 4 When your shift ended, who came to relieve you? Knowing exactly what you could hand over might have made it easier to leave. | 6 Ask what would count as enough support.
stranger 1 When did you stop feeling lost? | 4 Did you willingly show them around? | 6 Was another person available to help too?
bride 1 What would you have kept the same? | 2 Was the quiet long enough to decide? | 3 Which people would you have warned first? | 4 Whom does she turn to for support? | 6 Recall what you said once you could speak freely.
celebrity 1 The exact words may be the important detail. | 2 Was the shift in behavior a relief? | 3 Who chose what you would show? | 4 Would you have wanted a picture for yourself? | 5 What did you wish they knew about you personally?
classmate 6 Did your talk feel more open after the reunion began?
daughter 2 When did you learn where she was going?
doctor 1 What could you still decide without the result? | 6 Was another source of information available?
former-partner 2 When do you remember stopping the argument? | 3 Did keeping it require ongoing contact? | 5 How did the other person respond to the refusal? | 6 Notice how you felt when the search ended.
grandmother 4 Which practical part was most tiring for her? | 5 What does the phrase still make easier today? | 6 Do other people remember the same method?
groom 2 How would you ask to have the discussion? | 4 Notice whom the person actually addresses first. | 5 Who shows you where the process can pause?
police-officer 3 Was the same rule stated to both people?
sister 1 Which background did you assume she understood? | 2 How did you both react to the comparison? | 4 Name the specific step you could offer. | 6 Did anybody ask how your memories were formed?
teacher 1 Picture how you would use the advice afterward. | 3 Does your current setting reward the same skill? | 4 How would you find out what they understood? | 5 Ask when that example would be available. | 6 What signal told you another attempt was welcome?
twins 1 Which detail helped you correct your assumption? | 2 Where were they most easily able to reunite? | 3 Did either person ask for help directly? | 5 What does each account help you understand? | 6 Who could check which job went unfinished?
road 3 What did the surface let you try? | 4 Did somebody familiar recognize the direction you chose? | 5 Which way did people let you pass? | 6 What felt possible just past the turn?
suitcase 1 What were you willing to leave unpacked? | 3 When did the person notice you had switched?
car 1 Who else could help check the speed? | 2 How clearly had you agreed on the destination? | 3 What could you still reach without driving? | 4 Who could put that choice within reach? | 5 Which part could you still see clearly? | 6 Think of the moment you could finally rest.
bridge 1 How did it feel when you reached the bank? | 2 What became more visible while you waited? | 4 Would you want them nearby once you start? | 6 Who could help you find the entrance?
map 1 What could you see from where you stood? | 3 Which marker suddenly matched what you saw? | 5 What can you confirm without asking them?
elevator 1 Could you tell whether it registered the request? | 2 Which preparation would make the ride feel easier? | 4 Did you have enough time to look around? | 6 How much time did that choice actually save or cost?
intersection 1 How easy would it be to reverse? | 2 Who has the authority to set the order?
airplane 3 What changed between the announcement and your reaction? | 4 Which sign would have shown the right destination? | 5 Who could tell you why the wait began?
bicycle 2 How much of the bend was visible? | 3 When could you choose to practise alone? | 5 What movement began to feel familiar first? | 6 When did you agree how to share the task?
bus 1 Where would you go while you waited? | 3 Did you tell them where you planned to leave? | 4 Who would have had current information about the route?
escalator 1 How readily could you step off again? | 2 How would you know if the approach is working? | 4 Was there another way to reach the same level? | 5 Where was there enough space to pass comfortably?
helicopter 1 Who explained the plan once you were aboard? | 2 What would make the ground ready for you?
highway 3 Would a companion have changed your choice of route? | 4 Which exit remains practical after things slow down? | 5 What can the slower route still accomplish today?
motorcycle 1 What would help if your preferred route closes? | 5 Did you know what had made it stop? | 6 What happens if you get there after them?
parking-lot 1 Did you remember the row from a different direction? | 4 Which approval did you assume you already had?
passport 1 When could somebody have spotted the missing document?
railway-station 2 Could you tell which trains accepted your ticket? | 3 Who heard the information early enough to act? | 4 Which thing would you have said sooner?
ship 1 Who had already committed to the voyage? | 2 How would you arrange some time alone on board? | 4 Where did you need someone to guide you? | 5 What made the corner quiet enough to rest?
submarine 6 Which part did you want to describe first?
taxi 1 What would give you a workable second option? | 5 Did either person agree to arrive later?
traffic-light 1 What else could you see beyond the red light? | 2 Who could clear the space needed for the move? | 3 What earlier clue would have let you prepare? | 4 What made one signal more relevant than another? | 5 Could all the people involved see the same cue? | 6 Who actually gets enough time to cross?
truck 1 Which part of the load needs the most room? | 6 Which task could somebody else do during the delay?
tunnel 1 Were the conditions at the exit clear from here?
`;

export const followUps = new Map(prompts.trim().split('\n').flatMap(line => {
  const firstSpace = line.indexOf(' ');
  const slug = line.slice(0, firstSpace);
  return line.slice(firstSpace + 1).split(' | ').map(prompt => [slug + ':' + prompt[0], prompt.slice(2)]);
}));
