const axios = require('axios');

const searchClinicalTrials = async (disease, query = '', size = 20) => {
  try {
    const fullQuery = disease + (query ? ` AND ${query}` : '');
    const url = `https://clinicaltrials.gov/api/v2/studies?query.cond=${encodeURIComponent(disease)}&query.term=${encodeURIComponent(query)}&pageSize=${size}&format=json`;
    const response = await axios.get(url);
    
    if (!response.data.studies) return [];

    return response.data.studies.map(study => {
      const info = study.protocolSection;
      return {
        id: `nct-${info.identificationModule.nctId}`,
        title: String(info.identificationModule.officialTitle || info.identificationModule.briefTitle || "Untitled Trial"),
        status: info.statusModule.overallStatus,
        eligibility: info.eligibilityModule?.eligibilityCriteria || 'Not specified',
        location: info.contactsLocationsModule?.locations?.[0]?.facility || 'Multiple Locations',
        contact: info.contactsLocationsModule?.centralContacts?.[0]?.email || 'N/A',
        source: 'ClinicalTrials.gov',
        url: `https://clinicaltrials.gov/study/${info.identificationModule.nctId}`
      };
    });
  } catch (error) {
    console.error('ClinicalTrials Service Error:', error.message);
    return [];
  }
};

module.exports = { searchClinicalTrials };
