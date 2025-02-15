interface Window {
  webkitAudioContext: typeof AudioContext;
  webkitSpeechRecognition: {
    new(): SpeechRecognition;
  };
}

interface MediaDevices {
  getDisplayMedia(constraints?: DisplayMediaStreamConstraints): Promise<MediaStream>;
}

interface DisplayMediaStreamConstraints {
  audio?: boolean | MediaTrackConstraints & {
    preferCurrentTab?: boolean;
  };
  video?: boolean | MediaTrackConstraints;
  preferCurrentTab?: boolean;
  systemAudio?: 'include' | 'exclude';
}
