/* =========================================================
   Pakbook - front-end app logic
   Data is saved in localStorage so everything works offline.
   ========================================================= */

const STORAGE_KEY = "pakbook_data";
const DAY_MS = 24 * 60 * 60 * 1000;

const REACTIONS = {
  like:  { emoji: "👍", label: "Like" },
  love:  { emoji: "❤️", label: "Love" },
  haha:  { emoji: "😂", label: "Haha" },
  wow:   { emoji: "😮", label: "Wow" }
};

const EMOJIS = ["😀","😂","😍","🥰","😎","🤔","😢","😡","👍","👏","🙏","🔥","🎉","💚","🌿","☕","🌙","⭐","🇵🇰","🌄","📸","✈️","🍉","🎵"];

const STORY_COLORS = ["#16a34a", "#2563eb", "#9333ea", "#ea580c", "#db2777", "#0d9488"];

// ---------- Data layer ----------
function seedData() {
  return {
    users: [
      { id: 1, first: "Ali", last: "Khan", email: "ali@pakbook.com", password: "123456", bio: "Coding and chai ☕", color: "#16a34a", showEmail: true, notify: true, font: "medium", blocked: [] },
      { id: 2, first: "Sara", last: "Ahmed", email: "sara@pakbook.com", password: "123456", bio: "Photographer", color: "#16a34a", showEmail: true, notify: true, font: "medium", blocked: [] },
      { id: 3, first: "Hassan", last: "Raza", email: "hassan@pakbook.com", password: "123456", bio: "Traveler", color: "#16a34a", showEmail: true, notify: true, font: "medium", blocked: [] },
      { id: 4, first: "Ayesha", last: "Malik", email: "ayesha@pakbook.com", password: "123456", bio: "", color: "#16a34a", showEmail: true, notify: true, font: "medium", blocked: [] }
    ],
    posts: [
      { id: 1, userId: 2, text: "Welcome to Pakbook! Excited to be here. 🌿", image: null, privacy: "public", reactions: { 1: "like", 3: "love" }, comments: [{ userId: 1, text: "Welcome Sara!" }], saved: [], hidden: [], groupId: null, pageId: null, createdAt: Date.now() - 3600000 },
      { id: 2, userId: 3, text: "Beautiful green hills on my weekend trip.", image: null, privacy: "friends", reactions: { 1: "wow" }, comments: [], saved: [], hidden: [], groupId: null, pageId: null, createdAt: Date.now() - 7200000 }
    ],
    friends: { 1: [2, 3], 2: [1], 3: [1], 4: [] },
    requests: [],          // { from, to, createdAt }
    groups: [
      { id: 1, name: "Karachi Foodies", desc: "Share the best food spots in the city.", ownerId: 2, members: [2, 1] }
    ],
    pages: [
      { id: 1, name: "Pakistan Travel Diaries", desc: "Stories and photos from across Pakistan.", ownerId: 3, followers: [3, 1] }
    ],
    stories: [
      { id: 1, userId: 3, text: "Good morning from the mountains! 🏔️", color: "#16a34a", createdAt: Date.now() - 1800000, viewers: [] }
    ],
    notifications: [],
    currentUserId: null,
    nextIds: { user: 5, post: 3, group: 2, page: 2, story: 2 }
  };
}

function loadData() {
  const raw = localStorage.getItem(STORAGE_KEY);
  if (!raw) return seedData();
  const d = JSON.parse(raw);
  // Backward compatibility: fill in fields that older saved data may not have
  d.users.forEach(u => {
    if (u.bio === undefined) u.bio = "";
    if (u.color === undefined) u.color = "#16a34a";
    if (u.showEmail === undefined) u.showEmail = true;
    if (u.notify === undefined) u.notify = true;
    if (!u.font) u.font = "medium";
    if (!u.blocked) u.blocked = [];
  });
  d.posts.forEach(p => {
    if (!p.privacy) p.privacy = "public";
    if (!p.saved) p.saved = [];
    if (!p.hidden) p.hidden = [];
    if (p.groupId === undefined) p.groupId = null;
    if (p.pageId === undefined) p.pageId = null;
    if (!p.reactions) {
      p.reactions = {};
      (p.likes || []).forEach(id => p.reactions[id] = "like");
      delete p.likes;
    }
  });
  if (!d.notifications) d.notifications = [];
  if (!d.requests) d.requests = [];
  if (!d.groups) d.groups = seedData().groups;
  if (!d.pages) d.pages = seedData().pages;
  if (!d.stories) d.stories = [];
  if (!d.nextIds.group) d.nextIds.group = 2;
  if (!d.nextIds.page) d.nextIds.page = 2;
  if (!d.nextIds.story) d.nextIds.story = 1;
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
  data.notifications = data.notifications.slice(0, 40);
  saveData();
  renderNotifications();
}

