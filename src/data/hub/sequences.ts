// Everyday tasks for Put It in Order. Steps are in the right order. Original content.

import type { Level } from '../../hub/types';

export interface Sequence {
  title: string;
  emoji: string;
  steps: string[];
}

export const SEQUENCES: Sequence[] = [
  // 3 steps
  { title: 'Make toast', emoji: '🍞', steps: ['Put bread in the toaster', 'Push the lever down', 'Spread butter on the toast'] },
  { title: 'Wash your hands', emoji: '🧼', steps: ['Turn on the water and wet your hands', 'Rub soap on your hands for 20 seconds', 'Rinse and dry your hands'] },
  { title: 'Mail a letter', emoji: '✉️', steps: ['Put the letter in the envelope', 'Put a stamp on the envelope', 'Drop it in the mailbox'] },
  { title: 'Drink a glass of water', emoji: '🥛', steps: ['Get a glass from the cabinet', 'Fill it at the sink', 'Drink the water'] },
  { title: 'Brush your teeth', emoji: '🪥', steps: ['Put toothpaste on the toothbrush', 'Brush your teeth', 'Rinse your mouth'] },
  { title: 'Take a pill', emoji: '💊', steps: ['Open the pill bottle', 'Take out one pill', 'Swallow it with water'] },
  // 4 steps
  { title: 'Make a cup of coffee', emoji: '☕', steps: ['Put a filter in the coffee maker', 'Add coffee grounds', 'Pour in water and turn it on', 'Pour the coffee into a mug'] },
  { title: 'Make a phone call', emoji: '📱', steps: ['Unlock your phone', 'Open the phone app', 'Dial the number', 'Wait for them to answer'] },
  { title: 'Make a sandwich', emoji: '🥪', steps: ['Get out two slices of bread', 'Spread mustard on the bread', 'Add turkey and cheese', 'Put the slices together'] },
  { title: 'Get dressed for cold weather', emoji: '🧥', steps: ['Put on your socks', 'Put on your shoes', 'Put on your coat', 'Put on your gloves'] },
  { title: 'Water a plant', emoji: '🪴', steps: ['Check if the soil is dry', 'Fill the watering can', 'Pour water on the soil', 'Put the can away'] },
  // 5 steps
  { title: 'Do a load of laundry', emoji: '🧺', steps: ['Sort the dirty clothes', 'Put the clothes in the washer', 'Add detergent and start the washer', 'Move the wet clothes to the dryer', 'Fold the dry clothes'] },
  { title: 'Scramble eggs', emoji: '🍳', steps: ['Crack the eggs into a bowl', 'Beat the eggs with a fork', 'Heat butter in a pan', 'Pour the eggs into the pan and stir', 'Put the eggs on a plate'] },
  { title: 'Go grocery shopping', emoji: '🛒', steps: ['Make a shopping list', 'Drive or ride to the store', 'Put the items in your cart', 'Pay at the checkout', 'Put the groceries away at home'] },
  { title: 'Refill a prescription', emoji: '🏥', steps: ['Check how many pills are left', 'Call the pharmacy with the prescription number', 'Wait for the text that it is ready', 'Go to the pharmacy', 'Pay and pick it up'] },
  { title: 'Take a shower', emoji: '🚿', steps: ['Get a clean towel ready', 'Turn on the water and check the temperature', 'Wash with soap and shampoo', 'Rinse off and turn off the water', 'Dry off with the towel'] },
  // 6–7 steps
  { title: 'Bake a frozen pizza', emoji: '🍕', steps: ['Read the directions on the box', 'Turn on the oven to heat up', 'Take the pizza out of the box and plastic', 'Put the pizza in the oven when it is hot', 'Set a timer', 'Take the pizza out with oven mitts', 'Let it cool, then cut it'] },
  { title: 'See the doctor', emoji: '🩺', steps: ['Call to make an appointment', 'Write the date on your calendar', 'Get a ride for that day', 'Check in at the front desk', 'Wait to be called', 'Talk with the doctor'] },
  { title: 'Send a text message', emoji: '💬', steps: ['Unlock your phone', 'Open the messages app', 'Pick the person to text', 'Type your message', 'Read it over', 'Press send'] },
  { title: 'Plan a birthday dinner', emoji: '🎂', steps: ['Pick a date', 'Invite the guests', 'Make a grocery list', 'Buy the food and a cake', 'Cook the dinner', 'Light the candles and sing'] },
  { title: 'Change a light bulb', emoji: '💡', steps: ['Turn off the light switch', 'Let the old bulb cool down', 'Unscrew the old bulb', 'Screw in the new bulb', 'Turn the switch back on', 'Throw away the old bulb'] },
  // 8–9 steps
  { title: 'Replace a flat tire', emoji: '🚗', steps: ['Pull over to a safe, flat place', 'Turn on the hazard lights and set the parking brake', 'Loosen the lug nuts a little', 'Raise the car with the jack', 'Take off the flat tire', 'Put on the spare tire', 'Lower the car to the ground', 'Tighten the lug nuts all the way'] },
  { title: 'Fly to visit family', emoji: '✈️', steps: ['Buy a plane ticket', 'Pack your suitcase', 'Get a ride to the airport', 'Check your suitcase at the counter', 'Go through security', 'Wait at the gate', 'Board the plane', 'Pick up your suitcase after you land'] },
  { title: 'Paint a bedroom', emoji: '🎨', steps: ['Pick a paint color', 'Buy the paint and brushes', 'Come home and move the furniture away from the walls', 'Put tape around the windows and trim', 'Paint the first coat', 'Let the first coat dry', 'Paint the second coat', 'Pull off the tape', 'Move the furniture back'] },
  { title: 'Apply for a job', emoji: '💼', steps: ['Look through the job ads', 'Choose a job that fits your skills', 'Update your resume for that job', 'Send in the application', 'Get a call to set up an interview', 'Go to the interview', 'Send a thank-you note for the interview', 'Get the job offer', 'Start your first day of work'] },
  { title: 'Bake a birthday cake', emoji: '🎂', steps: ['Read the recipe and get out the ingredients', 'Mix the batter', 'Pour the batter into a greased pan', 'Bake it until a toothpick comes out clean', 'Take the cake out of the oven', 'Let the cake cool completely', 'Spread the frosting', 'Put candles on top of the frosting', 'Light the candles'] },
  { title: 'Grow tomatoes', emoji: '🍅', steps: ['Buy a packet of seeds', 'Plant the seeds in small pots', 'Wait for the seeds to sprout', 'Move the young plants to the garden', 'Tie the tall plants to stakes', 'See yellow flowers open', 'See small green tomatoes form', 'Wait for the tomatoes to turn red', 'Pick the ripe tomatoes'] },
  { title: 'Move to a new apartment', emoji: '📦', steps: ['Tour a few apartments', 'Choose one and sign the lease', 'Pack your things in boxes', 'Load the boxes onto the truck', 'Drive the truck to the new place', 'Carry the boxes inside', 'Unpack the boxes', 'Flatten the empty boxes and recycle them'] },
  { title: 'Return an online order', emoji: '↩️', steps: ['Open the package and see the wrong item', 'Find the order on the website', 'Click “Start a return”', 'Print the return label', 'Put the item back in the box and seal it', 'Tape the label on the sealed box', 'Drop the box at the shipping store', 'Get the refund on your card'] },
  { title: 'Have a medical test done', emoji: '🧪', steps: ['Tell your doctor about a problem', 'The doctor orders a blood test', 'Call the lab for an appointment', 'Stop eating the night before', 'Check in at the lab', 'Have your blood drawn', 'The lab sends the results to your doctor', 'Your doctor calls you about the results'] },
];

/** Level 1: 3–4 steps. Level 2: 4–5. Level 3: 5–7. Level 4: 8–9. */
const STEPS: Record<Level, [number, number]> = { 1: [0, 4], 2: [4, 5], 3: [5, 7], 4: [8, 99] };
export const sequencesFor = (level: Level) => SEQUENCES.filter((s) => s.steps.length >= STEPS[level][0] && s.steps.length <= STEPS[level][1]);
