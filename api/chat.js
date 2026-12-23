
function startListening() {
  if (busy) return;

  if (!SpeechRecognition) {
    setUI("", "Tap to Talk", "MIC NOT SUPPORTED");
    return;
  }

  if (activeRec) return;

  unlockAudio();

  const rec = new SpeechRecognition();
  activeRec = rec;

  rec.lang = "en-US";
  rec.continuous = false;
  rec.interimResults = true;
  rec.maxAlternatives = 1;

  let finalText = "";
  let gotResult = false;

  rec.onstart = () => {
    setUI("listening", "Listening...", "LISTENING - SPEAK NOW");
  };

  rec.onresult = event => {
    let interim = "";

    for (let i = event.resultIndex; i < event.results.length; i++) {
      const transcript = event.results[i][0].transcript;

      if (event.results[i].isFinal) {
        finalText += transcript + " ";
        gotResult = true;
      } else {
        interim += transcript;
      }
    }

    st.textContent = interim
      ? "HEARING: " + interim
      : "LISTENING...";
  };

  rec.onerror = event => {
    console.error("Speech error:", event.error);

    if (activeRec === rec) activeRec = null;

    const errors = {
      "not-allowed": "MIC PERMISSION DENIED",
      "service-not-allowed": "MIC BLOCKED",
      "no-speech": "NO SPEECH DETECTED",
      "audio-capture": "MIC NOT FOUND",
      "network": "NETWORK ERROR"
    };

    setUI("", "Tap to Talk",
      errors[event.error] || "MIC ERROR: " + event.error);
  };

  rec.onend = async () => {
    if (activeRec === rec) activeRec = null;

    if (gotResult && finalText.trim()) {
      await processQuestion(finalText.trim());
    } else {
      setUI("", "Tap to Talk", "NO SPEECH - TRY AGAIN");
    }
  };

  try {
    rec.start();
  } catch (error) {
    activeRec = null;
    console.error(error);
    setUI("", "Tap to Talk", "MIC START ERROR");
  }
}
