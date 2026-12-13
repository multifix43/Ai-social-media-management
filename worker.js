
const ALLOWED_ORIGIN = "https://multifix43.github.io";

const REDIRECT_URI =
  "https://white-feather-a7ai-social-manager-api8c.multifix43.workers.dev/auth/google/callback";

const GOOGLE_SCOPES = [
  "https://www.googleapis.com/auth/youtube.readonly",
  "https://www.googleapis.com/auth/youtube.upload"
];

const corsHeaders = {
  "Access-Control-Allow-Origin": ALLOWED_ORIGIN,
  "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type",
  "Vary": "Origin"
};

function jsonResponse(data, status = 200) {
  return new Response(JSON.stringify(data), {
    status,
    headers: {
      ...corsHeaders,
      "Content-Type": "application/json; charset=utf-8"
    }
  });
}

function htmlResponse(message, status = 200) {
  const safeMessage = String(message).replace(/[&<>"']/g, char => ({
    "&": "&amp;", "<": "&lt;", ">": "&gt;",
    '"': "&quot;", "'": "&#39;"
  })[char]);

  return new Response(`<!doctype html>
<html lang="bn">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>YouTube Connection</title>
<style>
body{font-family:Arial,sans-serif;background:#111;color:white;
display:grid;place-items:center;min-height:90vh;text-align:center;padding:20px}
main{max-width:440px;background:#222;padding:28px;border-radius:16px}
h2{color:#ff4545}
</style>
</head>
<body><main><h2>YouTube Connection</h2><p>${safeMessage}</p>
<p>এই পেজ বন্ধ করে Dashboard-এ ফিরে যান।</p></main></body></html>`, {
    status,
    headers: { "Content-Type": "text/html; charset=utf-8" }
  });
}

function randomState() {
  const bytes = new Uint8Array(32);
  crypto.getRandomValues(bytes);
  return Array.from(bytes, b => b.toString(16).padStart(2, "0")).join("");
}

async function startGoogleLogin(env) {
  if (!env.GOOGLE_CLIENT_ID || !env.GOOGLE_CLIENT_SECRET || !env.OAUTH_TOKENS) {
    return htmlResponse("Google Secret অথবা KV Binding পাওয়া যায়নি।", 500);
  }

  const state = randomState();
  await env.OAUTH_TOKENS.put(`google_state:${state}`, "valid", {
    expirationTtl: 600
  });

  const url = new URL("https://accounts.google.com/o/oauth2/v2/auth");
  url.searchParams.set("client_id", env.GOOGLE_CLIENT_ID);
  url.searchParams.set("redirect_uri", REDIRECT_URI);
  url.searchParams.set("response_type", "code");
  url.searchParams.set("scope", GOOGLE_SCOPES.join(" "));
  url.searchParams.set("access_type", "offline");
  url.searchParams.set("prompt", "consent");
  url.searchParams.set("state", state);
  url.searchParams.set("include_granted_scopes", "true");

  return Response.redirect(url.toString(), 302);
}

async function googleCallback(request, env) {
  if (!env.GOOGLE_CLIENT_ID || !env.GOOGLE_CLIENT_SECRET || !env.OAUTH_TOKENS) {
    return htmlResponse("Google Secret অথবা KV Binding পাওয়া যায়নি।", 500);
  }

  const url = new URL(request.url);
  const code = url.searchParams.get("code");
  const state = url.searchParams.get("state");
  const googleError = url.searchParams.get("error");

  if (googleError) {
    return htmlResponse("Google Login বাতিল হয়েছে: " + googleError, 400);
  }
  if (!code || !state) {
    return htmlResponse("Google থেকে প্রয়োজনীয় তথ্য পাওয়া যায়নি।", 400);
  }

  const stateKey = `google_state:${state}`;
  const savedState = await env.OAUTH_TOKENS.get(stateKey);
  if (!savedState) {
    return htmlResponse("Login State সঠিক নয় অথবা মেয়াদ শেষ হয়েছে। আবার চেষ্টা করুন।", 400);
  }
  await env.OAUTH_TOKENS.delete(stateKey);

  const tokenResponse = await fetch("https://oauth2.googleapis.com/token", {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({
      code,
      client_id: env.GOOGLE_CLIENT_ID,
      client_secret: env.GOOGLE_CLIENT_SECRET,
      redirect_uri: REDIRECT_URI,
      grant_type: "authorization_code"
    })
  });

  const tokenData = await tokenResponse.json();

  if (!tokenResponse.ok) {
    return htmlResponse(
      "Google Token Error: " +
      (tokenData.error_description || tokenData.error || "Unknown Google Error"),
      502
    );
  }

  if (!tokenData.refresh_token) {
    return htmlResponse(
      "Refresh Token পাওয়া যায়নি। আবার Connect করে Google অনুমতি দিন।",
      502
    );
  }

  await env.OAUTH_TOKENS.put("youtube:primary", JSON.stringify({
    access_token: tokenData.access_token,
    refresh_token: tokenData.refresh_token,
    expires_in: tokenData.expires_in,
    saved_at: Date.now(),
    scope: tokenData.scope || ""
  }));

  return htmlResponse("YouTube Account সফলভাবে Connect হয়েছে!");
}

