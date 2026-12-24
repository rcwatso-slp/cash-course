// Crossword words by theme. Every word has an easy clue (levels 1–2) and a harder one (levels 3–4).
// A word appears in only one theme, so each patient's used words can be remembered by the word alone.

export interface CrosswordWord {
  /** Capital letters, no spaces. */
  word: string;
  easy: string;
  hard: string;
  /** Theme id. */
  theme: string;
}

export interface CrosswordTheme {
  id: string;
  title: string;
  emoji: string;
}

export const CROSSWORD_THEMES: CrosswordTheme[] = [
  { id: 'food', title: 'Food and Drink', emoji: '🍎' },
  { id: 'animals', title: 'Animals', emoji: '🐕' },
  { id: 'house', title: 'Around the House', emoji: '🏠' },
  { id: 'weather', title: 'Weather and Seasons', emoji: '⛅' },
  { id: 'clothes', title: 'Clothes', emoji: '👕' },
  { id: 'body', title: 'Body and Health', emoji: '💪' },
  { id: 'music', title: 'Music and Movies', emoji: '🎵' },
  { id: 'sports', title: 'Sports and Games', emoji: '⚽' },
  { id: 'travel', title: 'Travel and Places', emoji: '🚗' },
  { id: 'garden', title: 'Garden and Nature', emoji: '🌳' },
  { id: 'jobs', title: 'Jobs', emoji: '👷' },
  { id: 'holidays', title: 'Holidays and Parties', emoji: '🎉' },
];

