import{p as i,i as p}from"./inventory-CvxSR323.js";const x=document.createElement("div");x.id="health-hud";x.innerHTML=`
  <button class="health-summary" id="health-open"
    aria-label="Состояние здоровья" aria-expanded="false">
    <svg viewBox="0 0 100 190" class="human">
      <g stroke="#aaa" stroke-width="2" stroke-linejoin="round">
        <path data-part="head" d="M38 15 C38 5 62 5 62 15 C62 28 58 34 50 34 C42 34 38 28 38 15Z"/>
        <path data-part="torso" d="M39 38 L61 38 L68 91 L32 91Z"/>
        <path data-part="leftArm" d="M34 40 L23 45 L13 91 L22 94 L39 57Z"/>
        <path data-part="rightArm" d="M66 40 L77 45 L87 91 L78 94 L61 57Z"/>
        <path data-part="leftLeg" d="M34 94 L50 94 L49 148 L41 183 L27 183 L30 145Z"/>
        <path data-part="rightLeg" d="M50 94 L66 94 L70 145 L73 183 L59 183 L51 148Z"/>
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
`;document.body.appendChild(x);const s={head:100,torso:100,leftArm:100,rightArm:100,leftLeg:100,rightLeg:100,consciousness:100,blood:100},f={hunger:100,stamina:100},$=[{key:"head",name:"Голова"},{key:"torso",name:"Тело",treatment:"torso"},{key:"leftArm",name:"Левая рука",treatment:"leftArm"},{key:"rightArm",name:"Правая рука",treatment:"rightArm"},{key:"leftLeg",name:"Левая нога",treatment:"leftLeg"},{key:"rightLeg",name:"Правая нога",treatment:"rightLeg"},{key:"consciousness",name:"Сознание"},{key:"blood",name:"Кровь"}],d={torso:[],leftArm:[],rightArm:[],leftLeg:[],rightLeg:[]},w=document.getElementById("health-list"),g=document.getElementById("health-panel"),m=document.getElementById("health-open"),S=document.getElementById("bandage-prompt");let c=!1,r=null;function M(t){return t===0?"#777":t<=30?"#b7443e":t<100?"#c4a33e":"#398b50"}function b(t){return s[t]??100}function B(t){if(!t||p.count("bandage")<1)return!1;const a=b(t);return a>=100?!1:d[t].reduce((o,h)=>Math.max(o,h.end),a)<100}function n(){S.textContent=c?"Выбери часть тела для применения бинта":"",w.innerHTML=$.map(t=>{const a=s[t.key],e=t.treatment,o=(e?d[e]:[]).map(u=>`
      <div class="health-bandage-zone"
        style="left:${u.start}%;width:${u.end-u.start}%">
        <div class="health-bandage-progress"
          style="width:${u.ticks/u.maxTicks*100}%"></div>
      </div>
    `).join(""),h=(r==null?void 0:r.key)===e,k=e&&B(e)&&!r;let v="";return e&&(k||h)&&(v=`
        <button class="health-bandage-button"
          aria-label="Применить бинт: ${t.name}" title="Применить бинт"
          data-apply-part="${e}" ${h?"disabled":""}>
          ${h?"…":"🩹"}
        </button>
      `),`
      <div class="health-row">
        <div class="health-row-top">
          <span class="health-row-name"><span>${t.name}</span>${v}</span>
          <strong style="color:${M(a)}">${a}%</strong>
        </div>
        <div class="health-bar">
          <div class="health-fill"
            style="width:${a}%;background:${M(a)}"></div>
          ${o}
        </div>
      </div>
    `}).join(""),document.querySelectorAll("[data-part]").forEach(t=>{t.style.fill=M(s[t.dataset.part])}),document.querySelectorAll("[data-bandage-indicator]").forEach(t=>{var e;const a=t.dataset.bandageIndicator;t.style.display=s[a]<100&&((e=d[a])==null?void 0:e.length)>0?"":"none"}),document.getElementById("hunger-fill").style.height="100%",document.getElementById("hunger-fill").style.width=`${f.hunger}%`,document.getElementById("stamina-fill").style.height="100%",document.getElementById("stamina-fill").style.width=`${f.stamina}%`,w.querySelectorAll("[data-apply-part]").forEach(t=>{t.addEventListener("click",()=>{c||(c=!0),N(t.dataset.applyPart)})})}function y(){window.dispatchEvent(new Event("stoicism-character-change"))}function A(t,a){if(!(t in s))return;const e=Number(a);Number.isFinite(e)&&(s[t]=Math.max(0,Math.min(100,Math.round(e))),t==="leftArm"||t==="rightArm"?i.hands=Math.min(s.leftArm,s.rightArm):t==="leftLeg"||t==="rightLeg"?i.legs=Math.min(s.leftLeg,s.rightLeg):t==="torso"&&(i.body=s.torso),n(),y())}function E(t,a){if(!(t in f))return;const e=Number(a);Number.isFinite(e)&&(f[t]=Math.max(0,Math.min(100,Math.round(e))),n())}function L(){var t;r&&((t=window.StoicismTasks)==null||t.cancel(),r&&(r=null)),c=!1,n()}function N(t){var e;if(r||!c||!B(t)){n();return}c=!1,r={key:t},((e=window.StoicismTasks)==null?void 0:e.start("Применение бинта",2e3,()=>{if(r=null,!p.removeMany({bandage:1})){n();return}const l=b(t),o=d[t].reduce((k,v)=>Math.max(k,v.end),l);if(o>=100){p.addMany({bandage:1}),n();return}const h=Math.min(5,100-o);d[t].push({start:o,end:o+h,ticks:0,maxTicks:h,nextTickAt:Date.now()+3e4}),n(),y()},()=>{r=null,n()}))||(r=null),n()}function I(){p.count("bandage")<1||(c=!0,g.hidden=!1,m.setAttribute("aria-expanded","true"),n())}window.StoicismHealth={getState:()=>({...s}),set:A,beginBandageSelection:I,closePanel(){g.hidden=!0,m.setAttribute("aria-expanded","false"),m.classList.remove("active"),c&&L()},setBodyCondition(t){t&&(i.hands=Math.max(0,Math.min(100,Number(t.hands)||0)),i.legs=Math.max(0,Math.min(100,Number(t.legs)||0)),i.body=Math.max(0,Math.min(100,Number(t.body)||0)),s.leftArm=i.hands,s.rightArm=i.hands,s.leftLeg=i.legs,s.rightLeg=i.legs,s.torso=i.body,n(),y())},damagePart(t,a){if(!["torso","leftArm","rightArm","leftLeg","rightLeg"].includes(t))return;const e=Math.max(0,Number(a)||0);A(t,b(t)-e)},setMany(t){for(const[a,e]of Object.entries(t))A(a,e)},getPersistedState:()=>({health:{...s},bandages:JSON.parse(JSON.stringify(d))}),loadPersistedState(t){if(t){if(t.health)for(const a of Object.keys(s)){const e=Number(t.health[a]);Number.isFinite(e)&&(s[a]=Math.max(0,Math.min(100,Math.round(e))))}if(t.bandages)for(const a of Object.keys(d))Array.isArray(t.bandages[a])&&(d[a]=t.bandages[a].filter(e=>e&&Number.isFinite(e.start)&&Number.isFinite(e.end)).map(e=>({...e})));i.hands=Math.min(s.leftArm,s.rightArm),i.legs=Math.min(s.leftLeg,s.rightLeg),i.body=s.torso,n()}}};window.StoicismVitals={getState:()=>({...f}),set:E,setMany(t){for(const[a,e]of Object.entries(t))E(a,e)}};m.addEventListener("click",()=>{g.hidden=!g.hidden,m.setAttribute("aria-expanded",String(!g.hidden)),m.classList.toggle("active",!g.hidden),g.hidden&&c&&L()});document.getElementById("health-close").addEventListener("click",()=>{g.hidden=!0,m.setAttribute("aria-expanded","false"),m.classList.remove("active"),c&&L()});window.addEventListener("stoicism-map-click",()=>{g.hidden=!0,m.setAttribute("aria-expanded","false"),c&&L()});setInterval(()=>{const t=Date.now();let a=!1;for(const e of Object.keys(d))for(const l of[...d[e]]){if(l.ticks>=l.maxTicks||t<l.nextTickAt)continue;l.ticks++,l.nextTickAt+=3e4;const o=Math.min(100,b(e)+1);s[e]=o,e==="leftArm"||e==="rightArm"?i.hands=Math.min(s.leftArm,s.rightArm):e==="leftLeg"||e==="rightLeg"?i.legs=Math.min(s.leftLeg,s.rightLeg):i.body=s.torso,a=!0,l.ticks>=l.maxTicks&&(d[e]=d[e].filter(h=>h!==l))}a&&(n(),y())},250);n();
