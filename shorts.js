
const SHORTS_API =
  "https://white-feather-a7ai-social-manager-api8c.multifix43.workers.dev";

let shortsImages = [];

function loadShortsImages(event) {
  shortsImages.forEach(url => URL.revokeObjectURL(url));
  shortsImages = [];

  const files = Array.from(event.target.files || [])
    .filter(file => file.type.startsWith("image/"))
    .slice(0, 6);

  const preview = document.getElementById("shortsImagePreview");
  preview.innerHTML = "";

  files.forEach(file => {
    const url = URL.createObjectURL(file);
    shortsImages.push(url);

    const img = document.createElement("img");
    img.src = url;
    img.alt = "Product image";
    img.style.cssText =
      "width:85px;height:85px;object-fit:cover;border-radius:8px;margin:4px";

    preview.appendChild(img);
  });
}

async function makeShortsScript() {
  const topic = document.getElementById("shortsTopic").value;
  const output = document.getElementById("shortsScript");
  const button = document.getElementById("makeShortsScriptBtn");

  button.disabled = true;
  button.textContent = "AI লিখছে...";
  output.value = "স্ক্রিপ্ট তৈরি হচ্ছে...";

  try {
    const response = await fetch(SHORTS_API, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        task: "content",
        topic: topic + " installation service repair",
        kind: "YouTube Shorts-এর 30-45 সেকেন্ডের বাংলা ভিডিও স্ক্রিপ্ট। আকর্ষণীয় শুরু, উপকারী তথ্য এবং শেষে যোগাযোগের আহ্বান লিখুন।"
      })
    });

    const data = await response.json();

    if (!response.ok) {
      throw new Error(data.error || "AI request failed");
    }

    output.value = data.answer || "স্ক্রিপ্ট পাওয়া যায়নি।";

  } catch (error) {
    output.value = "সমস্যা: " + error.message;
  } finally {
    button.disabled = false;
    button.textContent = "AI দিয়ে বাংলা স্ক্রিপ্ট তৈরি";
  }
}

function speakShortsScript() {
  const text = document.getElementById("shortsScript").value.trim();

  if (!text) {
    alert("আগে স্ক্রিপ্ট তৈরি করুন।");
    return;
  }

  if (!("speechSynthesis" in window)) {
    alert("এই ব্রাউজারে ভয়েস সুবিধা নেই।");
    return;
  }

  speechSynthesis.cancel();

  const voice = new SpeechSynthesisUtterance(text);
  voice.lang = "bn-IN";
  voice.rate = 0.92;

  const voices = speechSynthesis.getVoices();
  const bengaliVoice = voices.find(v =>
    v.lang.toLowerCase().startsWith("bn")
  );

  if (bengaliVoice) voice.voice = bengaliVoice;

  speechSynthesis.speak(voice);
}

function stopShortsVoice() {
  if ("speechSynthesis" in window) {
    speechSynthesis.cancel();
  }
}

function drawShortsText(ctx, text, x, y, maxWidth) {
  const words = text.split(/\s+/);
  let line = "";
  let lineNumber = 0;

  for (const word of words) {
    const test = line ? line + " " + word : word;

    if (ctx.measureText(test).width > maxWidth && line) {
      ctx.fillText(line, x, y + lineNumber * 48);
      line = word;
      lineNumber++;
    } else {
      line = test;
    }

    if (lineNumber >= 4) break;
  }

  if (line && lineNumber <= 4) {
    ctx.fillText(line, x, y + lineNumber * 48);
  }
}

