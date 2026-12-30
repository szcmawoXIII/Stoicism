import { inventory, playerCondition } from './inventory.js';

const hud = document.createElement('div');
hud.id = 'health-hud';

hud.innerHTML = `
  <button class="health-summary" id="health-open"
    aria-label="Состояние здоровья" aria-expanded="false">
    <svg viewBox="0 0 100 190" class="human">
      <g stroke="#aaa" stroke-width="2" stroke-linejoin="round">
        <path data-part="head" d="M38 15 C38 5 62 5 62 15 C62 28 58 34 50 34 C42 34 38 28 38 15Z"/>
        <path data-part="torso" d="M39 38 L61 38 L68 91 L32 91Z"/>
        <path data-part="leftArm" d="M34 40 L23 45 L13 91 L22 94 L39 57Z"/>
        <path data-part="rightArm" d="M66 40 L77 45 L87 91 L78 94 L61 57Z"/>
        <path data-part="leftLeg" d="M34 94 L50 94 L49 148 L41 183 L27 183 L30 145Z"/>\n        <path data-part="rightLeg" d="M50 94 L66 94 L70 145 L73 183 L59 183 L51 148Z"/>
      </g>
      <g class="health-part-bandage" data-bandage-indicator="torso"><text x="50" y="69">🩹</text></g>
      <g class="health-part-bandage" data-bandage-indicator="leftArm"><text x="17" y="76">🩹</text></g>
      <g class="health-part-bandage" data-bandage-indicator="rightArm"><text x="83" y="76">🩹</text></g>
      <g class="health-part-bandage" data-bandage-indicator="leftLeg"><text x="36" y="145">🩹</text></g>
      <g class="health-part-bandage" data-bandage-indicator="rightLeg"><text x="64" y="145">🩹</text></g>
      <path d="M50 35V91" stroke="#777" stroke-width="1.2"/>
    </svg>
  </button>

  <div class="vitals" id="vitals">
    <div class="vital" title="Голод">
      <span class="vital-icon">♨</span>
      <div class="vital-track">
        <div class="vital-fill hunger-fill" id="hunger-fill"></div>
      </div>
    </div>
    <div class="vital" title="Выносливость">
      <span class="vital-icon">ϟ</span>
      <div class="vital-track">
        <div class="vital-fill stamina-fill" id="stamina-fill"></div>
      </div>
    </div>
  </div>

  <div class="health-panel" id="health-panel" hidden>
    <div class="health-panel-head">
      <span>СОСТОЯНИЕ ОРГАНИЗМА</span>
      <button id="health-close" aria-label="Закрыть">×</button>
    </div>
    <div id="bandage-prompt"></div>
    <div class="character-status-columns">
      <section class="character-status-health">
        <div class="character-status-section-title">СОСТОЯНИЕ ЧАСТЕЙ ТЕЛА</div>
        <div id="health-list"></div>
      </section>
      <section class="character-status-development">
        <div class="character-status-section-title">ОСНОВНЫЕ ХАРАКТЕРИСТИКИ</div>
        <div class="core-skills-row" aria-label="Основные характеристики">
          <span class="core-skill" title="Сила">СИЛ <strong>1</strong></span>
          <span class="core-skill" title="Ловкость">ЛОВ <strong>1</strong></span>
          <span class="core-skill" title="Интеллект">ИНТ <strong>1</strong></span>
          <span class="core-skill" title="Выносливость">ВЫН <strong>1</strong></span>
          <span class="core-skill" title="Харизма">ХАР <strong>1</strong></span>
        </div>
        <div class="character-status-section-title skills-title">НАВЫКИ</div>
        <div class="character-skills-list" aria-label="Профессиональные навыки">
          <div class="character-skill">Владение оружием</div>
          <div class="character-skill">Горное дело</div>
          <div class="character-skill">Кузнечное дело</div>
          <div class="character-skill">Фермерство</div>
          <div class="character-skill">Кулинария</div>
          <div class="character-skill">Врачевание</div>
          <div class="character-skill">Кожевничество</div>
          <div class="character-skill">Рыболовство</div>
          <div class="character-skill">Травничество</div>
        </div>
      </section>
    </div>
  </div>
`;

document.body.appendChild(hud);

const state = {
  head: 100,
  torso: 100,
  leftArm: 100,
  rightArm: 100,
  leftLeg: 100,
  rightLeg: 100,
  consciousness: 100,
  blood: 100
};

const vitals = {
  hunger: 100,
  stamina: 100
};

const parts = [
  { key: 'head', name: 'Голова' },
  { key: 'torso', name: 'Тело', treatment: 'torso' },
  { key: 'leftArm', name: 'Левая рука', treatment: 'leftArm' },
  { key: 'rightArm', name: 'Правая рука', treatment: 'rightArm' },
  { key: 'leftLeg', name: 'Левая нога', treatment: 'leftLeg' },
  { key: 'rightLeg', name: 'Правая нога', treatment: 'rightLeg' },
  { key: 'consciousness', name: 'Сознание' },
  { key: 'blood', name: 'Кровь' }
];

