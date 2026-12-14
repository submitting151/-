export async function photoData(file,max=1440){
  if(!['image/jpeg','image/png','image/webp'].includes(file.type))throw Error('format');
  const src=await createImageBitmap(file);
  try{
    const canvas=document.createElement('canvas');
    const ratio=Math.min(1,max/Math.max(src.width,src.height));
    canvas.width=Math.max(1,Math.round(src.width*ratio));canvas.height=Math.max(1,Math.round(src.height*ratio));
    const c=canvas.getContext('2d');
    c.fillStyle='#fffaf1';c.fillRect(0,0,canvas.width,canvas.height);
    c.imageSmoothingQuality='high';c.drawImage(src,0,0,canvas.width,canvas.height);
    let data=canvas.toDataURL('image/jpeg',.82);
    if(max<1440&&data.length>540000)data=canvas.toDataURL('image/jpeg',.56);
    return data;
  }finally{src.close()}
}