// Two users block each other for interactions
function isBlocked(a, b) {
  const ua = userById(a), ub = userById(b);
  return (ua && ua.blocked.includes(b)) || (ub && ub.blocked.includes(a));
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

// Apply font size scale
const FONT_SCALE = { small: 0.9, medium: 1, large: 1.12 };
function applyFont(size) {
  document.documentElement.style.setProperty("--pb-font-scale", FONT_SCALE[size] || 1);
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
    bio: "", color: "#16a34a", showEmail: true, notify: true, font: "medium", blocked: []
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
  applyFont(me.font);
  applyTheme(localStorage.getItem("pakbook_dark") === "1");
  populateTargetSelect();
  renderAll();
  showView("feed");
}

const views = ["feed", "profile", "friends", "requests", "explore", "groups", "pages", "saved", "settings"];

function showView(name) {
  views.forEach(v => document.getElementById("view-" + v).classList.toggle("hidden", v !== name));
  document.querySelectorAll(".nav-link").forEach(btn =>
    btn.classList.toggle("active", btn.dataset.view === name));
  if (name === "profile") renderProfile();
  if (name === "friends") renderFriends();
  if (name === "requests") renderRequests();
  if (name === "explore") renderExplore();
  if (name === "feed") { renderStories(); renderFeed(); }
  if (name === "groups") renderGroups();
  if (name === "pages") renderPages();
  if (name === "saved") renderSaved();
  if (name === "settings") renderSettings();
  window.scrollTo({ top: 0, behavior: "smooth" });
}

document.querySelectorAll(".nav-link, #req-btn").forEach(btn =>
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
  if (!e.target.closest("#notif-panel") && !e.target.closest("#notif-btn")) {
    document.getElementById("notif-panel").classList.add("hidden");
  }
  if (!e.target.closest("#emoji-panel") && !e.target.closest("#emoji-btn")) {
    document.getElementById("emoji-panel").classList.add("hidden");
  }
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

  // Friend request badge
  const pending = data.requests.filter(r => r.to === me.id).length;
  const rb = document.getElementById("req-badge");
  rb.textContent = pending;
  rb.classList.toggle("hidden", pending === 0);

  document.getElementById("notif-list").innerHTML = mine.length
    ? mine.slice(0, 15).map(n => `
        <li class="p-2 rounded-lg ${n.read ? "" : "bg-green-50"}">
          ${escapeHTML(n.text)}
          <div class="text-xs text-gray-500">${timeAgo(n.createdAt)}</div>
        </li>`).join("")
    : `<li class="text-gray-500">No notifications yet.</li>`;
}

// ---------- Emoji picker ----------
document.getElementById("emoji-panel").innerHTML = EMOJIS.map(em =>
  `<button type="button" class="text-xl hover:bg-gray-100 rounded p-1" data-emoji="${em}">${em}</button>`).join("");

document.getElementById("emoji-btn").addEventListener("click", e => {
  e.stopPropagation();
  document.getElementById("emoji-panel").classList.toggle("hidden");
});

document.getElementById("emoji-panel").addEventListener("click", e => {
  const b = e.target.closest("[data-emoji]");
  if (!b) return;
  const ta = document.getElementById("post-text");
  ta.value += b.dataset.emoji;
  ta.focus();
});

// ---------- Post target (timeline / group / page) ----------
function populateTargetSelect() {
  const me = currentUser();
  const sel = document.getElementById("post-target");
  const myGroups = data.groups.filter(g => g.members.includes(me.id));
  const myPages = data.pages.filter(p => p.ownerId === me.id);
  sel.innerHTML = `<option value="timeline">Post to timeline</option>`
    + myGroups.map(g => `<option value="group:${g.id}">Group: ${escapeHTML(g.name)}</option>`).join("")
    + myPages.map(p => `<option value="page:${p.id}">Page: ${escapeHTML(p.name)}</option>`).join("");
}

// ---------- Stories ----------
function activeStories() {
  return data.stories.filter(s => Date.now() - s.createdAt < DAY_MS);
}

function renderStories() {
  const me = currentUser();
  const bar = document.getElementById("stories-bar");
  const stories = activeStories().filter(s => s.userId === me.id || (data.friends[me.id] || []).includes(s.userId));
  const bubble = s => {
    const u = userById(s.userId);
    const seen = s.viewers.includes(me.id) || s.userId === me.id;
    return `<button data-story="${s.id}" class="shrink-0 flex flex-col items-center w-20">
      <div class="story-ring ${seen ? "seen" : ""}">
        <div class="w-14 h-14 rounded-full border-2 border-white text-white flex items-center justify-center font-bold" style="background:${s.color}">${initials(u)}</div>
      </div>
      <span class="text-xs mt-1 truncate w-20 text-center">${s.userId === me.id ? "Your story" : escapeHTML(u.first)}</span>
    </button>`;
  };
  bar.innerHTML = stories.length
    ? stories.map(bubble).join("")
    : `<p class="text-sm text-gray-500">No stories yet. Share one!</p>`;
  bar.querySelectorAll("[data-story]").forEach(b =>
    b.addEventListener("click", () => openStory(Number(b.dataset.story))));
}

function openStory(id) {
  const s = data.stories.find(x => x.id === id);
  if (!s) return;
  const me = currentUser();
  if (!s.viewers.includes(me.id) && s.userId !== me.id) {
    s.viewers.push(me.id);
    saveData();
  }
  const u = userById(s.userId);
  const content = document.getElementById("story-content");
  content.style.background = s.color;
  content.textContent = s.text;
  const hrs = Math.max(1, Math.floor((Date.now() - s.createdAt) / 3600000));
  document.getElementById("story-meta").textContent =
    `${fullName(u)} · ${timeAgo(s.createdAt)} · ${s.viewers.length} views`;
  document.getElementById("story-modal").classList.remove("hidden");
  renderStories();
}

document.getElementById("story-close").addEventListener("click", () =>
  document.getElementById("story-modal").classList.add("hidden"));

document.getElementById("story-add-btn").addEventListener("click", () =>
  document.getElementById("story-form-modal").classList.remove("hidden"));

document.getElementById("story-cancel").addEventListener("click", () =>
  document.getElementById("story-form-modal").classList.add("hidden"));

document.getElementById("story-form").addEventListener("submit", e => {
  e.preventDefault();
  const me = currentUser();
  const text = document.getElementById("story-text").value.trim();
  if (!text) return;
  data.stories.unshift({
    id: data.nextIds.story++,
    userId: me.id,
    text,
    color: STORY_COLORS[Math.floor(Math.random() * STORY_COLORS.length)],
    createdAt: Date.now(),
    viewers: []
  });
  saveData();
  document.getElementById("story-text").value = "";
  document.getElementById("story-form-modal").classList.add("hidden");
  renderStories();
  showToast("Story shared! It lasts 24 hours.");
});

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
  const target = document.getElementById("post-target").value;
  let groupId = null, pageId = null;
  if (target.startsWith("group:")) groupId = Number(target.split(":")[1]);
  if (target.startsWith("page:")) pageId = Number(target.split(":")[1]);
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
    groupId,
    pageId,
    createdAt: Date.now()
  });
  saveData();
  document.getElementById("post-text").value = "";
  document.getElementById("post-target").value = "timeline";
  clearComposerImage();
  renderFeed();
  showToast("Your post was published!");
});

