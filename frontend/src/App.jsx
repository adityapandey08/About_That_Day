import { useState, useEffect, useRef } from "react";

const API = "http://127.0.0.1:5000/notes";
const USE_MOCK = false;

const today = () => new Date().toISOString().split("T")[0];

const formatDate = (d) =>
  new Date(d + "T12:00:00").toLocaleDateString("en-IN", {
    weekday: "long", year: "numeric", month: "long", day: "numeric",
  });

const timeAgo = (iso) => {
  const diff = Date.now() - new Date(iso);
  const m = Math.floor(diff / 60000);
  if (m < 1) return "just now";
  if (m < 60) return `${m}m ago`;
  const h = Math.floor(m / 60);
  if (h < 24) return `${h}h ago`;
  return `${Math.floor(h / 24)}d ago`;
};

const realApi = {
  getNotes: async (q = "") => {
    const url = q && q !== "__starred__"
      ? `${API}?q=${encodeURIComponent(q)}`
      : API;
    const res = await fetch(url);
    const data = await res.json();
    // map "text" → "content" so UI displays correctly
    const notes = Array.isArray(data) ? data : data.notes ?? [];
    return q === "__starred__"
      ? notes.filter(n => n.starred)
      : notes.map(n => ({ ...n, content: n.content ?? n.text }));
  },

  createNote: async (data) => {
    const res = await fetch(API, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ text: data.content }),
    });
    return res.json();
  },

  toggleStar: async (id) => {
    const res = await fetch(`${API}/${id}/star`, { method: "PATCH" });
    return res.json();
  },

  deleteNote: async (id) => {
    await fetch(`${API}/${id}`, { method: "DELETE" });
  },
};

const api = USE_MOCK ? mockApi : realApi;

// ── Helpers ────────────────────────────────────────────────────────────────
function pickFlashback(list) {
  const starred = list.filter(n => n.starred);
  return starred.length > 0 ? starred[Math.floor(Math.random() * starred.length)] : null;
}

// ── Floating orbs ──────────────────────────────────────────────────────────
function Orbs() {
  return (
    <div aria-hidden style={{ position: "fixed", inset: 0, zIndex: 0, overflow: "hidden", pointerEvents: "none" }}>
      <div className="orb orb1" />
      <div className="orb orb2" />
      <div className="orb orb3" />
      <div className="orb orb4" />
    </div>
  );
}

// ── Flashback banner ───────────────────────────────────────────────────────
function FlashbackBanner({ note, onClose }) {
  if (!note) return null;
  return (
    <div className="flashback-banner">
      <div className="fb-inner">
        <div className="fb-left">
          <span className="fb-badge">✦ flashback</span>
          <div className="fb-date">{formatDate(note.date)}</div>
          <div className="fb-text">
            {note.content.length > 200 ? note.content.slice(0, 200) + "…" : note.content}
          </div>
        </div>
        <button className="fb-close" onClick={onClose} title="Dismiss">✕</button>
      </div>
    </div>
  );
}

// ── Note card ──────────────────────────────────────────────────────────────
function NoteCard({ note, onStar, onDelete, idx }) {
  const [deleting, setDeleting] = useState(false);
  const handleDelete = () => {
    setDeleting(true);
    setTimeout(() => onDelete(note.id), 330);
  };
  return (
    <div
      className={`note-card${note.starred ? " starred" : ""}${deleting ? " deleting" : ""}`}
      style={{ animationDelay: `${idx * 55}ms` }}
    >
      <div className="nc-top">
        <div>
          <div className="nc-date">{formatDate(note.date)}</div>
          <div className="nc-ago">{timeAgo(note.created_at)}</div>
        </div>
        <div className="nc-actions">
          <button
            className={`star-btn${note.starred ? " on" : ""}`}
            onClick={() => onStar(note.id)}
            title={note.starred ? "Unstar" : "Mark important"}
          >{note.starred ? "★" : "☆"}</button>
          <button className="del-btn" onClick={handleDelete} title="Delete">✕</button>
        </div>
      </div>
      <div className="nc-content">{note.content}</div>
      {note.points && note.points.length > 1 && (
        <div className="nc-points">
          {note.points.map((p, i) => <span key={i} className="nc-point">{p}</span>)}
        </div>
      )}
    </div>
  );
}

