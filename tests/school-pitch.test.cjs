const test = require('node:test');
const assert = require('node:assert/strict');
const { frontend, loader } = require('./helpers.cjs');
const path = require('node:path');

const load = loader();
const { initialSession, pitchSession } = load(path.join(frontend, 'src/school-pitch/session.ts'));
const { salesDecks } = load(path.join(frontend, 'src/school-pitch/decks.ts'));
const { chapterCoaching } = load(path.join(frontend, 'src/content/schoolPitchCoaching.ts'));

test('both ten-chapter decks have coaching for every presentation title', () => {
  for (const [track, slides] of Object.entries(salesDecks)) {
    assert.equal(slides.length, 10);
    const coaching = chapterCoaching(track);
    assert.deepEqual(coaching.map(item => item.slide.id), slides.map(slide => slide.id));
    assert.ok(coaching.every(item => item.opener.en && item.opener.te && item.show && item.observe && item.transition));
  }
});

test('chapter completion pauses at Home, recommends the next unseen topic, and tracks distinct visits', () => {
  const start = pitchSession(initialSession, { type: 'open', index: 3 });
  const home = pitchSession(start, { type: 'home', complete: true });
  assert.equal(home.index, null);
  assert.equal(home.recommended, 4);
  assert.deepEqual(home.completed, [3]);
  const reopened = pitchSession(home, { type: 'open', index: 3 });
  assert.deepEqual(pitchSession(reopened, { type: 'home', complete: true }).completed, [3]);
  const previous = pitchSession(reopened, { type: 'home', previous: true });
  assert.equal(previous.recommended, 2);
  assert.equal(pitchSession(start, { type: 'home' }).completed.length, 0);
});

test('replay remounts a chapter without erasing visits and finishing returns Home', () => {
  let session = initialSession;
  for (let index = 0; index < 10; index++) {
    session = pitchSession(session, { type: 'open', index });
    const replay = pitchSession(session, { type: 'replay' });
    assert.equal(replay.replay, session.replay + 1);
    assert.deepEqual(replay.completed, session.completed);
    session = pitchSession(replay, { type: 'home', complete: true });
    assert.equal(session.index, null);
  }
  assert.equal(session.completed.length, 10);
  assert.equal(session.recommended, 0);
});

test('both decks include every requested feature and its local demo media', () => {
  const fs = require('node:fs');
  const { featureDemos, paperQuestions } = load(path.join(frontend, 'src/school-pitch/featureDemos.ts'));
  for (const slides of Object.values(salesDecks)) {
    assert.deepEqual(slides.flatMap(slide => slide.feature ?? []).sort(), Object.keys(featureDemos).sort());
  }
  for (const demo of Object.values(featureDemos)) {
    assert.ok(demo.steps.length >= 2);
    for (const step of demo.steps) {
      for (const file of [demo.image, step.picture, step.audio].filter(Boolean)) {
        assert.ok(fs.statSync(path.join(frontend, 'public/school-pitch', file)).size > 0);
      }
      if (step.paper) assert.ok(paperQuestions[step.paper].length > 0);
    }
  }
  assert.notEqual(featureDemos.voice.steps[0].audio, featureDemos.voice.steps[1].audio);
});

test('chapter photographs cover every topic and both presentation languages', () => {
  const fs = require('node:fs');
  const { chapterPreview } = load(path.join(frontend, 'src/school-pitch/ChapterWall.tsx'));
  for (const slides of Object.values(salesDecks)) {
    for (const language of ['en', 'te']) {
      const paths = slides.map(slide => chapterPreview(slide, language));
      assert.equal(new Set(paths).size, slides.length);
      for (const file of paths) {
        assert.ok(fs.statSync(path.join(frontend, 'public', file)).size > 5000);
      }
    }
  }
});

test('the same picture keeps its proportions and path when the chapter closes', () => {
  const { fitPreview, previewPath } = load(path.join(frontend, 'src/school-pitch/chapterMotion.ts'));
  const ratio = 720 / 481;
  const tile = fitPreview({ left: 94, top: 130, width: 235, height: 100 }, ratio);
  const panel = fitPreview({ left: 655, top: 210, width: 622, height: 352 }, ratio);
  assert.ok(Math.abs(tile.width / tile.height - ratio) < 0.0001);
  assert.ok(Math.abs(panel.width / panel.height - ratio) < 0.0001);
  const opening = previewPath(tile, panel, false);
  const closing = previewPath(tile, panel, true);
  assert.deepEqual(opening.map(frame => frame.transform), closing.map(frame => frame.transform).reverse());
  assert.equal(opening.at(-1).opacity, 0);
  assert.equal(closing.at(-1).opacity, 1);
});
