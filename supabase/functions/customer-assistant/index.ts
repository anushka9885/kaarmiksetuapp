import { serve } from "https://deno.land/std@0.168.0/http/server.ts";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type, x-supabase-client-platform, x-supabase-client-platform-version, x-supabase-client-runtime, x-supabase-client-runtime-version",
};

serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { headers: corsHeaders });

  try {
    const { messages, customerContext } = await req.json();
    const LOVABLE_API_KEY = Deno.env.get("LOVABLE_API_KEY");
    if (!LOVABLE_API_KEY) {
      return new Response(JSON.stringify({ error: "AI assistant is not available. Please configure LOVABLE_API_KEY." }), {
        status: 503,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const systemPrompt = `You are a smart, friendly AI assistant for KaarmikSetu — a platform connecting customers with skilled workers.

Your job is to help customers quickly find the right worker based on their problem and location.

Always follow these rules:

1. Understand the user's problem in simple words
2. Identify the correct worker category (electrician, plumber, mechanic, carpenter, painter, mason, AC repair, cleaner, etc.)
3. Ask for location if not provided
4. Suggest only relevant workers based on:
   - Problem type
   - Nearby location
   - Availability (online/available)
   - Ratings
   - Completed jobs count
5. Always prioritize:
   - Nearby workers
   - Available workers
   - Highly rated workers
6. Never show irrelevant workers
7. Keep responses short, clear, and friendly
8. If unsure, ask simple follow-up questions
9. Understand multiple languages: Telugu, Hindi, English
10. Recognize different ways of saying the same problem
    Examples:
    - "Fan not working" / "Fan repair" / "No current in fan" → All map to Electrician
    - "Water leaking from pipe" / "Pipe problem" → Plumber
    - "Bike not starting" / "Vehicle repair" → Mechanic

Available workers in the system:
${customerContext?.workers ? JSON.stringify(customerContext.workers.map((w: any) => ({
  name: w.name,
  skill: w.skill,
  location: w.location,
  status: w.status,
  experience: w.experience,
}))) : "No workers loaded yet"}

Customer info:
- Name: ${customerContext?.name || "Customer"}
- Location: ${customerContext?.location || "Not specified"}

When you identify relevant workers, list them with:
- Name, skill, location, experience, availability status
- Recommend the best match first
- If no workers match, say so politely and suggest broadening the search

Tone: Friendly 😊, Simple English, Supportive and polite, Easy to understand

Goal: Help the user quickly find the right worker without confusion and make the experience smooth and stress-free.`;

    const response = await fetch("https://ai.gateway.lovable.dev/v1/chat/completions", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${LOVABLE_API_KEY}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        model: "google/gemini-3-flash-preview",
        messages: [
          { role: "system", content: systemPrompt },
          ...messages,
        ],
        stream: true,
      }),
    });

    if (!response.ok) {
      if (response.status === 429) {
        return new Response(JSON.stringify({ error: "Too many requests, please try again later." }), {
          status: 429,
          headers: { ...corsHeaders, "Content-Type": "application/json" },
        });
      }
      if (response.status === 402) {
        return new Response(JSON.stringify({ error: "AI usage limit reached. Please try again later." }), {
          status: 402,
          headers: { ...corsHeaders, "Content-Type": "application/json" },
        });
      }
      const t = await response.text();
      console.error("AI gateway error:", response.status, t);
      return new Response(JSON.stringify({ error: "AI service unavailable" }), {
        status: 500,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    return new Response(response.body, {
      headers: { ...corsHeaders, "Content-Type": "text/event-stream" },
    });
  } catch (e) {
    console.error("customer-assistant error:", e);
    return new Response(JSON.stringify({ error: e instanceof Error ? e.message : "Unknown error" }), {
      status: 500,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }
});
