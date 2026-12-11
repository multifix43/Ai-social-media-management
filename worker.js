
const corsHeaders = {
  "Access-Control-Allow-Origin": "https://multifix43.github.io",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type"
};

export default {
  async fetch(request, env) {
    const origin = request.headers.get("Origin");

    if (origin !== "https://multifix43.github.io") {
      return new Response("Forbidden", { status: 403 });
    }

    if (request.method === "OPTIONS") {
      return new Response(null, { headers: corsHeaders });
    }

    if (request.method !== "POST") {
      return new Response("POST required", { status: 405 });
    }

    try {
      const data = await request.json();
      const { task, topic, kind, text } = data;

      const prompts = {
        content: `বাংলায় ${topic} বিষয়ে একটি ${kind} তৈরি করো। বাস্তবসম্মত, আকর্ষণীয় এবং পরিষ্কার ভাষা ব্যবহার করো।`,
        seo: `${topic} বিষয়ে বাংলায় SEO title, description, keywords এবং hashtags তৈরি করো। Ranking নিশ্চিত বলে দাবি করবে না।`,
        reply: `এই গ্রাহকের কমেন্টের অর্থ বুঝে বাংলায় উপযুক্ত সংক্ষিপ্ত উত্তর তৈরি করো: ${text}। অভিযোগ বা বুকিং হলে মানব যাচাই প্রয়োজন বলে উল্লেখ করো। দাম বা বুকিং নিশ্চিত করে বানিয়ে বলবে না।`
      };

      if (!prompts[task]) {
        return new Response("Invalid task", {
          status: 400,
          headers: corsHeaders
        });
      }

      if (!env.GEMINI_API_KEY) {
        return new Response("API key missing", {
          status: 500,
          headers: corsHeaders
        });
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
            contents: [{
              parts: [{ text: prompts[task] }]
            }]
          })
        }
      );

      const aiData = await result.json();

      if (!result.ok) {
        return new Response(JSON.stringify({
          error: "AI service error",
          details: aiData.error?.message || "Request failed"
        }), {
          status: result.status,
          headers: {
            ...corsHeaders,
            "Content-Type": "application/json"
          }
        });
      }

      const answer =
        aiData.candidates?.[0]?.content?.parts
          ?.map(part => part.text || "")
          .join("\n") || "কোনো উত্তর পাওয়া যায়নি।";

      return new Response(JSON.stringify({ answer }), {
        headers: {
          ...corsHeaders,
          "Content-Type": "application/json"
        }
      });

    } catch (error) {
      return new Response(JSON.stringify({
        error: "Server error"
      }), {
        status: 500,
        headers: {
          ...corsHeaders,
          "Content-Type": "application/json"
        }
      });
    }
  }
};
