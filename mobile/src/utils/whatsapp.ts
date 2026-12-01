
import { Linking, Platform } from "react-native";

export async function openWhatsApp(
  phone: string,
  message: string,
): Promise<void> {
  let cleanPhone = String(phone || "").replace(/\D/g, "");

  if (cleanPhone.length === 10) {
    cleanPhone = `91${cleanPhone}`;
  }

  if (!/^\d{10,15}$/.test(cleanPhone)) {
    throw new Error("Invalid WhatsApp phone number.");
  }

  const url = `https://wa.me/${cleanPhone}?text=${encodeURIComponent(message)}`;

  if (Platform.OS === "web") {
    // Same-window navigation avoids async popup blocking in iOS PWA.
    window.location.assign(url);
    return;
  }

  await Linking.openURL(url);
}
