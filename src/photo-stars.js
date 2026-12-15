import {Vector3} from 'three';
const clamp=(n,a,b)=>Math.max(a,Math.min(b,n));
// Place clickable frames in CSS pixels after projecting the moving parcels.
export function photoStars(open){
  const container=document.createElement('div');container.id='memories';
  document.querySelector('main').append(container);
  const frames=new Map(),pos=new Vector3(),placed=[];
  function set(cards){
    cards.forEach(({photo,author},i)=>{
      let item=frames.get(i);
      if(!photo){item?.node.remove();frames.delete(i);return}
      if(!item){
        const node=document.createElement('button'),pic=document.createElement('img'),tag=document.createElement('span');
        node.className='star-photo';node.dataset.gift=i;pic.alt='';node.append(pic,tag);
        node.style.setProperty('--delay',-(i*.43)+'s');
        node.style.setProperty('--tilt',(i%2?5:-5)+'deg');
        node.onclick=()=>open(i,true);container.append(node);
        item={node,pic,tag,slot:0};frames.set(i,item);
      }
      item.tag.textContent=author;item.tag.hidden=!author;
      item.node.setAttribute('aria-label','读'+(author||'第 '+(i+1)+' 份礼物')+'的留言');
      if(item.photo!==photo){item.photo=photo;item.pic.src=photo}
    });
  }
  function update(gifts,camera){
    if(!frames.size)return;
    container.hidden=!gifts;if(!gifts)return;
    const w=container.clientWidth,h=container.clientHeight;
    const size=Math.round(clamp(Math.min(w,h)*(frames.size>14?.078:.106),38,90));
    placed.length=0;
    for(const el of document.querySelectorAll('#guide:not([hidden]),#preview-box:not([hidden]),footer h1,#lab-open')){
      const b=el.getBoundingClientRect();
      placed.push([b.left,b.top,b.right,b.bottom]);
    }
    for(const [index,item] of frames){
      const gift=gifts[index],node=item.node;
      pos.copy(gift.position);pos.y+=gift.scale.y*.26;pos.project(camera);
      const x=(pos.x+1)*w/2,y=(1-pos.y)*h/2;
      let best=Infinity;
      for(let j=0;j<18;j++){
        const side=index%2?1:-1;
        const dx=j<9?side*[0,.77,-.77,1,-1,0,.85,-.85,0][j]:Math.sin(j*2.4)*1.56;
        const dy=j<9?[-1,-.86,-.86,-.15,-.15,.94,.7,.7,-1.65][j]:Math.cos(j*2.4)*1.58;
        const px=clamp(x+size*dx,size*.64,w-size*.64),py=clamp(y+size*dy,size*.66,h-size*.77-45);
        let cost=(j===item.slot?-1.9:0)+j*.19;
        for(const [l,t,r,b] of placed){
          const overlap=Math.max(0,Math.min(px+size*.58,r)-Math.max(px-size*.58,l))*Math.max(0,Math.min(py+size*.68,b)-Math.max(py-size*.58,t));
          cost+=overlap/(size*size)*35;
        }
        if(cost<best){best=cost;item.x=px;item.y=py;item.choice=j}
        if(cost<=0)break;
      }
      item.slot=item.choice;item.size=size;
      placed.push([item.x-size*.58,item.y-size*.56,item.x+size*.58,item.y+size*.67]);
      node.style.width=size+'px';node.style.height=size+'px';
      node.style.transform='translate3d('+Math.round(item.x-size/2)+'px,'+Math.round(item.y-size/2)+'px,0)';
      const dist=Math.hypot(y-item.y,x-item.x);
      node.style.setProperty('--length',dist+'px');
      node.style.setProperty('--angle',Math.atan2(y-item.y,x-item.x)+'rad');
    }
  }
  function hit(x,y,target){
    if(container.hidden)return -1;
    for(const [i,f] of frames)if(Math.abs(x*innerWidth-f.x)<f.size*.57&&Math.abs(y*innerHeight-f.y)<f.size*.64){
      Object.assign(target,{x:f.x,y:f.y,size:f.size+18});return i;
    }
    return -1;
  }
  return {set,update,hit};
}
