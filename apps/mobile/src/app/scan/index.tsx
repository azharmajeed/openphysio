import TextRecognition from "@react-native-ml-kit/text-recognition";
import { useRouter } from "expo-router";
import { useState } from "react";
import { View } from "react-native";
import DocumentScanner from "react-native-document-scanner-plugin";
import { Choice } from "@/components/Choice";
import { Button } from "@/components/ui/button";
import { Text } from "@/components/ui/text";
import { uploadScan } from "../../scan/api";
import { SCAN_KINDS, type ScanKind } from "../../scan/scan";

export default function ImportScan() {
  const router = useRouter();
  const [kind, setKind] = useState<ScanKind>("medical");
  const [step, setStep] = useState<string>();
  const [err, setErr] = useState<string>();

  async function go() {
    setErr(undefined);
    try {
      setStep("Scanning...");
      const { scannedImages } = await DocumentScanner.scanDocument({ maxNumDocuments: 1 });
      const uri = scannedImages?.[0];
      if (!uri) return setStep(undefined); // cancelled
      setStep("Reading text on this phone...");
      const { text } = await TextRecognition.recognize(uri);
      setStep("Uploading to your server...");
      const scan = await uploadScan({ uri, name: "scan.jpg", type: "image/jpeg" }, kind, text);
      setStep(undefined);
      router.replace({ pathname: "/scan/[id]", params: { id: scan.id } });
    } catch (e) {
      setStep(undefined);
      setErr(e instanceof Error ? e.message : "Import failed");
    }
  }

  return (
    <View className="flex-1 gap-3 bg-background px-5 pt-4">
      <Text variant="title">What are you scanning?</Text>
      <Choice options={SCAN_KINDS} value={kind} onChange={setKind} label="Scan kind" />
      <Button size="xl" onPress={() => void go()} disabled={!!step}>
        <Text>{step ?? "Scan"}</Text>
      </Button>
      <Text variant="muted">
        Text is read on this phone. The picture goes only to your own server, and nothing is saved until you approve it.
      </Text>
      {err ? <Text className="text-stop">{err}</Text> : null}
    </View>
  );
}
