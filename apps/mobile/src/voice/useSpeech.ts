import { ExpoSpeechRecognitionModule, useSpeechRecognitionEvent } from "expo-speech-recognition";
import { useCallback, useEffect, useRef, useState } from "react";
import { loadOffDevice } from "./settings";

export type SpeechState = "idle" | "listening" | "unavailable";

/**
 * Hold-to-talk speech recognition. On-device only unless the user allowed off-device in settings: with no on-device
 * model and the setting off, voice is unavailable (it never falls back silently). `onEnd` gets the final transcript.
 */
export function useSpeech(onEnd: (transcript: string) => void) {
  const [listening, setListening] = useState(false);
  const [heard, setHeard] = useState("");
  const [offDevice, setOffDevice] = useState(false);
  const last = useRef("");
  const end = useRef(onEnd);
  end.current = onEnd;
  useEffect(() => void loadOffDevice().then(setOffDevice), []);

  let available = false;
  try {
    available = ExpoSpeechRecognitionModule.isRecognitionAvailable() && (offDevice || ExpoSpeechRecognitionModule.supportsOnDeviceRecognition());
  } catch {
    /* module missing: mic stays disabled */
  }

  useSpeechRecognitionEvent("result", (e) => {
    last.current = e.results[0]?.transcript ?? "";
    setHeard(last.current);
  });
  useSpeechRecognitionEvent("error", () => setListening(false));
  useSpeechRecognitionEvent("end", () => {
    setListening(false);
    if (last.current.trim()) end.current(last.current);
  });

  const start = useCallback(async () => {
    const perm = await ExpoSpeechRecognitionModule.requestPermissionsAsync();
    if (!perm.granted) return;
    last.current = "";
    setHeard("");
    setListening(true);
    ExpoSpeechRecognitionModule.start({ lang: "en-US", interimResults: true, requiresOnDeviceRecognition: !offDevice });
  }, [offDevice]);
  const stop = useCallback(() => ExpoSpeechRecognitionModule.stop(), []);
  const reset = useCallback(() => setHeard(""), []);

  return { available, listening, heard, start, stop, reset };
}
