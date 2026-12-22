// What's happening at the North Pole each day of December. [elves, Santa, reindeer]
'use strict';
const NEWS = {
  1: ['Unpacked the toy tools and oiled the conveyor belts.', 'Opened the very first sack of letters.', 'Back from summer pasture, stretching their legs.'],
  2: ['Painted 10,000 wooden trains bright red.', 'Read letters by the fire with a mug of cocoa.', 'First practice run around the workshop.'],
  3: ['Sewed teddy bears with extra-soft fur.', 'Ate a big bowl of oatmeal, then read more letters.', 'Practiced takeoffs in the snowy field.'],
  4: ['Tested every bouncy ball. Very bouncy!', 'Started checking the Naughty or Nice list.', 'Dasher and Dancer raced. Dancer won by a nose.'],
  5: ['Built a mountain of building blocks.', 'Checking the list, name by name.', 'Practiced flying in a V shape.'],
  6: ['Tuned up the toy pianos and xylophones.', 'Took a cookie break with Mrs. Claus.', 'Had a carrot snack and a long nap.'],
  7: ['Stitched tiny clothes for dolls and stuffed animals.', 'Halfway through checking the list!', 'Practiced landing softly on rooftops.'],
  8: ['Glued wheels on a whole fleet of race cars.', 'Finished checking the list once.', 'Comet and Cupid practiced loop-de-loops.'],
  9: ['Counted every single puzzle piece.', 'Started checking the list twice.', 'Flew laps around the North Pole.'],
  10: ['Painted rocking horses in every color.', 'Still checking twice. Very carefully!', 'Blitzen polished his antlers.'],
  11: ['Built robot toys and tested their beeps.', 'Finished checking the list twice!', 'Practiced flying through snow clouds.'],
  12: ['Knitted scarves and mittens.', 'Tried on his big red suit. Still fits!', 'Rudolph practiced glowing in the dark.'],
  13: ['Made jump ropes and kites.', 'Wrote thank-you notes to all the elves.', 'Vixen and Prancer practiced quiet hooves.'],
  14: ['Tested toy trucks on the snow track.', 'Studied the map for new houses.', 'Ate an extra-big breakfast of oats.'],
  15: ['Built dollhouses with tiny furniture.', 'Visited every workshop to say thank you.', 'Long practice flight over the Arctic Ocean.'],
  16: ['Painted the last of the toy soldiers.', 'Practiced his very best HO HO HO.', 'Practiced pulling a heavy sleigh.'],
  17: ['Finished making the toys! Now to wrap them all.', 'Tied the first bow himself.', 'Rested and stretched after a busy week.'],
  18: ['Wrapping, wrapping, wrapping!', 'Picked out ribbon colors.', 'Practiced flying with the full sleigh.'],
  19: ['Wrapped presents in striped and starry paper.', 'Wrote name tags in his neatest writing.', 'Practiced chimney approaches.'],
  20: ['Ran out of tape and made more.', 'Checked the weather maps for Christmas Eve.', 'Rudolph led a night flight.'],
  21: ['Tied bows on a mountain of gifts.', 'Mrs. Claus baked cookies for the trip.', 'Early to bed to grow strong.'],
  22: ['Wrapped the very last present!', 'Started loading the sleigh.', 'Tried on new harness bells.'],
  23: ['Loading the toy sack into the sleigh.', 'Packed snacks and checked the list one last time.', 'Big carrot dinner and an early bedtime.'],
  24: ['Lining up to wave goodbye!', 'Pulling on his boots. Takeoff soon!', 'Hitched up and ready to fly!'],
  25: ['Sleeping in after the big night.', 'Napping by the fire with a cup of cocoa.', 'Snoozing in the stable. Great job, team!'],
};
// When each job happens (day of December, fractional days allowed), for the progress bars.
// A bar is full from the start of its "to" day, so "to" must be the day NEWS says the job is finished.
const JOBS = [
  { key: 'list', label: 'Checking the list', from: 5, to: 11 },
  { key: 'made', label: 'Toys made', from: 1, to: 17 },
  { key: 'wrapped', label: 'Presents wrapped', from: 17, to: 22 },
  { key: 'loaded', label: 'Sleigh loaded', from: 22, to: 24 },
];