/** One word per line: WORD | easy clue | harder clue */
const LISTS: Record<string, string> = {
  food: `
BREAD | You make toast with it | Rye or sourdough
EGG | A hen lays it | It can be scrambled, poached or deviled
SOUP | You eat it hot from a bowl with a spoon | Chowder or minestrone
RICE | Small white grains you cook in water | Grain grown in flooded fields
CORN | Yellow vegetable that grows on a cob | It has ears but cannot hear
HAM | Pink meat, often served at Easter | It comes from a pig and may have a honey glaze
PIE | Round dessert with a crust, often apple | It has a crust and a filling
TEA | Hot drink made with a bag | Earl Grey or chamomile
MILK | White drink that comes from a cow | It can be skim, whole or two percent
BEANS | You put these in chili | Kidney, pinto and navy
APPLE | Red fruit that grows on a tree | Granny Smith or Gala
ONION | This vegetable makes you cry when you cut it | Its layers can bring tears to your eyes
BUTTER | Yellow spread for toast | It is churned from cream
CHEESE | Cheddar and Swiss are kinds of this | Brie or Gouda
COFFEE | Hot drink many people have in the morning | Espresso, for one
CARROT | Long orange vegetable | A snowman might have one for a nose
POTATO | French fries are made from this | Idaho is known for this vegetable
SANDWICH | Two slices of bread with a filling | A club or a BLT
PANCAKES | Flat breakfast food with syrup | They come in a short stack
LEMONADE | Cold drink made from sour yellow fruit | Children sell it at a stand in summer`,
  animals: `
DOG | This pet barks | Man’s best friend
CAT | This pet says meow | It is said to have nine lives
COW | Farm animal that gives milk | Jersey or Holstein
PIG | Pink farm animal that says oink | Its home is a sty
HEN | A female chicken | She sits on her eggs
BEE | Insect that makes honey | It lives in a hive
BEAR | Big furry animal that sleeps all winter | Grizzly or polar
DUCK | Bird that says quack | Mallard, for one
GOAT | Farm animal with horns and a beard | A billy or a nanny
FROG | Green animal that hops and says ribbit | It begins life as a tadpole
HORSE | You ride this animal with a saddle | Palomino or Clydesdale
SHEEP | Wool comes from this animal | Count these to fall asleep
RABBIT | It has long ears and hops | It lives in a burrow or a hutch
TURTLE | Slow animal with a shell | It can hide inside its own home
MONKEY | It swings in trees and likes bananas | Baboon or howler
SPIDER | It has eight legs and spins a web | Black widow, for one
PENGUIN | Black and white bird that cannot fly | Bird that looks dressed for a formal dinner
ELEPHANT | Huge gray animal with a trunk | It is said to never forget
SQUIRREL | Small animal that hides acorns | Bushy-tailed nut collector
BUTTERFLY | Insect with large, colorful wings | It used to be a caterpillar`,
  house: `
BED | You sleep in this | It may have a headboard and a box spring
SOFA | Long, soft seat for the living room | Another word for couch
LAMP | Turn this on for light | It needs a bulb and often has a shade
DOOR | You open this to go into a room | It swings on hinges
SINK | You wash dishes in this | Basin under the faucet
RUG | It covers part of the floor | You might sweep a secret under it
KEY | It opens a lock | You carry it on a ring
CLOCK | It tells the time | It has a face and hands
CHAIR | One person sits on this | A recliner or a rocker
TABLE | You eat dinner at this | It has legs, and it may have a leaf
STOVE | You cook food on this | It has burners
BROOM | You sweep the floor with this | It goes with a dustpan
MIRROR | You see yourself in this | It shows your reflection
WINDOW | You look outside through this | It has panes, a frame and a sill
PILLOW | You rest your head on this in bed | At bedtime, it goes inside a case
CARPET | Soft covering for the whole floor | It can be wall-to-wall
STAIRS | You climb these to the second floor | A flight inside the house
BATHTUB | You soak in this to get clean | It might have claw feet
BLANKET | It keeps you warm in bed | An afghan or a quilt
CURTAINS | They hang over the window | Drapes`,
  weather: `
RAIN | Water that falls from clouds | It might come down in cats and dogs
SNOW | White flakes that fall in winter | Skiers hope for this
SUN | It is bright and warm in the daytime sky | The star closest to us
WIND | Moving air that can blow your hat off | A breeze or a gale
ICE | Frozen water | It makes winter roads slick
FOG | Thick cloud near the ground that is hard to see through | San Francisco is known for this
FALL | Season when leaves change color | Autumn
HAIL | Balls of ice that drop from the sky | Frozen stones that can dent a car
COLD | The opposite of hot | It can be a temperature or an illness
CLOUD | White, fluffy thing in the sky | Every one has a silver lining
STORM | Bad weather with thunder and lightning | The calm comes before it
FROST | Thin white ice on the grass in the morning | A cold coating, or a poet named Robert
SPRING | Season when flowers start to bloom | A season, or a coil in a mattress
SUMMER | The hottest season | It begins in June
WINTER | The coldest season | It begins in December
THUNDER | The loud boom in a storm | It follows lightning
TORNADO | Spinning, funnel-shaped storm | Twister
RAINBOW | Arch of colors in the sky | Legend says there is gold at its end
UMBRELLA | You hold this over you to stay dry | Mary Poppins traveled with one
HURRICANE | Very strong storm that comes from the ocean | It has an eye, and it is given a name`,
  clothes: `
HAT | You wear it on your head | A fedora or a beret
SHOE | It has laces and goes on your foot | It has a tongue, a heel and a sole
SOCK | Soft thing that keeps your foot warm | Its mate gets lost in the dryer
BELT | It goes around your waist and holds up your pants | It has a buckle
COAT | You wear it outside when it is cold | A parka, for one
TIE | Men wear it around the neck with a suit | A common Father’s Day gift
SUIT | Matching jacket and pants | Hearts or clubs, or an outfit for the office
VEST | Top with no sleeves, worn over a shirt | The third part of a three-piece outfit
SHIRT | It has sleeves and buttons down the front | A polo or a flannel
DRESS | A woman’s one-piece outfit | A gown, for example
PANTS | They have two legs and a zipper | Slacks
BOOTS | You wear these on your feet in the snow | A cowboy wears these with spurs
SCARF | You wrap it around your neck in winter | A knitter’s long, narrow project
GLOVES | They keep all your fingers warm | A boxer laces these up
JACKET | Short coat with a zipper | A book can wear one, too
BUTTON | Small round thing that closes a shirt | It goes through a hole on your cuff
POCKET | You keep your keys or change in this | Place for a wallet, or for an eight ball
SWEATER | Warm knitted top | A cardigan or a pullover
PAJAMAS | You wear these to bed | Nightwear with a top and bottoms
SANDALS | Open shoes for summer | Beach footwear with straps
SLIPPERS | Soft shoes you wear inside the house | Dorothy’s were ruby red`,
  body: `
ARM | Your hand is at the end of this | It has a biceps and a triceps
LEG | Your foot is at the end of this | It has a thigh, a shin and a calf
EYE | You see with this | It has a lid, a lash and a pupil
EAR | You hear with this | It has a drum and a lobe
NOSE | You smell with this | It may run when you are sick
KNEE | Your leg bends here | You get down on one to propose
HAND | It has five fingers | It can be shaken, or dealt
FOOT | It has five toes | It is twelve inches long
BACK | Your spine runs down this | It may ache after heavy lifting
NECK | It is between your head and your shoulders | A giraffe’s is very long
HEART | It pumps your blood | It beats about 100,000 times a day
TEETH | You brush these after you eat | They can be wisdom or baby
MOUTH | You eat and talk with this | A river has one, and so do you
ELBOW | Your arm bends here | It has a funny bone
NURSE | This person helps the doctor care for you | Florence Nightingale, for one
DOCTOR | You visit this person when you are sick | One who makes rounds at a hospital
STOMACH | Food goes here after you swallow | It may growl before lunch
MEDICINE | You take this to feel better | Laughter is said to be the best one
SHOULDER | Your arm joins your body here | Someone may cry on yours
EXERCISE | Walking and lifting weights are kinds of this | A workout`,
  music: `
SONG | You sing this | A tune with words
DRUM | You hit this with sticks | It keeps the beat
BAND | A group that plays music together | It marches at halftime
HARP | Tall instrument with many strings that angels play | Its strings are plucked with both hands
HORN | You blow into this brass instrument | A brass instrument, or a part of a car
JAZZ | Music style from New Orleans | Louis Armstrong’s kind of music
PIANO | It has black and white keys | A grand or an upright
RADIO | You listen to music on this in the car | It has AM and FM
DANCE | You move your feet to music | The waltz or the tango
FLUTE | You blow across this silver instrument | Woodwind that is held out to the side
CHOIR | A group that sings in church | Sopranos, altos, tenors and basses
MOVIE | You watch this on a big screen | It may win an Oscar
ACTOR | A person who plays a part in a film | John Wayne or Tom Hanks
OPERA | A play where the words are sung | Carmen or Aida
GUITAR | It has six strings and you strum it | Willie Nelson’s is named Trigger
VIOLIN | You hold this under your chin and play it with a bow | A fiddle
TICKET | You buy this to get into a show | A fan’s way in, or a speeder’s bad news
COMEDY | A funny show | It is meant to make you laugh
TRUMPET | Loud brass instrument with three valves | A bugler might also play this
POPCORN | Crunchy snack at the theater | Its kernels burst when they are hot`,
  sports: `
BAT | A baseball player swings this | A flying mammal, or a slugger’s tool
BALL | You throw and catch this | A round toy, or a fancy dance
GOLF | You play this with clubs on a green course | It has tees, birdies and bogeys
GOAL | You score this in soccer or hockey | A point in soccer, or something to aim for
TEAM | A group of players | There is no “I” in it
DICE | You roll these cubes with dots | Snake eyes come from these
RACE | The fastest runner wins this | The Kentucky Derby or the Indy 500
BINGO | You cover numbers on a card and shout this | Game where someone may call “B-12”
CARDS | You shuffle and deal these | A deck has 52 of them
CHESS | Board game with kings and queens | It ends in checkmate
POKER | Betting game where you can win with a full house | A game for bluffing
COACH | This person tells the players what to do | Vince Lombardi, for one
TENNIS | You hit a ball over a net with a racket | Sport where love means zero
SOCCER | Players kick the ball and cannot use their hands | Pelé’s sport
HOCKEY | Played on ice with a puck | Sport with a power play
PUZZLE | You put the pieces together to make a picture | A jigsaw, for one
BOWLING | You roll a ball to knock down pins | Sport with strikes, spares and gutters
FISHING | You do this with a rod and a hook | Hobby that takes bait and patience
SWIMMING | You do this in a pool | Its strokes include the crawl
BASEBALL | Sport with a pitcher and home runs | Babe Ruth’s game
CHECKERS | Board game with red and black pieces | Game where you say “King me!”`,
  travel: `
CAR | You drive this on the road | A sedan or a convertible
BUS | Big yellow vehicle that takes children to school | Greyhound runs these
MAP | It shows you where places are | It has a legend and a scale
BOAT | It floats on water | A canoe or a ferry
ROAD | Cars drive on this | All of them lead to Rome, they say
LAKE | Water with land all around it | Erie or Superior
PARK | Outdoor place with grass, benches and swings | Yellowstone, for one
CITY | Big place with tall buildings | Chicago or Boston
BANK | You keep your money here | A place for savings, or the side of a river
TRAIN | It runs on tracks | It has a conductor and a caboose
PLANE | It flies people through the sky | It needs a runway
HOTEL | You stay here on a trip | The Ritz, for one
BEACH | Sandy place next to the sea | A place to build a castle
BRIDGE | It lets you drive over a river | The Golden Gate, for one
CHURCH | People pray and sing hymns here on Sunday | It may have a steeple
MUSEUM | You look at art or old things here | The Smithsonian or the Louvre
AIRPORT | You go here to fly on a trip | O’Hare or LaGuardia
LIBRARY | You borrow books here | A quiet place with due dates
SUITCASE | You pack your clothes in this for a trip | It goes round and round at baggage claim
PASSPORT | You need this to travel to another country | It is stamped at the border`,
  garden: `
TREE | It has a trunk and branches | An oak or a maple
ROSE | Red flower with thorns | Valentine’s Day flower
LEAF | It is green, and it grows on a branch | It turns red or gold in October
SEED | You plant this small thing and it grows | A packet at the garden store holds many of these
ROCK | Hard, heavy thing you find on the ground | Granite, or Elvis’s kind of music
HOSE | You water the plants with this | It may be coiled by the spigot
RAKE | You gather leaves with this tool | It has teeth but never bites
SOIL | Plants grow in this dirt | Earth in a flowerpot
NEST | A bird lays eggs here | A robin’s home of twigs
MOON | It shines in the sky at night | It can be full, half or new
STAR | It twinkles in the night sky | You may wish upon one
GRASS | You mow this | It is said to be greener on the other side
RIVER | Long, moving water that goes to the sea | The Mississippi or the Nile
TULIP | Cup-shaped flower that grows from a bulb | Flower that Holland is known for
DAISY | White flower with a yellow center | “He loves me, he loves me not” flower
OCEAN | Salty water with big waves | Atlantic or Pacific
FLOWER | You might put this pretty plant in a vase | It opens from a bud
SHOVEL | You dig holes with this | Tool for clearing a snowy driveway
GARDEN | You grow vegetables here | Eden, for one
MOUNTAIN | Very tall, rocky land that people climb | Everest, for one`,
  jobs: `
VET | A doctor for animals | A pet’s doctor, or one who served
COOK | This person makes food in a kitchen | Too many of them spoil the broth
POET | This person writes rhymes | Emily Dickinson, for one
BAKER | This person makes bread and cakes | One who kneads dough
PILOT | This person flies a plane | Amelia Earhart, for one
JUDGE | This person wears a black robe in court | One with a gavel
CLERK | This person helps you at the store counter | Store worker who rings up a sale
MAYOR | The leader of a city | One who works at city hall
GUARD | This person watches a bank to keep it safe | One who stands watch at Buckingham Palace
MINER | This person digs for coal under the ground | One who hoped to strike gold in 1849
FARMER | This person grows crops and raises cows | One who drives a tractor
BARBER | This person cuts men’s hair | One who works by a striped pole
WAITER | This person brings your food in a restaurant | One who hopes for a tip
LAWYER | This person helps you in court | Perry Mason, for one
TAILOR | This person sews and fixes suits | One who takes up hems
TEACHER | This person works with students at school | One who grades papers
PLUMBER | This person fixes leaky pipes | One to call about a clogged drain
PAINTER | This person uses a brush and a roller on walls | Monet or Picasso
SOLDIER | This person serves in the army | One who takes orders from a sergeant
DENTIST | This person cleans your teeth | One who says “Open wide”
MECHANIC | This person fixes cars | One who looks under your hood`,
  holidays: `
CAKE | You put birthday candles on this | It is sliced after a wish
GIFT | It is wrapped in paper with a bow | It is better to give one than to get one
FLAG | Red, white and blue cloth you wave on July 4th | Betsy Ross is said to have sewn one
BELL | It goes “ding dong” | The Liberty one has a crack
RING | You wear this on your finger when you are married | It often comes with a proposal
SANTA | He brings toys at Christmas | He makes a list and checks it twice
PARTY | People get together and have fun at this | It may be a surprise
BRIDE | The woman who gets married | She tosses the bouquet
WITCH | She wears a black pointed hat at Halloween | She stirs a cauldron
TOAST | You raise your glass and say this at dinner | The best man gives one
GHOST | This Halloween spook says “Boo!” | Casper, for one
CAROLS | Songs you sing at Christmas | “Silent Night” and “Deck the Halls”
TURKEY | You eat this bird on Thanksgiving | It is carved in November
EASTER | Spring holiday with bunnies and colored eggs | Sunday with a hunt on the lawn
SLEIGH | Santa rides in this | It is pulled by reindeer
CANDLE | It has a wick and a flame | It melts as it shines
PARADE | Bands and floats go down the street in this | Macy’s puts one on each November
PUMPKIN | You carve this orange thing at Halloween | It turned into Cinderella’s carriage
COSTUME | You wear this to dress up at Halloween | A disguise for October 31
WEDDING | Two people get married at this | An event with vows and a tall cake
FIREWORKS | They light up the sky on July 4th | A loud, bright Independence Day show`,
};

export const CROSSWORD_WORDS: CrosswordWord[] = CROSSWORD_THEMES.flatMap((t) =>
  LISTS[t.id]
    .trim()
    .split('\n')
    .map((line) => {
      const [word, easy, hard] = line.split('|').map((s) => s.trim());
      return { word, easy, hard, theme: t.id };
    }),
);

export const crosswordTheme = (id: string): CrosswordTheme | undefined => CROSSWORD_THEMES.find((t) => t.id === id);
