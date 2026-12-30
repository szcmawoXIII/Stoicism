import {inventory, itemNames, itemIcons, itemDescriptions, equipment} from './inventory.js';

let currentSection = 'character';
let inventoryContextMenu = null;

function closeInventoryContextMenu() {
  inventoryContextMenu?.remove();
  inventoryContextMenu = null;
}

document.addEventListener('pointerdown', event => {
  if (!inventoryContextMenu) return;
  if (inventoryContextMenu.contains(event.target) || event.target.closest('.inventory-inspect-button')) return;
  closeInventoryContextMenu();
}, true);


const menu = document.createElement('div');
menu.id = 'game-menu';

menu.innerHTML = `
  <button class="hotbar-button" data-section="character" aria-label="Персонаж" title="Персонаж">♙</button>
  <button class="hotbar-button" data-section="inventory" aria-label="Инвентарь" title="Инвентарь">▤</button>
  <button class="hotbar-button" data-section="craft" aria-label="Крафт" title="Крафт">⚒</button>
  <button class="hotbar-button" id="hotbar-attack" aria-label="Ударить" title="Ударить">👊</button>
  <button class="hotbar-button" id="hotbar-interact" aria-label="Взаимодействие" title="Взаимодействие">🤝</button>
  <button class="hotbar-button" data-section="settings" aria-label="Настройки" title="Настройки">⚙</button>
`;

const panel = document.createElement('div');
panel.className = 'menu-panel';
panel.hidden = true;

panel.innerHTML = `
  <div class="menu-panel-head">
    <div class="menu-panel-heading">
      <span id="menu-panel-title"></span>
      <span id="inventory-count" hidden>0 / 10</span>
    </div>
    <div class="menu-panel-controls">
      <button class="menu-panel-close" id="menu-panel-close">×</button>
    </div>
  </div>
  <div class="menu-panel-content" id="menu-panel-content"></div>
`;

const healthButton = document.getElementById('health-open');
if (healthButton) {
  menu.prepend(healthButton);
  healthButton.addEventListener('click', () => {
    // health-hud.js handles its own toggle first; then close any other panel.
    if (!document.getElementById('health-panel')?.hidden) {
      panel.hidden = true;
      menu.classList.remove('open');
      toggle.setAttribute('aria-expanded', 'false');
      document.querySelectorAll('.equipment-popover').forEach(el => el.remove());
    }
  });
}
const vitalsBar = document.getElementById('vitals');
if (vitalsBar) menu.append(vitalsBar);
document.body.append(menu, panel);

const toggle = menu;
const content = document.getElementById('menu-panel-content');
const count = document.getElementById('inventory-count');

const equipmentSlots = [
  'Спина', 'Голова', 'Шея',
  'Правая рука', 'Тело', 'Левая рука',
  'Кольцо 1', 'Ноги', 'Кольцо 2'
];

