# Beachhead: Last Light

**Play in your browser:** https://spacepilot121.github.io/beachhead/

A playable coastal defence prototype for PC. Open `index.html` in a modern desktop browser, or double click `Play-Beachhead.cmd` on Windows. There is no installation and no external dependency.

## Playing

Lighting follows a repeating intensity cycle: morning at 1, afternoon at 2, night at 3, then morning again at 4. Colours and darkness blend gradually when the intensity changes. Gun and cannon flashes, burning soldiers, explosions and lingering fires cast warm pools of light, while tracers stay bright. Deep water has scattered curved swells with independent sizes, angles, movement and broken whitecaps. Along the coast, water rolls onto the sand and draws back with irregular foam, leaving a darker wet strip. Boat wakes remain separate from this natural movement.

Placement previews show a red outline, cross and firing arc when a site is invalid. The relevant build button also turns red when building is unavailable, supplies are insufficient or the selected location is blocked. Preview and actual placement use the same snapped position and checks.

Shot down helicopters spin, drift and trail fire and smoke before hitting the ground or water. Impact blasts damage nearby ground troops, guns, cover and boats, and leave persistent aircraft wrecks. Destroyed completed gun emplacements give their crews a brief escape before the gun detonates. The escaping defenders fall nearby, while the damaged emplacement remains as smoking rubble and blocks rebuilding directly on top of it. Construction sites do not spawn an extra gun crew when destroyed.

The compact interface keeps supplies, intensity, health, kills and the build countdown visible. Select a defence to see its health, ammunition and heat, with upgrade and repair controls. Hover over those stats for further detail. The Controls disclosure contains the full mouse and keyboard instructions. Repeated battlefield banners, boat labels and view statistics are hidden; empty or overheating guns still trigger a compact warning.

You start with 1,200 supplies and the wide view previously reached at wave 12. Eight pillboxes spread across the full grass frontage are a useful opening. Select a fortification and click to place it. Pillboxes, artillery and sniper nests belong on the grass; mines, walls and tank traps can be placed further up the beach. The first map now shows less sea and has roughly twice the original building depth. The grassy edge and defence line curve with the terrain, and placement follows their actual shape.

Placing a gun emplacement or troop tent pays for a construction order. Two or three friendly engineers run in from the bottom of the map carrying materials, reach the marked site and work on it. Stakes, excavated ground, material piles, scaffolding and the partially revealed structure show its progress. A site progress bar and the selected defence panel show when it will be ready. Once finished, the emplacement receives ammunition and becomes operational, and its crew runs back off the bottom of the map.

Construction runs during setup and continues if an assault surge starts. Unfinished guns cannot fire, resupply or receive upgrades; mines and barriers also wait for their crews to finish. You can cancel a site during a construction window using Cancel Build, with the usual partial supplies recovery. Cancelling or losing a site sends its crew home. Pausing stops crew movement and construction progress.

Each new campaign generates a gently curving coast. Shoreline wash, water impacts, boat landing positions, wakes and beaching marks follow that curve. Dunes are scattered rather than arranged in rows, with varied sizes, heights, orientations and four different ridge or mound forms. Highlights and shadows suggest undulating sand while keeping the camera directly overhead.

Click a pillbox, sniper nest or flak gun once to select it and begin resupplying it. During combat, artillery requires an uninterrupted two second hold on the emplacement or its Resupply button. Its progress ring shows the hold; releasing, moving away or pausing cancels it. These are two real seconds at every simulation speed. Resupply is free and interrupts firing. Each gun has finite ammunition. Blue bars and numbers show its ammunition. Orange bars show heat. Empty guns stop firing until resupplied. R resupplies a selected pillbox, sniper nest or flak gun; artillery needs the hold during combat.

During lower intensity periods, Reload All sends two ammunition runners to each gun that needs supplies, including artillery. Runners rush from the bottom of the map with ammunition boxes, load the gun on arrival, then return to the rear. Single gun reload requests use the same physical crews. Artillery still requires a two second hold to order a single delivery. Guns refill only after the crew arrives and finishes loading. Repeated clicks do not duplicate deliveries. Destroying a destination cancels its delivery. Reload All is unavailable during an assault surge and does not clear heat.

