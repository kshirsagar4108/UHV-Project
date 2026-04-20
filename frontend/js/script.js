/**
 * HopeFlow — Main JavaScript
 * Handles: API calls, campaign rendering, donation flow, forms, UI interactions
 */

"use strict";

// ── Configuration ─────────────────────────────────────────────
const API_BASE = "http://localhost:8000/api";  // Change in production

// ── State ─────────────────────────────────────────────────────
const state = {
  campaigns: [],
  currentFilter: "all",
  selectedAmt: 500,
  authMode: "login",
  currentCampaignName: "",
  currentCampaignId: 1,
  currentUser: null,
  apiOnline: false,
};

// ── Utility Functions ──────────────────────────────────────────
const $ = (sel) => document.querySelector(sel);
const $$ = (sel) => document.querySelectorAll(sel);

function fmtRs(n) {
  if (n >= 10000000) return "₹" + (n / 10000000).toFixed(1) + "Cr";
  if (n >= 100000)   return "₹" + (n / 100000).toFixed(1) + "L";
  return "₹" + Number(n).toLocaleString("en-IN");
}

function pct(raised, goal) {
  return Math.min(Math.round((raised / goal) * 100), 100);
}

function daysLeft(deadline) {
  const diff = new Date(deadline) - new Date();
  return Math.max(0, Math.ceil(diff / (1000 * 60 * 60 * 24)));
}

// ── API Helper ─────────────────────────────────────────────────
async function apiCall(endpoint, method = "GET", body = null) {
  const opts = {
    method,
    headers: { "Content-Type": "application/json" },
  };
  if (body) opts.body = JSON.stringify(body);
  const res = await fetch(API_BASE + endpoint, opts);
  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    throw new Error(err.detail || `HTTP ${res.status}`);
  }
  return res.json();
}

// ── API Status Check ───────────────────────────────────────────
async function checkApiStatus() {
  const banner = $("#apiBanner");
  try {
    await apiCall("/stats");
    state.apiOnline = true;
    if (banner) {
      banner.className = "api-banner";
      banner.innerHTML = `<div class="api-dot"></div> Backend connected — Live data from FastAPI + SQLite`;
    }
  } catch {
    state.apiOnline = false;
    if (banner) {
      banner.className = "api-banner error";
      banner.innerHTML = `<div class="api-dot"></div> Backend offline — Showing demo data. Run: <code>uvicorn backend.main:app --reload</code>`;
    }
    loadDemoData();
  }
}

// ── Demo Fallback Data ─────────────────────────────────────────
function loadDemoData() {
  state.campaigns = [
    { id:1, title:"Provide Quality Education to 500 Rural Children", category:"education", description:"Help us build a fully-equipped school in Rajasthan and fund teacher salaries for 3 years.", emoji:"📚", raised_amount:730000, goal_amount:1000000, deadline:"2025-08-01", donor_count:284, is_urgent:0, organizer_name:"Priya Sharma", bg:"linear-gradient(135deg,#0d2040,#1a3060)" },
    { id:2, title:"Free Cancer Treatment for 50 Underprivileged Families", category:"health", description:"Cover chemotherapy, surgery, and post-care costs for patients who cannot afford treatment.", emoji:"🏥", raised_amount:420000, goal_amount:600000, deadline:"2025-07-25", donor_count:198, is_urgent:0, organizer_name:"Aditya Gupta", bg:"linear-gradient(135deg,#2d0d0d,#4a1515)" },
    { id:3, title:"Rebuild Schools in Flood-Hit Odisha", category:"disaster", description:"Cyclone Sitrang destroyed 12 schools. Help us rebuild and bring 3,000 students back to class.", emoji:"🌊", raised_amount:850000, goal_amount:1200000, deadline:"2025-07-12", donor_count:412, is_urgent:1, organizer_name:"Fatima Khan", bg:"linear-gradient(135deg,#2d1a0d,#4a2a15)" },
    { id:4, title:"Digital Classrooms for 200 Rural Girls", category:"education", description:"Install computers and teach coding to girls in Jharkhand's remote villages.", emoji:"💻", raised_amount:310000, goal_amount:400000, deadline:"2025-07-18", donor_count:276, is_urgent:0, organizer_name:"Priya Sharma", bg:"linear-gradient(135deg,#0d2040,#1a3060)" },
    { id:5, title:"Mobile Medical Clinics for Tribal Villages", category:"health", description:"Bring doctors and medicines to 15 tribal hamlets with zero healthcare access.", emoji:"🚑", raised_amount:520000, goal_amount:800000, deadline:"2025-08-03", donor_count:389, is_urgent:0, organizer_name:"Aditya Gupta", bg:"linear-gradient(135deg,#2d0d0d,#4a1515)" },
    { id:6, title:"Plant 10,000 Trees Across Delhi NCR", category:"environment", description:"Combat air pollution by planting indigenous trees in depleted urban green zones.", emoji:"🌿", raised_amount:95000, goal_amount:150000, deadline:"2025-08-10", donor_count:324, is_urgent:0, organizer_name:"Neha Verma", bg:"linear-gradient(135deg,#0d2010,#183020)" },
  ];
  renderCampaigns();
}

