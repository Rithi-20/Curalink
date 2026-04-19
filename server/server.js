const express = require('express');
const cors = require('cors');
const dotenv = require('dotenv');
const mongoose = require('mongoose');

dotenv.config();

const app = express();
const PORT = process.env.PORT || 8080;

// Middleware
app.use(cors({
  origin: true, // Auto-allows any Vercel/localhost origin dynamically, no string matching errors!
  methods: ['GET', 'POST', 'PUT', 'DELETE', 'OPTIONS'],
  credentials: true
}));
app.use(express.json({ limit: '10mb' }));

// Deep Request Logger
app.use((req, res, next) => {
  console.log(`📡 Incoming: ${req.method} ${req.url}`);
  next();
});

// Routes Placeholder
app.get('/', (req, res) => {
  res.send('Curalink API is running...');
});

// Import Routes
const researchRoutes = require('./routes/research');
const authRoutes = require('./routes/auth');

app.use('/api/research', researchRoutes);
app.use('/api/auth', authRoutes);

// Database Connection (Optional if not saving data yet, but good for hackathon)
if (process.env.MONGO_URI) {
  mongoose.connect(process.env.MONGO_URI)
    .then(() => console.log('MongoDB Connected'))
    .catch(err => console.log('MongoDB Connection Error:', err));
}

app.listen(PORT, () => {
  console.log(`Server running on port ${PORT}`);
});
