# AI Edition finishers

Current death-combo contacts add no impact hold. Normal attacks cancel recovery after their last real collision window. Source multihit specials keep their active sequence: whirlwind front windows and both uppercut active poses connect before chaining. Uppercuts retain their full final active pose; the selected finishing special completes its controller. Startup and active animation durations remain visible. See [current travel and motion behavior](AI-FINISHER-TRAVEL.md).

After an unblocked final-round KO, the winner gets a short **FINISH THEM** window. This is available when that winner already has one round win. The first-round KO, double KO, timeout and lethal guard chip keep their ordinary round handling. Practice mode disables finishers.

Use the winner's normal special motion, charge input, or punch-plus-kick shortcut. Release a held shortcut before pressing it again. The CPU can also start a finisher. After the final-round blow, the victim follows native knockdown physics, stays on the floor for at least one second, then plays the original get-up at half speed into dizzy. The attacker can position freely throughout this protected get-up; attacks cannot connect until the victim is ready. The **FINISH THEM** input opportunity lasts four seconds; walking, crouching and jumping remain available. The background darkens and the original CE boss-ending march plays (Bison's `SF2ENDCE[8].mus`, command `0x8c`; the native capture's boss-ending cue, distinct from his stage theme). Timeout drops the victim and awards the ordinary result once.

The automatic combo opens with five ground punches/kicks and a heavy crouching sweep that launches on genuine contact. Jump attacks then follow the victim's physical rise and descent, with an upward reaction on each real hit. Both actors can return to the floor between attacks. Specials retain their original animation, projectile and grab timing. Native collision boxes determine spacing and reachable air attacks. Other fighters use their own existing normal, jump and special animations; an unavailable launcher/air descriptor falls back to that fighter's reachable normal. This is AI Edition choreography, not a claim that the original game supported these juggles.

Ordinary deterministic plans contain 16–80 actions, with a 1-in-1,024 exceptional 200-action plan. Multi-hit actions add their genuine contacts to the counter and diagnostic target. Offensive specials appear in the rotation and the requested final special completes its entire move. Shuffled six-button bags retain the first heavy kick sixth. Only actual damage/contact callbacks add hits; planning consumes no gameplay RNG.

Use down to enter crouching, up to return to standing, then a separate up press to jump into an airborne juggle. Down from air returns to standing, then a separate down press crouches. Directions take effect between real attacks; holding one direction never skips a posture. Air juggles follow physical rise/descent and can return to the floor between attacks. Without directional input the existing automatic choreography remains available.

Each hit adds blood. Only the selected final special's actual damaging contact detaches the visible source-pixel body pieces (up to six; an occluded part has no invented pixels). Every visible piece is an unscaled crop/mask of the victim's current native sprite pixels and palette. Pieces fall, bounce and remain on the floor. The victim death scream, native flame art and one heavy impact begin at that same final contact. Five quieter impact repeats follow at 500 ms intervals; character-specific special audio continues normally. Reset and scene exits stop pending repeats. The camera captures the current zoom at triggering, keeps that zoom unless the fighters need more room, and moves only as necessary to keep them visible. Winner afterimages begin only with the first confirmed finisher contact. The stage loops as the fight travels; each sampled pose stays anchored to its logical map position. One red, green, blue, yellow or purple tint is randomly chosen for the whole combo and shared by every afterimage. Source alpha stays transparent. Sampling happens every four ticks, including contact-triggered samples. Poses fade with age and expire after 90 ticks, with at most32 retained; a private hash selects the combo colour without consuming gameplay RNG. The final special contact immediately clears the trail and stops emission; no afterimages linger into the result. Its fading impact audio echoes continue independently. The existing winner portrait presentation is retained.

Evasive specials have no invented damage: Vega's backflip and Belger's escape hops complete their actual movement, then chain into that fighter's own damaging attack. Possessed Ken's later heat attacks execute their required real preceding heat chain; the selected final attack supplies the finishing contact. Guy's finishing wall dive aims its launch velocity toward the stunned target during its original active window; normal gameplay movement is unchanged.

