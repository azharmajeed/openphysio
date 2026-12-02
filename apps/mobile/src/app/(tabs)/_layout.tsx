import { Ionicons } from "@expo/vector-icons";
import { Link, Tabs } from "expo-router";
import { ChartColumn, Settings, type LucideIcon } from "lucide-react-native";
import { colors } from "@openphysio/ui-tokens";
import { useUniwind } from "uniwind";
import { Icon } from "@/components/ui/icon";

/** UI configuration: one tab per entry, with its title and Ionicons name. */
const tabs = [
  { name: "index", title: "Today", icon: "today-outline" },
  { name: "plan", title: "Plan", icon: "calendar-outline" },
  { name: "coach", title: "Coach", icon: "chatbubble-ellipses-outline" },
  { name: "learn", title: "Learn", icon: "book-outline" },
  { name: "profile", title: "Profile", icon: "person-outline" },
] as const;

// The colour is read here and passed down so the header options change with the theme (the header does not re-render on its own).
const HeaderIcon = ({ href, icon, label, color }: { href: "/progress" | "/settings"; icon: LucideIcon; label: string; color: string }) => (
  <Link href={href} accessibilityLabel={label} style={{ marginHorizontal: 8 }}>
    <Icon as={icon} size={22} color={color} />
  </Link>
);

export default function TabsLayout() {
  const color = colors[useUniwind().theme === "dark" ? "dark" : "light"].foreground;
  return (
    <Tabs
      screenOptions={{
        headerRight: () => (
          <>
            <HeaderIcon href="/progress" icon={ChartColumn} label="Progress" color={color} />
            <HeaderIcon href="/settings" icon={Settings} label="Settings" color={color} />
          </>
        ),
      }}
    >
      {tabs.map((t) => (
        <Tabs.Screen
          key={t.name}
          name={t.name}
          options={{
            title: t.title,
            tabBarIcon: ({ color, size }) => <Ionicons name={t.icon} color={String(color)} size={size} />,
          }}
        />
      ))}
    </Tabs>
  );
}
