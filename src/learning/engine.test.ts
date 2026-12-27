import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { validateSaveData, validateZoneDefinition } from '../utils/validation';
import { evaluateSentenceBuild, shuffleTokens } from './sentenceBuilder';
import { buildSpeedChallengeQueue, getWeakItems, recordReviewOutcome } from './spacedReview';
import {
  computeZoneCompletion,
  computeZoneStars,
  createInitialSave,
  parseAndValidateSaveImport,
  serializeSaveForExport,
} from './persistence';
import { clampToPlayableRadius, groundHeightAt, resolveCircleCollisions } from '../engine/collision';
import type { ZoneDefinition } from '../types/curriculum';

const rawVillage = JSON.parse(
  fs.readFileSync(new URL('../data/zones/zone_01_village.json', import.meta.url), 'utf8')
);

test('zone_01_village.json strictly satisfies runtime ZoneDefinition schema', () => {
  const res = validateZoneDefinition(rawVillage);
  assert.equal(res.ok, true, `Expected valid zone, got errors: ${res.errors.join(', ')}`);
  assert.equal(res.data?.unlockThreshold, 0.8);
  assert.equal(res.data?.encounters.length, 6);
  assert.equal(res.data?.npcs.length, 4);
});

test('validateZoneDefinition rejects broken zone files with Arabic errors', () => {
  const res = validateZoneDefinition({ schemaVersion: 2, id: 'bad-id' });
  assert.equal(res.ok, false);
  assert.ok(res.errors.length >= 2);
});

test('Sentence Builder accepts valid sequence and rejects distractor with targeted Arabic explanation', () => {
  const zone = rawVillage as ZoneDefinition;
  const enc = zone.encounters.find((e) => e.id === 'enc_bakery_request')!;

  const okRes = evaluateSentenceBuild(enc, ['t_could', 't_two_loaves', 't_and_water', 't_please']);
  assert.equal(okRes.isCorrect, true);
  assert.equal(okRes.errorKind, 'none');

  const distractorRes = evaluateSentenceBuild(enc, ['t_could', 't_two_breads', 't_and_water', 't_please']);
  assert.equal(distractorRes.isCorrect, false);
  assert.equal(distractorRes.errorKind, 'distractor');
  assert.deepEqual(distractorRes.offendingTokenIds, ['t_two_breads']);
  assert.match(distractorRes.explanationAr, /bread/);
});

test('Sentence Builder supports natural word-order variations and detects ordering mistakes', () => {
  const zone = rawVillage as ZoneDefinition;
  const enc = zone.encounters.find((e) => e.id === 'enc_daily_routine')!;

  // Standard order
  assert.equal(
    evaluateSentenceBuild(enc, ['t_i', 't_usually', 't_practice', 't_english', 't_every_morn']).isCorrect,
    true
  );
  // Natural variation: time phrase at front
  assert.equal(
    evaluateSentenceBuild(enc, ['t_every_morn', 't_i', 't_usually', 't_practice', 't_english']).isCorrect,
    true
  );
  // Ordering mistake: practice before usually
  const badOrder = evaluateSentenceBuild(enc, ['t_i', 't_practice', 't_usually', 't_english', 't_every_morn']);
  assert.equal(badOrder.isCorrect, false);
  assert.equal(badOrder.errorKind, 'ordering');
  assert.match(badOrder.explanationAr, /usually/);
});

test('shuffleTokens is deterministic for the same seed and preserves all tokens', () => {
  const zone = rawVillage as ZoneDefinition;
  const tokens = zone.encounters[0].tokens;
  const a = shuffleTokens(tokens, 123);
  const b = shuffleTokens(tokens, 123);
  assert.deepEqual(a.map((t) => t.id), b.map((t) => t.id));
  assert.equal(a.length, tokens.length);
});

test('Spaced review records errors silently and prioritizes weak items in speed challenge queue', () => {
  const zone = rawVillage as ZoneDefinition;
  let store = {};
  store = recordReviewOutcome(store, {
    itemId: 'enc_polite_apology',
    kind: 'structure',
    zoneId: zone.id,
    labelEn: 'I am sorry',
    labelAr: 'الاعتذار',
    isCorrect: false,
    nowMs: 1000,
  });
  store = recordReviewOutcome(store, {
    itemId: 'enc_polite_apology',
    kind: 'structure',
    zoneId: zone.id,
    labelEn: 'I am sorry',
    labelAr: 'الاعتذار',
    isCorrect: false,
    nowMs: 2000,
  });
  const weak = getWeakItems(store, 3, 5000);
  assert.equal(weak[0].itemId, 'enc_polite_apology');
  assert.equal(weak[0].errorCount, 2);

  const queue = buildSpeedChallengeQueue(zone.encounters, store, 5000);
  assert.equal(queue[0].id, 'enc_polite_apology');
});

test('Save export/import roundtrip validates schema and rejects corrupt payloads', () => {
  const initial = createInitialSave('zone_01_village');
  initial.stats.xp = 140;
  const json = serializeSaveForExport(initial);
  const parsed = parseAndValidateSaveImport(json);
  assert.equal(parsed.ok, true);
  assert.equal(parsed.save?.stats.xp, 140);

  const badVersion = validateSaveData({ ...initial, schemaVersion: 99 });
  assert.equal(badVersion.ok, false);

  const badJson = parseAndValidateSaveImport('{not-json');
  assert.equal(badJson.ok, false);
});

test('Zone completion hits 80% unlock threshold and computes stars accurately', () => {
  const zone = rawVillage as ZoneDefinition;
  const prog = {
    zoneId: zone.id,
    completedEncounterIds: zone.encounters.map((e) => e.id),
    inspectedObjectIds: [],
    talkedNpcIds: [],
    bestStars: 0,
    completionRatio: 0,
    unlocked: true,
  };
  const ratio = computeZoneCompletion(zone, prog);
  assert.equal(ratio, 0.8);
  assert.equal(computeZoneStars(ratio, 0.9), 2);
});

test('Collision math keeps courtyard flat, pushes out of cylinder colliders, and clamps radius', () => {
  assert.equal(groundHeightAt(0, 0), 0);
  assert.ok(groundHeightAt(45, 45) >= 0);

  const resolved = resolveCircleCollisions(1.2, 0, 0.45, [
    { id: 'fountain', kind: 'cylinder', x: 0, z: 0, halfW: 0, halfD: 0, radius: 3.0, height: 4 },
  ]);
  assert.ok(Math.hypot(resolved.x, resolved.z) >= 3.44);

  const clamped = clampToPlayableRadius(100, 0, 36, 0.45);
  assert.ok(Math.hypot(clamped.x, clamped.z) <= 35.6);
});
