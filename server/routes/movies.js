const express = require("express");
const router = express.Router();

const TMDB_BASE = "https://api.themoviedb.org/3";

// Helper to call TMDB API
async function tmdbFetch(path) {
  const separator = path.includes("?") ? "&" : "?";
  const url = `${TMDB_BASE}${path}${separator}api_key=${process.env.TMDB_API_KEY}`;

  const response = await fetch(url);
  const data = await response.json();

  if (!response.ok) {
    throw new Error(data.status_message || "TMDB error");
  }

  return data;
}

// GET /api/movies/popular?type=movie&page=1
router.get("/popular", async (req, res) => {
  try {
    const { type = "movie", page = 1 } = req.query;
    const data = await tmdbFetch(`/${type}/popular?language=en-US&page=${page}`);
    res.json(data);
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});

// GET /api/movies/search?type=movie&query=batman&page=1
router.get("/search", async (req, res) => {
  try {
    const { type = "movie", query, page = 1 } = req.query;

    if (!query) {
      return res.status(400).json({ message: "Query is required" });
    }

    const data = await tmdbFetch(
      `/search/${type}?query=${encodeURIComponent(query)}&language=en-US&page=${page}`
    );
    res.json(data);
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});

// GET /api/movies/details/:id?type=movie
router.get("/details/:id", async (req, res) => {
  try {
    const { type = "movie" } = req.query;
    const data = await tmdbFetch(`/${type}/${req.params.id}?language=en-US`);
    res.json(data);
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});

// GET /api/movies/videos/:id?type=movie
router.get("/videos/:id", async (req, res) => {
  try {
    const { type = "movie" } = req.query;
    const data = await tmdbFetch(`/${type}/${req.params.id}/videos?language=en-US`);
    res.json(data);
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});

// GET /api/movies/cast/:id?type=movie
router.get("/cast/:id", async (req, res) => {
  try {
    const { type = "movie" } = req.query;
    const data = await tmdbFetch(`/${type}/${req.params.id}/credits?language=en-US`);
    res.json(data);
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});

module.exports = router;
