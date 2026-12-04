/* =========================================================
   Pakbook - front-end app logic
   Data is saved in localStorage so everything works offline.
   ========================================================= */

const STORAGE_KEY = "pakbook_data";

const REACTIONS = {
  like:  { emoji: "👍", label: "Like" },
  love:  { emoji: "❤️", label: "Love" },
  haha:  { emoji: "😂", label: "Haha" },
  wow:   { emoji: "😮", label: "Wow" }
};

// ---------- Data layer ----------
function seedData() {
  return {
    users: [
      { id: 1, first: "Ali", last: "Khan", email: "ali@pakbook.com", password: "123456", bio: "Coding and chai ☕", color: "#16a34a", showEmail: true, notify: true },
      { id: 2, first: "Sara", last: "Ahmed", email: "sara@pakbook.com", password: "123456", bio: "Photographer", color: "#16a34a", showEmail: true, notify: true },
      { id: 3, first: "Hassan", last: "Raza", email: "hassan@pakbook.com", password: "123456", bio: "Traveler", color: "#16a34a", showEmail: true, notify: true },
      { id: 4, first: "Ayesha", last: "Malik", email: "ayesha@pakbook.com", password: "123456", bio: "", color: "#16a34a", showEmail: true, notify: true }
    ],
    posts: [
      { id: 1, userId: 2, text: "Welcome to Pakbook! Excited to be here. 🌿", image: null, privacy: "public", reactions: { 1: "like", 3: "love" }, comments: [{ userId: 1, text: "Welcome Sara!" }], saved: [], hidden: [], createdAt: Date.now() - 3600000 },
      { id: 2, userId: 3, text: "Beautiful green hills on my weekend trip.", image: null, privacy: "friends", reactions: { 1: "wow" }, comments: [], saved: [], hidden: [], createdAt: Date.now() - 7200000 }
    ],
    friends: { 1: [2, 3], 2: [1], 3: [1], 4: [] },
    notifications: [],
    currentUserId: null,
    nextIds: { user: 5, post: 3 }
  };
}

function loadData() {
  const raw = localStorage.getItem(STORAGE_KEY);
  if (!raw) return seedData();
  const d = JSON.parse(raw);
  // Backward compatibility: add new fields to old saved data
  d.users.forEach(u => {
    if (u.bio === undefined) u.bio = "";
    if (u.color === undefined) u.color = "#16a34a";
    if (u.showEmail === undefined) u.showEmail = true;
    if (u.notify === undefined) u.notify = true;
  });
  d.posts.forEach(p => {
    if (!p.privacy) p.privacy = "public";
    if (!p.saved) p.saved = [];
    if (!p.hidden) p.hidden = [];
    if (!p.reactions) {
      // convert old "likes" array into reactions
      p.reactions = {};
      (p.likes || []).forEach(id => p.reactions[id] = "like");
      delete p.likes;
    }
  });
  if (!d.notifications) d.notifications = [];
  return d;
}

let data = loadData();

function saveData() {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
}

function currentUser() {
  return data.users.find(u => u.id === data.currentUserId) || null;
}

function userById(id) {
  return data.users.find(u => u.id === id);
}

function fullName(u) {
  return `${u.first} ${u.last}`;
}

function initials(u) {
  return (u.first[0] + u.last[0]).toUpperCase();
}

function timeAgo(ts) {
  const diff = Math.floor((Date.now() - ts) / 1000);
  if (diff < 60) return "just now";
  if (diff < 3600) return Math.floor(diff / 60) + " min ago";
  if (diff < 86400) return Math.floor(diff / 3600) + " hr ago";
  return Math.floor(diff / 86400) + " days ago";
}

function escapeHTML(str) {
  const div = document.createElement("div");
  div.textContent = str;
  return div.innerHTML;
}