async function handleYouTubeStatus(request, env) {
  if (request.headers.get("Origin") !== ALLOWED_ORIGIN) {
    return jsonResponse({ error: "এই Website অনুমোদিত নয়।" }, 403);
  }
  if (!env.OAUTH_TOKENS) {
    return jsonResponse({ error: "OAUTH_TOKENS Binding পাওয়া যায়নি।" }, 500);
  }

  const saved = await env.OAUTH_TOKENS.get("youtube:primary");
  return jsonResponse({ connected: Boolean(saved) });
}

async function getYouTubeAccessToken(env) {
  const raw = await env.OAUTH_TOKENS.get("youtube:primary");
  if (!raw) throw new Error("YouTube Account Connected নেই। আগে Connect YouTube করুন।");

  const tokens = JSON.parse(raw);
  if (!tokens.refresh_token) {
    throw new Error("Refresh Token পাওয়া যায়নি। YouTube আবার Connect করুন।");
  }

  const tokenResponse = await fetch("https://oauth2.googleapis.com/token", {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({
      client_id: env.GOOGLE_CLIENT_ID,
      client_secret: env.GOOGLE_CLIENT_SECRET,
      refresh_token: tokens.refresh_token,
      grant_type: "refresh_token"
    })
  });

  const tokenData = await tokenResponse.json();

  if (!tokenResponse.ok || !tokenData.access_token) {
    throw new Error(
      "Google Token Refresh Error: " +
      (tokenData.error_description || tokenData.error || "Unknown Google Error")
    );
  }

  const updatedTokens = {
    ...tokens,
    access_token: tokenData.access_token,
    expires_in: tokenData.expires_in || 3600,
    saved_at: Date.now()
  };

  await env.OAUTH_TOKENS.put("youtube:primary", JSON.stringify(updatedTokens));
  return tokenData.access_token;
}

