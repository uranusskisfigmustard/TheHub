// Public recipe data shared by the tree and the signed-in quote display.
// Payment validation stays in the contract service.
(() => {
'use strict';
const raw=`B01|Adaptive Dressing|5|500||medical|Stops continuing external Bleeding when properly applied; no Health restoration or Wound removal. Single-use.
B02|Metabolic Reserve|7|600||medical|Ignores Disadvantage caused solely by ordinary physical exhaustion for 30 minutes. Does not replace sleep or recovery. One exhaustion-suppression course per character per mission across B02 and BS03.
B03|Biological Assay Kit|5|2400||scan|Distinguishes living, dormant and dead collected tissue where the underlying biology is understood.
M01|Reactive Polymer Patch|3|300||shield|Automatically seals one small puncture in compatible sealed equipment. Single-use; does not restore AP or cancel damage.
M02|Impact Lining|5|5000||shield|Halves damage from the first qualifying noncombat fall or collision per mission while worn, rounding up. No AP or weapon protection; does not stack with equivalent protection.
M03|Adaptive Grip|5|3000||tool|Advantage on Checks primarily about maintaining a secure grip; glove or tool attachment. No broad Strength increase.
E01|Multispectral Lens|5|2400||scan|Shows selected studied chemical, biological or material traces normally invisible to ordinary sight. Compatible eyewear required.
E02|Signal Isolation Module|3|3000||signal|Advantage when distinguishing a known electronic or acoustic signal from ordinary interference. No jamming or encryption bypass.
E03|Motor Feedback Band|7|8000||chip|Advantage when involuntary hand movement is the actual difficulty in exceptionally steady-hand work. Excludes combat and general technical bonuses.
BM01|Regenerative Scaffold|14|8000|B01 M01|medical|Single supervised treatment: Advantage on an appropriate medical Check for a stabilized irregular soft-tissue Wound. No Wound removal or accelerated recovery.
BM02|Myofiber Assist Harness|14|20000|B02 M03|tool|Powered external assistance grants Advantage on sustained lifting or carrying Checks. No attack bonus, flat Stat increase or added personal capacity.
BM03|Selective Filtration Cartridge|7|800|B01 M01|shield|Advantage on a related Body Save against one configured airborne contaminant using a compatible intact respirator. Severe exposure saturates it. No oxygen or vacuum protection.
BM04|Adaptive Rehabilitation Brace|7|3000|B01 M03|medical|Supports an injured joint or limb for safe light use where instability is the difficulty. Does not bypass recovery, pain or heavy-load limitations.
BM05|Biochemical Exposure Film|7|100|B03 M01|scan|Disposable strip changes color on contact with one studied chemical or biological marker. Warning only, no protection or unknown identification.
BE01|Biosignal Monitor|10|6000|B03 E02|pulse|Paired wearable and receiver monitor vital trends and critical status of a consenting subject within 100m under normal conditions. No precise diagnosis or location.
BE02|Neural Sensory Bridge|14|70000|B03 E03|chip|Grade 4 implant, 1 slot, Standard recovery. Translates one compatible external sensor feed into tactile cues, hands and eyes free. Clinical fitting required. No additional Actions.
BE03|Memory Indexer|7|4000|B03 E03|data|Wearable indexes deliberate recordings by tagged context. Retrieves recorded detail only, not unrecorded memories, Skills or Sanity bonuses.
BE04|Sensory Translator|14|10000|B03 E01|signal|Converts one studied nonhuman visible or near-visible signaling pattern into readable cues. Does not automatically translate language or intent.
BE05|Fatigue Warning Band|7|1500|B02 E02|pulse|Alerts wearer to a measured dangerous fatigue threshold. No bonus or exhaustion removal.
ME01|Configurable Tool|7|1000|M03 E02|tool|Powered tool switches between three predefined compatible tool heads; ordinary tool functionality, not universal repair.
ME02|Structural Resonance Imager|10|6000|M02 E02|scan|Detects local hidden voids, cracks or vibration anomalies in accessible material. Interpretation requires evidence and appropriate competence.
ME03|Active Thermal Lining|10|6000|M02 E02|shield|Powered insert grants Advantage on Body Saves against rated ambient heat or cold. Not fire, vacuum or radiation protection.
ME04|Seal Integrity Monitor|7|1600|M01 E02|signal|Continuously warns of developing pressure leaks in instrumented seals and reports rough location. Does not repair.
ME05|Spectral Hazard Mapper|10|8000|M03 E01|scan|Maps one studied material or chemical signature across visible surfaces. No through-wall detection or unknown identification.
BS01|Regenerative Matrix|28|24000|BM01 BE01|medical|Supervised treatment advances one eligible stabilized soft-tissue Wound recovery stage after three full safe rest days. Once per Wound. Do not count the same rest twice. No direct Health restoration or unrelated treatment.
BS02|Motor Synchronization Interface|21|80000|BM02 BE02|chip|Grade 4 Bridge upgrade, no additional slots, Major recovery. Once per scene, Advantage on a Speed Check to regain balance, catch a perceived falling object or evade a visible mechanical hazard. No extra Actions or combat bonus.
BS03|Metabolic Regulation Pack|14|2000|BM02 BE05|medical|Suppresses Disadvantage from ordinary physical exhaustion for up to two hours; exhaustion returns afterward. One suppression course across B02 and BS03 per character per mission; no sleep or injury recovery.
BS04|Automated Stabilization Harness|14|16000|BM04 BE01|medical|Automatically applies one preloaded Adaptive Dressing to accessible compatible external Bleeding. No Health or immediate Death Save protection. Manual reload; first dressing included.
BS05|Biochemical Diagnostic Array|21|16000|BM05 BE04|scan|Identifies a sampled known marker from a validated library and estimates low, moderate or severe concentration. Unknowns remain unidentified.
AE01|Self-Sealing Suit System|14|10000|BM03 ME04|shield|Compatible suit upgrade detects and seals up to three small punctures. Three initial seal charges included. No AP restoration, major breach repair or damage negation.
AE02|Environmental Adaptation Suit|21|16000|BM03 ME03|shield|Compatible insert grants Advantage on relevant Body Saves against one configured airborne contaminant and one ambient extreme within ratings. Initial filter included. No oxygen, vacuum, fire or radiation protection.
AE03|Active Impact Frame|21|36000|BM04 ME02|shield|Powered heavy external frame halves noncombat falling, collision and structural crushing Damage, rounding up. No stacking with equivalent protection; armor unchanged.
AE04|Powered Rescue Frame|21|50000|BM02 ME01|tool|Portable powered lifting frame with suitable footing and anchors moves casualties or heavy equipment beyond ordinary unaided capability. Advantage only where it addresses uncertainty. No unlimited lift or extra Actions.
AE05|Contamination Isolation Kit|14|1200|BM05 ME05|shield|Disposable batch locates and encapsulates one validated surface contaminant on compatible equipment for sealed removal. No neutralization, internal or person treatment.
II01|Shared Perception Hub|14|10000|BE02 ME05|signal|Existing Neural Sensory Bridge switches among three paired compatible feeds, one active at a time. Sensors separate; links and consent required. No additional Actions.
II02|Spatial Reference System|21|24000|BE03 ME02|scan|Deployable anchors and indexed records grant Advantage on Sanity Saves solely against spatial or temporal disorientation when reliable external comparison exists.
II03|Predictive Hazard Monitor|14|10000|BE05 ME02|pulse|Warns of collapse or mechanical failure when a valid measurable precursor exists. Not precognition or a guarantee.
II04|Field Triage Network|14|12000|BE01 ME04|pulse|Base station monitors up to six paired consenting wearers and instrumented suits within 100m normally. Vital and seal warnings, rough direction; wearer kits and seal modules separate.
II05|Remote Tactile Manipulator|21|40000|BE02 ME01|tool|Operate one compatible remote camera and tactile tool using an installed Bridge, normally within 100m. No extra Action, automatic Skill or security bypass.
X01|Tissue Reconstruction|56|300000|BS01 II05|medical|Specialist treatment reconstructs one otherwise irreparable localized tissue injury where supporting anatomy remains, over 14 days supervised recovery. No resurrection, entire missing organ or limb replacement, unrelated Wound cure or automatic Health restoration.
X02|Critical Care Cocoon|28|90000|BS04 II04|medical|Portable medical enclosure sustains a stabilized patient with monitored life support for up to 12 hours during transport. Does not cancel Death Saves or reverse terminal injuries.
X03|Adaptive Exosuit|42|180000|BS02 AE03 AE04|tool|Powered external frame grants Advantage for lifting, bracing, moving heavy obstacles and balance under load. Halves qualifying noncombat impact Damage. No combat or Stat increase; no implant required.
X04|Self-Restoring Armor System|35|70000|AE01 II03|shield|Compatible external armor mod restores 1 lost AP after 30 minutes of uninterrupted post-encounter repair and one charge. Three charges included; no AP beyond original rating or repair of destroyed armor.
X05|Emergency Pressure Cocoon|28|36000|AE01 II04|shield|Intact emergency envelope deploys on sudden depressurization, granting one minute of pressure and breathable air for escape. No AP or other environmental protection. One pack included. No simultaneous activation with a Pressure Reserve Bladder. Professional repack required after use.
X06|Closed-Loop Expedition System|35|24000|BS03 AE02 II04|shield|Compatible suit life-support upgrade quadruples rated breathing duration while intact and powered; 48 hours normal or 16 stressful on a 12/4-hour supply. One cartridge included; no stacking or oxygen from nothing.
X07|Cognitive Anchor Implant|42|150000|BS02 II02|chip|Grade 5 Bridge upgrade, +1 slot, Major recovery. Once per mission, Advantage on a qualifying Sanity Save against contradictory sensory memory or spatial/temporal disorientation, with a validated independent reference. No general horror immunity. Cannot stack with II02.
X08|Distributed Sensor Awareness|42|120000|BS02 II01|chip|Grade 5 Bridge upgrade, +1 slot, Major recovery. Passive awareness of a second compatible paired feed and detectable configured warnings. One task or Action at a time.
X09|Anomaly Mapping Array|49|130000|BS05 AE05 II02|scan|Compares readings and reference records to map measurable anomalous boundaries. Advantage on a relevant scientific Check to characterize a measured boundary; no guaranteed explanation or safe passage.
X10|Remote Rescue System|35|90000|AE04 II05 BS04|tool|Ground or anchored remote rescue platform with tactile control, rated lifting and one dressing. Installed Bridge for operator; normal 100m link. Uses operator Actions and Skills; no autonomous rescue or combat.`;
const prefixLabs={B:['LAB01','LAB02'],M:['LAB01','LAB03'],E:['LAB01','LAB04'],BM:['LAB05'],BE:['LAB06'],ME:['LAB07'],BS:['LAB05','LAB06'],AE:['LAB05','LAB07'],II:['LAB06','LAB07'],X:['LAB08']};

const catalog = raw.split('\n').map(line => {
  const [id,name,days,cost,pre,icon,effect] = line.split('|');
  const prefix = id.replace(/\d/g,'');
  const tier = prefix==='X' ? 4 : prefix.length===1 ? 1 : ['BM','BE','ME'].includes(prefix) ? 2 : 3;
  return Object.freeze({
    id, name, days:Number(days), cost:Number(cost), unit:Number(cost)/2,
    pre:Object.freeze(pre ? pre.split(' ') : []), icon, effect, prefix, tier,
    disc:Object.freeze(tier>=3 ? ['B','M','E'] : prefix.split('')),
    labs:Object.freeze(prefixLabs[prefix])
  });
});
Object.freeze(catalog);
if (typeof module!=='undefined' && module.exports) module.exports=catalog;
else window.HubResearchCatalog=catalog;
})();
