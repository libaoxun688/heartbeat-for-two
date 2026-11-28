(function attachDeck(root, factory) {
  'use strict';
  const api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.HeartDeck = api;
})(typeof globalThis === 'object' ? globalThis : window, function makeDeck() {
  'use strict';

  function freshState() {
    return {
      player: 0,
      completed: 0,
      currentId: null,
      seen: [],
      recentGroups: [],
      recentTypes: [],
      counts: [{ truth: 0, dare: 0 }, { truth: 0, dare: 0 }],
    };
  }

  function restoreState(saved, cards) {
    const state = freshState();
    if (!saved || typeof saved !== 'object') return state;
    const validIds = new Set(cards.map((card) => card.id));
    state.player = saved.player === 1 ? 1 : 0;
    state.completed = Number.isSafeInteger(saved.completed) && saved.completed >= 0 ? saved.completed : 0;
    state.seen = Array.isArray(saved.seen) ? [...new Set(saved.seen.filter((id) => validIds.has(id)))] : [];
    state.currentId = validIds.has(saved.currentId) ? saved.currentId : null;
    if (state.currentId && !state.seen.includes(state.currentId)) state.seen.push(state.currentId);
    state.recentGroups = Array.isArray(saved.recentGroups) ? saved.recentGroups.filter((x) => typeof x === 'string').slice(-2) : [];
    state.recentTypes = Array.isArray(saved.recentTypes) ? saved.recentTypes.filter((x) => x === 'truth' || x === 'dare').slice(-2) : [];
    if (Array.isArray(saved.counts)) {
      state.counts = state.counts.map((_, index) => {
        const count = saved.counts[index] || {};
        return {
          truth: Number.isSafeInteger(count.truth) && count.truth >= 0 ? count.truth : 0,
          dare: Number.isSafeInteger(count.dare) && count.dare >= 0 ? count.dare : 0,
        };
      });
    }
    return state;
  }

  function draw(cards, state, remembered, random) {
    const rand = typeof random === 'function' ? random : Math.random;
    const excluded = new Set([...state.seen, ...(remembered || [])]);
    let pool = cards.filter((card) => !excluded.has(card.id));
    if (!pool.length) {
      state.currentId = null;
      return null;
    }

    // Balance completed turns for each player; a skipped card can still change type.
    const own = state.counts[state.player];
    const preferred = own.truth > own.dare ? 'dare' : own.dare > own.truth ? 'truth' : null;
    const lastTypes = state.recentTypes;
    const alternate = lastTypes.length === 2 && lastTypes[0] === lastTypes[1]
      ? (lastTypes[0] === 'truth' ? 'dare' : 'truth') : null;
    for (const type of [preferred, alternate]) {
      if (!type) continue;
      const filtered = pool.filter((card) => card.type === type);
      if (filtered.length) { pool = filtered; break; }
    }

    const differentGroup = pool.filter((card) => !state.recentGroups.includes(card.group));
    if (differentGroup.length) pool = differentGroup;
    const picked = pool[Math.min(pool.length - 1, Math.floor(Math.max(0, rand()) * pool.length))];
    state.currentId = picked.id;
    state.seen.push(picked.id);
    state.recentGroups = [...state.recentGroups, picked.group].slice(-2);
    state.recentTypes = [...state.recentTypes, picked.type].slice(-2);
    return picked;
  }

  function complete(cards, state) {
    const current = cards.find((card) => card.id === state.currentId);
    if (!current) return false;
    state.counts[state.player][current.type] += 1;
    state.completed += 1;
    state.player = state.player === 0 ? 1 : 0;
    state.currentId = null;
    return true;
  }

  return { freshState, restoreState, draw, complete };
});
