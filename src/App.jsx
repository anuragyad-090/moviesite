import { useState, useEffect, useRef } from "react";
import "./App.css";

const IMAGE_URL = "https://image.tmdb.org/t/p/w500";
const BACKDROP_URL = "https://image.tmdb.org/t/p/w1280";

// ─── Video embed sources ──────────────────────────────────────────────────────
const VIDEO_SOURCES = [
  { id: "vidlink",     name: "VidLink",      movie: "https://vidlink.pro/movie/{id}?autoplay=true&primaryColor=2563eb&adFree=true",          tv: "https://vidlink.pro/tv/{id}/{season}/{episode}?autoplay=true&primaryColor=2563eb&adFree=true" },
  { id: "embedsu",     name: "EmbedSU",      movie: "https://embed.su/embed/movie/{id}",                            tv: "https://embed.su/embed/tv/{id}/{season}/{episode}" },
  { id: "vidsrccc",    name: "VidSrc.cc",    movie: "https://vidsrc.cc/v2/embed/movie/{id}?autoPlay=false",         tv: "https://vidsrc.cc/v2/embed/tv/{id}/{season}/{episode}?autoPlay=false" },
  { id: "autoembed",   name: "AutoEmbed",    movie: "https://player.autoembed.cc/embed/movie/{id}",                 tv: "https://player.autoembed.cc/embed/tv/{id}/{season}/{episode}" },
  { id: "vidsrcto",    name: "VidSrc",       movie: "https://vidsrc.to/embed/movie/{id}",                           tv: "https://vidsrc.to/embed/tv/{id}/{season}/{episode}" },
  { id: "multiembed",  name: "MultiEmbed",   movie: "https://multiembed.mov/?video_id={id}&tmdb=1",                 tv: "https://multiembed.mov/?video_id={id}&tmdb=1&s={season}&e={episode}" },
  { id: "2embed",      name: "2Embed",       movie: "https://www.2embed.cc/embed/{id}",                             tv: "https://www.2embed.cc/embedtv/{id}&s={season}&e={episode}" },
  { id: "smashystream",name: "SmashyStream", movie: "https://embed.smashystream.com/playere.php?tmdb={id}",         tv: "https://embed.smashystream.com/playere.php?tmdb={id}&season={season}&episode={episode}" },
];

function buildEmbedUrl(sourceId, mediaType, params) {
  const source = VIDEO_SOURCES.find(s => s.id === sourceId);
  if (!source) return "";
  let url = mediaType === "tv" ? source.tv : source.movie;
  Object.keys(params).forEach(key => {
    url = url.replace(`{${key}}`, params[key]);
  });
  return url;
}

const API_BASE = import.meta.env.VITE_API_URL || "";

// ─── API helper ───────────────────────────────────────────────────────────────
async function apiFetch(path, options = {}) {
  const token = localStorage.getItem("token");
  const headers = { "Content-Type": "application/json" };
  if (token) headers["Authorization"] = `Bearer ${token}`;

  const res = await fetch(`${API_BASE}${path}`, { ...options, headers });
  const data = await res.json();

  if (!res.ok) throw new Error(data.message || "Something went wrong");
  return data;
}

// ─── Particle Network Canvas ─────────────────────────────────────────────────
function ParticleCanvas() {
  const canvasRef = useRef(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    const ctx = canvas.getContext("2d");
    let animId;

    function resize() {
      canvas.width  = canvas.offsetWidth;
      canvas.height = canvas.offsetHeight;
    }
    resize();
    window.addEventListener("resize", resize);

    // Create particles
    const COUNT = 80;
    const particles = Array.from({ length: COUNT }, () => ({
      x:  Math.random() * canvas.width,
      y:  Math.random() * canvas.height,
      vx: (Math.random() - 0.5) * 0.6,
      vy: (Math.random() - 0.5) * 0.6,
      r:  Math.random() * 2.5 + 1,
    }));

    function draw() {
      ctx.clearRect(0, 0, canvas.width, canvas.height);

      // Move
      particles.forEach(p => {
        p.x += p.vx;
        p.y += p.vy;
        if (p.x < 0 || p.x > canvas.width)  p.vx *= -1;
        if (p.y < 0 || p.y > canvas.height) p.vy *= -1;
      });

      // Draw lines between nearby particles
      for (let i = 0; i < COUNT; i++) {
        for (let j = i + 1; j < COUNT; j++) {
          const dx = particles[i].x - particles[j].x;
          const dy = particles[i].y - particles[j].y;
          const dist = Math.sqrt(dx * dx + dy * dy);
          if (dist < 130) {
            ctx.beginPath();
            ctx.moveTo(particles[i].x, particles[i].y);
            ctx.lineTo(particles[j].x, particles[j].y);
            ctx.strokeStyle = `rgba(37,99,235,${0.15 * (1 - dist / 130)})`;
            ctx.lineWidth = 1;
            ctx.stroke();
          }
        }
      }

      // Draw dots
      particles.forEach(p => {
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
        ctx.fillStyle = "rgba(37,99,235,0.5)";
        ctx.fill();
      });

      animId = requestAnimationFrame(draw);
    }

    draw();

    return () => {
      cancelAnimationFrame(animId);
      window.removeEventListener("resize", resize);
    };
  }, []);

  return <canvas ref={canvasRef} className="particle-canvas" />;
}

