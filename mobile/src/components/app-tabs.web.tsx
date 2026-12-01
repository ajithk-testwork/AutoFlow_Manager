import {
  Tabs,
  TabList,
  TabTrigger,
  TabSlot,
  TabTriggerSlotProps,
  TabListProps,
} from "expo-router/ui";

import { Pressable, View, StyleSheet, Text } from "react-native";

import {
  Home,
  Users,
  CreditCard,
  History,
  UserRound,
  Settings,
} from "lucide-react-native";

type TabButtonProps = TabTriggerSlotProps & {
  label: string;
  Icon: React.ComponentType<any>;
};

export default function AppTabs() {
  return (
    <Tabs>
      <TabSlot
        style={[
          styles.tabSlot,
          {
            borderWidth: 0,
            borderBottomWidth: 0,
            outlineWidth: 0,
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
          size={19}
          color={isFocused ? "#60A5FA" : "#94A3B8"}
          strokeWidth={2}
        />

        <Text
          numberOfLines={1}
          adjustsFontSizeToFit
          minimumFontScale={0.8}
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
  return (
    <View {...props} style={styles.tabListContainer}>
      <View style={styles.innerContainer}>{props.children}</View>
    </View>
  );
}

const styles = StyleSheet.create({
  tabSlot: {
    flex: 1,
    paddingBottom: 82,
    borderWidth: 0,
    backgroundColor: "#FFFFFF",
  },

  tabListContainer: {
    position: "absolute",
    bottom: 0,
    left: 0,
    right: 0,
    width: "100%",
    paddingHorizontal: 8,
    paddingTop: 8,
    paddingBottom: 10,
    alignItems: "center",
    backgroundColor: "#FFFFFF",
    borderWidth: 0,
    borderTopWidth: 0,
    shadowColor: "transparent",
    shadowOpacity: 0,
    shadowRadius: 0,
    elevation: 0,
  },
  innerContainer: {
    width: "100%",
    maxWidth: 600,
    minHeight: 62,
    backgroundColor: "#17191D",
    borderRadius: 28,
    paddingHorizontal: 4,
    paddingVertical: 6,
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
    borderRadius: 18,
    paddingHorizontal: 1,
    paddingVertical: 5,
    gap: 4,
  },

  selectedTab: {
    backgroundColor: "#30343A",
  },

  tabLabel: {
    fontSize: 9,
    fontWeight: "600",
    textAlign: "center",
    flexShrink: 1,
  },

  pressed: {
    opacity: 0.65,
  },
});