async function createShortsVideo() {
  const script = document.getElementById("shortsScript").value.trim();
  const topic = document.getElementById("shortsTopic").value;
  const status = document.getElementById("shortsVideoStatus");
  const download = document.getElementById("shortsDownload");

  if (!script) {
    alert("আগে AI স্ক্রিপ্ট তৈরি করুন।");
    return;
  }

  if (!shortsImages.length) {
    alert("কমপক্ষে একটি পণ্যের ছবি দিন।");
    return;
  }

  if (!window.MediaRecorder ||
      !HTMLCanvasElement.prototype.captureStream) {
    alert("এই ব্রাউজারে ভিডিও তৈরি সমর্থিত নয়।");
    return;
  }

  status.textContent = "ছবি প্রস্তুত হচ্ছে...";
  download.innerHTML = "";

  const images = await Promise.all(
    shortsImages.map(src => new Promise(resolve => {
      const img = new Image();
      img.onload = () => resolve(img);
      img.onerror = () => resolve(null);
      img.src = src;
    }))
  );

  const validImages = images.filter(Boolean);

  if (!validImages.length) {
    status.textContent = "ছবি লোড করা যায়নি।";
    return;
  }

  const canvas = document.createElement("canvas");
  canvas.width = 720;
  canvas.height = 1280;

  const ctx = canvas.getContext("2d");
  const stream = canvas.captureStream(24);

  const mimeType = [
    "video/webm;codecs=vp9",
    "video/webm;codecs=vp8",
    "video/webm"
  ].find(type => MediaRecorder.isTypeSupported(type));

  const recorder = new MediaRecorder(
    stream,
    mimeType ? { mimeType } : {}
  );

  const chunks = [];

  recorder.ondataavailable = event => {
    if (event.data.size) chunks.push(event.data);
  };

  recorder.onerror = () => {
    status.textContent = "ভিডিও তৈরিতে সমস্যা হয়েছে।";
  };

  recorder.onstop = () => {
    const blob = new Blob(chunks, {
      type: recorder.mimeType || "video/webm"
    });

    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");

    link.href = url;
    link.download = "multifix-shorts.webm";
    link.textContent = "ভিডিও ডাউনলোড করুন";
    link.className = "action";

    download.appendChild(link);
    status.textContent = "ভিডিও তৈরি হয়েছে।";

    stream.getTracks().forEach(track => track.stop());
  };

  const lines = script
    .split(/\n+/)
    .map(line => line.trim())
    .filter(Boolean);

  let frame = 0;

  function drawFrame() {
    const img = validImages[frame % validImages.length];

    ctx.fillStyle = "#090909";
    ctx.fillRect(0, 0, 720, 1280);

    const scale = Math.max(
      720 / img.width,
      760 / img.height
    );

    const width = img.width * scale;
    const height = img.height * scale;

    ctx.drawImage(
      img,
      (720 - width) / 2,
      40 + (760 - height) / 2,
      width,
      height
    );

    ctx.fillStyle = "rgba(0,0,0,0.82)";
    ctx.fillRect(0, 820, 720, 460);

    ctx.fillStyle = "#ff3333";
    ctx.font = "bold 38px sans-serif";
    ctx.fillText("MULTIFIX", 42, 885);

    ctx.fillStyle = "#ffffff";
    ctx.font = "bold 32px sans-serif";

    drawShortsText(
      ctx,
      lines[frame % Math.max(lines.length, 1)] || topic,
      42,
      960,
      630
    );

    ctx.fillStyle = "#ffd1d1";
    ctx.font = "26px sans-serif";
    ctx.fillText(
      "Installation • Service • Repair",
      42,
      1195
    );

    ctx.fillStyle = "#ffffff";
    ctx.font = "24px sans-serif";
    ctx.fillText("যোগাযোগ করুন", 42, 1240);

    frame++;
  }

  status.textContent = "ভিডিও তৈরি হচ্ছে। পেজ বন্ধ করবেন না।";

  drawFrame();
  recorder.start();

  const duration = Math.max(12000, validImages.length * 3000);
  const interval = setInterval(drawFrame, 3000);

  setTimeout(() => {
    clearInterval(interval);

    if (recorder.state === "recording") {
      recorder.stop();
    }
  }, duration);
}