The input window lasts four seconds. With no special input, the ordinary KO and result continue. Pause works normally; character select, title, restart and edition changes clear the cinematic and attached actors. `SF2AI.skipFinisher()` explicitly skips an active sequence into the ordinary result and awards the round once. Held buttons, another player's input and unavailable specials cannot start it.

This is an authored AI Edition extension, not a recovered Capcom finishing system. Faithful WW and CE do not run it.

## Integration

`ai_finishers.js` owns only deterministic cinematic state, source-pixel masks, detached pieces and trails. `ai_finishers_sf2.js` binds the existing actor, throw, projectile, blood, voice, camera and portrait paths. Both scripts load before `game.js`.

The generic controller accepts a host with `context`, `art`, `prepare`, `pose`, `specials`, `begin`, `animate`, `position`, `complete` and `fallback` callbacks. Optional callbacks supply anatomy, actual input parsing, blood, impacts, flames, echoes, framing and cleanup. Positions are world pixels with Y upwards. The controller exposes `offer`, `request`, `input`, `step`, `notify`, `art`, `draw`, `clear`, `blocksRound`, and read-only diagnostics.

`offer(victim,{unblocked:true})` accepts an eligible lethal hit. The game adapter briefly protects the already-defeated victim's actor during the cinematic so the real grab and hit controllers can run. The round controller is gated, actual damage calls notify the finisher, the HUD continues to display zero health, and completion/cancellation restores the victim to zero HP. Every planned normal attack and the selected special must produce a genuine damage/contact callback. Only the first confirmed contact advances a planned stage; special setup hits cannot replace the selected finishing contact. Match-seeded planning never consumes gameplay RNG. Missing contacts or unsupported moves return safely to the ordinary KO; there is no timed fake-hit fallback in the game adapter. A timeout preserves the original killing special's KO effects and saved voice.

`begin` returns a bounded move descriptor; `animate` advances real actor/projectile logic and reports completion. `notify(winner,victim,contactId,{final})` consumes genuine contacts once. Immediate-damage grabs are admitted before their native startup call. Pure `art`/`draw` queries, including queries on latched actor copies, cannot mutate the cinematic.

Blood reuses the shared pools, capped at 384 live particles and 1,536 floor stains. The finisher caps native fragments at six, emitters at ten and winner trail samples at32. Native pixel hulls determine fragment floor contact. A move watchdog and total sequence watchdog prevent unfinished controllers from holding the round indefinitely. Source masks are prepared at setup and the final impact; portrait cutouts are prepared once. None are rebuilt per render.

## Regression checks

Run a local HTTP server for the repository, then run these from the repository root. Set `SF2_TEST_URL` for another server and `SF2_ARTIFACTS` for another output folder. The scripts use local Playwright or the installed Codex web-game skill's Playwright; no application routes are replaced.

```
node tests/ai-finishers-specials.browser.cjs
node tests/ai-finishers-pixels.browser.cjs
node tests/ai-finishers-lifecycle.browser.cjs
node tests/ai-finishers-heroes.browser.cjs
node tests/ai-finishers-faithful.browser.cjs
```

Verified with the integrated Final Fight heroes:

- 180 mirrored special-choice cases: all 12 original CE fighters, the Final Fight bosses, Damnd, Evil Ken, Evil Ryu, Guy, Cody and Haggar. Every automatic button and final special contacts through the real controllers.
- 48 mirrored victim cases: all six native fragments are nonempty; 672,520 opaque RGBA channels reconstruct exactly; 192 upright/inverted native-facing compositions match; every settled fragment's rotated pixel hull meets the floor. Hidden portions of a limb remain hidden in its original pose; the masks add no invented pixels.
- 75 lifecycle cases: original quarter-circle and charge inputs, fresh shortcuts, CPU activation, first-round/chip/double KO handling, timeout with original SKO echo, pause, render purity, select/reset/skip across all phases, native-error fallback, watchdog, saturated blood pools, real piledriver interruption, retained winner effects, automatic configured-match return, actual roster/palette reselection into a new fight and edition cleanup.
- 22 hero/weapon cases: Cody's held knife, an old knife already in flight, replacement-knife ownership, empty-knife rejection and CPU choices; Haggar's real hold-to-manual-piledriver conversion; Andore's long backward recoil and released victim states in both slots.
- Baseline comparison against `096d257`: 60 deterministic frame hashes and four rendered pixel hashes match for faithful WW/CE across four scenarios.

