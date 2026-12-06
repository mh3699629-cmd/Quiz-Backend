const express = require('express');
const mongoose = require('mongoose');
const cors = require('cors');
require('dotenv').config();

const app = express();
app.use(cors());
app.use(express.json());

const MONGO_URI = process.env.MONGO_URI || "mongodb+srv://makepossible574_db_user:YOUR_PASSWORD@cluster0.j0zclba.mongodb.net/quizDB?retryWrites=true&w=majority"; 

mongoose.connect(MONGO_URI)
  .then(() => console.log("? MongoDB Connected Successfully!"))
  .catch(err => console.log("? MongoDB Connection Error: ", err));

// 1. Question Model
const questionSchema = new mongoose.Schema({
  question: String,
  options: [String],
  correct: String
});
const Question = mongoose.model('Question', questionSchema);

// 2. Settings Model (Prize Pool)
const settingsSchema = new mongoose.Schema({
  numberOfWinners: { type: Number, default: 3 },
  prizePool: {
    first: { type: Number, default: 250 },
    second: { type: Number, default: 220 },
    third: { type: Number, default: 220 }
  }
});
const Settings = mongoose.model('Settings', settingsSchema);

// 3. Score Model (Updated with Payout)
const scoreSchema = new mongoose.Schema({
  playerName: { type: String, default: 'Guest' },
  score: Number,
  totalQuestions: Number,
  isPaid: { type: Boolean, default: false },
  prizeCode: { type: String, default: '' },
  date: { type: Date, default: Date.now }
});
const Score = mongoose.model('Score', scoreSchema);

// --- ROUTES ---

app.get('/', (req, res) => res.send("Quiz Royale Backend is Live! ??"));

// Questions Routes
app.get('/api/questions', async (req, res) => {
  try { const q = await Question.find(); res.status(200).json(q); } catch (error) { res.status(500).json({ error: error.message }); }
});

app.post('/api/questions', async (req, res) => {
  try { const q = new Question(req.body); await q.save(); res.status(201).json(q); } catch (error) { res.status(500).json({ error: error.message }); }
});

app.post('/api/questions/bulk', async (req, res) => {
  try { await Question.insertMany(req.body); res.status(201).json({ message: `? ${req.body.length} Questions Added!` }); } catch (error) { res.status(500).json({ error: error.message }); }
});

app.delete('/api/questions/:id', async (req, res) => {
  try { await Question.findByIdAndDelete(req.params.id); res.status(200).json({ message: "Deleted" }); } catch (error) { res.status(500).json({ error: error.message }); }
});

// Settings Routes
app.get('/api/settings', async (req, res) => {
  try { let s = await Settings.findOne(); if (!s) s = await Settings.create({}); res.status(200).json(s); } catch (error) { res.status(500).json({ error: error.message }); }
});

app.post('/api/settings', async (req, res) => {
  try { let s = await Settings.findOne(); if (s) s = await Settings.findByIdAndUpdate(s._id, req.body, { returnDocument: 'after' }); else s = await Settings.create(req.body); res.status(200).json(s); } catch (error) { res.status(500).json({ error: error.message }); }
});

// Scores Routes
app.get('/api/scores', async (req, res) => {
  try { const s = await Score.find().sort({ score: -1 }).limit(50); res.status(200).json(s); } catch (error) { res.status(500).json({ error: error.message }); }
});

app.post('/api/scores', async (req, res) => {
  try { const s = new Score(req.body); await s.save(); res.status(201).json({ message: "Score Saved!" }); } catch (error) { res.status(500).json({ error: error.message }); }
});

// Payout Route
app.post('/api/scores/:id/pay', async (req, res) => {
  try { const s = await Score.findByIdAndUpdate(req.params.id, { isPaid: true, prizeCode: req.body.prizeCode }, { returnDocument: 'after' }); res.status(200).json(s); } catch (error) { res.status(500).json({ error: error.message }); }
});

const PORT = process.env.PORT || 5000;
app.listen(PORT, () => console.log(`?? Server running on port ${PORT}`));

// ?? Admin Login Route
app.post('/api/admin/login', (req, res) => {
  const { username, password } = req.body;
  
  // ??????? ???????? 'admin' ?? ??????? 'admin123' ?? (??? ??? ??? ??? ???? ???)
  const ADMIN_USER = process.env.ADMIN_USER || 'mahendra';
  const ADMIN_PASS = process.env.ADMIN_PASS || 'MeraPass@123';

  if (username === ADMIN_USER && password === ADMIN_PASS) {
    res.status(200).json({ success: true, token: 'secure-admin-token-12345' });
  } else {
    res.status(401).json({ success: false, message: 'Invalid username or password' });
  }
});

// ?? Analytics Route (7 days data)
app.get('/api/analytics/daily', async (req, res) => {
  try {
    const scores = await Score.find();
    const dailyData = {};
    
    scores.forEach(s => {
      const day = new Date(s.date).toLocaleDateString('en-US', { weekday: 'short' });
      if (!dailyData[day]) dailyData[day] = 0;
      dailyData[day]++;
    });
    
    const daysOrder = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
    const formattedData = daysOrder.map(day => ({
      name: day,
      players: dailyData[day] || 0
    }));
    
    res.status(200).json(formattedData);
  } catch (error) { res.status(500).json({ error: error.message }); }
});

// ?? Quiz/Contest Model
const contestSchema = new mongoose.Schema({
  title: { type: String, required: true },
  startTime: { type: String, required: true },
  duration: { type: Number, default: 10 }, // minutes
  status: { type: String, default: 'Upcoming' }, // Upcoming, Live, Ended
  createdAt: { type: Date, default: Date.now }
});
const Contest = mongoose.model('Contest', contestSchema);

// ??? ?????? ?????? ???? ?? ??????
app.post('/api/contests', async (req, res) => {
  try {
    const newContest = new Contest(req.body);
    await newContest.save();
    res.status(201).json({ message: "Quiz Published Successfully!", contest: newContest });
  } catch (error) { res.status(500).json({ error: error.message }); }
});

// ??? ?????? ????? ?? ??????
app.get('/api/contests', async (req, res) => {
  try {
    const contests = await Contest.find().sort({ createdAt: -1 });
    res.status(200).json(contests);
  } catch (error) { res.status(500).json({ error: error.message }); }
});

// ?? Category Model
const categorySchema = new mongoose.Schema({
  name: { type: String, required: true, unique: true }
});
const Category = mongoose.model('Category', categorySchema);

// ??? ??????? ???? ?? ??????
app.get('/api/categories', async (req, res) => {
  try {
    let cats = await Category.find();
    if (cats.length === 0) {
      // ??? ??????? ???? ??, ?? ??????? ??????? ??? ???
      const defaultCats = [{ name: 'General' }, { name: 'Science' }, { name: 'Sports' }, { name: 'Movies' }];
      await Category.insertMany(defaultCats);
      cats = await Category.find();
    }
    res.status(200).json(cats);
  } catch (error) { res.status(500).json({ error: error.message }); }
});

// ?? ??????? ????? ?? ??????
app.post('/api/categories', async (req, res) => {
  try {
    const newCat = new Category({ name: req.body.name });
    await newCat.save();
    res.status(201).json({ message: "Category Added!", newCat });
  } catch (error) { res.status(500).json({ error: error.message }); }
});
