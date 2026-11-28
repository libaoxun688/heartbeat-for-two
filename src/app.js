(function startApp() {
  'use strict';

  const cards = window.HeartCards;
  const deck = window.HeartDeck;
  const sessionKey = 'heartbeat-club.session.v1';
  const historyKey = 'heartbeat-club.remembered.v1';
  const byId = (id) => document.getElementById(id);
  const cardById = new Map(cards.map((card) => [card.id, card]));
  const screens = { home: byId('cover-screen'), game: byId('game-screen'), empty: byId('empty-screen') };
  const dialog = byId('info-dialog');
  const rememberSwitch = byId('remember-switch');
  const storageMessage = byId('storage-message');

  function readStorage(which, key) {
    try {
      const value = window[which].getItem(key);
      return value ? JSON.parse(value) : null;
    } catch (_) { return null; }
  }
  function writeStorage(which, key, value) {
    try { window[which].setItem(key, JSON.stringify(value)); return true; }
    catch (_) { return false; }
  }
  function removeStorage(which, key) {
    try { window[which].removeItem(key); return true; }
    catch (_) { return false; }
  }

  const savedSession = readStorage('sessionStorage', sessionKey);
  const savedHistory = readStorage('localStorage', historyKey);
  let state = deck.restoreState(savedSession && savedSession.state, cards);
  let phase = savedSession && savedSession.phase === 'game' && state.currentId ? 'game' : 'home';
  let remember = Boolean(savedHistory && savedHistory.enabled === true && Array.isArray(savedHistory.ids));
  let remembered = new Set(remember ? savedHistory.ids.filter((id) => cardById.has(id)) : []);
  let dialogTrigger = null;

  function saveSession() { writeStorage('sessionStorage', sessionKey, { phase, state }); }
  function saveHistory() {
    if (!remember) return true;
    return writeStorage('localStorage', historyKey, { enabled: true, ids: [...remembered] });
  }
  function showScreen(name) {
    phase = name;
    Object.keys(screens).forEach((key) => { screens[key].hidden = key !== name; });
    document.body.classList.toggle('is-playing', name === 'game');
    saveSession();
  }
  function renderCard() {
    const card = cardById.get(state.currentId);
    if (!card) { showScreen('empty'); return; }
    const turn = state.player === 0 ? '第一个人' : '第二个人';
    const count = String(state.completed + 1).padStart(2, '0');
    byId('turn-name').textContent = `${turn}。`;
    byId('turn-mobile').textContent = `轮到${turn}`;
    byId('round-label').textContent = `第 ${count} 回合`;
    byId('card-number').textContent = `${count} / FOR TWO`;
    byId('card-kind').textContent = card.type === 'truth' ? '真心话' : '小挑战';
    byId('card-tiny-label').textContent = card.type === 'truth' ? 'A LITTLE CONFESSION' : 'A LITTLE DARE';
    byId('card-text').textContent = card.text;
    byId('card-hint').textContent = card.type === 'truth'
      ? '不用急，慢慢说给对方听。'
      : card.touch ? '两个人都愿意，就一起完成。' : '不用急，按自己的节奏来。';
    byId('prompt-card').classList.toggle('is-dare', card.type === 'dare');
    showScreen('game');
  }
  function drawCard() {
    const picked = deck.draw(cards, state, remember ? remembered : []);
    if (!picked) { showScreen('empty'); return; }
    if (remember) {
      remembered.add(picked.id);
      if (!saveHistory()) storageMessage.textContent = '浏览器暂时无法保存记录，本局仍然可以继续。';
    }
    renderCard();
  }
  function goHome() {
    state.currentId = null;
    showScreen('home');
  }

  document.querySelectorAll('.start-button').forEach((button) => button.addEventListener('click', drawCard));
  byId('swap-card').addEventListener('click', drawCard);
  byId('next-player').addEventListener('click', () => {
    if (deck.complete(cards, state)) drawCard();
  });
  byId('back-home').addEventListener('click', goHome);
  byId('brand-home').addEventListener('click', (event) => { event.preventDefault(); goHome(); });
  byId('empty-home').addEventListener('click', goHome);
  byId('reshuffle').addEventListener('click', () => {
    state.seen = [];
    state.recentGroups = [];
    state.recentTypes = [];
    remembered.clear();
    saveHistory();
    drawCard();
  });

  function syncRememberSwitch() {
    rememberSwitch.setAttribute('aria-checked', String(remember));
  }
  function openDialog() {
    dialogTrigger = document.activeElement;
    storageMessage.textContent = '';
    syncRememberSwitch();
    if (typeof dialog.showModal === 'function') dialog.showModal();
    else dialog.setAttribute('open', '');
    byId('info-close').focus();
  }
  function closeDialog() {
    if (typeof dialog.close === 'function' && dialog.open) dialog.close();
    else dialog.removeAttribute('open');
    if (dialogTrigger && typeof dialogTrigger.focus === 'function') dialogTrigger.focus();
  }
  byId('info-open').addEventListener('click', openDialog);
  byId('info-close').addEventListener('click', closeDialog);
  dialog.addEventListener('click', (event) => { if (event.target === dialog) closeDialog(); });
  dialog.addEventListener('cancel', () => { if (dialogTrigger) dialogTrigger.focus(); });
  rememberSwitch.addEventListener('click', () => {
    if (remember) {
      remember = false;
      remembered.clear();
      removeStorage('localStorage', historyKey);
      storageMessage.textContent = '已关闭并清除跨次记录，本局仍会避开重复。';
    } else {
      remembered = new Set(state.seen);
      remember = true;
      if (!saveHistory()) {
        remember = false;
        remembered.clear();
        storageMessage.textContent = '浏览器暂时无法保存记录，本局仍然可以继续。';
      } else {
        storageMessage.textContent = '已在这台设备上记住看过的卡。';
      }
    }
    syncRememberSwitch();
  });
  byId('clear-history').addEventListener('click', () => {
    remembered.clear();
    if (remember) saveHistory();
    else removeStorage('localStorage', historyKey);
    storageMessage.textContent = '已清除跨次记录，本局仍会避开重复。';
  });

  syncRememberSwitch();
  if (phase === 'game') renderCard();
  else showScreen('home');
})();
