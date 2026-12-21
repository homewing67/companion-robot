<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width,initial-scale=1,maximum-scale=1,user-scalable=no">
<title>Homewing</title>
<style>
*{box-sizing:border-box;-webkit-tap-highlight-color:transparent}
html,body{margin:0;width:100%;height:100%;overflow:hidden;background:#050810;color:#f8fafc;font-family:system-ui,sans-serif}
#screen{position:fixed;inset:0;background:radial-gradient(circle at 35% 50%,#111d35,#050810 75%);display:flex;flex-direction:column;justify-content:space-between;padding:14px 24px 18px}
@media(orientation:portrait){#screen{width:100vh;height:100vw;top:50%;left:50%;transform:translate(-50%,-50%) rotate(90deg)}}
.header{display:flex;justify-content:space-between;align-items:center}
.title{font-size:20px;font-weight:800;letter-spacing:2px;color:#38bdf8}
#status{font-size:12px;color:#94a3b8;margin-left:10px;font-weight:600}
.btns{display:flex;gap:8px}
.top-btn{background:rgba(56,189,248,.15);color:#38bdf8;border:1px solid rgba(56,189,248,.4);padding:8px 14px;border-radius:20px;font-weight:700;font-size:12px;cursor:pointer}
.top-btn.ok{background:rgba(16,185,129,.2);color:#34d399;border-color:rgba(52,211,153,.5)}
.main{flex:1;display:flex;align-items:center;justify-content:space-around}
.orb-area{display:flex;flex-direction:column;align-items:center;gap:14px;z-index:10}
#orb{width:155px;height:155px;border-radius:50%;border:none;background:radial-gradient(circle at 32% 28%,#60a5fa,#1d4ed8 65%,#091124);box-shadow:0 0 45px rgba(56,189,248,.45);display:flex;align-items:center;justify-content:center;cursor:pointer;animation:breathe 3s ease-in-out infinite;touch-action:manipulation}
#orb.listening{background:radial-gradient(circle at 32% 28%,#6ee7b7,#059669 65%,#022c22);box-shadow:0 0 60px rgba(16,185,129,.8);animation:pulse .9s infinite}
#orb.thinking{background:radial-gradient(circle at 32% 28%,#d8b4fe,#7c3aed 65%,#1e1b4b);box-shadow:0 0 60px rgba(168,85,247,.8);animation:pulse 1.2s infinite}
#orb.speaking{background:radial-gradient(circle at 32% 28%,#67e8f9,#0284c7 65%,#082f49);box-shadow:0 0 70px rgba(34,211,238,.9);animation:pulse .55s infinite}
.wave{display:flex;align-items:center;gap:6px;height:44px;pointer-events:none}
.bar{width:6px;height:14px;border-radius:6px;background:#fff;pointer-events:none}
.bar:nth-child(2){height:24px}.bar:nth-child(3){height:34px}.bar:nth-child(4){height:22px}
#orb.listening .bar{animation:wave .4s ease-in-out infinite alternate}
#orb.speaking .bar{animation:wave .3s ease-in-out infinite alternate}
#orb.thinking .bar{animation:wave .7s ease-in-out infinite alternate;opacity:.7}
.bar:nth-child(2){animation-delay:.1s}.bar:nth-child(3){animation-delay:.2s}.bar:nth-child(4){animation-delay:.14s}
#pill{background:rgba(30,41,59,.8);border:1px solid rgba(148,163,184,.25);color:#e2e8f0;padding:8px 20px;border-radius:999px;font-size:12px;font-weight:700;letter-spacing:1px;text-transform:uppercase;cursor:pointer;touch-action:manipulation}
.dpad{display:grid;grid-template-columns:repeat(3,72px);grid-template-rows:repeat(3,56px);gap:8px;z-index:10}
.move{background:rgba(15,23,42,.85);color:#cbd5e1;border:1px solid rgba(148,163,184,.2);border-radius:16px;font-size:20px;cursor:pointer;touch-action:manipulation}
.move:active{background:#38bdf8;color:#050810}
@keyframes breathe{0%,100%{transform:scale(1)}50%{transform:scale(1.04)}}
@keyframes pulse{0%,100%{transform:scale(.97)}50%{transform:scale(1.06)}}
@keyframes wave{0%{height:10px}100%{height:42px}}
</style>
</head>
<body>
<div id="screen">
  <div class="header">
    <div><span class="title">HOMEWING</span><span id="status">V8 READY</span></div>
    <div class="btns">
      <button id="connectBtn" class="top-btn" type="button">Connect Bot</button>
    </div>
  </div>
  <div class="main">
    <div class="orb-area">
      <button id="orb" type="button">
        <div class="wave">
          <div class="bar"></div><div class="bar"></div><div class="bar"></div><div class="bar"></div><div class="bar"></div>
        </div>
      </button>
      <button id="pill" type="button">Tap to Talk</button>
    </div>
    <div class="dpad">
      <div></div><button class="move" type="button" data-cmd="forward">▲</button><div></div>
      <button class="move" type="button" data-cmd="left">◀</button><button class="move" type="button" data-cmd="stop">■</button><button class="move" type="button" data-cmd="right">▶</button>
      <div></div><button class="move" type="button" data-cmd="backward">▼</button><div></div>
    </div>
  </div>
</div>

<script>
var bleChar = null, voice = null, activeRec = null;
var SVC = "4fafc201-1fb5-459e-8fcc-c5c9c331914b";
var CHR = "beb5483e-36e1-4688-b7f5-ea07361b26a8";
var st = document.getElementById("status");
var orb = document.getElementById("orb");
var pill = document.getElementById("pill");
var cb = document.getElementById("connectBtn");

function pickVoice() {
  var v = speechSynthesis.getVoices() || [];
  voice = v.find(function(x) { return /google us english|google uk english female|samantha|aria|jenny/i.test(x.name); }) ||
          v.find(function(x) { return /en/i.test(x.lang); }) || v[0] || null;
}
speechSynthesis.onvoiceschanged = pickVoice;
pickVoice();

function setUI(mode, pillText, statusText) {
  orb.className = mode;
  pill.textContent = pillText;
  st.textContent = statusText;
}

function sendBot(cmd) {
  if (bleChar) {
    bleChar.writeValue(new TextEncoder().encode(cmd)).catch(function(){});
  }
}

cb.onclick = function() {
  st.textContent = "SCANNING...";
  navigator.bluetooth.requestDevice({
    filters: [{ name: "CompanionBot" }],
    optionalServices: [SVC]
  })
  .then(function(d) { return d.gatt.connect(); })
  .then(function(g) { return g.getPrimaryService(SVC); })
  .then(function(s) { return s.getCharacteristic(CHR); })
  .then(function(c) {
    bleChar = c;
    cb.textContent = "Connected ●";
    cb.className = "top-btn ok";
    st.textContent = "LINKED";
  })
  .catch(function() { st.textContent = "V8 READY"; });
};

document.querySelectorAll(".move").forEach(function(b) {
  var c = b.getAttribute("data-cmd");
  b.onpointerdown = function(e) { e.preventDefault(); sendBot(c); };
  b.onpointerup = b.onpointerleave = function(e) { e.preventDefault(); if (c !== "stop") sendBot("stop"); };
});

function speak(txt) {
  speechSynthesis.cancel();
  if (!voice) pickVoice();
  setTimeout(function() {
    var u = new SpeechSynthesisUtterance(txt);
    if (voice) u.voice = voice;
    u.pitch = 1.05;
    var fallback = setTimeout(function() {
      setUI("", "Tap to Talk", "V8 READY");
    }, Math.max(4500, txt.length * 90));
    u.onend = u.onerror = function() {
      clearTimeout(fallback);
      setUI("", "Tap to Talk", "V8 READY");
    };
    speechSynthesis.speak(u);
  }, 100);
}

async function ask(question) {
  var r = await fetch("/api/chat", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ prompt: question })
  });
  var data = await r.json();
  return {
    reply: data.reply || "I did not catch that.",
    action: data.action || "happy"
  };
}

function startTalk(e) {
  if (e) e.preventDefault();

  // If already listening, stop cleanly
  if (activeRec) {
    try { activeRec.stop(); } catch (err) {}
    activeRec = null;
    setUI("", "Tap to Talk", "V8 READY");
    return;
  }

  var SR = window.SpeechRecognition || window.webkitSpeechRecognition;
  if (!SR) {
    st.textContent = "USE CHROME";
    alert("Speech recognition requires Google Chrome on Android or Desktop.");
    return;
  }

  // Unlock mobile audio immediately on user tap
  speechSynthesis.cancel();
  var unlock = new SpeechSynthesisUtterance("");
  speechSynthesis.speak(unlock);

  var rec = new SR();
  activeRec = rec;
  rec.lang = "en-US";
  rec.interimResults = false;
  rec.maxAlternatives = 1;

  setUI("listening", "Listening...", "LISTENING");

  rec.onresult = async function(ev) {
    activeRec = null;
    var transcript = ev.results[0][0].transcript;
    setUI("thinking", "Thinking...", "THINKING");
    try {
      var res = await ask(transcript);
      sendBot(res.action);
      setUI("speaking", "Speaking...", res.action.toUpperCase());
      speak(res.reply);
    } catch (err) {
      setUI("speaking", "Speaking...", "NET ERROR");
      speak("Network error, please try again.");
    }
  };

  rec.onerror = function(ev) {
    activeRec = null;
    if (ev.error === "not-allowed") {
      setUI("", "Mic Blocked", "ALLOW MIC IN CHROME");
    } else if (ev.error === "no-speech") {
      setUI("", "Tap to Talk", "NO SPEECH HEARD");
    } else {
      setUI("", "Tap to Talk", "MIC: " + ev.error.toUpperCase());
    }
  };

  rec.onend = function() {
    activeRec = null;
    if (orb.className === "listening") {
      setUI("", "Tap to Talk", "V8 READY");
    }
  };

  try {
    rec.start();
  } catch (err) {
    activeRec = null;
    setUI("", "Tap to Talk", "MIC BUSY");
  }
}

orb.addEventListener("click", startTalk);
pill.addEventListener("click", startTalk);
</script>
</body>
</html>