function showToast(msg) {
  const t = document.getElementById("toast");
  t.textContent = msg;
  t.classList.remove("hidden");
  t.classList.add("toast-show");
  clearTimeout(showToast._timer);
  showToast._timer = setTimeout(() => t.classList.add("hidden"), 2200);
}

function addNotification(userId, text) {
  data.notifications.unshift({ id: Date.now(), userId, text, read: false, createdAt: Date.now() });
  data.notifications = data.notifications.slice(0, 30);
  saveData();
  renderNotifications();
}

// Apply the user's accent color to the whole UI
function applyAccent(color) {
  document.documentElement.style.setProperty("--pb-accent", color);
  const style = document.getElementById("accent-style") || document.createElement("style");
  style.id = "accent-style";
  style.textContent = `
    .bg-green-600 { background-color: ${color} !important; }
    .text-green-600, .text-green-700 { color: ${color} !important; }
    .bg-green-700, .hover\\:bg-green-700:hover { background-color: ${color} !important; }
    .ring-green-500:focus, .focus\\:ring-green-500:focus { --tw-ring-color: ${color} !important; }
  `;
  document.head.appendChild(style);
}

// Apply dark theme
function applyTheme(dark) {
  document.documentElement.classList.toggle("dark", dark);
  document.getElementById("set-dark").checked = dark;
}

// ---------- Auth ----------
const loginForm = document.getElementById("login-form");
const signupForm = document.getElementById("signup-form");

document.getElementById("show-signup").addEventListener("click", e => {
  e.preventDefault();
  loginForm.classList.add("hidden");
  signupForm.classList.remove("hidden");
});

document.getElementById("show-login").addEventListener("click", e => {
  e.preventDefault();
  signupForm.classList.add("hidden");
  loginForm.classList.remove("hidden");
});

loginForm.addEventListener("submit", e => {
  e.preventDefault();
  const email = document.getElementById("login-email").value.trim().toLowerCase();
  const pass = document.getElementById("login-password").value;
  const user = data.users.find(u => u.email === email && u.password === pass);
  const err = document.getElementById("login-error");
  if (!user) {
    err.textContent = "Incorrect email or password.";
    err.classList.remove("hidden");
    return;
  }
  err.classList.add("hidden");
  data.currentUserId = user.id;
  saveData();
  enterApp();
});

signupForm.addEventListener("submit", e => {
  e.preventDefault();
  const email = document.getElementById("signup-email").value.trim().toLowerCase();
  const err = document.getElementById("signup-error");
  if (data.users.some(u => u.email === email)) {
    err.textContent = "An account with this email already exists.";
    err.classList.remove("hidden");
    return;
  }
  const user = {
    id: data.nextIds.user++,
    first: document.getElementById("signup-first").value.trim(),
    last: document.getElementById("signup-last").value.trim(),
    email,
    password: document.getElementById("signup-password").value,
    bio: "", color: "#16a34a", showEmail: true, notify: true
  };
  data.users.push(user);
  data.friends[user.id] = [];
  data.currentUserId = user.id;
  saveData();
  showToast("Welcome to Pakbook, " + user.first + "!");
  enterApp();
});

document.getElementById("logout-btn").addEventListener("click", () => {
  data.currentUserId = null;
  saveData();
  document.getElementById("app").classList.add("hidden");
  document.getElementById("auth-screen").classList.remove("hidden");
  loginForm.reset();
});

// ---------- App shell ----------
function enterApp() {
  document.getElementById("auth-screen").classList.add("hidden");
  document.getElementById("app").classList.remove("hidden");
  const me = currentUser();
  document.getElementById("nav-avatar").textContent = initials(me);
  document.getElementById("composer-avatar").textContent = initials(me);
  applyAccent(me.color);
  applyTheme(localStorage.getItem("pakbook_dark") === "1");
  renderAll();
  showView("feed");
}

const views = ["feed", "profile", "friends", "explore", "saved", "settings"];