JSON traces and source-part contact sheets are written under `work/finisher-tests/`. The broader user goal, asset authoring and original Final Fight controller parity have separate coverage.

A keyboard-driven action/screenshot run also covered the prompt, real quarter-circle trigger, automatic combo, winner portrait/death quote and automatic return to character select. That run reused the web-game skill's action loop with a deterministic final-round fixture and locally resolved Playwright; forced SwiftShader launch flags were removed because they stalled this Windows browser before game readiness.


2026-11-26 update: 2,000 plan seeds cover every inclusive hit count16..40 with distinct shuffled orders, exact repeatability and zero gameplay RNG reads.334 actual special choices complete with exactly their planned contact counts;75 lifecycle,88 partition/fragment and22 hero/weapon/grab cases pass. Twelve both-slot prompt-movement cases verify the native get-up, free walking in both directions, jump, crouch and successful finish after repositioning. WW/CE retain60 matching state hashes and four final pixel hashes.


## Previous accelerating death combo (superseded by the juggle update above)

The random total now spans 16 through 80 confirmed contacts, including the chosen special as the final contact. Each shuffled bag still cycles all six attack buttons before repeating. Opening normals advance at 0.55 animation/combat steps per game tick and rise quadratically to eight. Early contact pauses and hitstop diminish toward zero. Every intermediate step executes the original animation and real collision checks; no synthetic hit count replaces contact. The final special runs at its original cinematic speed, including projectiles and grabs. Native winner poses are sampled into the existing bounded afterimage pool during the late flurry. Normal gameplay controls, attacks and timing are unchanged.

Validation: 2,000 deterministic seeds cover all 65 inclusive totals without gameplay RNG reads. Forty-four maximum-length cases cover all 22 base fighters in both slots against varied native victim sizes, each reaching exactly 80 contacts and the final special. The first contact intervals average roughly 28ÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â‚¬Å¡Ã‚Â¬ÃƒÂ¢Ã¢â€šÂ¬Ã…â€œ39 game ticks; the late flurry averages roughly one tick per hit. All 334 selected-special cases complete with their exact plans, alongside 75 lifecycle, 22 hero/weapon, 12 free-movement and 88 source-pixel/fragment cases. Faithful WW/CE retain 60 identical state hashes and four identical final pixel hashes.

Run `node tests/finisher-acceleration.browser.cjs` for the maximum-length cadence regression. Existing broad special tests now validate move/contact events rather than assuming each accelerated move is visible at a distinct rendered tick. The particle, trail and fragment bounds remain in place.

## Belger chair transition

Belger participants dismount before finisher poses/plans are prepared. Previously a mounted winner could keep substituting the rolling-chair image for every normal attack and afterimage. His native foot animations now remain visible and the abandoned chair stays an independent prop. Actual damage already detached a defeated Belger before the finish prompt; that path is retained. Ordinary round wins do not force dismounting. Tests seed the low-health edge state and trigger the KO with an ordinary LP, then cover all five selected finishers for base/Possessed Belger in both slots, Belger victims and mirrors:24maximum80-contact cases, plus2ordinary victories and round resets. The334selected-special and75lifecycle regressions stillpass.


## Juggle camera and integration

The adapter reserves room for the launch before takeoff, eases outward to fit both fighters, and holds the expanded width through landing. Position follows actor origins smoothly; animation-frame bounds can expand the view but cannot repeatedly zoom it back in. Normal stage camera behavior is unchanged. `game.js` has only two rendering hooks: background dimming after background scenery, and the contact counter in screen space. The existing cinematic-camera interface is retained for concurrent Turbo-selector integration.

