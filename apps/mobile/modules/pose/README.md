# @openphysio/pose

A thin vision-camera v5 frame-processor plugin around MediaPipe Tasks `PoseLandmarker`, Android only.
It is a Nitro module: the spec is `src/specs/PoseLandmarker.nitro.ts`, the Kotlin implementation is in
`android/src/main/java/.../HybridPoseLandmarker.kt`, and `nitrogen/generated/` is generated code.

Production use (A12) goes through `apps/mobile/src/assessment/camera` (`usePoseCamera`, `CameraTest`): default model
`lite` (`DEFAULT_POSE_MODEL`; about 28 pose fps on the Pixel 8a GPU delegate in the A10 run), camera active only while
the screen is focused, the app is in the foreground and the test is running; model-load and camera-session errors are
shown on screen. `unflatten()` turns the flat arrays into landmark objects for `@openphysio/core` pose maths.

```ts
const landmarker = createPoseLandmarker(); // lite, GPU first
const frameOutput = useFrameOutput({
  pixelFormat: "rgb",
  onFrame(frame) {
    "worklet";
    const result = landmarker.detect(frame); // newest result since the last call, or undefined
    frame.dispose();
  },
});
```

- Running mode `LIVE_STREAM`: `detect()` copies the frame into one reused Bitmap (unpadded RGBA rows; otherwise
  CameraX `toBitmap()`), calls `detectAsync()` and returns the newest result that arrived since the previous call
  (atomic hand-off). MediaPipe drops frames while busy.
- GPU delegate first, CPU fallback on init or run-time error. The delegate in use is in every result.
- Each result: 33 landmarks x (x, y, z, visibility, presence), the same for world landmarks (metres),
  the upright image size, the source frame time (uptime ms), inference ms (detectAsync to result), camera fps and
  pose fps.
- Frames are processed in memory only; production screens save nothing (the dev Record button below is the
  exception). Saving clips is the opt-in setting `assessment.saveClips`
  (default off); nothing implements saving yet.
- Dev screens: `apps/mobile/src/app/dev/pose.tsx` (`openphysio://dev/pose`) for diagnostics and
  `apps/mobile/src/app/dev/measure.tsx` (`openphysio://dev/measure`) for CameraTest and the Inclinometer; debug
  builds, or builds bundled with `EXPO_PUBLIC_POSE_SPIKE=1`.

## Session recording (dev only, Android 10+)

The pose screen's Record button (A10b) records the camera feed with vision-camera's own video output
(`useVideoOutput`, CameraX `VideoCapture`, H.264 MP4, 4:3 like the frame output, no audio, no skeleton) bound next to
the frame output (`ImageAnalysis`), so there is no screen-capture consent. If the camera fails with both bound, the
screen drops the video output, says so and keeps pose detection running.

`createRecordingFiles()` (spec `src/specs/RecordingFiles.nitro.ts`, Kotlin `HybridRecordingFiles.kt`) moves the
finished video to `Movies/OpenPhysio/<name>.mp4`, writes text to `Download/OpenPhysio/<name>` (both through
MediaStore, no storage permission), shares both, and exposes `uptimeMs()`, the clock of `PoseResult.frameTimeMs`.
`<name>.json` holds a header (device, model, delegate, start time, image and video size, duration, clock notes) and
one entry per pose result (`recording.ts`: `appendEntry`, `sessionLog`, capped at `MAX_LOG_ENTRIES`), with `t_ms` on
the video's timeline so the skeleton can be redrawn offline.

## Regenerating the bindings

After changing the spec: `npx -y nitrogen@0.37.2` in this folder, then commit `nitrogen/generated`.

## Models and licences

| File | Size | Source |
| --- | --- | --- |
| `pose_landmarker_lite.task` | 5,777,746 bytes (5.5 MiB) | `https://storage.googleapis.com/mediapipe-models/pose_landmarker/pose_landmarker_lite/float16/1/pose_landmarker_lite.task` |
| `pose_landmarker_full.task` | 9,398,198 bytes (9.0 MiB) | `https://storage.googleapis.com/mediapipe-models/pose_landmarker/pose_landmarker_full/float16/1/pose_landmarker_full.task` |

The models are not committed. Gradle task `downloadPoseModels` fetches them from Google's official
MediaPipe model storage into `android/build/generated/pose-models` before the build and checks their MD5.

- MediaPipe Tasks (`com.google.mediapipe:tasks-vision:1.2.3`) and the pose landmarker models:
  Apache License 2.0 (Google). Overview: https://ai.google.dev/edge/mediapipe/solutions/vision/pose_landmarker
- react-native-vision-camera v5, react-native-nitro-modules: MIT.
- No YOLO or other AGPL code.