function showView(name) {
  views.forEach(v => document.getElementById("view-" + v).classList.toggle("hidden", v !== name));
  document.querySelectorAll(".nav-link").forEach(btn =>
    btn.classList.toggle("active", btn.dataset.view === name));
  if (name === "profile") renderProfile();
  if (name === "friends") renderFriends();
  if (name === "explore") renderExplore();
  if (name === "feed") renderFeed();
  if (name === "saved") renderSaved();
  if (name === "settings") renderSettings();
  window.scrollTo({ top: 0, behavior: "smooth" });
}

document.querySelectorAll(".nav-link").forEach(btn =>
  btn.addEventListener("click", () => showView(btn.dataset.view)));

document.getElementById("nav-avatar").addEventListener("click", () => showView("profile"));

// ---------- Theme & notifications ----------
document.getElementById("theme-toggle").addEventListener("click", () => {
  const dark = !document.documentElement.classList.contains("dark");
  localStorage.setItem("pakbook_dark", dark ? "1" : "0");
  applyTheme(dark);
});

document.getElementById("set-dark").addEventListener("change", e => {
  localStorage.setItem("pakbook_dark", e.target.checked ? "1" : "0");
  applyTheme(e.target.checked);
});

document.getElementById("notif-btn").addEventListener("click", e => {
  e.stopPropagation();
  document.getElementById("notif-panel").classList.toggle("hidden");
  // Mark as seen when opened
  data.notifications.forEach(n => n.read = true);
  saveData();
  renderNotifications();
});

document.getElementById("notif-clear").addEventListener("click", () => {
  data.notifications.forEach(n => n.read = true);
  saveData();
  renderNotifications();
});

document.addEventListener("click", e => {
  // Close notification panel when clicking outside
  if (!e.target.closest("#notif-panel") && !e.target.closest("#notif-btn")) {
    document.getElementById("notif-panel").classList.add("hidden");
  }
  // Close any open reaction pickers or post menus
  if (!e.target.closest(".reaction-wrap")) {
    document.querySelectorAll(".reaction-picker.open").forEach(p => p.classList.remove("open"));
  }
  if (!e.target.closest(".menu-wrap")) {
    document.querySelectorAll(".post-menu.open").forEach(m => m.classList.remove("open"));
  }
});

function renderNotifications() {
  const me = currentUser();
  if (!me) return;
  const mine = data.notifications.filter(n => n.userId === me.id);
  const unread = mine.filter(n => !n.read).length;
  const badge = document.getElementById("notif-badge");
  badge.textContent = unread;
  badge.classList.toggle("hidden", unread === 0);
  document.getElementById("notif-list").innerHTML = mine.length
    ? mine.slice(0, 15).map(n => `
        <li class="p-2 rounded-lg ${n.read ? "" : "bg-green-50"}">
          ${escapeHTML(n.text)}
          <div class="text-xs text-gray-500">${timeAgo(n.createdAt)}</div>
        </li>`).join("")
    : `<li class="text-gray-500">No notifications yet.</li>`;
}

// ---------- Posts ----------
let pendingImage = null;

document.getElementById("post-image").addEventListener("change", e => {
  const file = e.target.files[0];
  if (!file) return;
  const reader = new FileReader();
  reader.onload = ev => {
    pendingImage = ev.target.result;
    const img = document.getElementById("post-preview");
    img.src = pendingImage;
    img.classList.remove("hidden");
    document.getElementById("remove-image").classList.remove("hidden");
  };
  reader.readAsDataURL(file);
});

document.getElementById("remove-image").addEventListener("click", clearComposerImage);

function clearComposerImage() {
  pendingImage = null;
  document.getElementById("post-image").value = "";
  document.getElementById("post-preview").classList.add("hidden");
  document.getElementById("remove-image").classList.add("hidden");
}