`node tests/death-move-juggles.browser.cjs` checks ground/launch/air contacts, both facings, ordinary and exceptional timestamps, camera projection bounds, four-second timeout, slow recovery, music cue/restoration, trail direction, darkening and reset. The deterministic plan test also checks rare-plan frequency over 65,536 seeds. Older maximum-length and lifecycle suites use the new timing bounds; the previous fixed-camera test is replaced by containment/stability checks because airborne framing now moves deliberately.


## 28 November juggle validation

The complete pre-rebase matrix passed: 334 selected-special cases with exact planned contacts and cadence checks; 44 maximum 80-hit combos across the base roster in both slots; 75 lifecycle cases; 22 hero/weapon/grab cases; 88 source-pixel/fragment cases (1,250,704 reconstructed opaque RGBA channels); 12 prompt-movement cases; and 24 maximum-length Belger chair cases plus two ordinary victories. WW/CE matched 60 state hashes and four rendered pixel hashes. The plan test checks 2,000 repeatable shuffled plans plus rare-plan frequency over 65,536 seeds.

The branch was rebased onto Turbo release `6ff07c9`. The 20-case juggle matrix and 75 lifecycle cases passed again after rebase. Its rare Ryu and Dhalsim cases complete all 200 contacts in both slots. The matrix includes 1,526 rendered fighter-bound samples, exact four-second timeout, half-speed native get-up after a 60-tick floor hold, keyboard activation, world/camera-relative trail drift, opaque black silhouette pixels, lifetime cleanup and one-time result awards. Desktop (1100Ã—800) and phone-width (390Ã—844) rendering passed; the final browser health capture had no page exceptions, console warnings/errors or failed requests, and confirmed a live audio node receiving native command `0x8c`.

Run `node tests/finisher-turbo-handoff.browser.cjs` to check that switching away from an active juggle cleans its camera/protection/effects, the title selector still opens the bundled native Turbo game, Back removes the native frame, and AI Edition can then complete a fresh finisher. Browser tests should run sequentially while the PC is streaming. Physical gamepads and independent audio listening remain outside this finisher verification.

The Turbo handoff regression passed against `6ff07c9`: the native game loaded its bundled assets with zero CPU/sound fallbacks, Back removed the iframe, and the subsequent AI finisher completed exactly 24 contacts and awarded once. A direct WW/CE comparison against `6ff07c9` again matched all 60 state hashes and four pixel hashes. The Turbo asset test also verified all packaged regions, original boot/fight execution, and missing/corrupt data rejection.

## Victim anchoring and rendering �0.1.160

During an active AI death combo, the victim has no horizontal hit recoil or bounce. Shared scenery travel still translates the pair together, while original hurt poses, vertical reactions and special/throw timing remain visible. Ordinary combat and the initial pre-combo knockdown retain their usual motion. Eight controlled full-combo fixtures (both sides, normals, multihits, projectiles and grabs) complete with zero horizontal drift after subtracting actual shared travel. The existing six impact-chain cases also pass; these use controlled final-round/health fixtures, not full natural Arcade runs.

The airborne spacing planner now counts exact overlap intervals instead of exhaustively testing every gap. All360 base-fighter/height/button choices match the previous search. On this machine that isolated search took about67ms in total versus382ms previously; this is not a whole-game frame-rate claim.

Guile's extended sky reuses bounded cached night/sunset shading before enlargement. Static384/768 day/night checks retain identical pixels; the prior wide-night readback raster cost around120ms falls to around25ms on this machine. The59.637Hz gameplay clock, move timing and deliberate hit/KO pauses are unchanged. No hardware-load stall emulator was found in this JavaScript stage path. Intermittent lag on other machines/effects may still have other causes.

