const express = require('express');
const mongoose = require('mongoose');
const cors = require('cors');
const axios = require('axios');
const nodemailer = require('nodemailer');
require('dotenv').config();

const app = express();
app.use(cors());
app.use(express.json());

// Secrets ab sirf environment variables se aayenge (Render -> Environment)
const MONGO_URI = process.env.MONGO_URI;
if (!MONGO_URI) {
  console.log("ERROR: MONGO_URI environment variable set nahi hai");
}

mongoose.connect(MONGO_URI, { serverSelectionTimeoutMS: 30000, bufferCommands: false })
  .then(() => console.log("MongoDB Connected Successfully!"))
  .catch(err => console.log("MongoDB Connection Error: ", err));

// --- MODELS ---
const questionSchema = new mongoose.Schema({ question: String, options: [String], correct: String, category: { type: String, default: 'General' }, language: { type: String, default: 'English' } });
const Question = mongoose.model('Question', questionSchema);

const settingsSchema = new mongoose.Schema({
  numberOfWinners: { type: Number, default: 3 },
  prizeDistribution: { type: [Number], default: [250, 220, 220] }
});
const Settings = mongoose.model('Settings', settingsSchema);

const scoreSchema = new mongoose.Schema({ playerName: { type: String, default: 'Guest' }, score: Number, totalQuestions: Number, isPaid: { type: Boolean, default: false }, prizeCode: { type: String, default: '' }, date: { type: Date, default: Date.now } });
const Score = mongoose.model('Score', scoreSchema);

const categorySchema = new mongoose.Schema({ name: { type: String, required: true, unique: true } });
const Category = mongoose.model('Category', categorySchema);

const contestSchema = new mongoose.Schema({ title: { type: String, required: true }, startTime: { type: String, required: true }, duration: { type: Number, default: 10 }, status: { type: String, default: 'Upcoming' }, createdAt: { type: Date, default: Date.now } });
const Contest = mongoose.model('Contest', contestSchema);

// "identifier" field me email ya identifier dono save hota hai
const otpSchema = new mongoose.Schema({ identifier: String, otp: String, createdAt: { type: Date, default: Date.now, expires: 300 } });
const Otp = mongoose.model('Otp', otpSchema);

const transporter = nodemailer.createTransport({
  service: 'gmail',
  auth: {
    user: process.env.EMAIL_USER,
    pass: process.env.EMAIL_PASS
  }
});

// --- ROUTES ---
app.get('/', (req, res) => res.send("Quiz Royale Backend is Live!"));

app.post('/api/auth/send-otp', async (req, res) => {
  try {
    // App email bhejta hai ({ email }), purana tarika identifier ({ identifier })
    const identifier = req.body.email || req.body.identifier;
    if (!identifier) {
      return res.status(400).json({ success: false, message: "Email or identifier required" });
    }

    const otp = Math.floor(100000 + Math.random() * 900000).toString();

    await Otp.deleteMany({ identifier: identifier });
    await Otp.create({ identifier: identifier, otp });

    // EMAIL
    if (identifier.includes('@')) {
      if (!process.env.EMAIL_USER || !process.env.EMAIL_PASS) {
        console.log("EMAIL_USER ya EMAIL_PASS environment variable set nahi hai");
        return res.status(500).json({ success: false, message: "Email service not configured" });
      }

      const mailOptions = {
        from: process.env.EMAIL_USER,
        to: identifier,
        subject: 'Quiz Royale - OTP Verification',
        text: `Your OTP for Quiz Royale is ${otp}. It is valid for 5 minutes.`
      };

      try {
        await transporter.sendMail(mailOptions);
        return res.status(200).json({ success: true, message: "OTP sent to your email!" });
      } catch (emailError) {
        console.log("Email Failed for " + identifier);
        console.log(emailError);
        return res.status(500).json({ success: false, message: "Email could not be sent" });
      }
    }

    // PHONE (Fast2SMS)
    const FAST2SMS_API_KEY = process.env.FAST2SMS_API_KEY;
    if (!FAST2SMS_API_KEY || FAST2SMS_API_KEY === "YOUR_FAST2SMS_API_KEY") {
      console.log(`Testing Mode: OTP for ${identifier} is ${otp}`);
      return res.status(200).json({ success: true, message: "OTP sent (Check Logs)" });
    }

    try {
      await axios.get(`https://www.fast2sms.com/dev/bulkV2?authorization=${FAST2SMS_API_KEY}&variables_values=${otp}&route=otp&numbers=${identifier}`);
      return res.status(200).json({ success: true, message: "OTP sent to your identifier!" });
    } catch (smsError) {
      console.log("SMS Failed for " + identifier);
      return res.status(500).json({ success: false, message: "SMS could not be sent" });
    }
  } catch (error) {
    console.log(error);
    res.status(500).json({ success: false, error: error.message });
  }
});