// ── Main App ───────────────────────────────────────────────────────────────
export default function App() {
  const [notes, setNotes]         = useState([]);
  const [content, setContent]     = useState("");
  const [date, setDate]           = useState(today());
  const [searchQ, setSearchQ]     = useState("");
  const [saveState, setSaveState] = useState("idle");
  const [flashback, setFlashback] = useState(null);
  const [fbDismissed, setFbDismissed] = useState(false);
  const [focused, setFocused]     = useState(false);
  const textareaRef = useRef(null);

  const loadNotes = (q = "") => {
    if (USE_MOCK) {
      setNotes(api.getNotes(q));
      return;
    }
    api.getNotes(q).then(setNotes);
  };

  const refreshFlashback = () => {
    const all = USE_MOCK ? mockApi.getNotes() : null;
    if (USE_MOCK) { setFlashback(pickFlashback(all)); return; }
    realApi.getNotes().then(d => setFlashback(pickFlashback(d)));
  };

  useEffect(() => {
    loadNotes();
    refreshFlashback();
  }, []);

  const handleSearch = (q) => {
    setSearchQ(q);
    loadNotes(q);
  };

  const handleSave = async () => {
    if (!content.trim()) {
      textareaRef.current?.classList.add("shake");
      setTimeout(() => textareaRef.current?.classList.remove("shake"), 500);
      return;
    }
    setSaveState("saving");
    const points = content.split("\n").map(l => l.trim()).filter(Boolean);
    if (USE_MOCK) {
      api.createNote({ date, content, points });
    } else {
      await api.createNote({ date, content, points });
    }
    setContent("");
    loadNotes(searchQ);
    refreshFlashback();
    setSaveState("saved");
    setTimeout(() => setSaveState("idle"), 2200);
  };

  const handleStar = (id) => {
    if (USE_MOCK) { api.toggleStar(id); }
    else api.toggleStar(id);
    loadNotes(searchQ);
    refreshFlashback();
  };

  const handleDelete = (id) => {
    if (USE_MOCK) { api.deleteNote(id); }
    else api.deleteNote(id);
    setFbDismissed(flashback?.id === id ? true : fbDismissed);
    loadNotes(searchQ);
    refreshFlashback();
  };

  const starred = notes.filter(n => n.starred);

  return (
    <>
      <style>{`
        @import url('https://fonts.googleapis.com/css2?family=Playfair+Display:ital,wght@0,500;0,700;1,500&family=Plus+Jakarta+Sans:wght@300;400;500;600&display=swap');

        *, *::before, *::after { box-sizing: border-box; margin: 0; padding: 0; }

        :root {
          --g1: #edfaf4; --g2: #d9f5e8; --g3: #b8eada;
          --c1: #e2f8fb; --c2: #c2f0f4; --c3: #8de3ec;
          --mint: #2eb87a; --teal: #1190a8; --deep: #0a4f5e;
          --text: #0d3d30; --text2: #1f6b56; --text3: #4a9e87;
          --muted: #7bbfb0;
          --white: #ffffff;
          --card: rgba(255,255,255,0.68);
          --card-border: rgba(46,184,122,0.16);
          --sh-sm: 0 2px 14px rgba(17,144,168,0.09);
          --sh-md: 0 6px 30px rgba(17,144,168,0.13);
          --sh-lg: 0 14px 50px rgba(17,144,168,0.18);
          --r: 16px; --rsm: 10px;
        }

        html { scroll-behavior: smooth; }
        body {
          font-family: 'Plus Jakarta Sans', sans-serif;
          background: linear-gradient(145deg, var(--g1) 0%, var(--c1) 55%, var(--g2) 100%);
          min-height: 100vh;
          color: var(--text);
          overflow-x: hidden;
        }

        /* ── Orbs ── */
        .orb {
          position: absolute; border-radius: 50%;
          filter: blur(80px); opacity: 0.40;
          animation: drift 20s ease-in-out infinite;
        }
        .orb1 { width:460px;height:460px;background:radial-gradient(circle,#a8f0d4,transparent 70%);top:-100px;left:-120px;animation-delay:0s; }
        .orb2 { width:400px;height:400px;background:radial-gradient(circle,#8de8f0,transparent 70%);top:28%;right:-90px;animation-delay:-7s; }
        .orb3 { width:320px;height:320px;background:radial-gradient(circle,#c2f7e4,transparent 70%);bottom:8%;left:15%;animation-delay:-13s; }
        .orb4 { width:260px;height:260px;background:radial-gradient(circle,#b8f0f4,transparent 70%);bottom:28%;right:12%;animation-delay:-4s; }
        @keyframes drift {
          0%,100% { transform:translate(0,0) scale(1); }
          33%      { transform:translate(28px,-18px) scale(1.05); }
          66%      { transform:translate(-18px,26px) scale(0.96); }
        }

        /* ── Layout ── */
        .wrap { position:relative;z-index:1;max-width:760px;margin:0 auto;padding:48px 24px 100px; }

        /* ── Header ── */
        .header {
          display:flex;align-items:flex-start;justify-content:space-between;
          gap:20px;margin-bottom:38px;animation:rise .6s ease both;flex-wrap:wrap;
        }
        .brand { font-family:'Playfair Display',serif;font-size:30px;font-weight:700;color:var(--deep);line-height:1.15;letter-spacing:-.5px; }
        .brand em { font-style:italic;color:var(--teal); }
        .tagline { font-size:12px;color:var(--text3);margin-top:5px;font-weight:300;letter-spacing:.9px;text-transform:uppercase; }
        .header-stats { display:flex;gap:10px;flex-wrap:wrap;align-items:flex-start;padding-top:4px; }
        .stat-pill {
          background:var(--card);border:1px solid var(--card-border);border-radius:99px;
          padding:7px 16px;font-size:13px;color:var(--text2);font-weight:500;
          backdrop-filter:blur(10px);box-shadow:var(--sh-sm);white-space:nowrap;
        }
        .stat-pill b { color:var(--mint); }

        /* ── Flashback ── */
        .flashback-banner {
          background:linear-gradient(135deg,rgba(46,184,122,0.10),rgba(17,144,168,0.08));
          border:1.5px solid rgba(46,184,122,0.25);border-radius:var(--r);
          margin-bottom:26px;overflow:hidden;
          animation:rise .5s ease .1s both;backdrop-filter:blur(10px);position:relative;
        }
        .flashback-banner::before {
          content:'';position:absolute;top:0;left:0;width:4px;height:100%;
          background:linear-gradient(180deg,var(--mint),var(--teal));
          border-radius:99px 0 0 99px;
        }
        .fb-inner { display:flex;align-items:flex-start;justify-content:space-between;gap:16px;padding:18px 20px 18px 26px; }
        .fb-badge {
          display:inline-block;font-size:10px;font-weight:600;letter-spacing:1.6px;
          text-transform:uppercase;color:var(--mint);margin-bottom:6px;
          background:rgba(46,184,122,0.10);padding:3px 10px;border-radius:99px;
        }
        .fb-date { font-size:12px;color:var(--text3);margin-bottom:5px;font-style:italic; }
        .fb-text { font-family:'Playfair Display',serif;font-size:15px;color:var(--text2);font-style:italic;line-height:1.7; }
        .fb-close { background:none;border:none;color:var(--muted);font-size:13px;cursor:pointer;padding:3px 7px;border-radius:6px;flex-shrink:0;transition:color .15s,background .15s; }
        .fb-close:hover { color:var(--text);background:rgba(0,0,0,.05); }

        /* ── Write card ── */
        .write-card {
          background:var(--card);border:1.5px solid var(--card-border);
          border-radius:var(--r);padding:26px 28px;
          box-shadow:var(--sh-md);backdrop-filter:blur(18px);
          margin-bottom:32px;transition:box-shadow .3s,border-color .3s;
          animation:rise .6s ease .12s both;
        }
        .write-card.focused {
          border-color:rgba(46,184,122,0.42);
          box-shadow:var(--sh-lg),0 0 0 4px rgba(46,184,122,0.07);
        }
        .write-top { display:flex;align-items:center;justify-content:space-between;margin-bottom:16px;gap:12px;flex-wrap:wrap; }
        .write-label { font-family:'Playfair Display',serif;font-size:17px;font-weight:500;color:var(--deep); }
        .date-input {
          font-family:'Plus Jakarta Sans',sans-serif;font-size:13px;color:var(--text2);
          background:rgba(46,184,122,0.07);border:1px solid var(--card-border);
          border-radius:var(--rsm);padding:7px 13px;outline:none;cursor:pointer;transition:border-color .2s;
        }
        .date-input:focus { border-color:var(--mint); }

        textarea {
          width:100%;min-height:148px;
          font-family:'Plus Jakarta Sans',sans-serif;font-size:15px;line-height:1.9;
          color:var(--text);background:transparent;border:none;outline:none;
          resize:vertical;caret-color:var(--mint);
        }
        textarea::placeholder { color:var(--muted);font-style:italic; }
        textarea.shake { animation:shake .4s ease; }

        .char-bar { height:2px;background:var(--g3);border-radius:99px;margin:10px 0 16px;overflow:hidden; }
        .char-fill { height:100%;background:linear-gradient(90deg,var(--mint),var(--teal));border-radius:99px;transition:width .3s ease; }

        .write-footer { display:flex;align-items:center;justify-content:space-between;flex-wrap:wrap;gap:10px; }
        .hint { font-size:12px;color:var(--muted); }
        .save-btn {
          font-family:'Plus Jakarta Sans',sans-serif;font-size:14px;font-weight:600;
          color:#fff;background:linear-gradient(135deg,var(--mint),var(--teal));
          border:none;border-radius:99px;padding:11px 30px;cursor:pointer;
          transition:transform .2s,box-shadow .2s,opacity .2s;
          box-shadow:0 4px 18px rgba(46,184,122,0.32);letter-spacing:.2px;
        }
        .save-btn:hover { transform:translateY(-2px);box-shadow:0 8px 26px rgba(46,184,122,0.38); }
        .save-btn:active { transform:translateY(0); }
        .save-btn.saving { opacity:.65;cursor:not-allowed;transform:none; }
        .save-btn.saved { background:linear-gradient(135deg,#4abf80,#1a8a6e); }

        /* ── Search row ── */
        .search-row {
          display:flex;align-items:center;gap:10px;margin-bottom:20px;
          animation:rise .6s ease .22s both;flex-wrap:wrap;
        }
        .search-wrap { flex:1;position:relative;min-width:180px; }
        .search-icon { position:absolute;left:14px;top:50%;transform:translateY(-50%);color:var(--muted);font-size:15px;pointer-events:none; }
        .search-input {
          width:100%;font-family:'Plus Jakarta Sans',sans-serif;font-size:14px;color:var(--text);
          background:var(--card);border:1.5px solid var(--card-border);border-radius:99px;
          padding:10px 18px 10px 40px;outline:none;backdrop-filter:blur(12px);
          box-shadow:var(--sh-sm);transition:border-color .2s,box-shadow .2s;
        }
        .search-input:focus { border-color:var(--mint);box-shadow:var(--sh-sm),0 0 0 3px rgba(46,184,122,0.09); }
        .search-input::placeholder { color:var(--muted); }

        .filter-tabs { display:flex;gap:6px; }
        .tab {
          font-family:'Plus Jakarta Sans',sans-serif;font-size:12px;font-weight:500;
          color:var(--text3);background:var(--card);border:1.5px solid var(--card-border);
          border-radius:99px;padding:7px 16px;cursor:pointer;transition:all .2s;
          backdrop-filter:blur(10px);white-space:nowrap;
        }
        .tab.active { color:#fff;background:linear-gradient(135deg,var(--mint),var(--teal));border-color:transparent;box-shadow:0 3px 14px rgba(46,184,122,0.28); }
        .tab:hover:not(.active) { border-color:var(--mint);color:var(--mint); }

        /* ── Notes list ── */
        .notes-list { display:flex;flex-direction:column;gap:13px; }

        /* ── Note card ── */
        .note-card {
          background:var(--card);border:1.5px solid var(--card-border);
          border-radius:var(--r);padding:20px 22px;
          box-shadow:var(--sh-sm);backdrop-filter:blur(12px);
          transition:transform .25s,box-shadow .25s,opacity .32s,border-color .2s;
          animation:rise .45s ease both;position:relative;overflow:hidden;
        }
        .note-card::before {
          content:'';position:absolute;top:0;left:0;width:3px;height:100%;
          background:transparent;transition:background .3s;border-radius:99px 0 0 99px;
        }
        .note-card.starred::before { background:linear-gradient(180deg,var(--mint),var(--teal)); }
        .note-card:hover { transform:translateY(-3px);box-shadow:var(--sh-md);border-color:rgba(46,184,122,0.28); }
        .note-card.deleting { opacity:0;transform:translateX(40px) scale(0.97);pointer-events:none; }

        .nc-top { display:flex;align-items:flex-start;justify-content:space-between;margin-bottom:11px;gap:12px; }
        .nc-date { font-family:'Playfair Display',serif;font-size:13.5px;color:var(--text2);font-style:italic; }
        .nc-ago { font-size:11px;color:var(--muted);margin-top:3px; }
        .nc-actions { display:flex;gap:6px;flex-shrink:0; }

        .star-btn {
          background:none;border:1.5px solid var(--card-border);border-radius:8px;
          width:32px;height:32px;display:flex;align-items:center;justify-content:center;
          font-size:15px;cursor:pointer;color:var(--muted);transition:all .2s;
        }
        .star-btn:hover { border-color:var(--mint);color:var(--mint);transform:scale(1.1); }
        .star-btn.on { color:#d4a010;border-color:#d4a01035;background:#d4a01010; }

        .del-btn {
          background:none;border:1.5px solid var(--card-border);border-radius:8px;
          width:32px;height:32px;display:flex;align-items:center;justify-content:center;
          font-size:12px;cursor:pointer;color:var(--muted);transition:all .2s;
        }
        .del-btn:hover { border-color:#e05050;color:#e05050;background:#e0505010; }

        .nc-content { font-size:15px;color:var(--text);line-height:1.78;white-space:pre-wrap;word-break:break-word; }
        .nc-points { display:flex;flex-wrap:wrap;gap:7px;margin-top:13px; }
        .nc-point {
          font-size:12px;color:var(--text2);
          background:rgba(46,184,122,0.08);border:1px solid rgba(46,184,122,0.18);
          border-radius:99px;padding:4px 13px;font-weight:500;
        }

        /* ── Empty ── */
        .empty { text-align:center;padding:64px 0;animation:rise .5s ease both; }
        .empty-icon { font-size:42px;margin-bottom:14px;opacity:.45; }
        .empty-msg { font-family:'Playfair Display',serif;font-size:17px;font-style:italic;color:var(--text3); }
        .empty-sub { font-size:13px;color:var(--muted);margin-top:6px; }

        /* ── Animations ── */
        @keyframes rise { from{opacity:0;transform:translateY(14px)} to{opacity:1;transform:translateY(0)} }
        @keyframes shake { 0%,100%{transform:translateX(0)} 20%{transform:translateX(-6px)} 40%{transform:translateX(6px)} 60%{transform:translateX(-4px)} 80%{transform:translateX(4px)} }

        /* ── Mock badge ── */
        .mock-badge {
          position:fixed;bottom:20px;right:20px;z-index:999;
          background:rgba(17,144,168,0.88);color:#fff;
          font-size:11px;font-weight:600;padding:6px 14px;
          border-radius:99px;letter-spacing:.5px;
          backdrop-filter:blur(8px);box-shadow:0 2px 12px rgba(17,144,168,0.28);
        }

        @media(max-width:540px){
          .wrap{padding:28px 14px 80px;}
          .brand{font-size:24px;}
          .write-card{padding:18px 16px;}
          textarea{font-size:14px;}
          .filter-tabs{display:none;}
        }
      `}</style>

      <Orbs />
      {USE_MOCK && <div className="mock-badge">🔧 Mock mode · UI preview</div>}

      <div className="wrap">

        {/* Header */}
        <header className="header">
          <div>
            <div className="brand">Tell me about <em>that day</em></div>
            <div className="tagline">your personal memory journal</div>
          </div>
          <div className="header-stats">
            <div className="stat-pill"><b>{notes.length}</b> {notes.length === 1 ? "entry" : "entries"}</div>
            <div className="stat-pill"><b>{starred.length}</b> starred</div>
          </div>
        </header>

        {/* Flashback */}
        {flashback && !fbDismissed && (
          <FlashbackBanner note={flashback} onClose={() => setFbDismissed(true)} />
        )}

        {/* Write card */}
        <div className={`write-card${focused ? " focused" : ""}`}>
          <div className="write-top">
            <div className="write-label">Write today's entry</div>
            <input
              type="date"
              className="date-input"
              value={date}
              onChange={e => setDate(e.target.value)}
            />
          </div>
          <textarea
            ref={textareaRef}
            value={content}
            onChange={e => setContent(e.target.value)}
            onFocus={() => setFocused(true)}
            onBlur={() => setFocused(false)}
            placeholder="What happened today? A thought, a moment, something you noticed…"
            onKeyDown={e => { if ((e.ctrlKey || e.metaKey) && e.key === "Enter") handleSave(); }}
          />
          <div className="char-bar">
            <div className="char-fill" style={{ width: `${Math.min((content.length / 500) * 100, 100)}%` }} />
          </div>
          <div className="write-footer">
            <span className="hint">{content.length} chars · Ctrl+Enter to save</span>
            <button
              className={`save-btn${saveState === "saving" ? " saving" : ""}${saveState === "saved" ? " saved" : ""}`}
              onClick={handleSave}
              disabled={saveState === "saving"}
            >
              {saveState === "saving" ? "Saving…" : saveState === "saved" ? "✓ Saved!" : "Save entry"}
            </button>
          </div>
        </div>

        {/* Search + filter */}
        <div className="search-row">
          <div className="search-wrap">
            <span className="search-icon">⌕</span>
            <input
              className="search-input"
              type="text"
              placeholder="Search your entries…"
              value={searchQ === "__starred__" ? "" : searchQ}
              onChange={e => handleSearch(e.target.value)}
            />
          </div>
          <div className="filter-tabs">
            <button className={`tab${searchQ === "" ? " active" : ""}`} onClick={() => handleSearch("")}>All</button>
            <button
              className={`tab${searchQ === "__starred__" ? " active" : ""}`}
              onClick={() => handleSearch("__starred__")}
            >⭐ Starred</button>
          </div>
        </div>

        {/* Notes */}
        <div className="notes-list">
          {notes.length === 0 ? (
            <div className="empty">
              <div className="empty-icon">📖</div>
              <div className="empty-msg">{searchQ ? "No entries match your search." : "No entries yet."}</div>
              <div className="empty-sub">{searchQ ? "Try a different keyword." : "Write your first memory above."}</div>
            </div>
          ) : notes.map((note, idx) => (
            <NoteCard key={note.id} note={note} idx={idx} onStar={handleStar} onDelete={handleDelete} />
          ))}
        </div>

      </div>
    </>
  );
}