document.getElementById("post-form").addEventListener("submit", e => {
  e.preventDefault();
  const text = document.getElementById("post-text").value.trim();
  if (!text && !pendingImage) return;
  data.posts.unshift({
    id: data.nextIds.post++,
    userId: currentUser().id,
    text,
    image: pendingImage,
    privacy: document.getElementById("post-privacy").value,
    reactions: {},
    comments: [],
    saved: [],
    hidden: [],
    createdAt: Date.now()
  });
  saveData();
  document.getElementById("post-text").value = "";
  clearComposerImage();
  renderFeed();
  showToast("Your post was published!");
});

document.getElementById("feed-sort").addEventListener("change", renderFeed);

function setReaction(postId, type) {
  const post = data.posts.find(p => p.id === postId);
  const me = currentUser().id;
  if (post.reactions[me] === type) delete post.reactions[me]; // tap same again = remove
  else {
    post.reactions[me] = type;
    if (post.userId !== me) addNotification(post.userId, `${fullName(currentUser())} reacted ${REACTIONS[type].emoji} to your post.`);
  }
  saveData();
  refreshCurrentView();
}

function addComment(postId, text) {
  const post = data.posts.find(p => p.id === postId);
  const me = currentUser();
  post.comments.push({ userId: me.id, text });
  if (post.userId !== me.id) addNotification(post.userId, `${fullName(me)} commented: "${text.slice(0, 40)}"`);
  saveData();
  refreshCurrentView();
}

function toggleSave(postId) {
  const post = data.posts.find(p => p.id === postId);
  const me = currentUser().id;
  post.saved = post.saved.includes(me) ? post.saved.filter(id => id !== me) : [...post.saved, me];
  saveData();
  showToast(post.saved.includes(me) ? "Post saved." : "Removed from saved.");
  refreshCurrentView();
}

function hidePost(postId) {
  const post = data.posts.find(p => p.id === postId);
  post.hidden.push(currentUser().id);
  saveData();
  refreshCurrentView();
  showToast("Post hidden from your feed.");
}

function deletePost(postId) {
  data.posts = data.posts.filter(p => p.id !== postId);
  saveData();
  refreshCurrentView();
  showToast("Post deleted.");
}

function editPost(postId) {
  const post = data.posts.find(p => p.id === postId);
  const updated = prompt("Edit your post:", post.text);
  if (updated === null) return;
  post.text = updated.trim();
  saveData();
  refreshCurrentView();
  showToast("Post updated.");
}

function changePrivacy(postId, privacy) {
  const post = data.posts.find(p => p.id === postId);
  post.privacy = privacy;
  saveData();
  refreshCurrentView();
  showToast("Privacy updated.");
}

function refreshCurrentView() {
  const active = views.find(v => !document.getElementById("view-" + v).classList.contains("hidden"));
  if (active === "feed") renderFeed();
  if (active === "profile") renderProfile();
  if (active === "saved") renderSaved();
}

function reactionSummary(post) {
  const counts = {};
  Object.values(post.reactions).forEach(t => counts[t] = (counts[t] || 0) + 1);
  return Object.entries(counts).map(([t, n]) => `${REACTIONS[t].emoji}${n}`).join(" ");
}