const bandages = {
  torso: [],
  leftArm: [],
  rightArm: [],
  leftLeg: [],
  rightLeg: []
};

const details = document.getElementById('health-list');
const panel = document.getElementById('health-panel');
const openButton = document.getElementById('health-open');
const prompt = document.getElementById('bandage-prompt');

let selectionMode = false;
let pendingApplication = null;

function colorFor(value) {
  if (value === 0) return '#777';
  if (value <= 30) return '#b7443e';
  if (value < 100) return '#c4a33e';
  return '#398b50';
}

function statusFor(value) {
  if (value === 0) return 'Критическое состояние';
  if (value <= 30) return 'Тяжёлое состояние';
  if (value < 100) return 'Повреждение';
  return 'Норма';
}

function canonicalValue(key) {
  return state[key] ?? 100;
}

function canBandage(key) {
  if (!key || inventory.count('bandage') < 1) return false;

  const value = canonicalValue(key);
  if (value >= 100) return false;

  const zones = bandages[key];
  const lastEnd = zones.reduce(
    (max, zone) => Math.max(max, zone.end), value
  );

  return lastEnd < 100;
}

function render() {
  prompt.textContent = selectionMode
    ? 'Выбери часть тела для применения бинта'
    : '';

  details.innerHTML = parts.map(part => {
    const value = state[part.key];
    const key = part.treatment;
    const zones = key ? bandages[key] : [];

    const zoneMarkup = zones.map(zone => `
      <div class="health-bandage-zone"
        style="left:${zone.start}%;width:${zone.end - zone.start}%">
        <div class="health-bandage-progress"
          style="width:${zone.ticks / zone.maxTicks * 100}%"></div>
      </div>
    `).join('');

    const applying = pendingApplication?.key === key;
    const canApply = key && canBandage(key) && !pendingApplication;

    let buttonMarkup = '';

    if (key && (canApply || applying)) {
      buttonMarkup = `
        <button class="health-bandage-button"
          aria-label="Применить бинт: ${part.name}" title="Применить бинт"
          data-apply-part="${key}" ${applying ? 'disabled' : ''}>
          ${applying ? '…' : '🩹'}
        </button>
      `;
    }

    return `
      <div class="health-row">
        <div class="health-row-top">
          <span class="health-row-name"><span>${part.name}</span>${buttonMarkup}</span>
          <strong style="color:${colorFor(value)}">${value}%</strong>
        </div>
        <div class="health-bar">
          <div class="health-fill"
            style="width:${value}%;background:${colorFor(value)}"></div>
          ${zoneMarkup}
        </div>
        <div class="health-detail">${statusFor(value)}</div>
      </div>
    `;
  }).join('');

  document.querySelectorAll('[data-part]').forEach(element => {
    element.style.fill = colorFor(state[element.dataset.part]);
  });
  document.querySelectorAll('[data-bandage-indicator]').forEach(element => {
    const key = element.dataset.bandageIndicator;
    // Показываем бинт всё время активного лечения, даже после его расходования.
    element.style.display = state[key] < 100 && bandages[key]?.length > 0 ? '' : 'none';
  });

  document.getElementById('hunger-fill').style.height = '100%';
  document.getElementById('hunger-fill').style.width = `${vitals.hunger}%`;
  document.getElementById('stamina-fill').style.height = '100%';
  document.getElementById('stamina-fill').style.width = `${vitals.stamina}%`;

  details.querySelectorAll('[data-apply-part]').forEach(button => {
    button.addEventListener('click', () => {
      if (!selectionMode) selectionMode = true;
      startBandageApplication(button.dataset.applyPart);
    });
  });
}

function notifyCharacterChanged() {
  window.dispatchEvent(new Event('stoicism-character-change'));
}

function setValue(key, value) {
  if (!(key in state)) return;
  const number = Number(value);
  if (!Number.isFinite(number)) return;

  state[key] = Math.max(0, Math.min(100, Math.round(number)));

  if (key === 'leftArm' || key === 'rightArm') {
    playerCondition.hands = Math.min(state.leftArm, state.rightArm);
  } else if (key === 'leftLeg' || key === 'rightLeg') {
    playerCondition.legs = Math.min(state.leftLeg, state.rightLeg);
  } else if (key === 'torso') {
    playerCondition.body = state.torso;
  }

  render();
  notifyCharacterChanged();
}

function setVital(key, value) {
  if (!(key in vitals)) return;
  const number = Number(value);
  if (!Number.isFinite(number)) return;
  vitals[key] = Math.max(0, Math.min(100, Math.round(number)));
  render();
}

function cancelBandageApplication() {
  if (pendingApplication) {
    window.StoicismTasks?.cancel();
    if (pendingApplication) pendingApplication = null;
  }

  selectionMode = false;
  render();
}