document.getElementById("feed-sort").addEventListener("change", renderFeed);

function setReaction(postId, type) {
  const post = data.posts.find(p => p.id === postId);
  const me = currentUser().id;
  if (post.reactions[me] === type) delete post.reactions[me];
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
  if (active === "groups") renderGroups();
  if (active === "pages") renderPages();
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
  const contextLabel = post.groupId
    ? ` · in ${escapeHTML(data.groups.find(g => g.id === post.groupId)?.name || "group")}`
    : post.pageId ? ` · on ${escapeHTML(data.pages.find(p => p.id === post.pageId)?.name || "page")}` : "";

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
    !isMine && author.id !== me.id ? `<button data-act="block" class="w-full text-left px-3 py-2 hover:bg-gray-100 rounded-lg text-sm">🚫 Block ${escapeHTML(author.first)}</button>` : "",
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
          <p class="text-xs text-gray-500">${timeAgo(post.createdAt)} · ${privacyLabel}${contextLabel}</p>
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

    // Like: quick tap toggles Like; hold to open reaction picker
    const likeBtn = card.querySelector('[data-act="like"]');
    const picker = card.querySelector(".reaction-picker");
    let pressTimer;
    likeBtn.addEventListener("mousedown", () => pressTimer = setTimeout(() => picker.classList.add("open"), 400));
    likeBtn.addEventListener("mouseup", () => clearTimeout(pressTimer));
    likeBtn.addEventListener("mouseleave", () => clearTimeout(pressTimer));
    likeBtn.addEventListener("click", () => {
      if (picker.classList.contains("open")) return;
      const post = data.posts.find(p => p.id === id);
      const current = post.reactions[currentUser().id];
      setReaction(id, current || "like");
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
      if (act === "block") blockUser(post.userId);
      if (act === "edit") editPost(id);
      if (act === "privacy") {
        const choice = prompt("Privacy: type public, friends, or only-me", post.privacy);
        if (["public", "friends", "only-me"].includes(choice)) changePrivacy(id, choice);
      }
      if (act === "delete" && confirm("Delete this post?")) deletePost(id);
    }));
  });
}

