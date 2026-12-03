import type { HybridObject } from "react-native-nitro-modules";

/**
 * Dev-only file helpers for camera session recordings (Android 10+). Videos go to `Movies/OpenPhysio/<name>`
 * and text to `Download/OpenPhysio/<name>` via MediaStore, so they show in Photos / Files without a storage
 * permission. The video itself is recorded by vision-camera's video output (no screen-capture consent).
 */
export interface RecordingFiles extends HybridObject<{ android: "kotlin" }> {
  /** `SystemClock.uptimeMillis()`: the clock of `PoseResult.frameTimeMs`. */
  uptimeMs(): number;
  /** Moves a finished video file (filesystem path) to `Movies/OpenPhysio/<name>`. Resolves its content URI. */
  saveVideo(path: string, name: string): Promise<string>;
  /** Writes `text` to `Download/OpenPhysio/<name>`. Resolves its content URI. */
  saveText(name: string, mimeType: string, text: string): Promise<string>;
  /** Opens the Android share sheet for content URIs returned by saveVideo() or saveText(). */
  share(uris: string[]): void;
}
