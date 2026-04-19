# 🏥 Curalink: AI-Powered Medical Research Hub

Curalink is a state-of-the-art medical research assistant built for the **AI Medical Research Assistant Hackathon**. It leverages the MERN stack and a custom open-source LLM pipeline to provide deep, personalized, and source-backed insights into complex medical conditions.

## 🚀 Key Features

*   **Intelligent Query Expansion:** Uses LLM reasoning to expand patient context (disease, intent, location) into optimized medical search terms.
*   **Deep Multi-Source Retrieval:** Fetches and ranks data from **PubMed**, **OpenAlex**, and **ClinicalTrials.gov** concurrently.
*   **Custom RAG Pipeline:** Employs an open-source LLM (Llama 3/Mistral via Hugging Face) to reason over hundreds of retrieved documents.
*   **Context-Aware Dialog:** Maintains conversation history to handle follow-up queries with precision.
*   **Clinical UI/UX:** A premium, "Hospital-Grade" interface with real-time research sidebar and interactive cards.
*   **Source Attribution:** Every insight is backed by verified links and snippets from peer-reviewed journals.

## 🛠️ Technology Stack

*   **Frontend:** React (Vite) + Lucide + Framer Motion
*   **Backend:** Node.js + Express
*   **LLM:** Llama 3 / Mistral (via Hugging Face Inference API)
*   **Data Sources:** PubMed (NCBI), OpenAlex API, ClinicalTrials.gov V2

## 📦 Installation & Setup

### 1. Backend Setup
1. Navigate to the `server` directory: `cd server`
2. Install dependencies: `npm install`
3. Create a `.env` file and add your Hugging Face API Token:
   ```env
   PORT=5000
   HF_API_KEY=your_hf_token_here
   MONGO_URI=your_mongo_url (optional)
   ```
4. Start the server: `npm run dev` (or `node server.js`)

### 2. Frontend Setup
1. Navigate to the `client` directory: `cd client`
2. Install dependencies: `npm install`
3. Start the development server: `npm run dev`

## 🧠 Reasoning Pipeline
Curalink doesn't just "search". It follows a **Depth-First Retrieval** strategy:
1. **Understand:** The LLM parses user intent.
2. **Expand:** The query is expanded using medical terminology.
3. **Fetch:** ~100 results are pulled from 3 databases.
4. **Rank:** Results are ranked by year, source credibility, and relevance.
5. **Synthesize:** The top results are fed into the LLM context to generate the structured response.