function postCardHTML(post) {
  const author = userById(post.userId);
  const me = currentUser();
  const myReaction = post.reactions[me.id];
  const isSaved = post.saved.includes(me.id);
  const privacyLabel = { public: "🌍 Public", friends: "👥 Friends", "only-me": "🔒 Only me" }[post.privacy];

  const commentsHTML = post.comments.map(c => {
    const cu = userById(c.userId);
    return `<div class="flex gap-2 text-sm">
      <div class="w-7 h-7 rounded-full bg-green-600 text-white flex items-center justify-center text-xs font-bold shrink-0">${initials(cu)}</div>
      <div class="bg-gray-100 rounded-2xl px-3 py-1.5"><span class="font-semibold">${escapeHTML(fullName(cu))}</span><br>${escapeHTML(c.text)}</div>
    </div>`;
  }).join("");

  const isMine = post.userId === me.id;
  const menuItems = [
    `<button data-act="save" class="w-full text-left px-3 py-2 hover:bg-gray-100 rounded-lg text-sm">${isSaved ? "🔖 Unsave post" : "🔖 Save post"}</button>`,
    `<button data-act="copy" class="w-full text-left px-3 py-2 hover:bg-gray-100 rounded-lg text-sm">📋 Copy text</button>`,
    `<button data-act="hide" class="w-full text-left px-3 py-2 hover:bg-gray-100 rounded-lg text-sm">🙈 Hide post</button>`,
    isMine ? `<button data-act="edit" class="w-full text-left px-3 py-2 hover:bg-gray-100 rounded-lg text-sm">✏️ Edit post</button>` : "",
    isMine ? `<button data-act="privacy" class="w-full text-left px-3 py-2 hover:bg-gray-100 rounded-lg text-sm">🔐 Change privacy</button>` : "",
    isMine ? `<button data-act="delete" class="w-full text-left px-3 py-2 hover:bg-red-50 text-red-500 rounded-lg text-sm">🗑 Delete post</button>` : ""
  ].join("");

  const pickerHTML = Object.entries(REACTIONS).map(([k, r]) =>
    `<button data-react="${k}" title="${r.label}">${r.emoji}</button>`).join("");

  return `
  <article class="post-card bg-white rounded-xl shadow p-4" data-post="${post.id}">
    <div class="flex items-start justify-between">
      <div class="flex gap-3">
        <div class="w-10 h-10 rounded-full bg-green-600 text-white flex items-center justify-center font-bold">${initials(author)}</div>
        <div>
          <p class="font-semibold">${escapeHTML(fullName(author))}</p>
          <p class="text-xs text-gray-500">${timeAgo(post.createdAt)} · ${privacyLabel}</p>
        </div>
      </div>
      <div class="menu-wrap relative">
        <button data-act="menu" class="text-gray-500 hover:bg-gray-100 rounded-full w-8 h-8 font-bold">&#8943;</button>
        <div class="post-menu absolute right-0 mt-1 w-48 bg-white rounded-xl shadow-lg p-1 z-20">${menuItems}</div>
      </div>
    </div>
    ${post.text ? `<p class="mt-3 whitespace-pre-wrap">${escapeHTML(post.text)}</p>` : ""}
    ${post.image ? `<img src="${post.image}" class="mt-3 rounded-lg w-full max-h-96 object-cover" alt="Post image" />` : ""}
    <div class="flex justify-between text-xs text-gray-500 mt-3 border-b pb-2">
      <span>${reactionSummary(post) || "No reactions yet"}</span>
      <span>${post.comments.length} comments</span>
    </div>
    <div class="flex mt-2 gap-2">
      <div class="reaction-wrap relative flex-1">
        <button data-act="like" class="w-full py-2 rounded-lg hover:bg-green-50 font-medium ${myReaction ? "text-green-600" : "text-gray-600"}">
          ${myReaction ? REACTIONS[myReaction].emoji + " " + REACTIONS[myReaction].label : "👍 Like"}
        </button>
        <div class="reaction-picker">${pickerHTML}</div>
      </div>
      <button data-act="focus" class="flex-1 py-2 rounded-lg hover:bg-green-50 font-medium text-gray-600">💬 Comment</button>
      <button data-act="savebtn" class="flex-1 py-2 rounded-lg hover:bg-green-50 font-medium ${isSaved ? "text-green-600" : "text-gray-600"}">${isSaved ? "🔖 Saved" : "🔖 Save"}</button>
    </div>
    <div class="mt-3 space-y-2">${commentsHTML}</div>
    <form class="comment-form mt-3 flex gap-2">
      <input type="text" placeholder="Write a comment..." required
        class="flex-1 bg-gray-100 rounded-full px-4 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-green-500" />
      <button type="submit" class="text-green-600 font-semibold text-sm px-2">Send</button>
    </form>
  </article>`;
}

