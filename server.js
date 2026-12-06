const express = require('express');
const mongoose = require('mongoose');
const cors = require('cors');
require('dotenv').config();

const app = express();
app.use(cors());
app.use(express.json());

// ?? ???? ???? ???? URL, ???????? ?? ??????? ?????
const MONGO_URI = "mongodb+srv://makepossible574_db_user:8DVgWA8HxJJZC8Wj@cluster0.j0zclba.mongodb.net/quizDB?retryWrites=true&w=majority"; 

mongoose.connect(MONGO_URI)
  .then(() => console.log("? MongoDB Connected Successfully!"))
  .catch(err => console.log("? MongoDB Connection Error: ", err));

// 1. ?????? ?? ????
const questionSchema = new mongoose.Schema({
  question: String,
  options: [String],
  correct: String
});
const Question = mongoose.model('Question', questionSchema);

// 2. ?????? ?? ??????? ??? ??? ???? ?? ?????? (?? ?? GET ??, ???????? ??? ??????)
app.get('/api/seed', async (req, res) => {
  const questions = [
    { question: 'Which planet is known as the "Red Planet"?', options: ['Venus', 'Mars', 'Jupiter', 'Saturn'], correct: 'Mars' },
    { question: 'Who is known as the "Father of the Indian Constitution"?', options: ['Mahatma Gandhi', 'Jawaharlal Nehru', 'Dr. B.R. Ambedkar', 'Sardar Patel'], correct: 'Dr. B.R. Ambedkar' },
    { question: 'What is the capital of Australia?', options: ['Sydney', 'Melbourne', 'Canberra', 'Perth'], correct: 'Canberra' },
    { question: 'Which is the largest ocean on Earth?', options: ['Atlantic Ocean', 'Indian Ocean', 'Arctic Ocean', 'Pacific Ocean'], correct: 'Pacific Ocean' },
    { question: 'In which year did India gain independence?', options: ['1942', '1945', '1947', '1950'], correct: '1947' }
  ];
  
  try {
    await Question.deleteMany(); 
    await Question.insertMany(questions); 
    res.status(200).json({ message: "? 5 Questions added successfully to MongoDB!" });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// 3. ?? ?? ??? ???? ????? ?? ??????
app.get('/api/questions', async (req, res) => {
  try {
    const questions = await Question.find();
    res.status(200).json(questions);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

const PORT = process.env.PORT || 5000;
app.listen(PORT, () => {
  console.log(`?? Server running on http://localhost:${PORT}`);
});

// ???? ????? ???? ?? ???
app.delete('/api/questions/:id', async (req, res) => {
  try {
    await Question.findByIdAndDelete(req.params.id);
    res.status(200).json({ message: "Question Deleted!" });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// ???? ????? (Edit) ???? ?? ???
app.put('/api/questions/:id', async (req, res) => {
  try {
    const updated = await Question.findByIdAndUpdate(req.params.id, req.body, { returnDocument: 'after' });
    res.status(200).json(updated);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// ?? Prize Pool ?? Winners ????? ???? ?? ????
const settingsSchema = new mongoose.Schema({
  numberOfWinners: { type: Number, default: 3 },
  prizePool: {
    first: { type: Number, default: 250 },
    second: { type: Number, default: 220 },
    third: { type: Number, default: 220 }
  }
});
const Settings = mongoose.model('Settings', settingsSchema);

// ???????? ???? ?? ??????
app.get('/api/settings', async (req, res) => {
  try {
    let settings = await Settings.findOne();
    if (!settings) settings = await Settings.create({}); // ??? ???? ?? ?? ??????? ??? ??
    res.status(200).json(settings);
  } catch (error) { res.status(500).json({ error: error.message }); }
});

// ???????? ????? ???? ?? ??????
app.post('/api/settings', async (req, res) => {
  try {
    let settings = await Settings.findOne();
    if (settings) {
      settings = await Settings.findByIdAndUpdate(settings._id, req.body, { returnDocument: 'after' });
    } else {
      settings = await Settings.create(req.body);
    }
    res.status(200).json(settings);
  } catch (error) { res.status(500).json({ error: error.message }); }
});

// ?? ????? ?? ????? ??? ???? ?? ????
const scoreSchema = new mongoose.Schema({
  playerName: { type: String, default: 'Guest' },
  score: Number,
  totalQuestions: Number,
  date: { type: Date, default: Date.now }
});
const Score = mongoose.model('Score', scoreSchema);

// ????? ??? ???? ?? ??????
app.post('/api/scores', async (req, res) => {
  try {
    const newScore = new Score(req.body);
    await newScore.save();
    res.status(201).json({ message: "Score Saved!" });
  } catch (error) { res.status(500).json({ error: error.message }); }
});

// ??? ????? ???? ?? ?????? (????????? ?? ???)
app.get('/api/scores', async (req, res) => {
  try {
    // ???? ?????? ????? ???? ??? 10 ???
    const topScores = await Score.find().sort({ score: -1 }).limit(10);
    res.status(200).json(topScores);
  } catch (error) { res.status(500).json({ error: error.message }); }
});
