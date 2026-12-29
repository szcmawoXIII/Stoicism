import Phaser from 'phaser';
import './style.css';
import {inventory, equipment, playerCondition, itemNames, itemIcons} from './inventory.js';
inventory.restore(window.StoicismSession?.character);
const TW=52,TH=26,W=60,H=48;
const DIRECTIONS_8 = [
 'right','down_right','down','down_left',
 'left','up_left','up','up_right'
];
const CARDINAL_FALLBACK = [
 'right','right','down','left','left','up','up','right'
];
const depthBucket = y => Math.round(y / 6) * 60;
const islandCoastRadius = angle => 0.96
 + 0.025 * Math.sin(angle * 5 + 0.8)
 + 0.015 * Math.sin(angle * 9 - 1.4)
 + 0.008 * Math.cos(angle * 15 + 0.3);
const isOutsideIslandCell = (x, y) => {
 const dx = (x - y - 6) / 48;
 const dy = (x + y - 54) / 48;
 const angle = Math.atan2(dy, dx);
 const exponent = 1.18;
 const diagonalShape = Math.pow(
  Math.pow(Math.abs(Math.cos(angle)), exponent) +
  Math.pow(Math.abs(Math.sin(angle)), exponent),
  -1 / exponent
 );
 const distance = Math.hypot(dx, dy) / diagonalShape;
 return distance > islandCoastRadius(angle);
};
const RESOURCE_ACTIONS = {
 small_rock: { kind:'gather', label:'Сбор камня', prepare:300, work:1050, recover:350 },
 bush:      { kind:'gather', label:'Сбор куста', prepare:320, work:1100, recover:380 },
 boulder:   { kind:'mine',   label:'Добыча камня', prepare:420, work:1250, recover:430 },
 tree:      { kind:'chop',   label:'Рубка дерева', prepare:420, work:1250, recover:430 }
};
class Desert extends Phaser.Scene{
  diagonalDirectionRow(direction){return ({down_right:0,down_left:1,up_left:2,up_right:3})[direction]??-1;}
  setHeroFrame(direction,frame=0){
   if(!this.hero?.active)return;
   const row=this.diagonalDirectionRow(direction);
   if(row>=0&&this.textures.exists('hero_diagonal')){this.hero.setTexture('hero_diagonal',row*5+Math.max(0,Math.min(4,frame)));return;}
   const index=DIRECTIONS_8.indexOf(direction),cardinal=CARDINAL_FALLBACK[index]||this.heroDirection||'down';
   const key=`hero_${cardinal}_${Math.max(0,Math.min(4,frame))}`;
   if(this.textures.exists(key))this.hero.setTexture(key);
  }
  spawnResourceImpact(gathering){
   const target=gathering?.target;if(!target?.gameObject?.active)return;
   const kind=gathering.action.kind;
   const colors=kind==='mine'?[0x9da2a3,0x777e82,0xc0b9a8]:kind==='chop'?[0xb77b43,0xe0b16d,0x79502f]:[0x7caa54,0x9fca65,0x6f8d45];
   const ox=target.x,oy=target.y-12;
   for(let i=0;i<5;i++){
    const size=kind==='mine'?3+Math.random()*3:2+Math.random()*3;
    const particle=this.add.rectangle(ox+(Math.random()-.5)*12,oy+(Math.random()-.5)*7,size,size,colors[i%colors.length]).setDepth(depthBucket(oy)+104);
    this.tweens.add({targets:particle,x:particle.x+(Math.random()-.5)*34,y:particle.y-8-Math.random()*18,angle:Math.random()*180,alpha:0,duration:260+Math.random()*220,onComplete:()=>particle.destroy()});
   }
   target.gameObject.setTint(kind==='mine'?0xd6d8d8:kind==='chop'?0xd6a06a:0xaed27a);
   this.time.delayedCall(100,()=>{if(target.gameObject?.active)target.gameObject.clearTint();});
   if(kind==='chop'){
    const mark=this.add.graphics().setDepth(depthBucket(target.y)+2);
    mark.lineStyle(2,0x352116,.9);mark.lineBetween(target.x-4,target.y-24,target.x+5,target.y-17);
    this.time.delayedCall(900,()=>mark.destroy());
   }
  }
  spawnCombatSlash(target){
   const dx=target.x-this.hero.x,dy=target.y-this.hero.y,angle=Math.atan2(dy,dx);
   const g=this.add.graphics().setDepth(depthBucket(this.hero.y)+104);
   g.lineStyle(4,0xe3e8eb,.9);g.beginPath();g.arc(this.hero.x+Math.cos(angle)*22,this.hero.y-28+Math.sin(angle)*8,23,angle-.9,angle+.9,false);g.strokePath();
   g.lineStyle(1,0x9caab3,.9);g.beginPath();g.arc(this.hero.x+Math.cos(angle)*22,this.hero.y-28+Math.sin(angle)*8,17,angle-.75,angle+.75,false);g.strokePath();
   this.tweens.add({targets:g,alpha:0,duration:180,onComplete:()=>g.destroy()});
  }
 preload(){
  this.load.setBaseURL(import.meta.env.BASE_URL);
  this.load.image('water_pool','assets/desert_wilderness/water/water_pool.png');
  this.load.image('water_shore_cove','assets/desert_wilderness/water/water_shore_cove.png');
  this.load.image('rocky_sand_bank','assets/desert_wilderness/water/rocky_sand_bank.png');
  this.load.image('sand_surface','assets/tiles/sand_surface.svg');
  this.load.image('water_surface','assets/tiles/water_surface.svg');
  // Точная текстура песка, выбранная пользователем; локальная копия остаётся резервом.
  this.sandReferenceLoadFailed = false;
  this.load.on('loaderror', file => {
   if (file.key === 'desert_ground_sand_reference') this.sandReferenceLoadFailed = true;
  });
  this.load.image('desert_ground_sand_reference','assets/tiles/sand_reference.png');
  this.load.image('desert_ground_sand_fallback','assets/tiles/desert_ground_sand_v5.png');
  this.load.image('desert_world_blended','assets/tiles/desert_world_blended.png');
  this.load.image('ocean_surface','assets/tiles/water_ocean.png');
  this.load.image('coast_surface','assets/tiles/water_coast.png');
  this.load.image('shallows_surface','assets/tiles/water_shallows.png');
  const loadGroup=(prefix,count,folder)=>{
   for(let i=1;i<=count;i++){
    const id=String(i).padStart(2,'0');
    this.load.image(prefix+'_'+id,`assets/desert_pack/${folder}/${prefix}_${id}.png`);
   }
  };
  loadGroup('tree',7,'desert_trees');
  loadGroup('water',6,'desert_water_rivers');
  loadGroup('rock',15,'desert_rocks');
  loadGroup('cactus',11,'desert_cacti');
  loadGroup('bush',11,'desert_bushes');
  for(const d of ['down','up','left','right']){
   for(let i=0;i<5;i++){
    this.load.image(`hero_${d}_${i}`,`assets/player/animated/hero_${d}_${i}.png`);
   }
  }
  this.load.spritesheet('hero_diagonal','assets/player/animated/hero_diagonal.png',{frameWidth:64,frameHeight:88});
  this.load.spritesheet('held_tools','assets/player/animated/tools.png',{frameWidth:32,frameHeight:48});
 }
 create(){
  // Краш-репорт: сбор ошибок идёт в фоне, интерфейс появляется только при сбое.
  const crashLog = window.StoicismCrashLog || (window.StoicismCrashLog = []);
  const makeCrashReport = () => ({
   game: 'Stoicism',
   timestamp: new Date().toISOString(),
   page: location.origin + location.pathname,
   userAgent: navigator.userAgent,
   screen: {width:screen.width,height:screen.height,devicePixelRatio:devicePixelRatio},
   viewport: {width:innerWidth,height:innerHeight},
   errors: crashLog.slice(-20)
  });
  this.reportGameError = (source, error) => {
   const entry = {
    source,
    message: error?.stack || error?.message || String(error),
    at: new Date().toISOString()
   };
   crashLog.push(entry);
   if (crashLog.length > 20) crashLog.splice(0, crashLog.length - 20);
   console.error('[Stoicism crash report]', source, error);
   window.StoicismLastGameError = entry;
   let panel = document.getElementById('stoicism-crash-report');
   if (!panel) {
    panel = document.createElement('section');
    panel.id = 'stoicism-crash-report';
    Object.assign(panel.style, {
     position:'fixed', left:'10px', right:'10px', bottom:'10px', zIndex:'2147483647',
     padding:'12px', background:'rgba(25,18,18,.97)', color:'#fff',
     border:'1px solid #a66', borderRadius:'10px', font:'14px/1.4 sans-serif',
     boxShadow:'0 4px 24px rgba(0,0,0,.5)', display:'grid', gap:'8px'
    });
    const heading = document.createElement('strong');
    heading.textContent = 'Игра столкнулась с ошибкой';
    const detail = document.createElement('div');
    detail.textContent = 'Скопируй отчёт и отправь его разработчику.';
    const copy = document.createElement('button');
    copy.type = 'button';
    copy.textContent = 'Скопировать краш-репорт';
    copy.style.cssText = 'padding:11px;border:0;border-radius:7px;background:#d5c2a2;color:#211b16;font-weight:700';
    copy.addEventListener('click', async () => {
     const report = JSON.stringify(makeCrashReport(), null, 2);
     try {
      if (navigator.clipboard?.writeText) await navigator.clipboard.writeText(report);
      else {
       const area = document.createElement('textarea');
       area.value = report; area.style.position = 'fixed'; area.style.opacity = '0';
       document.body.append(area); area.select();
       const copied = document.execCommand('copy'); area.remove();
       if (!copied) throw new Error('Clipboard unavailable');
      }
      copy.textContent = 'Отчёт скопирован';
     } catch (_) {
      const area = document.createElement('textarea');
      area.value = report; area.style.cssText = 'width:100%;min-height:120px';
      panel.append(area); area.focus(); area.select();
      copy.textContent = 'Выдели текст и скопируй';
     }
    });
    const close = document.createElement('button');
    close.type = 'button'; close.textContent = 'Закрыть';
    close.style.cssText = 'padding:9px;border:1px solid #777;border-radius:7px;background:transparent;color:#fff';
    close.addEventListener('click', () => panel.remove());
    panel.append(heading, detail, copy, close);
    document.body.append(panel);
   }
  };
  window.StoicismReportGameError = this.reportGameError;
  if (!window.__stoicismErrorHooksInstalled) {
   window.__stoicismErrorHooksInstalled = true;
   window.addEventListener('error', event => {
    window.StoicismReportGameError?.('window.error', event.error || event.message);
   });
   window.addEventListener('unhandledrejection', event => {
    window.StoicismReportGameError?.('unhandledrejection', event.reason);
   });
  }
  this.cameras.main.setBackgroundColor('#263a38');
  this.map=[]; this.objects=[];
  const isOutsideIsland=isOutsideIslandCell;
  // Вся внутренняя территория острова — единая суша; вода остаётся только снаружи.
  this.map=[];
  for(let y=0;y<H;y++){
   this.map[y]=[];
   for(let x=0;x<W;x++){
    this.map[y][x]=isOutsideIsland(x,y)?'water0':'sand0';
   }
  }
  // Подготавливаем бесшовную копию океана: выравниваем противоположные
  // края мягким переходом и слегка поднимаем яркость исходной текстуры.
  const oceanSource = this.textures.get('ocean_surface').getSourceImage();
  const oceanWidth = oceanSource.width;
  const oceanHeight = oceanSource.height;
  const oceanCanvas = this.textures.createCanvas('ocean_surface_seamless', oceanWidth, oceanHeight);
  const oceanContext = oceanCanvas.getContext();
  oceanContext.drawImage(oceanSource, 0, 0, oceanWidth, oceanHeight);
  const oceanPixels = oceanContext.getImageData(0, 0, oceanWidth, oceanHeight);
  const oceanData = oceanPixels.data;
  const edgeBlend = Math.max(16, Math.min(40, Math.floor(Math.min(oceanWidth, oceanHeight) * 0.055)));
  const blendOppositeEdges = (horizontal) => {
   const span = horizontal ? oceanWidth : oceanHeight;
   const cross = horizontal ? oceanHeight : oceanWidth;
   for (let i = 0; i < edgeBlend; i++) {
    const t = 1 - (i / edgeBlend);
    const weight = t * t * (3 - 2 * t);
    for (let c = 0; c < cross; c++) {
     const ax = horizontal ? i : c;
     const ay = horizontal ? c : i;
     const bx = horizontal ? span - 1 - i : c;
     const by = horizontal ? c : span - 1 - i;
     const a = (ay * oceanWidth + ax) * 4;
     const b = (by * oceanWidth + bx) * 4;
     for (let channel = 0; channel < 3; channel++) {
      const average = (oceanData[a + channel] + oceanData[b + channel]) * 0.5;
      oceanData[a + channel] += (average - oceanData[a + channel]) * weight;
      oceanData[b + channel] += (average - oceanData[b + channel]) * weight;
     }
    }
   }
  };
  blendOppositeEdges(true);
  blendOppositeEdges(false);
  for (let i = 0; i < oceanData.length; i += 4) {
   oceanData[i] = Math.min(255, oceanData[i] * 1.05);
   oceanData[i + 1] = Math.min(255, oceanData[i + 1] * 1.05);
   oceanData[i + 2] = Math.min(255, oceanData[i + 2] * 1.05);
  }
  oceanContext.putImageData(oceanPixels, 0, 0);
  oceanCanvas.refresh();

  // Океан — базовый слой всей сцены. Песок рисуется поверх него
  // внутри островной маски: инвертированная маска здесь не нужна.
  const oceanTexture = this.add.tileSprite(0,0,3120,1800,'ocean_surface_seamless')
   .setOrigin(0,0)
   .setTileScale(0.28,0.28)
   .setDepth(-1100);

  // Единый органический контур: округлая береговая линия с небольшими
  // естественными изгибами. Тот же расчёт используется для границ проходимости.
  const islandCoastPoints = [];
  const coastSegments = 240;
  const coastPointAt = (angle, insetCells = 0) => {
   const radius = Math.max(0, islandCoastRadius(angle) - insetCells / 48);
   const exponent = 1.18;
   const diagonalShape = Math.pow(
    Math.pow(Math.abs(Math.cos(angle)), exponent) +
    Math.pow(Math.abs(Math.sin(angle)), exponent),
    -1 / exponent
   );
   const distance = radius * diagonalShape;
   const u = 6 + 48 * distance * Math.cos(angle);
   const v = 54 + 48 * distance * Math.sin(angle);
   return { x: W * TW / 2 + u * TW / 2, y: 40 + v * TH / 2 };
  };
  // Береговая маска немного утоплена внутрь суши: видимый песок
  // гарантированно остаётся в пределах клеток, разрешённых коллизией.
  for (let i = 0; i < coastSegments; i++) {
   const angle = (i / coastSegments) * Math.PI * 2;
   islandCoastPoints.push(coastPointAt(angle, 0.8));
  }
  const islandMaskGraphics = this.make.graphics({x:0,y:0,add:false});
  islandMaskGraphics.fillStyle(0xffffff,1);
  islandMaskGraphics.beginPath();
  islandMaskGraphics.moveTo(islandCoastPoints[0].x,islandCoastPoints[0].y);
  for (const point of islandCoastPoints.slice(1)) {
   islandMaskGraphics.lineTo(point.x,point.y);
  }
  islandMaskGraphics.closePath();
  islandMaskGraphics.fillPath();

  // Отдельный переход океан-песок. Текстура заранее обрезается
  // обычным Canvas-контуром: Phaser GeometryMask здесь не используется.
  const sandMask = islandMaskGraphics.createGeometryMask();
  const sandTextureKey = this.sandReferenceLoadFailed ? 'desert_ground_sand_fallback' : 'desert_ground_sand_reference';
  this.add.tileSprite(0,0,3120,1800,sandTextureKey)
   .setOrigin(0,0)
   .setTileScale(0.33,0.33)
   .setTint(0xffffff)
   .setDepth(-1099)
   .setMask(sandMask);

  // Берег океана строится двумя широкими зонами мелководья.
  // Это не контурная пена: текстуры coast/shallows перекрывают стык
  // океана и песка широкими естественными полосами.
  const oceanTransitionCanvas = this.textures.createCanvas('ocean_sand_transition_canvas',3120,1800);
  const oceanTransitionContext = oceanTransitionCanvas.getContext();
  const coastPattern = oceanTransitionContext.createPattern(
   this.textures.get('coast_surface').getSourceImage(),'repeat'
  );
  const shallowsPattern = oceanTransitionContext.createPattern(
   this.textures.get('shallows_surface').getSourceImage(),'repeat'
  );
  const fillCoastBand = (ctx, pattern, outerInset, innerInset) => {
   ctx.fillStyle = pattern;
   for(let i=0;i<coastSegments;i++){
    const a0=(i/coastSegments)*Math.PI*2;
    const a1=((i+1)/coastSegments)*Math.PI*2;
    const o0=coastPointAt(a0,outerInset),o1=coastPointAt(a1,outerInset);
    const n1=coastPointAt(a1,innerInset),n0=coastPointAt(a0,innerInset);
    ctx.beginPath();
    ctx.moveTo(o0.x,o0.y);ctx.lineTo(o1.x,o1.y);
    ctx.lineTo(n1.x,n1.y);ctx.lineTo(n0.x,n0.y);
    ctx.closePath();ctx.fill();
   }
  };
  fillCoastBand(oceanTransitionContext,coastPattern,-0.25,0.55);
  fillCoastBand(oceanTransitionContext,shallowsPattern,0.55,1.55);
  oceanTransitionCanvas.refresh();
  this.add.image(1560,900,'ocean_sand_transition_canvas')
   .setOrigin(0.5,0.5)
   .setDepth(-1098.8);

  // Дикая пустыня: природные группы с детерминированным распределением.
  const variants = {
   rock: [
    ['rock_01',2],['rock_02',2],['rock_03',2],['rock_04',1],['rock_05',2],
    ['rock_06',2],['rock_07',2],['rock_08',2],['rock_09',2],['rock_10',1],
    ['rock_11',2],['rock_12',1],['rock_13',1],['rock_14',1],['rock_15',1]
   ],
   plant: [
    ['cactus_01',3],['cactus_02',2],['cactus_03',3],['cactus_04',1],
    ['cactus_05',2],['cactus_06',1],['cactus_07',1],['cactus_08',1],
    ['cactus_09',1],['cactus_10',2],['cactus_11',1]
   ],
   bush: [
    ['bush_01',1],['bush_02',1],['bush_03',2],['bush_04',3],['bush_05',3],
    ['bush_06',2],['bush_07',1],['bush_08',2],['bush_09',2],['bush_10',3],['bush_11',3]
   ],
   tree: [
    ['tree_01',3],['tree_02',3],['tree_03',3],['tree_04',1],['tree_05',2],['tree_06',1],['tree_07',1]
   ]
  };
  const pick = (list,seed) => {
   const total=list.reduce((a,v)=>a+v[1],0);
   let n=(seed>>>0)%total;
   for(const [name,weight] of list){n-=weight;if(n<0)return name;}
   return list[0][0];
  };
  const hash=(x,y,salt=0)=>{
   let n=Math.imul(x+salt,374761393)+Math.imul(y+salt*3,668265263);
   n=Math.imul(n^(n>>>13),1274126177);
   return (n^(n>>>16))>>>0;
  };

  const placedBounds=[];
  for(let y=2;y<H-2;y++){
   for(let x=2;x<W-2;x++){
    const seed=hash(x,y,17), r=seed/4294967296;
    if(Math.hypot(x-10,y-20)<5)continue;

    // Медленно меняющаяся плотность создаёт естественные скопления.
    const cluster=(Math.sin(x*.31+y*.17)+Math.cos(y*.27-x*.13)+2)/4;
    const density=.015+cluster*.09;
    if(r>density)continue;

    const typeRoll=(hash(x,y,41)%100);
    let type=typeRoll<20?'rock':typeRoll<40?'plant':typeRoll<85?'bush':'tree';
    const name=pick(variants[type],hash(x,y,83));
    // Не размещаем объект, если хотя бы часть его основания попадает в воду.
    const footprint=type==='tree'?2:1;
    let touchesWater=false;
    for(let oy=-footprint;oy<=footprint&&!touchesWater;oy++){
     for(let ox=-footprint;ox<=footprint;ox++){
      const yy=y+oy,xx=x+ox;
      if(yy<0||yy>=H||xx<0||xx>=W||this.map[yy][xx]==='water0'){
       touchesWater=true;break;
      }
     }
    }
    if(touchesWater)continue;

    const p=this.iso(x,y);
    const gap=type==='tree'?105:type==='rock'?82:type==='plant'?80:72;
    if(placedBounds.some(o=>
      Math.hypot(p.x-o.x,p.y-o.y)<Math.max(gap,o.gap)
    ))continue;
    placedBounds.push({x:p.x,y:p.y,gap});

    let scale;
    if(type==='rock')scale=.34+(hash(x,y,101)%22)/100;
    else if(type==='plant')scale=.38+(hash(x,y,101)%20)/100;
    else if(type==='bush')scale=.34+(hash(x,y,101)%18)/100;
    else scale=.48+(hash(x,y,101)%18)/100;

    if(type==='plant')scale*=.72;
    if(type==='bush')scale*=.816;
    if(name==='cactus_round')scale*=.62;
    const renderScale = scale * (type==='tree' ? 0.72 : type==='plant' ? 0.80 : type==='rock' ? 0.85 : 0.90);
    const angle = ((hash(x,y,151)%9)-4)*2;
    const obj=this.add.image(p.x,p.y+5,name)
     .setOrigin(.5,.9)
     .setScale(renderScale)
     .setDepth((p.y+5)*10+x*.01);

    // Сохраняем параметры внешнего вида для респавна.
    obj.setAngle(angle);

    // Определяем категорию ресурса.
    const resourceType = type === 'rock'
     ? (Math.max(obj.displayWidth, obj.displayHeight) <= 42
       ? 'small_rock' : 'boulder')
     : type;

    // Реестр природных объектов для взаимодействия.
    this.objects.push({
     id: this.objects.length,
     type: resourceType,
     category: type,
     sprite: name,
     cellX: x,
     cellY: y,
     x: p.x,
     y: p.y + 5,
     renderScale,
     angle,
     active: true,
     respawnTimer: null,
     gameObject: obj
    });
   }
  }
  // Пространственный индекс ресурсов: быстрый поиск ближайших объектов
  // вместо полного перебора всего мира при проверке контакта с кактусами.
  this.resourceSpatialIndex = new Map();
  this.indexResourceObject = obj => {
    const key = `${obj.cellX},${obj.cellY}`;
    let bucket = this.resourceSpatialIndex.get(key);
    if (!bucket) this.resourceSpatialIndex.set(key, bucket = []);
    bucket.push(obj);
    obj.spatialKey = key;
  };
  this.unindexResourceObject = obj => {
    const bucket = this.resourceSpatialIndex.get(obj.spatialKey);
    if (bucket) {
      const index = bucket.indexOf(obj);
      if (index >= 0) bucket.splice(index, 1);
      if (!bucket.length) this.resourceSpatialIndex.delete(obj.spatialKey);
    }
    obj.spatialKey = null;
  };
  for (const obj of this.objects) this.indexResourceObject(obj);

  let start=this.iso(10,20);
  this.heroShadow=this.add.ellipse(start.x,start.y-3,27,7,0x17130f,0.25)
   .setDepth((start.y-3)*10+99);
  this.heroDirection='down';
  this.heroDirection8='down';
  this.heroWalkElapsed=0;
  this.heroWalkFrame=0;
  this.hero=this.add.image(start.x,start.y,'hero_down_0')
   .setOrigin(0.5,1)
   .setDepth(start.y*10+100);
  this.hero.setScale(0.78);

  // Если внешний лист инструментов ещё не загружен, создаём совместимый
  // временный лист, чтобы экипировка не ссылалась на отсутствующую текстуру.
  if (!this.textures.exists('held_tools')) {
    const art=this.make.graphics({x:0,y:0,add:false});
    const drawTool=(x,kind)=>{
      art.lineStyle(4,0x49301d,1);
      art.lineBetween(x+15,43,x+19,12);
      art.lineStyle(2,0x9b7444,1);
      art.lineBetween(x+15,43,x+19,12);
      if(kind==='pickaxe'){
        art.lineStyle(5,0x747d80,1);art.lineBetween(x+7,12,x+27,7);
        art.lineStyle(2,0xc0c5c5,1);art.lineBetween(x+7,10,x+27,5);
      }else if(kind==='axe'){
        art.fillStyle(0x7c8588,1);art.fillTriangle(x+17,13,x+29,5,x+27,22);
        art.lineStyle(1,0xc1c5c4,1);art.lineBetween(x+19,13,x+27,8);
      }else{
        art.lineStyle(4,0x9a7845,1);art.lineBetween(x+18,42,x+18,5);
        art.fillStyle(0xc5a15b,1);art.fillCircle(x+18,6,5);
      }
    };
    drawTool(0,'pickaxe');drawTool(32,'axe');drawTool(64,'staff');
    art.generateTexture('held_tools',96,48);art.destroy();
  }
  this.heldToolSprite=this.add.image(this.hero.x+14,this.hero.y-26,'held_tools',0)
    .setOrigin(.5,1).setScale(.72).setDepth(this.hero.depth+1).setVisible(false);
  this.taskActionGraphics=this.add.graphics().setDepth(this.hero.depth-1);

  // Восстанавливаем позицию только в пределах проходимой части текущей карты.
  const savedGame = window.StoicismSession?.save;
  if (savedGame?.map_id === 'desert' && Number.isFinite(savedGame.x) && Number.isFinite(savedGame.y)) {
    const savedCell = this.worldToCell(savedGame.x, savedGame.y);
    if (!this.blocked(savedCell.x, savedCell.y)) {
      this.hero.setPosition(savedGame.x, savedGame.y);
      const directionIndex = DIRECTIONS_8.indexOf(savedGame.direction);
      if (directionIndex >= 0) {
        this.heroDirection8 = savedGame.direction;
        this.heroDirection = CARDINAL_FALLBACK[directionIndex];
        this.hero.setTexture(`hero_${this.heroDirection}_0`);
      }
    }
  }

  const playerName = window.StoicismSession?.profile?.username || '';
  this.playerNameLabel = this.add.text(this.hero.x, this.hero.y - 58, playerName, {
    fontFamily: 'Arial', fontSize: '13px', fontStyle: 'bold',
    color: '#f0d8b2', stroke: '#171412', strokeThickness: 4,
    align: 'center'
  }).setOrigin(0.5, 1).setDepth(100005);
  this.toolRequirementLabel = this.add.text(this.hero.x, this.hero.y - 88, '', {
    fontFamily: 'Arial', fontSize: '12px', fontStyle: 'bold',
    color: '#f2d6a7', stroke: '#171412', strokeThickness: 4,
    align: 'center', backgroundColor: 'rgba(23,20,18,.72)',
    padding: {left:6,right:6,top:3,bottom:3}
  }).setOrigin(0.5, 1).setDepth(100006).setVisible(false);
  this.toolRequirementRemaining=0;

  // Сетевое присутствие: отображаем игроков, находящихся на этой карте.
  this.remotePlayers = new Map();
  this.presenceElapsed = 0;
  this.presenceBusy = false;
  this.syncPresence = async () => {
    const session = window.StoicismSession;
    if (!session?.api || this.presenceBusy || !this.hero?.active) return;
    this.presenceBusy = true;
    try {
      const result = await session.api('sync', {
        map_id: 'desert', x: this.hero.x, y: this.hero.y,
        direction: this.heroDirection8
      });
      const visible = new Set();
      for (const player of (result.players || [])) {
        if (!player.username || !Number.isFinite(player.x) || !Number.isFinite(player.y)) continue;
        visible.add(player.username);
        let remote = this.remotePlayers.get(player.username);
        if (!remote) {
          const shadow = this.add.ellipse(player.x, player.y - 3, 27, 7, 0x17130f, 0.25);
          const sprite = this.add.image(player.x, player.y, 'hero_down_0')
            .setOrigin(0.5, 1).setScale(0.78);
          const label = this.add.text(player.x, player.y - sprite.displayHeight - 10, player.username, {
            fontFamily: 'Arial', fontSize: '13px', fontStyle: 'bold',
            color: '#b9d9f2', stroke: '#171412', strokeThickness: 4,
            align: 'center'
          }).setOrigin(0.5, 1);
          remote = { shadow, sprite, label, x: player.x, y: player.y,
            targetX: player.x, targetY: player.y, direction: player.direction || 'down',
            walkElapsed: 0, lastUpdate: performance.now() };
          this.remotePlayers.set(player.username, remote);
        }
        remote.fromX = remote.x;
        remote.fromY = remote.y;
        remote.targetX = player.x;
        remote.targetY = player.y;
        remote.direction = player.direction || 'down';
        remote.segmentStarted = performance.now();
        remote.segmentDuration = 1900;
        remote.lastUpdate = remote.segmentStarted;
      }
      for (const [name, remote] of this.remotePlayers) {
        if (!visible.has(name)) {
          remote.shadow.destroy();
          remote.sprite.destroy();
          remote.label.destroy();
          this.remotePlayers.delete(name);
        }
      }
    } catch (error) {
      console.warn('Не удалось обновить список игроков:', error);
    } finally {
      this.presenceBusy = false;
    }
  };
  this.syncPresence();

  this.characterSaveTimer = null;
  window.StoicismCharacterSave = () => {
    const session = window.StoicismSession;
    const healthState = window.StoicismHealth?.getPersistedState?.();
    if (!session?.api || !healthState || session.isApplyingRemoteCharacter) return;
    clearTimeout(this.characterSaveTimer);
    this.characterSaveTimer = setTimeout(() => {
      this.characterSaveTimer = null;
      session.api('character_save', { ...inventory.serialize(), ...healthState })
        .then(result => { if (result.updated_at) session.characterUpdatedAt = result.updated_at; })
        .catch(error => console.warn('Не удалось сохранить персонажа:', error));
    }, 450);
  };
  window.addEventListener('stoicism-inventory-change', window.StoicismCharacterSave);
  window.addEventListener('stoicism-character-change', window.StoicismCharacterSave);
  const persistCharacterNow = () => {
    const session=window.StoicismSession, healthState=window.StoicismHealth?.getPersistedState?.();
    if(!session?.api||!healthState)return;
    clearTimeout(this.characterSaveTimer);
    this.characterSaveTimer = null;
    fetch(session.apiUrl,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({action:'character_save',session:session.session,...inventory.serialize(),...healthState}),keepalive:true})
      .catch(error=>console.warn('Не удалось сохранить персонажа при выходе:',error));
  };
  this.events.once('shutdown',persistCharacterNow);
  window.addEventListener('pagehide',persistCharacterNow);

