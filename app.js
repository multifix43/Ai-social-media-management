
const API_URL =
  "https://white-feather-a7ai-social-manager-api8c.multifix43.workers.dev";

const BUSINESS_SETTINGS_KEY = "multifix_business_settings_v1";

const BUSINESS_FIELDS = [
  "businessName",
  "businessPhone",
  "businessAddress",
  "businessArea",
  "priceAC",
  "priceFridge",
  "priceWashing",
  "pricePurifier",
  "priceGeyser",
  "priceChimney",
  "priceMicrowave",
  "priceInstallation",
  "priceScrap"
];

function showPage(id, btn) {
  document.querySelectorAll(".page").forEach(page => {
    page.classList.remove("active");
  });

  const selectedPage = document.getElementById(id);
  if (selectedPage) selectedPage.classList.add("active");

  document.querySelectorAll("nav button").forEach(button => {
    button.classList.remove("active");
  });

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
  const settings = getBusinessSettings();

  try {
    localStorage.setItem(
      BUSINESS_SETTINGS_KEY,
      JSON.stringify(settings)
    );

    const status = document.getElementById("settingsStatus");
    if (status) {
      status.textContent = "Settings সফলভাবে Save হয়েছে।";
    }

    alert("Business Settings Saved Successfully!");
  } catch (error) {
    alert("Settings Save করা যায়নি: " + error.message);
  }
}

function loadBusinessSettings() {
  let saved = {};

  try {
    saved = JSON.parse(
      localStorage.getItem(BUSINESS_SETTINGS_KEY) || "{}"
    );
  } catch (error) {
    saved = {};
  }

  const defaults = {
    businessName: "MultiFix",
    businessPhone: "8653728937",
    businessAddress: "",
    businessArea: "Basirhat and nearby areas"
  };

  BUSINESS_FIELDS.forEach(id => {
    const field = document.getElementById(id);
    if (!field) return;

    if (Object.prototype.hasOwnProperty.call(saved, id)) {
      field.value = saved[id] || "";
    } else {
      field.value = defaults[id] || "";
    }
  });

  const status = document.getElementById("settingsStatus");
  if (status) {
    status.textContent =
      "তথ্য লোড হয়েছে। পরিবর্তন করে Save Settings চাপুন।";
  }
}

async function checkYouTubeStatus() {
  const status = document.getElementById("youtubeStatus");
  const message = document.getElementById("youtubeMessage");
  const dashboardStatus = document.getElementById("ytDashboardStatus");

  if (status) status.textContent = "Checking...";
  if (dashboardStatus) dashboardStatus.textContent = "Checking...";

  try {
    const response = await fetch(API_URL + "/youtube/status", {
      method: "GET",
      cache: "no-store"
    });

    if (!response.ok) {
      throw new Error("Status API Error: " + response.status);
    }

    const data = await response.json();

    if (data.connected) {
      if (status) status.textContent = "Connected";
      if (message) {
        message.textContent =
          "আপনার YouTube Account সফলভাবে Connected আছে।";
      }
      if (dashboardStatus) dashboardStatus.textContent = "Connected";
    } else {
      if (status) status.textContent = "Disconnected";
      if (message) {
        message.textContent = "YouTube Account Connect করুন।";
      }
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
    headers: {
      "Content-Type": "application/json"
    },
    body: JSON.stringify(data)
  });

  let result;

  try {
    result = await response.json();
  } catch {
    throw new Error("Server থেকে সঠিক JSON উত্তর আসেনি।");
  }

  if (!response.ok) {
    throw new Error(
      result.error || result.details || "AI request failed"
    );
  }

  if (!result.answer) {
    throw new Error("AI থেকে কোনো উত্তর পাওয়া যায়নি।");
  }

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
  const topic = document.getElementById("topic").value;
  const kind = document.getElementById("kind").value;
  const button = document.querySelector("#content button.action");

  return runAI({
    task: "content",
    topic,
    kind,
    business: getBusinessSettings()
  }, "output", button);
}

function makeSEO() {
  const topic = document.getElementById("seoTopic").value.trim();

  if (!topic) {
    alert("বিষয় লিখুন।");
    return;
  }

  const button = document.querySelector("#seo button.action");

  return runAI({
    task: "seo",
    topic,
    business: getBusinessSettings()
  }, "seoResult", button);
}

function replyComment() {
  const comment = document.getElementById("comment").value.trim();

  if (!comment) {
    alert("গ্রাহকের Comment লিখুন।");
    return;
  }

  const button = document.querySelector("#comments button.action");

  return runAI({
    task: "reply",
    text: comment
  }, "reply", button);
}

async function copyText(id) {
  const field = document.getElementById(id);

  if (!field || !field.value.trim()) {
    alert("কপি করার মতো লেখা নেই।");
    return;
  }

  try {
    await navigator.clipboard.writeText(field.value);
    alert("কপি হয়েছে।");
  } catch {
    field.select();
    const copied = document.execCommand("copy");
    alert(copied ? "কপি হয়েছে।" : "কপি করা যায়নি।");
  }
}

function copyContent() {
  return copyText("output");
}

function copySEO() {
  return copyText("seoResult");
}

function copyReply() {
  return copyText("reply");
}

document.addEventListener("DOMContentLoaded", () => {
  loadBusinessSettings();
  checkYouTubeStatus();
});
