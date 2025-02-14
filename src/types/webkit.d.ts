interface Window {
  webkitAudioContext: typeof AudioContext;
  webkitSpeechRecognition: {
    new(): SpeechRecognition;
  };
}
