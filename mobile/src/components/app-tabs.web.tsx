import {
  Tabs,
  TabList,
  TabTrigger,
  TabSlot,
  TabTriggerSlotProps,
  TabListProps,
} from "expo-router/ui";

import { Pressable, View, StyleSheet, Text } from "react-native";

import { useSafeAreaInsets } from "react-native-safe-area-context";

import {
  Home,
  Users,
  CreditCard,
  History,
  UserRound,
  Settings,
  ChartNoAxesCombined,
} from "lucide-react-native";

type TabButtonProps = TabTriggerSlotProps & {
  label: string;
  Icon: React.ComponentType<any>;
};

export default function AppTabs() {
  const insets = useSafeAreaInsets();

  return (
    <Tabs>
      <TabSlot
        style={[
          styles.tabSlot,
          {
            paddingBottom: 82 + Math.max(insets.bottom, 8),
          },
        ]}
      />

      <TabList asChild>
        <CustomTabList>
          <TabTrigger name="index" href="/(tabs)" asChild>
            <TabButton label="Home" Icon={Home} />
          </TabTrigger>

          <TabTrigger name="customers" href="/(tabs)/customers" asChild>
            <TabButton label="Customers" Icon={Users} />
          </TabTrigger>

          <TabTrigger name="payments" href="/(tabs)/payments" asChild>
            <TabButton label="Payments" Icon={CreditCard} />
          </TabTrigger>

          <TabTrigger name="history" href="/(tabs)/history" asChild>
            <TabButton label="History" Icon={History} />
          </TabTrigger>

          <TabTrigger name="employees" href="/(tabs)/employees" asChild>
            <TabButton label="Employees" Icon={UserRound} />
          </TabTrigger>

          <TabTrigger name="report" href="/(tabs)/report" asChild>
            <TabButton label="Report" Icon={ChartNoAxesCombined} />
          </TabTrigger>

          <TabTrigger name="settings" href="/(tabs)/settings" asChild>
            <TabButton label="Settings" Icon={Settings} />
          </TabTrigger>
        </CustomTabList>
      </TabList>
    </Tabs>
  );
}

function TabButton({ label, Icon, isFocused, ...props }: TabButtonProps) {
  return (
    <Pressable
      {...props}
      accessibilityRole="tab"
      accessibilityLabel={label}
      accessibilityState={{ selected: isFocused }}
      style={({ pressed }) => [styles.tabButton, pressed && styles.pressed]}
    >
      <View style={[styles.tabButtonView, isFocused && styles.selectedTab]}>
        <Icon
          size={18}
          color={isFocused ? "#60A5FA" : "#94A3B8"}
          strokeWidth={2}
        />

        <Text
          numberOfLines={1}
          adjustsFontSizeToFit
          minimumFontScale={0.75}
          style={[
            styles.tabLabel,
            { color: isFocused ? "#60A5FA" : "#CBD5E1" },
          ]}
        >
          {label}
        </Text>
      </View>
    </Pressable>
  );
}

function CustomTabList(props: TabListProps) {
  const insets = useSafeAreaInsets();

  return (
    <View
      {...props}
      style={[
        styles.tabListContainer,
        {
          paddingBottom: Math.max(insets.bottom, 10),
        },
      ]}
    >
      <View style={styles.innerContainer}>{props.children}</View>
    </View>
  );
}

const styles = StyleSheet.create({
  tabSlot: {
    flex: 1,
    backgroundColor: "#FFFFFF",
    borderWidth: 0,
  },

  tabListContainer: {
    position: "absolute",
    left: 0,
    right: 0,
    bottom: 0,
    width: "100%",
    paddingHorizontal: 10,
    paddingTop: 8,
    alignItems: "center",
    backgroundColor: "#FFFFFF",
  },

  innerContainer: {
    width: "100%",
    maxWidth: 600,
    minHeight: 62,
    backgroundColor: "#17191D",
    borderRadius: 24,
    paddingHorizontal: 3,
    paddingVertical: 5,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },

  tabButton: {
    flex: 1,
    minWidth: 0,
  },

  tabButtonView: {
    minHeight: 48,
    alignItems: "center",
    justifyContent: "center",
    borderRadius: 16,
    paddingHorizontal: 0,
    paddingVertical: 4,
    gap: 3,
  },

  selectedTab: {
    backgroundColor: "#30343A",
  },

  tabLabel: {
    fontSize: 8,
    fontWeight: "600",
    textAlign: "center",
    flexShrink: 1,
    includeFontPadding: false,
  },

  pressed: {
    opacity: 0.65,
  },
});
