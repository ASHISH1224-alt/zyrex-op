const $ = s => document.querySelector(s);
const loginPanel = $("#loginPanel"), dashboard = $("#dashboard");
async function api(url, options={}) {
  const response = await fetch(url, options);
  const data = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(data.error || "Request failed.");
  return data;
}
function esc(value) { return String(value ?? "").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c])); }
async function showDashboard() {
  loginPanel.hidden = true; dashboard.hidden = false;
  await Promise.all([loadRegistrations(), loadAdminVideos()]);
}
async function checkSession() {
  try { const state = await api("/api/admin/me"); if (state.authenticated) await showDashboard(); } catch {}
}
$("#loginForm").addEventListener("submit", async e => {
  e.preventDefault(); const msg=$("#loginMessage"); msg.textContent="";
  try { await api("/api/admin/login",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({password:new FormData(e.currentTarget).get("password")})}); e.currentTarget.reset(); await showDashboard(); }
  catch(err) { msg.textContent=err.message; msg.className="form-message error"; }
});
$("#logoutButton").addEventListener("click", async()=>{await api("/api/admin/logout",{method:"POST"});dashboard.hidden=true;loginPanel.hidden=false;});
$("#uploadForm").addEventListener("submit", async e=>{
  e.preventDefault();const msg=$("#uploadMessage"),button=e.currentTarget.querySelector("button");button.disabled=true;msg.textContent="Uploading…";
  try {await api("/api/admin/videos",{method:"POST",body:new FormData(e.currentTarget)});msg.textContent="Video uploaded and published.";msg.className="form-message success";e.currentTarget.reset();await loadAdminVideos();}
  catch(err){msg.textContent=err.message;msg.className="form-message error";}
  finally{button.disabled=false;}
});
async function loadRegistrations(){
  const rows=await api("/api/admin/registrations"),target=$("#registrations");
  if(!rows.length){target.innerHTML='<p class="muted">No registrations yet.</p>';return;}
  target.innerHTML=`<table><thead><tr><th>Real name</th><th>Game name</th><th>UID</th><th>Game</th><th>Email</th><th></th></tr></thead><tbody>${rows.map(r=>`<tr><td>${esc(r.real_name)}</td><td>${esc(r.game_name)}</td><td>${esc(r.game_uid)}</td><td>${esc(r.game)}</td><td>${esc(r.email)}</td><td><button class="delete" data-registration="${r.id}">Delete</button></td></tr>`).join("")}</tbody></table>`;
  target.querySelectorAll("[data-registration]").forEach(btn=>btn.addEventListener("click",async()=>{if(confirm("Delete this registration?")){await api(`/api/admin/registrations/${btn.dataset.registration}`,{method:"DELETE"});loadRegistrations();}}));
}
async function loadAdminVideos(){
  const videos=await api("/api/videos"),target=$("#adminVideos");
  target.innerHTML=videos.length?videos.map(v=>`<div class="admin-video"><span>${esc(v.title)}</span><button class="delete" data-video="${v.id}">Delete</button></div>`).join(""):'<p class="muted">No videos published yet.</p>';
  target.querySelectorAll("[data-video]").forEach(btn=>btn.addEventListener("click",async()=>{if(confirm("Delete this video?")){await api(`/api/admin/videos/${btn.dataset.video}`,{method:"DELETE"});loadAdminVideos();}}));
}
checkSession();