The wider performance check covers all12 base stages and all10 selectable guest-stage routes at384/768, day/night, plus all12 base stages under all7 weather conditions at sunset. These are static raster fixtures, not full hardware-frame certification. Original/CE simulations remain unchanged. Headless Chrome reports SwiftShader, so quoted frame costs describe that software-backed test environment. The real-input Guile replay preserves every sampled gameplay hash; one intermediate captured image differs at two outermost-edge pixels by one channel unit, while the other captures and final image match. This is disclosed Canvas subpixel/filter rounding, not an exact moving-raster claim. No image-difference threshold was invented to turn that retained comparison into a pass. Remaining slow cases and Super-stage performance sampling remain reported separately.


## 0.1.161 connected-juggle correction

Zero horizontal drift was insufficient in160: independent vertical launches, contact holds and waiting for separate arcs caused visible gaps. Automatic normal juggling now lifts the pair together and descends before the next grounded special. Both uppercut active poses admit real rectangle-tested contacts, and the final active pose plays fully. Pre-prompt recovery remains unchanged. Native special startup and active animation still create intervals between impacts.

Fresh normal buttons, command motions and special shortcuts during the chain queue extra real moves after the current move completes its required hits. They extend the plan instead of replacing the terminal selected special. Held inputs do not repeat. CPU-generated inputs do not extend the plan. Normal playback accelerates with progress and contact count, with no fixed contact interval or eight-substep ceiling. Specials retain their full source sequence and clock; acceleration never skips collision windows.

Focused central and edge chains cover both facings, source contact rectangles, eleven observed Ken heavy whirlwind contacts, both uppercut active-pose contacts and full landing. Controlled final-round fixtures are not full natural Arcade runs.

The ordinary AI jump-kick/juggle route inherited a14-update impact freeze. That AI-only juggle hold is now two updates. WW/CE timing and other combat remain unchanged. The nearest-offset planner is checked against360 former search results. World canvas backing capacity is retained while its logical dimensions and clip remain unchanged;88 all-stage static views retain identical pixels. The paced software-renderer profile still exceeds a60fps frame budget in some views; reducing allocations is not a universal framerate guarantee.


## 0.1.162 calmer automatic playback

User playtesting found161 too fast. The automatic normal-animation budget now starts at1 step per scene tick, rises toward3, and gains0.01 per confirmed contact rather than0.15. The forced two-step minimum is removed. There is still no fixed hit interval or substep ceiling, and fresh player attacks still extend the chain. Full special sequences, paired victim reach and the ordinary AI juggle pause reduction are unchanged. This tunes authored death-combo playback only, not the normal game clock.


## 0.1.163 accelerating bounce rhythm

The user clarified that the combo should reach the former fast speed gradually, like a bouncing ball, rather than remain slow. Automatic normal playback now follows14^(progress squared), starting at1 and reaching14 near the end, plus0.01 per confirmed contact. Progression cannot lower a previously reached rate when the player inserts another move. The opening half remains below3 steps/update; the last section accelerates strongly. There is no fixed contact interval or hard substep ceiling. Full multihit specials retain their existing source clock and final-hit completion.


## 0.1.164 denser multicolour afterimages

The user requested more trails with randomly selected red, green, blue, yellow and purple tints. Each copied pose now receives one of those five tints; selection uses a private deterministic hash, not gameplay RNG. A new pose is sampled every4 updates instead of10, up to32 stored poses, with the same90-update lifetime. Typical steady density rises from9 to23. Each pose uses one alpha-preserving tinted canvas rather than the former original-plus-black pair, and fades with age. Live fighter art, combo pace, world anchoring and immediate final-hit/reset cleanup are unchanged.

## 0.1.165 one colour per combo
Following the user's clarification, one random tint is selected on the first afterimage and retained for every trail pose in that combo. The next combo chooses again. Density, source alpha, live fighter colours, gameplay timing and cleanup remain unchanged.


## 0.1.166 optional motion blur

Menu / sound / display now offers Off (default), Light, Medium and Strong motion blur across all editions, including both Super variants. One saved preference blends the previous clean presentation frame into the current one; AI HUD is composited afterward. Two reusable buffers avoid pixel readbacks and feedback accumulation. Changes of graphics size/mode or a long frame gap reset history. This is a visual option, with no change to simulation, hit timing or combo pace.


