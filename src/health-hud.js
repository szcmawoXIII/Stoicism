const hud = document.createElement('div');
hud.id = 'health-hud';

hud.innerHTML = `
  <button class="health-icon" id="health-open" aria-label="Состояние тела">
    <svg viewBox="0 0 100 190" class="human" xmlns="http://www.w3.org/2000/svg">
      <g stroke="#aaa" stroke-width="2" stroke-linejoin="round">
        <path class="body-part healthy" d="M38 15 C38 5 62 5 62 15 C62 28 58 34 50 34 C42 34 38 28 38 15Z"/>
        <path class="body-part healthy" d="M39 38 L61 38 L68 91 L32 91Z"/>
        <path class="body-part healthy" d="M34 40 L23 45 L13 91 L22 94 L39 57Z"/>
        <path class="body-part healthy" d="M66 40 L77 45 L87 91 L78 94 L61 57Z"/>
        <path class="body-part healthy" d="M34 94 L66 94 L70 145 L73 183 L59 183 L50 148 L41 183 L27 183 L30 145Z"/>
      </g>
      <path d="M50 35V91" stroke="#777" stroke-width="1.2" opacity=".7"/>
    </svg>
  </button>

  <div class="health-panel" id="health-panel" hidden>
    <div class="health-panel-head">
      <span>СОСТОЯНИЕ ОРГАНИЗМА</span>
      <button id="health-close" aria-label="Закрыть">×</button>
    </div>
    <div id="health-list"></div>
    <div class="health-legend">
      <span><i class="legend-green"></i> Норма</span>
      <span><i class="legend-yellow"></i> Повреждение</span>
      <span><i class="legend-red"></i> Тяжёлая травма</span>
    </div>
  </div>
`;

document.body.appendChild(hud);

const parts = [
  { name: 'Голова', value: 100 },
  { name: 'Туловище', value: 75 },
  { name: 'Левая рука', value: null, missing: true },
  { name: 'Правая рука', value: 100 },
  { name: 'Ноги', value: 100 }
];

const list = document.getElementById('health-list');

list.innerHTML = parts.map(part => {
  let status = part.missing ? 'ОТСУТСТВИЕ' :
    part.value <= 30 ? 'ТЯЖЁЛАЯ ТРАВМА' :
    part.value < 100 ? 'ПОВРЕЖДЕНИЕ' : 'НОРМА';

  let bleeding = part.name === 'Туловище' ? 'Нет' : 'Нет';

  return `
    <div class="health-row">
      <div class="health-row-top">
        <span>${part.name}</span>
        <strong class="${part.missing ? 'status-red' : part.value < 100 ? 'status-yellow' : 'status-green'}">
          ${part.missing ? status : part.value + '%'}
        </strong>
      </div>
      <div class="health-bar">
        <div class="health-fill ${part.missing ? 'fill-red' : part.value < 100 ? 'fill-yellow' : 'fill-green'}"
             style="width:${part.missing ? 0 : part.value}%"></div>
      </div>
      <div class="health-detail">${status} · Кровотечение: ${bleeding}</div>
    </div>
  `;
}).join('');

const panel = document.getElementById('health-panel');

document.getElementById('health-open').addEventListener('click', () => {
  panel.hidden = !panel.hidden;
});

document.getElementById('health-close').addEventListener('click', () => {
  panel.hidden = true;
});
