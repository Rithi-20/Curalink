const { HfInference } = require('@huggingface/inference');
const dotenv = require('dotenv');
dotenv.config();

const hf = new HfInference(process.env.HF_API_KEY);

const expandQuery = async (userContext) => {
  const { disease, query, location } = userContext;
  try {
    const response = await hf.chatCompletion({
      model: 'meta-llama/Llama-3.1-8B-Instruct',
      messages: [
        { role: 'user', content: `Generate a 2-word medical search query for: ${disease} ${query}. Return ONLY the query.` }
      ],
      max_tokens: 15,
      temperature: 0.1
    });
    return response.choices[0].message.content.trim().replace(/^\"|\"$/g, '');
  } catch (error) {
    console.error('Query Expansion Error:', error.message);
    return `${query} ${disease}`;
  }
};

const reasonOverResults = async (userContext, results) => {
  const { disease, query } = userContext;

  // Fix: always guard against undefined source/title
  const contextText = results
    .filter(r => r && r.title)
    .map((r, i) => `[${r.source || 'Research'}] ${r.title}${r.snippet ? ': ' + r.snippet.substring(0, 150) : ''}`)
    .join('\n');

  const prompt = contextText.length > 0
    ? `Patient context: ${disease}\nResearcher question: ${query}\n\nEvidence:\n${contextText}`
    : `Patient context: ${disease}\nResearcher question: ${query}\n\nNo specific evidence retrieved. Answer based on general medical knowledge.`;

  try {
    const response = await hf.chatCompletion({
      model: 'meta-llama/Llama-3.1-8B-Instruct',
      messages: [
        {
          role: 'system',
          content: `You are CuraLink, an AI medical research assistant. Answer the researcher's question using the provided evidence.
Rules:
- Give 3 concise bullet points maximum
- Cite sources using the EXACT paper title from the evidence list in square brackets, e.g. [Atrial fibrillation: epidemiology, screening and digital health]
- Use plain text only, no ** bold or markdown
- If no matching evidence exists, say so honestly
- Keep each bullet under 2 sentences
- Always end your response with: "→ Full source details available in the Publications and Clinical Trials tabs in the sidebar."`
        },
        {
          role: 'user',
          content: prompt
        }
      ],
      max_tokens: 350,
      temperature: 0.2
    });

    return response.choices[0].message.content.trim();
  } catch (error) {
    console.error('LLM Reasoning Error:', error.message);
    return `Based on current research for ${disease}: ${query} is an active area of clinical investigation. Please review the publications in the sidebar for detailed source-backed findings.`;
  }
};

module.exports = { expandQuery, reasonOverResults };
