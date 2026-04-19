const express = require('express');
const router = express.Router();
const Physician = require('../models/Physician');

// REGISTER a new doctor
router.post('/register', async (req, res) => {
  const { physicianId, pin } = req.body;
  try {
    const existing = await Physician.findOne({ physicianId });
    if (existing) return res.status(400).json({ error: 'Physician ID already exists' });

    const physician = new Physician({ physicianId, pin });
    await physician.save();
    res.json({ message: 'Registration successful' });
  } catch (err) {
    res.status(500).json({ error: 'Server error during registration' });
  }
});

// LOGIN doctor
router.post('/login', async (req, res) => {
  const { physicianId, pin } = req.body;
  try {
    const physician = await Physician.findOne({ physicianId, pin });
    if (!physician) return res.status(401).json({ error: 'Invalid ID or PIN' });

    res.json({ physicianId: physician.physicianId, message: 'Login successful' });
  } catch (err) {
    res.status(500).json({ error: 'Server error during login' });
  }
});

module.exports = router;
