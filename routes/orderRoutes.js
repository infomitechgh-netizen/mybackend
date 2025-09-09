import express from "express";
import { createOrder, getOrders, refillOrder, getTotalOrdersCount, submitOrderToDripFeed, getActiveOrdersCount, getCompletedOrdersCount } from "../controllers/orderController.js";
import { authenticate } from "../middlewares/authMiddleware.js";

const router = express.Router();

router.post("/", authenticate, createOrder);
router.get("/", authenticate, getOrders);
router.post("/:id/refill", authenticate, refillOrder);
router.post("/:id/submit", authenticate, submitOrderToDripFeed);

// ✅ New route to fetch active orders count
router.get("/active-count", authenticate, getActiveOrdersCount);
// ✅ New route to fetch completed orders count
router.get("/completed-count", authenticate, getCompletedOrdersCount);
// ✅ New route to fetch total orders count
router.get("/total-count", authenticate, getTotalOrdersCount);


export default router;
