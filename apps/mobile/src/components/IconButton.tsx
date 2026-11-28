import type { LucideIcon } from "lucide-react-native";
import { Button, type ButtonProps } from "@/components/ui/button";
import { Icon } from "@/components/ui/icon";
import { cn } from "@/lib/utils";

type Props = Omit<ButtonProps, "children" | "size"> & { icon: LucideIcon; label: string };

/** 44 dp touch target around a 20 dp icon. `label` is the screen-reader name. */
export function IconButton({ icon, label, className, variant = "ghost", ...props }: Props) {
  return (
    <Button variant={variant} accessibilityLabel={label} className={cn("size-11 rounded-full", className)} {...props}>
      <Icon as={icon} className="size-5" />
    </Button>
  );
}