async function uploadYouTubeVideo(request, env) {
  if (request.headers.get("Origin") !== ALLOWED_ORIGIN) {
    return jsonResponse({ error: "এই Website অনুমোদিত নয়।" }, 403);
  }

  if (!env.GOOGLE_CLIENT_ID || !env.GOOGLE_CLIENT_SECRET || !env.OAUTH_TOKENS) {
    return jsonResponse({ error: "Google Secrets অথবা KV Binding পাওয়া যায়নি।" }, 500);
  }

  try {
    const form = await request.formData();
    const video = form.get("video");
    const title = String(form.get("title") || "").trim();
    const description = String(form.get("description") || "").trim();
    const privacyStatus = String(form.get("privacyStatus") || "private");

    if (!video || typeof video.arrayBuffer !== "function") {
      return jsonResponse({ error: "ভিডিও ফাইল নির্বাচন করুন।" }, 400);
    }
    if (!title || title.length > 100) {
      return jsonResponse({ error: "ভিডিও Title ১ থেকে ১০০ অক্ষরের মধ্যে লিখুন।" }, 400);
    }
    if (description.length > 5000) {
      return jsonResponse({ error: "Description সর্বোচ্চ ৫০০০ অক্ষর হতে পারে।" }, 400);
    }
    if (video.size > 50 * 1024 * 1024) {
      return jsonResponse({ error: "ভিডিওর সাইজ ৫০ MB-এর বেশি।" }, 413);
    }

    const allowedTypes = ["video/mp4", "video/webm", "video/quicktime"];
    if (!allowedTypes.includes(video.type)) {
      return jsonResponse({ error: "MP4, WebM অথবা MOV ভিডিও দিন।" }, 400);
    }

    if (!["private", "unlisted", "public"].includes(privacyStatus)) {
      return jsonResponse({ error: "সঠিক Privacy নির্বাচন করুন।" }, 400);
    }

    const accessToken = await getYouTubeAccessToken(env);

    const metadata = {
      snippet: {
        title,
        description,
        categoryId: "26"
      },
      status: {
        privacyStatus,
        selfDeclaredMadeForKids: false
      }
    };

    const uploadForm = new FormData();
    uploadForm.append(
      "metadata",
      new Blob([JSON.stringify(metadata)], { type: "application/json; charset=UTF-8" })
    );
    uploadForm.append("video", video, video.name || "multifix-video");

    const uploadResponse = await fetch(
      "https://www.googleapis.com/upload/youtube/v3/videos?uploadType=multipart&part=snippet,status",
      {
        method: "POST",
        headers: { Authorization: "Bearer " + accessToken },
        body: uploadForm
      }
    );

    const uploadData = await uploadResponse.json();

    if (!uploadResponse.ok) {
      return jsonResponse({
        error: "YouTube Upload Error",
        details: uploadData.error?.message || "YouTube ভিডিও গ্রহণ করেনি।",
        reason: uploadData.error?.errors?.[0]?.reason || ""
      }, 502);
    }

    if (!uploadData.id) {
      return jsonResponse({ error: "YouTube Video ID পাওয়া যায়নি।" }, 502);
    }

    return jsonResponse({
      success: true,
      videoId: uploadData.id,
      videoUrl: "https://www.youtube.com/watch?v=" + uploadData.id,
      privacyStatus
    });
  } catch (error) {
    return jsonResponse({
      error: error.message || "Video upload failed."
    }, 500);
  }
}

function getBusinessContext(business = {}) {
  const fields = [
    ["Business Name", business.businessName || "MultiFix"],
    ["WhatsApp", business.businessPhone || "8653728937"],
    ["Address", business.businessAddress || "Not provided"],
    ["Service Area", business.businessArea || "Basirhat and nearby areas"],
    ["AC Price", business.priceAC],
    ["Fridge Price", business.priceFridge],
    ["Washing Machine Price", business.priceWashing],
    ["Water Purifier Price", business.pricePurifier],
    ["Geyser Price", business.priceGeyser],
    ["Chimney Price", business.priceChimney],
    ["Microwave Price", business.priceMicrowave],
    ["Installation Price", business.priceInstallation],
    ["Scrap Collection Price", business.priceScrap]
  ];

  return fields.map(([name, value]) =>
    `${name}: ${String(value || "Not provided").slice(0, 300)}`
  ).join("\n");
}