// ── Fetch & Render Campaigns ───────────────────────────────────
async function fetchCampaigns(category = null) {
  if (!state.apiOnline) { renderCampaigns(); return; }
  const grid = $("#campaignGrid");
  grid.innerHTML = `<div class="loading-state" style="grid-column:1/-1"><div class="spinner"></div> Loading campaigns...</div>`;
  try {
    const endpoint = category ? `/campaigns?category=${category}` : "/campaigns";
    const data = await apiCall(endpoint);
    state.campaigns = data.campaigns;
    renderCampaigns();
  } catch (e) {
    grid.innerHTML = `<div class="loading-state" style="grid-column:1/-1;color:var(--danger)">⚠️ Could not load campaigns. ${e.message}</div>`;
  }
}

async function loadStats() {
  if (!state.apiOnline) return;
  try {
    const data = await apiCall("/stats");
    const el = $("#heroStats");
    if (el && data) {
      el.querySelector(".stat-raised").textContent = fmtRs(data.total_raised);
      el.querySelector(".stat-donors").textContent = (data.total_donors || 0).toLocaleString();
      el.querySelector(".stat-campaigns").textContent = (data.completed_campaigns || 0) + "+";
    }
  } catch {}
}

// ── Render Campaign Cards ──────────────────────────────────────
function renderCampaigns(filterCat = state.currentFilter) {
  const grid = $("#campaignGrid");
  if (!grid) return;
  const list = filterCat === "all"
    ? state.campaigns
    : state.campaigns.filter((c) => c.category === filterCat);

  if (list.length === 0) {
    grid.innerHTML = `<div class="loading-state" style="grid-column:1/-1">No campaigns found in this category.</div>`;
    return;
  }

  const catBg = {
    education:   "linear-gradient(135deg,#0d2040,#1a3060)",
    health:      "linear-gradient(135deg,#2d0d0d,#4a1515)",
    disaster:    "linear-gradient(135deg,#2d1a0d,#4a2a15)",
    community:   "linear-gradient(135deg,#0d2a20,#154030)",
    environment: "linear-gradient(135deg,#0d2010,#183020)",
  };
  const catEmoji = { education:"📚", health:"🏥", disaster:"🌊", community:"🏘️", environment:"🌿" };
  const catColor = { education:"#3b7bd4", health:"#e05c5c", disaster:"#e8834a", community:"#5bc4a0", environment:"#7dc95e" };

  grid.innerHTML = list.map((c) => {
    const p = c.percent_funded !== undefined ? c.percent_funded : pct(c.raised_amount, c.goal_amount);
    const days = c.days_left !== undefined ? c.days_left : daysLeft(c.deadline);
    const bg = c.bg || catBg[c.category] || "linear-gradient(135deg,#1a1f2e,#0f1520)";
    const emoji = c.emoji || catEmoji[c.category] || "💚";
    const col = catColor[c.category] || "#5bc4a0";

    return `
      <div class="campaign-card" onclick="openDonate('${escapeHtml(c.title)}', ${c.id})">
        <div class="card-img" style="background:${bg}">
          ${emoji}
          <div class="card-category">${c.category}</div>
          ${c.is_urgent ? '<div class="urgent-tag">Urgent</div>' : ""}
        </div>
        <div class="card-body">
          <div class="card-organizer">
            <div class="org-ava" style="background:${col}22;color:${col}">${(c.organizer_name||"?")[0]}</div>
            ${escapeHtml(c.organizer_name || "Verified Organizer")}
          </div>
          <div class="card-title">${escapeHtml(c.title)}</div>
          <div class="card-desc">${escapeHtml(c.description)}</div>
          <div class="card-progress">
            <div class="cp2-meta">
              <span class="raised-amt">${fmtRs(c.raised_amount)}</span>
              <span class="pct-val">${p}%</span>
            </div>
            <div class="progress-bar">
              <div class="progress-fill ${c.is_urgent ? "urgent" : ""}" style="width:${p}%"></div>
            </div>
            <div style="font-size:0.75rem;color:var(--muted)">of ${fmtRs(c.goal_amount)} goal</div>
          </div>
          <div class="card-footer">
            <div class="days-left"><strong>${days}</strong> days left · ${c.donor_count || 0} donors</div>
            <button class="donate-btn" onclick="event.stopPropagation();openDonate('${escapeHtml(c.title)}', ${c.id})">Donate</button>
          </div>
        </div>
      </div>`;
  }).join("");
}