function renderCharacter(tab = 'equipment') {
  document.querySelectorAll('.equipment-popover').forEach(el => el.remove());
  content.innerHTML = `
    <div class="character-tabs">
      <button class="character-tab ${tab === 'equipment' ? 'active' : ''}"
        data-tab="equipment">Снаряжение</button>
      <button class="character-tab ${tab === 'effects' ? 'active' : ''}"
        data-tab="effects">Эффекты</button>
    </div>
    <div id="character-body"></div>
  `;

  const body = document.getElementById('character-body');

  if (tab === 'equipment') {
    const equippedCount = Object.values(equipment).filter(Boolean).length;
    const activeSlots = [
      { name: 'Спина', hand: 'back', symbol: '▱' },
      { name: 'Правая рука', hand: 'rightHand', symbol: '⚔' },
      { name: 'Левая рука', hand: 'leftHand', symbol: '◈' }
    ];
    const reservedSlots = [
      { name: 'Голова', symbol: '♙' }, { name: 'Шея', symbol: '◇' },
      { name: 'Тело', symbol: '▤' }, { name: 'Кольцо I', symbol: '○' },
      { name: 'Ноги', symbol: '⋀' }, { name: 'Кольцо II', symbol: '○' }
    ];
    body.innerHTML = `
      <section class="loadout-banner">
        <div class="loadout-banner-emblem">⚒</div>
        <div class="loadout-banner-text">
          <span>СНАРЯЖЕНИЕ ПЕРСОНАЖА</span>
          <small>Экипировка и защитное оснащение</small>
        </div>
        <div class="loadout-counter"><strong>${equippedCount}</strong><span>/ 3</span><small>ЗАНЯТО</small></div>
      </section>
      <div class="loadout-section-heading"><span>АКТИВНЫЕ СЛОТЫ</span><i></i></div>
      <div class="loadout-active-grid">
        ${activeSlots.map(slot => {
          const item = equipment[slot.hand];
          return `
            <button type="button" class="loadout-slot ${item ? 'has-item' : 'is-empty'}"
              data-hand="${slot.hand}" aria-label="${slot.name}: ${item ? itemNames[item] : 'пусто'}">
              <span class="loadout-slot-state">${item ? 'ЭКИПИРОВАНО' : 'СВОБОДНО'}</span>
              <span class="loadout-slot-art">${item ? itemIcons[item] : slot.symbol}</span>
              <strong>${slot.name}</strong>
              <small>${item ? itemNames[item] : 'Выбрать предмет'}</small>
              <span class="loadout-slot-corner">✦</span>
            </button>
          `;
        }).join('')}
      </div>
      <div class="loadout-section-heading reserve-heading"><span>ЗАЩИТА И АКСЕССУАРЫ</span><i></i></div>
      <div class="loadout-reserve-grid">
        ${reservedSlots.map(slot => `
          <div class="loadout-reserve-slot">
            <span class="loadout-reserve-art">${slot.symbol}</span>
            <span>${slot.name}</span>
            <small>НЕДОСТУПНО</small>
          </div>
        `).join('')}
      </div>
      <div class="loadout-hint"><span>ⓘ</span> Выбери активный слот, чтобы надеть или снять предмет.</div>
    `;

    body.querySelectorAll('[data-hand]').forEach(slot => {
      slot.addEventListener('click', () => {
        const hand = slot.dataset.hand;
        const current = equipment[hand];

        document.querySelectorAll('.equipment-popover').forEach(el => el.remove());

        const popover = document.createElement('div');
        popover.className = 'equipment-popover';

        if (current) {
          const button = document.createElement('button');
          button.textContent = 'Снять';
          button.addEventListener('click', () => {
            if (inventory.unequip(hand)) { popover.remove(); renderCharacter('equipment'); }
          });
          popover.append(button);
        } else {
          const possible = hand === 'back' ? ['satchel'] : hand === 'rightHand'
            ? ['axe', 'pickaxe', 'lehas_staff']
            : ['pickaxe', 'lehas_staff'];

          const available = possible.filter(item => inventory.count(item) > 0);

          if (!available.length) {
            const info = document.createElement('span');
            info.textContent = 'Нет предмета для экипировки';
            popover.append(info);
          }

          for (const item of available) {
            const button = document.createElement('button');
            button.textContent = `Надеть: ${itemNames[item]}`;
            button.addEventListener('click', () => {
              if (inventory.equip(item, hand)) {
              popover.remove();
              renderCharacter('equipment');
            }
            });
            popover.append(button);
          }
        }

        document.body.append(popover);

        const rect = slot.getBoundingClientRect();
        popover.style.left = `${Math.max(8, Math.min(rect.left, window.innerWidth - 160))}px`;
        popover.style.top = `${Math.max(8, rect.top - popover.offsetHeight - 8)}px`;
      });
    });
  } else {
    // Вкладка эффектов пока остаётся пустой.
    body.innerHTML = '';
  }

  content.querySelectorAll('[data-tab]').forEach(button => {
    button.addEventListener('click', () => {
      renderCharacter(button.dataset.tab);
    });
  });
}

