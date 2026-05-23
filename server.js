
const express = require("express");
const fetch = require("node-fetch");
const cors = require("cors");

const app = express();
app.use(cors());
app.use(express.json({ limit: '100mb' }));
app.use(express.urlencoded({ limit: '100mb', extended: true }));
app.use(express.static(__dirname));

const delay = ms => new Promise(resolve => setTimeout(resolve, ms));

function makeChunks(text, maxLen) {
  const words = text.split(' ');
  const chunks = [];
  let current = "";
  for (const word of words) {
    if ((current + ' ' + word).length > maxLen) {
      if (current) chunks.push(current.trim());
      current = word;
    } else {
      current = current ? current + ' ' + word : word;
    }
  }
  if (current) chunks.push(current.trim());
  return chunks;
}

// Translation
app.get("/translate", async (req, res) => {
  try {
    const { text, lang } = req.query;
    console.log(`Translating ${text.length} characters to ${lang}...`);
    const chunks = makeChunks(text, 450);
    console.log(`Total chunks: ${chunks.length}`);
    const translated = [];
    for (let i = 0; i < chunks.length; i++) {
      console.log(`Chunk ${i + 1}/${chunks.length}...`);
      try {
        const url = `https://api.mymemory.translated.net/get?q=${encodeURIComponent(chunks[i])}&langpair=en|${lang}`;
        const r = await fetch(url);
        const data = await r.json();
        if (data.responseData && data.responseData.translatedText) {
          translated.push(data.responseData.translatedText);
        } else {
          translated.push(chunks[i]);
        }
      } catch(e) {
        translated.push(chunks[i]);
      }
      await delay(400);
    }
    res.json({ result: translated.join(" ") });
  } catch(e) {
    res.status(500).json({ error: e.message });
  }
});

// TTS - poori audio + download support
app.get("/tts", async (req, res) => {
  try {
    const { text, lang } = req.query;
    console.log(`TTS generating for ${text.length} chars in ${lang}...`);
    const chunks = makeChunks(text, 150);
    console.log(`TTS chunks: ${chunks.length}`);
    const audioBuffers = [];
    for (let i = 0; i < chunks.length; i++) {
      console.log(`TTS chunk ${i + 1}/${chunks.length}...`);
      try {
        const url = `https://translate.google.com/translate_tts?ie=UTF-8&q=${encodeURIComponent(chunks[i])}&tl=${lang}&client=tw-ob`;
        const r = await fetch(url, {
          headers: {
            'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36'
          }
        });
        if (r.ok) {
          const buf = await r.buffer();
          audioBuffers.push(buf);
        }
      } catch(e) {
        console.error(`TTS chunk ${i+1} failed:`, e.message);
      }
      await delay(300);
    }
    if (audioBuffers.length === 0) {
      return res.status(500).json({ error: 'Audio generate nahi hui' });
    }
    const combined = Buffer.concat(audioBuffers);
    console.log(`TTS done! Size: ${combined.length} bytes`);
    
    // Download headers set karo
    res.set("Content-Type", "audio/mpeg");
    res.set("Content-Disposition", `attachment; filename=voice_${lang}_${Date.now()}.mp3`);
    res.set("Content-Length", combined.length);
    res.send(combined);
  } catch(e) {
    res.status(500).json({ error: e.message });
  }
});

app.listen(3000, () => {
  console.log("====================================");
  console.log("✅ Server chal raha hai!");
  console.log("✅ http://localhost:3000");
  console.log("✅ 30,000 words translation!");
  console.log("✅ Full audio download!");
  console.log("====================================");
});