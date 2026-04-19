const axios = require('axios');

const searchOpenAlex = async (query, size = 50) => {
  try {
    const url = `https://api.openalex.org/works?search=${encodeURIComponent(query)}&per-page=${size}&sort=publication_date:desc`;
    const response = await axios.get(url);
    
    return response.data.results.map(work => ({
      id: `openalex-${work.id.split('/').pop()}`,
      title: work.display_name,
      abstract: work.abstract_inverted_index ? 'Abstract available (indexed)' : 'No abstract available',
      authors: work.authorships?.map(a => a.author.display_name).join(', ') || 'Unknown',
      year: work.publication_year,
      source: 'OpenAlex',
      url: work.doi || work.ids?.mag || '#',
      snippet: work.abstract_inverted_index ? 'Abstract indexed. View full details via URL.' : 'Summary not provided.'
    }));
  } catch (error) {
    console.error('OpenAlex Service Error:', error.message);
    return [];
  }
};

module.exports = { searchOpenAlex };