function renderInventory() {
  closeInventoryContextMenu();
  content.innerHTML = '';

  const wrapper = document.createElement('div');
  wrapper.className = 'inventory-list';

  inventory.slots.forEach((slot, index) => {
    if (!slot) return;

    const element = document.createElement('div');
    element.className = 'inventory-list-item';
    element.innerHTML = `
      <span class="inventory-list-number">${index + 1}.</span>
      <span class="inventory-list-icon">${itemIcons[slot.item] || '?'}</span>
      <span class="inventory-list-name">${itemNames[slot.item] || slot.item}</span>
      <span class="inventory-list-amount">${slot.amount} шт.</span>
    `;

    const inspect = document.createElement('button');
    inspect.className = 'inventory-inspect-button';
    inspect.textContent = '🔍';
    inspect.setAttribute('aria-label', 'Осмотреть предмет');
    inspect.title = 'Осмотреть предмет';
    inspect.addEventListener('click', event => {
      event.stopPropagation();
      closeInventoryContextMenu();
      const contextMenu = document.createElement('div');
      contextMenu.className = 'inventory-item-context-menu';
      contextMenu.setAttribute('role', 'dialog');
      contextMenu.setAttribute('aria-label', 'Описание предмета');

      const heading = document.createElement('strong');
      heading.className = 'inventory-item-context-title';
      heading.textContent = itemNames[slot.item] || slot.item;

      const text = document.createElement('p');
      text.className = 'inventory-item-context-description';
      text.textContent = itemDescriptions[slot.item] || 'Описание пока отсутствует.';

      const close = document.createElement('button');
      close.className = 'inventory-item-context-close';
      close.type = 'button';
      close.textContent = '×';
      close.setAttribute('aria-label', 'Закрыть описание');
      close.addEventListener('click', closeInventoryContextMenu);

      contextMenu.append(heading, text, close);
      document.body.append(contextMenu);
      inventoryContextMenu = contextMenu;

      const rect = inspect.getBoundingClientRect();
      const width = Math.min(240, window.innerWidth - 24);
      contextMenu.style.width = `${width}px`;
      contextMenu.style.left = `${Math.max(12, Math.min(rect.left, window.innerWidth - width - 12))}px`;
      const popupHeight = contextMenu.offsetHeight;
      const below = rect.bottom + 6;
      contextMenu.style.top = `${below + popupHeight <= window.innerHeight - 12 ? below : Math.max(12, rect.top - popupHeight - 6)}px`;
    });
    element.append(inspect);

    if (slot.item === 'bandage') {
      const apply = document.createElement('button');
      apply.className = 'inventory-use-button';
      apply.textContent = '🤚';
      apply.setAttribute('aria-label', 'Использовать бинт');
      apply.title = 'Использовать бинт';
      apply.addEventListener('click', () => {
        document.getElementById('menu-panel-close').click();
        window.StoicismHealth?.beginBandageSelection();
      });
      element.append(apply);
    }

    if (slot.item !== 'lehas_staff') {
    const destroy = document.createElement('button');
    destroy.className = 'inventory-destroy-button';
    destroy.textContent = '🗑️';
    destroy.title = 'Уничтожить предмет';
    destroy.setAttribute('aria-label', 'Уничтожить предмет');
    destroy.addEventListener('click', () => {
      const itemName = itemNames[slot.item] || slot.item;
      if (!window.confirm(`Уничтожить «${itemName}» × ${slot.amount}?`)) return;
      inventory.discard(index);
    });
    element.append(destroy);
    }
    wrapper.append(element);
  });

  if (!inventory.usedSlots) {
    wrapper.innerHTML = '<div class="inventory-list-empty">Инвентарь пуст</div>';
  }

  content.append(wrapper);
  count.textContent = `${inventory.usedSlots} / ${inventory.capacity}`;
}

