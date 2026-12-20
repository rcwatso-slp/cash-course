// Practice material for the Speech (dysarthria) tasks. Original content.
import type { Level } from '../../hub/types';

/** Level 1: single words. Level 2: short phrases. Level 3: sentences. Level 4: long sentences with long words and sound clusters. Functional phrases are mixed in at every level. */
export const CLEAR_SPEECH: Record<Level, string[]> = {
  1: [
    'water', 'coffee', 'yes', 'no', 'help', 'thank you', 'bathroom', 'blanket', 'telephone', 'tomorrow',
    'medicine', 'pillow', 'kitchen', 'nurse', 'butterfly', 'potato', 'Tuesday', 'umbrella', 'basket', 'window',
    'dinner', 'remote', 'glasses', 'hello', 'goodbye',
  ],
  2: [
    'I need help', 'Good morning', 'Thank you very much', 'Turn on the light', 'I’m thirsty', 'Call my daughter',
    'Close the door', 'A cup of coffee', 'Where are my glasses?', 'I’m cold', 'Not right now', 'See you later',
    'Pass the salt', 'I feel tired', 'Raise the bed', 'What time is it?', 'Open the window', 'Let’s go outside',
    'Turn up the TV', 'I’d like some water',
  ],
  3: [
    'Can I have some water, please?', 'I need to use the bathroom.', 'Please call my son and tell him I said hello.',
    'What time is my doctor’s appointment?', 'I would like a cup of coffee with milk.', 'My back hurts when I sit up.',
    'Could you turn the TV to the news?', 'I’d like to sit by the window for a while.', 'Please bring me another blanket.',
    'We should go to the store after lunch.', 'The weather is supposed to be nice tomorrow.', 'I left my glasses on the kitchen table.',
    'Can you help me find my phone?', 'My granddaughter is coming to visit on Sunday.', 'I’ll have the chicken soup and a roll, please.',
  ],
  4: [
    'Please schedule my physical therapy appointment for Wednesday afternoon.', 'The pharmacist explained the instructions for my new prescription.',
    'Six sisters sat by the seashore and shared fresh strawberries.', 'I’d like to speak with the supervisor about a billing mistake.',
    'Christopher scrubbed the kitchen cabinets until they sparkled.', 'The electrician replaced the broken switch in the basement.',
    'Could you repeat the last three digits of the confirmation number?', 'Thirty-three thick blankets were stacked on the closet shelf.',
    'My neighbor’s refrigerator stopped working during the thunderstorm.', 'We celebrated their anniversary at an Italian restaurant downtown.',
    'Bring your insurance card and a list of your medications to the visit.', 'The children splashed through puddles and tracked mud across the porch.',
    'Please transfer my call to the customer service department.', 'She practices the saxophone every Tuesday and Thursday evening.',
    'The weather forecast predicts scattered showers throughout the weekend.',
  ],
};

/** Loud & Clear phrases, short to long. */
export const LOUD_PHRASES: string[] = [
  'Good morning!', 'Hello!', 'Thank you!', 'I need help.', 'Come here, please.', 'How are you?', 'Excuse me!',
  'I’m ready to go.', 'Turn it up, please.', 'Can you hear me?', 'I’d like a glass of water.', 'Please close the door.',
  'Have a great day!', 'What’s for lunch today?', 'Let’s go for a walk.', 'Nice to see you again!',
];

/** Loud & Clear at level 4: full sentences, to keep a strong voice to the last word. */
export const LOUD_SENTENCES: string[] = [
  'Excuse me, could you tell me where the elevator is?', 'I’d like to order a turkey sandwich with no mayonnaise, please.',
  'Please wait for me, I need to get my coat and my keys!', 'My name is on the list for the two o’clock appointment.',
  'Could you please turn down the music? I can’t hear you.', 'I’ve been waiting here for almost thirty minutes.',
  'Watch out, the floor is wet right by the front door!', 'We’re going to be late if we don’t leave in five minutes.',
  'Would you like to come over and watch the game on Sunday?', 'I need to change my appointment from Tuesday to Friday.',
  'Dinner is ready, so please come and sit down at the table!', 'Can everybody in the back of the room hear me clearly?',
];

/** Pacing Board sentences (one box per word). */
export const PACING: Record<Level, string[]> = {
  1: ['I need help', 'Good morning', 'Thank you', 'I am tired', 'Turn it off', 'Call my son', 'I want coffee', 'Open the door'],
  2: ['I would like some water', 'Please turn on the light', 'Can you help me up', 'My name is on the list', 'I want to go outside', 'What time is lunch today'],
  3: [
    'Please call my daughter after dinner',
    'I would like the chicken and a salad',
    'Can you bring me my glasses please',
    'The bus comes at ten in the morning',
    'I need to pick up my medicine today',
  ],
  4: [
    'Please remind me to take my medicine before we leave for church',
    'The doctor wants me to walk for twenty minutes every single morning',
    'I left my jacket in the car so please bring it inside',
    'My grandson plays basketball at the community center on Wednesday nights',
    'Could you call the pharmacy and ask if my prescription is ready',
    'We are having spaghetti and garlic bread for dinner at six tonight',
    'The repairman said he would come back on Thursday between two and four',
    'I would rather sit outside on the porch until the sun goes down',
  ],
};

export const DDK = [
  { id: 'pa', label: 'puh-puh-puh', say: 'puh puh puh puh puh' },
  { id: 'ta', label: 'tuh-tuh-tuh', say: 'tuh tuh tuh tuh tuh' },
  { id: 'ka', label: 'kuh-kuh-kuh', say: 'kuh kuh kuh kuh kuh' },
  { id: 'ptk', label: 'puh-tuh-kuh', say: 'puh tuh kuh, puh tuh kuh, puh tuh kuh' },
] as const;
