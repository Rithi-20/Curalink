const axios = require('axios');
const xml2js = require('xml2js');

const parser = new xml2js.Parser({ explicitArray: false });

// ─── 1. PubMed ─────────────────────────────────────────────────────────────
const searchPubMed = async (query, retmax = 60) => {
  try {
    const searchUrl = `https://eutils.ncbi.nlm.nih.gov/entrez/eutils/esearch.fcgi?db=pubmed&term=${encodeURIComponent(query)}&retmax=${retmax}&sort=pub+date&retmode=json`;
    console.log('[PubMed] Searching:', query);

    let searchRes = await axios.get(searchUrl, { timeout: 15000 });
    let idList = searchRes.data.esearchresult.idlist;

    if (!idList || idList.length === 0) {
      const fallbackUrl = `https://eutils.ncbi.nlm.nih.gov/entrez/eutils/esearch.fcgi?db=pubmed&term=${encodeURIComponent(query.split(' ')[0])}&retmax=${retmax}&sort=pub+date&retmode=json`;
      searchRes = await axios.get(fallbackUrl, { timeout: 15000 });
      idList = searchRes.data.esearchresult.idlist;
    }

    if (!idList || idList.length === 0) return [];

    const fetchUrl = `https://eutils.ncbi.nlm.nih.gov/entrez/eutils/efetch.fcgi?db=pubmed&id=${idList.join(',')}&retmode=xml`;
    const fetchRes = await axios.get(fetchUrl, { timeout: 25000 });

    const result = await parser.parseStringPromise(fetchRes.data);
    const articles = result.PubmedArticleSet?.PubmedArticle;
    if (!articles) return [];

    return (Array.isArray(articles) ? articles : [articles]).map(art => {
      try {
        const bib = art.MedlineCitation.Article;
        const title = typeof bib.ArticleTitle === 'string' ? bib.ArticleTitle : (bib.ArticleTitle?._ || 'Untitled');
        const abstract = bib.Abstract?.AbstractText;
        const abstractText = typeof abstract === 'string' ? abstract : (abstract?._ || 'No abstract available');
        const year = bib.Journal?.JournalIssue?.PubDate?.Year || bib.Journal?.JournalIssue?.PubDate?.MedlineDate || 'N/A';
        const authors = Array.isArray(bib.AuthorList?.Author)
          ? bib.AuthorList.Author.slice(0, 4).map(a => `${a.LastName || ''} ${a.Initials || ''}`).join(', ')
          : (bib.AuthorList?.Author ? `${bib.AuthorList.Author.LastName || ''} ${bib.AuthorList.Author.Initials || ''}` : 'Unknown');
        const pmid = art.MedlineCitation.PMID?._ || art.MedlineCitation.PMID;
        const yearNum = parseInt(year) || 0;

        return {
          id: `pmid-${pmid}`,
          title,
          abstract: abstractText,
          authors,
          year,
          yearNum,
          source: 'PubMed',
          url: `https://pubmed.ncbi.nlm.nih.gov/${pmid}/`,
          snippet: abstractText.substring(0, 400) + (abstractText.length > 400 ? '...' : ''),
          hasAbstract: abstractText !== 'No abstract available'
        };
      } catch { return null; }
    }).filter(Boolean);
  } catch (error) {
    console.error('[PubMed] Error:', error.message);
    return [];
  }
};

// ─── 2. OpenAlex ─────────────────────────────────────────────────────────────
const searchOpenAlex = async (query, perPage = 50) => {
  try {
    console.log('[OpenAlex] Searching:', query);
    const url = `https://api.openalex.org/works?search=${encodeURIComponent(query)}&per-page=${perPage}&sort=relevance_score:desc&filter=from_publication_date:2018-01-01`;
    const res = await axios.get(url, {
      timeout: 15000,
      headers: { 'User-Agent': 'CuraLink/1.0 (research assistant; mailto:curalink@research.ai)' }
    });

    const works = res.data?.results || [];
    return works.map(work => {
      const year = work.publication_year || 'N/A';
      const authors = (work.authorships || []).slice(0, 4)
        .map(a => a.author?.display_name || 'Unknown').join(', ');
      const abstract = work.abstract || work.abstract_inverted_index
        ? reconstructAbstract(work.abstract_inverted_index)
        : 'No abstract available';

      return {
        id: work.id,
        title: work.title || 'Untitled',
        abstract,
        authors,
        year: String(year),
        yearNum: parseInt(year) || 0,
        source: 'OpenAlex',
        url: work.primary_location?.landing_page_url || work.id,
        snippet: abstract.substring(0, 400) + (abstract.length > 400 ? '...' : ''),
        hasAbstract: abstract !== 'No abstract available',
        citationCount: work.cited_by_count || 0
      };
    }).filter(w => w.title !== 'Untitled');
  } catch (error) {
    console.error('[OpenAlex] Error:', error.message);
    return [];
  }
};

