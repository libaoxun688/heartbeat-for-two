const test = require('node:test');
const assert = require('node:assert/strict');
const cards = require('../src/cards.js');

test('首版题库数量、题型和亲密挑战数量符合约定', () => {
  assert.equal(cards.length, 500);
  assert.equal(cards.filter((card) => card.type === 'truth').length, 250);
  assert.equal(cards.filter((card) => card.type === 'dare').length, 250);
  assert.equal(cards.filter((card) => card.type === 'dare' && card.touch).length, 90);
});

test('每张卡有唯一稳定编号，文字完整且没有精确重复', () => {
  const ids = new Set();
  const texts = new Set();
  for (const card of cards) {
    assert.match(card.id, /^[td]-[a-z0-9]+$/);
    assert.ok(!ids.has(card.id), `重复编号：${card.id}`);
    ids.add(card.id);
    assert.ok(['truth', 'dare'].includes(card.type));
    assert.equal(typeof card.group, 'string');
    assert.equal(typeof card.touch, 'boolean');
    assert.ok(card.text.length >= 9 && card.text.length <= 65, `文字长度异常：${card.text}`);
    const normalized = card.text.replace(/[\s，。！？、：“”‘’；：,.!?]/gu, '');
    assert.ok(!texts.has(normalized), `重复题目：${card.text}`);
    texts.add(normalized);
  }
});

test('亲吻与明显肢体挑战均标注为接触内容', () => {
  const requiresTouch = /亲吻|轻吻|亲一下|脸颊吻|额头吻|拥抱|抱住|牵手|牵起|牵着|握住对方|勾住对方|对方手背|对方掌心|对方肩膀/;
  for (const card of cards.filter((entry) => entry.type === 'dare')) {
    if (requiresTouch.test(card.text)) assert.equal(card.touch, true, `缺少接触标记：${card.text}`);
  }
});

test('题目不要求消费、向第三人发送内容或索取私人凭据', () => {
  const disallowed = /转账|支付|花钱购买|饮酒|喝酒|密码|翻看.*手机|发送给陌生人|发到朋友圈|公开发布|拍下.*照片/;
  for (const card of cards) assert.doesNotMatch(card.text, disallowed);
});
