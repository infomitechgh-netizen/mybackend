// backend/server.js
import express from "express";
import dotenv from "dotenv";
import cors from "cors";
import http from "http";
import { Server } from "socket.io";

import walletRoutes from "./routes/walletRoutes.js";
import authRoutes from "./routes/authRoutes.js";
import settingsRoutes from "./routes/settingsRoutes.js";
import orderRoutes from "./routes/orderRoutes.js";
import serviceRoutes from "./routes/serviceRoutes.js";
import { useRoutes } from "react-router-dom";
import dripfeedRoutes from "./routes/dripfeedRoutes.js";

dotenv.config();

const app = express();
const server = http.createServer(app); // Wrap Express with HTTP server

// Initialize Socket.IO
const io = new Server(server, {
  cors: { origin: "*" },
});

// Make io accessible in routes/controllers
app.set("io", io);

app.use(cors());
app.use(express.json());

// Routes
app.use("/api/auth", authRoutes);
app.use("/api/orders", orderRoutes);
app.use("/api/wallet", walletRoutes);
app.use("/api/user/settings", settingsRoutes);
app.use("/api/services", serviceRoutes);
app.use("/api/user", useRoutes);
app.use("/api/dripfeed", dripfeedRoutes);

// Listen for Socket connections
io.on("connection", (socket) => {
  console.log("A user connected:", socket.id);
  socket.on("disconnect", () => console.log("User disconnected:", socket.id));
});

const PORT = process.env.PORT || 5000;
server.listen(PORT, () => console.log(`Server running on port ${PORT}`));