A large side panel notice says TIME TO BUILD whenever construction is available. During a lull it counts down to the next surge. During intense assaults it changes to DEFEND THE LINE and shows when building reopens. Pausing replaces the notice with PAUSED.

During setup and lower intensity periods, use Q or E to aim. Scrolling rotates a selected gun; Shift and scroll rotates a new placement preview. Ordinary scrolling without a selected gun does not change placement direction. Rotating an existing gun does not rotate future placements. New placements default towards the sea at each new build opportunity, while existing guns retain their chosen firing arcs.

While positioning a gun, the coverage of all existing guns of that class is also shown. This makes gaps and overlaps visible. The overlays use each gun's current range and firing arc, including damage, upgrades and artillery's minimum range blind zone. Other weapon classes stay hidden unless you inspect them.

Pillboxes are concrete bunkers with a front firing slit and an exposed machine gun that tracks within the slit. Artillery has a long recoiling barrel, gun shield, wheels and split carriage trails. Flak uses a separate twin barrel emplacement. Damage reduces firing speed, traverse speed and the allowed firing arc. Sustained fire causes overheating; the gun must cool before it can fire again. Resupply does not remove heat.

Sniper nests cost 180 supplies and look like raised grassy knolls with a concealed firing slit. Their precise, slow shots have a range of 700 world units and prioritise engineers, grenadiers and other dangerous infantry. They carry 16 rounds initially and use click resupply. They target infantry and boats within 140 world units of the shoreline, including beached boats, and ignore aircraft and land vehicles. A shrinking reticle shows acquisition. They need 1.2 simulated seconds of aligned aim before firing; losing or changing the target resets that progress.

| Emplacement | Base range | Base firing arc | Role |
| --- | --- | --- | --- |
| Pillbox | 230 | 150 degrees | Short range suppression across a wide frontage |
| Artillery | 160 to 1600 | 40 degrees | Sea targets only, reaching from rear positions with a close blind zone and explosive splash that cannot damage beach units |
| Flak | 800 | 220 degrees | Long range air defence against aircraft and descending parachutists |
| Sniper nest | 700 | 160 degrees | Medium to long range precision with deliberate target acquisition |

These are world units before upgrades and veterancy. Damage reduces effective arcs and traverse speed. Artillery shells deal splash damage within 74 units of impact and cannot be fired at targets inside the 160 unit minimum range. The selected coverage overlay shows the hollow artillery sector. Flak ignores ground troops and landing craft; use other guns to protect it.

Ordinary riflemen fire only within 145 units, engineers within 115, and grenadiers within 165, so all must close inside a basic pillbox's 230 unit range. Advanced troops are the exception: commandos can fire from 270 units, heavy troops from 300 and landed paratroopers from 250. Their longer reach makes them priority targets for snipers.

Use Inspect when you want to select defences without placing more. Escape switches to Inspect. Tank traps are placed by you, and force motorbikes and tanks to divert or attack the barrier.

Begin Assault starts continuous pressure. Concentrated assault surges last 40 simulated seconds, followed by 90 seconds of lighter pressure, about 30 real seconds at the default 3x speed. Reinforcements keep coming in both phases, and existing enemies remain in the fight when intensity changes. The game never waits for the beach to clear. During quieter periods, build, upgrade, repair and use Reload All while enemies are still active. Call Next Surge brings the next concentrated attack forward if you want to skip the rest of the lull.

Each defeated troop earns supplies. Holding through a surge grants a supply bonus and patches surviving defences by 12% of maximum integrity. The intensity counter increases and unlocks tougher units over time.

Space pauses. Enter starts the initial assault or calls the next surge during a lull. Number keys 1 to 8 select building types when construction is available; 7 selects the sniper nest and 8 selects the troop tent. The game starts at 3x speed. The speed control cycles between 1x, 2x, 3x and 5x. Sound starts muted; use Sound Off to enable it.