const recipes = [
  {
    id: 'rope',
    name: 'Верёвка',
    icon: itemIcons.rope,
    ingredients: {straw: 4},
    description: '4 Соломы'
  },
  {
    id: 'bandage',
    name: 'Бинт',
    icon: itemIcons.bandage,
    ingredients: {straw: 10},
    description: '10 Сена'
  },
  {
    id: 'pickaxe',
    name: 'Каменная кирка',
    icon: itemIcons.pickaxe,
    ingredients: {stone: 3, branch: 2, rope: 2},
    description: '3 Камня · 2 Палки · 2 Верёвки'
  },
  {
    id: 'axe',
    name: 'Топор',
    icon: itemIcons.axe,
    ingredients: {stone: 2, branch: 2, rope: 2},
    description: '2 Камня · 2 Палки · 2 Верёвки'
  },
  {
    id: 'satchel',
    name: 'Вещь-мешок',
    icon: itemIcons.satchel,
    ingredients: {straw: 20, rope: 3},
    description: '20 Сена · 3 Верёвки. Надевается на спину и даёт +5 ячеек.'
  }
];

function renderCraft() {
  content.innerHTML = `
    <div class="craft-list">
      ${recipes.map(recipe => {
        const enough = inventory.has(recipe.ingredients);
        return `
          <div class="craft-row">
            <div class="craft-icon">${recipe.icon}</div>
            <div class="craft-info">
              <strong>${recipe.name}</strong>
              <small>${recipe.description}</small>
            </div>
            <button class="craft-button" data-craft="${recipe.id}"
              ${enough ? '' : 'disabled'}>Создать</button>
          </div>
        `;
      }).join('')}
    </div>
  `;

  content.querySelectorAll('[data-craft]').forEach(button => {
    button.addEventListener('click', () => {
      const recipe = recipes.find(r => r.id === button.dataset.craft);
      if (!recipe) return;

      if (button.disabled) return;

      button.disabled = true;

      const started = window.StoicismTasks?.start(
        `Создание: ${recipe.name}`,
        3000,
        () => {
          inventory.craft(recipe.ingredients, recipe.id);
          openSection('craft');
        },
        reason => {
          // Приказ идти не должен повторно открывать окно крафта.
          if (reason !== 'movement') openSection('craft');
        }
      );

      if (!started) renderCraft();
    });
  });
}

function renderSettings() {
  const username = String(window.StoicismSession?.profile?.username || '');
  if (username.toLowerCase() !== 'zloyminet') {
    content.textContent = 'Настройки игры.';
    return;
  }
  content.innerHTML = `
    <div class="admin-tools">
      <strong>Администрирование</strong>
      <label>Игрок
        <select id="admin-target"><option value="">Загрузка списка игроков…</option></select>
      </label>
      <label>Предмет
        <select id="admin-item">
          <option value="stone">Камень</option><option value="branch">Палка</option>
          <option value="straw">Сено</option><option value="rope">Верёвка</option>
          <option value="wood">Древесина</option><option value="bandage">Бинт</option>
          <option value="axe">Топор</option><option value="pickaxe">Каменная кирка</option>
          <option value="satchel">Вещь-мешок</option>
        </select>
      </label>
      <label>Количество <input id="admin-amount" type="number" min="1" max="50" value="1"></label>
      <button id="admin-grant" type="button">Добавить предмет</button>
      <button id="admin-heal" type="button">Полностью вылечить игрока</button>
      <div id="admin-result" role="status"></div>
    </div>`;
  const target = document.getElementById('admin-target');
  const result = document.getElementById('admin-result');
  const selectedUsername = () => target.value.trim();
  const loadPlayers = async () => {
    target.disabled = true;
    try {
      const data = await window.StoicismSession.api('admin_list_players');
      const players = (data.players || []).filter(p => p?.username);
      target.replaceChildren(new Option('Выбери игрока', ''));
      for (const player of players) target.add(new Option(player.username, player.username));
      if (!players.length) target.add(new Option('Игроки не найдены', ''));
      result.textContent = '';
    } catch (error) {
      target.replaceChildren(new Option('Не удалось загрузить список', ''));
      result.textContent = error.message;
    } finally { target.disabled = false; }
  };
  document.getElementById('admin-grant').addEventListener('click', async () => {
    const username = selectedUsername();
    if (!username) { result.textContent = 'Сначала выбери игрока.'; return; }
    try {
      const data = await window.StoicismSession.api('admin_grant_item', {
        username, item: document.getElementById('admin-item').value,
        amount: Number(document.getElementById('admin-amount').value)
      });
      result.textContent = 'Предмет добавлен игроку ' + data.username + '.';
    } catch (error) { result.textContent = error.message; }
  });
  document.getElementById('admin-heal').addEventListener('click', async () => {
    const username = selectedUsername();
    if (!username) { result.textContent = 'Сначала выбери игрока.'; return; }
    try {
      const data = await window.StoicismSession.api('admin_heal_player', { username });
      result.textContent = 'Игрок ' + data.username + ' полностью вылечен.';
    } catch (error) { result.textContent = error.message; }
  });
  loadPlayers();
}
const sections = {
  character: {
    title: 'ПЕРСОНАЖ',
    render: () => renderCharacter()
  },
  inventory: {
    title: 'ИНВЕНТАРЬ',
    render: renderInventory
  },
  craft: {
    title: 'КРАФТ',
    render: renderCraft
  },
  settings: {
    title: 'НАСТРОЙКИ',
    render: renderSettings
  }
};

