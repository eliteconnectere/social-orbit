import React, { useEffect, useMemo, useState } from "react";
import { createRoot } from "react-dom/client";
import { createClient } from "@supabase/supabase-js";
import { calculatePrice, pricingConfig } from "./pricing";
import "./styles.css";

const supabaseUrl = import.meta.env.VITE_SUPABASE_URL;
const supabaseKey = import.meta.env.VITE_SUPABASE_ANON_KEY;
const supabase = supabaseUrl && supabaseKey ? createClient(supabaseUrl, supabaseKey) : null;

const services = [
  { key: "profile_discovery", icon: "↗", title: "Profile discovery", description: "Promote your profile to relevant audiences who may genuinely be interested in your content.", label: "Audience discovery" },
  { key: "video_reach", icon: "◉", title: "Video reach promotion", description: "Give a selected video more opportunities to be discovered through legitimate promotion methods.", label: "Video promotion" },
  { key: "engagement_strategy", icon: "♡", title: "Engagement strategy", description: "Get help building authentic interaction through content and community strategy.", label: "Real engagement" }
];

function money(value) {
  return new Intl.NumberFormat("en-NG", { style: "currency", currency: "NGN", maximumFractionDigits: 0 }).format(Number(value || 0));
}

function App() {
  const [session, setSession] = useState(null);
  const [authReady, setAuthReady] = useState(false);
  const [authMode, setAuthMode] = useState("signin");
  const [authEmail, setAuthEmail] = useState("");
  const [authPassword, setAuthPassword] = useState("");
  const [authBusy, setAuthBusy] = useState(false);
  const [authMessage, setAuthMessage] = useState("");
  const [page, setPage] = useState("home");
  const [serviceKey, setServiceKey] = useState("profile_discovery");
  const [quantity, setQuantity] = useState(450);
  const [targetUrl, setTargetUrl] = useState("");
  const [goalNotes, setGoalNotes] = useState("");
  const [modalOpen, setModalOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const [toast, setToast] = useState("");
  const [orders, setOrders] = useState([]);
  const [ordersLoading, setOrdersLoading] = useState(false);
  const [orderError, setOrderError] = useState("");
  const [supportEmail, setSupportEmail] = useState("");
  const [supportMessage, setSupportMessage] = useState("");
  const [profileName, setProfileName] = useState("");

  useEffect(() => {
    if (!supabase) { setAuthReady(true); return; }
    supabase.auth.getSession().then(({ data }) => {
      setSession(data.session);
      setAuthReady(true);
    });
    const { data: listener } = supabase.auth.onAuthStateChange((_event, next) => setSession(next));
    return () => listener.subscription.unsubscribe();
  }, []);

  useEffect(() => {
    if (session?.user) loadOrders();
    else setOrders([]);
  }, [session?.user?.id]);

  const currentService = pricingConfig.services[serviceKey];
  const price = useMemo(() => {
    if (!currentService || currentService.quoteOnly) return null;
    try { return calculatePrice(serviceKey, Number(quantity)); }
    catch { return null; }
  }, [serviceKey, quantity, currentService]);

  function notify(message) {
    setToast(message);
    window.setTimeout(() => setToast(""), 3000);
  }

  async function authenticate(event) {
    event.preventDefault();
    if (!supabase) return setAuthMessage("Supabase connection is not configured yet.");
    setAuthBusy(true);
    setAuthMessage("");
    try {
      if (authMode === "signup") {
        const { data, error } = await supabase.auth.signUp({ email: authEmail.trim(), password: authPassword });
        if (error) throw error;
        if (!data.session) setAuthMessage("Account created. Check your email to confirm your address, then sign in.");
        else setAuthMessage("Your account is ready.");
      } else {
        const { error } = await supabase.auth.signInWithPassword({ email: authEmail.trim(), password: authPassword });
        if (error) throw error;
      }
    } catch (error) {
      setAuthMessage(error.message || "Authentication failed.");
    } finally {
      setAuthBusy(false);
    }
  }

  async function loadOrders() {
    if (!supabase || !session?.user) return;
    setOrdersLoading(true);
    setOrderError("");
    const { data, error } = await supabase
      .from("promotion_requests")
      .select("id,service,target_url,quantity,unit_price_ngn,discount_percent,total_price_ngn,status,admin_notes,created_at,fulfillment_mode")
      .order("created_at", { ascending: false });
    if (error) setOrderError(error.message);
    else setOrders(data || []);
    setOrdersLoading(false);
  }

  function openService(key) {
    setServiceKey(key);
    setQuantity(450);
    setTargetUrl("");
    setGoalNotes("");
    setModalOpen(true);
  }

  async function submitOrder(event) {
    event.preventDefault();
    if (!session?.access_token) return notify("Sign in before submitting a request.");
    if (!targetUrl.trim() || !/^https:\/\//i.test(targetUrl.trim())) return notify("Enter a valid public HTTPS TikTok URL.");
    if (!currentService.quoteOnly && !price) return notify("Enter a valid quantity of at least 450.");
    setSaving(true);
    try {
      const response = await fetch("/api/fulfillment", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "Authorization": `Bearer ${session.access_token}`
        },
        body: JSON.stringify({ serviceKey, quantity: Number(quantity), target_url: targetUrl.trim(), goal_notes: goalNotes })
      });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || "Unable to save your request.");
      setModalOpen(false);
      notify("Request submitted. It is now pending fulfillment.");
      setPage("orders");
      await loadOrders();
    } catch (error) {
      notify(error.message || "Something went wrong.");
    } finally {
      setSaving(false);
    }
  }

  async function signOut() {
    await supabase?.auth.signOut();
    setSession(null);
    setPage("home");
  }

  if (!authReady) return <div className="loading-screen">Loading Social Orbit…</div>;
  if (!session) return <main className="auth-screen">
    <div className="auth-brand"><div className="brand-mark">S</div><div><b>Social Orbit</b><small>GROWTH MARKETPLACE</small></div></div>
    <section className="auth-card">
      <div className="eyebrow">YOUR GROWTH, IN ORBIT</div>
      <h1>{authMode === "signin" ? "Welcome back." : "Create your account."}</h1>
      <p>Sign in to submit promotion requests and track fulfillment securely.</p>
      {!supabase && <div className="alert">Supabase environment variables are missing.</div>}
      <form onSubmit={authenticate}>
        <label>Email address<input type="email" value={authEmail} onChange={e=>setAuthEmail(e.target.value)} placeholder="you@example.com" required /></label>
        <label>Password<input type="password" value={authPassword} onChange={e=>setAuthPassword(e.target.value)} placeholder="At least 6 characters" minLength={6} required /></label>
        {authMessage && <div className="alert">{authMessage}</div>}
        <button className="btn primary full" disabled={authBusy || !supabase}>{authBusy ? "Please wait…" : authMode === "signin" ? "Sign in" : "Create account"}</button>
      </form>
      <div className="auth-switch">{authMode === "signin" ? "New to Social Orbit?" : "Already have an account?"} <button onClick={()=>{setAuthMode(authMode==="signin"?"signup":"signin");setAuthMessage("");}}>{authMode === "signin" ? "Create an account" : "Sign in"}</button></div>
    </section>
    <div className="creator">Created by The Bloodline💯</div>
  </main>;

  return <div className="app-shell">
    <aside className="sidebar">
      <div className="brand"><div className="brand-mark">S</div><div><b>Social Orbit</b><small>GROWTH MARKETPLACE</small></div></div>
      <div className="nav-label">WORKSPACE</div>
      <nav>
        {[["home","⌂","Overview"],["services","✦","Browse services"],["orders","▤","My orders"]].map(([key,icon,label])=><button key={key} className={page===key?"nav-active":""} onClick={()=>setPage(key)}><span>{icon}</span>{label}</button>)}
      </nav>
      <div className="sidebar-note"><b>Grow with purpose.</b><p>Discover legitimate ways to reach more people and build a real audience.</p><button className="btn soft full" onClick={()=>setPage("services")}>Explore services</button></div>
      <div className="creator">Created by The Bloodline💯</div>
    </aside>
    <main className="main-area">
      <header className="topbar"><span>Workspace / {page==="home"?"Overview":page==="services"?"Browse services":"My orders"}</span><div className="user-menu"><span>{session.user.email}</span><button className="btn soft" onClick={signOut}>Sign out</button></div></header>
      <div className="content">
        {page==="home" && <>
          <div className="welcome"><div><div className="eyebrow">YOUR GROWTH, IN ORBIT</div><h1>Build your audience.<br/>Reach the right people.</h1><p>Find promotion services that fit your content, goals and budget.</p></div><button className="btn primary" onClick={()=>setPage("services")}>Browse services →</button></div>
          <section className="hero"><div><div className="hero-kicker">SOCIAL GROWTH MARKETPLACE</div><h2>Make your next post<br/>go further.</h2><p>Explore legitimate promotion options, discover new audiences and track your service requests in one place.</p></div><button className="btn white" onClick={()=>setPage("services")}>Explore the marketplace →</button></section>
          <div className="stats"><div className="stat"><span>✦</span><div><small>Available services</small><b>3 service categories</b></div></div><div className="stat"><span>▤</span><div><small>Your requests</small><b>{orders.length} orders</b></div></div><div className="stat"><span>◉</span><div><small>Fulfillment</small><b>Manual processing</b></div></div></div>
          <div className="section-head"><div><h2>Popular service categories</h2><p>Choose a goal to see available promotion options.</p></div><button className="btn soft" onClick={()=>setPage("services")}>View all</button></div>
          <ServiceGrid onChoose={openService} compact />
        </>}
        {page==="services" && <>
          <div className="eyebrow">MARKETPLACE</div><h1 className="page-title">Browse growth services</h1><p className="subtext">TikTok is the first supported platform. Other platforms can be added later.</p>
          <div className="platform-chip">♪ TikTok <i>SUPPORTED</i></div>
          <ServiceGrid onChoose={openService} />
          <div className="notice">Social Orbit focuses on authentic audience discovery and platform-compliant promotion. It does not sell bot followers, fake views or fabricated engagement. Results are not guaranteed.</div>
        </>}
        {page==="orders" && <>
          <div className="welcome"><div><div className="eyebrow">YOUR ACTIVITY</div><h1>My orders</h1><p>Requests submitted from your Social Orbit account.</p></div><button className="btn primary" onClick={()=>setPage("services")}>Find a service</button></div>
          {orderError && <div className="alert">{orderError}</div>}
          <div className="orders-card">
            {ordersLoading ? <div className="empty">Loading your requests…</div> : orders.length===0 ? <div className="empty"><b>No orders yet</b>Your submitted service requests will appear here.</div> :
              orders.map(order=><article className="order-row" key={order.id}>
                <div className="order-main"><div className="order-title">{order.service}</div><a href={order.target_url} target="_blank" rel="noreferrer">{order.target_url}</a><div className="order-meta">Quantity: {Number(order.quantity).toLocaleString("en-NG")} · {new Date(order.created_at).toLocaleDateString()}</div>
                {order.admin_notes && <div className="admin-note"><b>Admin note:</b> {order.admin_notes}</div>}</div>
                <div className="order-side"><b>{Number(order.total_price_ngn)===0?"Quote requested":money(order.total_price_ngn)}</b><span className={"status status-"+order.status}>{order.status.replaceAll("_"," ")}</span>{Number(order.discount_percent)>0&&<small>{Number(order.discount_percent).toFixed(2)}% bulk discount</small>}</div>
              </article>)
            }
          </div>
          <button className="btn soft refresh" onClick={loadOrders}>Refresh requests</button>
        </>}
      </div>
      <footer>Created by The Bloodline💯 <span>Social Orbit · TikTok-first growth marketplace</span></footer>
    </main>

    {modalOpen && <div className="modal-backdrop" onMouseDown={e=>{if(e.target===e.currentTarget)setModalOpen(false);}}>
      <section className="modal">
        <div className="modal-head"><div><div className="eyebrow">NEW REQUEST</div><h2>Request a promotion</h2></div><button className="close" onClick={()=>setModalOpen(false)}>×</button></div>
        <form onSubmit={submitOrder}>
          <label>Service
            <select value={serviceKey} onChange={e=>{setServiceKey(e.target.value);setQuantity(450);setTargetUrl("");}}>
              {services.map(s=><option key={s.key} value={s.key}>{pricingConfig.services[s.key].name}</option>)}
            </select>
          </label>
          <label>{currentService.urlLabel}
            <input type="url" value={targetUrl} onChange={e=>setTargetUrl(e.target.value)} placeholder={currentService.urlPlaceholder} required />
          </label>
          {currentService.quoteOnly ? <div className="quote-panel"><b>Custom quote request</b><p>This service is reviewed manually. No payment is taken and the team will confirm the scope before work begins.</p></div> : <>
            <label>Quantity</label>
            <div className="quantity-presets">{[450,1000,2500,4500].map(q=><button type="button" key={q} className={Number(quantity)===q?"selected":""} onClick={()=>setQuantity(q)}>{q.toLocaleString("en-NG")}{q===4500?" +":""}</button>)}</div>
            <input className="quantity-input" type="number" min="450" step="1" value={quantity} onChange={e=>setQuantity(e.target.value)} required />
            <div className="price-breakdown">
              <div><span>Base price</span><b>{price?money(price.basePrice):"—"}</b></div>
              <div><span>Bulk discount ({price?price.discountPercent.toFixed(2):"0"}%)</span><b className="saving">−{price?money(price.discountAmount):money(0)}</b></div>
              <div className="total"><span>Final price</span><b>{price?money(price.totalPrice):"Enter at least 450"}</b></div>
            </div>
            <small className="fine-print">This is a promotion service price, not a guaranteed follower count or outcome.</small>
          </>}
          <label>Goal or additional notes (optional)<textarea rows="3" value={goalNotes} onChange={e=>setGoalNotes(e.target.value)} placeholder="Tell us about your audience, location or promotion goal…" /></label>
          <div className="notice compact-notice">Submitting saves a request for manual fulfillment. No checkout, wallet or payment is involved.</div>
          <div className="modal-actions"><button type="button" className="btn soft" onClick={()=>setModalOpen(false)}>Cancel</button><button className="btn primary" disabled={saving || (!currentService.quoteOnly&&!price)}>{saving?"Submitting…":"Submit request"}</button></div>
        </form>
      </section>
    </div>}
    {toast && <div className="toast">{toast}</div>}
  </div>;
}

function ServiceGrid({ onChoose, compact=false }) {
  return <div className="service-grid">{services.map(service=><article className="service-card" key={service.key}><div className="service-icon">{service.icon}</div><h3>{service.title}</h3><p>{service.description}</p><div className="service-foot"><span>{service.label}</span><button className="btn soft" onClick={()=>onChoose(service.key)}>Choose service</button></div></article>)}</div>;
}

createRoot(document.getElementById("root")).render(<App />);