## Combat veterancy

Guns automatically earn one star at 10 kills, then another at 20, 30, 40 and 50 kills. Five stars is the maximum. Each promotion increases damage, firing speed, range, integrity and ammunition capacity. Stars are earned independently of paid upgrade levels and persist with that gun between waves.

Direct fire, artillery splash kills and casualties aboard destroyed loaded craft are credited to the gun responsible. Tracers change colour with rank; five star guns fire thick cyan tracers with a bright core. Artillery shells also show their gun's rank colour. Select a gun to see its kill count and the next promotion threshold.

## Progression

| Intensity | New threat or equipment |
| --- | --- |
| 1 | Landing craft and riflemen |
| 2 | Grenadiers with explosive attacks |
| 3 | Armoured troops and rocket troops who stop to aim |
| 4 | Commandos, flamethrower troops and enemy engineers; flak guns available |
| 5 | Fast scout helicopters with guns and slower missile gunships |
| 6 | Motorbikes and landing assault helicopters carrying shock troops |
| 8 | Large tank carriers delivering tanks and full troop groups |
| 9 | Medium frigates begin offshore artillery support |
| 11 | Larger destroyers fire three shell salvos |
| 13 | Aircraft carriers launch visible jets from their decks |

Rocket troops stand still for 1.8 simulated seconds to aim before launching. Killing one during that aim releases the rocket in a random direction, where its blast can hurt either side. Flamethrower troops have short range but can burn out a pillbox in roughly two simulated seconds. Their fuel explodes when they die and ignites nearby infantry, who take continuing damage and run in panic.

There is no background offshore barrage before intensity 9. Frigates, destroyers and aircraft carriers sail in from alternating left and right sides, beginning fully outside the view. They travel into their offshore patrol area before firing or launching aircraft. Visible frigates and destroyers provide the naval artillery, aiming onto the beach and defences. Carriers launch accelerating jets along the deck before they turn towards the beach for a bombing pass. Flak can shoot down the jets. Naval hulls take artillery damage and leave water wrecks when sunk. The fleet is capped; an older ship withdraws if room is needed for a newly unlocked class.

Build a troop tent on the grass for 200 supplies. Construction crews erect it, then it sends out a friendly rifleman every four simulated seconds during combat, up to six living troops per tent. Defenders run to spread out along the grass edge, fire at nearby attackers and can be killed by return fire, rockets, flames and artillery. A surviving tent replaces casualties. Existing soldiers keep fighting if their tent is destroyed.

Star promotions visibly fortify gun positions. Additional sandbags build up around veteran emplacements, followed by protective side walls, armoured corners and a small aerial at five stars. Their stronger tracers remain distinct.

Transports arrive in three distinct sizes:

| Craft | Troops | Behaviour |
| --- | --- | --- |
| RIB | 5 to 8 | Small inflatable hull, fast approach and sharp steering |
| Landing craft | 9 to 15 | The original metal landing boat; some later carry a motorbike |
| Tank carrier | 16 to 20 plus a tank | Large reinforced hull and ramp; slower and tougher; arrives from intensity 8 |

Each craft approaches at a slight angle, unloads its visible passengers and stays where it lands. Boat wakes, cover footprints and beaching scrapes scale with hull size. Incoming craft steer around old hulls, with one exception: larger craft can drive over smaller sunken boats. Landing craft can cross sunk RIBs, and tank carriers can cross sunk RIBs and landing craft. Equal sized or larger wrecks and all intact grounded craft remain obstacles. Abandoned and sunk craft settle further after every surge; they fade and become partly buried or submerged before disappearing after the third cycle. Their scuff marks remain.

Tanks leave paired tread impressions and bikes leave narrow tyre tracks. Landings follow the same general lanes with variation and expand across the front. Troop health, numbers of craft and landing frequency increase over time. Enemy offshore bombardment concentrates on the beach and the approaches to your defences, keeping impact centres at least 100 world units inland from the curved shoreline. Your artillery can damage incoming craft when they are within its firing sector and range; flak targets aircraft. Explosions in the sea produce water spray and ripples. Sunken craft and helicopters remain visible in the water.

