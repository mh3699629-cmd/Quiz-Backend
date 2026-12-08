const fs = require('fs');
let s = fs.readFileSync('server.js', 'utf8');
if (s.includes('QuizSet')) { console.log('Pehle se patched hai'); process.exit(); }
const block = fs.readFileSync('sets-routes.txt', 'utf8').replace(/^\uFEFF/, '');
const schemaRe = /^const contestSchema = .*$/m;
const routeRe = /^app\.get\('\/api\/contests'.*$/m;
if (!schemaRe.test(s) || !routeRe.test(s)) { console.log('Line nahi mili, kuch nahi badla'); process.exit(1); }
fs.copyFileSync('server.js', 'server.backup2.js');
const NEWSCHEMA = "const contestSchema = new mongoose.Schema({ title: { type: String, required: true }, setId: { type: String, default: '' }, setName: { type: String, default: '' }, quizDate: { type: String, default: '' }, startTime: { type: String, required: true }, duration: { type: Number, default: 10 }, status: { type: String, default: 'Upcoming' }, createdAt: { type: Date, default: Date.now } });";
s = s.replace(schemaRe, () => NEWSCHEMA).replace(routeRe, (m) => block + '\n' + m);
fs.writeFileSync('server.js', s, 'utf8');
console.log('Done! server.js badal gaya');
