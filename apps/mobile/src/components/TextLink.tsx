import { useRouter, type Href } from "expo-router";
import { Pressable } from "react-native";
import { Text } from "@/components/ui/text";
import { cn } from "@/lib/utils";

/** An in-text navigation link in the primary colour, 44 dp tall. */
export function TextLink({ href, children, className }: { href: Href; children: string; className?: string }) {
  const router = useRouter();
  return (
    <Pressable onPress={() => router.push(href)} accessibilityRole="link" className="min-h-11 justify-center">
      <Text className={cn("text-primary", className)}>{children}</Text>
    </Pressable>
  );
}