app.post('/api/auth/verify-otp', async (req, res) => {
  try {
    const { otp } = req.body;
    const identifier = req.body.email || req.body.identifier;
    if (!identifier || !otp) return res.status(400).json({ success: false, message: "Email/identifier and OTP required" });

    const validOtp = await Otp.findOne({ identifier, otp });
    if (!validOtp) return res.status(400).json({ success: false, message: "Invalid or Expired OTP" });
    await Otp.deleteOne({ identifier, otp });
    res.status(200).json({ success: true, message: "Login Successful!" });
  } catch (error) { res.status(500).json({ error: error.message }); }
});

app.post('/api/admin/login', (req, res) => {
  const { username, password } = req.body;
  const ADMIN_USER = process.env.ADMIN_USER;
  const ADMIN_PASS = process.env.ADMIN_PASS;
  if (!ADMIN_USER || !ADMIN_PASS) {
    return res.status(500).json({ success: false, message: 'Admin login not configured' });
  }
  if (username === ADMIN_USER && password === ADMIN_PASS) res.status(200).json({ success: true, token: 'secure-admin-token-12345' });
  else res.status(401).json({ success: false, message: 'Invalid credentials' });
});

app.get('/api/questions', async (req, res) => {
  try {
    const lang = req.query.language;
    const cat = req.query.category;
    let query = {};
    if (lang) query.language = lang;
    if (cat) query.category = cat;
    const q = await Question.find(query);
    res.status(200).json(q);
  } catch (error) { res.status(500).json({ error: error.message }); }
});
app.post('/api/questions', async (req, res) => { try { const q = new Question(req.body); await q.save(); res.status(201).json(q); } catch (error) { res.status(500).json({ error: error.message }); } });
app.post('/api/questions/bulk', async (req, res) => { try { await Question.insertMany(req.body); res.status(201).json({ message: "Bulk added!" }); } catch (error) { res.status(500).json({ error: error.message }); } });
app.delete('/api/questions/:id', async (req, res) => { try { await Question.findByIdAndDelete(req.params.id); res.status(200).json({ message: "Deleted" }); } catch (error) { res.status(500).json({ error: error.message }); } });

app.get('/api/settings', async (req, res) => { try { let s = await Settings.findOne(); if (!s) s = await Settings.create({}); res.status(200).json(s); } catch (error) { res.status(500).json({ error: error.message }); } });
app.post('/api/settings', async (req, res) => { try { let s = await Settings.findOne(); if (s) s = await Settings.findByIdAndUpdate(s._id, req.body, { returnDocument: 'after' }); else s = await Settings.create(req.body); res.status(200).json(s); } catch (error) { res.status(500).json({ error: error.message }); } });

app.get('/api/scores', async (req, res) => {
  try {
    const { timeframe } = req.query;
    let query = {};
    if (timeframe === 'today') {
      const startOfToday = new Date();
      startOfToday.setHours(0, 0, 0, 0);
      query.date = { $gte: startOfToday };
    } else if (timeframe === 'week') {
      const startOfWeek = new Date();
      startOfWeek.setDate(startOfWeek.getDate() - 7);
      query.date = { $gte: startOfWeek };
    }
    const s = await Score.find(query).sort({ score: -1 }).limit(50);
    res.status(200).json(s);
  } catch (error) { res.status(500).json({ error: error.message }); }
});

