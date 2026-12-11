
import express from "express";
import cors from "cors";
import dotenv from "dotenv";
import { connectDB } from "./config/db.js";
import cusRouter from "./routes/customerRoute.js";

dotenv.config();

connectDB();

const app = express();

const allowedOrigins = [
  "http://localhost:8081",
  "http://127.0.0.1:8081",
  "http://localhost:5173",

  // Existing frontend
  "https://auto-flow-manager-88ow.vercel.app",

  // New mobile PWA deployment
  "https://autoflowmanager-mobile-3r53-p8bwj5fb6-jgn.vercel.app",
];

app.use(
  cors({
    origin: (origin, callback) => {
      // Allow native mobile clients and requests without Origin
      if (!origin || allowedOrigins.includes(origin)) {
        return callback(null, true);
      }

      console.log("Blocked CORS origin:", origin);
      return callback(new Error("Not allowed by CORS"));
    },
    methods: ["GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"],
    allowedHeaders: ["Content-Type", "Authorization"],
    credentials: true,
    optionsSuccessStatus: 204,
  })
);

app.use(express.json());

app.use("/api", cusRouter);

const PORT = process.env.PORT || 5000;

app.listen(PORT, () => {
  console.log(`Server running on port ${PORT}`);
});
