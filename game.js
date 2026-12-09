import * as THREE from "https://cdn.jsdelivr.net/npm/three@0.160.0/build/three.module.js";

const $ = (id)=>document.getElementById(id);
const scene = new THREE.Scene();
scene.background = new THREE.Color(0x061a2d);
scene.fog = new THREE.Fog(0x061a2d, 35, 85);
const camera = new THREE.PerspectiveCamera(42, innerWidth/innerHeight, .1, 150);
camera.position.set(0, 29, 37);
const renderer = new THREE.WebGLRenderer({antialias:true, powerPreference:"high-performance"});
renderer.setPixelRatio(Math.min(devicePixelRatio,2));
renderer.setSize(innerWidth,innerHeight);
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.15;
$("game").appendChild(renderer.domElement);

scene.add(new THREE.HemisphereLight(0xbceaff,0x123047,2.0));
const sun = new THREE.DirectionalLight(0xffffff,2.6); sun.position.set(-12,24,18); sun.castShadow=true; sun.shadow.mapSize.set(2048,2048); scene.add(sun);

const mat=(color,roughness=.5,metalness=0)=>new THREE.MeshStandardMaterial({color,roughness,metalness});
const poolMat = new THREE.MeshStandardMaterial({color:0x087ba8,roughness:.22,metalness:.12});
const pool = new THREE.Mesh(new THREE.BoxGeometry(32,.7,18),poolMat); pool.position.y=-.55; pool.receiveShadow=true; scene.add(pool);
const floor = new THREE.Mesh(new THREE.BoxGeometry(42,.8,28),mat(0x9baeb7)); floor.position.y=-1.35; floor.receiveShadow=true; scene.add(floor);
const water = new THREE.Mesh(new THREE.PlaneGeometry(31.5,17.5,48,28),new THREE.MeshPhysicalMaterial({color:0x159bc5,roughness:.18,metalness:.08,transparent:true,opacity:.88,clearcoat:1,clearcoatRoughness:.12}));
water.rotation.x=-Math.PI/2; water.position.y=-.12; scene.add(water);
const lineMat = new THREE.MeshBasicMaterial({color:0xe9fbff});
function line(x,z,w,d){const m=new THREE.Mesh(new THREE.BoxGeometry(w,.025,d),lineMat);m.position.set(x,.02,z);scene.add(m)}
line(0,-8.7,32,.12);line(0,8.7,32,.12);line(-15.8,0,.12,17.4);line(15.8,0,.12,17.4);line(0,0,.1,17.4);
for(const z of [-6.5,6.5]) line(0,z,32,.06);
const goalMat=mat(0xf3f7fa,.35);
function makeGoal(z, color){const group=new THREE.Group();const bar=(x,y,zz,w,h,d)=>{const o=new THREE.Mesh(new THREE.BoxGeometry(w,h,d),mat(color,.35));o.position.set(x,y,zz);o.castShadow=true;group.add(o)};
bar(0,1.2,z,4.2,.18,.18);bar(-2,0.6,z,.18,1.2,.18);bar(2,0.6,z,.18,1.2,.18);
const net=new THREE.Mesh(new THREE.BoxGeometry(3.9,1.05,.08),new THREE.MeshBasicMaterial({color:0xffffff,wireframe:true,transparent:true,opacity:.35}));net.position.set(0,.6,z);group.add(net);scene.add(group)}
makeGoal(-8.8,0xf6f6f6);makeGoal(8.8,0xff5555);
const crowdMat=mat(0x152b40);
for(let i=0;i<55;i++){const a=new THREE.Mesh(new THREE.BoxGeometry(.55,.55,.55),mat([0x24445c,0x315b76,0x7d5364,0xd4a65d][i%4]));a.position.set(-19+(i%11)*3.8,1.2+Math.floor(i/11)*1.0,-12.5);scene.add(a)}
// subtle arena floodlights
for(const x of [-18,18]){const pole=new THREE.Mesh(new THREE.CylinderGeometry(.12,.18,12,8),mat(0x647b8a));pole.position.set(x,5,-10);scene.add(pole);const lamp=new THREE.PointLight(0xbcecff,35,32);lamp.position.set(x,10,-7);scene.add(lamp)}
const players=new Map();
const ballGeo=new THREE.SphereGeometry(.34,24,16);
const ball=new THREE.Mesh(ballGeo,mat(0xffa62b,.32));ball.castShadow=true;ball.position.set(0,.45,0);scene.add(ball);
let myId=null, ws=null, room="", myTeam=0, joined=false, lastSend=0, matchSeconds=180;
const keys=new Set();
const me={x:0,z:4,vx:0,vz:0,dir:0};
function playerMesh(team){const g=new THREE.Group();const skin=mat(0xc98f68),cap=mat(team===0?0x1678ff:0xf04455),body=mat(team===0?0x1b78d0:0xd93c4e);
const torso=new THREE.Mesh(new THREE.CapsuleGeometry(.38,.55,5,10),body);torso.position.y=.5;torso.castShadow=true;g.add(torso);
const head=new THREE.Mesh(new THREE.SphereGeometry(.29,16,12),skin);head.position.y=1.18;head.castShadow=true;g.add(head);
const capMesh=new THREE.Mesh(new THREE.SphereGeometry(.31,16,8,0,Math.PI*2,0,Math.PI/2),cap);capMesh.position.y=1.29;g.add(capMesh);
for(const s of [-1,1]){const arm=new THREE.Mesh(new THREE.CapsuleGeometry(.12,.55,4,8),skin);arm.position.set(s*.48,.55,0);arm.rotation.z=s*.65;g.add(arm)}
const ring=new THREE.Mesh(new THREE.TorusGeometry(.52,.035,6,24),mat(team===0?0x61d5ff:0xff8b94));ring.rotation.x=Math.PI/2;ring.position.y=.08;g.add(ring);
return g}
function upsertPlayer(p){let obj=players.get(p.id);if(!obj){obj=playerMesh(p.team);scene.add(obj);players.set(p.id,obj)}obj.position.set(p.x,0,p.z);obj.rotation.y=p.dir||0;obj.userData.team=p.team}
function removePlayer(id){const o=players.get(id);if(o){scene.remove(o);players.delete(id)}}
function toast(msg){$("toast").textContent=msg;$("toast").classList.add("show");setTimeout(()=>$("toast").classList.remove("show"),2200)}
function connect(){
 const endpoint=window.WATERPOLO_WORKER_URL || "https://YOUR-WORKER.YOUR-SUBDOMAIN.workers.dev";
 if(!endpoint || endpoint.includes("YOUR-WORKER")){ $("status").textContent="OFFLINE DEMO";toast("Add your Cloudflare Worker URL in game.js to enable online play.");return}
 const url=new URL(endpoint);url.protocol=url.protocol==="https:"?"wss:":"ws:";url.pathname="/room/"+encodeURIComponent(room);
 ws=new WebSocket(url);
 ws.onopen=()=>{ws.send(JSON.stringify({type:"join",name:$("playerName").value.trim()||"Player"}));$("status").textContent="CONNECTED · ROOM "+room};
 ws.onmessage=(ev)=>{let m;try{m=JSON.parse(ev.data)}catch{return}
 if(m.type==="welcome"){myId=m.id;myTeam=m.team;joined=true;Object.values(m.players).forEach(upsertPlayer);if(m.ball)ball.position.set(m.ball.x,.45,m.ball.z);$("status").textContent="LIVE · ROOM "+room}
 if(m.type==="state"){Object.values(m.players||{}).forEach(upsertPlayer);for(const id of players.keys())if(!m.players[id])removePlayer(id);if(m.ball)ball.position.set(m.ball.x,.45,m.ball.z);if(m.score){$("blueScore").textContent=m.score[0];$("redScore").textContent=m.score[1]}}
 if(m.type==="event")toast(m.message);
 };
 ws.onclose=()=>{$("status").textContent="DISCONNECTED";joined=false};
 ws.onerror=()=>{$("status").textContent="CONNECTION ERROR"};
}
$("joinBtn").onclick=()=>{room=($("roomCode").value.trim().toUpperCase()||Math.random().toString(36).slice(2,7).toUpperCase());$("roomCode").value=room;$("panel").style.display="none";connect()};
function setKey(k,on){if(on)keys.add(k);else keys.delete(k)}
addEventListener("keydown",e=>{if(["ArrowUp","ArrowDown","ArrowLeft","ArrowRight"," "].includes(e.key))e.preventDefault();setKey(e.key===" "?"Space":e.key,true)});
addEventListener("keyup",e=>setKey(e.key===" "?"Space":e.key,false));
document.querySelectorAll("[data-key]").forEach(b=>{const k=b.dataset.key;b.addEventListener("pointerdown",e=>{e.preventDefault();b.setPointerCapture(e.pointerId);setKey(k,true)});["pointerup","pointercancel","lostpointercapture"].forEach(ev=>b.addEventListener(ev,()=>setKey(k,false)))});
function action(kind){if(!joined||!ws||ws.readyState!==1){toast("Join an online room first.");return}ws.send(JSON.stringify({type:"action",action:kind}))}
$("passBtn").onclick=()=>action("pass");$("shootBtn").onclick=()=>action("shoot");
function animate(t){requestAnimationFrame(animate);const dt=Math.min(.04,(t-(animate.last||t))/1000);animate.last=t;
let dx=0,dz=0;if(keys.has("w")||keys.has("W")||keys.has("ArrowUp"))dz-=1;if(keys.has("s")||keys.has("S")||keys.has("ArrowDown"))dz+=1;if(keys.has("a")||keys.has("A")||keys.has("ArrowLeft"))dx-=1;if(keys.has("d")||keys.has("D")||keys.has("ArrowRight"))dx+=1;
const len=Math.hypot(dx,dz)||1;dx/=len;dz/=len;me.vx+=(dx*5-me.vx)*Math.min(1,dt*5);me.vz+=(dz*5-me.vz)*Math.min(1,dt*5);me.x=THREE.MathUtils.clamp(me.x+me.vx*dt,-14.8,14.8);me.z=THREE.MathUtils.clamp(me.z+me.vz*dt,-7.8,7.8);if(dx||dz)me.dir=Math.atan2(dx,dz);
if(myId&&players.has(myId)){const o=players.get(myId);o.position.set(me.x,0,me.z);o.rotation.y=me.dir}
if(joined&&ws?.readyState===1&&t-lastSend>50){ws.send(JSON.stringify({type:"move",x:me.x,z:me.z,dir:me.dir}));lastSend=t}
if(keys.has("Space")){keys.delete("Space");action("shoot")}
camera.lookAt(0,0,0);renderer.render(scene,camera)}
requestAnimationFrame(animate);
addEventListener("resize",()=>{camera.aspect=innerWidth/innerHeight;camera.updateProjectionMatrix();renderer.setSize(innerWidth,innerHeight)});
let clockInt=setInterval(()=>{if(matchSeconds>0)matchSeconds--;const m=String(Math.floor(matchSeconds/60)).padStart(2,"0"),s=String(matchSeconds%60).padStart(2,"0");$("clock").textContent=m+":"+s},1000);
