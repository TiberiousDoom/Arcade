/* What the wiki says about each machine. Words only: every number on a page is
   read from the game's engine by wiki/index.html, so a retuned stat cannot leave
   the wiki wrong. The ids are the engines' own keys, and the pictures' names.

   `is`     one line, on the card and under the name
   `play`   how to fight it, or how to use it
   `built`  what you are looking at in the picture
   `see`    ids worth reading next */
export const GROUPS = [
  { id: 'fleet', game: 'flak-battery', title: 'The fleet', note: 'What comes down in the column. Every invader is built on a cube.', items: {
    std: { is: 'The plain craft that makes up most of a column.', play: 'No tricks. Breaking the column in the middle shoves the whole formation back, so aim there rather than at the ends.', built: 'Twin engines, a slit sensor, cooling louvres and a service hatch.', see: ['auto'] },
    carrier: { is: 'Carries a power-up, some of the time.', play: 'Worth breaking your rhythm for. A crate that falls out can be caught under it, or shot open in the air.', built: 'Corrugated walls, doors with locking bars, tie-down straps and a guidance eye on the roof.' },
    armored: { is: 'Plain craft under heavy plate. Slow to kill, nothing more.', play: 'Heavy rounds save time here: Calibre and Velocity both raise the damage of every hit.', built: 'Bolted slabs over a second layer of blocks, tow eyes and a narrow vision slit.', see: ['rail', 'mortar'] },
    volatile: { is: 'Goes up when it dies and damages the craft on either side.', play: 'One of the weakest craft in the column and often the best target. Set one off between two tougher craft.', built: 'Four tanks in saddles, each with its own valve, feeding two pumps and a ribbed engine through a copper ring main.' },
    shielded: { is: 'Turns aside rounds that arrive from the front.', play: 'Come at its side: bounce a round off the wall, or clear a neighbour first. Ion ignores the shield completely.', built: 'A projector frame on four struts, wired to three capacitor coils on the deck.', see: ['ion'] },
    regen: { is: 'Repairs itself for as long as it lives.', play: 'Finish what you start. Damage left half done is damage it takes back, though never past full health.', built: 'Four jointed welding arms, two drums feeding wire to the upper pair, and one large engine.' },
    splitter: { is: 'Breaks the column in two when it is destroyed.', play: 'The half behind it grows its own command ship, and you lose the shove a break normally gives. Leave it until you can deal with two columns.', built: 'Two half hulls side by side, each with its own engine and window, clamped over a glowing seam.', see: ['head'] },
    hardened: { is: 'Tough all round, and brittle to one gun.', play: 'Any gun can grind it down. The railgun does far more damage to it than to anything else.', built: 'Faceted armour tiles in a machined frame, around a single lit eye.', see: ['rail'] },
    head: { is: 'Leads the column, and its escort shields it.', play: 'The more craft behind it, the less each hit does. Thin the column, then take the command ship: everything still following it goes too.', built: 'A stepped bridge with lit windows, twin side turrets, mast and dish, three engines.' },
  } },
  { id: 'battery', game: 'flak-battery', title: 'The battery', note: 'Your guns. Every defender is built on a sphere. Pick a barrel count on each page to see how the extra ones are fed.', items: {
    standard: { play: 'No weakness and no speciality. What everything else is measured against, and a sound home for upgrades early on.', built: 'Hand loaded: the breech swings open behind a loading tray. Side barrels have their own breech, tray and smaller shells.' },
    auto: { play: 'Twice the rate for a little over half the damage. It wins where targets are many and thin, and loses to plate. Heat is the real limit: fire in bursts.', built: 'The main gun is belt fed from its box. Each side barrel carries its own drum of smaller rounds.', see: ['std'] },
    rail: { play: 'Better against a packed column than a loose one, since one round can cut through several craft.', built: 'Solid slugs drop from an open magazine at the breech, one magazine per barrel. Capacitor cells in the bunker supply the power.', see: ['hardened'] },
    mortar: { play: 'Its round cannot hit anything for the first stretch of flight, so it reaches the back of a column while the front is still in the way. Useless point-blank.', built: 'Loaded from the muzzle, so it needs no feed. Finned bombs stand ready in the right size for each tube.' },
    ion: { play: 'The one gun a shield bearer cannot turn aside, from any angle.', built: 'It fires no shells. Heavy cables bring power up from the earthed mound, with one more for each side barrel.', see: ['shielded'] },
  } },
  { id: 'force', game: 'choke-point', title: 'The landing force', note: 'What walks the circuit. Same rule as the fleet: every invader is a cube.', items: {
    surge: { is: 'The basic crawler, sent in numbers.', play: 'What your first Node is for. Late waves send two lots of them.', built: 'Linked tracks, a small turret, a rear hatch and twin exhausts.', see: ['node'] },
    spark: { is: 'Quick and thin-skinned.', play: 'It is through a tower’s reach almost twice as fast as a Surge, so a slow gun gets few shots at it. Use quick ones.', built: 'Four driven wheels on two axles, a raked windscreen and whip aerials.', see: ['node'] },
    swarm: { is: 'Tiny, fast and never alone.', play: 'They arrive in a tight burst, which is exactly what a blast is for.', built: 'Six jointed legs with pad feet, two large eyes and a pair of cutters.', see: ['breaker'] },
    load: { is: 'A slow hauler that soaks up fire.', play: 'Slow enough for everything in reach to work on it. Set a tower to Strongest if it is shielding quicker targets.', built: 'A ribbed cargo body with roof hatches, a barred cab, piped exhaust stacks and a heavy bumper.' },
    shell: { is: 'Its plate takes a little off every hit.', play: 'Many small hits lose most of their damage and one big one hardly notices. Use Breakers, or level your Nodes.', built: 'A two-part ram shield on hydraulic rams, bolted and shot-marked.', see: ['breaker'] },
    patch: { is: 'Repairs everything near it.', play: 'Kill it first, or mark what it is healing: a marked enemy cannot be repaired.', built: 'A torch on a jointed arm, hosed to two strapped-down gas bottles.', see: ['sever'] },
    phase: { is: 'Cannot be slowed, and blasts barely touch it.', play: 'Coil and Breaker are the wrong tools. Aimed single shots work, and so does a mark.', built: 'Polished facets, lift rings underneath and after-images trailing behind.', see: ['node', 'sever'] },
    tank: { is: 'A transport that stops to let Swarm out.', play: 'It spills more Swarm where it dies, so kill it inside your guns’ reach, not in front of it.', built: 'Four open hatches with Swarm inside, side doors and a drop ramp.', see: ['swarm', 'breaker'] },
    brick: { is: 'Covered in bricks that each stop one hit completely.', play: 'A big round and a small one both cost it one brick, so strip them with quick shots. You can count what is left on its deck.', built: 'Eight boxes of explosive bolted over the hull. Each blows outward to throw back one hit, and is gone.', see: ['node', 'shell'] },
    jam: { is: 'Slows the reload of every tower near it.', play: 'A second one adds nothing, so one is as bad as three. Kill it before it reaches the middle of your defence: a Breaker outranges it.', built: 'Two comb aerials on a braced mast, cabled down to a generator on the deck.', see: ['breaker'] },
    dash: { is: 'Fires its boosters when it is badly hurt.', play: 'Hurting it and leaving it is the worst thing you can do. Finish it with a heavy round, or keep a Coil on it: it can still be slowed while it runs.', built: 'Two rocket bells at the back, each piped from its own tank, over four driven wheels.', see: ['coil', 'breaker'] },
    siege: { is: 'A slow giant that takes a lump out of the core.', play: 'You have the whole road to kill it, so use it. Mark it with a Sever and set a few towers to Strongest.', built: 'A steel ram on a cradle, driven by two hydraulic cylinders, with a toothed head.', see: ['sever'] },
  } },
  { id: 'towers', game: 'choke-point', title: 'Your emplacements', note: 'Four classes. Each covers a case the others do not.', items: {
    node: { play: 'The backbone of a first defence, and still the answer to single fast targets later. Weak against plate until it has levelled.', built: 'Twin barrels in one cradle, an optic on top, and a segmented chute feeding rounds from the locker.', see: ['spark', 'phase'] },
    breaker: { play: 'Point it where enemies bunch up, such as a corner. Its round takes time to land, so quick targets may have moved on.', built: 'A short wide tube, a loading hatch at the back, and three shells that fill the bore racked behind it.', see: ['swarm', 'shell'] },
    coil: { play: 'It hardly hurts anything by itself. Build it where other towers can shoot what it has slowed.', built: 'Three wound copper rings on insulators, wired to a lit terminal and cooled from two flasks.' },
    sever: { play: 'Support, like Coil, but it works on enemies that cannot be slowed. Set one where your other towers can reach what it marks.', built: 'A ribbed dish braced to the ball, a feed horn on struts and its own power unit.', see: ['patch', 'phase'] },
  } },
  { id: 'places', title: 'The big ones', note: 'Where they come from, and what you are holding.', items: {
    mothership: { name: 'Mothership', game: 'flak-battery', is: 'Every Flak Battery column comes out of its bay.', play: 'It stays out of range. You only ever fight what it drops.', built: 'Four hull blocks, a bridge tower, deck turrets and a lit bay dropping a drone.', see: ['std', 'head'] },
    lander: { name: 'Lander', game: 'choke-point', is: 'Where a Choke Point wave walks out.', play: 'It cannot be shot. You only ever fight what walks down the ramp.', built: 'Four landing engines underneath, docking collars on the roof, shock-strut legs, a lit hold and a ribbed ramp.', see: ['surge'] },
    town: { name: 'Domed town', game: 'choke-point', is: 'The end of every circuit. What you are holding.', play: 'Everything that gets through costs it. When its core runs out, the run is over.', built: 'A ribbed glass dome over streets and city blocks, inside a lit ring wall with one gated road in.' },
  } },
];

/** How to use each power-up. What it does and how long are the engine's. */
export const POWERUP_TIPS = {
  spread: 'Best on a wide rank. The fan wastes most of itself on a single target.',
  rapid: 'The same rounds, sooner. Watch the heat: it fills faster too.',
  pierce: 'Rounds carry on through what they kill. Worth most when the column is packed.',
  freeze: 'The only one that buys time. Use it to reposition, or to work on the command ship.',
  bomb: 'It goes off where the crate was, so shoot one open over a crowded rank.',
  ricochet: 'Turns the walls into a way to reach a rank you have no line on.',
  shield: 'The only thing that can undo the mistake that ends a run.',
};
/** What each armory track does, in the armory's own order. */
export const TRACKS = {
  dmg: ['Damage', 'Every hit is harder.'], rate: ['Fire rate', 'Shorter reload.'],
  range: ['Range', 'Reaches further down the road.'], splash: ['Splash', 'A wider blast.'],
  chain: ['Chain', 'Every few shots, one jumps to a second target.'], veterancy: ['Veterancy', 'Towers of this class level up faster.'],
};