function bindPostEvents(container) {
  container.querySelectorAll("article[data-post]").forEach(card => {
    const id = Number(card.dataset.post);

    // Like button: quick tap toggles Like; the picker opens on hover/long press
    const likeBtn = card.querySelector('[data-act="like"]');
    const picker = card.querySelector(".reaction-picker");
    let pressTimer;
    likeBtn.addEventListener("mousedown", () => pressTimer = setTimeout(() => picker.classList.add("open"), 400));
    likeBtn.addEventListener("mouseup", () => clearTimeout(pressTimer));
    likeBtn.addEventListener("mouseleave", () => clearTimeout(pressTimer));
    likeBtn.addEventListener("click", e => {
      if (picker.classList.contains("open")) return;
      setReaction(id, data.posts.find(p => p.id === id).reactions[currentUser().id] ? data.posts.find(p => p.id === id).reactions[currentUser().id] : "like");
    });
    card.querySelectorAll("[data-react]").forEach(b =>
      b.addEventListener("click", () => setReaction(id, b.dataset.react)));

    card.querySelector('[data-act="focus"]').addEventListener("click", () =>
      card.querySelector(".comment-form input").focus());
    card.querySelector('[data-act="savebtn"]').addEventListener("click", () => toggleSave(id));

    card.querySelector(".comment-form").addEventListener("submit", e => {
      e.preventDefault();
      const input = card.querySelector(".comment-form input");
      if (input.value.trim()) addComment(id, input.value.trim());
    });

    // Post menu
    const menu = card.querySelector(".post-menu");
    card.querySelector('[data-act="menu"]').addEventListener("click", e => {
      e.stopPropagation();
      document.querySelectorAll(".post-menu.open").forEach(m => { if (m !== menu) m.classList.remove("open"); });
      menu.classList.toggle("open");
    });
    menu.querySelectorAll("[data-act]").forEach(btn => btn.addEventListener("click", () => {
      menu.classList.remove("open");
      const act = btn.dataset.act;
      const post = data.posts.find(p => p.id === id);
      if (act === "save") toggleSave(id);
      if (act === "copy") {
        navigator.clipboard.writeText(post.text || "").then(() => showToast("Text copied!"), () => showToast("Copy failed."));
      }
      if (act === "hide") hidePost(id);
      if (act === "edit") editPost(id);
      if (act === "privacy") {
        const choice = prompt("Privacy: type public, friends, or only-me", post.privacy);
        if (["public", "friends", "only-me"].includes(choice)) changePrivacy(id, choice);
      }
      if (act === "delete" && confirm("Delete this post?")) deletePost(id);
    }));
  });
}

// ---------- Renderers ----------
function sortPosts(list) {
  const mode = document.getElementById("feed-sort").value;
  if (mode === "oldest") return [...list].sort((a, b) => a.createdAt - b.createdAt);
  if (mode === "popular") return [...list].sort((a, b) => Object.keys(b.reactions).length - Object.keys(a.reactions).length);
  return [...list].sort((a, b) => b.createdAt - a.createdAt);
}

function renderFeed() {
  const me = currentUser();
  const friendIds = [me.id, ...(data.friends[me.id] || [])];
  const visible = data.posts.filter(p =>
    !p.hidden.includes(me.id) &&
    (p.userId === me.id ? true : friendIds.includes(p.userId) && p.privacy !== "only-me") ||
    (p.privacy === "public" && !p.hidden.includes(me.id))
  );
  const unique = [...new Map(visible.map(p => [p.id, p])).values()];
  const list = document.getElementById("feed-list");
  const sorted = sortPosts(unique);
  list.innerHTML = sorted.length
    ? sorted.map(postCardHTML).join("")
    : `<div class="bg-white rounded-xl shadow p-6 text-center text-gray-500">No posts yet. Add some friends to see their updates!</div>`;
  bindPostEvents(list);
}

