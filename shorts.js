
const SHORTS_API =
  "https://white-feather-a7ai-social-manager-api8c.multifix43.workers.dev";

let shortsImages = [];
let shortsVideoUrl = null;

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
        kind:
          "YouTube Shorts-এর জন্য 30 থেকে 40 সেকেন্ডের সম্পূর্ণ বাংলা ভিডিও স্ক্রিপ্ট। " +
          "প্রথমে আকর্ষণীয় Hook, তারপর সমস্যার কথা, Installation, Service ও Repair-এর উপকারিতা, " +
          "শেষে যোগাযোগের আহ্বান লিখবে। " +
          "শুধু ভিডিওতে বলার মতো আসল স্ক্রিপ্ট লিখবে, কোনো ভূমিকা বা ব্যাখ্যা নয়। " +
          "প্রতিটি ছোট বাক্য আলাদা লাইনে লিখবে। " +
          "কোনো অজানা দাম, ফোন নম্বর বা ঠিকানা বানাবে না।"
      })
    });

    const data = await response.json();

    if (!response.ok) {
      throw new Error(data.error || data.details || "AI request failed");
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
  voice.rate = 0.90;
  voice.pitch = 1;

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

function splitIntoScenes(script) {
  let sentences = script
    .replace(/\r/g, "")
    .split(/\n+|(?<=[।!?])\s*/)
    .map(s => s.trim())
    .filter(Boolean);

  if (sentences.length <= 1) {
    const words = script.split(/\s+/);
    sentences = [];

    for (let i = 0; i < words.length; i += 9) {
      sentences.push(words.slice(i, i + 9).join(" "));
    }
  }

  return sentences.slice(0, 8);
}

function wrapCanvasText(ctx, text, maxWidth) {
  const words = text.split(/\s+/);
  const lines = [];
  let line = "";

  for (const word of words) {
    const test = line ? line + " " + word : word;

    if (ctx.measureText(test).width > maxWidth && line) {
      lines.push(line);
      line = word;
    } else {
      line = test;
    }
  }

  if (line) lines.push(line);
  return lines;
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

  if (shortsVideoUrl) {
    URL.revokeObjectURL(shortsVideoUrl);
    shortsVideoUrl = null;
  }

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

  const scenes = splitIntoScenes(script);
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
  const sceneDuration = 4000;
  const totalDuration = scenes.length * sceneDuration;
  let animationFrame;

  function drawFrame(elapsed) {
    const sceneIndex = Math.min(
      Math.floor(elapsed / sceneDuration),
      scenes.length - 1
    );

    const sceneProgress =
      (elapsed % sceneDuration) / sceneDuration;

    const img = validImages[sceneIndex % validImages.length];

    ctx.fillStyle = "#090909";
    ctx.fillRect(0, 0, 720, 1280);

    // Slow zoom animation
    const baseScale = Math.max(
      720 / img.width,
      760 / img.height
    );

    const zoom = 1 + sceneProgress * 0.07;
    const width = img.width * baseScale * zoom;
    const height = img.height * baseScale * zoom;

    ctx.save();
    ctx.beginPath();
    ctx.rect(0, 0, 720, 800);
    ctx.clip();

    ctx.drawImage(
      img,
      (720 - width) / 2,
      30 + (760 - height) / 2,
      width,
      height
    );

    ctx.restore();

    // Caption panel
    ctx.fillStyle = "#111111";
    ctx.fillRect(0, 800, 720, 480);

    ctx.fillStyle = "#ff3434";
    ctx.font = 'bold 42px "Noto Sans Bengali", "Nirmala UI", sans-serif';
    ctx.fillText("MULTIFIX", 42, 865);

    ctx.fillStyle = "#ff4545";
    ctx.fillRect(42, 890, 120, 5);

    // Bengali scene caption
    ctx.fillStyle = "#ffffff";
    ctx.font = 'bold 34px "Noto Sans Bengali", "Nirmala UI", sans-serif';
    ctx.textAlign = "left";

    const lines = wrapCanvasText(ctx, scenes[sceneIndex], 630);
    const visibleLines = lines.slice(0, 5);

    visibleLines.forEach((line, index) => {
      ctx.fillText(line, 42, 960 + index * 52);
    });

    // Scene progress bar
    ctx.fillStyle = "#444444";
    ctx.fillRect(42, 1170, 636, 7);

    ctx.fillStyle = "#ff3434";
    ctx.fillRect(
      42,
      1170,
      636 * ((sceneIndex + sceneProgress) / scenes.length),
      7
    );

    ctx.fillStyle = "#dddddd";
    ctx.font = '24px "Noto Sans Bengali", "Nirmala UI", sans-serif';
    ctx.fillText(
      "Installation • Service • Repair",
      42,
      1220
    );

    ctx.fillStyle = "#ffffff";
    ctx.font = '24px "Noto Sans Bengali", "Nirmala UI", sans-serif';
    ctx.fillText("যোগাযোগ করুন", 42, 1260);
  }

  recorder.ondataavailable = event => {
    if (event.data.size) chunks.push(event.data);
  };

  recorder.onerror = () => {
    cancelAnimationFrame(animationFrame);
    status.textContent = "ভিডিও তৈরিতে সমস্যা হয়েছে।";
    stream.getTracks().forEach(track => track.stop());
  };

  recorder.onstop = () => {
    const blob = new Blob(chunks, {
      type: recorder.mimeType || "video/webm"
    });

    shortsVideoUrl = URL.createObjectURL(blob);

    const video = document.createElement("video");
    video.src = shortsVideoUrl;
    video.controls = true;
    video.playsInline = true;
    video.style.cssText =
      "width:100%;max-width:320px;border-radius:12px;margin-top:12px";

    const link = document.createElement("a");
    link.href = shortsVideoUrl;
    link.download = "multifix-shorts.webm";
    link.textContent = "ভিডিও ডাউনলোড করুন";
    link.className = "action";
    link.style.display = "inline-block";

    download.appendChild(video);
    download.appendChild(document.createElement("br"));
    download.appendChild(link);

    status.textContent = "ভিডিও তৈরি হয়েছে।";

    stream.getTracks().forEach(track => track.stop());
  };

  status.textContent = "অ্যানিমেশনসহ ভিডিও তৈরি হচ্ছে...";

  recorder.start();

  const startTime = performance.now();

  function animate(now) {
    const elapsed = now - startTime;

    if (elapsed >= totalDuration) {
      drawFrame(totalDuration - 1);
      recorder.stop();
      return;
    }

    drawFrame(elapsed);
    animationFrame = requestAnimationFrame(animate);
  }

  drawFrame(0);
  animationFrame = requestAnimationFrame(animate);
}
