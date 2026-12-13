
const API_URL = "https://white-feather-a7ai-social-manager-api8c.multifix43.workers.dev";
const BUSINESS_SETTINGS_KEY = "multifix_business_settings_v1";

const BUSINESS_FIELDS = [
  "businessName", "businessPhone", "businessAddress", "businessArea",
  "priceAC", "priceFridge", "priceWashing", "pricePurifier",
  "priceGeyser", "priceChimney", "priceMicrowave",
  "priceInstallation", "priceScrap"
];

function showPage(id, btn) {
  document.querySelectorAll(".page").forEach(p => p.classList.remove("active"));
  const page = document.getElementById(id);
  if (page) page.classList.add("active");

  document.querySelectorAll("nav button").forEach(b => b.classList.remove("active"));
  if (btn) btn.classList.add("active");

  if (id === "youtube") checkYouTubeStatus();
  if (id === "settings") loadBusinessSettings();
}

function getBusinessSettings() {
  const values = {};
  BUSINESS_FIELDS.forEach(id => {
    const field = document.getElementById(id);
    values[id] = field ? field.value.trim() : "";
  });
  return values;
}

function saveBusinessSettings() {
  try {
    localStorage.setItem(BUSINESS_SETTINGS_KEY, JSON.stringify(getBusinessSettings()));
    const status = document.getElementById("settingsStatus");
    if (status) status.textContent = "Settings সফলভাবে Save হয়েছে।";
    alert("Business Settings Saved Successfully!");
  } catch (error) {
    alert("Settings Save করা যায়নি: " + error.message);
  }
}

function loadBusinessSettings() {
  let saved = {};
  try {
    saved = JSON.parse(localStorage.getItem(BUSINESS_SETTINGS_KEY) || "{}");
  } catch (_) {}

  const defaults = {
    businessName: "MultiFix",
    businessPhone: "8653728937",
    businessAddress: "",
    businessArea: "Basirhat and nearby areas"
  };

  BUSINESS_FIELDS.forEach(id => {
    const field = document.getElementById(id);
    if (!field) return;
    field.value = Object.prototype.hasOwnProperty.call(saved, id)
      ? (saved[id] || "")
      : (defaults[id] || "");
  });

  const status = document.getElementById("settingsStatus");
  if (status) status.textContent = "তথ্য লোড হয়েছে। পরিবর্তন করে Save Settings চাপুন।";
}

async function checkYouTubeStatus() {
  const status = document.getElementById("youtubeStatus");
  const message = document.getElementById("youtubeMessage");
  const dashboardStatus = document.getElementById("ytDashboardStatus");

  if (status) status.textContent = "Checking...";
  if (dashboardStatus) dashboardStatus.textContent = "Checking...";

  try {
    const response = await fetch(API_URL + "/youtube/status", { cache: "no-store" });
    const data = await response.json();
    if (!response.ok) throw new Error(data.error || "Status API Error: " + response.status);

    if (data.connected) {
      if (status) status.textContent = "Connected";
      if (message) message.textContent = "আপনার YouTube Account Connected আছে।";
      if (dashboardStatus) dashboardStatus.textContent = "Connected";
    } else {
      if (status) status.textContent = "Disconnected";
      if (message) message.textContent = "YouTube Account Connect করুন।";
      if (dashboardStatus) dashboardStatus.textContent = "Disconnected";
    }
  } catch (error) {
    if (status) status.textContent = "Connection Check Failed";
    if (message) message.textContent = error.message;
    if (dashboardStatus) dashboardStatus.textContent = "Check Failed";
  }
}

function connectYouTube() {
  window.location.href = API_URL + "/auth/google";
}

async function askAI(data) {
  const response = await fetch(API_URL, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(data)
  });

  let result;
  try {
    result = await response.json();
  } catch (_) {
    throw new Error("Server থেকে সঠিক উত্তর আসেনি।");
  }

  if (!response.ok) {
    throw new Error(result.error || result.details || "AI request failed");
  }
  if (!result.answer) throw new Error("AI থেকে কোনো উত্তর পাওয়া যায়নি।");
  return result.answer;
}

async function runAI(data, outputId, button) {
  const output = document.getElementById(outputId);
  if (!output) return;

  const originalText = button ? button.textContent : "";
  if (button) {
    button.disabled = true;
    button.textContent = "অপেক্ষা করুন...";
  }
  output.value = "AI উত্তর তৈরি করছে...";

  try {
    output.value = await askAI(data);
  } catch (error) {
    output.value = "সমস্যা হয়েছে: " + error.message;
  } finally {
    if (button) {
      button.disabled = false;
      button.textContent = originalText;
    }
  }
}

function generateContent() {
  const topic = document.getElementById("topic")?.value || "";
  const kind = document.getElementById("kind")?.value || "";
  const button = document.querySelector("#content button.action");

  return runAI({
    task: "content",
    topic,
    kind,
    business: getBusinessSettings()
  }, "output", button);
}

function makeSEO() {
  const topic = document.getElementById("seoTopic")?.value.trim();
  if (!topic) return alert("বিষয় লিখুন।");

  const button = document.querySelector("#seo button.action");
  return runAI({
    task: "seo",
    topic,
    business: getBusinessSettings()
  }, "seoResult", button);
}

function replyComment() {
  const comment = document.getElementById("comment")?.value.trim();
  if (!comment) return alert("গ্রাহকের Comment লিখুন।");

  const button = document.querySelector("#comments button.action");
  return runAI({ task: "reply", text: comment }, "reply", button);
}

