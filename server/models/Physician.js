const mongoose = require('mongoose');

const PhysicianSchema = new mongoose.Schema({
  physicianId: { type: String, required: true, unique: true },
  pin: { type: String, required: true },
  name: { type: String },
  createdAt: { type: Date, default: Date.now }
});

module.exports = mongoose.model('Physician', PhysicianSchema);
