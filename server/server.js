require("dotenv").config();

const express = require("express");
const cors = require("cors");
const { connectDB } = require("./db/connection");

const authRoutes = require("./routes/auth");
const movieRoutes = require("./routes/movies");
const watchlistRoutes = require("./routes/watchlist");

const app = express();

// Middleware
app.use(cors({ origin: "*" }));
app.use(express.json());

// Routes
app.use("/api/auth", authRoutes);
app.use("/api/movies", movieRoutes);
app.use("/api/watchlist", watchlistRoutes);

// Health check
app.get("/", (req, res) => {
  res.json({ message: "Movie App API is running" });
});

// For local development
if (require.main === module) {
  const PORT = process.env.PORT || 5000;
  connectDB().then(() => {
    app.listen(PORT, () => {
      console.log(`Server running on http://localhost:${PORT}`);
    });
  }).catch(err => {
    console.error("Failed to connect to MongoDB:", err.message);
    process.exit(1);
  });
}

// For Vercel — connect DB on every cold start then handle request
module.exports = async (req, res) => {
  try {
    await connectDB();
    return app(req, res);
  } catch (err) {
    console.error("Startup error:", err.message);
    return res.status(500).json({ message: "Server startup failed", error: err.message });
  }
};
