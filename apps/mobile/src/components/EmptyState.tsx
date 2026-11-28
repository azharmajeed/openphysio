import type { LucideIcon } from "lucide-react-native";
import { Inbox, TriangleAlert } from "lucide-react-native";
import { View } from "react-native";
import { Button } from "@/components/ui/button";
import { Icon } from "@/components/ui/icon";
import { Text } from "@/components/ui/text";
import { cn } from "@/lib/utils";

type Props = { message: string; icon?: LucideIcon; action?: { label: string; onPress: () => void }; className?: string };

function Notice({ message, icon, action, className, tone }: Props & { tone: string }) {
  return (
    <View className={cn("items-center gap-3 p-6", className)}>
      <Icon as={icon ?? Inbox} className={cn("size-8", tone)} />
      <Text className="text-center">{message}</Text>
      {action && (
        <Button variant="outline" size="sm" onPress={action.onPress}>
          <Text>{action.label}</Text>
        </Button>
      )}
    </View>
  );
}

/** Icon, one line, optional action. */
export const EmptyState = (p: Props) => <Notice {...p} tone="text-muted-foreground" />;

/** Same shape in the stop colour (errors are state, not decoration). */
export const ErrorState = (p: Props) => <Notice {...p} icon={p.icon ?? TriangleAlert} tone="text-stop" />;