function startBandageApplication(key) {
  if (pendingApplication || !selectionMode || !canBandage(key)) {
    render();
    return;
  }

  selectionMode = false;
  pendingApplication = { key };

  const started = window.StoicismTasks?.start(
    'Применение бинта',
    2000,
    () => {
      pendingApplication = null;

      if (!inventory.removeMany({ bandage: 1 })) {
        render();
        return;
      }

      const value = canonicalValue(key);
      const lastEnd = bandages[key].reduce(
        (max, zone) => Math.max(max, zone.end), value
      );

      if (lastEnd >= 100) {
        inventory.addMany({ bandage: 1 });
        render();
        return;
      }

      const maxTicks = Math.min(5, 100 - lastEnd);

      bandages[key].push({
        start: lastEnd,
        end: lastEnd + maxTicks,
        ticks: 0,
        maxTicks,
        nextTickAt: Date.now() + 30000
      });

      render();
      notifyCharacterChanged();
    },
    () => {
      pendingApplication = null;
      render();
    }
  );

  if (!started) pendingApplication = null;
  render();
}

function beginBandageSelection() {
  if (inventory.count('bandage') < 1) return;

  selectionMode = true;
  panel.hidden = false;
  openButton.setAttribute('aria-expanded', 'true');
  render();
}

window.StoicismHealth = {
  getState: () => ({ ...state }),
  set: setValue,

  beginBandageSelection,

  closePanel() {
    panel.hidden = true;
    openButton.setAttribute('aria-expanded', 'false');
    openButton.classList.remove('active');
  },

  setBodyCondition(values) {
    if (!values) return;

    playerCondition.hands = Math.max(0, Math.min(100, Number(values.hands) || 0));
    playerCondition.legs = Math.max(0, Math.min(100, Number(values.legs) || 0));
    playerCondition.body = Math.max(0, Math.min(100, Number(values.body) || 0));

    state.leftArm = playerCondition.hands;
    state.rightArm = playerCondition.hands;
    state.leftLeg = playerCondition.legs;
    state.rightLeg = playerCondition.legs;
    state.torso = playerCondition.body;

    render();
    notifyCharacterChanged();
  },

  damagePart(key, amount) {
    if (!['torso', 'leftArm', 'rightArm', 'leftLeg', 'rightLeg'].includes(key)) return;
    const damage = Math.max(0, Number(amount) || 0);
    setValue(key, canonicalValue(key) - damage);
  },

  setMany(values) {
    for (const [key, value] of Object.entries(values)) setValue(key, value);
  },
  getPersistedState: () => ({ health: {...state}, bandages: JSON.parse(JSON.stringify(bandages)) }),
  loadPersistedState(data) {
    if (!data) return;
    if (data.health) for (const key of Object.keys(state)) {
      const value = Number(data.health[key]);
      if (Number.isFinite(value)) state[key] = Math.max(0,Math.min(100,Math.round(value)));
    }
    if (data.bandages) for (const key of Object.keys(bandages)) {
      if (Array.isArray(data.bandages[key])) bandages[key] = data.bandages[key].filter(z => z && Number.isFinite(z.start) && Number.isFinite(z.end)).map(z => ({...z}));
    }
    playerCondition.hands = Math.min(state.leftArm,state.rightArm);
    playerCondition.legs = Math.min(state.leftLeg,state.rightLeg);
    playerCondition.body = state.torso;
    render();
  }
};

window.StoicismVitals = {
  getState: () => ({ ...vitals }),
  set: setVital,
  setMany(values) {
    for (const [key, value] of Object.entries(values)) {
      setVital(key, value);
    }
  }
};

openButton.addEventListener('click', () => {
  panel.hidden = !panel.hidden;
  openButton.setAttribute('aria-expanded', String(!panel.hidden));
  openButton.classList.toggle('active', !panel.hidden);

  if (panel.hidden && selectionMode) cancelBandageApplication();
});

document.getElementById('health-close').addEventListener('click', () => {
  panel.hidden = true;
  openButton.setAttribute('aria-expanded', 'false');
  openButton.classList.remove('active');
  if (selectionMode) cancelBandageApplication();
});

window.addEventListener('stoicism-map-click', () => {
  panel.hidden = true;
  openButton.setAttribute('aria-expanded', 'false');
  if (selectionMode) cancelBandageApplication();
});

// Каждый бинт лечит свою часть тела независимо от остальных.
setInterval(() => {
  const now = Date.now();
  let changed = false;

  for (const key of Object.keys(bandages)) {
    for (const zone of [...bandages[key]]) {
      if (zone.ticks >= zone.maxTicks || now < zone.nextTickAt) continue;

      zone.ticks++;
      zone.nextTickAt += 30000;

      const nextValue = Math.min(100, canonicalValue(key) + 1);
      state[key] = nextValue;

      if (key === 'leftArm' || key === 'rightArm') {
        playerCondition.hands = Math.min(state.leftArm, state.rightArm);
      } else if (key === 'leftLeg' || key === 'rightLeg') {
        playerCondition.legs = Math.min(state.leftLeg, state.rightLeg);
      } else {
        playerCondition.body = state.torso;
      }

      changed = true;

      if (zone.ticks >= zone.maxTicks) {
        bandages[key] = bandages[key].filter(item => item !== zone);
      }
    }
  }

  if (changed) { render(); notifyCharacterChanged(); }
}, 250);

render();
