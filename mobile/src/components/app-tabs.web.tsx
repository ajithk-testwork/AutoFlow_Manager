import {
  Tabs,
  TabList,
  TabTrigger,
  TabSlot,
  TabTriggerSlotProps,
  TabListProps,
} from "expo-router/ui";

import { Pressable, View, StyleSheet } from "react-native";

import { ThemedText } from "./themed-text";
import { ThemedView } from "./themed-view";

import { Spacing, MaxContentWidth } from "@/constants/theme";

export default function AppTabs() {
  return (
    <Tabs>
      {/* Screen content */}
      <TabSlot style={styles.tabSlot} />

      {/* Bottom navigation */}
      <TabList asChild>
        <CustomTabList>
          <TabTrigger name="index" href="/(tabs)" asChild>
            <TabButton>Home</TabButton>
          </TabTrigger>

          <TabTrigger name="customers" href="/(tabs)/customers" asChild>
            <TabButton>Customers</TabButton>
          </TabTrigger>

          <TabTrigger name="payments" href="/(tabs)/payments" asChild>
            <TabButton>Payments</TabButton>
          </TabTrigger>

          <TabTrigger name="history" href="/(tabs)/history" asChild>
            <TabButton>History</TabButton>
          </TabTrigger>

          <TabTrigger name="employees" href="/(tabs)/employees" asChild>
            <TabButton>Employees</TabButton>
          </TabTrigger>

          <TabTrigger name="settings" href="/(tabs)/settings" asChild>
            <TabButton>Settings</TabButton>
          </TabTrigger>
        </CustomTabList>
      </TabList>
    </Tabs>
  );
}

function TabButton({ children, isFocused, ...props }: TabTriggerSlotProps) {
  return (
    <Pressable
      {...props}
      style={({ pressed }) => [styles.tabButton, pressed && styles.pressed]}
    >
      <ThemedView
        type={isFocused ? "backgroundSelected" : "backgroundElement"}
        style={styles.tabButtonView}
      >
        <ThemedText
          type="small"
          themeColor={isFocused ? "text" : "textSecondary"}
          numberOfLines={1}
        >
          {children}
        </ThemedText>
      </ThemedView>
    </Pressable>
  );
}

function CustomTabList(props: TabListProps) {
  return (
    <View {...props} style={[props.style, styles.tabListContainer]}>
      <ThemedView type="backgroundElement" style={styles.innerContainer}>
        {props.children}
      </ThemedView>
    </View>
  );
}

const styles = StyleSheet.create({
  tabSlot: {
    flex: 1,
    paddingBottom: 82,
  },

  tabListContainer: {
    position: "absolute",
    bottom: 0,
    left: 0,
    right: 0,
    width: "100%",
    paddingHorizontal: Spacing.three,
    paddingTop: Spacing.two,
    paddingBottom: Spacing.three,
    alignItems: "center",
  },

  innerContainer: {
    width: "100%",
    maxWidth: MaxContentWidth,
    paddingVertical: Spacing.two,
    paddingHorizontal: Spacing.two,
    borderRadius: Spacing.five,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-around",
    gap: Spacing.one,
  },

  tabButton: {
    flex: 1,
    minWidth: 0,
  },

  tabButtonView: {
    paddingVertical: Spacing.two,
    paddingHorizontal: Spacing.one,
    borderRadius: Spacing.three,
    alignItems: "center",
    justifyContent: "center",
  },

  pressed: {
    opacity: 0.7,
  },
});
