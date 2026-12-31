import{e as T,i as h,a as k,b as E,c as O}from"./inventory-CvxSR323.js";let S="character",x=null;function $(){x==null||x.remove(),x=null}document.addEventListener("pointerdown",e=>{x&&(x.contains(e.target)||e.target.closest(".inventory-inspect-button")||$())},!0);const v=document.createElement("div");v.id="game-menu";v.innerHTML=`
  <button class="hotbar-button" data-section="character" aria-label="Персонаж" title="Персонаж">♙</button>
  <button class="hotbar-button" data-section="inventory" aria-label="Инвентарь" title="Инвентарь">▤</button>
  <button class="hotbar-button" data-section="craft" aria-label="Крафт" title="Крафт">⚒</button>
  <button class="hotbar-button" id="hotbar-attack" aria-label="Ударить" title="Ударить">👊</button>
  <button class="hotbar-button" id="hotbar-interact" aria-label="Взаимодействие" title="Взаимодействие">🤝</button>
  <button class="hotbar-button" data-section="settings" aria-label="Настройки" title="Настройки">⚙</button>
`;const m=document.createElement("div");m.className="menu-panel";m.hidden=!0;m.innerHTML=`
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
`;const H=document.getElementById("health-open");H&&(v.prepend(H),H.addEventListener("click",()=>{var e;(e=document.getElementById("health-panel"))!=null&&e.hidden||(m.hidden=!0,v.classList.remove("open"),I.setAttribute("aria-expanded","false"),document.querySelectorAll(".equipment-popover").forEach(t=>t.remove()))}));const N=document.getElementById("vitals");N&&v.append(N);document.body.append(v,m);const g=document.getElementById("health-panel");function q(){if(!g)return;const e=g.hidden,t=g.style.visibility;e&&(g.style.visibility="hidden",g.hidden=!1);const a=g.getBoundingClientRect(),c=window.getComputedStyle(g);if(e&&(g.hidden=!0,g.style.visibility=t),a.width<=0||a.height<=0)return;const l=[["position","fixed"],["left",`${a.left}px`],["right","auto"],["top",`${a.top}px`],["bottom","auto"],["width",`${a.width}px`],["height",`${a.height}px`],["max-width","none"],["max-height","none"],["box-sizing","border-box"],["transform","none"],["margin","0"],["padding",c.padding],["border-radius",c.borderRadius],["overflow","hidden"],["z-index","10002"]];for(const[i,n]of l)m.style.setProperty(i,n,"important")}q();window.addEventListener("resize",q,{passive:!0});var Q;(Q=window.visualViewport)==null||Q.addEventListener("resize",q,{passive:!0});const I=v,u=document.getElementById("menu-panel-content"),R=document.getElementById("inventory-count");function C(e="equipment"){document.querySelectorAll(".equipment-popover").forEach(a=>a.remove()),u.innerHTML=`
    <div class="character-tabs">
      <button class="character-tab ${e==="equipment"?"active":""}"
        data-tab="equipment">Снаряжение</button>
      <button class="character-tab ${e==="effects"?"active":""}"
        data-tab="effects">Эффекты</button>
    </div>
    <div id="character-body"></div>
  `;const t=document.getElementById("character-body");if(e==="equipment"){const a={name:"Голова",symbol:"♙"},c=[{name:"Шея",symbol:"◇"},{name:"Спина",hand:"back",symbol:"▱"},{name:"Палец",symbol:"○"},{name:"Правая рука",hand:"rightHand",symbol:"⚔"}],l=[{name:"Плечи",symbol:"⌑"},{name:"Тело",symbol:"▤"},{name:"Пояс",symbol:"═"},{name:"Ноги",symbol:"⋀"},{name:"Левая рука",hand:"leftHand",symbol:"◈"}],i=n=>{const r=n.hand?T[n.hand]:null;return`<button type="button" class="wow-gear-slot ${n.hand?"wow-slot-active":"wow-slot-locked"} ${r?"has-item":""}" ${n.hand?`data-hand="${n.hand}"`:"disabled"} aria-label="${n.name}">
        <span class="wow-gear-icon">${r?E[r]:n.symbol}</span>
        <span class="wow-gear-label">${n.name}</span>
        <small>${r?k[r]:n.hand?"Пусто":"Скоро"}</small>
      </button>`};t.innerHTML=`
      <div class="wow-loadout-stage">
        <div class="wow-gear-head-position">${i(a)}</div>
        <div class="wow-gear-column wow-gear-left">${c.map(i).join("")}</div>
        <div class="wow-paperdoll">
          <div class="wow-paperdoll-glow"></div>
          <svg viewBox="0 0 120 250" role="img" aria-label="Силуэт персонажа" class="wow-paperdoll-figure">
            <ellipse cx="60" cy="239" rx="39" ry="7" fill="#080706" opacity=".65"/>
            <path d="M43 23 Q60 8 77 23 L82 48 Q78 61 60 62 Q42 61 38 48Z" fill="#a18b6c" stroke="#d1b58a" stroke-width="2"/>
            <path d="M39 56 L21 68 L8 119 Q7 129 17 131 L29 94 L35 142 L29 213 Q28 224 40 224 L51 151 L60 157 L69 224 Q82 228 88 218 L84 142 L89 94 L103 131 Q114 128 111 117 L98 68 L81 56 L72 65 L48 65Z" fill="#65533d" stroke="#b39569" stroke-width="2"/>
            <path d="M43 65 L60 82 L77 65 L72 124 L60 138 L48 124Z" fill="#40372c" stroke="#c0a078" stroke-width="2"/>
            <path d="M48 125 L72 125 L83 143 L37 143Z" fill="#8a704e" stroke="#c0a078" stroke-width="2"/>
            <path d="M38 145 L59 151 L50 220 L36 220Z M62 151 L83 145 L84 220 L70 220Z" fill="#4b4032" stroke="#a98a60" stroke-width="2"/>
            <path d="M34 220 L51 220 L49 239 L25 239Z M69 220 L86 220 L95 239 L71 239Z" fill="#29231c" stroke="#9c8059" stroke-width="2"/>
            <path d="M39 58 L20 69 L13 113 M81 58 L100 69 L107 113" fill="none" stroke="#d0b58b" stroke-width="5" stroke-linecap="round"/>
          </svg>
          <span class="wow-paperdoll-caption">ОБРАЗ ПЕРСОНАЖА</span>
        </div>
        <div class="wow-gear-column wow-gear-right">${l.map(i).join("")}</div>
      </div>
    `,t.querySelectorAll("[data-hand]").forEach(n=>{n.addEventListener("click",()=>{const r=n.dataset.hand,s=T[r];document.querySelectorAll(".equipment-popover").forEach(d=>d.remove());const o=document.createElement("div");if(o.className="equipment-popover",s){const d=document.createElement("button");d.textContent="Снять",d.addEventListener("click",()=>{h.unequip(r)&&(o.remove(),C("equipment"))}),o.append(d)}else{const b=(r==="back"?["satchel"]:r==="rightHand"?["axe","pickaxe","lehas_staff"]:["pickaxe","lehas_staff"]).filter(p=>h.count(p)>0);if(!b.length){const p=document.createElement("span");p.textContent="Нет предмета для экипировки",o.append(p)}for(const p of b){const y=document.createElement("button");y.textContent=`Надеть: ${k[p]}`,y.addEventListener("click",()=>{h.equip(p,r)&&(o.remove(),C("equipment"))}),o.append(y)}}document.body.append(o);const w=n.getBoundingClientRect();o.style.left=`${Math.max(8,Math.min(w.left,window.innerWidth-160))}px`,o.style.top=`${Math.max(8,w.top-o.offsetHeight-8)}px`})})}else t.innerHTML="";u.querySelectorAll("[data-tab]").forEach(a=>{a.addEventListener("click",()=>{C(a.dataset.tab)})})}function z(){$(),u.innerHTML="";const e=document.createElement("div");e.className="inventory-list",h.slots.forEach((t,a)=>{if(!t)return;const c=document.createElement("div");c.className="inventory-list-item",c.innerHTML=`
      <span class="inventory-list-number">${a+1}.</span>
      <span class="inventory-list-icon">${E[t.item]||"?"}</span>
      <span class="inventory-list-name">${k[t.item]||t.item}</span>
      <span class="inventory-list-amount">${t.amount} шт.</span>
    `;const l=document.createElement("button");if(l.className="inventory-inspect-button",l.textContent="🔍",l.setAttribute("aria-label","Осмотреть предмет"),l.title="Осмотреть предмет",l.addEventListener("click",i=>{i.stopPropagation(),$();const n=document.createElement("div");n.className="inventory-item-context-menu",n.setAttribute("role","dialog"),n.setAttribute("aria-label","Описание предмета");const r=document.createElement("strong");r.className="inventory-item-context-title",r.textContent=k[t.item]||t.item;const s=document.createElement("p");s.className="inventory-item-context-description",s.textContent=O[t.item]||"Описание пока отсутствует.";const o=document.createElement("button");o.className="inventory-item-context-close",o.type="button",o.textContent="×",o.setAttribute("aria-label","Закрыть описание"),o.addEventListener("click",$),n.append(r,s,o),document.body.append(n),x=n;const w=l.getBoundingClientRect(),d=Math.min(240,window.innerWidth-24);n.style.width=`${d}px`,n.style.left=`${Math.max(12,Math.min(w.left,window.innerWidth-d-12))}px`;const b=n.offsetHeight,p=w.bottom+6;n.style.top=`${p+b<=window.innerHeight-12?p:Math.max(12,w.top-b-6)}px`}),c.append(l),t.item==="bandage"){const i=document.createElement("button");i.className="inventory-use-button",i.textContent="🤚",i.setAttribute("aria-label","Использовать бинт"),i.title="Использовать бинт",i.addEventListener("click",()=>{var n;document.getElementById("menu-panel-close").click(),(n=window.StoicismHealth)==null||n.beginBandageSelection()}),c.append(i)}if(t.item!=="lehas_staff"){const i=document.createElement("button");i.className="inventory-destroy-button",i.textContent="🗑️",i.title="Уничтожить предмет",i.setAttribute("aria-label","Уничтожить предмет"),i.addEventListener("click",()=>{const n=k[t.item]||t.item;window.confirm(`Уничтожить «${n}» × ${t.amount}?`)&&h.discard(a)}),c.append(i)}e.append(c)}),h.usedSlots||(e.innerHTML='<div class="inventory-list-empty">Инвентарь пуст</div>'),u.append(e),R.textContent=`${h.usedSlots} / ${h.capacity}`}const P=[{id:"rope",name:"Верёвка",icon:E.rope,ingredients:{straw:4},description:"4 Соломы"},{id:"bandage",name:"Бинт",icon:E.bandage,ingredients:{straw:10},description:"10 Сена"},{id:"pickaxe",name:"Каменная кирка",icon:E.pickaxe,ingredients:{stone:3,branch:2,rope:2},description:"3 Камня · 2 Палки · 2 Верёвки"},{id:"axe",name:"Топор",icon:E.axe,ingredients:{stone:2,branch:2,rope:2},description:"2 Камня · 2 Палки · 2 Верёвки"},{id:"satchel",name:"Вещь-мешок",icon:E.satchel,ingredients:{straw:20,rope:3},description:"20 Сена · 3 Верёвки. Надевается на спину и даёт +5 ячеек."}];function A(){u.innerHTML=`
    <div class="craft-list">
      ${P.map(e=>{const t=h.has(e.ingredients);return`
          <div class="craft-row">
            <div class="craft-icon">${e.icon}</div>
            <div class="craft-info">
              <strong>${e.name}</strong>
              <small>${e.description}</small>
            </div>
            <button class="craft-button" data-craft="${e.id}"
              ${t?"":"disabled"}>Создать</button>
          </div>
        `}).join("")}
    </div>
  `,u.querySelectorAll("[data-craft]").forEach(e=>{e.addEventListener("click",()=>{var c;const t=P.find(l=>l.id===e.dataset.craft);if(!t||e.disabled)return;e.disabled=!0,((c=window.StoicismTasks)==null?void 0:c.start(`Создание: ${t.name}`,3e3,()=>{h.craft(t.ingredients,t.id),B("craft")},l=>{l!=="movement"&&B("craft")}))||A()})})}function D(){var i,n;if(u.innerHTML=`
    <div class="appearance-settings-entry">
      <strong>Персонаж</strong>
      <p>Изменить внешность и посмотреть модель со всех сторон.</p>
      <button id="open-appearance-editor" type="button">Открыть редактор персонажа</button>
    </div>`,document.getElementById("open-appearance-editor").addEventListener("click",()=>B("appearance")),String(((n=(i=window.StoicismSession)==null?void 0:i.profile)==null?void 0:n.username)||"").toLowerCase()!=="zloyminet")return;u.insertAdjacentHTML("beforeend",`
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
    </div>`);const t=document.getElementById("admin-target"),a=document.getElementById("admin-result"),c=()=>t.value.trim(),l=async()=>{t.disabled=!0;try{const s=((await window.StoicismSession.api("admin_list_players")).players||[]).filter(o=>o==null?void 0:o.username);t.replaceChildren(new Option("Выбери игрока",""));for(const o of s)t.add(new Option(o.username,o.username));s.length||t.add(new Option("Игроки не найдены","")),a.textContent=""}catch(r){t.replaceChildren(new Option("Не удалось загрузить список","")),a.textContent=r.message}finally{t.disabled=!1}};document.getElementById("admin-grant").addEventListener("click",async()=>{const r=c();if(!r){a.textContent="Сначала выбери игрока.";return}try{const s=await window.StoicismSession.api("admin_grant_item",{username:r,item:document.getElementById("admin-item").value,amount:Number(document.getElementById("admin-amount").value)});a.textContent="Предмет добавлен игроку "+s.username+"."}catch(s){a.textContent=s.message}}),document.getElementById("admin-heal").addEventListener("click",async()=>{const r=c();if(!r){a.textContent="Сначала выбери игрока.";return}try{const s=await window.StoicismSession.api("admin_heal_player",{username:r});a.textContent="Игрок "+s.username+" полностью вылечен."}catch(s){a.textContent=s.message}}),l()}let f=null;function G(){var o,w;f&&clearInterval(f),f=null;const e=((w=(o=window.StoicismSession)==null?void 0:o.character)==null?void 0:w.appearance)||{};u.innerHTML=`
    <div class="appearance-editor">
      <div class="appearance-preview-wrap">
        <canvas id="appearance-preview" width="160" height="160" aria-label="Предпросмотр персонажа"></canvas>
        <label>Направление
          <select id="appearance-preview-direction">
            <option value="down">Спереди</option><option value="down_right">Спереди-сбоку</option>
            <option value="right">Сбоку</option><option value="up_right">Сзади-сбоку</option>
            <option value="up">Сзади</option><option value="up_left">Сзади-сбоку</option>
            <option value="left">Сбоку</option><option value="down_left">Спереди-сбоку</option>
          </select>
        </label>
      </div>
      <div class="appearance-fields">
        <label>Пол персонажа<select data-appearance="gender"><option value="male">Мужской</option><option value="female">Женский</option></select></label>
        <label>Цвет кожи<select data-appearance="skinTone"><option value="fair">Очень светлый</option><option value="light">Светлый</option><option value="olive">Оливковый</option><option value="tan">Смуглый</option><option value="brown">Коричневый</option><option value="dark">Тёмный</option></select></label>
        <label>Причёска<select data-appearance="hairStyle"><option value="short_01">Короткая 1</option><option value="short_02">Короткая 2</option><option value="medium_01">Средняя</option><option value="long_01">Длинная</option><option value="shaved">Бритая</option></select></label>
        <label>Цвет волос<select data-appearance="hairColor"><option value="black">Чёрный</option><option value="dark_brown">Тёмно-коричневый</option><option value="brown">Коричневый</option><option value="blond">Светлый</option><option value="ginger">Рыжий</option><option value="gray">Седой</option></select></label>
        <label id="editor-facial-hair-field">Борода<select data-appearance="facialHair"><option value="none">Нет</option><option value="stubble">Щетина</option><option value="short_beard">Короткая</option><option value="full_beard">Полная</option></select></label>
        <label id="editor-beard-color-field">Цвет бороды<select data-appearance="facialHairColor"><option value="black">Чёрный</option><option value="dark_brown">Тёмно-коричневый</option><option value="brown">Коричневый</option><option value="ginger">Рыжий</option><option value="gray">Седой</option></select></label>
      </div>
      <p class="appearance-preview-note">Предпросмотр показывает игровую модель и её анимацию. Слои причёски, бороды и одежды пока не отрисовываются отдельно.</p>
      <button id="appearance-save" type="button">Сохранить внешность</button>
      <div id="appearance-save-status" role="status"></div>
    </div>`;for(const d of u.querySelectorAll("[data-appearance]")){const b=d.dataset.appearance;d.value=e[b]||{gender:"male",skinTone:"olive",hairStyle:"short_01",hairColor:"dark_brown",facialHair:"short_beard",facialHairColor:"dark_brown"}[b]}const t=u.querySelector('[data-appearance="gender"]'),a=document.getElementById("editor-facial-hair-field"),c=document.getElementById("editor-beard-color-field"),l=()=>{const d=t.value==="female";a.hidden=d,c.hidden=d,d&&(u.querySelector('[data-appearance="facialHair"]').value="none")};t.addEventListener("change",l),l();const i=document.getElementById("appearance-preview"),n=document.getElementById("appearance-preview-direction");let r=0;const s=()=>{typeof window.StoicismRenderHeroPreview=="function"&&window.StoicismRenderHeroPreview(i,n.value,r++%8)};s(),f=setInterval(s,135),n.addEventListener("change",s),document.getElementById("appearance-save").addEventListener("click",async d=>{var _;const b=d.currentTarget,p=document.getElementById("appearance-save-status");b.disabled=!0,p.textContent="Сохранение…";const y={};for(const L of u.querySelectorAll("[data-appearance]"))y[L.dataset.appearance]=L.value;y.race="human",y.gender==="female"&&(y.facialHair="none");try{await window.StoicismSession.api("appearance_save",{appearance:y});const L=await window.StoicismSession.api("character_load");window.StoicismSession.character=L.character,window.StoicismSession.characterUpdatedAt=((_=L.character)==null?void 0:_.updated_at)||null,p.textContent="Внешность сохранена."}catch(L){p.textContent=L.message||"Не удалось сохранить внешность."}finally{b.disabled=!1}})}const U={character:{title:"ПЕРСОНАЖ",render:()=>C()},inventory:{title:"ИНВЕНТАРЬ",render:z},craft:{title:"КРАФТ",render:A},settings:{title:"НАСТРОЙКИ",render:D},appearance:{title:"РЕДАКТОР ПЕРСОНАЖА",render:G}};function F(){document.querySelectorAll(".equipment-popover").forEach(e=>e.remove())}function M(){f&&clearInterval(f),f=null,m.hidden=!0,F()}function B(e){var a;if(f&&clearInterval(f),f=null,(a=window.StoicismHealth)==null||a.closePanel(),F(),e===S&&!m.hidden){M();return}S=e;const t=U[e];R.hidden=e!=="inventory",document.getElementById("menu-panel-title").textContent=t.title,t.render(),m.hidden=!1,q(),v.classList.remove("open"),I.setAttribute("aria-expanded","false")}let Z=0;const j=e=>{const t=performance.now();t-Z<220||(Z=t,window.dispatchEvent(new Event(e)))};document.getElementById("hotbar-attack").addEventListener("click",e=>{e.preventDefault(),e.stopPropagation(),j("stoicism-toggle-attack")});document.getElementById("hotbar-interact").addEventListener("click",e=>{e.preventDefault(),e.stopPropagation(),j("stoicism-toggle-interaction")});v.querySelectorAll("[data-section]").forEach(e=>{e.addEventListener("click",()=>B(e.dataset.section))});document.getElementById("menu-panel-close").addEventListener("click",M);document.addEventListener("keydown",e=>{e.key==="Escape"&&($(),M(),v.classList.remove("open"),I.setAttribute("aria-expanded","false"))});window.addEventListener("stoicism-inventory-change",()=>{var e;if(S==="inventory"&&!m.hidden&&z(),S==="craft"&&!m.hidden&&A(),S==="character"&&!m.hidden){const t=((e=u.querySelector(".character-tab.active"))==null?void 0:e.dataset.tab)||"equipment";C(t)}});window.addEventListener("stoicism-map-click",()=>{M(),v.classList.remove("open"),I.setAttribute("aria-expanded","false"),document.querySelectorAll(".equipment-popover").forEach(e=>e.remove())});window.StoicismMenuUI={close(){M(),v.classList.remove("open"),I.setAttribute("aria-expanded","false")}};document.body.classList.remove("ui-booting");
