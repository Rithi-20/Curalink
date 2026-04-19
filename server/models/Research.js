const mongoose = require('mongoose');

const ResearchSchema = new mongoose.Schema({
  physicianId: { type: String, required: true, index: true },
  patientName: { type: String, default: 'Anonymous' },
  disease: { type: String, required: true },
  location: { type: String },
  initialQuery: { type: String },
  summary: { type: String },
  chatHistory: [{
    role: { type: String, enum: ['user', 'bot'] },
    content: { type: String },
    timestamp: { type: Date, default: Date.now }
  }],
  // Full publication data including all hackathon-required fields
  publications: [{
    title: String,
    abstract: String,      // Abstract / Summary
    authors: String,       // Authors
    year: String,          // Publication Year
    source: String,        // PubMed / OpenAlex
    url: String,           // URL
    snippet: String        // Supporting snippet for source attribution
  }],
  // Full clinical trial data including all hackathon-required fields
  trials: [{
    title: String,
    status: String,              // Recruiting Status
    eligibilityCriteria: String, // Eligibility Criteria
    location: String,            // Location
    contactName: String,         // Contact Information - Name
    contactEmail: String,        // Contact Information - Email
    phase: String,
    url: String
  }],
  timestamp: { type: Date, default: Date.now }
});

module.exports = mongoose.model('Research', ResearchSchema);
