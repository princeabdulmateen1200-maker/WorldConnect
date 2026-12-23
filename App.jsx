import React, { useEffect, useMemo, useState } from "react";
import { supabase } from "./supabase";
import { Globe2, Home, Users, MessageCircle, Languages, UserCircle, LogOut, Plus, Send, ShieldAlert, Search, Menu, X } from "lucide-react";

const sampleCommunities = [
  { id: "global", name: "Global Lounge", description: "Meet people from around the world.", kind: "Country" },
  { id: "creators", name: "Creator Corner", description: "Share ideas and support creative projects.", kind: "Interest" },
  { id: "english", name: "English Speakers", description: "Practice and discuss in English.", kind: "Language" },
  { id: "africa", name: "Africa Connect", description: "Culture, ideas and conversations across Africa.", kind: "Country" }
];

export default function App() {
  const [session, setSession] = useState(null);
  const [profile, setProfile] = useState(null);
  const [page, setPage] = useState("Home");
  const [posts, setPosts] = useState([]);
  const [communities, setCommunities] = useState(sampleCommunities);
  const [rooms, setRooms] = useState([]);
  const [comments, setComments] = useState({});
  const [notice, setNotice] = useState("");
  const [loading, setLoading] = useState(false);
  const [authMode, setAuthMode] = useState("login");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [displayName, setDisplayName] = useState("");
  const [country, setCountry] = useState("");
  const [bio, setBio] = useState("");
  const [draft, setDraft] = useState("");
  const [commentDrafts, setCommentDrafts] = useState({});
  const [roomDraft, setRoomDraft] = useState("");
  const [activeRoom, setActiveRoom] = useState(null);
  const [mobileMenu, setMobileMenu] = useState(false);

  useEffect(() => {
    if (!supabase) return;
    supabase.auth.getSession().then(({ data }) => setSession(data.session));
    const { data: listener } = supabase.auth.onAuthStateChange((_event, next) => setSession(next));
    return () => listener.subscription.unsubscribe();
  }, []);

  useEffect(() => {
    if (!session || !supabase) { setProfile(null); return; }
    loadProfile();
    loadData();
  }, [session]);

  useEffect(() => {
    if (!session || !supabase) return;
    const channel = supabase.channel("worldconnect-live")
      .on("postgres_changes", { event: "*", schema: "public", table: "posts" }, loadPosts)
      .on("postgres_changes", { event: "*", schema: "public", table: "room_messages" }, loadRooms)
      .subscribe();
    return () => { supabase.removeChannel(channel); };
  }, [session]);

  async function loadProfile() {
    const { data } = await supabase.from("profiles").select("*").eq("id", session.user.id).maybeSingle();
    setProfile(data);
    if (data) { setDisplayName(data.display_name || ""); setCountry(data.country || ""); setBio(data.bio || ""); }
  }
  async function loadData() { await Promise.all([loadPosts(), loadCommunities(), loadRooms()]); }
  async function loadPosts() {
    const { data, error } = await supabase.from("posts").select("id, body, created_at, author_id, profiles(display_name,country)").order("created_at", { ascending: false }).limit(60);
    if (!error) setPosts(data || []);
  }
  async function loadCommunities() {
    const { data } = await supabase.from("communities").select("*").order("name");
    if (data?.length) setCommunities(data);
  }
  async function loadRooms() {
    const { data } = await supabase.from("room_messages").select("id, room_id, body, created_at, author_id, profiles(display_name)").order("created_at").limit(100);
    if (!data) return;
    const grouped = data.reduce((acc, item) => ((acc[item.room_id] ||= []).push(item), acc), {});
    setRooms(grouped);
  }
  async function authenticate(e) {
    e.preventDefault(); setLoading(true); setNotice("");
    if (!supabase) { setNotice("Add your Supabase URL and anon key to .env.local first."); setLoading(false); return; }
    let result;
    if (authMode === "signup") result = await supabase.auth.signUp({ email, password, options: { data: { display_name: displayName } } });
    else result = await supabase.auth.signInWithPassword({ email, password });
    setNotice(result.error?.message || (authMode === "signup" ? "Account created. Check your email if confirmation is enabled." : "Welcome back."));
    setLoading(false);
  }
  async function saveProfile(e) {
    e.preventDefault();
    const { error } = await supabase.from("profiles").upsert({ id: session.user.id, display_name: displayName.trim(), country: country.trim(), bio: bio.trim() });
    setNotice(error?.message || "Profile saved."); await loadProfile();
  }
  async function createPost(e) {
    e.preventDefault(); if (!draft.trim()) return;
    const { error } = await supabase.from("posts").insert({ author_id: session.user.id, body: draft.trim() });
    if (error) setNotice(error.message); else { setDraft(""); await loadPosts(); }
  }
  async function addComment(postId) {
    const body = (commentDrafts[postId] || "").trim(); if (!body) return;
    const { error } = await supabase.from("comments").insert({ post_id: postId, author_id: session.user.id, body });
    if (error) setNotice(error.message); else { setCommentDrafts(v => ({ ...v, [postId]: "" })); setNotice("Comment added."); }
  }
  async function sendRoomMessage(roomId) {
    if (!roomDraft.trim()) return;
    const { error } = await supabase.from("room_messages").insert({ room_id: roomId, author_id: session.user.id, body: roomDraft.trim() });
    if (error) setNotice(error.message); else { setRoomDraft(""); await loadRooms(); }
  }
  async function reportItem(targetType, targetId) {
    const reason = window.prompt("Briefly explain why you are reporting this content:");
    if (!reason?.trim()) return;
    const { error } = await supabase.from("reports").insert({ reporter_id: session.user.id, target_type: targetType, target_id: targetId, reason: reason.trim() });
    setNotice(error?.message || "Report submitted for moderator review.");
  }
  async function signOut() { await supabase.auth.signOut(); setPage("Home"); }
  const nav = [
    ["Home", Home], ["Communities", Users], ["Discussion rooms", MessageCircle],
    ["Language groups", Languages], ["My profile", UserCircle]
  ];
  const selectedRoomMessages = activeRoom ? (rooms[activeRoom] || []) : [];

  if (!session) return <div className="auth-shell"><div className="auth-card">
    <div className="brand"><span className="brand-icon"><Globe2/></span><span>World<span>Connect</span></span></div>
    <p className="eyebrow">YOUR WORLD. YOUR VOICE. YOUR COMMUNITY.</p>
    <h1>{authMode === "login" ? "Welcome back" : "Join the community"}</h1>
    <p className="muted">Connect respectfully with people and communities around the world.</p>
    <form onSubmit={authenticate} className="form">
      {authMode === "signup" && <label>Display name<input required value={displayName} onChange={e=>setDisplayName(e.target.value)} placeholder="How should people know you?"/></label>}
      <label>Email address<input type="email" required value={email} onChange={e=>setEmail(e.target.value)} placeholder="you@example.com"/></label>
      <label>Password<input type="password" minLength="8" required value={password} onChange={e=>setPassword(e.target.value)} placeholder="At least 8 characters"/></label>
      <button className="primary" disabled={loading}>{loading ? "Please wait…" : authMode === "login" ? "Sign in" : "Create account"}</button>
    </form>
    <p className="switch">{authMode === "login" ? "New to WorldConnect?" : "Already a member?"} <button className="text-button" onClick={()=>{setAuthMode(authMode==="login"?"signup":"login");setNotice("");}}>{authMode==="login"?"Create an account":"Sign in"}</button></p>
    {notice && <p className="notice">{notice}</p>}
    <p className="tiny">Be kind. Protect your personal information. Report content that breaks community rules.</p>
  </div></div>;

  return <div className="app">
    <header className="topbar">
      <button className="menu-toggle" onClick={()=>setMobileMenu(!mobileMenu)} aria-label="Menu">{mobileMenu?<X/>:<Menu/>}</button>
      <div className="brand"><span className="brand-icon"><Globe2/></span><span>World<span>Connect</span></span></div>
      <div className="search"><Search size={17}/><input placeholder="Search communities (coming soon)" disabled/></div>
      <button className="avatar" onClick={()=>setPage("My profile")}>{(profile?.display_name || "M").slice(0,1).toUpperCase()}</button>
    </header>
    <div className="layout">
      <aside className={`sidebar ${mobileMenu?"show":""}`}>
        <div className="side-label">MENU</div>
        {nav.map(([label, Icon])=><button key={label} className={`nav-item ${page===label?"active":""}`} onClick={()=>{setPage(label);setMobileMenu(false);setActiveRoom(null);}}><Icon size={19}/>{label}</button>)}
        <div className="side-label community-label">YOUR COMMUNITIES</div>
        {communities.slice(0,5).map(c=><button className="community-link" key={c.id} onClick={()=>{setPage("Communities");setMobileMenu(false);}}> <span className="dot"></span>{c.name}</button>)}
        <div className="sidebar-bottom"><button className="nav-item" onClick={signOut}><LogOut size={18}/>Sign out</button></div>
      </aside>
      <main className="main">
        {notice && <div className="notice-bar">{notice}<button onClick={()=>setNotice("")}>×</button></div>}
        {page==="Home" && <>
          <section className="welcome"><div><p className="eyebrow">A COMMUNITY WITHOUT BORDERS</p><h1>Discover a world of <span>connection.</span></h1><p>Share ideas, join conversations and find your community.</p></div><Globe2 className="welcome-globe"/></section>
          <section className="composer card"><div className="section-title"><h2>Share with the community</h2><span className="pill">Public feed</span></div><form onSubmit={createPost}><textarea value={draft} onChange={e=>setDraft(e.target.value)} maxLength="1000" placeholder="What would you like to share? Keep it respectful and don't post private information."/><div className="composer-foot"><span>{draft.length}/1000</span><button className="primary small" disabled={!draft.trim()}><Plus size={16}/> Publish post</button></div></form></section>
          <div className="section-heading"><div><h2>Community feed</h2><p className="muted">Ideas and updates from members</p></div></div>
          {posts.length===0 ? <Empty title="Your feed is ready" text="Be the first to share something with the community."/> : posts.map(post=><article className="card post" key={post.id}><div className="post-head"><div className="mini-avatar">{(post.profiles?.display_name||"M").slice(0,1).toUpperCase()}</div><div><strong>{post.profiles?.display_name||"Member"}</strong><p className="muted">{post.profiles?.country||"WorldConnect member"} · {new Date(post.created_at).toLocaleString()}</p></div><button className="icon-button" title="Report post" onClick={()=>reportItem("post",post.id)}><ShieldAlert size={17}/></button></div><p className="post-body">{post.body}</p><div className="comment-row"><input value={commentDrafts[post.id]||""} onChange={e=>setCommentDrafts(v=>({...v,[post.id]:e.target.value}))} placeholder="Write a respectful comment…"/><button className="icon-button blue" onClick={()=>addComment(post.id)} aria-label="Send comment"><Send size={17}/></button></div></article>)}
        </>}
        {page==="Communities" && <><PageTitle title="Country & interest communities" subtitle="Find people who share your interests and experiences."/><div className="community-grid">{communities.map(c=><article className="card community-card" key={c.id}><div className="community-symbol"><Globe2/></div><span className="pill">{c.kind||"Community"}</span><h3>{c.name}</h3><p className="muted">{c.description||"A place to connect and share ideas."}</p><button className="secondary" onClick={()=>{setPage("Discussion rooms");setActiveRoom(c.id);}}>Open discussions</button></article>)}</div></>}
        {page==="Discussion rooms" && <><PageTitle title="Discussion rooms" subtitle="Join a moderated room and take part in live conversations."/><div className="room-layout"><div className="card room-list">{communities.map(c=><button key={c.id} className={`room-choice ${activeRoom===c.id?"chosen":""}`} onClick={()=>setActiveRoom(c.id)}><MessageCircle size={18}/><span>{c.name}</span></button>)}</div><div className="card room-panel">{activeRoom ? <><h3>{communities.find(c=>c.id===activeRoom)?.name||"Discussion room"}</h3><div className="messages">{selectedRoomMessages.map(m=><div className="message" key={m.id}><strong>{m.profiles?.display_name||"Member"}</strong><p>{m.body}</p><small>{new Date(m.created_at).toLocaleTimeString()}</small></div>)}</div><div className="comment-row"><input value={roomDraft} onChange={e=>setRoomDraft(e.target.value)} placeholder="Write a message…"/><button className="primary small" onClick={()=>sendRoomMessage(activeRoom)}><Send size={16}/></button></div></>:<Empty title="Choose a room" text="Select a community to see its discussion."/>}</div></div></>}
        {page==="Language groups" && <><PageTitle title="Language communities" subtitle="Connect through language, culture and shared learning."/><div className="community-grid">{["English Speakers","French Conversations","Spanish Community","Portuguese Speakers","Arabic Language Exchange","Multilingual Creators"].map(name=><article className="card community-card" key={name}><div className="community-symbol"><Languages/></div><span className="pill">Language</span><h3>{name}</h3><p className="muted">A welcoming space for respectful language and culture discussions.</p><button className="secondary" onClick={()=>setPage("Discussion rooms")}>Explore rooms</button></article>)}</div></>}
        {page==="My profile" && <><PageTitle title="My profile" subtitle="Choose what you want other members to see."/><form className="card profile-form" onSubmit={saveProfile}><label>Display name<input required maxLength="40" value={displayName} onChange={e=>setDisplayName(e.target.value)}/></label><label>Country<input maxLength="60" value={country} onChange={e=>setCountry(e.target.value)} placeholder="Country or region"/></label><label>About me<textarea maxLength="240" value={bio} onChange={e=>setBio(e.target.value)} placeholder="Share a little about your interests (avoid personal contact details)."/></label><button className="primary">Save profile</button></form></>}
        <footer>WorldConnect · Connect respectfully · <button onClick={()=>setNotice("Community guidelines: be respectful, don't share private information, and report harmful content.")}>Community guidelines</button></footer>
      </main>
      <aside className="rightbar"><div className="card side-card"><h3>Community guidelines</h3><ul><li>Be respectful and welcoming.</li><li>Keep personal information private.</li><li>Report harassment or unsafe content.</li><li>Only share content you have permission to post.</li></ul></div><div className="card side-card"><h3>Explore</h3><p className="muted">Discover country, language and interest communities.</p><button className="secondary full" onClick={()=>setPage("Communities")}>Browse communities</button></div><p className="tiny">A safer community starts with everyone.</p></aside>
    </div>
  </div>;
}
function PageTitle({title,subtitle}) { return <div className="page-title"><h1>{title}</h1><p>{subtitle}</p></div>; }
function Empty({title,text}) { return <div className="card empty"><div className="community-symbol"><Globe2/></div><h3>{title}</h3><p className="muted">{text}</p></div>; }
