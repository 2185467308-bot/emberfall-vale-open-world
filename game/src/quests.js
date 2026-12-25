// quests.js — the errand that stitches the Vale together, and the
// people who ask for it. One chain, five legs, each leg sending the
// traveller down a different road so the whole map gets crossed.

import { SHARD_SPOTS, BRAZIERS, landmark } from './world.js';

// The people of the Vale. Quest-givers stand their ground; the rest
// potter around their homes and gossip when you pass.
export const NPCS = [
  {
    id: 'elder', name: 'Elder Mira', x: 950, y: 1286, home: [950, 1286],
    cloak: '#7d4a8e', hat: 'bun', wander: 26,
    lines: ['The shrine fire went out in the storm, child.'],
  },
  {
    id: 'keeper', name: 'Keeper Bram', x: 3064, y: 1612, home: [3064, 1612],
    cloak: '#31556e', hat: 'cap', wander: 30,
    lines: ['Mirror Lake is calm tonight. Too calm.'],
  },
  {
    id: 'baker', name: 'Baker Tamsin', x: 1036, y: 1226, home: [1036, 1226],
    cloak: '#b5533c', hat: 'scarf', wander: 90,
    lines: ['Ember buns! Warm as a hearth, twice as round.', 'Road east is fine since they mended the bridge.'],
  },
  {
    id: 'kid', name: 'Pip', x: 876, y: 1388, home: [876, 1388],
    cloak: '#c98a3d', hat: 'none', wander: 150, small: true,
    lines: ['I saw a shard glinting by the windmill! Honest!', 'Race you to the bridge! …No? Fine.'],
  },
  {
    id: 'fisher', name: 'Old Fen', x: 1496, y: 2010, home: [1496, 2010],
    cloak: '#4f7d6a', hat: 'cap', wander: 70,
    lines: ['Gulls say rain. Gulls always say rain.', 'Shard washed up by my crates once. Glowed for a week.'],
  },
  {
    id: 'miller', name: 'Miller June', x: 664, y: 688, home: [664, 688],
    cloak: '#8a5a3b', hat: 'scarf', wander: 80,
    lines: ['Wind is good today. Sails sing, flour flies.', 'Something orange glints down the south path.'],
  },
  {
    id: 'shepherd', name: 'Shepherd Wren', x: 560, y: 1620, home: [560, 1620],
    cloak: '#5d7350', hat: 'cap', wander: 170,
    lines: ['Sheep know every shortcut. Follow one sometime.', 'Castle crows stole my lunch again.', 'Teal lantern-moths drift at dusk — catch them, they light your way.'],
  },
];

// The chain. `target` is where the golden marker points; main.js
// watches for arrivals, pickups and conversations and calls
// advanceQuest when a leg is done.
export const QUEST_CHAIN = [
  {
    id: 'talk-elder',
    title: 'The Cold Shrine',
    text: 'Speak with Elder Mira in Ember Village',
    target: { x: 950, y: 1286, label: 'Elder Mira' },
  },
  {
    id: 'gather-shards',
    title: 'Five Lost Coals',
    text: 'Gather the 5 ember shards scattered by the roads',
    target: null, // nearest unclaimed shard, resolved live
  },
  {
    id: 'deliver-light',
    title: 'East to the Light',
    text: 'Carry the shards to Keeper Bram at Mirror Light',
    hint: 'The horse-cart by the stable makes this leg fly — press E to ride',
    target: { x: 3064, y: 1612, label: 'Keeper Bram' },
  },
  {
    id: 'light-braziers',
    title: 'Rekindle the Shrine',
    text: 'Light the 3 braziers at the Ember Shrine',
    target: { x: 2780, y: 700, label: 'Ember Shrine' },
  },
  {
    id: 'return-home',
    title: 'Bring the News Home',
    text: 'Return to Elder Mira — the festival can begin',
    target: { x: 950, y: 1286, label: 'Elder Mira' },
  },
];

export function currentQuest(state) {
  return QUEST_CHAIN[state.questStep] || null;
}

// Where the marker should point right now, plus a progress string
// for the HUD ("2 / 5 shards").
export function objective(state) {
  const quest = currentQuest(state);
  if (!quest) return null;
  if (quest.id === 'gather-shards') {
    let nearest = null;
    let best = Infinity;
    state.shards.forEach((shard, i) => {
      if (shard.taken) return;
      const d = Math.hypot(shard.x - state.player.x, shard.y - state.player.y);
      if (d < best) { best = d; nearest = { ...shard, label: `Shard near ${SHARD_SPOTS[i].near}` }; }
    });
    return { quest, target: nearest, progress: `${state.shardsHeld} / 5 shards` };
  }
  if (quest.id === 'light-braziers') {
    const lit = state.braziersLit.filter(Boolean).length;
    const next = BRAZIERS[state.braziersLit.findIndex((b) => !b)];
    return {
      quest,
      target: next ? { ...next, label: 'Cold brazier' } : quest.target,
      progress: `${lit} / 3 braziers lit`,
    };
  }
  if (quest.id === 'deliver-light') {
    return { quest, target: quest.target, progress: '5 shards in your pack' };
  }
  return { quest, target: quest.target, progress: '' };
}

// Lines spoken when a leg completes — shown as a toast and, for the
// talk legs, in a speech bubble over the speaker.
export const QUEST_LINES = {
  'talk-elder': 'Mira: “Five ember shards blew across the Vale. Gather them, and the shrine can burn again.”',
  'gather-shards': 'All five shards hum warmly in your pack. East, to Mirror Light!',
  'deliver-light': 'Bram: “True embers! Take them north to the shrine and light the three braziers.”',
  'light-braziers': 'The shrine fire roars back to life. Ember Village will see the glow!',
  'return-home': 'Mira: “You did it. Tonight, the whole Vale dances.”',
};

export const DISCOVERY_SCORE = 150;
export const SHARD_SCORE = 200;
export const BRAZIER_SCORE = 250;
export const WISP_SCORE = 60;
export const RUNE_SCORE = 120;

export function landmarkName(id) {
  const found = landmark(id);
  return found ? found.name : id;
}
