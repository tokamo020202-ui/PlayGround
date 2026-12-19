(() => {
  const W = 24, H = 24;
  const colors = {
    outline: '#397b84', body: '#66d0c2', light: '#b7eee0', shadow: '#49bbaa', cheek: '#f497ad', eye: '#36445e', white: '#fffaf0', mouth: '#ba6984', spot: '#8ce0d2'
  };
  const paletteColors = ['#66d0c2','#f49bb3','#ffd17c','#9c91d5','#90c6eb','#f6a66f','#79bd91','#8b7182','#fffaf0','#36445e','#b9becb','#00000000'];
  const palette = document.getElementById('palette');
  const petCanvas = document.getElementById('petCanvas');
  const petCtx = petCanvas.getContext('2d');
  const editorCanvas = document.getElementById('editorCanvas');
  const editorCtx = editorCanvas.getContext('2d');
  const spriteStorageKey = 'burbu-sprite-v1';
  const gameStorageKey = 'burbu-game-v1';
  let selectedColor = paletteColors[0];
  let tool = 'draw';
  let isDrawing = false;
  let history = [];
  let toastTimer;
  let soundOn = false;
  let weatherIndex = 0;
  const weather = [{icon:'☀️',label:'SOLEADITO',className:''},{icon:'🌧️',label:'LLUVIA SUAVE',className:'rainy'},{icon:'🌈',label:'DÍA DE ARCOÍRIS',className:''}];
  const statsConfig = {
    hunger: {bar:'hungerBar',value:'hungerValue'}, joy:{bar:'joyBar',value:'joyValue'}, clean:{bar:'cleanBar',value:'cleanValue'}, energy:{bar:'energyBar',value:'energyValue'}
  };
  let game = loadGame();
  let sprite = loadSprite();

  function blankSprite(){ return Array(W * H).fill(null); }
  function setPixel(arr,x,y,color){ if(x>=0&&x<W&&y>=0&&y<H) arr[y*W+x]=color; }
  function makeDefaultSprite(){
    const arr=blankSprite();
    const rows=[
      [9,14],[7,16],[6,17],[5,18],[4,19],[4,19],[3,20],[3,20],[3,20],[3,20],[4,19],[4,19],[5,18],[6,17],[7,16],[8,15]
    ];
    const startY=4;
    rows.forEach(([left,right],i)=>{for(let x=left;x<=right;x++)setPixel(arr,x,startY+i,colors.body)});
    // Tiny side fins give the little water creature its own silhouette.
    [[2,12],[1,13],[2,14],[3,14],[20,12],[21,13],[20,14],[19,14]].forEach(([x,y])=>setPixel(arr,x,y,colors.body));
    // Deep, one-pixel outline around the whole body.
    const body=arr.slice();
    for(let y=0;y<H;y++)for(let x=0;x<W;x++)if(body[y*W+x]){
      for(const [dx,dy] of [[0,-1],[0,1],[-1,0],[1,0]])if(!body[(y+dy)*W+(x+dx)])setPixel(arr,x+dx,y+dy,colors.outline);
    }
    // Soft underside and a few tiny glints.
    for(let x=8;x<=15;x++)setPixel(arr,x,18,colors.shadow);
    [[7,7],[8,6],[9,6],[7,8],[15,8],[16,8],[16,9]].forEach(([x,y])=>setPixel(arr,x,y,colors.light));
    [[10,11],[15,11]].forEach(([x,y])=>{setPixel(arr,x,y,colors.white);setPixel(arr,x,y+1,colors.eye)});
    setPixel(arr,9,14,colors.cheek);setPixel(arr,10,14,colors.cheek);setPixel(arr,15,14,colors.cheek);setPixel(arr,16,14,colors.cheek);
    setPixel(arr,12,14,colors.mouth);setPixel(arr,13,14,colors.mouth);setPixel(arr,12,15,colors.mouth);
    return arr;
  }
  function loadSprite(){try{const saved=JSON.parse(localStorage.getItem(spriteStorageKey));if(Array.isArray(saved)&&saved.length===W*H)return saved;}catch(_){}return makeDefaultSprite();}
  function loadGame(){
    const today=new Date().toISOString().slice(0,10);
    try{
      const saved=JSON.parse(localStorage.getItem(gameStorageKey));
      if(saved&&saved.stats){
        const elapsed=Math.max(0,Date.now()-(saved.updatedAt||Date.now()));
        const decay=Math.min(25,Math.floor(elapsed/300000));
        saved.stats.hunger=Math.max(0,(saved.stats.hunger??78)-decay);
        saved.stats.joy=Math.max(0,(saved.stats.joy??82)-Math.floor(decay*.55));
        saved.stats.clean=Math.max(0,(saved.stats.clean??91)-Math.floor(decay*.3));
        saved.stats.energy=Math.max(0,(saved.stats.energy??74)-Math.floor(decay*.25));
        saved.firstDate=saved.firstDate||today; saved.xp=saved.xp||0; saved.name=saved.name||'Burbu';
        return saved;
      }
    }catch(_){}
    return {name:'Burbu',stats:{hunger:78,joy:82,clean:91,energy:74},xp:0,firstDate:today,updatedAt:Date.now()};
  }
  function saveGame(){game.updatedAt=Date.now();try{localStorage.setItem(gameStorageKey,JSON.stringify(game));}catch(_){}}
  function saveSprite(){try{localStorage.setItem(spriteStorageKey,JSON.stringify(sprite));}catch(_){showToast('No se pudo guardar en este dispositivo.');}}
  function drawPixels(ctx,pixels,grid=false){
    ctx.clearRect(0,0,W,H);
    const image=ctx.createImageData(W,H);
    pixels.forEach((value,i)=>{
      if(!value)return;
      const hex=value.replace('#','');
      if(hex.length===8){const a=parseInt(hex.slice(6,8),16);image.data.set([parseInt(hex.slice(0,2),16),parseInt(hex.slice(2,4),16),parseInt(hex.slice(4,6),16),a],i*4);}
      else image.data.set([parseInt(hex.slice(0,2),16),parseInt(hex.slice(2,4),16),parseInt(hex.slice(4,6),16),255],i*4);
    });
    ctx.putImageData(image,0,0);
    if(grid){
      ctx.save();ctx.strokeStyle='rgba(82,73,91,.16)';ctx.lineWidth=.035;
      for(let i=0;i<=W;i++){ctx.beginPath();ctx.moveTo(i,0);ctx.lineTo(i,H);ctx.stroke();ctx.beginPath();ctx.moveTo(0,i);ctx.lineTo(W,i);ctx.stroke();}
      ctx.restore();
    }
  }
  function renderSprite(){drawPixels(petCtx,sprite);drawPixels(editorCtx,sprite,true);}
  function renderPalette(){
    palette.innerHTML='';
    paletteColors.forEach(color=>{
      const button=document.createElement('button');button.className='swatch'+(color===selectedColor?' selected':'');button.style.background=color==='#00000000'?'linear-gradient(45deg,#eee 25%,transparent 25%,transparent 75%,#eee 75%),linear-gradient(45deg,#eee 25%,#fff 25%,#fff 75%,#eee 75%)':'#'+color.replace('#','');
      if(color==='#00000000')button.style.backgroundSize='10px 10px';
      button.title=color==='#00000000'?'Transparente':color;button.setAttribute('aria-label',button.title);
      button.addEventListener('click',()=>{selectedColor=color;document.getElementById('customColor').value=color==='#00000000'?'#ffffff':color;renderPalette();});palette.appendChild(button);
    });
  }
  function renderGame(){
    const nameInput=document.getElementById('petName');if(document.activeElement!==nameInput)nameInput.value=game.name;
    const day=Math.max(1,Math.floor((Date.now()-new Date(game.firstDate+'T00:00:00').getTime())/86400000)+1);
    document.getElementById('dayLabel').textContent='DÍA '+String(day).padStart(2,'0');
    const level=Math.floor(game.xp/5)+1;document.getElementById('levelLabel').textContent=level;
    document.getElementById('xpLabel').textContent=(game.xp%5)+' / 5 gotitas';document.getElementById('xpBar').style.width=((game.xp%5)*20)+'%';
    Object.entries(statsConfig).forEach(([key,ids])=>{const value=Math.round(game.stats[key]);document.getElementById(ids.value).textContent=value;const bar=document.getElementById(ids.bar);bar.style.width=value+'%';if(value<25)bar.style.background='#ed827d';else if(value<50)bar.style.background='#efbd76';else bar.style.background='';});
    const average=Object.values(game.stats).reduce((a,b)=>a+b,0)/4;
    document.getElementById('moodLabel').textContent=average>75?'BURBU ESTÁ FELIZ':average>45?'BURBU ESTÁ TRANQUILA':'BURBU NECESITA MIMITOS';
    let tip='¡Un ratito de juego le encanta!';
    if(game.stats.hunger<40)tip='Un bocadito rico le vendría genial.';else if(game.stats.clean<40)tip='¡Un bañito y quedará reluciente!';else if(game.stats.energy<35)tip='Una siestita le devolverá la energía.';else if(game.stats.joy<40)tip='Un poquito de juego la animará.';
    document.getElementById('tipText').textContent=tip;
  }
  function addXP(amount){
    const oldLevel=Math.floor(game.xp/5)+1;game.xp+=amount;const newLevel=Math.floor(game.xp/5)+1;
    if(newLevel>oldLevel)showToast('¡Subió al nivel '+newLevel+'! Qué emoción ✨');
  }
  const actions={
    feed:{message:'¡Ñam! Su pancita está contenta.',effects:{hunger:24,joy:4},sound:520},
    play:{message:'¡Burbujas por todas partes! ♡',effects:{joy:20,energy:-9,clean:-5},sound:680},
    bath:{message:'¡Qué fresquita y reluciente!',effects:{clean:27,joy:5,energy:-3},sound:430},
    rest:{message:'Zzz… una siestita reparadora.',effects:{energy:26,joy:3},sound:320}
  };
  function doAction(key){
    const action=actions[key];if(!action)return;
    for(const [stat,delta] of Object.entries(action.effects))game.stats[stat]=Math.min(100,Math.max(0,game.stats[stat]+delta));
    addXP(1);saveGame();renderGame();setMessage(action.message);boop();showToast(action.message);playTone(action.sound);
  }
  function setMessage(message){document.getElementById('sceneMessage').textContent=message;}
  function boop(){petCanvas.classList.remove('boop');void petCanvas.offsetWidth;petCanvas.classList.add('boop');setTimeout(()=>petCanvas.classList.remove('boop'),520);}
  function showToast(message){const toast=document.getElementById('toast');toast.textContent=message;toast.classList.add('show');clearTimeout(toastTimer);toastTimer=setTimeout(()=>toast.classList.remove('show'),2100);}
  function playTone(frequency){if(!soundOn)return;try{const AudioContext=window.AudioContext||window.webkitAudioContext;if(!AudioContext)return;const ctx=new AudioContext(),osc=ctx.createOscillator(),gain=ctx.createGain();osc.type='sine';osc.frequency.value=frequency;gain.gain.setValueAtTime(.055,ctx.currentTime);gain.gain.exponentialRampToValueAtTime(.001,ctx.currentTime+.17);osc.connect(gain);gain.connect(ctx.destination);osc.start();osc.stop(ctx.currentTime+.17);osc.onended=()=>ctx.close();}catch(_){}}
  function openEditor(){document.getElementById('editorOverlay').classList.add('open');document.getElementById('editorOverlay').setAttribute('aria-hidden','false');document.body.style.overflow='hidden';renderSprite();}
  function closeEditor(){document.getElementById('editorOverlay').classList.remove('open');document.getElementById('editorOverlay').setAttribute('aria-hidden','true');document.body.style.overflow='';}
  function pixelAt(event){const rect=editorCanvas.getBoundingClientRect();return{x:Math.max(0,Math.min(W-1,Math.floor((event.clientX-rect.left)/rect.width*W))),y:Math.max(0,Math.min(H-1,Math.floor((event.clientY-rect.top)/rect.height*H)))};}
  function remember(){history.push(sprite.slice());if(history.length>25)history.shift();}
  function paintAt(x,y){
    if(tool==='fill'){
      const target=sprite[y*W+x];if(target===selectedColor)return;
      remember();const stack=[[x,y]],seen=new Set();while(stack.length){const [cx,cy]=stack.pop(),idx=cy*W+cx;if(cx<0||cy<0||cx>=W||cy>=H||seen.has(idx)||sprite[idx]!==target)continue;seen.add(idx);sprite[idx]=selectedColor;stack.push([cx+1,cy],[cx-1,cy],[cx,cy+1],[cx,cy-1]);}renderSprite();return;
    }
    const color=tool==='erase'?null:selectedColor,index=y*W+x;if(sprite[index]===color)return;
    if(!isDrawing)remember();sprite[index]=color;renderSprite();
  }
  function exportPNG(){
    const canvas=document.createElement('canvas');canvas.width=192;canvas.height=192;const ctx=canvas.getContext('2d');ctx.imageSmoothingEnabled=false;
    const temp=document.createElement('canvas');temp.width=W;temp.height=H;drawPixels(temp.getContext('2d'),sprite);ctx.drawImage(temp,0,0,192,192);
    const link=document.createElement('a');link.download=(game.name||'burbu').toLowerCase().replace(/[^a-z0-9áéíóúñ]+/gi,'-')+'-sprite.png';link.href=canvas.toDataURL('image/png');link.click();showToast('¡Tu sprite ya está descargado!');
  }
  document.querySelectorAll('.action-button').forEach(button=>button.addEventListener('click',()=>doAction(button.dataset.action)));
  document.getElementById('openEditor').addEventListener('click',openEditor);
  document.getElementById('closeEditor').addEventListener('click',closeEditor);
  document.getElementById('editorOverlay').addEventListener('click',event=>{if(event.target===event.currentTarget)closeEditor();});
  document.addEventListener('keydown',event=>{if(event.key==='Escape')closeEditor();});
  document.getElementById('renameHint').addEventListener('click',()=>{const input=document.getElementById('petName');input.focus();input.select();});
  document.getElementById('petName').addEventListener('input',event=>{game.name=event.target.value.slice(0,14)||'Burbu';saveGame();});
  document.getElementById('petName').addEventListener('blur',event=>{if(!event.target.value.trim()){event.target.value='Burbu';game.name='Burbu';saveGame();}});
  petCanvas.addEventListener('click',()=>{game.stats.joy=Math.min(100,game.stats.joy+4);addXP(1);saveGame();renderGame();setMessage('¡Un mimito para ti! ♡');boop();playTone(740);});
  document.getElementById('weatherButton').addEventListener('click',()=>{weatherIndex=(weatherIndex+1)%weather.length;const current=weather[weatherIndex];document.getElementById('weatherButton').innerHTML=current.icon+' <span>'+current.label+'</span>';document.getElementById('habitatScene').classList.toggle('rainy',current.className==='rainy');showToast(current.label==='LLUVIA SUAVE'?'¡Llegó una lluviecita suave!':'¡Qué bonito clima!');});
  document.getElementById('soundButton').addEventListener('click',()=>{soundOn=!soundOn;document.getElementById('soundIcon').textContent=soundOn?'♫':'♪';document.getElementById('soundButton').classList.toggle('sound-on',soundOn);showToast(soundOn?'Soniditos activados ♫':'Soniditos desactivados');if(soundOn)playTone(580);});
  document.querySelectorAll('.tool-button').forEach(button=>button.addEventListener('click',()=>{tool=button.dataset.tool;document.querySelectorAll('.tool-button').forEach(item=>item.classList.toggle('active',item===button));}));
  editorCanvas.addEventListener('pointerdown',event=>{event.preventDefault();editorCanvas.setPointerCapture(event.pointerId);const {x,y}=pixelAt(event);if(tool==='fill'){paintAt(x,y);return;}paintAt(x,y);isDrawing=true;});
  editorCanvas.addEventListener('pointermove',event=>{if(!isDrawing)return;const {x,y}=pixelAt(event);paintAt(x,y);});
  const endDrawing=()=>{isDrawing=false;};editorCanvas.addEventListener('pointerup',endDrawing);editorCanvas.addEventListener('pointercancel',endDrawing);editorCanvas.addEventListener('lostpointercapture',endDrawing);
  document.getElementById('customColor').addEventListener('input',event=>{selectedColor=event.target.value;renderPalette();});
  document.getElementById('undoButton').addEventListener('click',()=>{if(!history.length){showToast('Todavía no hay nada que deshacer.');return;}sprite=history.pop();renderSprite();});
  document.getElementById('resetButton').addEventListener('click',()=>{remember();sprite=makeDefaultSprite();renderSprite();showToast('¡Sprite original recuperado!');});
  document.getElementById('saveSprite').addEventListener('click',()=>{saveSprite();renderSprite();closeEditor();showToast('¡Tu creación ya es parte de la lagunita! ♡');});
  document.getElementById('exportButton').addEventListener('click',exportPNG);
  renderPalette();renderSprite();renderGame();saveGame();
})();
