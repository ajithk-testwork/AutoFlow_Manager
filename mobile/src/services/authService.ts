
import { storage } from "@/utils/storage";
import { api } from "../api/client";

const TOKEN_KEY = "autoflow_token";

export interface LoginInput {
  email: string;
  password: string;
}

export interface RegisterInput {
  businessName: string;
  ownerName: string;
  email: string;
  whatsapp: string;
  password: string;
  upiId?: string;
}

export async function registerUser(input: RegisterInput) {
  try {
    const response = await api.post("/register", input);
    return response.data;
  } catch (error: any) {
    console.log("REGISTER ERROR:", error.response?.data || error.message);

    throw new Error(
      error.response?.data?.message ||
        error.message ||
        "Registration failed. Try again."
    );
  }
}

export async function loginUser(input: LoginInput) {
  try {
    const response = await api.post("/login", input);

    console.log("LOGIN STATUS:", response.status);
    console.log("LOGIN RESPONSE:", response.data);

    const token = response.data?.token;
    const tenant = response.data?.tenant;

    if (!token || typeof token !== "string") {
      console.error("LOGIN TOKEN MISSING:", response.data);
      throw new Error("Login response-la token kidaikkala.");
    }

    await storage.setItem(TOKEN_KEY, token);

    const savedToken = await storage.getItem(TOKEN_KEY);

    if (!savedToken) {
      throw new Error("Login token storage failed.");
    }

    return {
      token,
      user: {
        id: tenant?._id,
        businessName: tenant?.businessName,
        ownerName: tenant?.ownerName,
        email: tenant?.email,
        whatsapp: tenant?.whatsapp,
      },
    };
  } catch (error: any) {
    console.log(
      "LOGIN ERROR:",
      error.response?.data || error.message
    );

    throw new Error(
      error.response?.data?.message ||
        error.message ||
        "Login failed. Try again."
    );
  }
}

export async function getSavedToken() {
  return storage.getItem(TOKEN_KEY);
}

export async function logoutUser() {
  try {
    await api.post("/logout");
  } finally {
    await storage.removeItem(TOKEN_KEY);
  }
}
