import type { HybridObject } from "react-native-nitro-modules";

/**
 * Dev-only screen recorder (Android 10+): MediaProjection + MediaRecorder, H.264 MP4, no audio.
 * Videos go to `Movies/OpenPhysio/<name>.mp4` and text to `Download/OpenPhysio/<name>` via MediaStore,
 * so they show in Photos / Files without a storage permission.
 */
export interface ScreenRecorder extends HybridObject<{ android: "kotlin" }> {
  /** True between a successful start() and the end of the recording (stop() or the system stop chip). */
  readonly isRecording: boolean;
  /** Asks for screen-capture consent and starts recording. Resolves false if the user declines. */
  start(name: string): Promise<boolean>;
  /** Stops and finalises the video. Resolves its content URI. */
  stop(): Promise<string>;
  /** Writes `text` to `Download/OpenPhysio/<name>`. Resolves its content URI. */
  saveText(name: string, mimeType: string, text: string): Promise<string>;
  /** Opens the Android share sheet for content URIs returned by stop() or saveText(). */
  share(uris: string[]): void;
}
