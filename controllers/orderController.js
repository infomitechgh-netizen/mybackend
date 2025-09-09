import pool from "../config/db.js";
import axios from "axios";

// ----------------------
// Create a new order
// ----------------------
export const createOrder = async (req, res) => {
  try {
    const { service_id, link, quantity, price } = req.body;

    const [result] = await pool.query(
      "INSERT INTO orders (user_id, service_id, link, quantity, status, price, start_count, remains, refill_count) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)",
      [req.user.id, service_id, link, quantity, "pending", price, quantity, quantity, 0]
    );

    // Emit socket event for this user
    const io = req.app.get("io");
    io.emit("orderUpdated", { userId: req.user.id });

    res.status(201).json({ id: result.insertId, message: "Order created successfully" });
  } catch (error) {
    console.error("Error creating order:", error);
    res.status(500).json({ message: "Failed to create order" });
  }
};

// ----------------------
// Fetch all orders
// ----------------------
export const getOrders = async (req, res) => {
  try {
    let query = `
      SELECT o.id, o.link, o.quantity, o.start_count, o.remains, o.status, o.price, o.created_at,
             o.refill_count, o.dripfeed_id, s.name AS service, u.name AS user_name, o.user_id
      FROM orders o
      LEFT JOIN services s ON o.service_id = s.id
      LEFT JOIN users u ON o.user_id = u.id
    `;
    const params = [];

    if (req.user.role !== "admin") {
      query += " WHERE o.user_id = ?";
      params.push(req.user.id);
    }

    query += " ORDER BY o.created_at DESC";

    const [rows] = await pool.query(query, params);
    res.json(rows);
  } catch (error) {
    console.error("Error fetching orders:", error);
    res.status(500).json({ message: "Failed to fetch orders" });
  }
};

// ----------------------
// Refill an order
// ----------------------
export const refillOrder = async (req, res) => {
  try {
    const orderId = req.params.id;

    const [rows] = await pool.query("SELECT * FROM orders WHERE id = ?", [orderId]);
    const order = rows[0];
    if (!order) return res.status(404).json({ message: "Order not found" });

    if (req.user.role !== "admin" && order.user_id !== req.user.id) {
      return res.status(403).json({ message: "You are not allowed to refill this order" });
    }

    const delivered = order.quantity - order.remains;
    const missing = order.quantity - delivered;

    if (missing <= 0) {
      return res.status(400).json({ message: "No refill needed, order is fully delivered" });
    }

    await pool.query(
      "UPDATE orders SET remains = ?, status = 'processing', refill_count = refill_count + 1, updated_at = NOW() WHERE id = ?",
      [missing, orderId]
    );

    const [updatedRows] = await pool.query("SELECT refill_count FROM orders WHERE id = ?", [orderId]);
    const updatedRefillCount = updatedRows[0].refill_count;

    // Emit socket event for this user
    const io = req.app.get("io");
    io.emit("orderUpdated", { userId: req.user.id });

    res.json({
      message: `Order refill started for ${missing} remaining items.`,
      refillCount: updatedRefillCount,
    });
  } catch (error) {
    console.error("Refill error:", error);
    res.status(500).json({ message: "Failed to refill order" });
  }
};

// ----------------------
// Get active orders count for a user
// ----------------------
export const getActiveOrdersCount = async (req, res) => {
  try {
    const userId = req.user.id;

    const [rows] = await pool.query(
      "SELECT COUNT(*) AS active_count FROM orders WHERE user_id = ? AND status IN ('pending', 'processing')",
      [userId]
    );

    res.json({ activeCount: rows[0].active_count });
  } catch (error) {
    console.error("Error fetching active orders:", error);
    res.status(500).json({ message: "Failed to fetch active orders" });
  }
};

// ----------------------
// Get completed orders count for a user
// ----------------------
export const getCompletedOrdersCount = async (req, res) => {
  try {
    const userId = req.user.id;

    const [rows] = await pool.query(
      "SELECT COUNT(*) AS completed_count FROM orders WHERE user_id = ? AND LOWER(status) = 'completed'",
      [userId]
    );

    res.json({ completedCount: rows[0].completed_count });
  } catch (error) {
    console.error("Error fetching completed orders:", error);
    res.status(500).json({ message: "Failed to fetch completed orders" });
  }
};

// ----------------------
// Get total orders count for a user
// ----------------------
export const getTotalOrdersCount = async (req, res) => {
  try {
    const userId = req.user.id;

    const [rows] = await pool.query(
      "SELECT COUNT(*) AS total_count FROM orders WHERE user_id = ?",
      [userId]
    );

    res.json({ totalCount: rows[0].total_count });
  } catch (error) {
    console.error("Error fetching total orders:", error);
    res.status(500).json({ message: "Failed to fetch total orders" });
  }
};

// ----------------------
// Submit order to DripFeedPanel (Admin only)
// ----------------------
export const submitOrderToDripFeed = async (req, res) => {
  try {
    const orderId = req.params.id;

    const [rows] = await pool.query("SELECT * FROM orders WHERE id = ?", [orderId]);
    const order = rows[0];
    if (!order) return res.status(404).json({ message: "Order not found" });

    if (req.user.role !== "admin") {
      return res.status(403).json({ message: "Only admin can submit orders to DripFeedPanel" });
    }

    if (order.dripfeed_id) {
      return res.status(400).json({ message: "Order already submitted to DripFeedPanel" });
    }

    const [serviceRows] = await pool.query("SELECT * FROM services WHERE id = ?", [order.service_id]);
    const service = serviceRows[0];
    if (!service) return res.status(404).json({ message: "Service not found" });

    const payload = new URLSearchParams();
    payload.append("key", process.env.DRIPFEED_API_KEY);
    payload.append("action", "add");
    payload.append("service", service.id);
    payload.append("link", order.link);
    payload.append("quantity", order.quantity);

    const response = await axios.post(process.env.DRIPFEED_API_URL, payload);

    if (!response.data.order) {
      return res.status(400).json({ message: "Failed to submit order", data: response.data });
    }

    const dripfeedId = response.data.order;

    await pool.query("UPDATE orders SET dripfeed_id = ?, status = 'processing' WHERE id = ?", [
      dripfeedId,
      orderId,
    ]);

    // Emit socket event for this user
    const io = req.app.get("io");
    io.emit("orderUpdated", { userId: req.user.id });

    res.json({ message: "Order submitted to DripFeedPanel", dripfeed_id: dripfeedId });
  } catch (error) {
    console.error("Error submitting order:", error);
    res.status(500).json({ message: "Internal server error", error: error.message });
  }
};