// Helper: Reconstruct abstract from OpenAlex inverted index format
const reconstructAbstract = (invertedIndex) => {
  if (!invertedIndex) return 'No abstract available';
  try {
    const wordMap = {};
    for (const [word, positions] of Object.entries(invertedIndex)) {
      positions.forEach(pos => { wordMap[pos] = word; });
    }
    return Object.keys(wordMap).sort((a, b) => a - b).map(k => wordMap[k]).join(' ');
  } catch { return 'No abstract available'; }
};

// ─── 3. ClinicalTrials.gov v2 ────────────────────────────────────────────────
const searchTrials = async (disease, location) => {
  try {
    console.log('[ClinicalTrials v2] Searching:', disease, location);
    let url = `https://clinicaltrials.gov/api/v2/studies?query.cond=${encodeURIComponent(disease)}&filter.overallStatus=RECRUITING,ACTIVE_NOT_RECRUITING,COMPLETED&pageSize=20&format=json`;
    if (location) url += `&query.locn=${encodeURIComponent(location)}`;

    const res = await axios.get(url, { timeout: 15000 });
    const studies = res.data?.studies || [];

    return studies.map(s => {
      const proto = s.protocolSection;
      const id = proto?.identificationModule;
      const status = proto?.statusModule;
      const design = proto?.designModule;
      const eligibility = proto?.eligibilityModule;
      const contacts = proto?.contactsLocationsModule?.centralContacts?.[0];
      const locations = proto?.contactsLocationsModule?.locations || [];
      const locationStr = locations.slice(0, 2).map(l => `${l.city || ''}, ${l.country || ''}`).join(' | ') || location || 'N/A';

      return {
        id: id?.nctId || 'N/A',
        title: id?.officialTitle || id?.briefTitle || 'Untitled Trial',
        source: 'ClinicalTrials.gov',
        status: status?.overallStatus || 'Unknown',
        phase: design?.phases?.join(', ') || 'N/A',
        eligibilityCriteria: eligibility?.eligibilityCriteria?.substring(0, 300) + '...' || 'See trial page',
        contactName: contacts?.name || 'N/A',
        contactEmail: contacts?.email || 'N/A',
        location: locationStr,
        url: `https://clinicaltrials.gov/study/${id?.nctId}`
      };
    });
  } catch (error) {
    console.error('[ClinicalTrials v2] Error:', error.message);
    return [];
  }
};

// ─── 4. Ranking Pipeline ──────────────────────────────────────────────────────
// Scores papers within a SINGLE source (fair comparison within same source)
const scorePublication = (pub) => {
  const currentYear = new Date().getFullYear();
  let score = 0;
  // Recency score (max 40 pts)
  const age = currentYear - (pub.yearNum || 2015);
  score += Math.max(0, 40 - age * 5);
  // Has abstract (20 pts)
  if (pub.hasAbstract) score += 20;
  // Citation count for OpenAlex (max 30 pts — only applies within OpenAlex ranking)
  if (pub.citationCount) score += Math.min(30, Math.log(pub.citationCount + 1) * 5);
  return score;
};

// Deduplicate by title prefix within a list
const deduplicate = (list) => {
  const seen = new Set();
  return list.filter(pub => {
    const key = pub.title.substring(0, 50).toLowerCase();
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  });
};

// Returns top N from a single source, ranked by score
const rankFromSource = (publications, topN) => {
  return deduplicate(publications)
    .map(pub => ({ ...pub, relevanceScore: scorePublication(pub) }))
    .sort((a, b) => b.relevanceScore - a.relevanceScore)
    .slice(0, topN);
};

// ─── 5. Combined Search (used by research.js) ─────────────────────────────────
const searchPapers = async (query) => {
  // Fetch broad pool from BOTH sources in parallel
  const [pubmedResults, openAlexResults] = await Promise.all([
    searchPubMed(query, 60).catch(() => []),
    searchOpenAlex(query, 50).catch(() => [])
  ]);

  console.log(`[Search] PubMed: ${pubmedResults.length}, OpenAlex: ${openAlexResults.length}`);

  // Guarantee diversity: top 4 from each source, ranked independently
  const topPubMed = rankFromSource(pubmedResults, 4);
  const topOpenAlex = rankFromSource(openAlexResults, 4);

  // Merge: alternate sources for balanced display [PM, OA, PM, OA...]
  const merged = [];
  const maxLen = Math.max(topPubMed.length, topOpenAlex.length);
  for (let i = 0; i < maxLen; i++) {
    if (topPubMed[i]) merged.push(topPubMed[i]);
    if (topOpenAlex[i]) merged.push(topOpenAlex[i]);
  }

  console.log(`[Search] Final: ${merged.length} publications (PubMed: ${topPubMed.length}, OpenAlex: ${topOpenAlex.length})`);
  return merged;
};

module.exports = { searchPubMed, searchOpenAlex, searchPapers, searchTrials, rankFromSource };
