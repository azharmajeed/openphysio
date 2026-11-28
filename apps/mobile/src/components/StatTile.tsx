import { TrendingDown, TrendingUp } from "lucide-react-native";
import { View } from "react-native";
import { Card } from "@/components/ui/card";
import { Icon } from "@/components/ui/icon";
import { Text } from "@/components/ui/text";
import { cn } from "@/lib/utils";
import { stateText, type State } from "./state";

type Props = { value: string; label: string; trend?: "up" | "down"; state?: State; className?: string };

/** One big number, a small label, optional trend arrow and state colour. */
export function StatTile({ value, label, trend, state, className }: Props) {
  return (
    <Card className={cn("gap-1 px-4 py-4", className)} accessible accessibilityLabel={`${label}: ${value}`}>
      <View className="flex-row items-baseline gap-2">
        <Text className={cn("text-4xl font-bold", state && stateText[state])}>{value}</Text>
        {trend && <Icon as={trend === "up" ? TrendingUp : TrendingDown} className={cn("size-4", state ? stateText[state] : "text-muted-foreground")} />}
      </View>
      <Text variant="muted" className="text-xs">{label}</Text>
    </Card>
  );
}
