package com.margelo.nitro.openphysio.pose

import androidx.annotation.Keep
import com.facebook.proguard.annotations.DoNotStrip

@DoNotStrip
@Keep
class HybridPoseLandmarkerFactory : HybridPoseLandmarkerFactorySpec() {
  @DoNotStrip
  @Keep
  override fun create(
    model: PoseModel,
    preferGpu: Boolean,
  ): HybridPoseLandmarkerSpec = HybridPoseLandmarker(model, preferGpu)
}
