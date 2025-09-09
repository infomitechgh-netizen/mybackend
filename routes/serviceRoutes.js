// backend/routes/serviceRoutes.js
import express from "express";
import { getServices } from "../controllers/serviceController.js";
import { authenticate } from "../middlewares/authMiddleware.js";

const router = express.Router();

router.get("/", authenticate, getServices);
router.post("/", authenticate);

export default router;