## 0.1.167 reveal timing, death-move framing, and rendering stalls

The AI VS-to-fight reveal now keeps the display black until fighter artwork is ready and the native fade has admitted both background scrolling and fighters. This prevents the stage from flashing by itself before the actors appear.

An ordinary KO no longer triggers the AI winner punch-in. The close winner view is reserved for a completed death move: it begins32 simulation updates after the final impact so the victim's fall and blood effects can remain visible first. The camera is presentation-only; it does not change the fight clock or combat state. Six controlled Ryu, Ken, and Sagat chains (both slots) retained every planned contact and reached result; a separate ordinary special-KO control retained blood with no winner focus.

Smooth2x had a recurring synchronization stall when the HUD was read back from Canvas after submitting the battlefield to WebGL. HUD smoothing now uses a separate verified GPU MMPX context, with the existing exact CPU filter as fallback if a supported GPU context is unavailable. On the RX580/ANGLE Chrome test machine, an identical1800-update Honda-stage replay reduced median render cost from20.7ms to9.8ms and95th percentile from29.6ms to23.0ms; simulation state, hit points, actor poses, and blood counts matched each update. Frames over50ms fell from36 to17, but an isolated230.7ms frame remained. The renderer does not claim to eliminate every intermittent long frame.

Static checks covered all12 original stages at close/wide views in Original/Smooth2x and all seven AI weather types at wide view in both modes. The late-round weather sweep measured median5.7ms in Original and6.4ms in Smooth2x; thunderstorm and snow were heavier. These controlled Chrome measurements are not a frame-rate guarantee for every device. Motion-blur pixel, persistence, menu and both Super Turbo edition checks still pass.


## 0.1.168 immutable scenery lighting cache

AI lighting now recognizes the native camera padding canvases as immutable snapshots. Their filtered image can be reused between ticks, while mutable palettes and other changing canvases retain revision invalidation. No stage pixels or gameplay timing are changed. Across 48 stage/lighting/width fixtures, 144 rendered frames match the prior build exactly; repeated-render canvas allocations fall from195 to60. A controlled1800-update Honda night fight on Chrome/RX580 retains identical gameplay rows and reduces median render cost from9.0ms to7.4ms and p95 from14.1ms to12.0ms. Frames over50ms fall from5 to2; a78ms outlier remains, so intermittent pauses are still under investigation. These timings are machine-specific observations.


## 0.1.169 reusable fighter video snapshots

The camera video latch reuses its two fighter snapshot objects instead of spreading each complete actor into a fresh object every update. Fields removed from an actor are removed from its snapshot; claw state remains an independent copy. A10000-update field/deletion/claw check and144 direct168-versus-candidate rendered frames pass. In the sampled1800-update Honda fight, camera-attributed allocation falls from46.4MB to2.4MB with identical gameplay rows; median render cost falls from8.2ms to7.0ms and p95 from12.8ms to11.1ms. Allocation/timeline profiling adds overhead and includes loading; those figures are scoped measurements, not a claim that all random pauses are resolved. Later battle memory-cleanup stalls remain under investigation.


## 0.1.170 lighting and weather metadata allocations

Source lamp descriptions and weather sprite rectangles are now shared immutable metadata. A lamp lookup checks the cached result before rebuilding temporary arrays. In the profiled1800-update Honda comparison, lamp-lookup allocations fall from21.6MB to6.0MB and weather-sprite allocations from7.0MB to1.0MB; gameplay rows match. Median render cost is5.8ms versus7.0ms, p95 is9.5ms versus11.1ms, with a128.5ms cold first frame and25.9ms maximum after the first60updates. These are Chrome/RX580 observations with allocation instrumentation, not a general frame-rate guarantee.

