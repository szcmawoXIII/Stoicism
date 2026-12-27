export const playerCondition = { hands:100, legs:100, body:100 };

export const equipment = {
  hands:2, rightHand:null, leftHand:null, back:null,
  get axe(){ return this.rightHand==='axe'; },
  get pickaxe(){ return this.rightHand==='pickaxe' && this.leftHand==='pickaxe'; },
  get staff(){ return this.rightHand==='lehas_staff' && this.leftHand==='lehas_staff'; },
  get bag(){ return this.back==='satchel'; }
};

export const itemNames = {
  stone:'Камень', branch:'Палка', straw:'Сено', rope:'Верёвка',
  pickaxe:'Каменная кирка', axe:'Топор', wood:'Древесина', bandage:'Бинт',
  lehas_staff:'Посох Лёхи', satchel:'Вещь-мешок'
};
export const itemIcons = {
  stone:'🪨', branch:'🪵', straw:'🌾', rope:'〰️', pickaxe:'⛏️',
  axe:'🪓', wood:'🪵', bandage:'🩹', lehas_staff:'🪄', satchel:'🎒'
};
export const itemDescriptions = {
  stone:'Обычный камень. Используется в простых инструментах.',
  branch:'Сухая ветка для рукоятей и простых конструкций.',
  straw:'Сухое сено для изготовления верёвок, бинтов и мешков.',
  rope:'Прочная верёвка ручной работы.',
  pickaxe:'Каменный инструмент для добычи крупных залежей.',
  axe:'Простой топор для рубки деревьев.',
  wood:'Древесина после рубки деревьев.',
  bandage:'Бинт для постепенного восстановления повреждённой части тела.',
  lehas_staff:'Личный тестовый посох. -30% урона.',
  satchel:'Полевой мешок. При ношении на спине добавляет 5 ячеек инвентаря.'
};

function removeFrom(slots,item,amount){
  const total=slots.reduce((sum,slot)=>sum+(slot?.item===item?slot.amount:0),0);
  if(total<amount)return false;
  let left=amount;
  for(let i=0;i<slots.length&&left>0;i++){
    const slot=slots[i]; if(!slot||slot.item!==item)continue;
    const removed=Math.min(left,slot.amount);slot.amount-=removed;left-=removed;
    if(slot.amount<=0)slots[i]=null;
  }
  return true;
}
function addTo(slots,item,amount,maxSlots=10){
  let left=amount;
  for(const slot of slots.slice(0,maxSlots)){
    if(slot&&slot.item===item&&slot.amount<10){
      const added=Math.min(left,10-slot.amount);slot.amount+=added;left-=added;
      if(!left)return true;
    }
  }
  while(left>0){
    const index=slots.findIndex((slot,i)=>i<maxSlots&&slot===null);
    if(index===-1)return false;
    const added=Math.min(left,10);slots[index]={item,amount:added};left-=added;
  }
  return true;
}
function changed(){window.dispatchEvent(new Event('stoicism-inventory-change'));}

