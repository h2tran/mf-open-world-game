// Emberfall Vale — the world's named places, roads, people and quests.
// One hand-placed map: 4800 x 3600 world units, origin at the north-west.

export const WORLD = { w: 4800, h: 3600 };

export const TOWNS = [
  { id: "brindleford", name: "Brindleford", sub: "where every road begins",
    x: 1050, y: 2550, r: 330, roof: "#b4563c", wall: "#f3e2c2", houses: 11 },
  { id: "portsable", name: "Port Sable", sub: "nets, gulls and low tide",
    x: 620, y: 1050, r: 290, roof: "#3c6e8f", wall: "#eef0e4", houses: 9 },
  { id: "cinder", name: "Cinder Camp", sub: "the amber desert's only well",
    x: 3550, y: 2400, r: 270, roof: "#c98a3d", wall: "#f6e3bb", houses: 8 },
  { id: "frostmere", name: "Frostmere", sub: "last roofs before the peaks",
    x: 3900, y: 780, r: 280, roof: "#5a6fa8", wall: "#e8edf6", houses: 9 },
];

export const LANDMARKS = [
  { id: "sunspire", name: "Sunspire Tower", kind: "tower", x: 1500, y: 1500,
    blurb: "the beacon that watches the meadow road" },
  { id: "mill", name: "Old Brindle Mill", kind: "mill", x: 1750, y: 2750,
    blurb: "its sails turn for nobody now" },
  { id: "falls", name: "Crystal Falls", kind: "falls", x: 2650, y: 1150,
    blurb: "the river throws itself off the pine shelf" },
  { id: "arch", name: "Dragonbone Arch", kind: "arch", x: 3150, y: 1950,
    blurb: "ribs of something that died crossing" },
  { id: "lighthouse", name: "Gullwatch Light", kind: "lighthouse", x: 330, y: 620,
    blurb: "still lit, though no ships come" },
  { id: "stones", name: "The Listening Stones", kind: "stones", x: 2250, y: 2150,
    blurb: "seven stones, one hums at dusk" },
  { id: "beacon", name: "Ember Beacon", kind: "beacon", x: 4350, y: 420,
    blurb: "the last fire of the chain, unlit for years" },
  { id: "bridge", name: "Trolltoll Bridge", kind: "bridge", x: 2350, y: 1620,
    blurb: "the toll is a story, fairly told" },
  { id: "shrine", name: "Wayfarer's Shrine", kind: "shrine", x: 2050, y: 3050,
    blurb: "leave a shard, take a breath" },
  { id: "ruin", name: "Fallen Keep", kind: "ruin", x: 2900, y: 2950,
    blurb: "rooks nest in the broken hall" },
];

// Roads are polylines the renderer stamps as packed-earth tracks and the
// map draws as the route network. Every town and landmark sits on a road.
export const ROADS = [
  [[1050, 2550], [1250, 2150], [1400, 1800], [1500, 1500], [1900, 1520], [2350, 1620],
   [2650, 1400], [2650, 1150], [3200, 950], [3900, 780], [4200, 600], [4350, 420]],
  [[1050, 2550], [900, 2050], [760, 1550], [620, 1050], [450, 800], [330, 620]],
  [[1050, 2550], [1500, 2680], [1750, 2750], [2050, 3050], [2500, 3050], [2900, 2950],
   [3250, 2650], [3550, 2400]],
  [[1500, 1500], [1900, 1900], [2250, 2150], [2750, 2080], [3150, 1950], [3400, 2180], [3550, 2400]],
  [[2650, 1150], [3000, 1500], [3150, 1950]],
  [[620, 1050], [1050, 1250], [1500, 1500]],
];

// The river: a spline from the frost peaks, over Crystal Falls, to the sea.
export const RIVER = [
  [4300, 250], [3900, 520], [3400, 760], [2950, 950], [2650, 1150], [2450, 1450],
  [2350, 1620], [2150, 1950], [1850, 2250], [1500, 2450], [1150, 2350], [820, 2050],
  [640, 1650], [520, 1250], [380, 950], [180, 800], [0, 760],
];

export const LAKE = { x: 1980, y: 1180, rx: 430, ry: 250, name: "Mirror Lake" };

