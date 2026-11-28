const cards = require('../src/cards.js');

function grams(text) {
  const cleaned = text.replace(/[\s，。！？、：“”‘’；：,.!?]/gu, '');
  return new Set(Array.from({ length: Math.max(0, cleaned.length - 1) }, (_, i) => cleaned.slice(i, i + 2)));
}
function similarity(a, b) {
  let common = 0;
  for (const gram of a) if (b.has(gram)) common += 1;
  return (2 * common) / (a.size + b.size);
}
const indexed = cards.map((card) => ({ ...card, grams: grams(card.text) }));
const pairs = [];
for (let i = 0; i < indexed.length; i += 1) {
  for (let j = i + 1; j < indexed.length; j += 1) {
    const score = similarity(indexed[i].grams, indexed[j].grams);
    if (score >= 0.6) pairs.push({ score, a: indexed[i].text, b: indexed[j].text });
  }
}
pairs.sort((a, b) => b.score - a.score);
console.log(`发现 ${pairs.length} 组字面相似的候选题目（需人工判断）：`);
for (const pair of pairs) console.log(`${pair.score.toFixed(2)}  ${pair.a} / ${pair.b}`);
