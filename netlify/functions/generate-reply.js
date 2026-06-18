// This function runs on Netlify's servers, NOT in the user's browser.
// The GROQ_API_KEY below comes from an environment variable set in the
// Netlify dashboard — it never appears in any file the browser can read.

export default async (req) => {
  if (req.method !== "POST") {
    return new Response(JSON.stringify({ error: "Method not allowed" }), {
      status: 405,
      headers: { "Content-Type": "application/json" }
    });
  }

  try {
    const { email, tone, length } = await req.json();

    if (!email || typeof email !== "string" || !email.trim()) {
      return new Response(JSON.stringify({ error: "Email content is required." }), {
        status: 400,
        headers: { "Content-Type": "application/json" }
      });
    }

    // Basic guardrails: cap input size and validate the dropdown values
    // so the function can't be abused to send huge or malformed prompts.
    const MAX_EMAIL_LENGTH = 6000;
    const ALLOWED_TONES = [
      "Professional", "Friendly", "Formal", "Customer Support",
      "Sales-Oriented", "Executive", "Polite", "Enthusiastic"
    ];
    const ALLOWED_LENGTHS = ["Short", "Medium", "Long"];

    const safeTone = ALLOWED_TONES.includes(tone) ? tone : "Professional";
    const safeLength = ALLOWED_LENGTHS.includes(length) ? length : "Medium";
    const safeEmail = email.trim().slice(0, MAX_EMAIL_LENGTH);

    const lengthGuide = {
      Short: "2-3 sentences, very concise",
      Medium: "a short paragraph or two, balanced detail",
      Long: "a thorough, detailed reply covering all points"
    };

    const prompt = `You are a professional email assistant. Write a reply to the email below.

Tone to use: ${safeTone}
Length: ${lengthGuide[safeLength]}

Rules:
- Write only the email reply body, no subject line, no explanation, no markdown formatting.
- Address the sender's questions or requests directly.
- Keep it natural and human, not robotic.
- Do not include a greeting placeholder like [Name] unless the original email signs off with a name.

Original email:
"""
${safeEmail}
"""

Write the reply now:`;

    const groqRes = await fetch("https://api.groq.com/openai/v1/chat/completions", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "Authorization": `Bearer ${process.env.GROQ_API_KEY}`
      },
      body: JSON.stringify({
        model: "llama-3.3-70b-versatile",
        messages: [{ role: "user", content: prompt }],
        temperature: 0.7
      })
    });

    const data = await groqRes.json();

    if (!groqRes.ok) {
      const apiMsg = data?.error?.message || "Groq API request failed.";
      return new Response(JSON.stringify({ error: apiMsg }), {
        status: groqRes.status,
        headers: { "Content-Type": "application/json" }
      });
    }

    const replyText = data?.choices?.[0]?.message?.content;

    if (!replyText) {
      return new Response(JSON.stringify({ error: "Groq returned an empty response." }), {
        status: 502,
        headers: { "Content-Type": "application/json" }
      });
    }

    return new Response(JSON.stringify({ reply: replyText.trim() }), {
      status: 200,
      headers: { "Content-Type": "application/json" }
    });

  } catch (err) {
    console.error("generate-reply function error:", err);
    return new Response(JSON.stringify({ error: "Server error. Please try again." }), {
      status: 500,
      headers: { "Content-Type": "application/json" }
    });
  }
};