export const PEOPLE = [
  { name: "Elder Maud", town: "brindleford", dx: -60, dy: -40, coat: "#7a4a8f",
    lines: ["The beacon chain went dark the winter your mother left, courier.",
            "Take this letter to Warden Ilya at the Sunspire. Follow the north road — mind the river bend."] },
  { name: "Bram the Miller", town: "brindleford", dx: 120, dy: 60, coat: "#8f6a3c",
    lines: ["Mill sails turn, but no grain comes. Roads are everything, friend.",
            "The horse-cart by the green is yours if you need speed. Press E to climb aboard."] },
  { name: "Warden Ilya", at: "sunspire", dx: 70, dy: 90, coat: "#3c6e8f",
    lines: ["Maud's seal. Then it's true — we relight the chain.",
            "I need lamp oil from Port Sable, west past Mirror Lake. The coast road is kind."] },
  { name: "Sella Netmender", town: "portsable", dx: 40, dy: -70, coat: "#3f8f6e",
    lines: ["Lamp oil? Aye, a full skin of it. For the Sunspire, is it?",
            "Then take my brother's map too. Press M — the whole vale, honest as I could draw it."] },
  { name: "Old Fenwick", town: "portsable", dx: -110, dy: 80, coat: "#6e6257",
    lines: ["Gullwatch Light still burns. Somebody tends it. Nobody admits who.",
            "Sun shards wash up after storms. Twenty-four of them, the old count says."] },
  { name: "Dune-Reader Yasmin", town: "cinder", dx: -50, dy: 30, coat: "#c95d3d",
    lines: ["The desert keeps what it is given. Give it a route, it gives you a crossing.",
            "Moonherbs grow where the ground is cold or kind. Gather with a click, courier."] },
  { name: "Smith Haldor", town: "frostmere", dx: 60, dy: 50, coat: "#4a5a7a",
    lines: ["Beacon iron wants a true flame, not a spark. You'll want the ember from Cinder Camp.",
            "And a warm coat. The peaks past Frostmere do not negotiate."] },
  { name: "Pippa", town: "frostmere", dx: -90, dy: -60, coat: "#d98cb3",
    lines: ["I counted the Listening Stones. Seven. One hums. I checked twice.",
            "When the Ember Beacon lights, will we see it from here? Promise me we will."] },
];

// The five-errand chain that crosses the whole vale, town to town.
export const QUESTS = [
  { title: "The Ember Letter", giver: "Elder Maud", target: "sunspire",
    body: "Carry Elder Maud's sealed letter north to Warden Ilya at the Sunspire Tower.",
    done: "Warden Ilya breaks the seal. “Then we relight the chain.”" },
  { title: "Oil for the Sunspire", giver: "Warden Ilya", target: "portsable",
    body: "Fetch a skin of lamp oil from Sella Netmender in Port Sable, on the west coast.",
    done: "Sella hands over the oil — and her brother's map of the whole vale." },
  { title: "The Long Road East", giver: "Sella Netmender", target: "cinder",
    body: "Carry the oil east across the vale to Cinder Camp and trade it for a banked ember.",
    done: "Yasmin banks the ember in a clay pot. “It will keep, if you keep moving.”" },
  { title: "Iron and Frost", giver: "Dune-Reader Yasmin", target: "frostmere",
    body: "Take the ember north-east to Smith Haldor in Frostmere, below the peaks.",
    done: "Haldor fits the ember to a beacon-iron. “Now the climb. Mind the wind.”" },
  { title: "Relight the Vale", giver: "Smith Haldor", target: "beacon",
    body: "Climb past Frostmere to the Ember Beacon and light the last fire of the chain.",
    done: "The Ember Beacon catches. Across the vale, one by one, the old fires answer." },
];

export const REGION_NAMES = [
  { name: "the Amber Desert", x: 3600, y: 2850 },
  { name: "the Pinewood", x: 2750, y: 700 },
  { name: "the Frost Peaks", x: 4200, y: 1050 },
  { name: "Brindle Meadow", x: 1300, y: 3200 },
  { name: "the Sable Coast", x: 350, y: 1500 },
];