// ---------- Friend requests (send / accept / decline / cancel) ----------
function sendRequest(toId) {
  const me = currentUser().id;
  if (isBlocked(me, toId)) return showToast("You cannot send a request to this user.");
  if (data.requests.some(r => r.from === me && r.to === toId)) return showToast("Request already sent.");
  data.requests.push({ from: me, to: toId, createdAt: Date.now() });
  const target = userById(toId);
  if (target.notify) addNotification(toId, `${fullName(currentUser())} sent you a friend request.`);
  saveData();
  showToast("Friend request sent!");
  renderExplore();
  renderRequests();
  renderNotifications();
}

function acceptRequest(fromId) {
  const me = currentUser().id;
  data.requests = data.requests.filter(r => !(r.from === fromId && r.to === me));
  data.friends[me] = data.friends[me] || [];
  data.friends[fromId] = data.friends[fromId] || [];
  if (!data.friends[me].includes(fromId)) data.friends[me].push(fromId);
  if (!data.friends[fromId].includes(me)) data.friends[fromId].push(me);
  addNotification(fromId, `${fullName(currentUser())} accepted your friend request.`);
  saveData();
  showToast("Friend request accepted!");
  renderRequests();
  renderContacts();
  renderNotifications();
}

function declineRequest(fromId) {
  const me = currentUser().id;
  data.requests = data.requests.filter(r => !(r.from === fromId && r.to === me));
  saveData();
  showToast("Request declined.");
  renderRequests();
  renderNotifications();
}

function cancelRequest(toId) {
  const me = currentUser().id;
  data.requests = data.requests.filter(r => !(r.from === me && r.to === toId));
  saveData();
  showToast("Request cancelled.");
  renderExplore();
  renderRequests();
}

// ---------- Block ----------
function blockUser(id) {
  const me = currentUser();
  if (!confirm(`Block ${fullName(userById(id))}? They will be removed from your friends and cannot interact with you.`)) return;
  if (!me.blocked.includes(id)) me.blocked.push(id);
  data.friends[me.id] = (data.friends[me.id] || []).filter(f => f !== id);
  data.friends[id] = (data.friends[id] || []).filter(f => f !== me.id);
  data.requests = data.requests.filter(r => !((r.from === me.id && r.to === id) || (r.from === id && r.to === me.id)));
  saveData();
  showToast("User blocked.");
  refreshCurrentView();
  renderContacts();
  renderSettings();
}