Helicopters have three distinct roles and silhouettes. Small scouts move at 118 world units per second and strafe with guns. Medium missile gunships move at 58, hover and fire paired missiles from visible launch rails. Assault transports have an elongated Chinook style body with two counter rotating rotor systems, one at the front and one at the rear. They approach at 82, descend to the beach, land and unload six to nine shock troops through a visible rear ramp. They lift off and leave at up to 185. Shock troops have dark uniforms, pale helmets, stronger rifles and a fast advance. Transports can also release two parachutists during their approach. Flights have a bounded lifetime so an aircraft cannot remain in the battle indefinitely.

Destroyers are three times their original dimensions and carry three independently aiming turrets. Aircraft carriers are five times their original dimensions, have 18,000 health and take station at the rear of the fleet. Only one active carrier is deployed at a time. Each carrier carries exactly five fighters. The parked aircraft count decreases as each jet rolls onto the runway. Once the fifth aircraft clears the deck, the empty carrier sails off screen in its existing direction. Failed launch attempts do not consume aircraft, and the carrier cannot generate replacements. Carrier fighters have 220 health and render at 2.6 times the earlier plane size.

All warships arrive in the far rear band of the visible sea, from alternating sides. As the view expands, their formation targets move farther offshore while the hulls move there gradually. Direction changes are rate limited: carriers turn slowest, destroyers next and frigates fastest. Ships greatly reduce their speed during a reversal rather than snapping around or racing backwards. Hull avoidance remains active while turning and departing.

The large ships have individually drawn deck plating, rivets, rails, liferafts, bridge windows, vents, antennae, radar, exhausts and weapon equipment. Carrier decks add runway thresholds, angled landing markings, elevators, tractors, equipment crates and five detailed parked fighters. Destroyers have missile cells, a helicopter pad and anchor chains. Radar and navigation lights animate; damage adds scorched plating and smoke, and sunk hulls retain the detailed wreck beneath the water. Static artwork is cached in three variants per class so it does not have to be rebuilt every frame.

Warships and landing craft avoid each other using the full dimensions and orientation of the hulls. Routes bend around live vessels and naval wrecks; boats yield when a passage is blocked. Coastal patrol routes keep the entire hull in water. Landing craft retain their ability to cross smaller sunken landing boats, while sunken warships remain obstacles to every class.

Squads have different survival styles. Some spread across a wide rally area after landing, some advance directly, and cautious troops favour short dashes between successive cover positions. Commandos use fast flanking movement. Nearby soldiers make space for one another. Suppressed troops can abandon their initial route, duck, peek and fire back, then sprint to fresh cover. Cautious units can make a short retreat towards shelter under fire, but cannot repeatedly revisit the same cover. A progress monitor keeps the assault moving, including wounded troops and units at map edges.

Hulls physically absorb most direct fire travelling towards sheltered troops. Some surviving wounded soldiers crawl; some casualties crawl briefly before becoming still. Bodies and debris remain across pressure cycles. Blood stays on the terrain, then gradually darkens and soaks away over several simulated minutes. Footsteps kick up dust. Infantry return fire uses visible muzzle flashes, moving orange tracers and impact dust.

Every remaining soldier is visible aboard a loaded boat. Later enemy engineers, identified by tan helmets and uniforms, build sandbag cover. They complete a short construction job and move on; they cannot build indefinitely in one place. Sandbags protect nearby troops but can be destroyed by gunfire and explosives.

Explosions leave craters with varied sizes, proportions and irregular edges. Some fires and smoke linger in the craters. Destroyed tanks and motorbikes accelerate into a short crash run, steering around other vehicles and obstacles before stopping as wrecks. Their final wrecks remain as cover, with smoke and oil deposits.

