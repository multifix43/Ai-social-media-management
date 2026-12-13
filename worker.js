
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
<body><main><h2>YouTube Connection</h2><p>${message}</p>
<p>এই পেজ বন্ধ করে AI Social Media Management Dashboard-এ ফিরে যান।</p>
</main></body></html>`, {
    status,
    headers: { "Content-Type": "text/html; charset=utf-8" }
  });
}

function randomState() {
  const bytes = new Uint8Array(32);
  crypto.getRandomValues(bytes);

  return Array.from(
    bytes,
    b => b.toString(16).padStart(2, "0")
  ).join("");
}

async function startGoogleLogin(env) {
  if (
    !env.GOOGLE_CLIENT_ID ||
    !env.GOOGLE_CLIENT_SECRET ||
    !env.OAUTH_TOKENS
  ) {
    return htmlResponse(
      "Google Secret অথবা KV Binding পাওয়া যায়নি।",
      500
    );
  }

  const state = randomState();

  await env.OAUTH_TOKENS.put(
    `google_state:${state}`,
    "valid",
    { expirationTtl: 600 }
  );

  const url = new URL(
    "https://accounts.google.com/o/oauth2/v2/auth"
  );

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
  if (
    !env.GOOGLE_CLIENT_ID ||
    !env.GOOGLE_CLIENT_SECRET ||
    !env.OAUTH_TOKENS
  ) {
    return htmlResponse(
      "Google Secret অথবা KV Binding পাওয়া যায়নি।",
      500
    );
  }

  const url = new URL(request.url);
  const code = url.searchParams.get("code");
  const state = url.searchParams.get("state");
  const googleError = url.searchParams.get("error");

  if (googleError) {
    return htmlResponse(
      "Google Login বাতিল হয়েছে: " + googleError,
      400
    );
  }

  if (!code || !state) {
    return htmlResponse(
      "Google থেকে প্রয়োজনীয় তথ্য পাওয়া যায়নি।",
      400
    );
  }

  const stateKey = `google_state:${state}`;
  const savedState = await env.OAUTH_TOKENS.get(stateKey);

  if (!savedState) {
    return htmlResponse(
      "Login State সঠিক নয় অথবা মেয়াদ শেষ হয়েছে। আবার চেষ্টা করুন।",
      400
    );
  }

  await env.OAUTH_TOKENS.delete(stateKey);

  const tokenResponse = await fetch(
    "https://oauth2.googleapis.com/token",
    {
      method: "POST",
      headers: {
        "Content-Type": "application/x-www-form-urlencoded"
      },
      body: new URLSearchParams({
        code,
        client_id: env.GOOGLE_CLIENT_ID,
        client_secret: env.GOOGLE_CLIENT_SECRET,
        redirect_uri: REDIRECT_URI,
        grant_type: "authorization_code"
      })
    }
  );

  const tokenData = await tokenResponse.json();

  if (!tokenResponse.ok) {
    return htmlResponse(
      "Google Token Error: " +
      (tokenData.error_description ||
        tokenData.error ||
        "Unknown Google Error"),
      502
    );
  }

  if (!tokenData.refresh_token) {
    return htmlResponse(
      "Refresh Token পাওয়া যায়নি। আবার Connect করে Google অনুমতি দিন।",
      502
    );
  }

  const savedTokens = {
    access_token: tokenData.access_token,
    refresh_token: tokenData.refresh_token,
    expires_in: tokenData.expires_in,
    saved_at: Date.now(),
    scope: tokenData.scope || ""
  };

  await env.OAUTH_TOKENS.put(
    "youtube:primary",
    JSON.stringify(savedTokens)
  );

  return htmlResponse("YouTube Account সফলভাবে Connect হয়েছে!");
}

async function handleYouTubeStatus(request, env) {
  if (request.headers.get("Origin") !== ALLOWED_ORIGIN) {
    return jsonResponse(
      { error: "এই Website অনুমোদিত নয়।" },
      403
    );
  }

  if (!env.OAUTH_TOKENS) {
    return jsonResponse(
      { error: "OAUTH_TOKENS Binding পাওয়া যায়নি।" },
      500
    );
  }

  const tokens = await env.OAUTH_TOKENS.get("youtube:primary");

  return jsonResponse({
    connected: Boolean(tokens)
  });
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
  const origin = request.headers.get("Origin");

  if (origin !== ALLOWED_ORIGIN) {
    return jsonResponse(
      { error: "এই Website অনুমোদিত নয়।" },
      403
    );
  }

  if (request.method === "OPTIONS") {
    return new Response(null, {
      status: 204,
      headers: {
        ...corsHeaders,
        "Access-Control-Max-Age": "86400"
      }
    });
  }

  if (request.method !== "POST") {
    return jsonResponse(
      { error: "শুধুমাত্র POST request গ্রহণ করা হবে।" },
      405
    );
  }

  if (!env.GEMINI_API_KEY) {
    return jsonResponse(
      { error: "GEMINI_API_KEY Secret সেট করা নেই।" },
      500
    );
  }

  try {
    const data = await request.json();

    const task = data.task;
    const topic = String(data.topic || "").trim();
    const kind = String(data.kind || "").trim();
    const text = String(data.text || "").trim();

    const business = data.business || {};
    const businessContext = getBusinessContext(business);

    let prompt = "";

    if (task === "content") {
      if (!topic || !kind || topic.length > 150) {
        return jsonResponse(
          { error: "সঠিক বিষয় এবং Content Type দিন।" },
          400
        );
      }

      prompt = `বাংলায় ${topic} বিষয়ে একটি ${kind} তৈরি করো।

