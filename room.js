export class Room {
  constructor(ctx, env) {
    this.ctx = ctx; this.env = env;
    this.players = new Map();
    this.ball = { x: 0, z: 0, vx: 0, vz: 0, owner: null };
    this.score = [0, 0];
    this.nextId = 1;
    this.tickStarted = false;
  }

  async fetch(request) {
    if (request.headers.get("Upgrade") !== "websocket") return new Response("WebSocket upgrade required", { status: 426 });
    const pair = new WebSocketPair();
    const [client, server] = Object.values(pair);
    server.accept();
    const id = crypto.randomUUID().slice(0, 8);
    const teamCounts = [...this.players.values()].reduce((a,p)=>{a[p.team]++;return a},[0,0]);
    const team = teamCounts[0] <= teamCounts[1] ? 0 : 1;
    this.players.set(id, { id, name: "Player", team, x: team===0?-4:4, z: team===0?3:-3, dir: 0, ws: server });
    server.serializeAttachment({id});
    server.addEventListener("message", e => this.onMessage(id, e.data));
    server.addEventListener("close", () => this.remove(id));
    server.addEventListener("error", () => this.remove(id));
    server.send(JSON.stringify({type:"welcome", id, team, players:this.publicPlayers(), ball:this.publicBall(), score:this.score}));
    this.broadcast({type:"state", players:this.publicPlayers(), ball:this.publicBall(), score:this.score});
    if (!this.tickStarted) { this.tickStarted = true; this.ctx.setInterval(() => this.tick(), 50); }
    return new Response(null, { status: 101, webSocket: client });
  }

  onMessage(id, raw) {
    let msg; try { msg = JSON.parse(raw); } catch { return; }
    const p = this.players.get(id); if (!p) return;
    if (msg.type === "join") p.name = String(msg.name || "Player").slice(0,16);
    if (msg.type === "move") {
      p.x = clamp(Number(msg.x)||0,-14.8,14.8);
      p.z = clamp(Number(msg.z)||0,-7.8,7.8);
      p.dir = Number(msg.dir)||0;
    }
    if (msg.type === "action" && (msg.action === "pass" || msg.action === "shoot")) {
      const d = p.team === 0 ? -1 : 1;
      const speed = msg.action === "shoot" ? 12 : 7;
      this.ball.owner = null;
      this.ball.x = p.x; this.ball.z = p.z;
      this.ball.vx = Math.sin(p.dir) * speed;
      this.ball.vz = Math.cos(p.dir) * speed + d * 2.5;
      this.broadcast({type:"event", message: msg.action === "shoot" ? `${p.name} shoots!` : `${p.name} passes!`});
    }
  }

  tick() {
    const b = this.ball;
    b.x += b.vx * .05; b.z += b.vz * .05;
    b.vx *= .985; b.vz *= .985;
    if (Math.abs(b.x)>15) { b.x=Math.sign(b.x)*15; b.vx*=-.45; }
    if (Math.abs(b.z)>8) { b.z=Math.sign(b.z)*8; b.vz*=-.45; }
    if (Math.abs(b.z)>7.7 && Math.abs(b.x)<2) {
      if (b.z<0) this.score[1]++; else this.score[0]++;
      b.x=0;b.z=0;b.vx=0;b.vz=0;
      this.broadcast({type:"event",message:"GOAL!"});
    }
    this.broadcast({type:"state",players:this.publicPlayers(),ball:this.publicBall(),score:this.score});
  }

  publicPlayers() {
    const out={}; for(const [id,p] of this.players) out[id]={id,name:p.name,team:p.team,x:p.x,z:p.z,dir:p.dir}; return out;
  }
  publicBall(){return {x:this.ball.x,z:this.ball.z};}
  broadcast(data){const message=JSON.stringify(data);for(const p of this.players.values()){try{p.ws.send(message)}catch{}}}
  remove(id){this.players.delete(id);this.broadcast({type:"state",players:this.publicPlayers(),ball:this.publicBall(),score:this.score});}
}
function clamp(v,min,max){return Math.max(min,Math.min(max,v));}
