type NetworkModule = { getNetworkStateAsync(): Promise<{ type?: string; isConnected?: boolean }> };

// Lazy, so a dev client built before expo-network was added still starts: the native module is simply missing.
// eslint-disable-next-line @typescript-eslint/no-require-imports
const load = (): NetworkModule => require("expo-network");

/** True only when the phone is connected over Wi-Fi. Module missing, cellular, offline or any error: false (never download). */
export async function isWifi(loader: () => NetworkModule = load): Promise<boolean> {
  try {
    const s = await loader().getNetworkStateAsync();
    return s.type === "WIFI" && s.isConnected === true;
  } catch {
    return false;
  }
}