function renderProfile() {
  const me = currentUser();
  document.getElementById("profile-avatar").textContent = initials(me);
  document.getElementById("profile-name").textContent = fullName(me);
  document.getElementById("profile-bio").textContent = me.bio || "";
  document.getElementById("profile-email").textContent = me.showEmail ? me.email : "";
  document.getElementById("profile-count").textContent = `${(data.friends[me.id] || []).length} friends`;
  const mine = data.posts.filter(p => p.userId === me.id);
  const list = document.getElementById("profile-posts");
  list.innerHTML = mine.length
    ? sortPosts(mine).map(postCardHTML).join("")
    : `<div class="bg-white rounded-xl shadow p-6 text-center text-gray-500">You haven't posted anything yet.</div>`;
  bindPostEvents(list);
}

function renderSaved() {
  const me = currentUser();
  const saved = data.posts.filter(p => p.saved.includes(me.id));
  const list = document.getElementById("saved-list");
  list.innerHTML = saved.length
    ? saved.map(postCardHTML).join("")
    : `<div class="bg-white rounded-xl shadow p-6 text-center text-gray-500">Nothing saved yet. Tap 🔖 on any post to save it.</div>`;
  bindPostEvents(list);
}

function personCardHTML(u, actionHTML) {
  return `<div class="flex items-center justify-between border rounded-lg p-3">
    <div class="flex items-center gap-3">
      <div class="w-11 h-11 rounded-full bg-green-600 text-white flex items-center justify-center font-bold">${initials(u)}</div>
      <div>
        <p class="font-semibold">${escapeHTML(fullName(u))}</p>
        <p class="text-xs text-gray-500">${escapeHTML(u.bio || u.email)}</p>
      </div>
    </div>
    ${actionHTML}
  </div>`;
}

function renderFriends(filter = "") {
  const me = currentUser();
  const q = filter.trim().toLowerCase();
  const ids = (data.friends[me.id] || []).filter(id => fullName(userById(id)).toLowerCase().includes(q));
  const list = document.getElementById("friends-list");
  list.innerHTML = ids.length
    ? ids.map(id => personCardHTML(userById(id),
        `<button data-unfriend="${id}" class="text-sm text-red-500 hover:underline">Unfriend</button>`)).join("")
    : `<p class="text-gray-500 col-span-full">${q ? "No friends match your search." : "You have no friends yet. Visit Explore to find people."}</p>`;
  list.querySelectorAll("[data-unfriend]").forEach(btn =>
    btn.addEventListener("click", () => {
      const id = Number(btn.dataset.unfriend);
      data.friends[me.id] = data.friends[me.id].filter(f => f !== id);
      data.friends[id] = (data.friends[id] || []).filter(f => f !== me.id);
      saveData();
      renderFriends(document.getElementById("friend-search").value);
      renderContacts();
      showToast("Friend removed.");
    }));
}

document.getElementById("friend-search").addEventListener("input", e => renderFriends(e.target.value));

function renderExplore() {
  const me = currentUser();
  const mine = data.friends[me.id] || [];
  const people = data.users.filter(u => u.id !== me.id && !mine.includes(u.id));
  const list = document.getElementById("explore-list");
  list.innerHTML = people.length
    ? people.map(u => personCardHTML(u,
        `<button data-add="${u.id}" class="text-sm bg-green-600 hover:bg-green-700 text-white px-3 py-1.5 rounded-lg">Add friend</button>`)).join("")
    : `<p class="text-gray-500 col-span-full">You are friends with everyone!</p>`;
  list.querySelectorAll("[data-add]").forEach(btn =>
    btn.addEventListener("click", () => {
      const id = Number(btn.dataset.add);
      data.friends[me.id].push(id);
      data.friends[id] = data.friends[id] || [];
      data.friends[id].push(me.id);
      const target = userById(id);
      if (target.notify) addNotification(id, `${fullName(me)} added you as a friend.`);
      saveData();
      renderExplore();
      renderContacts();
      showToast("Friend added!");
    }));
}