async function copyText(id) {
  const field = document.getElementById(id);
  if (!field || !field.value.trim()) return alert("কপি করার মতো লেখা নেই।");

  try {
    await navigator.clipboard.writeText(field.value);
    alert("কপি হয়েছে।");
  } catch (_) {
    field.select();
    alert(document.execCommand("copy") ? "কপি হয়েছে।" : "কপি করা যায়নি।");
  }
}

function copyContent() { return copyText("output"); }
function copySEO() { return copyText("seoResult"); }
function copyReply() { return copyText("reply"); }

/* YouTube video upload panel */
function addYouTubeUploadPanel() {
  const section = document.getElementById("youtube");
  if (!section || document.getElementById("ytUploadPanel")) return;

  const panel = document.createElement("div");
  panel.className = "panel";
  panel.id = "ytUploadPanel";
  panel.innerHTML = `
    <h3>YouTube Video Upload</h3>
    <p class="small">Shorts Studio থেকে তৈরি করা ভিডিও এখানে নির্বাচন করুন।</p>

    <label for="ytVideoFile">ভিডিও নির্বাচন করুন</label>
    <input id="ytVideoFile" type="file" accept="video/mp4,video/webm,video/quicktime">

    <label for="ytVideoTitle">ভিডিও Title</label>
    <input id="ytVideoTitle" type="text" maxlength="100"
      placeholder="MultiFix - AC Service in Basirhat">

    <label for="ytVideoDescription">ভিডিও Description</label>
    <textarea id="ytVideoDescription" rows="5"
      placeholder="ভিডিওর বিবরণ, যোগাযোগের নম্বর ও Hashtags লিখুন।"></textarea>

    <label for="ytPrivacy">Privacy নির্বাচন করুন</label>
    <select id="ytPrivacy">
      <option value="private">Private</option>
      <option value="unlisted">Unlisted</option>
      <option value="public">Public</option>
    </select>

    <button class="action" id="ytUploadButton" type="button">
      YouTube-এ ভিডিও Upload করুন
    </button>
    <p id="ytUploadStatus" class="small" aria-live="polite">
      Upload করার আগে YouTube Connected আছে কি না দেখুন।
    </p>
    <p id="ytUploadLink"></p>
    <p class="small">সর্বোচ্চ ফাইল সাইজ ৫০ MB। Public নির্বাচন করলে ভিডিও প্রকাশিত হতে পারে।</p>
  `;

  section.appendChild(panel);
  document.getElementById("ytUploadButton").addEventListener("click", uploadYouTubeVideo);
}

async function uploadYouTubeVideo() {
  const fileInput = document.getElementById("ytVideoFile");
  const titleInput = document.getElementById("ytVideoTitle");
  const descriptionInput = document.getElementById("ytVideoDescription");
  const privacyInput = document.getElementById("ytPrivacy");
  const status = document.getElementById("ytUploadStatus");
  const link = document.getElementById("ytUploadLink");
  const button = document.getElementById("ytUploadButton");

  const file = fileInput?.files?.[0];
  const title = titleInput?.value.trim();
  const description = descriptionInput?.value.trim();
  const privacyStatus = privacyInput?.value || "private";

  if (!file) return alert("আগে একটি ভিডিও নির্বাচন করুন।");
  if (!title) return alert("ভিডিও Title লিখুন।");
  if (file.size > 50 * 1024 * 1024) {
    return alert("ভিডিও ৫০ MB-এর মধ্যে হতে হবে।");
  }
  if (!["video/mp4", "video/webm", "video/quicktime"].includes(file.type)) {
    return alert("শুধুমাত্র MP4, WebM অথবা MOV ভিডিও দিন।");
  }

  if (privacyStatus === "public" &&
      !confirm("এই ভিডিওটি Public করলে YouTube-এ প্রকাশিত হতে পারে। চালিয়ে যাবেন?")) {
    return;
  }

  const formData = new FormData();
  formData.append("video", file);
  formData.append("title", title);
  formData.append("description", description);
  formData.append("privacyStatus", privacyStatus);

  button.disabled = true;
  button.textContent = "ভিডিও Upload হচ্ছে...";
  status.textContent = "ভিডিও YouTube-এ পাঠানো হচ্ছে। পেজ বন্ধ করবেন না...";
  link.textContent = "";

  try {
    const response = await fetch(API_URL + "/youtube/upload", {
      method: "POST",
      body: formData
    });

    let result;
    try {
      result = await response.json();
    } catch (_) {
      throw new Error("Server থেকে সঠিক উত্তর আসেনি।");
    }

    if (!response.ok) {
      throw new Error(result.error || result.details || "Upload ব্যর্থ হয়েছে।");
    }

    status.textContent = "ভিডিও সফলভাবে YouTube-এ পাঠানো হয়েছে।";
    if (result.videoUrl) {
      const anchor = document.createElement("a");
      anchor.href = result.videoUrl;
      anchor.target = "_blank";
      anchor.rel = "noopener noreferrer";
      anchor.textContent = "YouTube-এ ভিডিও দেখুন";
      link.replaceChildren(anchor);
    }
  } catch (error) {
    status.textContent = "Upload সমস্যা: " + error.message;
  } finally {
    button.disabled = false;
    button.textContent = "YouTube-এ ভিডিও Upload করুন";
  }
}

document.addEventListener("DOMContentLoaded", () => {
  loadBusinessSettings();
  addYouTubeUploadPanel();
  checkYouTubeStatus();
});
