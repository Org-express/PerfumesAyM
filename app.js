const $=id=>document.getElementById(id);
const IMG="Assets/image/", SIN_FOTO=IMG+"sin-foto.svg";
const KEY="am_perfumes_favoritos";
const norm=s=>(s||"").normalize("NFD").replace(/[\u0300-\u036f]/g,"").toLowerCase().trim();
const esc=s=>(s||"").replace(/[&<>"']/g,c=>`&#${c.charCodeAt(0)};`);
let config={whatsapp:"5493329539104"}, products=[], cat="todos", scent="todos", search="", gift="";
let favorites=new Set();
try{favorites=new Set(JSON.parse(localStorage.getItem(KEY))||[])}catch{}

async function get(url){
  const r=await fetch(url,{cache:"no-cache"});
  if(!r.ok) throw new Error(url);
  return r.text();
}
function csv(text){
  const rows=[[""]]; let q=false;
  for(let i=0;i<text.length;i++){
    const c=text[i], row=rows[rows.length-1];
    if(q){ if(c!=='"') row[row.length-1]+=c; else if(text[i+1]==='"'){row[row.length-1]+='"';i++} else q=false }
    else if(c==='"') q=true;
    else if(c===",") row.push("");
    else if(c==="\n") rows.push([""]);
    else if(c!=="\r") row[row.length-1]+=c;
  }
  return rows.map(r=>r.map(x=>x.trim())).filter(r=>r.some(Boolean)&&!r[0].startsWith("#"));
}
const txt=text=>text.split(/\r?\n/).map(l=>l.trim()).filter(l=>l&&!l.startsWith("#"));
// Con enlace de Google usa la hoja (sin la fila de títulos); si no, el .txt
async function table(name,links){
  if(links[name]) return csv(await get(links[name])).slice(1);
  return txt(await get(`Assets/text/${name}.txt`)).map(l=>{
    if(name!=="config") return l.split("|").map(x=>x.trim());
    const i=l.indexOf("="); return [l.slice(0,i).trim(),l.slice(i+1).trim()];
  });
}
// Foto: primero la columna "imagen" (si se llenó), después el ID; si nada carga, el frasco
window.otraFoto=el=>{
  const lista=el.dataset.lista.split("|").filter(Boolean), next=lista.shift();
  el.dataset.lista=lista.join("|");
  if(next) el.src=next; else {el.onerror=null;el.src=SIN_FOTO}
};
function photo(p){
  const names=n=>/\.(jpe?g|png|webp|gif|svg)$/i.test(n)?[n]:["jpg","png","webp"].map(e=>n+"."+e);
  const [first,...rest]=[...(p.image?names(p.image):[]),...names(p.id)].map(f=>IMG+"perfumes/"+encodeURIComponent(f));
  return `<img src="${first}" data-lista="${rest.join("|")}" alt="${esc(p.name+" - "+p.brand)}" onerror="otraFoto(this)">`;
}
// Unidades: un número, "consultar", "encargar" o "sin stock"
function stock(p){
  const v=norm(p.units);
  if(/^\d+$/.test(v)) return +v>0?{key:"ok",text:+v===1?"Última unidad":`${+v} unidades`,button:"Consultar"}:stock({units:"sin stock"});
  if(v==="sin stock") return {key:"no",text:"Sin stock",button:"Consultar reposición"};
  if(v==="encargar") return {key:"encargo",text:"Por encargo",button:"Encargar"};
  return {key:"consultar",text:"Consultar stock",button:"Consultar"};
}
const wa=msg=>`https://wa.me/${config.whatsapp.replace(/\D/g,"")}?text=${encodeURIComponent(msg)}`;
const img=(src,alt)=>`<img src="${esc(src)}" alt="${esc(alt)}" loading="lazy" onerror="this.onerror=null;this.src='${SIN_FOTO}'">`;
const HEART='<path d="M20.8 8.8c0 5.2-8.8 10-8.8 10s-8.8-4.8-8.8-10a4.7 4.7 0 0 1 8.8-2.3 4.7 4.7 0 0 1 8.8 2.3Z"/>';
const CATS={disenador:"Diseñador",nicho:"Nicho",arabes:"Árabe"};

function consulta(p){
  const precio=(p.price||"").split(">").pop().trim()||"A consultar";
  const tipo=[CATS[p.cat]||p.cat,p.gender].filter(Boolean).join(" · ");
  return `Hola, Perfumes A y M 👋 Quiero consultar por este perfume:
• ID: ${p.id}
• Nombre: ${p.name}
• Marca: ${p.brand}
• Tipo: ${tipo}
• Precio publicado: ${precio}
• Disponibilidad: ${stock(p).text}
¿Está disponible? Quisiera saber sobre envío y formas de pago.`;
}
function card(p){
  const saved=favorites.has(p.id);
  return `<article class="product-card"><div class="product-photo">
  ${p.tag?`<span class="product-tag ${p.tag.includes("%")?"promo":""}">${esc(p.tag)}</span>`:""}
  <button class="favorite-btn ${saved?"saved":""}" data-favorite="${esc(p.id)}" aria-pressed="${saved}" aria-label="Favorito: ${esc(p.name)}"><svg viewBox="0 0 24 24" fill="${saved?"currentColor":"none"}" stroke="currentColor" stroke-width="1.7">${HEART}</svg></button>
  ${photo(p)}</div>
  <div class="product-info"><div class="product-brand">${esc(p.brand)}</div><h3>${esc(p.name)}</h3>
  <p class="product-meta">${esc(p.gender)} · ${esc(CATS[p.cat]||p.cat)}</p>
  <p class="stock ${stock(p).key}">${stock(p).text}</p>
  <div class="product-bottom"><span class="product-price">${price(p.price)}</span>
  <a class="mini-link" target="_blank" rel="noopener" href="${wa(consulta(p))}">${stock(p).button}</a></div></div></article>`;
}
// "antes > ahora" tacha el primero; un solo precio es el actual
function price(value){
  const v=(value||"").split(">").map(x=>x.trim()).filter(Boolean);
  if(v.length>1) return `<s>${esc(v[0])}</s>${esc(v[1])}`;
  return esc(v[0]||"Consultar");
}
const empty=t=>`<div class="empty-state">${t}</div>`;
function render(){
  const list=products.filter(p=>(cat==="todos"||p.cat===cat)&&(scent==="todos"||p.scents.includes(scent))
    &&(!gift||p.for.includes(gift))&&norm(`${p.name} ${p.brand} ${p.gender}`).includes(search));
  $("productGrid").innerHTML=list.map(card).join("")||empty("No encontramos perfumes con esos criterios. Cambiá los filtros o consultanos.");
  const fav=products.filter(p=>favorites.has(p.id));
  $("favoriteGrid").innerHTML=fav.map(card).join("")||empty("Tocá el corazón de un perfume para guardarlo acá.");
  $("favoriteCount").textContent=fav.length;
}
function chips(){
  document.querySelectorAll("[data-filter]").forEach(b=>b.classList.toggle("active",b.dataset.filter===cat));
  document.querySelectorAll("[data-scent]").forEach(b=>b.classList.toggle("active",norm(b.dataset.scent)===scent));
}
document.addEventListener("click",e=>{
  const t=e.target.closest("[data-favorite],[data-filter],[data-scent],[data-category-link],[data-gift],.nav a");
  if(!t)return;
  const d=t.dataset;
  if(d.favorite){
    favorites.has(d.favorite)?favorites.delete(d.favorite):favorites.add(d.favorite);
    try{localStorage.setItem(KEY,JSON.stringify([...favorites]))}catch{}
  } else if(d.filter){cat=d.filter;gift=""}
  else if(d.scent){scent=norm(d.scent);gift=""}
  else if(d.categoryLink||d.gift){cat=d.categoryLink||"todos";gift=norm(d.gift);scent="todos";search="";$("searchInput").value=""}
  else {$("mainNav").classList.remove("open");$("menuToggle").setAttribute("aria-expanded","false");return}
  chips();render();
});
$("searchInput").addEventListener("input",e=>{search=norm(e.target.value);gift="";render()});
$("menuToggle").addEventListener("click",()=>$("menuToggle").setAttribute("aria-expanded",$("mainNav").classList.toggle("open")));

function carousel(rows){
  $("slides").innerHTML=rows.map((r,i)=>{
    const [eyebrow,title,text,button,link,photo]=r, h=i?"h2":"h1";
    if(![eyebrow,title,text,button].some(Boolean)){
      const pic=img(IMG+"carrusel/"+photo,"Promoción");
      return `<article class="slide solo">${link?`<a href="${esc(link)}">${pic}</a>`:pic}</article>`;
    }
    return `<article class="slide"><div class="slide-copy"><span class="eyebrow">${esc(eyebrow)}</span><${h}>${esc(title)}</${h}><p>${esc(text)}</p><a class="primary-btn" href="${esc(link)}">${esc(button)}</a></div><div class="slide-image">${img(IMG+"carrusel/"+photo,title)}</div></article>`}).join("");
  const slides=[...$("slides").children];
  let now=0,timer;
  $("slideDots").innerHTML=slides.map((_,i)=>`<button class="dot" aria-label="Diapositiva ${i+1}"></button>`).join("");
  const dots=[...$("slideDots").children];
  const stop=()=>clearInterval(timer);
  const start=()=>{stop();if(!matchMedia("(prefers-reduced-motion: reduce)").matches)timer=setInterval(()=>show(now+1),5500)};
  function show(i){now=(i+slides.length)%slides.length;[slides,dots].forEach(a=>a.forEach((x,n)=>x.classList.toggle("active",n===now)));start()}
  dots.forEach((d,i)=>d.onclick=()=>show(i));
  $("prevSlide").onclick=()=>show(now-1);$("nextSlide").onclick=()=>show(now+1);
  const hero=document.querySelector(".hero");hero.onmouseenter=stop;hero.onmouseleave=start;
  show(0);
}

(async()=>{
  $("year").textContent=new Date().getFullYear();
  try{
    let links={};
    try{txt(await get("Assets/text/conexion.txt")).forEach(l=>{const i=l.indexOf("=");if(i>0)links[l.slice(0,i).trim()]=l.slice(i+1).trim()})}catch{}
    const [c,p,s]=await Promise.all(["config","perfumes","carrusel"].map(n=>table(n,links)));
    c.forEach(([k,v])=>{if(k)config[k]=v});
    document.querySelectorAll("[data-text]").forEach(el=>{if(config[el.dataset.text])el.textContent=config[el.dataset.text]});
    products=p.filter(r=>r[0]&&r[1]).map(([id,name,brand,c,gender,scents,forWho,tag="",price="",units="",image=""])=>(
      {id,name,brand:brand||"",cat:norm(c),gender:gender||"",scents:norm(scents).split(/\s*,\s*/),for:norm(forWho).split(/\s*,\s*/),tag,price,units,image}));
    carousel(s);render();
  }catch(e){
    console.error(e);
    $("productGrid").innerHTML=empty("No se pudo cargar el catálogo. Revisá Assets/text y abrí la página desde GitHub Pages.");
  }
  const url=wa("Hola, Perfumes A y M 👋 Vi su página y quiero información.\n• Busco un perfume para: \n• Aromas que me gustan: \n• Localidad (para el envío): \n¿Me pueden asesorar?");
  ["helpWhatsapp","footerWhatsapp","floatingWhatsapp"].forEach(i=>$(i).href=url);
  if(config.instagram){$("instagramLink").href=config.instagram;$("instagramLink").target="_blank";$("instagramLink").hidden=false}
})();