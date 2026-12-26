import Phaser from 'phaser';
import './style.css';
const TW=52,TH=26,W=60,H=48;
class Desert extends Phaser.Scene{
 preload(){
  this.load.setBaseURL(import.meta.env.BASE_URL);
  this.load.image('bridge','assets/desert_wilderness/bridge/bridge_diagonal.png');
  this.load.image('water_pool','assets/desert_wilderness/water/water_pool.png');
  this.load.image('water_shore_cove','assets/desert_wilderness/water/water_shore_cove.png');
  this.load.image('rocky_sand_bank','assets/desert_wilderness/water/rocky_sand_bank.png');
  this.load.image('desert_ground','assets/tiles/desert_ground.png');
  this.load.image('bridge_whole','assets/tiles/bridge_whole.png');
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
  for(const d of ['down','up','left','right'])
   this.load.image('hero_'+d,`assets/player/${d}.png`);
 }
 create(){
  this.cameras.main.setBackgroundColor('#b98b55');
  this.map=[]; this.objects=[];
  const riverX=y=>24+3.5*Math.sin(y*.18);
  // Карта сохраняет прежние координаты и логику проходимости.
  this.map=[];
  for(let y=0;y<H;y++){
   this.map[y]=[];
   for(let x=0;x<W;x++){
    const outside=((x-30)/28.5)**2+((y-24)/22.5)**2>1;
    const water=outside||Math.abs(x-riverX(y))<=1;
    this.map[y][x]=water?'water0':'sand0';
   }
  }
  // Единая поверхность вместо отдельных ромбовых тайлов.
  this.add.image(312,27,'desert_ground')
   .setOrigin(0,0)
   .setDepth(-1000);

  // Естественное русло: прозрачные водные фрагменты с каменистыми берегами.
  // Рисуются над землёй, но под мостом и всеми объектами.
  for(const wy of [5,14,24,34,43]){
   const wp=this.iso(Math.round(riverX(wy)),wy);
   this.add.image(wp.x,wp.y+10,'water_05')
    .setOrigin(0.5,1)
    .setFlipX(true)
    .setScale(.78)
    .setAngle(18)
    .setDepth(-900+wy);
  }

  const bridgeY=24;
  const bridgeCenter=Math.round(riverX(bridgeY));
  const bridgePoint=this.iso(bridgeCenter,bridgeY);
  this.add.image(bridgePoint.x,bridgePoint.y-2,'bridge')
   .setOrigin(0.5,0.5)
   .setScale(0.42)
   .setDepth((bridgePoint.y-22)*10+bridgeCenter*.01);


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
    if(Math.abs(x-riverX(y))<3)continue;
    if(Math.hypot(x-10,y-20)<5)continue;
    if(y===24&&Math.abs(x-riverX(24))<4)continue;

    // Медленно меняющаяся плотность создаёт естественные скопления.
    const cluster=(Math.sin(x*.31+y*.17)+Math.cos(y*.27-x*.13)+2)/4;
    const density=.012+cluster*.075;
    if(r>density)continue;

    const typeRoll=(hash(x,y,41)%100);
    let type=typeRoll<33?'rock':typeRoll<65?'plant':typeRoll<94?'bush':'tree';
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
    const obj=this.add.image(p.x,p.y+5,name)
     .setOrigin(.5,.9)
     .setScale(scale * (type==='tree' ? 0.72 : type==='plant' ? 0.80 : type==='rock' ? 0.85 : 0.90))
     .setDepth((p.y+5)*10+x*.01);

    // Небольшой случайный поворот для природной нерегулярности.
    obj.setAngle(((hash(x,y,151)%9)-4)*2);
   }
  }
  let start=this.iso(10,20);this.hero=this.add.image(start.x,start.y-13,'hero_down').setDepth((start.y+12)*10+100);this.hero.setScale(.95);this.speed=137.18;
  this.cameras.main.startFollow(this.hero,true,.08,.08);this.cameras.main.setZoom(1.0);
  this.path=[];this.input.on('pointerdown',p=>{const world=this.cameras.main.getWorldPoint(p.x,p.y);const cell=this.worldToCell(world.x,world.y);if(this.blocked(cell.x,cell.y))return;const from=this.worldToCell(this.hero.x,this.hero.y+13);this.path=this.findPath(from,cell);});
 }
 iso(x,y){return {x:(x-y)*TW/2+W*TW/2,y:(x+y)*TH/2+40};}
 worldToCell(wx,wy){const a=wx-W*TW/2,b=wy-40;return {x:Math.round(a/TW+b/TH),y:Math.round(b/TH-a/TW)};}
 blocked(x,y){
  if(x<0||x>=W||y<0||y>=H)return true;
  const outside=((x-30)/28.5)**2+((y-24)/22.5)**2>1;
  const rx=24+3.5*Math.sin(y*.18);
  return outside || (Math.abs(x-rx)<=1 && y!==24);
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
 update(_,delta){if(!this.path.length)return;let dt=Math.min(delta,40)/1000;const next=this.path[0],p=this.iso(next.x,next.y);const tx=p.x,ty=p.y-13;const dx=tx-this.hero.x,dy=ty-this.hero.y,dist=Math.hypot(dx,dy);if(dist<3){this.hero.setPosition(tx,ty);this.path.shift();return;}const step=Math.min(dist,this.speed*dt);this.hero.x+=dx/dist*step;this.hero.y+=dy/dist*step;this.hero.setDepth((this.hero.y+12)*10+100);if(Math.abs(dx)>Math.abs(dy))this.hero.setTexture(dx<0?'hero_left':'hero_right');else this.hero.setTexture(dy<0?'hero_up':'hero_down');}
}
new Phaser.Game({type:Phaser.AUTO,parent:'game',width:window.innerWidth,height:window.innerHeight,pixelArt:true,backgroundColor:'#17191a',scale:{mode:Phaser.Scale.RESIZE,autoCenter:Phaser.Scale.CENTER_BOTH},scene:[Desert]});