After every two assault surges, the camera zooms out and reveals additional beach and grass on both flanks, plus more sea. Existing objects retain their positions. The new grass can be fortified, and later landings use the wider front. The first expansion happens at intensity 3, then at 5, 7 and so on.

Defences, upgrades, craters, bodies and land vehicle wreckage carry across pressure cycles. Boats settle and clear after three cycles. Mines have limited charges. Artillery and mines deal area damage. Enemies damage structures and breach the line to reduce its integrity. Tanks cause particularly large breaches. Vehicles leave usable wreck cover when destroyed.

## Permanent research and operations

Losing the defensive line ends the run and opens Command Research. There is no automatic retreat to another map. Research points are earned from kills, intensity advances and time survived. Points are awarded once per finished run and remain available until spent. A short run still awards at least 3 RP.

The tree contains 77 nodes across eight branches, with more than 250 purchasable ranks. It is a connected research map around a central command hub, with forks, progress rings, visible prerequisite links and large doctrine milestones. Drag the background to pan, use the zoom buttons or Control plus the mouse wheel to zoom, and use Overview to see the whole tree. Focus returns to the selected node. Choosing a branch brings it into view while dimming unrelated nodes. Select a node to inspect its current benefit, next rank, prerequisites and cost, then use Research to purchase it. Existing research purchases are preserved. Upgrades can be bought after defeat or before an empty new run; opening the tree during combat pauses the battle and allows inspection only.

Eight special doctrines add different mechanics: Emergency Reserves grants supplies and ammunition runners once when the line is near defeat; Interlocking Fire rewards overlapping operational pillboxes; Cluster Shells expand artillery blasts; Proximity Fuses damage nearby air targets; Priority Intelligence speeds sniper acquisition against specialists; Blast Shelters let walls shield nearby units from explosions; Rapid Replacements helps depleted squads recover; Breakthrough Intelligence rewards reaching a new best intensity. These milestones link multiple prerequisite routes rather than extending a single long list.

| Branch | Permanent improvements |
| --- | --- |
| Logistics | Starting supplies, global discounts, construction speed, supply bonuses, faster runners, RP rewards, automatic reload network and a global starting star |
| Pillboxes | Damage, price, magazine size, starting stars, cooling, automatic reload chance, health and loading speed |
| Artillery | The same eight improvements for artillery |
| Air defence | The same eight improvements for flak |
| Snipers | The same eight improvements for sniper nests |
| Engineering | Cheaper and tougher walls, stronger mines, more mine charges, tougher traps, repairs and line health |
| Infantry | Cheaper tents, stronger friendly soldiers, rifle range, movement speed, larger squads, firing speed and tent health |
| Operations | Starting intensity unlocks, optional moor and base missions and additional starting supplies |

Veteran Gunners grants one starting star per rank for its gun class, up to five. Veteran Corps adds a starting star globally, with the combined result still capped at five. These stars provide the usual stat bonuses, tracers and visible fortifications. New guns begin with zero combat kills and still earn another star for every ten actual kills until capped.

Reserve Magazines grants an 8% automatic resupply chance per rank for one gun class. Supply Network adds 3% per rank globally. An empty magazine receives exactly one random roll, rather than retrying every frame. A successful roll dispatches real ammunition runners. A failed roll needs a manual reload. A completed refill resets the roll for the next magazine. Automatic artillery deliveries do not require a manual hold; manually ordering artillery still does.

Permanent discounts change both placement prices and the supplies recovered on sale. Research takes effect at the next deployment, so changing a saved profile never changes an ongoing battle halfway through it. Each new run begins with a fresh battlefield and the purchased bonuses.

Starting intensity 3, 5, 8, 9 or 13 must first be reached in battle, then researched. Higher starts receive 80 additional supplies per skipped intensity. The beach is always available. The moor and cliffs, and then the military base, are separate optional operations unlocked in the tree. Choose the next operation and starting intensity, then select Deploy New Run. Moor runs award 25% more RP and base runs award 50% more. Defeat on either map returns to research instead of moving to another area.

