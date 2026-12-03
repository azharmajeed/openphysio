# MediaPipe tasks read protobuf-lite fields by name (reflection). R8 renames or strips
# them in minified release builds ("Field platform_ for ... not found"), so keep them.
-keep class com.google.mediapipe.** { *; }
-keep class * extends com.google.protobuf.GeneratedMessageLite { *; }
-keep class com.google.protobuf.** { *; }
-dontwarn com.google.mediapipe.**
-dontwarn com.google.protobuf.**
# Flogger (used by MediaPipe) finds its caller by walking the stack; renamed classes break it
# ("no caller found on the stack").
-keep class com.google.common.flogger.** { *; }
-dontwarn com.google.common.flogger.**
