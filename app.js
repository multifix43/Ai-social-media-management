
const API_URL =
"https://white-feather-a7ai-social-manager-api8c.multifix43.workers.dev";

function showPage(id, btn) {
  document.querySelectorAll(".page").forEach(page =>
    page.classList.remove("active")
  );
  document.getElementById(id).classList.add("active");

  document.querySelectorAll("nav button").forEach(button =>
    button.classList.remove("active")
  );
  btn.classList.add("active");
}

async function askAI(data) {
  const response = await fetch(API_URL, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(data)
  });

  const result = await response.json();

  if (!response.ok) {
    throw new Error(result.error || "AI request failed");
  }

  return result.answer;
}

async function generateContent() {
  const topic = document.getElementById("topic").value;
  const kind = document.getElementById("kind").value;
  const output = document.getElementById("output");

  output.value = "AI কনটেন্ট তৈরি করছে...";

  try {
    output.value = await askAI({
      task: "content",
      topic,
      kind
    });
  } catch (error) {
    output.value = "সমস্যা হয়েছে: " + error.message;
  }
}

function copyContent() {
  const output = document.getElementById("output");
  navigator.clipboard.writeText(output.value)
    .then(() => alert("কনটেন্ট কপি হয়েছে"))
    .catch(() => alert("কপি করা যায়নি"));
}

async function makeSEO() {
  const topic = document.getElementById("seoTopic").value.trim();
  const output = document.getElementById("seoResult");

  if (!topic) {
    alert("বিষয় লিখুন");
    return;
  }

  output.value = "AI SEO তৈরি করছে...";

  try {
    output.value = await askAI({
      task: "seo",
      topic
    });
  } catch (error) {
    output.value = "সমস্যা হয়েছে: " + error.message;
  }
}

async function replyComment() {
  const comment = document.getElementById("comment").value.trim();
  const output = document.getElementById("reply");

  if (!comment) {
    alert("কমেন্ট লিখুন");
    return;
  }

  output.value = "AI উত্তর তৈরি করছে...";

  try {
    output.value = await askAI({
      task: "reply",
      text: comment
    });
  } catch (error) {
    output.value = "সমস্যা হয়েছে: " + error.message;
  }
}

let running = false;

function toggleAutomation() {
  running = !running;
  document.getElementById("autoStatus").textContent =
    running ? "Demo Enabled" : "Paused";
}