// ─── App ─────────────────────────────────────────────────────────────────────
export default function App() {

  // ── Auth state
  const [user, setUser]           = useState(() => {
    const saved = localStorage.getItem("user");
    return saved ? JSON.parse(saved) : null;
  });
  const [authPage, setAuthPage]   = useState("login"); // "login" | "register"
  const [showAuth, setShowAuth]   = useState(false);

  // ── Page state
  const [page, setPage]           = useState("home");  // "home" | "catalogue" | "watchlist"
  const [type, setType]           = useState("movie"); // "movie" | "tv"

  // ── Movies
  const [movies, setMovies]       = useState([]);
  const [search, setSearch]       = useState("");
  const [currentPage, setCurrentPage] = useState(1);
  const [totalPages, setTotalPages]   = useState(1);

  // ── Details / player
  const [selected, setSelected]   = useState(null);
  const [cast, setCast]           = useState([]);
  const [trailer, setTrailer]     = useState("");
  const [showPlayer, setShowPlayer] = useState(false);
  const [sourceId, setSourceId]   = useState("vidlink");
  const [season, setSeason]       = useState(1);
  const [episode, setEpisode]     = useState(1);

  // ── Watchlist
  const [watchlist, setWatchlist] = useState([]);
  const [inWatchlist, setInWatchlist] = useState(false);

  // ── UI
  const [loading, setLoading]     = useState(false);
  const [error, setError]         = useState("");

  // ─────────────────────────────────────────────────────────────────────────
  // Load watchlist when user logs in
  // ─────────────────────────────────────────────────────────────────────────
  useEffect(() => {
    if (user) fetchWatchlist();
  }, [user]);

  // Check if selected movie is in watchlist
  useEffect(() => {
    if (selected && watchlist.length > 0) {
      setInWatchlist(watchlist.some(w => w.tmdbId === String(selected.id)));
    } else {
      setInWatchlist(false);
    }
  }, [selected, watchlist]);

  async function fetchWatchlist() {
    try {
      const data = await apiFetch("/api/watchlist");
      setWatchlist(data);
    } catch {
      // silently fail — user might not be logged in
    }
  }

  // ─────────────────────────────────────────────────────────────────────────
  // Auth
  // ─────────────────────────────────────────────────────────────────────────
  async function handleAuth(e, formData) {
    e.preventDefault();
    setError("");
    setLoading(true);

    try {
      const endpoint = authPage === "login" ? "/api/auth/login" : "/api/auth/register";
      const data = await apiFetch(endpoint, {
        method: "POST",
        body: JSON.stringify(formData),
      });

      localStorage.setItem("token", data.token);
      localStorage.setItem("user", JSON.stringify(data.user));
      setUser(data.user);
      setShowAuth(false);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }

  function logout() {
    localStorage.removeItem("token");
    localStorage.removeItem("user");
    setUser(null);
    setWatchlist([]);
    setPage("home");
  }

  // ─────────────────────────────────────────────────────────────────────────
  // Movies
  // ─────────────────────────────────────────────────────────────────────────
  async function openCategory(category, pageNum = 1) {
    setType(category);
    setPage("catalogue");
    setSearch("");
    setError("");
    setMovies([]);
    setCurrentPage(pageNum);
    setLoading(true);

    try {
      const data = await apiFetch(`/api/movies/popular?type=${category}&page=${pageNum}`);
      setMovies(data.results || []);
      setTotalPages(Math.min(data.total_pages || 1, 100));
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }

  async function handleSearch(pageNum = 1) {
    if (!search.trim()) {
      openCategory(type, 1);
      return;
    }

    setError("");
    setLoading(true);
    setCurrentPage(pageNum);

    try {
      const data = await apiFetch(
        `/api/movies/search?type=${type}&query=${encodeURIComponent(search)}&page=${pageNum}`
      );
      setMovies(data.results || []);
      setTotalPages(Math.min(data.total_pages || 1, 100));
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }

  async function openDetails(movie, forceType) {
    // forceType lets callers override the current `type` state (e.g. watchlist)
    const mediaType = forceType || type;

    setSelected(movie);
    setCast([]);
    setTrailer("");
    setShowPlayer(false);
    setError("");
    setSeason(1);
    setEpisode(1);

    try {
      const [details, credits, videos] = await Promise.all([
        apiFetch(`/api/movies/details/${movie.id}?type=${mediaType}`),
        apiFetch(`/api/movies/cast/${movie.id}?type=${mediaType}`),
        apiFetch(`/api/movies/videos/${movie.id}?type=${mediaType}`),
      ]);
      setSelected(details);
      setCast(credits.cast?.slice(0, 10) || []);

      // Auto-play trailer
      const video =
        videos.results?.find(v => v.site === "YouTube" && v.type === "Trailer" && v.official) ||
        videos.results?.find(v => v.site === "YouTube" && (v.type === "Trailer" || v.type === "Teaser"));
      if (video) setTrailer(video.key);

    } catch (err) {
      setError(err.message);
    }
  }

  async function playTrailer() {
    setTrailer("");
    setShowPlayer(false);
    setError("");

    try {
      const data = await apiFetch(`/api/movies/videos/${selected.id}?type=${type}`);

      const video =
        data.results.find(v => v.site === "YouTube" && v.type === "Trailer" && v.official) ||
        data.results.find(v => v.site === "YouTube" && (v.type === "Trailer" || v.type === "Teaser"));

      if (video) {
        setTrailer(video.key);
        setShowPlayer(false);
      } else {
        setError("Trailer not available.");
      }
    } catch (err) {
      setError(err.message);
    }
  }

  function playMovie() {
    setTrailer("");
    setShowPlayer(true);
    setError("");
  }

  function closeDetails() {
    setSelected(null);
    setCast([]);
    setTrailer("");
    setShowPlayer(false);
    setError("");
  }

  // ─────────────────────────────────────────────────────────────────────────
  // Watchlist
  // ─────────────────────────────────────────────────────────────────────────
  async function toggleWatchlist() {
    if (!user) {
      setShowAuth(true);
      return;
    }

    try {
      if (inWatchlist) {
        await apiFetch(`/api/watchlist/${selected.id}`, { method: "DELETE" });
        setWatchlist(prev => prev.filter(w => w.tmdbId !== String(selected.id)));
        setInWatchlist(false);
      } else {
        await apiFetch("/api/watchlist", {
          method: "POST",
          body: JSON.stringify({
            tmdbId: selected.id,
            title: selected.title || selected.name,
            poster: selected.poster_path || "",
            mediaType: type,
            rating: selected.vote_average || 0,
          }),
        });
        await fetchWatchlist();
        setInWatchlist(true);
      }
    } catch (err) {
      setError(err.message);
    }
  }

  // ─────────────────────────────────────────────────────────────────────────
  // Pagination
  // ─────────────────────────────────────────────────────────────────────────
  function changePage(newPage) {
    if (newPage < 1 || newPage > totalPages) return;
    if (search.trim()) {
      handleSearch(newPage);
    } else {
      openCategory(type, newPage);
    }
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  // ─────────────────────────────────────────────────────────────────────────
  // Embed URL for movie player
  // ─────────────────────────────────────────────────────────────────────────
  function getEmbedUrl() {
    if (!selected) return "";
    const params = type === "tv"
      ? { id: selected.id, season, episode }
      : { id: selected.id };
    return buildEmbedUrl(sourceId, type, params);
  }

  // ─────────────────────────────────────────────────────────────────────────
  // RENDER
  // ─────────────────────────────────────────────────────────────────────────
  return (
    <div className="app">

      {/* ── NAVBAR ── */}
      <nav className="navbar">
        <div className="nav-logo" onClick={() => setPage("home")}>🎬 MovieApp</div>
        <div className="nav-links">
          {user && (
            <>
              <button className={`nav-btn ${page === "catalogue" && type === "movie" ? "active-nav" : ""}`} onClick={() => openCategory("movie")}>Movies</button>
              <button className={`nav-btn ${page === "catalogue" && type === "tv" ? "active-nav" : ""}`} onClick={() => openCategory("tv")}>Series</button>
              <button className={`nav-btn ${page === "watchlist" ? "active-nav" : ""}`} onClick={() => { setPage("watchlist"); fetchWatchlist(); }}>
                Watchlist {watchlist.length > 0 && <span className="badge">{watchlist.length}</span>}
              </button>
            </>
          )}
          {user ? (
            <div className="nav-user">
              <div className="nav-avatar">{user.name.charAt(0).toUpperCase()}</div>
              <button className="nav-btn logout" onClick={logout}>Logout</button>
            </div>
          ) : (
            <button className="nav-btn login-btn" onClick={() => { setShowAuth(true); setAuthPage("login"); setError(""); }}>
              Login
            </button>
          )}
        </div>
      </nav>

      {/* ── HOME ── */}
      {page === "home" && !showAuth && (
        <div className="home">
          <ParticleCanvas />
          <div className="home-content">
            <div className="home-tag">✦ Free Streaming</div>
            <h1>Watch <span>Movies</span> &<br />Series Online</h1>
            <p className="home-sub">Thousands of movies and TV series at your fingertips.<br />No subscription needed.</p>

            {/* Avatar figure */}
            <div className="home-avatar">
              <div className="avatar-body">
                <div className="avatar-head">🎬</div>
                <div className="avatar-label">Your Guide</div>
              </div>
            </div>

            <div className="home-buttons">
              <button className="btn-primary" onClick={() => openCategory("movie")}>🎬 Browse Movies</button>
              <button className="btn-secondary" onClick={() => openCategory("tv")}>📺 Browse Series</button>
            </div>
            <div className="home-stats">
              <div className="home-stat"><strong>10K+</strong><span>Movies</span></div>
              <div className="home-stat"><strong>5K+</strong><span>Series</span></div>
              <div className="home-stat"><strong>8</strong><span>Video Sources</span></div>
            </div>
            {!user && (
              <p className="home-login-hint">
                <span onClick={() => { setShowAuth(true); setAuthPage("login"); setError(""); }}>Login</span>
                {" "}or{" "}
                <span onClick={() => { setShowAuth(true); setAuthPage("register"); setError(""); }}>Register</span>
                {" "}to save your watchlist
              </p>
            )}
          </div>
        </div>
      )}

      {/* ── AUTH MODAL ── */}
      {showAuth && <AuthModal
        authPage={authPage}
        setAuthPage={setAuthPage}
        onSubmit={handleAuth}
        onClose={() => { setShowAuth(false); setError(""); }}
        loading={loading}
        error={error}
      />}

      {/* ── CATALOGUE ── */}
      {page === "catalogue" && (
        <div className="catalogue">

          {/* Sticky header — stays fixed while scrolling */}
          <div className="catalogue-sticky">
            <div className="catalogue-header">
              <h1>{search.trim() ? `Results for "${search}"` : `Popular ${type === "movie" ? "Movies" : "Series"}`}</h1>
              <div className="catalogue-tabs">
                <button className={`tab-btn ${type === "movie" ? "active" : ""}`} onClick={() => openCategory("movie")}>🎬 Movies</button>
                <button className={`tab-btn ${type === "tv" ? "active" : ""}`} onClick={() => openCategory("tv")}>📺 Series</button>
              </div>
            </div>
            <div className="search">
              <input
                type="text"
                placeholder={`Search ${type === "movie" ? "movies" : "series"}...`}
                value={search}
                onChange={e => setSearch(e.target.value)}
                onKeyDown={e => { if (e.key === "Enter") handleSearch(1); }}
              />
              <button onClick={() => handleSearch(1)}>Search</button>
            </div>
          </div>

          {/* Scrollable content */}
          <div className="catalogue-body">
            {error && <div className="error">{error}</div>}

            {loading ? (
              <div className="skeleton-grid">
                {Array.from({ length: 18 }).map((_, i) => (
                  <div className="skeleton-card" key={i}>
                    <div className="skeleton-img" />
                    <div className="skeleton-text" />
                    <div className="skeleton-text short" />
                  </div>
                ))}
              </div>
            ) : (
              <div className="movie-grid">
                {movies.map(movie => (
                  <div className="movie-card" key={movie.id} onClick={() => openDetails(movie)}>
                    <img
                      src={movie.poster_path ? IMAGE_URL + movie.poster_path : "https://placehold.co/300x450/1a1a1a/555?text=No+Poster"}
                      alt={movie.title || movie.name}
                    />
                    <div className="movie-card-overlay">
                      <div className="overlay-title">{movie.title || movie.name}</div>
                      <div className="overlay-meta">
                        <span className="overlay-rating">⭐ {movie.vote_average?.toFixed(1)}</span>
                        <span className="overlay-play">▶</span>
                      </div>
                    </div>
                    <div className="card-info">
                      <h3>{movie.title || movie.name}</h3>
                      <span className="card-rating">⭐ {movie.vote_average?.toFixed(1)}</span>
                    </div>
                  </div>
                ))}
                {movies.length === 0 && <p className="no-results">No results found.</p>}
              </div>
            )}

            {!loading && movies.length > 0 && (
              <div className="pagination">
                <button onClick={() => changePage(1)} disabled={currentPage === 1}>««</button>
                <button onClick={() => changePage(currentPage - 1)} disabled={currentPage === 1}>‹ Prev</button>
                <span>Page {currentPage} of {totalPages}</span>
                <button onClick={() => changePage(currentPage + 1)} disabled={currentPage === totalPages}>Next ›</button>
                <button onClick={() => changePage(totalPages)} disabled={currentPage === totalPages}>»»</button>
              </div>
            )}
          </div>

        </div>
      )}

      {/* ── WATCHLIST PAGE ── */}
      {page === "watchlist" && (
        <div className="catalogue">
          <div className="catalogue-header">
            <h1>My Watchlist</h1>
            <span style={{color:"#555", fontSize:"14px"}}>{watchlist.length} titles saved</span>
          </div>
          {watchlist.length === 0 ? (
            <p className="message">Your watchlist is empty. Browse movies and add some!</p>
          ) : (
            <div className="movie-grid">
              {watchlist.map(item => (
                <div className="movie-card" key={item._id} onClick={() => {
                  const mt = item.mediaType || "movie";
                  setType(mt);
                  setPage("catalogue");
                  openDetails({ id: item.tmdbId, poster_path: item.poster, title: item.title, name: item.title }, mt);
                }}>
                  <img
                    src={item.poster ? IMAGE_URL + item.poster : "https://placehold.co/300x450/1a1a1a/555?text=No+Poster"}
                    alt={item.title}
                  />
                  <div className="movie-card-overlay">
                    <div className="overlay-title">{item.title}</div>
                    <div className="overlay-meta">
                      <span className="overlay-rating">⭐ {item.rating?.toFixed(1)}</span>
                      <span className="overlay-play">▶</span>
                    </div>
                  </div>
                  <div className="card-info">
                    <h3>{item.title}</h3>
                    <span className="card-rating">⭐ {item.rating?.toFixed(1)}</span>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* ── DETAILS MODAL ── */}
      {selected && (
        <div className="details-overlay" onClick={e => { if (e.target.className === "details-overlay") closeDetails(); }}>
          <div className="details-modal">
            <button className="close" onClick={closeDetails}>✕</button>

            <div className="details-layout">

              {/* LEFT — Poster */}
              <div className="details-poster-col">
                <img
                  className="details-poster"
                  src={selected.poster_path ? IMAGE_URL + selected.poster_path : "https://placehold.co/400x600/f1f5f9/aaa?text=No+Poster"}
                  alt={selected.title || selected.name}
                />
              </div>

              {/* RIGHT — Info */}
              <div className="details-info-col">
                <h2>{selected.title || selected.name}</h2>

                {/* Trailer auto-loads */}
                {trailer && !showPlayer && (
                  <div className="details-inline-player">
                    <iframe
                      src={`https://www.youtube-nocookie.com/embed/${trailer}`}
                      title="Trailer"
                      allow="autoplay; encrypted-media; picture-in-picture"
                      allowFullScreen
                    />
                  </div>
                )}

                {/* Movie player */}
                {showPlayer && (
                  <div className="details-inline-player">
                    <iframe
                      key={`${sourceId}-${season}-${episode}`}
                      src={getEmbedUrl()}
                      title="Movie Player"
                      allowFullScreen
                      allow="autoplay; encrypted-media; fullscreen; picture-in-picture"
                      referrerPolicy="origin"
                    />
                  </div>
                )}

                {/* Source selector — only when movie player is open */}
                {showPlayer && (
                  <div className="source-selector">
                    <label>Video Source — if blank, try another</label>
                    <div className="source-buttons">
                      {VIDEO_SOURCES.map(s => (
                        <button key={s.id} className={sourceId === s.id ? "active" : ""} onClick={() => setSourceId(s.id)}>
                          {s.name}
                        </button>
                      ))}
                    </div>
                  </div>
                )}

                <p className="details-release">
                  <strong>Release Date:</strong>{" "}
                  {selected.release_date || selected.first_air_date || "N/A"}
                </p>

                <p className="details-overview">
                  <strong>Overview:</strong> {selected.overview || "No description available."}
                </p>

                {/* Cast — top 3 only */}
                {cast.length > 0 && (
                  <div className="details-cast">
                    <strong>Cast</strong>
                    <ul>
                      {cast.slice(0, 3).map(c => (
                        <li key={c.id}>{c.name} as {c.character}</li>
                      ))}
                    </ul>
                  </div>
                )}

                {/* TV season/episode picker */}
                {type === "tv" && (
                  <div className="season-picker">
                    <label>
                      Season
                      <input
                        type="number"
                        min="1"
                        max={selected.number_of_seasons || 99}
                        value={season}
                        onChange={e => setSeason(Number(e.target.value))}
                      />
                      {selected.number_of_seasons && (
                        <span className="season-total"> / {selected.number_of_seasons}</span>
                      )}
                    </label>
                    <label>
                      Episode
                      <input
                        type="number"
                        min="1"
                        value={episode}
                        onChange={e => setEpisode(Number(e.target.value))}
                      />
                    </label>
                  </div>
                )}

                {error && <p className="error">{error}</p>}

                {/* Buttons */}
                <div className="details-action-buttons">
                  <button className="play-movie-btn" onClick={playMovie}>
                    ▶ {type === "tv" ? "Play Series" : "Play Movie"}
                  </button>
                  <button className={`watchlist-btn ${inWatchlist ? "in-watchlist" : ""}`} onClick={toggleWatchlist}>
                    {inWatchlist ? "✓ In Watchlist" : "+ Watchlist"}
                  </button>
                </div>

              </div>
            </div>
          </div>
        </div>
      )}

    </div>
  );
}

// ─── Auth Modal Component ─────────────────────────────────────────────────────
function AuthModal({ authPage, setAuthPage, onSubmit, onClose, loading, error }) {
  const [form, setForm] = useState({ name: "", email: "", password: "" });

  function handleChange(e) {
    setForm(prev => ({ ...prev, [e.target.name]: e.target.value }));
  }

  return (
    <div className="auth-overlay" onClick={e => { if (e.target.className === "auth-overlay") onClose(); }}>
      <div className="auth-modal">
        <button className="close" onClick={onClose}>✕</button>
        <div className="auth-modal-logo">🎬 MovieApp</div>
        <h2>{authPage === "login" ? "Welcome Back" : "Create Account"}</h2>

        <form onSubmit={e => onSubmit(e, form)}>
          {authPage === "register" && (
            <div className="form-group">
              <label>Name</label>
              <input
                type="text"
                name="name"
                placeholder="Your name"
                value={form.name}
                onChange={handleChange}
                required
              />
            </div>
          )}
          <div className="form-group">
            <label>Email</label>
            <input
              type="email"
              name="email"
              placeholder="Email address"
              value={form.email}
              onChange={handleChange}
              required
            />
          </div>
          <div className="form-group">
            <label>Password</label>
            <input
              type="password"
              name="password"
              placeholder={authPage === "register" ? "Min 6 characters" : "Password"}
              value={form.password}
              onChange={handleChange}
              required
            />
          </div>

          {error && <p className="auth-error">{error}</p>}

          <button type="submit" className="auth-submit" disabled={loading}>
            {loading ? "Please wait..." : authPage === "login" ? "Login" : "Register"}
          </button>
        </form>

        <p className="auth-switch">
          {authPage === "login" ? (
            <>Don't have an account? <span onClick={() => setAuthPage("register")}>Register</span></>
          ) : (
            <>Already have an account? <span onClick={() => setAuthPage("login")}>Login</span></>
          )}
        </p>
      </div>
    </div>
  );
}