function renderContacts() {
  const me = currentUser();
  const ids = data.friends[me.id] || [];
  document.getElementById("contacts-list").innerHTML = ids.length
    ? ids.map(id => {
        const u = userById(id);
        return `<li class="flex items-center gap-2 text-sm">
          <div class="w-8 h-8 rounded-full bg-green-600 text-white flex items-center justify-center text-xs font-bold">${initials(u)}</div>
          <span>${escapeHTML(fullName(u))}</span>
        </li>`;
      }).join("")
    : `<li class="text-sm text-gray-500">No contacts yet</li>`;
}

function renderSettings() {
  const me = currentUser();
  document.getElementById("set-first").value = me.first;
  document.getElementById("set-last").value = me.last;
  document.getElementById("set-bio").value = me.bio || "";
  document.getElementById("set-show-email").checked = !!me.showEmail;
  document.getElementById("set-notify").checked = !!me.notify;
  document.getElementById("set-dark").checked = document.documentElement.classList.contains("dark");
  highlightColor(me.color);
}

function highlightColor(color) {
  document.querySelectorAll("#color-options button").forEach(b => {
    const active = b.dataset.color === color;
    b.classList.toggle("ring-2", active);
    b.classList.toggle("ring-offset-2", active);
    b.classList.toggle("ring-green-300", active);
  });
}

let pickedColor = null;
document.querySelectorAll("#color-options button").forEach(b =>
  b.addEventListener("click", () => {
    pickedColor = b.dataset.color;
    highlightColor(pickedColor);
    applyAccent(pickedColor);
  }));

document.getElementById("settings-form").addEventListener("submit", e => {
  e.preventDefault();
  const me = currentUser();
  me.first = document.getElementById("set-first").value.trim();
  me.last = document.getElementById("set-last").value.trim();
  me.bio = document.getElementById("set-bio").value.trim();
  me.showEmail = document.getElementById("set-show-email").checked;
  me.notify = document.getElementById("set-notify").checked;
  if (pickedColor) me.color = pickedColor;
  saveData();
  pickedColor = null;
  document.getElementById("nav-avatar").textContent = initials(me);
  document.getElementById("composer-avatar").textContent = initials(me);
  applyAccent(me.color);
  renderContacts();
  showToast("Settings saved!");
});

document.getElementById("delete-account").addEventListener("click", () => {
  const me = currentUser();
  if (!confirm("Delete your account and all your posts? This cannot be undone.")) return;
  data.users = data.users.filter(u => u.id !== me.id);
  data.posts = data.posts.filter(p => p.userId !== me.id);
  Object.keys(data.friends).forEach(id => {
    data.friends[id] = (data.friends[id] || []).filter(f => f !== me.id);
  });
  delete data.friends[me.id];
  data.notifications = data.notifications.filter(n => n.userId !== me.id);
  data.currentUserId = null;
  saveData();
  document.getElementById("logout-btn").click();
  showToast("Account deleted.");
});

function renderAll() {
  renderContacts();
  renderNotifications();
}

// Search filter on feed (name or text match)
document.getElementById("search-input").addEventListener("input", e => {
  const q = e.target.value.trim().toLowerCase();
  if (!q) return renderFeed();
  const list = document.getElementById("feed-list");
  const matches = data.posts.filter(p => {
    const a = userById(p.userId);
    return fullName(a).toLowerCase().includes(q) || p.text.toLowerCase().includes(q);
  });
  list.innerHTML = matches.length ? matches.map(postCardHTML).join("")
    : `<div class="bg-white rounded-xl shadow p-6 text-center text-gray-500">No results for "${escapeHTML(q)}"</div>`;
  bindPostEvents(list);
});

// ---------- Boot ----------
// Apply saved theme before login screen shows
applyTheme(localStorage.getItem("pakbook_dark") === "1");

if (data.currentUserId && currentUser()) {
  enterApp();
}