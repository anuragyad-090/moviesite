const express = require("express");
const { ObjectId } = require("mongodb");
const { getDB } = require("../db/connection");
const verifyToken = require("../middleware/auth");

const router = express.Router();

// All watchlist routes require login
router.use(verifyToken);

// GET /api/watchlist  — get user's watchlist
router.get("/", async (req, res) => {
  try {
    const db = getDB();
    const items = await db
      .collection("watchlist")
      .find({ userId: req.user.id.toString() })
      .sort({ addedAt: -1 })
      .toArray();

    res.json(items);
  } catch (err) {
    res.status(500).json({ message: "Server error" });
  }
});

// POST /api/watchlist  — add a movie to watchlist
router.post("/", async (req, res) => {
  try {
    const { tmdbId, title, poster, mediaType, rating } = req.body;

    if (!tmdbId || !title) {
      return res.status(400).json({ message: "tmdbId and title are required" });
    }

    const db = getDB();
    const collection = db.collection("watchlist");

    // Prevent duplicates
    const existing = await collection.findOne({
      userId: req.user.id.toString(),
      tmdbId: String(tmdbId),
    });

    if (existing) {
      return res.status(400).json({ message: "Already in watchlist" });
    }

    await collection.insertOne({
      userId: req.user.id.toString(),
      tmdbId: String(tmdbId),
      title,
      poster: poster || "",
      mediaType: mediaType || "movie",
      rating: rating || 0,
      addedAt: new Date(),
    });

    res.status(201).json({ message: "Added to watchlist" });
  } catch (err) {
    res.status(500).json({ message: "Server error" });
  }
});

// DELETE /api/watchlist/:tmdbId  — remove from watchlist
router.delete("/:tmdbId", async (req, res) => {
  try {
    const db = getDB();
    const result = await db.collection("watchlist").deleteOne({
      userId: req.user.id.toString(),
      tmdbId: req.params.tmdbId,
    });

    if (result.deletedCount === 0) {
      return res.status(404).json({ message: "Item not found in watchlist" });
    }

    res.json({ message: "Removed from watchlist" });
  } catch (err) {
    res.status(500).json({ message: "Server error" });
  }
});

module.exports = router;