function unblockUser(id) {
  const me = currentUser();
  me.blocked = me.blocked.filter(b => b !== id);
  saveData();
  showToast("User unblocked.");
  renderSettings();
}

// ---------- Groups & pages ----------
document.getElementById("group-form").addEventListener("submit", e => {
  e.preventDefault();
  const me = currentUser();
  data.groups.push({
    id: data.nextIds.group++,
    name: document.getElementById("group-name").value.trim(),
    desc: document.getElementById("group-desc").value.trim(),
    ownerId: me.id,
    members: [me.id]
  });
  saveData();
  e.target.reset();
  populateTargetSelect();
  renderGroups();
  showToast("Group created!");
});

function toggleGroupMembership(id) {
  const me = currentUser().id;
  const g = data.groups.find(x => x.id === id);
  if (g.members.includes(me)) {
    g.members = g.members.filter(m => m !== me);
    showToast("You left the group.");
  } else {
    g.members.push(me);
    showToast("You joined the group!");
  }
  saveData();
  populateTargetSelect();
  renderGroups();
}

function renderGroups() {
  const me = currentUser();
  const list = document.getElementById("groups-list");
  list.innerHTML = data.groups.length ? data.groups.map(g => {
    const joined = g.members.includes(me.id);
    const posts = data.posts.filter(p => p.groupId === g.id && !p.hidden.includes(me.id));
    return `<div class="bg-white rounded-xl shadow p-4 space-y-3">
      <div class="flex items-start justify-between gap-3">
        <div>
          <h3 class="font-bold text-lg">${escapeHTML(g.name)}</h3>
          <p class="text-sm text-gray-500">${escapeHTML(g.desc || "")}</p>
          <p class="text-xs text-gray-400 mt-1">${g.members.length} members</p>
        </div>
        <button data-group="${g.id}" class="text-sm px-3 py-1.5 rounded-lg ${joined ? "bg-gray-200 text-gray-700" : "bg-green-600 text-white hover:bg-green-700"}">
          ${joined ? "Leave" : "Join"}
        </button>
      </div>
      ${joined ? `<div class="space-y-4" data-group-feed="${g.id}"></div>` : `<p class="text-sm text-gray-500">Join to see and share posts in this group.</p>`}
    </div>`;
  }).join("") : `<p class="text-gray-500">No groups yet.</p>`;

  list.querySelectorAll("[data-group]").forEach(b =>
    b.addEventListener("click", () => toggleGroupMembership(Number(b.dataset.group))));

  data.groups.forEach(g => {
    const holder = list.querySelector(`[data-group-feed="${g.id}"]`);
    if (!holder) return;
    const posts = data.posts.filter(p => p.groupId === g.id && !p.hidden.includes(me.id));
    holder.innerHTML = posts.length ? sortPosts(posts).map(postCardHTML).join("")
      : `<p class="text-sm text-gray-500">No posts in this group yet. Choose it in the composer to post.</p>`;
    bindPostEvents(holder);
  });
}

document.getElementById("page-form").addEventListener("submit", e => {
  e.preventDefault();
  const me = currentUser();
  data.pages.push({
    id: data.nextIds.page++,
    name: document.getElementById("page-name").value.trim(),
    desc: document.getElementById("page-desc").value.trim(),
    ownerId: me.id,
    followers: [me.id]
  });
  saveData();
  e.target.reset();
  populateTargetSelect();
  renderPages();
  showToast("Page created!");
});

function toggleFollowPage(id) {
  const me = currentUser().id;
  const p = data.pages.find(x => x.id === id);
  if (p.followers.includes(me)) {
    p.followers = p.followers.filter(f => f !== me);
    showToast("Unfollowed page.");
  } else {
    p.followers.push(me);
    showToast("Following page!");
  }
  saveData();
  renderPages();
}

