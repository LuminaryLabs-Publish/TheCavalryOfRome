import {esc,emblem} from "./interface.mjs";
import {provinceState,provinceOrders,provincePolicy,settlementActivity} from "./settlement.mjs";

const entries = {
  occupied:"The road was damaged in the fighting.",
  repulsed:"The assault left a broken road.",
  patrol:"Mounted guards protect the route.",
  repair:"Road crews will finish by dawn.",
  repaired:"The road reopened.",
  relief:"Grain distributed to households.",
  purchase:"The baggage train collected provisions.",
  pact:"The elders granted safe passage.",
  raided:"Raiders struck the road.",
  broken:"Rome broke the truce.",
  expired:"The trading agreement expired.",
  delayed:"A loaded cart is waiting for the road.",
  diverted:"A shipment changed course.",
  returned:"A cart returned with its cargo.",
  delivered:"A convoy reached town.",
  intercepted:"A caravan was seized at the border.",
};
const sites = ["Granary farms","Smithies","Temple gardens","Garrison","Signal tower","Market stalls"];
const locked = s => s.phase !== "map" || s.frontier?.outcome || s.frontier?.retired;
const source = (s,map) => {
  const v = map.sites[s.target];
  return v && (s.held.includes(v.i) || v.links.some(i => s.held.includes(i)))
    ? v.i : s.held.at(-1);
};
const button = (id,content,disabled = false) =>
  `<button type="button" data-ui="province-${id}"${disabled ? " disabled" : ""}>${content}</button>`;

export function provinceButton(s,map) {
  if (locked(s)) return "";
  const i = source(s,map);
  const r = provinceState(s,map);
  const alerts = r.sites.filter(t => t.roman && t.damage && !t.repairDue).length;
  const label = r.decree ? "Orders issued" : alerts ? alerts+" damaged roads" : "Trade and patrols";
  return `<button class="town-link" data-ui="province-${i}">${emblem("route")}<span>Provinces</span><small>${label}</small></button>`;
}
export function provinceReport(s,map) {
  const t = s.realm?.sites[s.report?.target];
  if (!t) return "";
  const outgoing = s.realm.convoys.find(c => c.from === t.i);
  const summary = s.report.win
    ? `${t.trust}% trust. ${outgoing ? "A cart is bound for "+esc(map.sites[outgoing.to].name)+"." : "The town is low on grain."} Send a patrol or repairs from camp.`
    : "The road is damaged. A truce can reopen trade.";
  return `<p class="town-report">${emblem("banner")}<span>${summary}</span></p>`;
}
function road(t,day) {
  if (t.repairDue) return "Repairs due at dawn";
  if (t.patrolUntil >= day) return "Guarded through day "+t.patrolUntil;
  if (t.truceUntil >= day) return "Safe passage through day "+t.truceUntil;
  if (t.damage) return "Broken road · carts delayed";
  if (t.scar) return "Road restored";
  return "Road open";
}
function orders(s,map,t,r) {
  if (r.decree)
    return `<p role="status">${entries[r.decree]} Issue your next order after a march or rest.</p>`;
  const offers = provinceOrders(s,map,t.i,r);
  if (!offers.length) return `<p>${t.truceUntil >= r.day
    ? "Attacking during safe passage costs 5 morale."
    : "Hold an adjacent town before offering safe passage."}</p>`;
  return `<div class="town-actions">${offers.map(o => {
    const price = o.gold ? o.gold+" denarii" : o.supply ? o.supply+" supply" : "";
    const why = o.allowed ? o.detail : o.gold > s.gold ? "Short of denarii" :
      o.supply > s.supply ? "Short of supplies" :
      o.order === "purchase" ? s.supply === 20 ? "Army stores full" :
        t.damage >= 2 && t.patrolUntil < r.day ? "Repair or guard the road first" :
        "No surplus to sell" : "Recruit cavalry first";
    return button(t.i+"-"+o.order+"-"+s.day,
      `<strong>${o.name}</strong><b>${price}</b><small>${why}</small>`,!o.allowed);
  }).join("")}</div>`;
}
export function provinceView(s,map,i = source(s,map)) {
  const r = provinceState(s,map), t = r.sites[i], v = map.sites[i], b = t.book;
  const activity = settlementActivity(s,map);
  const nav = (step,label) => button((i+step+r.sites.length)%r.sites.length,label);
  const title = v.kind === 5 && map.biome === "coast" ? "Harbor market" : sites[v.kind];
  const signals = [t.roman ? "Roman" : esc(map.leader),title,road(t,r.day)];
  const news = r.log.filter(e => e.i === i).slice(0,4);
  const shipments = activity.convoys.filter(c => c.from === i || c.to === i);
  const report = news.map(e => `<li>Day ${e.day} · ${entries[e.event]}</li>`).join("");
  const carts = shipments.map(c => `<li>${esc(map.sites[c.from].name)} → ${esc(map.sites[c.to].name)}
    · ${c.amount} grain ${c.guarded ? "· guarded" : c.depart < r.day ? "· delayed" : ""}</li>`).join("");
  const dangers = t.stock < Math.ceil(t.households/12) ? " Food is scarce." : "";
  return `<div class="town">
    <div class="town-nav">${nav(-1,"‹ Previous")}<strong>${esc(v.name)}</strong>${nav(1,"Next ›")}</div>
    <p class="town-road">${signals.join(" · ")}</p>
    <div class="town-stats"><div>Grain<b>${t.stock}</b></div><div>Trust<b>${t.trust}%</b></div>
      <div>Unrest<b>${t.unrest}%</b></div><div>Workers<b>${t.labor}</b></div></div>
    <p>${esc(provincePolicy(s).motive)}${dangers}</p>
    ${carts ? '<ul class="town-carts">'+carts+"</ul>" : ""}
    <div class="town-army">Day ${r.day} · ${s.gold} denarii · ${s.supply} supply · One order a day</div>
    ${orders(s,map,t,r)}
    <details><summary>Grain ledger and dispatches</summary>
    <p>${t.households} households · ${b.open} grain at dawn<br>
    +${b.crop} harvested · +${b.arrivals} delivered · +${b.relief} relief<br>
    −${b.use} consumed · −${b.sent} sent · −${b.loss} lost · −${b.requisition} sold</p>
    ${report ? "<ul>"+report+"</ul>" : ""}
    ${t.scar ? "<p>Lasting mark · "+({raid:"Raided fields",battle:"Battle scars",broken:"Broken oath"})[t.scar]+"</p>" : ""}
    ${r.history.length ? "<h3>Earlier campaigns</h3>" + r.history.map(h => `<p>Chapter ${h.chapter+1} · ${h.held} governed · ${h.trust}% trust · ${h.scars} scarred towns · ${h.treaties} truces</p>`).join("") : ""}
    </details>
  </div>`;
}
export function provinceAction(id,s,map,modal,act) {
  if (!id?.startsWith("province-")) return false;
  if (locked(s)) return true;
  const [,site,order,day] = id.split("-"), i = Number(site);
  if (!Number.isInteger(i) || !map.sites[i]) return true;
  if (order) act({type:"province",i,order,day:Number(day)});
  else modal("Provinces",provinceView(s,map,i),true,"provinces");
  return true;
}
