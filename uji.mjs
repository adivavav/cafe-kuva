import assert from "node:assert/strict";
const base="http://127.0.0.1:3216";
for(const path of ["/","/staf","/kitchen","/member","/manifest.webmanifest"]){
 const res=await fetch(base+path);
 assert.equal(res.status,200,path);
}
const denied=await fetch(base+"/api/staff",{headers:{Accept:"application/json"}});
assert.equal(denied.status,401);
const catalog=await fetch(base+"/api/menu",{method:"POST",headers:{"Content-Type":"application/json",Accept:"application/json"},body:"{}"});
assert.equal(catalog.status,200);
assert.equal((await catalog.json()).menu.length,15);
console.log("Halaman lokal, katalog, dan pembatasan akses staf OK.");
