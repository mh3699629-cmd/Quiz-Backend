const express = require('express');
const mongoose = require('mongoose');
const cors = require('cors');
const axios = require('axios');
require('dotenv').config();

const app = express();
app.use(cors());
app.use(express.json());

const MONGO_URI = "mongodb+srv://quizadmin:YOUR_PASSWORD@cluster0.j0zclba.mongodb.net/quizDB?retryWrites=true&w=majority&authSource=admin";

mongoose.connect(MONGO_URI)
  .then(() => console.log("? MongoDB Connected Successfully!"))
  .catch(err => console.log("? MongoDB Connection Error: ", err));

// --- MODELS ---
const questionSchema = new mongoose.Schema({ question: String, options: [String], correct: String, category: { type: String, default: 'General' }, language: { type: String, default: 'English' } });
const Question = mongoose.model('Question', questionSchema);

const settingsSchema = new mongoose.Schema({ numberOfWinners: { type: Number, default: 3 }, prizePool: { first: { type: Number, default: 250 }, second: { type: Number, default: 220 }, third: { type: Number, default: 220 } } });
const Settings = mongoose.model('Settings', settingsSchema);

const scoreSchema = new mongoose.Schema({ playerName: { type: String, default: 'Guest' }, score: Number, totalQuestions: Number, isPaid: { type: Boolean, default: false }, prizeCode: { type: String, default: '' }, date: { type: Date, default: Date.now } });
const Score = mongoose.model('Score', scoreSchema);

const categorySchema = new mongoose.Schema({ name: { type: String, required: true, unique: true } });
const Category = mongoose.model('Category', categorySchema);

const contestSchema = new mongoose.Schema({ title: { type: String, required: true }, startTime: { type: String, required: true }, duration: { type: Number, default: 10 }, status: { type: String, default: 'Upcoming' }, createdAt: { type: Date, default: Date.now } });
const Contest = mongoose.model('Contest', contestSchema);

// ?? OTP Model
const otpSchema = new mongoose.Schema({ phone: String, otp: String, createdAt: { type: Date, default: Date.now, expires: 300 } }); // 5 min baad delete
const Otp = mongoose.model('Otp', otpSchema);

// --- ROUTES ---
app.get('/', (req, res) => res.send("Quiz Royale Backend is Live! ??"));

// ?? OTP ????? ?? ??????
app.post('/api/auth/send-otp', async (req, res) => {
  try {
    const { phone } = req.body;
    const otp = Math.floor(100000 + Math.random() * 900000).toString(); // 6 digit OTP
    
    // ??????? ??? ??? ???? (?????? ?????)
    await Otp.deleteMany({ phone });
    await Otp.create({ phone, otp });

    // Fast2SMS API (???? ???? ???? API Key ????? ????)
    const FAST2SMS_API_KEY = process.env.FAST2SMS_API_KEY || "YOUR_FAST2SMS_API_KEY"; 
    
    // ??? API Key ???? ??, ?? ????? ??????? ??? OTP ?????? ???? (???????? ?? ???)
    if (FAST2SMS_API_KEY === "YOUR_FAST2SMS_API_KEY") {
      console.log(`?? Testing Mode: OTP for ${phone} is ${otp}`);
      return res.status(200).json({ success: true, message: "OTP sent (Check Server Logs for testing)" });
    }

    // ???? SMS ?????
    await axios.get(`https://www.fast2sms.com/dev/bulkV2?authorization=${FAST2SMS_API_KEY}&variables_values=${otp}&route=otp&numbers=${phone}`);
    res.status(200).json({ success: true, message: "OTP sent to your phone!" });
  } catch (error) { res.status(500).json({ error: error.message }); }
});

// ?? OTP ??????? ???? ?? ??????
app.post('/api/auth/verify-otp', async (req, res) => {
  try {
    const { phone, otp } = req.body;
    const validOtp = await Otp.findOne({ phone, otp });
    if (!validOtp) return res.status(400).json({ success: false, message: "Invalid or Expired OTP" });
    
    await Otp.deleteOne({ phone, otp }); // OTP ???????? ?? ??? ??? ???
    res.status(200).json({ success: true, message: "Login Successful!" });
  } catch (error) { res.status(500).json({ error: error.message }); }
});

// ???? ?????? (???? ???? ?? ???)
app.post('/api/admin/login', (req, res) => {
  const { username, password } = req.body;
  const ADMIN_USER = process.env.ADMIN_USER || 'mahendra';
  const ADMIN_PASS = process.env.ADMIN_PASS || 'MeraPass@123';
  if (username === ADMIN_USER && password === ADMIN_PASS) res.status(200).json({ success: true, token: 'secure-admin-token-12345' });
  else res.status(401).json({ success: false, message: 'Invalid credentials' });
});