function renderPages() {
  const me = currentUser();
  const list = document.getElementById("pages-list");
  list.innerHTML = data.pages.length ? data.pages.map(p => {
    const following = p.followers.includes(me.id);
    const isOwner = p.ownerId === me.id;
    return `<div class="bg-white rounded-xl shadow p-4 space-y-2">
      <h3 class="font-bold">${escapeHTML(p.name)}</h3>
      <p class="text-sm text-gray-500">${escapeHTML(p.desc || "")}</p>
      <p class="text-xs text-gray-400">${p.followers.length} followers · by ${escapeHTML(fullName(userById(p.ownerId)))}</p>
      ${isOwner
        ? `<span class="inline-block text-xs bg-green-100 text-green-700 px-2 py-1 rounded">You manage this page</span>`
        : `<button data-page="${p.id}" class="text-sm px-3 py-1.5 rounded-lg ${following ? "bg-gray-200 text-gray-700" : "bg-green-600 text-white hover:bg-green-700"}">
            ${following ? "Unfollow" : "Follow"}</button>`}
    </div>`;
  }).join("") : `<p class="text-gray-500">No pages yet.</p>`;
  list.querySelectorAll("[data-page]").forEach(b =>
    b.addEventListener("click", () => toggleFollowPage(Number(b.dataset.page))));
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
    !isBlocked(me.id, p.userId) &&
    !p.groupId && !p.pageId &&
    (p.userId === me.id || (friendIds.includes(p.userId) && p.privacy !== "only-me") || p.privacy === "public")
  );
  const list = document.getElementById("feed-list");
  const sorted = sortPosts(visible);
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

function renderRequests() {
  const me = currentUser();
  const incoming = data.requests.filter(r => r.to === me.id);
  const outgoing = data.requests.filter(r => r.from === me.id);

  document.getElementById("requests-list").innerHTML = incoming.length
    ? incoming.map(r => personCardHTML(userById(r.from), `
        <div class="flex gap-2">
          <button data-accept="${r.from}" class="text-sm bg-green-600 hover:bg-green-700 text-white px-3 py-1.5 rounded-lg">Accept</button>
          <button data-decline="${r.from}" class="text-sm bg-gray-200 px-3 py-1.5 rounded-lg">Decline</button>
        </div>`)).join("")
    : `<p class="text-gray-500 col-span-full">No pending friend requests.</p>`;

  document.getElementById("sent-list").innerHTML = outgoing.length
    ? outgoing.map(r => personCardHTML(userById(r.to), `
        <button data-cancel="${r.to}" class="text-sm text-gray-600 hover:underline">Cancel</button>`)).join("")
    : `<p class="text-gray-500 col-span-full">You have not sent any requests.</p>`;

  document.querySelectorAll("[data-accept]").forEach(b => b.addEventListener("click", () => acceptRequest(Number(b.dataset.accept))));
  document.querySelectorAll("[data-decline]").forEach(b => b.addEventListener("click", () => declineRequest(Number(b.dataset.decline))));
  document.querySelectorAll("[data-cancel]").forEach(b => b.addEventListener("click", () => cancelRequest(Number(b.dataset.cancel))));
  renderNotifications();
}

