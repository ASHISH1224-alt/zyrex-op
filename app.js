const $ = (s) => document.querySelector(s);
$("#year").textContent = new Date().getFullYear();
$("#navToggle").addEventListener("click", () => $("#nav").classList.toggle("open"));
$("#nav").querySelectorAll("a").forEach(a => a.addEventListener("click", () => $("#nav").classList.remove("open")));

async function loadVideos() {
  const grid = $("#videoGrid");
  try {
    const res = await fetch("/api/videos");
    const videos = await res.json();
    if (!videos.length) { grid.innerHTML = '<p class="muted">No videos uploaded yet. Check back soon!</p>'; return; }
    grid.innerHTML = videos.map(v => `<article class="video-card">
      <video controls preload="metadata" src="${v.url}"></video>
      <div class="video-info"><h3>${escapeHtml(v.title)}</h3><p>${escapeHtml(v.description || "")}</p></div>
    </article>`).join("");
  } catch { grid.innerHTML = '<p class="muted">Videos are temporarily unavailable.</p>'; }
}
function escapeHtml(value) {
  return String(value).replace(/[&<>"']/g, c => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
}
$("#registerForm").addEventListener("submit", async (event) => {
  event.preventDefault();
  const form = event.currentTarget;
  const button = form.querySelector("button");
  const message = $("#registerMessage");
  button.disabled = true; button.textContent = "Submitting…"; message.textContent = "";
  const data = Object.fromEntries(new FormData(form).entries());
  try {
    const response = await fetch("/api/register", {method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify(data)});
    const result = await response.json();
    if (!response.ok) throw new Error(result.error || "Registration failed.");
    message.textContent = result.message + ` Your registration number is #${result.registrationId}.`;
    message.className = "form-message success";
    form.reset();
  } catch (error) { message.textContent = error.message; message.className = "form-message error"; }
  finally { button.disabled = false; button.innerHTML = 'Register Now <span>↗</span>'; }
});
loadVideos();
