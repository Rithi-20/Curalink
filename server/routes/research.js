const express = require('express');
const router = express.Router();
const Research = require('../models/Research');
const { searchPapers, searchTrials } = require('../services/pubmedService');
const { expandQuery, reasonOverResults } = require('../services/llmService');

// Safe wrapper — never throws
const safeCall = async (fn, fallback) => {
  try { return await fn(); } catch (e) { console.error('safeCall error:', e.message); return fallback; }
};

// POST /api/research/search
router.post('/search', async (req, res) => {
  const { physicianId, researchId, name, disease, query, location, history = [], isInitial = false } = req.body;

  try {
    if (!disease || !query) {
      return res.status(400).json({ error: 'Disease and query are required.' });
    }

    let publications = [];
    let trials = [];
    let expandedQuery = `${disease} ${query}`;
    let summary = '';

    if (researchId) {
      // ── FOLLOW-UP / UPDATE: load existing thread ──
      const research = await Research.findById(researchId);
      if (!research) return res.status(404).json({ error: 'Research thread not found.' });

      // KEY FIX: re-fetch if wizard submitted (isInitial=true) OR disease name changed
      const diseaseChanged = isInitial || (disease && disease.toLowerCase().trim() !== (research.disease || '').toLowerCase().trim());
      console.log(`[Update] isInitial=${isInitial}, diseaseChanged=${diseaseChanged}, old="${research.disease}", new="${disease}"`);


      if (diseaseChanged) {
        // Disease updated → fetch fresh publications & trials for new disease
        console.log(`[Disease Change] "${research.disease}" → "${disease}" — re-fetching evidence`);
        expandedQuery = await safeCall(
          () => expandQuery({ disease, query, location }),
          `${disease} ${query}`
        );

        [publications, trials] = await Promise.all([
          safeCall(() => searchPapers(expandedQuery), []),
          safeCall(() => searchTrials(disease, location || research.location), [])
        ]);

        // Update the thread's evidence with new disease data
        research.publications = publications.slice(0, 8).map(p => ({
          title: p.title || 'Untitled',
          abstract: p.abstract || 'No abstract available',
          authors: p.authors || 'Unknown',
          year: p.year || 'N/A',
          source: p.source || 'PubMed',
          url: p.url || '',
          snippet: p.snippet || ''
        }));
        research.trials = trials.slice(0, 8).map(t => ({
          title: t.title || 'Untitled',
          status: t.status || 'Unknown',
          eligibilityCriteria: t.eligibilityCriteria || 'See trial page',
          location: t.location || location || research.location || 'N/A',
          contactName: t.contactName || 'N/A',
          contactEmail: t.contactEmail || 'N/A',
          phase: t.phase || 'N/A',
          url: t.url || ''
        }));
      } else {
        // Same disease → use stored evidence for follow-up
        publications = research.publications;
        trials = research.trials;
      }

      // Build rich evidence context for LLM
      const evidenceForLLM = [
        ...research.publications.map(p => ({
          title: p.title,
          source: p.source || 'PubMed',
          snippet: p.snippet || p.abstract || ''
        })),
        ...research.trials.map(t => ({
          title: t.title,
          source: 'ClinicalTrials.gov',
          snippet: `Status: ${t.status}. ${t.eligibilityCriteria || ''}`
        }))
      ];

      // Pass last 4 chat messages as conversation context
      const chatContext = (research.chatHistory || [])
        .slice(-4)
        .map(m => `${m.role === 'user' ? 'Researcher' : 'CuraLink'}: ${m.content}`)
        .join('\n');

      const contextualQuery = chatContext
        ? `Previous conversation:\n${chatContext}\n\nNew question: ${query}`
        : query;

      summary = await safeCall(
        () => reasonOverResults({ disease, query: contextualQuery }, evidenceForLLM),
        `Based on the research for ${disease}: ${query} — Please review the publications in the sidebar for detailed evidence.`
      );

      const newMessages = [
        { role: 'user', content: query },
        { role: 'bot', content: summary }
      ];

      if (name) research.patientName = name;
      if (disease) research.disease = disease;
      if (location !== undefined) research.location = location;

      research.chatHistory.push(...newMessages);
      research.summary = summary;

      const savedResearch = await research.save();
      return res.json({
        researchId: savedResearch._id,
        expandedQuery,
        summary,
        publications: savedResearch.publications,
        trials: savedResearch.trials
      });

    } else {
      // Create new thread: Fetch new data
      expandedQuery = await safeCall(
        () => expandQuery({ disease, query, location }),
        `${disease} ${query}`
      );

      [publications, trials] = await Promise.all([
        safeCall(() => searchPapers(expandedQuery), []),
        safeCall(() => searchTrials(disease, location), [])
      ]);

      const combinedResults = [...publications.slice(0, 8), ...trials.slice(0, 3)];
      summary = await safeCall(
        () => reasonOverResults({ disease, query }, combinedResults),
        `Clinical summary for ${disease}: Based on current literature, ${query} is an active area of research.`
      );

      const newResearch = new Research({
        physicianId: physicianId || 'Guest',
        patientName: name || 'Anonymous',
        disease,
        location: location || '',
        initialQuery: query,
        summary,
        chatHistory: [
          { role: 'user', content: query },
          { role: 'bot', content: summary }
        ],
        publications: publications.slice(0, 8).map(p => ({
          title: p.title || 'Untitled',
          abstract: p.abstract || 'No abstract available',
          authors: p.authors || 'Unknown',
          year: p.year || 'N/A',
          source: p.source || 'PubMed',
          url: p.url || '',
          snippet: p.snippet || ''
        })),
        trials: trials.slice(0, 8).map(t => ({
          title: t.title || 'Untitled',
          status: t.status || 'Unknown',
          eligibilityCriteria: t.eligibilityCriteria || 'See trial page',
          location: t.location || location || 'N/A',
          contactName: t.contactName || 'N/A',
          contactEmail: t.contactEmail || 'N/A',
          phase: t.phase || 'N/A',
          url: t.url || ''
        }))
      });
      const savedResearch = await newResearch.save();
      return res.json({
        researchId: savedResearch._id,
        expandedQuery,
        summary,
        publications: savedResearch.publications,
        trials: savedResearch.trials
      });
    }
  } catch (error) {
    console.error('Research Route Error:', error);
    return res.status(500).json({ error: error.message || 'Internal server error' });
  }
});

// GET /api/research/history/:physicianId
router.get('/history/:physicianId', async (req, res) => {
  try {
    const history = await Research.find({ physicianId: req.params.physicianId })
      .select('patientName disease location initialQuery timestamp')
      .sort({ timestamp: -1 });
    return res.json(history);
  } catch (err) {
    console.error('History fetch error:', err.message);
    return res.status(500).json({ error: 'Failed to fetch history' });
  }
});

// GET /api/research/thread/:id
router.get('/thread/:id', async (req, res) => {
  try {
    const thread = await Research.findById(req.params.id);
    if (!thread) return res.status(404).json({ error: 'Thread not found' });
    return res.json(thread);
  } catch (err) {
    console.error('Thread fetch error:', err.message);
    return res.status(500).json({ error: 'Failed to fetch thread' });
  }
});

module.exports = router;
