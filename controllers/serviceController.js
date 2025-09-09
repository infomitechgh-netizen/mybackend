import axios from "axios";
import qs from "qs";

const API_KEY = process.env.DRIPFEEDPANEL_KEY;
const BASE_URL = process.env.DRIPFEEDPANEL_URL;

export const getServices = async (req, res) => {
  try {
    const page = parseInt(req.query.page) || 1;
    const limit = parseInt(req.query.limit) || 6; // default 6 per page

    const response = await axios.post(
      BASE_URL,
      qs.stringify({
        key: API_KEY,
        action: "services",
      }),
      { headers: { "Content-Type": "application/x-www-form-urlencoded" } }
    );

    const rawServices = response.data?.result || response.data || [];

    const services = rawServices.map((s) => ({
      id: s.service,
      name: s.name,
      category: s.category,
      price: s.rate,
      min_quantity: s.min,
      max_quantity: s.max,
      refill: s.refill,
      cancel: s.cancel,
      status: "active", // default status
    }));

    // Pagination logic
    const startIndex = (page - 1) * limit;
    const endIndex = page * limit;
    const paginatedServices = services.slice(startIndex, endIndex);

    res.json({
      currentPage: page,
      totalPages: Math.ceil(services.length / limit),
      totalServices: services.length,
      services: paginatedServices,
    });
  } catch (err) {
    console.error(
      "Error fetching services:",
      err.response?.data || err.message,
      err.config
    );
    res.status(500).json({ message: "Failed to fetch services" });
  }
};