app.get('/api/questions', async (req, res) => { try { const lang = req.query.language; const query = lang ? { language: lang } : {}; const q = await Question.find(query); res.status(200).json(q); } catch (error) { res.status(500).json({ error: error.message }); } });
app.post('/api/questions', async (req, res) => { try { const q = new Question(req.body); await q.save(); res.status(201).json(q); } catch (error) { res.status(500).json({ error: error.message }); } });
app.post('/api/questions/bulk', async (req, res) => { try { await Question.insertMany(req.body); res.status(201).json({ message: "Bulk added!" }); } catch (error) { res.status(500).json({ error: error.message }); } });
app.delete('/api/questions/:id', async (req, res) => { try { await Question.findByIdAndDelete(req.params.id); res.status(200).json({ message: "Deleted" }); } catch (error) { res.status(500).json({ error: error.message }); } });

app.get('/api/settings', async (req, res) => { try { let s = await Settings.findOne(); if (!s) s = await Settings.create({}); res.status(200).json(s); } catch (error) { res.status(500).json({ error: error.message }); } });
app.post('/api/settings', async (req, res) => { try { let s = await Settings.findOne(); if (s) s = await Settings.findByIdAndUpdate(s._id, req.body, { returnDocument: 'after' }); else s = await Settings.create(req.body); res.status(200).json(s); } catch (error) { res.status(500).json({ error: error.message }); } });

app.get('/api/scores', async (req, res) => { try { const s = await Score.find().sort({ score: -1 }).limit(50); res.status(200).json(s); } catch (error) { res.status(500).json({ error: error.message }); } });
app.post('/api/scores', async (req, res) => { try { const s = new Score(req.body); await s.save(); res.status(201).json({ message: "Saved!" }); } catch (error) { res.status(500).json({ error: error.message }); } });
app.post('/api/scores/:id/pay', async (req, res) => { try { const s = await Score.findByIdAndUpdate(req.params.id, { isPaid: true, prizeCode: req.body.prizeCode }, { returnDocument: 'after' }); res.status(200).json(s); } catch (error) { res.status(500).json({ error: error.message }); } });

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
app.listen(PORT, () => console.log(`?? Server running on port ${PORT}`));

// ?? Ban Player Model
const bannedSchema = new mongoose.Schema({ playerName: { type: String, required: true, unique: true } });
const BannedUser = mongoose.model('BannedUser', bannedSchema);

// ?????? ?? ??? ???? ?? ??????
app.post('/api/players/ban', async (req, res) => {
  try {
    await BannedUser.create({ playerName: req.body.playerName });
    res.status(200).json({ message: "Player Banned Successfully!" });
  } catch (error) { res.status(500).json({ error: error.message }); }
});

// ??? ????? ????? ?? ??????
app.get('/api/players/banned', async (req, res) => {
  try {
    const banned = await BannedUser.find();
    res.status(200).json(banned);
  } catch (error) { res.status(500).json({ error: error.message }); }
});

// ?? ??????? Questions Route (Category ?? Language ????? ?? ???)
app.get('/api/questions', async (req, res) => {
  try {
    const { language, category } = req.query;
    let query = {};
    if (language) query.language = language;
    if (category) query.category = category;
    
    const q = await Question.find(query);
    res.status(200).json(q);
  } catch (error) { res.status(500).json({ error: error.message }); }
});

// ?? Real User Stats Route (???????? ?? ???)
app.get('/api/users/stats/:name', async (req, res) => {
  try {
    const playerName = req.params.name;
    const scores = await Score.find({ playerName });
    
    if (scores.length === 0) {
      return res.status(200).json({ totalQuizzes: 0, totalPoints: 0, accuracy: 0, bestScore: 0 });
    }
    
    const totalQuizzes = scores.length;
    const totalPoints = scores.reduce((sum, s) => sum + s.score, 0);
    const totalQs = scores.reduce((sum, s) => sum + (s.totalQuestions || 5), 0);
    const accuracy = totalQs > 0 ? Math.round((totalPoints / totalQs) * 100) : 0;
    const bestScore = Math.max(...scores.map(s => s.score));

    res.status(200).json({ totalQuizzes, totalPoints, accuracy, bestScore });
  } catch (error) { res.status(500).json({ error: error.message }); }
});
