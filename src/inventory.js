export const playerCondition = {
  hands: 100,
  legs: 100,
  body: 100
};

export const equipment = {
  hands: 2,
  rightHand: null,
  leftHand: null,

  get axe() {
    return this.rightHand === 'axe';
  },

  get pickaxe() {
    return this.rightHand === 'pickaxe' &&
           this.leftHand === 'pickaxe';
  }
};

export const itemNames = {
  stone: 'Камень',
  branch: 'Палка',
  straw: 'Сено',
  rope: 'Верёвка',
  pickaxe: 'Каменная кирка',
  axe: 'Топор',
  wood: 'Древесина',
  bandage: 'Бинт'
};

export const itemIcons = {
  stone: '🪨',
  branch: '🪵',
  straw: '🌾',
  rope: '〰️',
  pickaxe: '⛏️',
  axe: '🪓',
  wood: '🪵',
  bandage: '🩹'
};

function removeFrom(slots, item, amount) {
  const total = slots.reduce(
    (sum, slot) => sum + (slot?.item === item ? slot.amount : 0), 0
  );

  if (total < amount) return false;

  let left = amount;

  for (const slot of slots) {
    if (!slot || slot.item !== item) continue;

    const removed = Math.min(left, slot.amount);
    slot.amount -= removed;
    left -= removed;

    if (slot.amount <= 0) {
      slots[slots.indexOf(slot)] = null;
    }

    if (!left) break;
  }

  return true;
}

function addTo(slots, item, amount) {
  let left = amount;

  for (const slot of slots) {
    if (slot && slot.item === item && slot.amount < 10) {
      const added = Math.min(left, 10 - slot.amount);
      slot.amount += added;
      left -= added;
      if (!left) return true;
    }
  }

  while (left > 0) {
    const index = slots.findIndex(slot => slot === null);
    if (index === -1) return false;

    const added = Math.min(left, 10);
    slots[index] = {item, amount: added};
    left -= added;
  }

  return true;
}

function changed() {
  window.dispatchEvent(new Event('stoicism-inventory-change'));
}

export const inventory = {
  restore(data) {
    if (!data) return;
    if (Array.isArray(data.inventory) && data.inventory.length === 10) {
      this.slots = data.inventory.map(slot => slot && typeof slot.item === 'string' && Number.isInteger(slot.amount) ? {...slot} : null);
    }
    if (data.equipment) {
      equipment.rightHand = ['axe','pickaxe'].includes(data.equipment.rightHand) ? data.equipment.rightHand : null;
      equipment.leftHand = ['pickaxe'].includes(data.equipment.leftHand) ? data.equipment.leftHand : null;
      if (equipment.rightHand === 'pickaxe') equipment.leftHand = 'pickaxe';
    }
    changed();
  },
  serialize() {
    return { inventory: this.slots.map(slot => slot ? {...slot} : null), equipment: {rightHand:equipment.rightHand,leftHand:equipment.leftHand} };
  },
  slots: Array(10).fill(null),

  count(item) {
    return this.slots.reduce(
      (sum, slot) => sum + (slot?.item === item ? slot.amount : 0), 0
    );
  },

  has(items) {
    return Object.entries(items).every(
      ([item, amount]) => this.count(item) >= amount
    );
  },

  canAdd(items) {
    const copy = this.slots.map(slot => slot ? {...slot} : null);

    for (const [item, amount] of Object.entries(items)) {
      if (!addTo(copy, item, amount)) return false;
    }

    return true;
  },

  addMany(items) {
    const copy = this.slots.map(slot => slot ? {...slot} : null);

    for (const [item, amount] of Object.entries(items)) {
      if (!addTo(copy, item, amount)) return false;
    }

    this.slots = copy;
    changed();
    return true;
  },

  discard(index) {
    if (!Number.isInteger(index) || index < 0 || index >= this.slots.length || !this.slots[index]) return false;
    this.slots[index] = null;
    changed();
    return true;
  },

  removeMany(items) {
    const copy = this.slots.map(slot => slot ? {...slot} : null);

    for (const [item, amount] of Object.entries(items)) {
      if (!removeFrom(copy, item, amount)) return false;
    }

    this.slots = copy;
    changed();
    return true;
  },

  craft(recipe, result) {
    const copy = this.slots.map(slot => slot ? {...slot} : null);

    for (const [item, amount] of Object.entries(recipe)) {
      if (!removeFrom(copy, item, amount)) return false;
    }

    if (!addTo(copy, result, 1)) return false;

    this.slots = copy;
    changed();
    return true;
  },

  equip(item, hand) {
    if (!['axe', 'pickaxe'].includes(item)) return false;
    if (!['rightHand', 'leftHand'].includes(hand)) return false;

    const copy = this.slots.map(slot => slot ? {...slot} : null);
    if (!removeFrom(copy, item, 1)) return false;

    let right = equipment.rightHand;
    let left = equipment.leftHand;

    if (item === 'pickaxe') {
      // Кирка занимает обе руки. Снимаем прежние инструменты.
      const oldItems = new Set([right, left].filter(Boolean));

      for (const oldItem of oldItems) {
        if (!addTo(copy, oldItem, 1)) return false;
      }

      right = 'pickaxe';
      left = 'pickaxe';
    } else {
      // Топор можно надеть только в правую руку.
      if (hand !== 'rightHand' || left === 'pickaxe') return false;

      if (right && !addTo(copy, right, 1)) return false;
      right = 'axe';
    }

    this.slots = copy;
    equipment.rightHand = right;
    equipment.leftHand = left;
    changed();
    return true;
  },

  unequip(hand) {
    if (!['rightHand', 'leftHand'].includes(hand)) return false;

    let item = equipment[hand];
    if (!item) return false;

    const copy = this.slots.map(slot => slot ? {...slot} : null);

    if (!addTo(copy, item, 1)) return false;

    if (item === 'pickaxe') {
      equipment.rightHand = null;
      equipment.leftHand = null;
    } else {
      equipment[hand] = null;
    }

    this.slots = copy;
    changed();
    return true;
  },

  get usedSlots() {
    return this.slots.filter(Boolean).length;
  }
};
