
import axios from "axios";
import { storage } from "@/utils/storage";

export const API_BASE_URL =
  "https://autoflow-manager.onrender.com/api";

export const api = axios.create({
  baseURL: API_BASE_URL,
  timeout: 15000,
  headers: {
    "Content-Type": "application/json",
  },
});

api.interceptors.request.use(
  async (config) => {
    try {
      console.log("API REQUEST:", config.url);

      const token = await storage.getItem("autoflow_token");

      if (token) {
        config.headers.Authorization = `Bearer ${token}`;
      }

      return config;
    } catch (error) {
      console.error("Token storage error:", error);
      return Promise.reject(error);
    }
  },
  (error) => Promise.reject(error),
);

api.interceptors.response.use(
  (response) => {
    console.log("API SUCCESS:", response.config.url, response.status);
    return response;
  },
  (error) => {
    console.error(
      "API FAILED:",
      error.config?.url,
      error.response?.status,
      error.message,
    );

    return Promise.reject(error);
  },
);
