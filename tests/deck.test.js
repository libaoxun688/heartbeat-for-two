const test = require('node:test');
const assert = require('node:assert/strict');
const cards = require('../src/cards.js');
const deck = require('../src/deck.js');

test('换卡不换玩家、不消耗回合，并且已经展示的卡不会再出现', () => {
  const state = deck.freshState();
  const first = deck.draw(cards, state, [], () => 0);
  const second = deck.draw(cards, state, [], () => 0);
  assert.notEqual(first.id, second.id);
  assert.equal(state.player, 0);
  assert.equal(state.completed, 0);
  assert.deepEqual(state.seen, [first.id, second.id]);
});

test('完成回合后交给另一人，四个有效回合中每人体验两种类型', () => {
  const state = deck.freshState();
  for (let round = 0; round < 4; round += 1) {
    assert.ok(deck.draw(cards, state, [], () => 0));
    assert.equal(deck.complete(cards, state), true);
    assert.equal(state.player, (round + 1) % 2);
  }
  assert.equal(state.completed, 4);
  assert.deepEqual(state.counts, [{ truth: 1, dare: 1 }, { truth: 1, dare: 1 }]);
});

test('随机完整抽取题库不会重复，抽空时不会改变玩家或自动重置', () => {
  const state = deck.freshState();
  const selected = new Set();
  for (let index = 0; index < cards.length; index += 1) {
    const card = deck.draw(cards, state, [], () => 0.37);
    assert.ok(card);
    assert.ok(!selected.has(card.id));
    selected.add(card.id);
  }
  assert.equal(deck.draw(cards, state, [], () => 0.37), null);
  assert.equal(state.player, 0);
  assert.equal(state.seen.length, cards.length);
});

test('跨次已看编号会被排除，题库不足时正常给出空状态', () => {
  const state = deck.freshState();
  const remembered = cards.slice(0, -1).map((card) => card.id);
  assert.equal(deck.draw(cards, state, remembered, () => 0).id, cards.at(-1).id);
  assert.equal(deck.draw(cards, state, remembered, () => 0), null);
});

test('恢复会话时忽略损坏的状态和不存在的卡片', () => {
  const restored = deck.restoreState({ player: 7, completed: -1, seen: ['missing', cards[1].id, cards[1].id], currentId: cards[0].id, counts: [{ truth: -4 }, null] }, cards);
  assert.equal(restored.player, 0);
  assert.equal(restored.completed, 0);
  assert.deepEqual(restored.seen, [cards[1].id, cards[0].id]);
  assert.deepEqual(restored.counts, [{ truth: 0, dare: 0 }, { truth: 0, dare: 0 }]);
});
