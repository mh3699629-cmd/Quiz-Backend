const fs = require('fs');
let content = fs.readFileSync('server.js', 'utf8');

// 1. Nodemailer ???????? ????
content = content.replace("const axios = require('axios');", "const axios = require('axios');\nconst nodemailer = require('nodemailer');");

// 2. Nodemailer Transporter ??? ????
const transporterCode = `
const transporter = nodemailer.createTransport({
  service: 'gmail',
  auth: {
    user: process.env.EMAIL_USER,
    pass: process.env.EMAIL_PASS
  }
});
`;
content = content.replace("// --- ROUTES ---", transporterCode + "\n// --- ROUTES ---");

// 3. OTP ???? ?????? ?? ????? ???? (???? ?? ??? ????? ?? ???)
const oldOtpRoute = `app.post('/api/auth/send-otp', async (req, res) => {
  try {
    const { phone } = req.body;
    const otp = Math.floor(100000 + Math.random() * 900000).toString(); 
    await Otp.deleteMany({ phone });
    await Otp.create({ phone, otp });

    const FAST2SMS_API_KEY = process.env.FAST2SMS_API_KEY; 
    
    if (!FAST2SMS_API_KEY || FAST2SMS_API_KEY === "YOUR_FAST2SMS_API_KEY") {
      console.log(\`?? Testing Mode: OTP for \${phone} is \${otp}\`);
      return res.status(200).json({ success: true, message: "OTP sent (Check Server Logs)" });
    }

    try {
      await axios.get(\`https://www.fast2sms.com/dev/bulkV2?authorization=\${FAST2SMS_API_KEY}&variables_values=\${otp}&route=otp&numbers=\${phone}\`);
      res.status(200).json({ success: true, message: "OTP sent to your phone!" });
    } catch (smsError) {
      console.log(\`? SMS Failed. OTP for \${phone} is: \${otp}\`);
      res.status(200).json({ success: true, message: "OTP generated. Check server logs." });
    }
  } catch (error) { 
    res.status(500).json({ success: false, error: error.message }); 
  }
});`;

const newOtpRoute = `app.post('/api/auth/send-otp', async (req, res) => {
  try {
    const { phone: identifier } = req.body; // ???? ??? ?? ???? ????? ? ???? ???
    const otp = Math.floor(100000 + Math.random() * 900000).toString(); 
    
    await Otp.deleteMany({ phone: identifier });
    await Otp.create({ phone: identifier, otp });

    // ?? ??? ???? ??
    if (identifier.includes('@')) {
      const mailOptions = {
        from: process.env.EMAIL_USER,
        to: identifier,
        subject: 'Quiz Royale - OTP Verification',
        text: \`Your OTP for Quiz Royale is \${otp}. It is valid for 5 minutes.\`
      };
      
      try {
        await transporter.sendMail(mailOptions);
        res.status(200).json({ success: true, message: "OTP sent to your email!" });
      } catch (emailError) {
        console.log(\`? Email Failed. OTP for \${identifier} is: \${otp}\`);
        console.log(emailError);
        res.status(200).json({ success: true, message: "Email failed. Check server logs." });
      }
    } 
    // ?? ??? ??? ???? ??
    else {
      const FAST2SMS_API_KEY = process.env.FAST2SMS_API_KEY; 
      if (!FAST2SMS_API_KEY || FAST2SMS_API_KEY === "YOUR_FAST2SMS_API_KEY") {
        console.log(\`?? Testing Mode: OTP for \${identifier} is \${otp}\`);
        return res.status(200).json({ success: true, message: "OTP sent (Check Logs)" });
      }

      try {
        await axios.get(\`https://www.fast2sms.com/dev/bulkV2?authorization=\${FAST2SMS_API_KEY}&variables_values=\${otp}&route=otp&numbers=\${identifier}\`);
        res.status(200).json({ success: true, message: "OTP sent to your phone!" });
      } catch (smsError) {
        console.log(\`? SMS Failed. OTP for \${identifier} is: \${otp}\`);
        res.status(200).json({ success: true, message: "OTP generated. Check logs." });
      }
    }
  } catch (error) { 
    res.status(500).json({ success: false, error: error.message }); 
  }
});`;

content = content.replace(oldOtpRoute, newOtpRoute);
fs.writeFileSync('server.js', content);
console.log('? server.js updated with Nodemailer!');