export const inventory={
  slots:Array(16).fill(null),
  get capacity(){const ownsStaff=this.slots.some(slot=>slot?.item==='lehas_staff')||equipment.staff;return 10+(ownsStaff?1:0)+(equipment.bag?5:0);},
  restore(data){
    if(!data)return;
    if(Array.isArray(data.inventory)&&[10,11,15,16].includes(data.inventory.length)){
      this.slots=[...data.inventory,...Array(Math.max(0,16-data.inventory.length)).fill(null)].slice(0,16)
        .map(slot=>slot&&typeof slot.item==='string'&&Number.isInteger(slot.amount)?{...slot}:null);
    }
    if(data.equipment){
      equipment.rightHand=['axe','pickaxe','lehas_staff'].includes(data.equipment.rightHand)?data.equipment.rightHand:null;
      equipment.leftHand=['pickaxe','lehas_staff'].includes(data.equipment.leftHand)?data.equipment.leftHand:null;
      equipment.back=data.equipment.back==='satchel'?'satchel':null;
      if(['pickaxe','lehas_staff'].includes(equipment.rightHand))equipment.leftHand=equipment.rightHand;
    }
    const capacity=this.capacity;
    this.slots=[...this.slots.slice(0,capacity),...Array(16-capacity).fill(null)];
    changed();
  },
  serialize(){
    const slots=this.slots.slice(0,this.capacity);
    return {inventory:slots.map(slot=>slot?{...slot}:null),equipment:{rightHand:equipment.rightHand,leftHand:equipment.leftHand,back:equipment.back}};
  },
  count(item){return this.slots.reduce((sum,slot)=>sum+(slot?.item===item?slot.amount:0),0);},
  has(items){return Object.entries(items).every(([item,amount])=>this.count(item)>=amount);},
  canAdd(items){
    const copy=this.slots.map(slot=>slot?{...slot}:null);
    for(const [item,amount] of Object.entries(items))if(!addTo(copy,item,amount,this.capacity))return false;
    return true;
  },
  addMany(items){
    const copy=this.slots.map(slot=>slot?{...slot}:null);
    for(const [item,amount] of Object.entries(items))if(!addTo(copy,item,amount,this.capacity))return false;
    this.slots=copy;changed();return true;
  },
  discard(index){
    if(!Number.isInteger(index)||index<0||index>=this.slots.length||!this.slots[index]||this.slots[index].item==='lehas_staff')return false;
    this.slots[index]=null;changed();return true;
  },
  removeMany(items){
    if(Object.prototype.hasOwnProperty.call(items,'lehas_staff'))return false;
    const copy=this.slots.map(slot=>slot?{...slot}:null);
    for(const [item,amount] of Object.entries(items))if(!removeFrom(copy,item,amount))return false;
    this.slots=copy;changed();return true;
  },
  craft(recipe,result){
    const copy=this.slots.map(slot=>slot?{...slot}:null);
    for(const [item,amount] of Object.entries(recipe))if(!removeFrom(copy,item,amount))return false;
    if(!addTo(copy,result,1,this.capacity))return false;
    this.slots=copy;changed();return true;
  },
  equip(item,hand){
    if(!['axe','pickaxe','lehas_staff','satchel'].includes(item)||!['rightHand','leftHand','back'].includes(hand))return false;
    if(item==='satchel'){
      if(hand!=='back'||equipment.back)return false;
      const copy=this.slots.map(slot=>slot?{...slot}:null);
      if(!removeFrom(copy,item,1))return false;
      this.slots=copy;equipment.back='satchel';changed();return true;
    }
    if(hand==='back')return false;
    const copy=this.slots.map(slot=>slot?{...slot}:null);
    if(!removeFrom(copy,item,1))return false;
    let right=equipment.rightHand,left=equipment.leftHand;
    if(item==='pickaxe'||item==='lehas_staff'){
      const oldItems=new Set([right,left].filter(Boolean));
      for(const oldItem of oldItems)if(!addTo(copy,oldItem,1,this.capacity))return false;
      right=item;left=item;
    }else{
      if(hand!=='rightHand'||['pickaxe','lehas_staff'].includes(left))return false;
      if(right&&!addTo(copy,right,1,this.capacity))return false;
      right='axe';
    }
    this.slots=copy;equipment.rightHand=right;equipment.leftHand=left;changed();return true;
  },
  unequip(hand){
    if(!['rightHand','leftHand','back'].includes(hand))return false;
    const item=equipment[hand];if(!item)return false;
    const personalSlotCount=(this.slots.some(slot=>slot?.item==='lehas_staff')||equipment.staff)?11:10;
    if(hand==='back'&&item==='satchel'&&this.slots.slice(personalSlotCount).some(Boolean))return false;
    const copy=this.slots.map(slot=>slot?{...slot}:null);
    const destinationCapacity=hand==='back'&&item==='satchel'?personalSlotCount:this.capacity;
    if(!addTo(copy,item,1,destinationCapacity))return false;
    if(hand==='back')equipment.back=null;
    else if(['pickaxe','lehas_staff'].includes(item)){equipment.rightHand=null;equipment.leftHand=null;}
    else equipment[hand]=null;
    this.slots=copy;changed();return true;
  },
  get usedSlots(){return this.slots.slice(0,this.capacity).filter(Boolean).length;}
};