বাস্তবসম্মত, আকর্ষণীয় এবং পরিষ্কার ভাষা ব্যবহার করো।
প্রয়োজন অনুযায়ী Hashtag যোগ করো।
পোস্টে Business Name ও WhatsApp নম্বর প্রাসঙ্গিকভাবে ব্যবহার করো।

ব্যবসার তথ্য ও দাম:
${businessContext}

গুরুত্বপূর্ণ নিয়ম:
1. Not provided লেখা থাকলে সেই দাম উল্লেখ করবে না।
2. কোনো দাম নিজে থেকে বানাবে না।
3. ঠিকানা Not provided হলে ঠিকানা বানাবে না।
4. মিথ্যা অফার বা পরিষেবার নিশ্চয়তা দেবে না।
5. গ্রাহককে যোগাযোগ করতে বলবে।`;

    } else if (task === "seo") {
      if (!topic || topic.length > 300) {
        return jsonResponse(
          { error: "সঠিক SEO বিষয় লিখুন।" },
          400
        );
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
ঠিকানা না থাকলে ঠিকানা বানিয়ে লিখবে না।
দাম Not provided হলে দাম লিখবে না।
Google Ranking নিশ্চিত বলে দাবি করবে না।`;

    } else if (task === "reply") {
      if (!text || text.length > 2000) {
        return jsonResponse(
          { error: "সঠিক Comment লিখুন।" },
          400
        );
      }

      prompt = `নিচের গ্রাহকের Comment বুঝে বাংলায় সংক্ষিপ্ত,
ভদ্র ও উপযুক্ত উত্তর তৈরি করো।

ব্যবসার তথ্য:
${businessContext}

গ্রাহকের Comment:
${text}

কোনো দাম, বুকিং বা কাজ সম্পন্ন হওয়ার নিশ্চয়তা নিজে থেকে দেবে না।
দাম দেওয়া থাকলে সেটি ব্যবহার করতে পারো।
অভিযোগ বা বুকিং থাকলে মানব যাচাইয়ের কথা বলবে।`;

    } else {
      return jsonResponse(
        { error: "Invalid task." },
        400
      );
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
          contents: [
            {
              parts: [{ text: prompt }]
            }
          ],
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
        details:
          aiData.error?.message || "AI request failed."
      }, 502);
    }

    const answer = aiData.candidates?.[0]?.content?.parts
      ?.map(part => part.text || "")
      .join("\n")
      .trim();

    if (!answer) {
      return jsonResponse(
        { error: "AI থেকে উত্তর পাওয়া যায়নি।" },
        502
      );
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

    if (request.method === "OPTIONS") {
      if (request.headers.get("Origin") !== ALLOWED_ORIGIN) {
        return new Response(null, { status: 403 });
      }

      return new Response(null, {
        status: 204,
        headers: {
          ...corsHeaders,
          "Access-Control-Max-Age": "86400"
        }
      });
    }

    if (
      url.pathname === "/auth/google" &&
      request.method === "GET"
    ) {
      return startGoogleLogin(env);
    }

    if (
      url.pathname === "/auth/google/callback" &&
      request.method === "GET"
    ) {
      return googleCallback(request, env);
    }

    if (
      url.pathname === "/youtube/status" &&
      request.method === "GET"
    ) {
      return handleYouTubeStatus(request, env);
    }

    if (
      (url.pathname === "/" || url.pathname === "") &&
      request.method === "GET"
    ) {
      return jsonResponse({
        status: "ok",
        service: "AI Social Media Manager API",
        youtubeConnect: "/auth/google",
        youtubeStatus: "/youtube/status"
      });
    }

    if (url.pathname === "/" || url.pathname === "") {
      return handleAI(request, env);
    }

    return jsonResponse(
      { error: "Not Found" },
      404
    );
  }
};