async function handleAI(request, env) {
  if (request.headers.get("Origin") !== ALLOWED_ORIGIN) {
    return jsonResponse({ error: "এই Website অনুমোদিত নয়।" }, 403);
  }
  if (request.method !== "POST") {
    return jsonResponse({ error: "শুধুমাত্র POST request গ্রহণ করা হবে।" }, 405);
  }
  if (!env.GEMINI_API_KEY) {
    return jsonResponse({ error: "GEMINI_API_KEY Secret সেট করা নেই।" }, 500);
  }

  try {
    const data = await request.json();
    const task = data.task;
    const topic = String(data.topic || "").trim();
    const kind = String(data.kind || "").trim();
    const text = String(data.text || "").trim();
    const businessContext = getBusinessContext(data.business || {});
    let prompt = "";

    if (task === "content") {
      if (!topic || !kind || topic.length > 150) {
        return jsonResponse({ error: "সঠিক বিষয় এবং Content Type দিন।" }, 400);
      }

      prompt = `বাংলায় ${topic} বিষয়ে একটি ${kind} তৈরি করো।
বাস্তবসম্মত, আকর্ষণীয় ও পরিষ্কার ভাষা ব্যবহার করো।
প্রয়োজন অনুযায়ী Hashtag যোগ করো।
Business Name ও WhatsApp নম্বর প্রাসঙ্গিকভাবে ব্যবহার করো।

ব্যবসার তথ্য:
${businessContext}

নিয়ম:
1. Not provided হলে দাম উল্লেখ করবে না।
2. কোনো দাম বা অফার বানাবে না।
3. ঠিকানা Not provided হলে ঠিকানা বানাবে না।
4. মিথ্যা নিশ্চয়তা দেবে না।
5. গ্রাহককে যোগাযোগ করতে বলবে।`;

    } else if (task === "seo") {
      if (!topic || topic.length > 300) {
        return jsonResponse({ error: "সঠিক SEO বিষয় লিখুন।" }, 400);
      }

      prompt = `${topic} বিষয়ে বাংলায় SEO তৈরি করো।
দাও:
1. SEO Title
2. Meta Description
3. Relevant Keywords
4. Hashtags
5. Local SEO Keywords
6. YouTube Tags

ব্যবসার তথ্য:
${businessContext}

Service Area ব্যবহার করে Local SEO তৈরি করো।
ঠিকানা বা দাম না থাকলে বানিয়ে লিখবে না।
Google Ranking নিশ্চিত বলে দাবি করবে না।`;

    } else if (task === "reply") {
      if (!text || text.length > 2000) {
        return jsonResponse({ error: "সঠিক Comment লিখুন।" }, 400);
      }

      prompt = `নিচের গ্রাহকের Comment বুঝে বাংলায় সংক্ষিপ্ত, ভদ্র ও উপযুক্ত উত্তর তৈরি করো।

ব্যবসার তথ্য:
${businessContext}

গ্রাহকের Comment:
${text}

কোনো দাম, বুকিং বা কাজ সম্পন্ন হওয়ার নিশ্চয়তা নিজে থেকে দেবে না।
অভিযোগ বা বুকিং থাকলে মানব যাচাইয়ের কথা বলবে।`;

    } else {
      return jsonResponse({ error: "Invalid task." }, 400);
    }

    const result = await fetch(
      "https://generativelanguage.googleapis.com/v1beta/models/gemini-3.1-flash-lite:generateContent",
      {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "x-goog-api-key": env.GEMINI_API_KEY
        },
        body: JSON.stringify({
          contents: [{ parts: [{ text: prompt }] }],
          generationConfig: {
            temperature: 0.7,
            maxOutputTokens: 1200
          }
        })
      }
    );

    const aiData = await result.json();

    if (!result.ok) {
      return jsonResponse({
        error: "Gemini API Error",
        details: aiData.error?.message || "AI request failed."
      }, 502);
    }

    const answer = aiData.candidates?.[0]?.content?.parts
      ?.map(part => part.text || "")
      .join("\n")
      .trim();

    if (!answer) {
      return jsonResponse({ error: "AI থেকে উত্তর পাওয়া যায়নি।" }, 502);
    }

    return jsonResponse({ answer });
  } catch (error) {
    return jsonResponse({
      error: "Server Error",
      details: error.message || "Request failed."
    }, 500);
  }
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    const origin = request.headers.get("Origin");

    if (request.method === "OPTIONS") {
      if (origin !== ALLOWED_ORIGIN) {
        return new Response(null, { status: 403 });
      }
      return new Response(null, {
        status: 204,
        headers: { ...corsHeaders, "Access-Control-Max-Age": "86400" }
      });
    }

    if (url.pathname === "/auth/google" && request.method === "GET") {
      return startGoogleLogin(env);
    }

    if (url.pathname === "/auth/google/callback" && request.method === "GET") {
      return googleCallback(request, env);
    }

    if (url.pathname === "/youtube/status" && request.method === "GET") {
      return handleYouTubeStatus(request, env);
    }

    if (url.pathname === "/youtube/upload" && request.method === "POST") {
      return uploadYouTubeVideo(request, env);
    }

    if ((url.pathname === "/" || url.pathname === "") && request.method === "GET") {
      return jsonResponse({
        status: "ok",
        service: "AI Social Media Manager API",
        youtubeConnect: "/auth/google",
        youtubeStatus: "/youtube/status",
        youtubeUpload: "/youtube/upload"
      });
    }

    if (url.pathname === "/" && request.method === "POST") {
      return handleAI(request, env);
    }

    return jsonResponse({ error: "Not Found" }, 404);
  }
};
