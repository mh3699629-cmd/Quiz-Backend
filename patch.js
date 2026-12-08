const fs = require('fs');
let s = fs.readFileSync('server.js', 'utf8');
if (s.includes('nowIST')) { console.log('Pehle se patched hai'); process.exit(); }
fs.copyFileSync('server.js', 'server.backup.js');

const helper = "\nconst nowIST = () => new Date().toLocaleTimeString('en-GB', { timeZone: 'Asia/Kolkata', hour: '2-digit', minute: '2-digit', hour12: false });";

const routes = `app.post('/api/contests', async (req, res) => {
  try {
    const body = { ...req.body };
    if (body.status === 'Live') body.startTime = nowIST();
    const newContest = new Contest(body);
    await newContest.save();
    res.status(201).json({ message: "Quiz Published!", contest: newContest });
  } catch (error) { res.status(500).json({ error: error.message }); }
});

app.put('/api/contests/:id/live', async (req, res) => {
  try {
    const c = await Contest.findByIdAndUpdate(req.params.id, { status: 'Live', startTime: nowIST() }, { returnDocument: 'after' });
    if (!c) return res.status(404).json({ message: 'Not found' });
    res.status(200).json({ message: 'Quiz is Live!', contest: c });
  } catch (error) { res.status(500).json({ error: error.message }); }
});`;

const marker = "const Contest = mongoose.model('Contest', contestSchema);";
const re = /^app\.post\('\/api\/contests'.*$/m;
if (!s.includes(marker) || !re.test(s)) { console.log('Line nahi mili, kuch nahi badla'); process.exit(1); }
s = s.replace(marker, () => marker + helper).replace(re, () => routes);
fs.writeFileSync('server.js', s, 'utf8');
console.log('Done! server.js badal gaya');