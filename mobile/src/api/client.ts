import axios from "axios";
import { storage } from "@/utils/storage";

export const API_BASE_URL = "https://autoflow-manager.onrender.com/api";

export const api = axios.create({
  baseURL: API_BASE_URL,

  // Render server response-ku 60 seconds wait pannum
  timeout: 60000,

  headers: {
    "Content-Type": "application/json",
  },
});

// REQUEST INTERCEPTOR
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

// RESPONSE INTERCEPTOR
api.interceptors.response.use(
  (response) => {
    console.log("API SUCCESS:", response.config.url, response.status);

    return response;
  },
  (error) => {
    if (error.code === "ECONNABORTED") {
      console.error(
        "API TIMEOUT:",
        error.config?.url,
        "Server response time exceeded 60 seconds",
      );
    } else if (error.response) {
      console.error(
        "API SERVER ERROR:",
        error.config?.url,
        error.response.status,
        error.response.data,
      );
    } else {
      console.error("API NETWORK ERROR:", error.config?.url, error.message);
    }

    return Promise.reject(error);
  },
);
