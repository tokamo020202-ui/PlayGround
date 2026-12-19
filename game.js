(() => {
  const STORAGE_KEY = 'little-sprout-save-v1';
  const defaults = {
    name: 'Sprout', hunger: 76, happiness: 82, energy: 70, cleanliness: 90,
    coins: 24, xp: 0, level: 1, birthDate: Date.now(), lastUpdate: Date.now(),
    lastVisit: '', streak: 1, weather: 'sunny', sound: false
  };
  const statKeys = ['hunger', 'happiness', 'energy', 'cleanliness'];
  let state = loadState();
  let toastTimer;
  let sleepTimer;
  let audioContext;

  const $ = (id) => document.getElementById(id);
  const clamp = (value) => Math.max(0, Math.min(100, Math.round(value)));
  const todayKey = () => new Date().toLocaleDateString('en-CA');

  function loadState() {
    try {
      const saved = JSON.parse(localStorage.getItem(STORAGE_KEY));
      if (!saved) return { ...defaults };
      const loaded = { ...defaults, ...saved };
      // A pet's needs fade gently while you're away, never faster than one point per minute.
      const minutesAway = Math.min(60 * 24 * 5, Math.floor((Date.now() - loaded.lastUpdate) / 60000));
      loaded.hunger = clamp(loaded.hunger - minutesAway * 1.25);
      loaded.happiness = clamp(loaded.happiness - minutesAway * 0.65);
      loaded.energy = clamp(loaded.energy - minutesAway * 0.55);
      loaded.cleanliness = clamp(loaded.cleanliness - minutesAway * 0.5);
      loaded.lastUpdate = Date.now();
      return loaded;
    } catch (_) {
      return { ...defaults };
    }
  }

  function save() {
    state.lastUpdate = Date.now();
    try { localStorage.setItem(STORAGE_KEY, JSON.stringify(state)); } catch (_) { /* Play happily without storage. */ }
  }

  function updateVisit() {
    const today = todayKey();
    if (!state.lastVisit) {
      state.lastVisit = today;
    } else if (state.lastVisit !== today) {
      const yesterday = new Date(Date.now() - 86400000).toLocaleDateString('en-CA');
      state.streak = state.lastVisit === yesterday ? state.streak + 1 : 1;
      state.lastVisit = today;
    }
    save();
  }

  function mood() {
    const weakest = Math.min(...statKeys.map((key) => state[key]));
    const average = statKeys.reduce((total, key) => total + state[key], 0) / statKeys.length;
    if (weakest < 20) return { label: 'Needs a little love', emoji: '🥺', text: 'Can you help me out?', color: '#c27b76' };
    if (weakest < 38) return { label: 'A little droopy', emoji: '☁', text: 'A little care would be nice', color: '#be9271' };
    if (average > 78) return { label: 'Feeling peachy', emoji: '♡', text: 'You’re my favorite!', color: '#718a76' };
    if (average > 55) return { label: 'Doing just fine', emoji: '✿', text: 'Happy to hang out!', color: '#879278' };
    return { label: 'Could use a pick-me-up', emoji: '♡', text: 'Let’s have a nice day', color: '#b18b6e' };
  }

  function render() {
    state.name = (state.name || 'Sprout').trim().slice(0, 14) || 'Sprout';
    $('pet-name').textContent = state.name;
    $('heading-name').textContent = state.name;
    $('coin-count').textContent = state.coins;
    $('level-value').textContent = state.level;
    $('streak-count').textContent = state.streak;
    $('age-label').textContent = `day ${Math.max(1, Math.floor((Date.now() - state.birthDate) / 86400000) + 1)}`;
    $('xp-fill').style.width = `${Math.min(100, (state.xp / 100) * 100)}%`;
    $('weather-label').textContent = state.weather === 'sunny' ? 'Sunny' : 'Rainy';
    $('room-scene').classList.toggle('is-rainy', state.weather === 'rainy');

    const date = new Date();
    $('today-label').textContent = date.toLocaleDateString(undefined, { weekday: 'long', month: 'long', day: 'numeric' });
    const currentMood = mood();
    $('mood-label').textContent = currentMood.label;
    $('mood-label').style.color = currentMood.color;
    $('bubble-emoji').textContent = currentMood.emoji;
    $('bubble-text').textContent = currentMood.text;
    $('care-tip').textContent = getTip();

    const statCopy = {
      hunger: ['Full tummy', 'hunger'], happiness: ['Happiness', 'happiness'],
      energy: ['Energy', 'energy'], cleanliness: ['Freshness', 'cleanliness']
    };
    for (const [key, [, id]] of Object.entries(statCopy)) {
      const value = state[key];
      $(`${id}-value`).textContent = `${value}%`;
      $(`${id}-fill`).style.width = `${value}%`;
      $(`${id}-fill`).classList.toggle('low', value < 25);
      $(`${id}-face`).textContent = value > 65 ? '☺' : value > 32 ? '◡' : '﹏';
    }
    document.title = `${state.name} — Little Sprout`;
    $('sound-icon').textContent = state.sound ? '♫' : '♪';
    $('sound-toggle').setAttribute('aria-label', state.sound ? 'Turn sound off' : 'Turn sound on');
  }

  function getTip() {
    const lowest = statKeys.reduce((a, b) => state[a] <= state[b] ? a : b);
    if (lowest === 'hunger' && state.hunger < 65) return `${state.name} has a rumble in that tiny tummy.`;
    if (lowest === 'happiness' && state.happiness < 65) return `A little playtime is the best way to make ${state.name}’s day.`;
    if (lowest === 'energy' && state.energy < 65) return `${state.name} could use a cozy little rest.`;
    if (lowest === 'cleanliness' && state.cleanliness < 65) return `A warm bubbly wash will have ${state.name} sparkling.`;
    return `${state.name} loves when you stop by. Keep being wonderful.`;
  }

  function showToast(message) {
    const toast = $('toast');
    toast.textContent = message;
    toast.classList.add('show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => toast.classList.remove('show'), 2400);
  }

  function chime(kind = 'care') {
    if (!state.sound) return;
    try {
      audioContext ||= new (window.AudioContext || window.webkitAudioContext)();
      const notes = kind === 'level' ? [523, 659, 784] : [587, 740];
      notes.forEach((frequency, index) => {
        const oscillator = audioContext.createOscillator();
        const gain = audioContext.createGain();
        const start = audioContext.currentTime + index * 0.09;
        oscillator.type = 'sine'; oscillator.frequency.value = frequency;
        gain.gain.setValueAtTime(0.0001, start);
        gain.gain.exponentialRampToValueAtTime(0.055, start + 0.025);
        gain.gain.exponentialRampToValueAtTime(0.0001, start + 0.22);
        oscillator.connect(gain); gain.connect(audioContext.destination);
        oscillator.start(start); oscillator.stop(start + 0.24);
      });
    } catch (_) { /* Audio is an optional treat. */ }
  }

  function floatHearts() {
    const layer = $('floating-hearts');
    layer.replaceChildren();
    for (let i = 0; i < 6; i++) {
      const heart = document.createElement('span');
      heart.textContent = i % 3 === 0 ? '✦' : '♥';
      heart.style.setProperty('--drift', `${Math.round((Math.random() - 0.5) * 92)}px`);
      heart.style.animationDelay = `${i * 0.11}s`;
      layer.append(heart);
    }
    setTimeout(() => layer.replaceChildren(), 1800);
  }

  function animatePet(action) {
    const pet = $('pet-wrap');
    pet.classList.remove('is-playing', 'is-eating', 'is-washing', 'is-loved');
    // Restart the animation even when the same care action is picked twice.
    void pet.offsetWidth;
    if (action === 'feed') pet.classList.add('is-eating');
    if (action === 'play') pet.classList.add('is-playing');
    if (action === 'clean') pet.classList.add('is-washing');
    if (action === 'nap') {
      $('room-scene').classList.add('is-sleeping');
      clearTimeout(sleepTimer);
      sleepTimer = setTimeout(() => $('room-scene').classList.remove('is-sleeping'), 4400);
    }
    if (action === 'feed' || action === 'play' || action === 'clean') {
      pet.classList.add('is-loved');
      setTimeout(() => pet.classList.remove('is-loved'), 1400);
    }
    floatHearts();
  }

  const actions = {
    feed: {
      unavailable: () => state.hunger >= 98,
      no: 'That little tummy is already full!',
      apply: () => { state.hunger = clamp(state.hunger + 22); state.happiness = clamp(state.happiness + 5); return `${state.name} loved that berry snack!`; }
    },
    play: {
      unavailable: () => state.energy < 14,
      no: 'Your pal is too sleepy to play. Try a nap first!',
      apply: () => { state.happiness = clamp(state.happiness + 20); state.energy = clamp(state.energy - 14); state.hunger = clamp(state.hunger - 6); state.cleanliness = clamp(state.cleanliness - 5); return `${state.name} had a wonderful time!`; }
    },
    clean: {
      unavailable: () => state.cleanliness >= 98,
      no: 'Your pal is already fresh as a daisy!',
      apply: () => { state.cleanliness = clamp(state.cleanliness + 28); state.happiness = clamp(state.happiness + 4); return `${state.name} is sparkling clean!`; }
    },
    nap: {
      unavailable: () => state.energy >= 96,
      no: 'Your pal is already full of energy!',
      apply: () => { state.energy = clamp(state.energy + 34); state.hunger = clamp(state.hunger - 5); return `${state.name} had the coziest little nap.`; }
    }
  };

  function care(action) {
    const choice = actions[action];
    if (!choice) return;
    if (choice.unavailable()) { showToast(choice.no); return; }
    const levelBefore = state.level;
    const message = choice.apply();
    state.coins += 3;
    state.xp += 18;
    if (state.xp >= 100) {
      state.xp -= 100;
      state.level += 1;
      state.coins += 12;
    }
    save(); render(); animatePet(action); chime(state.level > levelBefore ? 'level' : 'care');
    showToast(state.level > levelBefore ? `Level up! ${state.name} is growing up so lovely.` : `${message}  +3 little coins`);
  }

  document.querySelectorAll('[data-action]').forEach((button) => {
    button.addEventListener('click', () => care(button.dataset.action));
  });

  $('pet-wrap').addEventListener('click', () => {
    $('pet-wrap').classList.add('is-loved');
    floatHearts(); chime();
    setTimeout(() => $('pet-wrap').classList.remove('is-loved'), 1200);
    showToast(`${state.name} loves your little pats!`);
  });

  $('room-button').addEventListener('click', () => {
    state.weather = state.weather === 'sunny' ? 'rainy' : 'sunny';
    save(); render();
    showToast(state.weather === 'sunny' ? 'The sun is peeking out!' : 'A cozy little rain shower rolled in.');
  });

  const backdrop = $('modal-backdrop');
  function openRename() {
    $('name-input').value = state.name;
    backdrop.hidden = false;
    setTimeout(() => { $('name-input').focus(); $('name-input').select(); }, 20);
  }
  function closeRename() { backdrop.hidden = true; $('rename-button').focus(); }
  $('rename-button').addEventListener('click', openRename);
  $('modal-close').addEventListener('click', closeRename);
  backdrop.addEventListener('click', (event) => { if (event.target === backdrop) closeRename(); });
  document.addEventListener('keydown', (event) => { if (event.key === 'Escape' && !backdrop.hidden) closeRename(); });
  $('rename-form').addEventListener('submit', (event) => {
    event.preventDefault();
    const name = $('name-input').value.trim().slice(0, 14);
    if (!name) return;
    state.name = name;
    save(); render(); closeRename();
    showToast(`Hello, ${state.name}! What a lovely name.`);
  });

  $('sound-toggle').addEventListener('click', () => {
    state.sound = !state.sound;
    save(); render();
    if (state.sound) { chime(); showToast('Little sounds are on ♫'); }
    else showToast('Little sounds are off');
  });

  $('reset-button').addEventListener('click', () => {
    if (!window.confirm('Start a new little adventure? This will reset your pet and progress.')) return;
    state = { ...defaults, birthDate: Date.now(), lastUpdate: Date.now(), lastVisit: todayKey() };
    clearTimeout(sleepTimer);
    $('room-scene').classList.remove('is-sleeping');
    save(); render(); showToast('A fresh new adventure begins!');
  });

  updateVisit();
  render();
  // Needs gently drift over time while the game is open too.
  setInterval(() => {
    state.hunger = clamp(state.hunger - 1.2);
    state.happiness = clamp(state.happiness - 0.55);
    state.energy = clamp(state.energy - 0.45);
    state.cleanliness = clamp(state.cleanliness - 0.35);
    save(); render();
  }, 60000);
})();