The differential helper checks729lighting outputs exactly and504weather cases with identical draw commands. The weather readback comparison records302differing channel bytes; the unchanged-baseline control reproduces those same302differences, so no full weather raster-equivalence claim is made. No tolerance was substituted. A separate automatic-loop sweep covers all12original stages and10guest-stage routes,480RAF observations each, close fighting then wide retreat/jump, night lighting andSmooth2x. All22routes remain in combat without script errors. This uses simulated input through the existing input channel; it does not manually advance simulation, and does not certify physical controllers.

Random pauses remain open. A sound-enabled automatic-loop trace records Blanka-stage GPU raster flushes of about205ms and140ms while CPU update/render work is short. CPU-only filtering and filtered-surface/world-backend experiments did not resolve those stalls and were rejected. Full-image filtering of changing native layers is the next investigation surface. Native clocks, combat, audio and source artwork remain unchanged by this release.


## 0.1.171 small weather source textures

Weather sprites now sample bounded cropped Canvas textures prepared once from the unchanged atlas. Two source pixels of margin and the original fractional source coordinates preserve the sampled region without resizing the artwork. This avoids repeatedly drawing tiny effects from the full atlas.

The paired sound-enabled automatic-loop comparison reproduces two Blanka delayed frames on170, with a198ms largest GPU flush, versus one delayed frame and140ms on this candidate. A second candidate comparison and a22-route sweep support the partial improvement; the sweep covers10560RAF observations across12original and10guest-stage routes, with no script errors. Four1800-update deterministic battle replays retain all60sampled combat hashes and the same final hash across original/cropped weather and render periods1/17.

Crop output is not byte-identical: the729lighting/504weather-layer comparison records10757channel differences, mostly one level, maximum six in nine channels. The first and worst differing image pairs were visually inspected with no visible placement, shape, edge or transparency defect identified. No arbitrary pixel tolerance is used to claim exactness. The larger ImageBitmap variant was rejected. These checks do not certify all hardware; a remaining roughly140ms pause is still under investigation.


## 0.1.172 retain prepared storm lighting

Storm lighting now prepares its exact two flash filters offscreen at round entry, then retains those results for the round. The original 16-entry ordinary shade cache remains; prepared variants have independent limits of 32 entries and 64 MiB of estimated RGBA storage. Round resets, leaving combat, edition changes and Turbo suspension release the prepared cache. Daylight sources are collected as well as already-filtered night sources. Guile's extended sky shades only the one source row actually displayed, retaining its original coordinates and colour filter.

The isolated Guile replay found ten lighting-cache misses, totalling 5.84 million source pixels, at a later flash. With retained preparation the same 900-observation instrumented route's maximum render cost falls from 84.7 to 24.2 ms and records no warm RAF gaps over 50 ms. Longer close-fighting Honda/Guile routes include actual contacts and three storm cycles; their measured maximum render costs are 17.1/18.5 ms. Daylight Blanka/Guile routes add 2400 observations, with maximum render costs 21.5/19.9 ms. Initial preparation is real work, observed around 0.1-1.0 seconds depending on scene, and is moved to round entry rather than discarded or hidden as a performance-free operation. Timings are Chrome/RX580 observations, not a universal frame-rate claim.

Four 1800-update deterministic baseline/candidate replays retain all 60 sampled gameplay hashes at render periods 1/17. Four sampled WW/CE cases retain gameplay and rendered pixel hashes. Normal VS-to-fight fade guards still show zero background-only flashes. Cache-lifetime checks verify release across round and edition transitions. All 48 full-stage software-reference lighting comparisons are RGBA-identical. Hardware readbacks are not uniformly exact: several comparisons differ at a handful of pixels (maximum eight in one colour channel, alpha unchanged); an unchanged-baseline repeat also has small readback differences. No arbitrary tolerance is used to relabel these as exact.

The earlier 22-route, 10560-observation sweep covers all original and guest routes before the final retention refinement; affected final routes and source/image/lifetime checks are separate evidence. Several non-lightning delayed frames remain, including early fighting GPU stalls. The performance goal stays active. This release does not change simulation speed, input rules, combat RNG, audio preferences, camera geometry, or the separate Super runtime.
