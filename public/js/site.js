/* sat-refer.com: countdown, satellite train, phone menu, page changes. Safe to init on every page swap. */
(function(){
  var END = Date.parse('2026-12-26T23:59:59-05:00');
  var root = document.documentElement;
  function pad(n){return (n<10?'0':'')+n;}
  function paint(){
    var ms=END-Date.now();
    if(ms<=0){root.classList.add('expired');return false;}
    var s=Math.floor(ms/1000);
    var t=[pad(Math.floor(s/86400)),pad(Math.floor(s%86400/3600)),pad(Math.floor(s%3600/60)),pad(s%60)];
    document.querySelectorAll('[data-clock="short"]').forEach(function(el){el.textContent=t[0]+'d '+t[1]+'h '+t[2]+'m '+t[3]+'s';});
    document.querySelectorAll('[data-clock="boxes"]').forEach(function(el){var b=el.querySelectorAll('b');for(var i=0;i<4;i++)b[i].textContent=t[i];});
    return true;
  }
  (function tick(){ if(paint()) setTimeout(tick,1000-(Date.now()%1000)); })();

  var ro=null, fitNow=null;
  function sats(){
    if(ro){ro.disconnect();ro=null;} fitNow=null;
    var hero=document.querySelector('.hero'); if(!hero) return;
    var pic=hero.querySelector('.pic'), img=pic.querySelector('img'), svg=hero.querySelector('.sats'), train=svg.querySelector('.train');
    var IW=2000, IH=1143, DX=1292, DY=135, N=8;
    function fit(){
      var pr=pic.getBoundingClientRect(), sr=svg.getBoundingClientRect();
      var W=pr.width, H=pr.height; if(!W||!H) return;
      svg.setAttribute('viewBox','0 0 '+sr.width+' '+sr.height);
      var p=getComputedStyle(img).objectPosition.split(' '), px=parseFloat(p[0])/100, py=parseFloat(p[1])/100;
      var s=Math.max(W/IW,H/IH), ox=(W-IW*s)*px, oy=(H-IH*s)*py;
      var ex=pr.left-sr.left+ox+DX*s-10, ey=pr.top-sr.top+oy+DY*s+6;
      var narrow=pr.width>=sr.width-1, sx, sy;
      if(!narrow){ sx=pr.left-sr.left+W*0.06; sy=Math.min(pr.top-sr.top+H*0.86, ey+(ex-sx)*1.1); }
      else { sx=W*0.06; sy=H*0.8; }
      var dx=ex-sx, dy=ey-sy, len=Math.hypot(dx,dy)||1, ux=dx/len, uy=dy/len;
      var k=Math.min(1.25,Math.max(.7,sr.width/1500)), sp=30*k, rc=2*k, rg=5.5*k, L=sp*(N-1);
      var h=''; for(var i=0;i<N;i++){var x=(i*sp*ux).toFixed(1), y=(i*sp*uy).toFixed(1); h+='<circle cx="'+x+'" cy="'+y+'" r="'+rg.toFixed(1)+'" fill="#fff" opacity=".14"/><circle cx="'+x+'" cy="'+y+'" r="'+rc.toFixed(1)+'" fill="#fff"/>';}
      train.innerHTML=h;
      var st=train.style;
      st.setProperty('--sx',(sx-L*ux).toFixed(1)+'px'); st.setProperty('--sy',(sy-L*uy).toFixed(1)+'px');
      st.setProperty('--ex',(ex-L*ux).toFixed(1)+'px'); st.setProperty('--ey',(ey-L*uy).toFixed(1)+'px');
      if(matchMedia('(prefers-reduced-motion: reduce)').matches) train.setAttribute('transform','translate('+((sx+ex)/2-L*ux).toFixed(1)+' '+((sy+ey)/2-L*uy).toFixed(1)+')');
    }
    fitNow=fit; fit();
    if('ResizeObserver' in window){ro=new ResizeObserver(fit);ro.observe(hero);}
    img.addEventListener('load',fit);
  }
  if(!('ResizeObserver' in window)) addEventListener('resize',function(){if(fitNow)fitNow();});
  if(document.fonts&&document.fonts.ready) document.fonts.ready.then(function(){if(fitNow)fitNow();});

  function setMenu(open,refocus){
    var btn=document.querySelector('.menu-btn'), menu=document.getElementById('menu'); if(!btn||!menu) return;
    menu.classList.toggle('open',open); btn.setAttribute('aria-expanded',String(open)); btn.setAttribute('aria-label',open?'Close menu':'Open menu');
    if(open) menu.querySelector('a').focus(); else if(refocus) btn.focus();
  }
  function isOpen(){var m=document.getElementById('menu');return !!m&&m.classList.contains('open');}
  document.addEventListener('click',function(e){
    if(e.target.closest('.menu-btn')) setMenu(!isOpen(),true);
    else if(e.target.closest('#menu a')) setMenu(false);
  });
  document.addEventListener('keydown',function(e){if(e.key==='Escape'&&isOpen())setMenu(false,true);});

  sats();
  if(window.bhdSoftNav) bhdSoftNav({
    regions:['.deadline','header.top','main','body > footer'],
    init:function(){paint();sats();},
    rerunScripts:false,
    waitImages:'.hero .pic img'
  });
})();