Research points, purchased ranks, records and operation selections save automatically in the current browser. There is no account or cloud save. Export Progress downloads a JSON backup; Import Progress restores one between runs. Use a backup when changing browser, device or website address, including moving from a downloaded file to a hosted game. If browser storage is blocked, the tree displays a warning and export remains available. Active battles are not saved.

## Development

The game uses HTML Canvas, procedural pixel graphics and Web Audio. Everything required to play is inside `index.html`. Edit `engine.js` for gameplay or `progression.js` for the permanent tree, then run `node build.cjs` to embed both in the standalone HTML. The separate Node server is optional: run `node server.cjs`, then visit http://127.0.0.1:4173. Run `node test.cjs` for the battle regression suite, `node test-progression.cjs` for permanent progression, `node test-expansion.cjs` for helicopters, fleet navigation and research doctrines, and `node test-ships.cjs` for detailed artwork caching, rear arrival lanes, slow turns, finite plane inventories and carrier departure. The latter suites share `test-harness.cjs`. These checks use a simulated canvas and DOM; they do not replace visual browser testing.

For browser hosting, upload the generated `index.html` to a static website host such as GitHub Pages. No server, database, external scripts or asset downloads are required to play. Each player's research remains in that browser's local storage; use Export Progress to move a save to a different device or address.

This is a mechanics prototype, not a finished Steam build. It has permanent browser progression but no cloud save, Steam integration, desktop packaging, final art or historical simulation. A desktop release would need packaging, settings, broader content and balancing, followed by Steamworks integration. The current rendering and simulation can be used to explore the game before committing to that production work.


The battlefield now uses the available browser height, with the title, sound and pause controls below Speed. Larger live ships keep their route while smaller vessels steer clear. Naval wrecks remain obstacles and collision checks still apply. Destroyers have stepped bridge wings, service boats, exposed machinery and detailed triple barrel gunhouses.

Wounded infantry gain varied blood stains. Around a quarter of fallen soldiers have a limb injury, with a detached limb, a brief writhing animation and intermittent blood spray. Bleeding stops after a few seconds; bodies and limbs remain, and blood slowly soaks into the ground. These effects do not create extra kills or block intensity progression.

Some RIBs and troop landing craft now stop just offshore to unload in shallow water, then turn and depart. Troops wade more slowly with small fading wakes and partially submerged legs, fan out towards separate shore targets, then resume their normal advance. Heavy craft and vehicle transports continue to beach normally.


Flak only targets units that are physically airborne, including descending parachutists. Landed helicopters and jets still on deck are excluded. Artillery cannot target or splash damage beach troops or beached boats; its coverage preview is clipped to the sea. Snipers can hit infantry and boats close to shore within their range and firing arc.

Wading infantry leave faint, short wakes instead of water or foam spray. Their wakes only appear while moving, fade after roughly one second and stay much smaller than boat wakes.

RIBs now travel about 15% faster. Artillery tracks moving RIBs with a delay, placing shells behind them so they can outrun the blast. Stationary RIBs can still be hit.


Minefields, walls and tank traps are free emergency drops. One of each is available in the opening setup and each new wave, and they deploy instantly during either surges or lulls without construction crews. Counts appear on the build buttons. Unused drops reset rather than accumulating, and beginning a surge does not grant a second refill. Invalid, paused or post defeat placements do not consume a drop. The Engineering branch upgrades mine damage and charges, wall and trap durability, and the number of each drop received per wave. Existing Wall Cost ranks now provide extra wall drops, preserving those purchases.


Emergency drops have their own panel below Fortifications. A base wall drop deploys five adjoining straight wall sections; a trap drop deploys five groups across a circular area. A minefield has an 80 unit circular radius and 15 explosive charges. Circular previews show each drop footprint before placement, and all sections are validated before any stock is consumed. Defensive Frontage adds wall sections, Obstacle Belts adds trap groups and Wide Minefields expands minefield radius. Dense Minefields now adds five explosive charges per rank. Strength and extra drop upgrades remain available.