function escapeHtml(str) {
  return String(str).replace(/&/g,"&amp;").replace(/</g,"&lt;").replace(/>/g,"&gt;").replace(/"/g,"&quot;");
}

// ── Filter Campaigns ───────────────────────────────────────────
window.filterCampaigns = function (cat, btn) {
  $$(".filter-tab").forEach((b) => b.classList.remove("active"));
  btn.classList.add("active");
  state.currentFilter = cat;
  if (state.apiOnline) {
    fetchCampaigns(cat === "all" ? null : cat);
  } else {
    renderCampaigns(cat);
  }
};

// ── Profile Tabs ───────────────────────────────────────────────
window.switchTab = function (id, btn) {
  $$(".ptab").forEach((b) => b.classList.remove("active"));
  $$(".profile-content").forEach((c) => c.classList.remove("active"));
  btn.classList.add("active");
  const el = $("#" + id);
  if (el) el.classList.add("active");
};

// ── Donate Modal ───────────────────────────────────────────────
window.openDonate = function (name, id = 1) {
  state.currentCampaignName = name;
  state.currentCampaignId = id;
  const t = $("#donateTarget");
  if (t) t.textContent = "Supporting: " + name;
  openModal("donateModal");
};

window.selectAmt = function (a, btn) {
  state.selectedAmt = a;
  $$(".amt-btn").forEach((b) => b.classList.remove("selected"));
  btn.classList.add("selected");
};

window.selectPay = function (btn) {
  $$(".pay-method").forEach((b) => b.classList.remove("active"));
  btn.classList.add("active");
};

window.confirmDonate = async function () {
  const customAmt = $("#customAmt")?.value;
  const amt = parseFloat(customAmt) || state.selectedAmt;
  const payEl = $(".pay-method.active");
  const method = payEl ? payEl.textContent.trim().replace(/^.+ /, "").toLowerCase() : "card";

  if (amt <= 0) { showToast("⚠️ Please enter a valid amount"); return; }

  const payload = {
    campaign_id: state.currentCampaignId,
    donor_id: state.currentUser ? state.currentUser.id : null,
    donor_name: $("#donorName")?.value || (state.currentUser ? state.currentUser.name : "Anonymous"),
    donor_email: $("#donorEmail")?.value || (state.currentUser ? state.currentUser.email : null),
    amount: amt,
    message: $("#donorMessage")?.value || null,
    payment_method: method,
    is_anonymous: 0,
  };

  if (state.apiOnline) {
    try {
      const res = await apiCall("/donations", "POST", payload);
      closeModal("donateModal");
      showToast(`💚 Thank you! ${fmtRs(amt)} donated successfully! TXN: ${res.transaction_id}`);
      fetchCampaigns();
    } catch (e) {
      showToast("⚠️ Donation failed: " + e.message);
    }
  } else {
    closeModal("donateModal");
    showToast(`💚 Thank you! ${fmtRs(amt)} donation submitted! (Demo mode)`);
  }
};

// ── Auth Modal ─────────────────────────────────────────────────
window.openModal = function (id) {
  const el = $("#" + id);
  if (el) el.classList.add("open");
};

window.closeModal = function (id) {
  const el = $("#" + id);
  if (el) el.classList.remove("open");
};

window.openAuthModal = function (mode) {
  state.authMode = mode;
  const isLogin = mode === "login";
  const title   = $("#authTitle");
  const sub     = $("#authSub");
  const nameF   = $("#nameField");
  const sw      = $("#authSwitch");
  if (title) title.textContent = isLogin ? "Welcome Back" : "Join HopeFlow";
  if (sub)   sub.textContent   = isLogin ? "Sign in to your HopeFlow account" : "Create your free account today";
  if (nameF) nameF.style.display = isLogin ? "none" : "block";
  if (sw) sw.innerHTML = isLogin
    ? `Don't have an account? <a href="#" style="color:var(--accent)" onclick="openAuthModal('signup')">Sign up</a>`
    : `Already have an account? <a href="#" style="color:var(--accent)" onclick="openAuthModal('login')">Log in</a>`;
  openModal("authModal");
};

window.authAction = async function () {
  const email = $("#authEmail")?.value;
  const pass  = $("#authPass")?.value;
  const name  = $("#authName")?.value;

  if (!email || !pass) { showToast("⚠️ Please fill all fields"); return; }

  if (state.apiOnline) {
    try {
      let data;
      if (state.authMode === "signup") {
        data = await apiCall("/auth/register", "POST", { name, email, password: pass });
        showToast("🎉 Account created! Welcome to HopeFlow.");
      } else {
        data = await apiCall("/auth/login", "POST", { email, password: pass });
        showToast("👋 Welcome back!");
      }
      state.currentUser = data.user;
      localStorage.setItem("hopeflow_user", JSON.stringify(data.user));
      window.updateNavAuth();
      closeModal("authModal");
    } catch (e) {
      showToast("⚠️ " + e.message);
    }
  } else {
    state.currentUser = { id: 999, name: name || "Demo User", email: email };
    window.updateNavAuth();
    closeModal("authModal");
    showToast(state.authMode === "login" ? "👋 Welcome back! (Demo)" : "🎉 Account created! (Demo)");
  }
};

window.logout = function() {
  state.currentUser = null;
  localStorage.removeItem("hopeflow_user");
  window.updateNavAuth();
  showToast("You have been logged out.");
};

window.updateNavAuth = function() {
  const navActions = $(".nav-actions");
  if (!navActions) return;
  if (state.currentUser) {
    navActions.innerHTML = `<button class="btn btn-outline" onclick="logout()">Log Out</button>
                            <button class="btn btn-primary" style="cursor:default">👋 ${state.currentUser.name}</button>`;
  } else {
    navActions.innerHTML = `<button class="btn btn-outline" onclick="openAuthModal('login')">Log In</button>
                            <button class="btn btn-primary" onclick="openAuthModal('signup')">Get Started</button>`;
  }
};

// ── Campaign Form ──────────────────────────────────────────────
window.updatePreview = function () {
  const title = $("#campTitle")?.value || "";
  const desc  = $("#campDesc")?.value  || "";
  const goal  = $("#campGoal")?.value  || 0;
  const cat   = $("#campCat")?.value   || "";
  const dur   = $("#campDur")?.value   || "30 days";
  const emojiMap = { education:"📚", health:"🏥", disaster:"🌊", community:"🏘️", environment:"🌿" };

  const pt = $("#prevTitle");
  if (pt) { pt.textContent = title || "Your campaign title..."; pt.className = "preview-title" + (title ? " filled" : ""); }
  const pd = $("#prevDesc");
  if (pd) pd.textContent = desc || "Your story will appear here.";
  const pg = $("#prevGoalDisplay");
  if (pg) pg.textContent = goal ? `of ${fmtRs(Number(goal))} goal` : "of ₹0 goal";
  const pi = $("#prevImg");
  if (pi) pi.textContent = emojiMap[cat] || "🌟";
  const pdur = $("#prevDur");
  if (pdur) pdur.textContent = dur;
  const pcat = $("#prevCat");
  if (pcat) pcat.textContent = cat || "No category";
};

window.setGoal = function (val, btn) {
  $$(".preset-btn").forEach((b) => b.classList.remove("sel"));
  btn.classList.add("sel");
  const el = $("#campGoal");
  if (el) { el.value = val; updatePreview(); }
};

let uploaded = false;
window.fakeUpload = function () {
  if (!uploaded) {
    uploaded = true;
    const icon = $("#uploadIcon");
    const text = $("#uploadText");
    if (icon) icon.textContent = "✅";
    if (text) text.innerHTML = `<strong style="color:var(--accent3)">Image uploaded!</strong><br><span style="font-size:0.75rem">campaign-photo.jpg</span>`;
  }
};

window.submitCampaign = async function () {
  if (!state.currentUser) {
    showToast("⚠️ Please log in to launch a campaign!");
    openAuthModal("login");
    return;
  }

  const title = $("#campTitle")?.value;
  const desc  = $("#campDesc")?.value;
  const goal  = parseFloat($("#campGoal")?.value || 0);
  const cat   = $("#campCat")?.value;
  const dur   = $("#campDur")?.value;

  if (!title) { showToast("⚠️ Please add a campaign title!"); return; }
  if (!desc)  { showToast("⚠️ Please describe your campaign!"); return; }
  if (!goal || goal <= 0) { showToast("⚠️ Please set a fundraising goal!"); return; }
  if (!cat)   { showToast("⚠️ Please select a category!"); return; }

  const days = parseInt(dur) || 30;
  const deadline = new Date();
  deadline.setDate(deadline.getDate() + days);

  const payload = { organizer_id: state.currentUser.id, title, description: desc, category: cat, goal_amount: goal, deadline: deadline.toISOString().split("T")[0] };

  if (state.apiOnline) {
    try {
      await apiCall("/campaigns", "POST", payload);
      showToast("🚀 Campaign launched! It's now live on HopeFlow.");
      fetchCampaigns();
      window.scrollTo({ top: 0, behavior: "smooth" });
    } catch (e) {
      showToast("⚠️ Error: " + e.message);
    }
  } else {
    showToast("🚀 Campaign launched! (Demo mode — connect backend to persist)");
    setTimeout(() => window.scrollTo({ top: 0, behavior: "smooth" }), 500);
  }
};

// ── Toast ──────────────────────────────────────────────────────
function showToast(msg) {
  const t = $("#toast");
  const m = $("#toastMsg");
  if (!t || !m) return;
  m.textContent = msg;
  t.classList.add("show");
  setTimeout(() => t.classList.remove("show"), 3800);
}
window.showToast = showToast;

// ── Scroll Helpers ─────────────────────────────────────────────
window.scrollToSection = function (target) {
  const el = document.querySelector(target);
  if (el) el.scrollIntoView({ behavior: "smooth" });
};

// ── Scroll Reveal ──────────────────────────────────────────────
function initScrollReveal() {
  const observer = new IntersectionObserver(
    (entries) => entries.forEach((e) => { if (e.isIntersecting) e.target.classList.add("visible"); }),
    { threshold: 0.1 }
  );
  $$(".reveal").forEach((el) => observer.observe(el));
}

// ── Render Profiles ────────────────────────────────────────────
async function renderProfiles() {
  const orgEl   = $("#organizers");
  const donorEl = $("#donors");

  const organizers = [
    { name:"Priya Sharma",   role:"Education Activist",       campaigns:4, raised:"₹12.4L", color:"linear-gradient(135deg,#e8834a,#c46a30)" },
    { name:"Aditya Gupta",   role:"Healthcare NGO Founder",   campaigns:6, raised:"₹28.1L", color:"linear-gradient(135deg,#5bc4a0,#3dba8a)" },
    { name:"Fatima Khan",    role:"Disaster Relief Coord.",   campaigns:3, raised:"₹9.6L",  color:"linear-gradient(135deg,#7b8cde,#5a6fd6)" },
    { name:"Ravi Nair",      role:"Community Developer",      campaigns:5, raised:"₹16.2L", color:"linear-gradient(135deg,#e05c5c,#c03a3a)" },
  ];
  const donors = [
    { name:"Ramesh Agarwal", role:"18 campaigns supported", amount:"₹2.4L", badge:"🥇 Gold Donor",    color:"linear-gradient(135deg,#f5c542,#e8a820)" },
    { name:"Neha Verma",     role:"11 campaigns supported", amount:"₹84,000", badge:"🥈 Silver Donor", color:"linear-gradient(135deg,#a8a8a8,#888)" },
    { name:"Suresh Menon",   role:"9 campaigns supported",  amount:"₹61,000", badge:"🥉 Bronze Donor", color:"linear-gradient(135deg,#cd7f32,#b06020)" },
    { name:"Anonymous",      role:"22 campaigns supported", amount:"₹3.2L", badge:"💎 Diamond Donor",  color:"linear-gradient(135deg,#5bc4a0,#3dba8a)" },
  ];

  let orgHtml = "";
  let donorHtml = "";

  if (state.apiOnline) {
    try {
      const orgData = await apiCall("/users?role=organizer");
      if (orgData.users?.length) {
        orgHtml = orgData.users.map((u, i) => `
          <div class="profile-card">
            <div class="profile-ava-lg" style="background:${organizers[i % organizers.length].color}">${u.name[0]}</div>
            <div class="profile-name">${u.name}</div>
            <div class="profile-role">${u.bio || "Organizer"}</div>
            <div class="profile-stats">
              <div class="ps-item"><div class="ps-val">${organizers[i % organizers.length].campaigns}</div><div class="ps-key">Campaigns</div></div>
              <div class="ps-item"><div class="ps-val">${organizers[i % organizers.length].raised}</div><div class="ps-key">Raised</div></div>
            </div>
          </div>
        `).join("");
      }
      
      const donorData = await apiCall("/users?role=donor");
      if (donorData.users?.length) {
        donorHtml = donorData.users.map((u, i) => `
          <div class="profile-card">
            <div class="profile-ava-lg" style="background:${donors[i % donors.length].color}">${u.name[0]}</div>
            <div class="profile-name">${u.name}</div>
            <div class="profile-role">${u.bio || "Donor"}</div>
            <div style="font-size:0.78rem;margin-bottom:12px;color:var(--accent)">${donors[i % donors.length].badge}</div>
            <div class="profile-stats">
              <div class="ps-item"><div class="ps-val">${donors[i % donors.length].amount}</div><div class="ps-key">Total Given</div></div>
            </div>
          </div>
        `).join("");
      }
    } catch {}
  }

  if (orgEl) orgEl.innerHTML = orgHtml || organizers.map(o => `
    <div class="profile-card">
      <div class="profile-ava-lg" style="background:${o.color}">${o.name[0]}</div>
      <div class="profile-name">${o.name}</div>
      <div class="profile-role">${o.role}</div>
      <div class="profile-stats">
        <div class="ps-item"><div class="ps-val">${o.campaigns}</div><div class="ps-key">Campaigns</div></div>
        <div class="ps-item"><div class="ps-val">${o.raised}</div><div class="ps-key">Raised</div></div>
      </div>
    </div>`).join("");

  if (donorEl) donorEl.innerHTML = donorHtml || donors.map(d => `
    <div class="profile-card">
      <div class="profile-ava-lg" style="background:${d.color}">${d.name[0]}</div>
      <div class="profile-name">${d.name}</div>
      <div class="profile-role">${d.role}</div>
      <div style="font-size:0.78rem;margin-bottom:12px;color:var(--accent)">${d.badge}</div>
      <div class="profile-stats">
        <div class="ps-item"><div class="ps-val">${d.amount}</div><div class="ps-key">Total Given</div></div>
      </div>
    </div>`).join("");
}

// ── Close Modal on Overlay Click ───────────────────────────────
function initModalClose() {
  $$(".modal-overlay").forEach((o) => {
    o.addEventListener("click", (e) => { if (e.target === o) o.classList.remove("open"); });
  });
}

// ── Animate Progress Bars ──────────────────────────────────────
function animateProgressBars() {
  setTimeout(() => {
    $$(".progress-fill").forEach((el) => {
      const w = el.style.width;
      el.style.width = "0";
      setTimeout(() => (el.style.width = w), 100);
    });
  }, 500);
}

// ── Init ───────────────────────────────────────────────────────
document.addEventListener("DOMContentLoaded", async () => {
  initScrollReveal();
  initModalClose();
  animateProgressBars();

  const savedUser = localStorage.getItem("hopeflow_user");
  if (savedUser) {
    try { state.currentUser = JSON.parse(savedUser); } catch(e){}
  }
  if (window.updateNavAuth) window.updateNavAuth();

  await checkApiStatus();
  if (state.apiOnline) {
    await fetchCampaigns();
    await loadStats();
  }
  await renderProfiles();
});