  this.saveElapsed = 0;
  this.persistPosition = () => {
    const session = window.StoicismSession;
    if (!session?.session || !session.apiUrl || !this.hero?.active) return;
    const payload = {
      action: 'save', session: session.session, map_id: 'desert',
      x: this.hero.x, y: this.hero.y, direction: this.heroDirection8
    };
    fetch(session.apiUrl, {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload), keepalive: true
    }).catch(error => console.warn('Не удалось сохранить позицию:', error));
  };
  this.events.once('shutdown', this.persistPosition);
  window.addEventListener('pagehide', this.persistPosition);
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'hidden') this.persistPosition();
  });

  this.speed=137.18;
  this.cameras.main.startFollow(this.hero,true,.08,.08);this.cameras.main.setZoom(1.0);
  this.path=[];
  // Единая точка смены маршрута без фоновой диагностики.
  this.setMovementPath = path => {
    this.path = Array.isArray(path) ? path : [];
    if (this.path.length) {
      this.lastMoveDirection8 = this.heroDirection8 || 'down';
      this.lastMoveDX = 0;
      this.lastMoveDY = 0;
    }
    return this.path;
  };

  // Состояние сбора и общая система длительных действий.
  this.collection = null;
  this.taskGraphics = this.add.graphics().setDepth(100001);
  this.taskGraphicsActive = false;
  this.taskLabel = this.add.text(0, 0, '', {
    fontFamily: 'Arial',
    fontSize: '11px',
    color: '#f0dfbd',
    stroke: '#171412',
    strokeThickness: 3
  }).setOrigin(0.5, 1).setDepth(100002);

  this.taskCancelLabel = this.add.text(0, 0, '×', {
    fontFamily: 'Arial',
    fontSize: '19px',
    color: '#edaaa0',
    stroke: '#171412',
    strokeThickness: 3
  }).setOrigin(0.5).setDepth(100003);

  this.taskCancelLabel.setInteractive({ useHandCursor: true });
  this.taskCancelLabel.on('pointerdown', () => {
    window.StoicismTasks?.cancel();
  });

  this.worldTask = null;

  window.StoicismTasks = {
    start: (label, duration, onComplete, onCancel) => {
      if (this.worldTask || this.collection) return false;

      window.StoicismMenuUI?.close?.();
      window.StoicismHealth?.closePanel?.();

      this.worldTask = {
        label,
        duration,
        elapsed: 0,
        animationElapsed: 0,
        kind: /применение бинта/i.test(label) ? 'heal' : /^Создание:/.test(label) ? 'craft' : 'generic',
        onComplete,
        onCancel
      };

      return true;
    },

    cancel: (reason = 'manual') => {
      const task = this.worldTask;
      if (!task) return false;

      // Сначала снимаем задачу, чтобы callbacks не могли завершить её повторно.
      this.worldTask = null;
      this.taskGraphics.clear();
      this.taskActionGraphics.clear();
      this.taskLabel.setText('');
      this.taskCancelLabel.setVisible(false);
      task.onCancel?.(reason);
      return true;
    },

    isActive: () => Boolean(this.worldTask)
  };

  this.taskCancelLabel.setVisible(false);

  // Экранный HUD длительных действий.
  document.getElementById('task-hud')?.remove();

  this.taskHud = document.createElement('div');
  this.taskHud.id = 'task-hud';
  this.taskHud.hidden = true;

  this.taskHudLabel = document.createElement('div');
  this.taskHudLabel.className = 'task-hud-label';

  this.taskHudTrack = document.createElement('div');
  this.taskHudTrack.className = 'task-hud-track';

  this.taskHudFill = document.createElement('div');
  this.taskHudFill.className = 'task-hud-fill';
  this.taskHudTrack.append(this.taskHudFill);

  this.taskCancelButton = document.createElement('button');
  this.taskCancelButton.type = 'button';
  this.taskCancelButton.className = 'task-hud-cancel';
  this.taskCancelButton.textContent = '×';
  this.taskCancelButton.setAttribute('aria-label', 'Отменить действие');
  this.taskCancelButton.addEventListener('click', () => {
    window.StoicismTasks?.cancel();
  });

  this.taskHud.append(
    this.taskHudLabel,
    this.taskHudTrack,
    this.taskCancelButton
  );
  document.body.append(this.taskHud);

  this.cactusDamageCooldown = 0;
  this.cactusCheckElapsed = 0;

  // Единый DOM-индикатор уведомлений: он не зависит от камеры и координат героя.
  const topNotice = document.createElement('div');
  topNotice.id = 'stoicism-top-notice';
  Object.assign(topNotice.style, {
    position:'fixed', top:'max(10px, env(safe-area-inset-top))',
    left:'50%', transform:'translateX(-50%) translateY(-8px)',
    zIndex:'10080', maxWidth:'calc(100vw - 28px)', boxSizing:'border-box',
    padding:'6px 12px', border:'1px solid rgba(139,119,91,.72)',
    borderRadius:'5px', background:'rgba(22,19,16,.92)',
    boxShadow:'0 3px 12px rgba(0,0,0,.34)',
    color:'#a9d99c', font:'500 12px/1.35 Arial,sans-serif',
    letterSpacing:'.15px', textAlign:'center', whiteSpace:'normal',
    pointerEvents:'none', opacity:'0',
    transition:'opacity 120ms ease, transform 120ms ease'
  });
  document.body.append(topNotice);
  let noticeTimer=null, noticeHideTimer=null;
  this.showTopNotification = (message, kind='loot', duration=2100) => {
    topNotice.textContent=String(message||'');
    topNotice.style.color=kind==='damage'?'#f08a80':kind==='combat'?'#e7c18a':'#a9d99c';
    topNotice.style.borderColor=kind==='damage'?'rgba(190,65,58,.72)':kind==='combat'?'rgba(174,133,77,.72)':'rgba(139,119,91,.72)';
    topNotice.style.opacity='1';
    topNotice.style.transform='translateX(-50%) translateY(0)';
    clearTimeout(noticeTimer); clearTimeout(noticeHideTimer);
    noticeTimer=window.setTimeout(()=>{
      topNotice.style.opacity='0';
      topNotice.style.transform='translateX(-50%) translateY(-8px)';
    },duration);
  };
  let legacyToastText='',legacyToastKind='combat';
  const showTopNotification=this.showTopNotification;
  this.resourceToast={
    setText(value){legacyToastText=String(value||'');return this;},
    setColor(value){legacyToastKind=value==='#ed7770'?'damage':value==='#8fe18b'?'loot':'combat';return this;},
    setAlpha(value){if(value>0)showTopNotification(legacyToastText,legacyToastKind,1800);return this;},
    setPosition(){return this;}
  };
  this.toastRemaining=0;
  this.events.once('shutdown',()=>{
    clearTimeout(noticeTimer);
    topNotice.remove();
  });

  // Canvas renderer не поддерживает Phaser tint. Готовим красные версии кадров
  // и показываем отдельный спрайт поверх героя только на время получения урона.
  this.prepareDamageTextures=(sourceKey=this.hero.texture.key)=>{
    const tintedKey=`__damage_${sourceKey}`;
    if(this.textures.exists(tintedKey)||!this.textures.exists(sourceKey))return;
    const sourceTexture=this.textures.get(sourceKey);
    const sourceFrame=sourceTexture.get();
    const sourceImage=sourceTexture.getSourceImage();
    const width=sourceFrame.cutWidth||sourceFrame.width;
    const height=sourceFrame.cutHeight||sourceFrame.height;
    const canvasTexture=this.textures.createCanvas(tintedKey,width,height);
    const ctx=canvasTexture.getContext();
    ctx.drawImage(sourceImage,sourceFrame.cutX||0,sourceFrame.cutY||0,width,height,0,0,width,height);
    ctx.globalCompositeOperation='source-atop';
    ctx.fillStyle='rgba(255,35,35,.78)';
    ctx.fillRect(0,0,width,height);
    canvasTexture.refresh();
  };
  this.damageHeroOverlay=this.add.image(this.hero.x,this.hero.y,'hero_down_0')
    .setOrigin(.5,1).setScale(this.hero.scaleX,this.hero.scaleY)
    .setDepth(this.hero.depth+.5).setAlpha(0).setVisible(false);
  this.damageHeroRemaining=0;
  this.cactusMessage = this.add.text(0,0,'',{
    fontFamily:'Arial',fontSize:'13px',fontStyle:'bold',
    color:'#f1d8ad',stroke:'#171412',strokeThickness:4,
    backgroundColor:'rgba(25,20,16,.88)',padding:{x:7,y:4},
    align:'center'
  }).setOrigin(.5,1).setDepth(100005).setAlpha(0);
  this.cactusMessageRemaining = 0;
  this.cactusMessageTarget = null;
  this.cactusMessages = [
    'Я так скучаю по тебе',
    'Обними меня',
    'Не проходи мимо',
    'Ну же, подойди поближе',
    'Я колючий, но нежный',
    'Давай обнимемся',
    'Останься на секундочку'
  ];
  const ownUsername=window.StoicismSession?.profile?.username||'Вы';
  this.showDamageTaken=(amount,source='Игрок')=>{
    const damage=Math.max(1,Math.round(Number(amount)||0));
    this.showTopNotification(`${source} 🗡️ ${ownUsername} −${damage}%`,'damage',1900);
    const currentKey=this.hero.texture.key;
    this.prepareDamageTextures(currentKey);
    const tintedKey=`__damage_${currentKey}`;
    if(this.textures.exists(tintedKey)){
      this.damageHeroOverlay.setTexture(tintedKey)
        .setPosition(this.hero.x,this.hero.y)
        .setOrigin(this.hero.originX,this.hero.originY)
        .setScale(this.hero.scaleX,this.hero.scaleY)
        .setFlip(this.hero.flipX,this.hero.flipY)
        .setDepth(this.hero.depth+.5)
        .setAlpha(.82).setVisible(true);
      this.damageHeroRemaining=420;
    }
  };
  this.showDamageDealt=(target,amount)=>{
    const damage=Math.max(1,Math.round(Number(amount)||0));
    this.showTopNotification(`${ownUsername} 🗡️ ${target||'Игрок'} −${damage}%`,'combat',1900);
  };
  this.showResourceToast=(items,success=true)=>{
    const names={stone:'Камень',branch:'Палка',straw:'Сено',wood:'Древесина'};
    const lines=Object.entries(items).filter(([,amount])=>amount)
      .map(([item,amount])=>`${success?'+':''}${amount} ${names[item]||item}`);
    this.showTopNotification(success?lines.join('  '):'Недостаточно места',success?'loot':'damage',2100);
  };

  // Контекстное окно оставляем только для осмотра другого игрока.
  document.querySelector('.player-action-controls')?.remove();
  document.getElementById('interaction-button')?.remove();
  document.getElementById('object-context')?.remove();

  const context = document.createElement('div');
  context.id = 'object-context';
  context.hidden = true;
  context.innerHTML = `
    <div class="object-context-head">
      <span id="object-context-title">Объект</span>
      <button id="object-context-close" type="button">×</button>
    </div>
    <div id="object-context-description"></div>
    <div id="object-context-actions"></div>
  `;
  document.body.append(context);

  const attackButton=document.getElementById('hotbar-attack');
  const interactButton=document.getElementById('hotbar-interact');
  const syncActionButtons=()=>{
    attackButton?.classList.toggle('active',!!this.selectingAttack);
    interactButton?.classList.toggle('active',!!this.selectingInteraction);
  };
  const toggleAttackMode=()=>{
    if(this.combatTarget){
      this.combatTarget=null;
      this.setMovementPath([],null,'combat-cancel');
      this.selectingAttack=false;
    }else{
      this.selectingAttack=!this.selectingAttack;
      this.selectingInteraction=false;
    }
    syncActionButtons();
    context.hidden=true;
  };
  const toggleInteractionMode=()=>{
    this.selectingInteraction=!this.selectingInteraction;
    this.selectingAttack=false;
    this.combatTarget=null;
    this.setMovementPath([],null,'interaction-mode');
    syncActionButtons();
    context.hidden=true;
  };
  window.addEventListener('stoicism-toggle-attack',toggleAttackMode);
  window.addEventListener('stoicism-toggle-interaction',toggleInteractionMode);
  this.events.once('shutdown',()=>{
    window.removeEventListener('stoicism-toggle-attack',toggleAttackMode);
    window.removeEventListener('stoicism-toggle-interaction',toggleInteractionMode);
  });

  document.getElementById('object-context-close').addEventListener('click', () => {
    context.hidden = true;
  });

  const objectNames = {
    small_rock: 'Мелкий камень',
    boulder: 'Большой валун',
    bush: 'Куст',
    tree: 'Дерево',
    plant: 'Кактус'
  };

  const actions = document.getElementById('object-context-actions');


  const showAction = (label, available, reason, callback) => {
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'resource-action' + (available ? '' : ' unavailable');
    button.textContent = available ? label : `${label} — ${reason}`;
    button.disabled = !available;
    if (available) button.addEventListener('click', () => {
      callback();
    });
    actions.append(button);
  };

  // Ищем свободную клетку со всех восьми сторон ресурса.
  // Если герой уже стоит рядом, разрешаем начать действие без лишнего шага.
  const findApproachPath = target => {
    const from = this.worldToCell(this.hero.x, this.hero.y);
    const candidates = [];

    for (let dy = -1; dy <= 1; dy++) {
      for (let dx = -1; dx <= 1; dx++) {
        if (!dx && !dy) continue;

        const x = target.cellX + dx;
        const y = target.cellY + dy;
        if (this.blocked(x, y)) continue;

        const alreadyThere = x === from.x && y === from.y;
        const path = alreadyThere ? [] : this.findPath(from, {x, y});
        if (!alreadyThere && !path.length) continue;

        const sideDistance = Math.hypot(x - from.x, y - from.y);
        candidates.push({path, routeLength: path.length, sideDistance});
      }
    }

    candidates.sort((a, b) =>
      a.routeLength - b.routeLength || a.sideDistance - b.sideDistance
    );
    return candidates.length ? candidates[0].path : null;
  };

  const beginGathering = target => {
    if (!target.active || this.collection) return;

    const path = findApproachPath(target);

    if (path === null) {
      this.showResourceToast({}, false);
      return;
    }

    target.gathering = true;

    const action = RESOURCE_ACTIONS[target.type] || RESOURCE_ACTIONS.small_rock;
    this.collection = {
      target,
      action,
      stage: 'walking',
      elapsed: 0,
      actionElapsed: 0,
      duration: action.prepare + action.work + action.recover
    };

    const endpoint = path.length ? this.iso(path[path.length-1].x,path[path.length-1].y) : null;
    this.setMovementPath(path,endpoint,'collection');
    context.hidden = true;
  };


  const playerItemLabel = item => itemNames[item] || item;
  const positionContext = (clickX, clickY) => {
    context.hidden = false; context.style.left='0px'; context.style.top='0px';
    const bounds=context.getBoundingClientRect();
    context.style.left=`${Math.max(8,Math.min(clickX-bounds.width/2,window.innerWidth-bounds.width-8))}px`;
    context.style.top=`${Math.max(8,Math.min(clickY-bounds.height/2,window.innerHeight-bounds.height-8))}px`;
  };
  const playerButton = (label, callback, accessibleName = label) => {
    const button=document.createElement('button');button.type='button';button.className='resource-action';button.textContent=label;button.setAttribute('aria-label',accessibleName);button.title=accessibleName;button.addEventListener('click',callback);actions.append(button);return button;
  };
  const showPlayerMenu = (username, clickX, clickY) => {
    document.getElementById('object-context-title').textContent=username;
    document.getElementById('object-context-description').textContent='Игрок';
    actions.replaceChildren();
    playerButton('🔍',async()=>{
      try{
        const p=(await window.StoicismSession.api('inspect_player',{username})).player;
        const worn=[['Правая рука',p.equipment?.rightHand],['Левая рука',p.equipment?.leftHand],['Спина',p.equipment?.back]].filter(([,item])=>Boolean(item));
        const rows=worn.map(([slot,item])=>`<div class="remote-info-row"><span>${slot}</span><b>${playerItemLabel(item)}</b></div>`).join('');
        document.getElementById('object-context-description').innerHTML='<b>Экипировано</b>'+(rows||'<div>Нет экипированного снаряжения.</div>');
        actions.replaceChildren();playerButton('Назад',()=>showPlayerMenu(username,clickX,clickY));positionContext(clickX,clickY);
      }catch(e){document.getElementById('object-context-description').textContent=e.message;}
    },'Осмотреть игрока');
    playerButton('Здоровье',async()=>{
      const refresh=async()=>{
        try{
          const p=(await window.StoicismSession.api('inspect_health',{username})).player;
          const names={head:'Голова',torso:'Тело',leftArm:'Левая рука',rightArm:'Правая рука',leftLeg:'Левая нога',rightLeg:'Правая нога',consciousness:'Сознание',blood:'Кровь'};
          const treatable=['torso','leftArm','rightArm','leftLeg','rightLeg'];
          document.getElementById('object-context-description').innerHTML=Object.entries(names).map(([k,n])=>{
            const value=p.health?.[k]??100;
            const button=treatable.includes(k)&&value<100?'<button type="button" data-heal-part="'+k+'" title="Перевязать">🩹</button>':'';
            return '<div class="remote-health-inline"><span>'+n+'</span><b>'+value+'%</b>'+button+'</div>';
          }).join('');
          actions.replaceChildren();
          document.getElementById('object-context-description').querySelectorAll('[data-heal-part]').forEach(button=>button.addEventListener('click',async()=>{
            button.disabled=true;
            try{await window.StoicismSession.api('heal_player',{username,part:button.dataset.healPart});await refresh();}
            catch(e){button.disabled=false;document.getElementById('object-context-description').insertAdjacentText('beforeend',' '+e.message);}
          }));
          playerButton('Назад',()=>showPlayerMenu(username,clickX,clickY));positionContext(clickX,clickY);
        }catch(e){document.getElementById('object-context-description').textContent=e.message;}
      };await refresh();
    });
    playerButton('Обмен',async()=>{
      const slots=inventory.slots.map((s,index)=>s?{...s,index}:null).filter(s=>s&&s.item!=='lehas_staff');
      const desc=document.getElementById('object-context-description');desc.replaceChildren();
      const heading=document.createElement('b');heading.textContent='Что передать';desc.append(heading);
      actions.replaceChildren();const inputs=[];
      for(const slot of slots){const row=document.createElement('label');row.className='trade-item-row';const name=document.createElement('span');name.textContent=(itemIcons[slot.item]||'◇')+' '+playerItemLabel(slot.item)+' ('+slot.amount+')';const input=document.createElement('input');input.type='number';input.min='0';input.max=String(slot.amount);input.value='0';input.inputMode='numeric';row.append(name,input);desc.append(row);inputs.push({slot,input});}
      playerButton('Отправить предложение',async()=>{const items={};for(const {slot,input} of inputs){const n=Math.max(0,Math.min(slot.amount,Number(input.value)||0));if(n)items[slot.item]=(items[slot.item]||0)+n;}if(!Object.keys(items).length){desc.textContent='Выбери хотя бы один предмет.';return;}try{await window.StoicismSession.api('trade_create',{username,items});desc.textContent='Предложение отправлено. Обмен завершится после согласия обоих игроков.';actions.replaceChildren();}catch(e){desc.textContent=e.message;}});
      playerButton('Назад',()=>showPlayerMenu(username,clickX,clickY));positionContext(clickX,clickY);
    });
    positionContext(clickX,clickY);
  };
  const tradeInbox=document.createElement('div');tradeInbox.id='trade-inbox';tradeInbox.hidden=true;document.body.append(tradeInbox);
  let tradePollBusy=false;
  const refreshTrades=async()=>{
    if(tradePollBusy||!window.StoicismSession?.api)return;tradePollBusy=true;
    try{
      const result=await window.StoicismSession.api('trade_list');
      tradeInbox.replaceChildren();
      for(const trade of result.trades||[]){
        const card=document.createElement('div');card.className='trade-offer';
        const title=document.createElement('b');title.textContent=(trade.incoming?'Предложение от ':'Обмен с ')+trade.username;card.append(title);
        const detail=document.createElement('div');detail.textContent=Object.entries(trade.items||{}).map(([k,n])=>playerItemLabel(k)+' × '+n).join(', ');card.append(detail);
        const status=document.createElement('small');status.textContent=trade.myAccepted?'Вы подтвердили':'Ожидает вашего согласия';card.append(status);
        if(!trade.myAccepted){const accept=document.createElement('button');accept.textContent=trade.incoming?'Принять':'Подтвердить обмен';accept.addEventListener('click',async()=>{try{await window.StoicismSession.api('trade_respond',{tradeId:trade.id,accept:true});await refreshTrades();window.StoicismCharacterSave?.();}catch(e){status.textContent=e.message;}});card.append(accept);}
        const cancel=document.createElement('button');cancel.textContent='Отклонить';cancel.addEventListener('click',async()=>{try{await window.StoicismSession.api('trade_respond',{tradeId:trade.id,accept:false});await refreshTrades();}catch(e){status.textContent=e.message;}});card.append(cancel);tradeInbox.append(card);
      }
      tradeInbox.hidden=tradeInbox.childElementCount===0;
    }catch(e){console.warn('Не удалось обновить обмены',e);}finally{tradePollBusy=false;}
  };
  this.refreshTrades = refreshTrades;
  refreshTrades();this.tradePollElapsed=0;
  let characterPollBusy=false;
  const refreshCharacter=async()=>{
    const session=window.StoicismSession;
    if(characterPollBusy||this.characterSaveTimer||!session?.api||session.characterRefreshBusy)return;
    characterPollBusy=true;session.characterRefreshBusy=true;
    try{
      const latest=(await session.api('character_load')).character;
      if(!latest?.updated_at||latest.updated_at===session.characterUpdatedAt)return;
      const previous=window.StoicismHealth?.getState?.()||{};
      let damage=0;
      if(session.characterUpdatedAt&&latest.health){
        for(const key of ['head','torso','leftArm','rightArm','leftLeg','rightLeg'])
          damage+=Math.max(0,(Number(previous[key])||0)-(Number(latest.health[key])||0));
      }
      session.isApplyingRemoteCharacter=true;
      try{
        inventory.restore(latest);
        window.StoicismHealth?.loadPersistedState(latest);
        session.characterUpdatedAt=latest.updated_at;
      }finally{session.isApplyingRemoteCharacter=false;}
      if(damage>0)this.showDamageTaken(damage,'Игрок');
    }catch(error){console.warn('Не удалось обновить состояние персонажа:',error);}
    finally{session.characterRefreshBusy=false;characterPollBusy=false;}
  };
  this.refreshCharacter=refreshCharacter;
  refreshCharacter();this.characterPollElapsed=0;

  this.input.on('pointerdown', p => {
    const world = this.cameras.main.getWorldPoint(p.x, p.y);
    window.dispatchEvent(new Event('stoicism-map-click'));
    // Любое касание игрового мира — новый приказ игрока.
    // Прерываем длительные действия до расчёта маршрута: отменённая задача
    // не должна продолжать прогресс или выдавать предметы во время ходьбы.
    window.StoicismTasks?.cancel('movement');
    if (this.collection) {
      this.collection.target.gathering = false;
      this.collection = null;
      this.setHeroFrame(this.heroDirection8, 0);
    }
    this.taskActionGraphics?.clear();
    this.taskGraphics?.clear();
    this.taskLabel?.setText('');

    const sourceEvent = p.event;
    const clickX = Number.isFinite(sourceEvent?.clientX)
      ? sourceEvent.clientX
      : (sourceEvent?.changedTouches?.[0]?.clientX ?? p.x);
    const clickY = Number.isFinite(sourceEvent?.clientY)
      ? sourceEvent.clientY
      : (sourceEvent?.changedTouches?.[0]?.clientY ?? p.y);

    // Игроки и объекты выбираются прямым нажатием, без отдельного режима.
    const remoteTarget = [...(this.remotePlayers || new Map()).entries()]
      .map(([username, remote]) => ({username, remote}))
      .filter(({remote}) => remote.sprite?.getBounds().contains(world.x, world.y))
      .sort((a, b) => b.remote.sprite.depth - a.remote.sprite.depth)[0];

    if (remoteTarget) {
      if(this.selectingAttack){
        this.combatTarget=remoteTarget.username;
        this.setMovementPath([],null,'combat-start');
        this.combatRepathElapsed=1000;this.combatAttackElapsed=0;
        this.selectingAttack=false;syncActionButtons();
        this.resourceToast.setText('Цель: '+remoteTarget.username).setColor('#f0c27b').setAlpha(1);
        this.toastRemaining=1500;
        context.hidden=true;
      }else if(this.selectingInteraction){
        this.selectingInteraction=false;syncActionButtons();
        showPlayerMenu(remoteTarget.username,clickX,clickY);
      }else{
        const distance=Math.hypot(remoteTarget.remote.x-this.hero.x,remoteTarget.remote.y-this.hero.y);
        if(distance<=180)showPlayerMenu(remoteTarget.username,clickX,clickY);
        else {document.getElementById('object-context-title').textContent=remoteTarget.username;document.getElementById('object-context-description').textContent='Подойди ближе, чтобы взаимодействовать.';actions.replaceChildren();positionContext(clickX,clickY);}
      }
      return;
    }

    // Любое нажатие по миру вместо атаки/взаимодействия отменяет преследование.
    this.combatTarget=null;
    this.selectingAttack=false;
    this.selectingInteraction=false;
    this.setMovementPath([],null,'manual-override');
    syncActionButtons();
    const target = this.objects
      .filter(o => o.active && o.gameObject?.active &&
        o.gameObject.getBounds().contains(world.x, world.y))
      .sort((a, b) => b.gameObject.depth - a.gameObject.depth)[0];

    if (target) {
      context.hidden=true;
      if(target.category==='plant'||target.type==='plant'){
        context.hidden=true;
        return;
      }
      const required = target.type==='boulder' ? equipment.pickaxe
        : target.type==='tree' ? equipment.axe
        : equipment.hands>=2;
      if(!required){
        if(target.type==='boulder'||target.type==='tree'){
          const message=target.type==='boulder'?'Для добычи нужна кирка':'Для добычи нужен топор';
          this.toolRequirementLabel.setText(message).setAlpha(1).setVisible(true);
          this.toolRequirementRemaining=2100;
          this.toolRequirementLabel.setPosition(this.hero.x,this.hero.y-this.hero.displayHeight-12);
        }else{
          this.resourceToast.setText('Нужны свободные руки').setColor('#ed7770').setAlpha(1);
          this.toastRemaining=1800;
        }
        return;
      }
      beginGathering(target);
      return;
    }

    context.hidden = true;
    const cell = this.worldToCell(world.x, world.y);
    if (this.blocked(cell.x, cell.y)) {
      this.setMovementPath([],null,'blocked-destination');
      return;
    }
    const from = this.worldToCell(this.hero.x, this.hero.y);
    const path = this.findPath(from, cell);
    this.setMovementPath(path, path.length ? this.iso(cell.x,cell.y) : null, 'manual');
  });

 }
 iso(x,y){return {x:(x-y)*TW/2+W*TW/2,y:(x+y)*TH/2+40};}
 worldToCell(wx,wy){const a=wx-W*TW/2,b=wy-40;return {x:Math.round(a/TW+b/TH),y:Math.round(b/TH-a/TW)};}
 blocked(x,y){
  if(x<0||x>=W||y<0||y>=H)return true;
  return isOutsideIslandCell(x,y);
 }

 findPath(start,goal){
  const key=(x,y)=>x+','+y;
  const dirs=[
   [1,0,1],[-1,0,1],[0,1,1],[0,-1,1],
   [1,1,Math.SQRT2],[1,-1,Math.SQRT2],
   [-1,1,Math.SQRT2],[-1,-1,Math.SQRT2]
  ];
  const heuristic=(x,y)=>
   Math.max(Math.abs(goal.x-x),Math.abs(goal.y-y))+
   (Math.SQRT2-1)*Math.min(Math.abs(goal.x-x),Math.abs(goal.y-y));

  const open=[{x:start.x,y:start.y,g:0,f:heuristic(start.x,start.y)}];
  const came=new Map();
  const costs=new Map([[key(start.x,start.y),0]]);
  const closed=new Set();
  let found=false;

  while(open.length){
   open.sort((a,b)=>a.f-b.f);
   const c=open.shift(), ck=key(c.x,c.y);
   if(closed.has(ck))continue;
   if(c.x===goal.x&&c.y===goal.y){found=true;break;}
   closed.add(ck);

   for(const [dx,dy,cost] of dirs){
    const x=c.x+dx,y=c.y+dy,k=key(x,y);
    if(this.blocked(x,y)||closed.has(k))continue;

    // Не позволяем проходить по диагонали сквозь углы препятствий.
    if(dx&&dy&&(this.blocked(c.x+dx,c.y)||this.blocked(c.x,c.y+dy)))continue;

    const ng=c.g+cost;
    if(ng>=(costs.get(k)??Infinity))continue;
    costs.set(k,ng);
    came.set(k,ck);
    open.push({x,y,g:ng,f:ng+heuristic(x,y)});
   }
  }

  if(!found)return [];

  const raw=[];
  let k=key(goal.x,goal.y);
  while(k){
   const [x,y]=k.split(',').map(Number);
   raw.push({x,y});
   k=came.get(k);
  }
  raw.reverse();

  // Сглаживаем путь: пропускаем промежуточные клетки,
  // если между точками есть безопасная прямая.
  const clearLine=(a,b)=>{
   const dx=b.x-a.x,dy=b.y-a.y;
   const steps=Math.max(Math.abs(dx),Math.abs(dy))*10;
   let prev={x:a.x,y:a.y};
   for(let i=1;i<=steps;i++){
    const t=i/steps;
    const cur={
     x:Math.round(a.x+dx*t),
     y:Math.round(a.y+dy*t)
    };
    if(this.blocked(cur.x,cur.y))return false;
    if(cur.x!==prev.x&&cur.y!==prev.y){
     if(this.blocked(cur.x,prev.y)||this.blocked(prev.x,cur.y))return false;
    }
    prev=cur;
   }
   return true;
  };

  const smooth=[];
  let anchor=0;
  while(anchor<raw.length-1){
   let far=anchor+1;
   for(let j=raw.length-1;j>anchor+1;j--){
    if(clearLine(raw[anchor],raw[j])){far=j;break;}
   }
   smooth.push(raw[far]);
   anchor=far;
  }
  return smooth;
 }

 update(time, delta) {
  try {
   this.updateFrame(time, delta);

  } catch (error) {
   this.reportGameError?.('Ошибка игрового цикла', error);
   this.scene.pause();
  }
 }

 updateFrame(_, delta) {
  const task = this.collection;

  // Запоминаем, двигался ли персонаж в этом кадре.
  const wasMoving = this.path.length > 0;

  // Движение к объекту.
  if (this.path.length) {
    const dt = Math.min(delta, 40) / 1000;
    const next = this.path[0];
    const p = this.iso(next.x, next.y);
    const tx = p.x;
    const ty = p.y;
    const dx = tx - this.hero.x;
    const dy = ty - this.hero.y;
    const dist = Math.hypot(dx, dy);

    // Направление обновляем и на последнем коротком отрезке, иначе герой
    // останавливался в позе предыдущего сегмента маршрута.
    if (dist > 0.5) {
      const angle = Math.atan2(dy, dx);
      const sector = (Math.round(angle / (Math.PI / 4)) + 8) % 8;
      this.lastMoveDX = dx;
      this.lastMoveDY = dy;
      this.lastMoveDirection8 = DIRECTIONS_8[sector];
      this.heroDirection8 = this.lastMoveDirection8;
      this.heroDirection = CARDINAL_FALLBACK[sector];
    }

    if (dist < 3) {
      this.hero.setPosition(tx, ty);
      this.path.shift();
    } else {
      const step = Math.min(dist, this.speed * dt);
      this.hero.x += dx / dist * step;
      this.hero.y += dy / dist * step;

      this.heroWalkElapsed += delta;
      const frame = 1 + Math.floor(this.heroWalkElapsed / 115) % 4;
      this.setHeroFrame(this.heroDirection8, frame);
      this.heroWalkFrame = frame;
    }
  }

  // После обычного маршрута ставим героя в одну из четырёх базовых стоек
  // по последнему вектору движения. Для сбора и боя направление задаёт цель.
  if (wasMoving && !this.path.length && !this.collection && !this.combatTarget && !this.worldTask) {
    const lastDX = Number.isFinite(this.lastMoveDX) ? this.lastMoveDX : 0;
    const lastDY = Number.isFinite(this.lastMoveDY) ? this.lastMoveDY : 0;
    const cardinalFacing = Math.abs(lastDX) >= Math.abs(lastDY)
      ? (lastDX >= 0 ? 'right' : 'left')
      : (lastDY >= 0 ? 'down' : 'up');
    this.heroDirection = cardinalFacing;
    this.heroDirection8 = cardinalFacing;
    this.setHeroFrame(cardinalFacing, 0);
  }
  if (!this.path.length) {
    this.heroWalkElapsed = 0;
    this.heroWalkFrame = 0;
    if (!this.collection && !this.worldTask) this.setHeroFrame(this.heroDirection8,0);
  }

  // Координата персонажа — точка опоры под ногами.
  // Тень следует за этой точкой независимо от текущего кадра анимации.
  const heroDepth = depthBucket(this.hero.y) + 100;
  if (Math.abs(this.hero.depth - heroDepth) > 0.01) this.hero.setDepth(heroDepth);
  if (Math.abs(this.heroShadow.x - this.hero.x) > 0.01 || Math.abs(this.heroShadow.y - (this.hero.y - 3)) > 0.01) this.heroShadow.setPosition(this.hero.x, this.hero.y - 3);
  const shadowDepth = depthBucket(this.hero.y - 3) + 99;
  if (Math.abs(this.heroShadow.depth - shadowDepth) > 0.01) this.heroShadow.setDepth(shadowDepth);
  if (this.playerNameLabel) {
    const labelX = this.hero.x, labelY = this.hero.y - this.hero.displayHeight - 10;
    if (Math.abs(this.playerNameLabel.x - labelX) > 0.01 || Math.abs(this.playerNameLabel.y - labelY) > 0.01) this.playerNameLabel.setPosition(labelX, labelY);
    const labelDepth = depthBucket(this.hero.y) + 102;
    if (Math.abs(this.playerNameLabel.depth - labelDepth) > 0.01) this.playerNameLabel.setDepth(labelDepth);
    if(this.toolRequirementLabel){
      const messageY=this.hero.y-this.hero.displayHeight-12;
      if(Math.abs(this.toolRequirementLabel.x-this.hero.x)>0.5||Math.abs(this.toolRequirementLabel.y-messageY)>0.5)this.toolRequirementLabel.setPosition(this.hero.x,messageY);
      const messageDepth=this.hero.depth+3;
      if(Math.abs(this.toolRequirementLabel.depth-messageDepth)>1)this.toolRequirementLabel.setDepth(messageDepth);
      if(this.toolRequirementRemaining>0){
        this.toolRequirementRemaining=Math.max(0,this.toolRequirementRemaining-delta);
        this.toolRequirementLabel.setAlpha(Math.min(1,this.toolRequirementRemaining/350));
        if(this.toolRequirementRemaining<=0)this.toolRequirementLabel.setVisible(false);
      }
    }
  }
  if (this.heldToolSprite) {
    const equippedItem = equipment.rightHand;
    const equippedTool = equippedItem === 'pickaxe' ? 'pickaxe'
      : equippedItem === 'axe' ? 'axe'
      : equippedItem === 'lehas_staff' ? 'staff' : null;
    const toolFrame = equippedTool === 'pickaxe' ? 0 : equippedTool === 'axe' ? 1 : 2;
    const offsets = {
      right:[17,-33,35], down_right:[15,-31,55], down:[12,-29,80],
      down_left:[-10,-30,115], left:[-17,-33,145],
      up_left:[-14,-39,205], up:[-2,-42,260], up_right:[14,-39,315]
    };
    const [ox,oy,angle] = offsets[this.heroDirection8] || offsets.down;
    if (equippedTool) {
      this.heldToolSprite.setTexture('held_tools', toolFrame);
      const swinging = this.collection?.stage === 'working'
        && ['mine','chop'].includes(this.collection.action.kind);
      this.heldToolSprite
        .setPosition(this.hero.x + ox, this.hero.y + oy)
        .setScale(1.08)
        .setAngle(angle + (swinging ? Math.sin(this.collection.elapsed / 75) * 48 : 0))
        .setDepth(depthBucket(this.hero.y) + 103)
        .setVisible(true);
    } else {
      this.heldToolSprite.setVisible(false);
    }
  }
  // Плавно подтягиваем удалённых персонажей к последним серверным координатам.
  const remoteNow = performance.now();
  for (const remote of this.remotePlayers?.values() || []) {
    const elapsed = remoteNow - (remote.segmentStarted || remoteNow);
    const t = Math.max(0, Math.min(1, elapsed / (remote.segmentDuration || 1900)));
    const eased = t * t * (3 - 2 * t);
    remote.x = (remote.fromX ?? remote.x) + (remote.targetX - (remote.fromX ?? remote.x)) * eased;
    remote.y = (remote.fromY ?? remote.y) + (remote.targetY - (remote.fromY ?? remote.y)) * eased;
    const distance = Math.hypot(remote.targetX - remote.x, remote.targetY - remote.y);
    if (Math.abs(remote.sprite.x - remote.x) > 0.01 || Math.abs(remote.sprite.y - remote.y) > 0.01) remote.sprite.setPosition(remote.x, remote.y);
    const remoteDepth = depthBucket(remote.y) + 100;
    if (remote.sprite.depth !== remoteDepth) remote.sprite.setDepth(remoteDepth);
    if (Math.abs(remote.shadow.x - remote.x) > 0.01 || Math.abs(remote.shadow.y - (remote.y - 3)) > 0.01) remote.shadow.setPosition(remote.x, remote.y - 3);
    const remoteShadowDepth = depthBucket(remote.y - 3) + 99;
    if (remote.shadow.depth !== remoteShadowDepth) remote.shadow.setDepth(remoteShadowDepth);
    const remoteLabelY = remote.y - remote.sprite.displayHeight - 10;
    if (Math.abs(remote.label.x - remote.x) > 0.01 || Math.abs(remote.label.y - remoteLabelY) > 0.01) remote.label.setPosition(remote.x, remoteLabelY);
    const remoteLabelDepth = depthBucket(remote.y) + 102;
    if (remote.label.depth !== remoteLabelDepth) remote.label.setDepth(remoteLabelDepth);
    const cardinal = ({
      up: 'up', up_right: 'right', right: 'right', down_right: 'down',
      down: 'down', down_left: 'left', left: 'left', up_left: 'up'
    })[remote.direction] || 'down';
    const moving = distance > 2;
    const frame = moving ? 1 + Math.floor(performance.now() / 115) % 4 : 0;
    const diagonal = moving ? remote.direction : cardinal;
    const remoteRow=this.diagonalDirectionRow(diagonal);
    if(remoteRow>=0&&this.textures.exists('hero_diagonal')) remote.sprite.setTexture('hero_diagonal',remoteRow*5+frame);
    else {
      const key=this.textures.exists(`hero_${diagonal}_${frame}`)?`hero_${diagonal}_${frame}`:`hero_${cardinal}_${frame}`;
      if(remote.sprite.texture.key!==key)remote.sprite.setTexture(key);
    }
  }

  // Преследование выбранного игрока и серверная атака с кулдауном.
  if(this.combatTarget){
    const target=this.remotePlayers?.get(this.combatTarget);
    if(!target){this.combatTarget=null;this.setMovementPath([],null,'combat-target-lost');}
    else {
    this.combatRepathElapsed=(this.combatRepathElapsed||0)+delta;
    this.combatAttackElapsed=(this.combatAttackElapsed||0)+delta;
    const distance=Math.hypot(target.x-this.hero.x,target.y-this.hero.y);
    if(distance>62&&this.combatRepathElapsed>=850){
      this.combatRepathElapsed=0;
      const from=this.worldToCell(this.hero.x,this.hero.y);
      const targetCell=this.worldToCell(target.x,target.y);
      const candidates=[];
      for(let dy=-1;dy<=1;dy++)for(let dx=-1;dx<=1;dx++){
        if(!dx&&!dy)continue;
        const x=targetCell.x+dx,y=targetCell.y+dy;
        if(this.blocked(x,y))continue;
        const path=this.findPath(from,{x,y});
        if(path.length)candidates.push(path);
      }
      candidates.sort((a,b)=>a.length-b.length);
      if(candidates.length){
        const route=candidates[0];
        const endpoint=this.iso(route[route.length-1].x,route[route.length-1].y);
        this.setMovementPath(route,endpoint,'combat');
      }else{
        this.setMovementPath([],null,'combat-unreachable');
      }
    }
    if(distance<=62&&this.combatAttackElapsed>=1050&&this.combatAttackElapsed<1350){
      this.setHeroFrame(this.heroDirection8,1+(Math.floor(this.combatAttackElapsed/80)%4));
    }
    if(distance<=62&&this.combatAttackElapsed>=1350&&window.StoicismSession?.api){
      this.spawnCombatSlash(target);
      this.combatAttackElapsed=0;
      const parts=['torso','leftArm','rightArm','leftLeg','rightLeg'];
      const part=parts[Math.floor(Math.random()*parts.length)];
      window.StoicismSession.api('attack_player',{username:this.combatTarget,part})
        .then(result=>{this.showDamageDealt(result.username||this.combatTarget,result.damage);})
        .catch(error=>{if(/PLAYER_NOT_NEARBY/.test(error.message||''))console.warn('Цель атаки вне досягаемости');});
    }
    }
  }

  this.presenceElapsed = (this.presenceElapsed || 0) + delta;
  this.tradePollElapsed = (this.tradePollElapsed || 0) + delta;
  if(this.tradePollElapsed>=10000){this.tradePollElapsed=0;this.refreshTrades?.();}
  this.characterPollElapsed=(this.characterPollElapsed||0)+delta;
  if(this.characterPollElapsed>=2500){this.characterPollElapsed=0;this.refreshCharacter?.();}
  if (this.presenceElapsed >= 2000) {
    this.presenceElapsed = 0;
    this.syncPresence?.();
  }

  this.saveElapsed = (this.saveElapsed || 0) + delta;
  if (this.saveElapsed >= 15000) {
    this.saveElapsed = 0;
    this.persistPosition?.();
  }

  // Кактусы наносят урон при соприкосновении с телом персонажа.
  this.cactusDamageCooldown = Math.max(0, this.cactusDamageCooldown - delta);

  this.cactusCheckElapsed = (this.cactusCheckElapsed || 0) + delta;
  if (wasMoving && this.cactusDamageCooldown <= 0 && this.cactusCheckElapsed >= 100) {
    this.cactusCheckElapsed = 0;
    // Проверяем только физическую близость точек опоры: большие прозрачные
    // поля спрайтов больше не вызывают урон на расстоянии.
    const heroCell = this.worldToCell(this.hero.x, this.hero.y);
    let touchingCactus = null;
    for (let cy = heroCell.y - 2; cy <= heroCell.y + 2 && !touchingCactus; cy++) {
      for (let cx = heroCell.x - 2; cx <= heroCell.x + 2 && !touchingCactus; cx++) {
        const candidates = this.resourceSpatialIndex.get(`${cx},${cy}`) || [];
        for (const obj of candidates) {
          if (!obj.active || obj.category !== 'plant' || !obj.gameObject?.active) continue;
          const contactRadius = 15 + Math.min(9, obj.gameObject.displayWidth * 0.10);
          if (Math.hypot(this.hero.x - obj.x, this.hero.y - 2 - obj.y) <= contactRadius) {
            touchingCactus = obj;
            break;
          }
        }
      }
    }

    if (touchingCactus) {
      const hits = 1 + Math.floor(Math.random() * 3);
      const bodyParts = ['torso', 'leftArm', 'rightArm', 'leftLeg', 'rightLeg'];

      let totalDamage=0;
      for (let i = 0; i < hits; i++) {
        const part = bodyParts[Math.floor(Math.random() * bodyParts.length)];
        const damage = 1 + Math.floor(Math.random() * 2);
        totalDamage+=damage;
        window.StoicismHealth?.damagePart(part, damage);
      }
      this.showDamageTaken(totalDamage,'Кактус');
      const phrases = this.cactusMessages;
      const phrase = phrases[Math.floor(Math.random() * phrases.length)];
      this.cactusMessageTarget = touchingCactus;
      this.cactusMessage.setText(phrase).setAlpha(1);
      this.cactusMessageRemaining = 2300;
      this.cactusDamageCooldown = 1000;
    }
  }

  // Проверяем таймеры респавна четыре раза в секунду вместо каждого кадра.
  this.respawnCheckElapsed = (this.respawnCheckElapsed || 0) + delta;
  if (this.respawnCheckElapsed >= 250) {
    const respawnDelta = this.respawnCheckElapsed;
    this.respawnCheckElapsed = 0;
    // Возвращаем собранные ресурсы через 30 секунд в новом свободном месте.
    for (const obj of this.objects) {
    if (obj.active || obj.respawnTimer === null) continue;

    obj.respawnTimer -= respawnDelta;
    if (obj.respawnTimer > 0) continue;

    let location = null;

    for (let attempt = 0; attempt < 250; attempt++) {
      const x = 2 + Math.floor(Math.random() * (W - 4));
      const y = 2 + Math.floor(Math.random() * (H - 4));

      if (this.blocked(x, y)) continue;
      if (Math.hypot(x - 10, y - 20) < 5) continue;

      const footprint = obj.category === 'tree' ? 2 : 1;
      let touchesWater = false;

      for (let oy = -footprint; oy <= footprint && !touchesWater; oy++) {
        for (let ox = -footprint; ox <= footprint; ox++) {
          const yy = y + oy;
          const xx = x + ox;

          if (
            yy < 0 || yy >= H || xx < 0 || xx >= W ||
            this.map[yy][xx] === 'water0'
          ) {
            touchesWater = true;
            break;
          }
        }
      }

      if (touchesWater) continue;

      const point = this.iso(x, y);

      // Не ставим ресурс рядом с другими объектами или игроком.
      const tooCloseToObject = this.objects.some(other =>
        other !== obj &&
        other.active &&
        Math.hypot(point.x - other.x, point.y + 5 - other.y) < 75
      );

      if (tooCloseToObject) continue;

      if (Math.hypot(point.x - this.hero.x, point.y - 8 - this.hero.y) < 150) {
        continue;
      }

      location = { x, y, point };
      break;
    }

    if (!location) continue;

    const { x, y, point } = location;
    const image = this.add.image(point.x, point.y + 5, obj.sprite)
      .setOrigin(.5, .9)
      .setScale(obj.renderScale)
      .setAngle(obj.angle)
      .setDepth((point.y + 5) * 10 + x * .01);

    this.unindexResourceObject(obj);
    obj.cellX = x;
    obj.cellY = y;
    this.indexResourceObject(obj);
    obj.x = point.x;
    obj.y = point.y + 5;
    obj.gameObject = image;
    obj.active = true;
    obj.gathering = false;
    obj.respawnTimer = null;
    }
  }



  let activeLabel = '';
  let activeProgress = 0;
  let canCancel = false;

  // Действия с ресурсами: подход, разворот, подготовка, работа и восстановление.
  if (this.collection) {
    const gathering = this.collection;
    const action = gathering.action;

    if (!gathering.target.active || !gathering.target.gameObject?.active) {
      gathering.target.gathering = false;
      this.collection = null;
      this.setHeroFrame(this.heroDirection8,0);
    } else {
      if (gathering.stage === 'walking' && this.path.length === 0) {
        const faceX = gathering.target.x - this.hero.x;
        const faceY = gathering.target.y - this.hero.y;
        const angle = Math.atan2(faceY, faceX);
        const sector = (Math.round(angle / (Math.PI / 4)) + 8) % 8;

        this.heroDirection8 = DIRECTIONS_8[sector];
        this.heroDirection = CARDINAL_FALLBACK[sector];
        gathering.stage = 'turning';
        gathering.elapsed = 0;
        this.setHeroFrame(this.heroDirection8,0);
      } else if (gathering.stage === 'turning') {
        gathering.elapsed += delta;
        if (gathering.elapsed >= 180) {
          gathering.stage = 'preparing';
          gathering.elapsed = 0;
        }
      } else if (
        gathering.stage === 'preparing' ||
        gathering.stage === 'working' ||
        gathering.stage === 'recovering'
      ) {
        gathering.elapsed += delta;
        gathering.actionElapsed += delta;

        const phaseDuration = gathering.stage === 'preparing'
          ? action.prepare
          : gathering.stage === 'working'
            ? action.work
            : action.recover;

        let frame;
        if (gathering.stage === 'preparing') {
          frame = Math.min(2, Math.floor(gathering.elapsed / (action.prepare / 3)));
        } else if (gathering.stage === 'working') {
          frame = 3 + Math.min(5, Math.floor(gathering.elapsed / (action.work / 6)));
        } else {
          frame = 9 + Math.min(1, Math.floor(gathering.elapsed / (action.recover / 2)));
        }

        // Кадры действий подключаются по соглашению:
        // hero_<gather|mine|chop>_<direction>_<frame>.
        // Если комплект ещё не добавлен, оставляем штатную стойку без фальшивой анимации.
        // Не подменяем рабочее действие циклом ходьбы: оставляем стойку
        // выбранного направления и показываем подготовку/удар отдельной анимацией.
        this.setHeroFrame(this.heroDirection8, 0);
        if (gathering.stage === 'preparing') {
          this.hero.setAngle(-3.5);
        } else if (gathering.stage === 'working') {
          this.hero.setAngle(Math.sin(gathering.elapsed / 75) * 6.5);
        } else {
          this.hero.setAngle(1.5 * (1 - gathering.elapsed / action.recover));
        }
        if(gathering.stage==='working'){
          const impactBucket=Math.floor(gathering.elapsed/260);
          if(gathering.lastImpactBucket!==impactBucket){gathering.lastImpactBucket=impactBucket;this.spawnResourceImpact(gathering);}
        }

        if (gathering.elapsed >= phaseDuration) {
          if (gathering.stage === 'preparing') {
            gathering.stage = 'working';
          } else if (gathering.stage === 'working') {
            gathering.stage = 'recovering';
          }
          gathering.elapsed = 0;
        }

        activeLabel = action.label;
        activeProgress = Math.min(1, gathering.actionElapsed / gathering.duration);
      }
    }
  }

  // Крафт и применение бинта.
  if (this.worldTask) {
    const action = this.worldTask;
    action.elapsed += delta;
    action.animationElapsed += delta;
    // Крафт и лечение используют отдельную процедурную анимацию рук,
    // а не цикл ходьбы.
    this.setHeroFrame(this.heroDirection8,0);
    if (action.kind === 'craft') {
      this.hero.setAngle(Math.sin(action.animationElapsed / 145) * 2.2);
    } else if (action.kind === 'heal') {
      this.hero.setAngle(-1.5 + Math.sin(action.animationElapsed / 210) * 1.5);
    }
    activeLabel = action.label;
    activeProgress = Math.min(1, action.elapsed / action.duration);
    canCancel = true;

    if (activeProgress >= 1) {
      this.worldTask = null;
      action.onComplete?.();
      activeLabel = '';
    }
  }

  // Отдельные визуальные действия без верстака: ручной крафт, лечение и удар.
  this.taskActionGraphics.clear();
  this.taskActionGraphics.setDepth(depthBucket(this.hero.y)+104);
  if (this.collection && this.collection.stage !== 'walking' && this.collection.stage !== 'turning') {
    const gathering = this.collection;
    const g = this.taskActionGraphics;
    const target = gathering.target;
    const angle = Math.atan2(target.y - this.hero.y, target.x - this.hero.x);
    const swing = Math.sin(gathering.elapsed / 75);
    const cx = this.hero.x + Math.cos(angle) * 17;
    const cy = this.hero.y - this.hero.displayHeight * 0.48 + Math.sin(angle) * 4;
    if (gathering.stage === 'working') {
      const tint = gathering.action.kind === 'mine' ? 0xc2cbce : gathering.action.kind === 'chop' ? 0xd2a16d : 0xa7c77c;
      g.lineStyle(3, tint, 0.9);
      g.beginPath();
      g.arc(cx, cy, 15, angle - 0.8 + swing * 0.28, angle + 0.8 + swing * 0.28, false);
      g.strokePath();
      g.fillStyle(tint, 0.85);
      g.fillCircle(cx + Math.cos(angle + swing) * 10, cy + Math.sin(angle + swing) * 7, 2);
    } else {
      g.lineStyle(2, 0xc4a574, 0.7);
      g.beginPath();
      g.arc(cx, cy, 8, angle - 0.5, angle + 0.5, false);
      g.strokePath();
    }
  } else if (this.worldTask?.kind === 'craft') {
    const g = this.taskActionGraphics;
    const t = this.worldTask.animationElapsed;
    const handY = this.hero.y - this.hero.displayHeight * 0.47;
    const pulse = Math.sin(t / 95);
    const side = Math.sin(t / 135) * 4;
    // Материал и руки находятся перед персонажем; никакой стол/верстак не рисуется.
    g.lineStyle(3, 0x9c7048, 0.95);
    g.lineBetween(this.hero.x - 8 + side, handY + 4, this.hero.x + 7 - side, handY + 3);
    g.fillStyle(0xd7b77d, 0.95);
    g.fillCircle(this.hero.x + side, handY + pulse * 3, 3);
    g.fillStyle(0xf0c77a, 0.85);
    g.fillCircle(this.hero.x + Math.sin(t / 75) * 7, handY - 7 - Math.abs(pulse) * 4, 1.8);
    g.fillCircle(this.hero.x - Math.sin(t / 82) * 6, handY - 5 - Math.abs(pulse) * 3, 1.4);
  } else if (this.worldTask?.kind === 'heal') {
    const g = this.taskActionGraphics;
    const t = this.worldTask.animationElapsed;
    const handX = this.hero.x + 10 + Math.sin(t / 190) * 3;
    const handY = this.hero.y - this.hero.displayHeight * 0.46;
    const wrap = (t / 520) % 1;
    g.lineStyle(3, 0xe9dfc8, 0.95);
    g.beginPath();
    g.arc(handX, handY, 7 + wrap * 4, wrap * Math.PI * 2, wrap * Math.PI * 2 + Math.PI * 1.35, false);
    g.strokePath();
    g.lineStyle(2, 0x6c4b35, 0.9);
    g.lineBetween(handX - 5, handY, handX + 5, handY);
    g.lineBetween(handX, handY - 5, handX, handY + 5);
    g.fillStyle(0xe9dfc8, 0.9);
    g.fillCircle(handX + Math.cos(t / 120) * 4, handY + Math.sin(t / 120) * 3, 2);
  } else if (!this.worldTask && !this.collection) {
    this.hero.setAngle(0);
  }

  // Дублирующий экранный HUD скрыт: единый прогресс отображается под персонажем.
  this.taskHud.hidden = true;
  this.taskCancelButton.hidden = true;
  if(this.worldTask){
    this.taskHudLabel.textContent=this.worldTask.label;
    this.taskHudFill.style.width=`${Math.round(activeProgress*100)}%`;
  }

  if (activeLabel) {
    this.taskGraphicsActive = true;
    const barWidth = 42;
    const barHeight = 5;
    const radius = 2.5;

    // Все длительные действия показывают прогресс под ногами героя:
    // крафт, лечение, сбор и будущие действия используют одну точку привязки.
    const barX = this.hero.x - barWidth / 2;
    const barY = this.hero.y + 8;

    const graphics = this.taskGraphics;
    const drawKey = `${activeLabel}:${Math.floor(activeProgress * 20)}:${Math.round(barX)}:${Math.round(barY)}`;
    if (this.taskGraphicsCache !== drawKey) {
      graphics.clear();
      graphics.fillStyle(0x171412, 0.9);
      graphics.fillRoundedRect(barX, barY, barWidth, barHeight, radius);

      if (activeProgress > 0) {
        graphics.fillStyle(
          activeLabel === 'Сбор ресурсов' ? 0xc3a16b : 0x79c66b,
          1
        );
        graphics.fillRoundedRect(
          barX, barY,
          Math.max(barHeight, barWidth * activeProgress),
          barHeight, radius
        );
      }

      graphics.lineStyle(1, 0x8b7861, 0.95);
      graphics.strokeRoundedRect(barX, barY, barWidth, barHeight, radius);
      this.taskGraphicsCache = drawKey;
    }

    if (this.taskLabel.text !== activeLabel) this.taskLabel.setText(activeLabel);
    this.taskLabel
      .setPosition(barX + barWidth / 2, barY - 3)
      .setVisible(true);

    this.taskCancelLabel
      .setPosition(barX + barWidth + 10, barY + barHeight / 2)
      .setVisible(canCancel);
  } else {
    if (this.taskGraphicsActive) {
      this.taskGraphics.clear();
      this.taskGraphicsActive = false;
      this.taskGraphicsCache = null;
    }
    this.taskLabel.setText('').setVisible(false);
    this.taskCancelLabel.setVisible(false);
  }

  // Красный силуэт повторяет текущий кадр и положение героя на Canvas renderer.
  if(this.damageHeroRemaining>0&&this.damageHeroOverlay?.active&&this.hero?.active){
    this.damageHeroRemaining=Math.max(0,this.damageHeroRemaining-delta);
    const currentKey=this.hero.texture.key;
    const tintedKey=`__damage_${currentKey}`;
    if(!this.textures.exists(tintedKey))this.prepareDamageTextures(currentKey);
    if(this.textures.exists(tintedKey))this.damageHeroOverlay.setTexture(tintedKey);
    this.damageHeroOverlay.setPosition(this.hero.x,this.hero.y)
      .setOrigin(this.hero.originX,this.hero.originY)
      .setScale(this.hero.scaleX,this.hero.scaleY)
      .setFlip(this.hero.flipX,this.hero.flipY)
      .setDepth(this.hero.depth+.5)
      .setAlpha(Math.min(.82,this.damageHeroRemaining/100));
    if(this.damageHeroRemaining<=0)this.damageHeroOverlay.setVisible(false);
  }
  if(this.cactusMessageRemaining>0){
    this.cactusMessageRemaining=Math.max(0,this.cactusMessageRemaining-delta);
    const cactus=this.cactusMessageTarget;
    if(cactus?.gameObject?.active){
      this.cactusMessage.setPosition(cactus.x,cactus.y-cactus.gameObject.displayHeight-12)
        .setAlpha(Math.min(1,this.cactusMessageRemaining/500));
    }else{
      this.cactusMessage.setAlpha(0);
      this.cactusMessageRemaining=0;
    }
  }

  if (!this.collection || this.collection.stage !== 'recovering') return;
  if (activeProgress < 1) return;

  // Снимаем блокировку управления до выдачи предметов и удаления объекта.
  // Если один из побочных вызовов завершится ошибкой, игрок не останется
  // навсегда в состоянии сбора: обработчик карты проверяет this.collection.
  const completedCollection = this.collection;
  this.collection = null;
  const target = completedCollection.target;
  let rewards = {};

  if (target.type === 'small_rock') {
    rewards.stone = 1;
  } else if (target.type === 'boulder') {
    rewards.stone = 3;
  } else if (target.type === 'tree') {
    rewards.wood = 1;
    const branches = Math.floor(Math.random() * 3);
    const straw = Math.floor(Math.random() * 3);
    if (branches) rewards.branch = branches;
    if (straw) rewards.straw = straw;
  } else if (target.type === 'bush') {
    const branches = Math.floor(Math.random() * 2);
    const straw = Math.floor(Math.random() * 2);

    if (branches) rewards.branch = branches;
    if (straw) rewards.straw = straw;

    if (!branches && !straw) {
      if (Math.random() < 0.5) rewards.branch = 1;
      else rewards.straw = 1;
    }
  }

  try {
    if (!inventory.addMany(rewards)) {
      this.showResourceToast({}, false);
      return;
    }

    // Помечаем ресурс использованным до визуального удаления, чтобы
    // исключить повторную выдачу при ошибке в графической очистке.
    target.active = false;
    target.gathering = false;
    target.respawnTimer = 30000;
    const gameObject = target.gameObject;
    target.gameObject = null;
    if (gameObject?.active) gameObject.destroy();

    this.showResourceToast(rewards, true);
  } catch (error) {
    console.error('Ошибка при завершении сбора ресурса:', error);
    target.gathering = false;
    this.showResourceToast({}, false);
  } finally {
    target.gathering = false;
    this.collection = null;
    const idleKey = `hero_${this.heroDirection}_0`;
    if (this.textures.exists(idleKey)) this.hero.setTexture(idleKey);
  }
 }

}
const isAndroidTelegram=/Android.*Telegram/i.test(navigator.userAgent);
new Phaser.Game({type:isAndroidTelegram?Phaser.CANVAS:Phaser.AUTO,parent:'game',width:window.innerWidth,height:window.innerHeight,resolution:isAndroidTelegram?0.65:1,pixelArt:true,render:{antialias:false,roundPixels:true},backgroundColor:'#17191a',scale:{mode:Phaser.Scale.RESIZE,autoCenter:Phaser.Scale.CENTER_BOTH},scene:[Desert]});