app.post('/api/scores', async (req, res) => { try { const s = new Score(req.body); await s.save(); res.status(201).json({ message: "Saved!" }); } catch (error) { res.status(500).json({ error: error.message }); } });
app.post('/api/scores/:id/pay', async (req, res) => { try { const s = await Score.findByIdAndUpdate(req.params.id, { isPaid: true, prizeCode: req.body.prizeCode }, { returnDocument: 'after' }); res.status(200).json(s); } catch (error) { res.status(500).json({ error: error.message }); } });

// Winners Route
app.get('/api/winners', async (req, res) => {
  try {
    const settings = await Settings.findOne();
    const N = settings ? settings.numberOfWinners : 3;
    const prizes = settings ? settings.prizeDistribution : [250, 220, 220];

    const winners = await Score.aggregate([
      { $group: { _id: "$playerName", maxScore: { $max: "$score" } } },
      { $sort: { maxScore: -1 } },
      { $limit: N }
    ]);

    const formattedWinners = winners.map((w, index) => ({
      rank: index + 1,
      playerName: w._id,
      score: w.maxScore,
      prize: prizes[index] || 0
    }));

    res.status(200).json(formattedWinners);
  } catch (error) { res.status(500).json({ error: error.message }); }
});

app.get('/api/users/stats/:name', async (req, res) => {
  try {
    const playerName = req.params.name;
    const scores = await Score.find({ playerName });
    if (scores.length === 0) return res.status(200).json({ totalQuizzes: 0, totalPoints: 0, accuracy: 0, bestScore: 0 });
    const totalQuizzes = scores.length;
    const totalPoints = scores.reduce((sum, s) => sum + s.score, 0);
    const totalQs = scores.reduce((sum, s) => sum + (s.totalQuestions || 5), 0);
    const accuracy = totalQs > 0 ? Math.round((totalPoints / totalQs) * 100) : 0;
    const bestScore = Math.max(...scores.map(s => s.score));
    res.status(200).json({ totalQuizzes, totalPoints, accuracy, bestScore });
  } catch (error) { res.status(500).json({ error: error.message }); }
});

app.get('/api/analytics/daily', async (req, res) => {
  try {
    const scores = await Score.find();
    const dailyData = {};
    scores.forEach(s => { const day = new Date(s.date).toLocaleDateString('en-US', { weekday: 'short' }); if (!dailyData[day]) dailyData[day] = 0; dailyData[day]++; });
    const daysOrder = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
    const formattedData = daysOrder.map(day => ({ name: day, players: dailyData[day] || 0 }));
    res.status(200).json(formattedData);
  } catch (error) { res.status(500).json({ error: error.message }); }
});

app.get('/api/categories', async (req, res) => {
  try { let cats = await Category.find(); if (cats.length === 0) { const defaultCats = [{ name: 'General' }, { name: 'Science' }, { name: 'Sports' }, { name: 'Movies' }]; await Category.insertMany(defaultCats); cats = await Category.find(); } res.status(200).json(cats); }
  catch (error) { res.status(500).json({ error: error.message }); }
});
app.post('/api/categories', async (req, res) => { try { const newCat = new Category({ name: req.body.name }); await newCat.save(); res.status(201).json({ message: "Added!", newCat }); } catch (error) { res.status(500).json({ error: error.message }); } });

app.get('/api/contests', async (req, res) => { try { const contests = await Contest.find().sort({ createdAt: -1 }); res.status(200).json(contests); } catch (error) { res.status(500).json({ error: error.message }); } });
app.post('/api/contests', async (req, res) => { try { const newContest = new Contest(req.body); await newContest.save(); res.status(201).json({ message: "Quiz Published!", contest: newContest }); } catch (error) { res.status(500).json({ error: error.message }); } });

const PORT = process.env.PORT || 5000;
app.listen(PORT, () => console.log(`Server running on port ${PORT}`));