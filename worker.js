
const ALLOWED_ORIGIN = "https://multifix43.github.io";

const corsHeaders = {
  "Access-Control-Allow-Origin": ALLOWED_ORIGIN,
  "Access-Control-Allow-Methods": "POST, OPTIONS",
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

export default {
  async fetch(request, env) {
    const origin = request.headers.get("Origin");

    if (origin !== ALLOWED_ORIGIN) {
      return jsonResponse({
        error: "এই Website অনুমোদিত নয়।"
      }, 403);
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
      return jsonResponse({
        error: "শুধুমাত্র POST request গ্রহণ করা হবে।"
      }, 405);
    }

    if (!env.GEMINI_API_KEY) {
      return jsonResponse({
        error: "Cloudflare-এ GEMINI_API_KEY Secret সেট করা নেই।"
      }, 500);
    }

    try {
      const data = await request.json();

      const task = data.task;
      const topic = String(data.topic || "").trim();
      const kind = String(data.kind || "").trim();
      const text = String(data.text || "").trim();

      let prompt = "";

      if (task === "content") {
        if (!topic || !kind || topic.length > 150) {
          return jsonResponse({
            error: "সঠিক বিষয় এবং Content Type দিন।"
          }, 400);
        }

        prompt =
          `বাংলায় ${topic} বিষয়ে একটি ${kind} তৈরি করো।

বাস্তবসম্মত, আকর্ষণীয় এবং পরিষ্কার ভাষা ব্যবহার করো।
প্রয়োজন অনুযায়ী প্রাসঙ্গিক Hashtag যোগ করো।
মিথ্যা অফার, দাম বা পরিষেবার নিশ্চয়তা বানিয়ে লিখবে না।`;
      }

      else if (task === "seo") {
        if (!topic || topic.length > 300) {
          return jsonResponse({
            error: "সঠিক SEO বিষয় লিখুন।"
          }, 400);
        }

        prompt =
          `${topic} বিষয়ে বাংলায় SEO তৈরি করো।

দাও:
1. SEO Title
2. Meta Description
3. Relevant Keywords
4. Hashtags

বাস্তবসম্মত তথ্য দেবে।
Google Ranking নিশ্চিত বলে দাবি করবে না।`;
      }

      else if (task === "reply") {
        if (!text || text.length > 2000) {
          return jsonResponse({
            error: "সঠিক Comment লিখুন।"
          }, 400);
        }

        prompt =
          `নিচের গ্রাহকের Comment বুঝে বাংলায় সংক্ষিপ্ত,
ভদ্র ও উপযুক্ত উত্তর তৈরি করো।

গ্রাহকের Comment:
${text}

কোনো দাম, বুকিং বা কাজ সম্পন্ন হওয়ার নিশ্চয়তা
নিজে থেকে দেবে না।
অভিযোগ বা বুকিং থাকলে মানব যাচাইয়ের কথা বলবে।`;
      }

      else {
        return jsonResponse({
          error: "Invalid task."
        }, 400);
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
                parts: [
                  { text: prompt }
                ]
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
          details: aiData.error?.message || "AI request failed."
        }, 502);
      }

      const answer = aiData.candidates?.[0]?.content?.parts
        ?.map(part => part.text || "")
        .join("\n")
        .trim();

      if (!answer) {
        return jsonResponse({
          error: "AI থেকে উত্তর পাওয়া যায়নি।"
        }, 502);
      }

      return jsonResponse({
        answer
      });

    } catch (error) {
      return jsonResponse({
        error: "Server Error",
        details: error.message || "Request failed."
      }, 500);
    }
  }
};