function openSection(name) {
  // The health panel is a peer of the other hotbar panels: only one may be open.
  window.StoicismHealth?.closePanel();
  if (name === currentSection && !panel.hidden) {
    panel.hidden = true;
    return;
  }
  currentSection = name;
  const section = sections[name];

  count.hidden = name !== 'inventory';

  document.getElementById('menu-panel-title').textContent = section.title;
  section.render();

  panel.hidden = false;
  menu.classList.remove('open');
  toggle.setAttribute('aria-expanded', 'false');
}

let lastActionTapAt = 0;
const dispatchActionToggle = action => {
  const now = performance.now();
  if (now - lastActionTapAt < 220) return;
  lastActionTapAt = now;
  window.dispatchEvent(new Event(action));
};
document.getElementById('hotbar-attack').addEventListener('click', event => {
  event.preventDefault(); event.stopPropagation();
  dispatchActionToggle('stoicism-toggle-attack');
});
document.getElementById('hotbar-interact').addEventListener('click', event => {
  event.preventDefault(); event.stopPropagation();
  dispatchActionToggle('stoicism-toggle-interaction');
});

menu.querySelectorAll('[data-section]').forEach(button => {
  button.addEventListener('click', () => openSection(button.dataset.section));
});

document.getElementById('menu-panel-close').addEventListener('click', () => {
  panel.hidden = true;
});

document.addEventListener('keydown', event => {
  if (event.key === 'Escape') {
    closeInventoryContextMenu();
    panel.hidden = true;
    menu.classList.remove('open');
    toggle.setAttribute('aria-expanded', 'false');
  }
});

window.addEventListener('stoicism-inventory-change', () => {
  if (currentSection === 'inventory' && !panel.hidden) renderInventory();
  if (currentSection === 'craft' && !panel.hidden) renderCraft();
  if (currentSection === 'character' && !panel.hidden) {
    const activeTab = content.querySelector('.character-tab.active')?.dataset.tab || 'equipment';
    renderCharacter(activeTab);
  }
});


window.addEventListener('stoicism-map-click', () => {
  panel.hidden = true;
  menu.classList.remove('open');
  toggle.setAttribute('aria-expanded', 'false');
  document.querySelectorAll('.equipment-popover').forEach(el => el.remove());
});

window.StoicismMenuUI = {
  close() {
    panel.hidden = true;
    menu.classList.remove('open');
    toggle.setAttribute('aria-expanded', 'false');
  }
};

// Reveal the final hotbar only after health controls have been moved into it.
document.body.classList.remove('ui-booting');