function renderExplore() {
  const me = currentUser();
  const mine = data.friends[me.id] || [];
  const people = data.users.filter(u =>
    u.id !== me.id && !mine.includes(u.id) && !isBlocked(me.id, u.id));
  const list = document.getElementById("explore-list");
  list.innerHTML = people.length
    ? people.map(u => {
        const sent = data.requests.some(r => r.from === me.id && r.to === u.id);
        const incoming = data.requests.some(r => r.from === u.id && r.to === me.id);
        let action;
        if (sent) action = `<button disabled class="text-sm bg-gray-200 text-gray-500 px-3 py-1.5 rounded-lg">Request sent</button>`;
        else if (incoming) action = `<button data-goreq="1" class="text-sm bg-green-100 text-green-700 px-3 py-1.5 rounded-lg">Respond</button>`;
        else action = `<button data-add="${u.id}" class="text-sm bg-green-600 hover:bg-green-700 text-white px-3 py-1.5 rounded-lg">Add friend</button>`;
        return personCardHTML(u, action);
      }).join("")
    : `<p class="text-gray-500 col-span-full">You are friends with everyone!</p>`;
  list.querySelectorAll("[data-add]").forEach(btn =>
    btn.addEventListener("click", () => sendRequest(Number(btn.dataset.add))));
  list.querySelectorAll("[data-goreq]").forEach(btn =>
    btn.addEventListener("click", () => showView("requests")));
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
  document.getElementById("set-font").value = me.font || "medium";
  document.getElementById("set-dark").checked = document.documentElement.classList.contains("dark");
  highlightColor(me.color);
  const blockedEl = document.getElementById("blocked-list");
  blockedEl.innerHTML = me.blocked.length
    ? me.blocked.map(id => `<div class="flex justify-between items-center">
        <span>${escapeHTML(fullName(userById(id)))}</span>
        <button type="button" data-unblock="${id}" class="text-green-600 hover:underline">Unblock</button>
      </div>`).join("")
    : `<p class="text-gray-500">No blocked users.</p>`;
  blockedEl.querySelectorAll("[data-unblock]").forEach(b =>
    b.addEventListener("click", () => unblockUser(Number(b.dataset.unblock))));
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

document.getElementById("set-font").addEventListener("change", e => applyFont(e.target.value));

document.getElementById("settings-form").addEventListener("submit", e => {
  e.preventDefault();
  const me = currentUser();
  me.first = document.getElementById("set-first").value.trim();
  me.last = document.getElementById("set-last").value.trim();
  me.bio = document.getElementById("set-bio").value.trim();
  me.showEmail = document.getElementById("set-show-email").checked;
  me.notify = document.getElementById("set-notify").checked;
  me.font = document.getElementById("set-font").value;
  if (pickedColor) me.color = pickedColor;
  saveData();
  pickedColor = null;
  document.getElementById("nav-avatar").textContent = initials(me);
  document.getElementById("composer-avatar").textContent = initials(me);
  applyAccent(me.color);
  applyFont(me.font);
  renderContacts();
  showToast("Settings saved!");
});

document.getElementById("delete-account").addEventListener("click", () => {
  const me = currentUser();
  if (!confirm("Delete your account and all your posts? This cannot be undone.")) return;
  data.users = data.users.filter(u => u.id !== me.id);
  data.posts = data.posts.filter(p => p.userId !== me.id);
  data.stories = data.stories.filter(s => s.userId !== me.id);
  data.requests = data.requests.filter(r => r.from !== me.id && r.to !== me.id);
  data.groups.forEach(g => g.members = g.members.filter(m => m !== me.id));
  data.pages.forEach(p => p.followers = p.followers.filter(f => f !== me.id));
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

// Search across posts, people, groups and pages
document.getElementById("search-input").addEventListener("input", e => {
  const q = e.target.value.trim().toLowerCase();
  if (!q) return showView("feed");
  const list = document.getElementById("feed-list");
  const matches = data.posts.filter(p => {
    const a = userById(p.userId);
    return fullName(a).toLowerCase().includes(q) || p.text.toLowerCase().includes(q);
  });
  const people = data.users.filter(u => u.id !== currentUser().id && fullName(u).toLowerCase().includes(q));
  const groups = data.groups.filter(g => g.name.toLowerCase().includes(q));
  const pages = data.pages.filter(p => p.name.toLowerCase().includes(q));
  const extra = `
    ${people.length ? `<div class="bg-white rounded-xl shadow p-4"><h4 class="font-bold mb-2">People</h4>${people.map(u => `<p class="text-sm">${escapeHTML(fullName(u))}</p>`).join("")}</div>` : ""}
    ${groups.length ? `<div class="bg-white rounded-xl shadow p-4"><h4 class="font-bold mb-2">Groups</h4>${groups.map(g => `<p class="text-sm">${escapeHTML(g.name)}</p>`).join("")}</div>` : ""}
    ${pages.length ? `<div class="bg-white rounded-xl shadow p-4"><h4 class="font-bold mb-2">Pages</h4>${pages.map(p => `<p class="text-sm">${escapeHTML(p.name)}</p>`).join("")}</div>` : ""}`;
  list.innerHTML = extra + (matches.length ? matches.map(postCardHTML).join("")
    : `<div class="bg-white rounded-xl shadow p-6 text-center text-gray-500">No posts match "${escapeHTML(q)}"</div>`);
  bindPostEvents(list);
});

// ---------- Boot ----------
applyTheme(localStorage.getItem("pakbook_dark") === "1");

if (data.currentUserId && currentUser()) {
  enterApp();
}