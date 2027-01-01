'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');

const context = { window: {} };
const source = fs.readFileSync('between-sessions-data-post-relay.js', 'utf8');
vm.runInNewContext(source, context, { timeout: 2000 });
const periods = context.window.BETWEEN_SESSION_PERIODS;
assert.ok(periods && typeof periods === 'object');
vm.runInNewContext(fs.readFileSync('between-sessions-data-m7m8.js', 'utf8'), context, { timeout: 2000 });
const prior = periods['m7-m8'];
assert.equal(prior.label, 'M7 → M8');
assert.equal(prior.dates, '2237-312 → 2237-325');
assert.equal(prior.dateLabel, prior.dates);
const period = periods['post-relay-2237-325'];
assert.ok(period, 'Approved post-relay period must exist');
assert.equal(period.label, 'M8 → M9');
assert.equal(period.dates, '2237-325 → 2237-340');
assert.equal(period.dateLabel, period.dates);

const expected = {
  john: ['The Last Step', 'Community, Work, and Equipment', 'Learning to Fly', 'Special Delivery'],
  prue: ['Seeking Help', 'Checking In'],
  cassidy: ['The Water Test', 'A Fair Exchange']
};
const expectedCounts = { john: [2,4,3,6], prue: [4,6], cassidy: [2,3] };
let sceneCount = 0;
for (const [pc, titles] of Object.entries(expected)) {
  const character = period.characters[pc];
  assert.ok(character?.name, pc + ': missing PC record');
  assert.equal(character.scenes.length, titles.length, pc + ': expected scene count');
  character.scenes.forEach((scene, i) => {
    assert.equal(scene.title, titles[i], pc + ': approved title');
    assert.equal(scene.paragraphs.length, expectedCounts[pc][i], pc + ': approved paragraph layout');
    for (const paragraph of scene.paragraphs) {
      assert.ok(paragraph.trim(), pc + ': empty paragraph');
      assert.doesNotMatch(paragraph, /WARDEN-ONLY|WARDEN NOTE|PROV\/|SUPERSEDED|DO NOT PUBLISH|APPROVED REPLACEMENT/i, 'Private review note leaked');
    }
    sceneCount++;
  });
}
assert.equal(sceneCount, 8);
const { john, prue, cassidy } = period.characters;
assert.match(john.scenes[0].paragraphs[0], /smiling\. “The response finally came back,”/);
assert.match(john.scenes[0].paragraphs[1], /something\. “Once that’s done/);
assert.match(john.scenes[3].paragraphs[3], /hatch B-07/);
assert.ok(john.scenes[3].paragraphs[5].endsWith('Tovan agrees to pass the information along.'));
assert.ok(prue.scenes[1].paragraphs.some(x => x.includes('Nobody comes to mind at the moment')));
assert.ok(!prue.scenes.some(s => /Keeping Watch/.test(s.title)), 'Superseded draft must not appear');
assert.match(cassidy.scenes[1].paragraphs[1], /Carie Murie/);
assert.ok(!cassidy.scenes[0].paragraphs.join(' ').includes("It's a starting point for the next stage"));
const page = fs.readFileSync('between-sessions.html', 'utf8');
assert.ok(page.includes('between-sessions-data-post-relay.js'), 'Player page must load the published source');
assert.ok(page.indexOf('between-sessions-data-m7m8.js') < page.indexOf('between-sessions-data-post-relay.js'));
assert.ok(page.indexOf('between-sessions-data-post-relay.js') < page.indexOf('src="between-sessions.js'));
console.log('PASS: all eight approved M8 to M9 scenes, correct paragraphs, source order, and Warden-only exclusion.');

vm.runInNewContext(fs.readFileSync('between-sessions-data-m9m10.js', 'utf8'), context, { timeout: 2000 });
const latest = periods['m9-m10-2237-340'];
assert.ok(latest, 'Approved M9–M10 period must exist');
assert.equal(latest.label, 'M9 → M10');
assert.equal(latest.dates, '2237-340 → 2237-353');
assert.equal(latest.dateLabel, latest.dates);
assert.deepEqual(Object.keys(latest.characters).sort(), ['cassidy', 'john', 'prue']);
const shared = latest.characters.john.scenes[0];
for (const pc of ['john', 'prue', 'cassidy']) {
  const scenes = latest.characters[pc].scenes;
  assert.equal(scenes.length, pc === 'john' ? 3 : 2);
  assert.equal(scenes[0].title, 'Home Again');
  assert.equal(scenes[0].paragraphs.length, 3);
  assert.equal(JSON.stringify(scenes[0]), JSON.stringify(shared));
  for (const paragraph of scenes.flatMap(s => s.paragraphs)) {
    assert.ok(paragraph.trim());
    assert.doesNotMatch(paragraph, /WARDEN-ONLY|WARDEN NOTE|PROV\/|SUPERSEDED|DO NOT PUBLISH|APPROVED REPLACEMENT/i);
  }
}
assert.match(shared.paragraphs[0], /Lina Meret, you departed for Kessler 2/);
assert.match(shared.paragraphs[1], /Mara remained stable/);
assert.match(shared.paragraphs[2], /four days of travel/);
assert.ok(page.indexOf('between-sessions-data-post-relay.js') < page.indexOf('between-sessions-data-m9m10.js'));
assert.ok(page.includes('between-sessions-data-m9m10.js'));
assert.ok(page.indexOf('between-sessions-data-m9m10.js') < page.indexOf('src="between-sessions.js'));
console.log('PASS: closed prior interval and approved shared scene in all three character views.');

const johnNew = latest.characters.john.scenes[1];
assert.equal(johnNew.title, 'Needing Connections');
assert.equal(johnNew.paragraphs.length, 4);
assert.match(johnNew.paragraphs[0], /Bonjour, John/);
assert.match(johnNew.paragraphs[2], /licenses recognized outside the Hub/);
assert.match(johnNew.paragraphs[3], /Merci, John/);
console.log('PASS: approved John-only Needing Connections scene.');

const interview = latest.characters.john.scenes[2];
assert.equal(interview.title, 'An Unconventional Interview');
assert.equal(interview.paragraphs.length, 6);
assert.match(interview.paragraphs[0], /Deepwell Transfer Yard 4/);
assert.ok(interview.paragraphs[5].endsWith('he’s interviewing her for a job.'));
for (const record of Object.values(periods)) {
  for (const [pc, entry] of Object.entries(record.characters)) {
    const copies = entry.scenes.filter(scene => scene.title === interview.title).length;
    assert.equal(copies, record === latest && pc === 'john' ? 1 : 0);
  }
}
console.log('PASS: An Unconventional Interview closes John’s M9 to M10 scenes.');

const cassidyNew = latest.characters.cassidy.scenes[1];
assert.equal(cassidyNew.title, 'More Questions Than Answers');
assert.equal(cassidyNew.paragraphs.length, 3);
assert.match(cassidyNew.paragraphs[0], /Carie to discuss your Chemistry training/);
assert.match(cassidyNew.paragraphs[1], /watching you or watching one another/);
assert.match(cassidyNew.paragraphs[2], /Carie offers to help you analyze the samples/);
console.log('PASS: approved Cassidy-only More Questions Than Answers scene.');

const prueNew = latest.characters.prue.scenes[1];
assert.equal(prueNew.title, 'We Need to Talk');
assert.equal(prueNew.paragraphs.length, 3);
assert.match(prueNew.paragraphs[0], /We'll talk later\. -Pella/);
assert.match(prueNew.paragraphs[1], /stabbed one of them with a fork/);
assert.match(prueNew.paragraphs[2], /What made you think that was something you needed to do\?/);
console.log('PASS: approved Prudence-only We Need to Talk scene; all three PCs have shared and individual scenes.');

vm.runInNewContext(fs.readFileSync('between-sessions-data-m10m11.js', 'utf8'), context, { timeout: 2000 });
const m10m11 = periods['m10-m11-2237-353'];
assert.equal(m10m11.label, 'M10 → M11');
const johnM10Scenes = m10m11.characters.john.scenes;
assert.deepEqual(Array.from(johnM10Scenes, s => s.title),
  ['Moving Day', 'The First Day', 'Settling In', 'Looking for Blythe']);
const searchParagraphs = johnM10Scenes[3].paragraphs;
assert.equal(searchParagraphs.length, 7);
assert.match(searchParagraphs[2], /He’s watching her send him the message\./);
assert.equal(searchParagraphs[6], '“John, please don’t let them take me.”');
for (const paragraph of searchParagraphs) {
  assert.ok(paragraph.trim());
  assert.doesNotMatch(paragraph, /WARDEN-ONLY|WARDEN NOTE|PROV\/|SUPERSEDED|DO NOT PUBLISH|APPROVED REPLACEMENT/i);
}
for (const record of Object.values(periods)) {
  for (const [pc, entry] of Object.entries(record.characters)) {
    const copies = entry.scenes.filter(scene => scene.title === 'Looking for Blythe').length;
    assert.equal(copies, record === m10m11 && pc === 'john' ? 1 : 0);
  }
}
console.log('PASS: Looking for Blythe closes John’s M10 to M11 scenes.');

const salvageScenes = prior.characters.john.scenes;
assert.deepEqual(Array.from(salvageScenes, s => s.title),
  ['Another Beginning', 'The Stalled Transfer', 'Finders Keepers']);
const salvageParagraphs = salvageScenes[2].paragraphs;
assert.equal(salvageParagraphs.length, 8);
assert.ok(salvageParagraphs[1].includes('Pwudence, youw my onwy hope.'));
assert.equal(salvageParagraphs[7], 'John loosens his grip enough to allow her to breathe. He doesn’t let go.');
for (const paragraph of salvageParagraphs) {
  assert.ok(paragraph.trim());
  assert.doesNotMatch(paragraph, /WARDEN-ONLY|WARDEN NOTE|PROV\/|SUPERSEDED|DO NOT PUBLISH|APPROVED REPLACEMENT/i);
}
for (const record of Object.values(periods)) {
  for (const [pc, entry] of Object.entries(record.characters)) {
    const copies = entry.scenes.filter(scene => scene.title === 'Finders Keepers').length;
    assert.equal(copies, record === prior && pc === 'john' ? 1 : 0);
  }
}
console.log('PASS: Finders Keepers closes John’s M7 to M8 scenes.');
