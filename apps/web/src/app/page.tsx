"use client";

import { useEffect, useState } from "react";
import {
  ArrowUpRight, MapPin, CalendarDays, Users, Search, Heart,
  Star, Globe2, Compass, Menu, ShieldCheck, X, LogIn,
  CalendarCheck, LogOut, RefreshCw
} from "lucide-react";

const API = process.env.NEXT_PUBLIC_API_URL || "http://localhost:4003/api/v1";

type Room = {
  id: string;
  name: string;
  description?: string;
  capacity: number;
  baseRate: number | string;
};

type Property = {
  id: string;
  name: string;
  destination: string;
  country: string;
  imageUrl: string;
  rating: number;
  rooms: Room[];
};

type Booking = {
  id: string;
  reference: string;
  status: string;
  checkIn: string;
  checkOut: string;
  guests: number;
  rooms: number;
  total: number | string;
  roomType?: { name: string; property?: { name: string } };
};

export default function Home() {
  const [query, setQuery] = useState("Goa");
  const [checkIn, setCheckIn] = useState("2027-01-12");
  const [checkOut, setCheckOut] = useState("2027-01-16");
  const [guests, setGuests] = useState(2);
  const [properties, setProperties] = useState<Property[]>([]);
  const [selected, setSelected] = useState<Property | null>(null);
  const [roomId, setRoomId] = useState("");
  const [token, setToken] = useState("");
  const [user, setUser] = useState<any>(null);
  const [bookings, setBookings] = useState<Booking[]>([]);
  const [authOpen, setAuthOpen] = useState(false);
  const [registerMode, setRegisterMode] = useState(false);
  const [bookingOpen, setBookingOpen] = useState(false);
  const [myBookingsOpen, setMyBookingsOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState("");
  const [error, setError] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [fullName, setFullName] = useState("");

  async function request(path: string, options: RequestInit = {}) {
    const response = await fetch(`${API}${path}`, {
      ...options,
      headers: {
        "Content-Type": "application/json",
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
        ...options.headers,
      },
    });
    const data = await response.json().catch(() => ({}));
    if (!response.ok) {
      throw new Error(data.error?.message || data.error?.code || `Request failed (${response.status})`);
    }
    return data;
  }

  function mapProperties(data: any[]) {
    return data.map((p) => ({
      ...p,
      rooms: p.rooms || [],
      imageUrl: p.imageUrl || "https://images.unsplash.com/photo-1571896349842-33c89424de2d?w=1000",
    }));
  }

  async function loadProperties(search = "") {
    setBusy(true);
    setError("");
    try {
      const result = await request(`/properties${search ? `?q=${encodeURIComponent(search)}` : ""}`);
      setProperties(mapProperties(result.data || []));
      if (!result.data?.length) setNotice("No stays found. Try another destination.");
      else setNotice(`${result.data.length} stays found.`);
    } catch (e: any) {
      setError(e.message);
    } finally {
      setBusy(false);
    }
  }

  async function loadBookings() {
    try {
      const result = await request("/reservations/me");
      setBookings(result.data || []);
    } catch (e: any) {
      setError(e.message);
    }
  }

  useEffect(() => {
    const savedToken = localStorage.getItem("tripsphere_token") || "";
    const savedUser = localStorage.getItem("tripsphere_user");
    if (savedToken) setToken(savedToken);
    if (savedUser) {
      try { setUser(JSON.parse(savedUser)); } catch {}
    }
    loadProperties();
  }, []);

  async function authenticate(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError("");
    try {
      if (registerMode) {
        await request("/auth/register", {
          method: "POST",
          body: JSON.stringify({ name: fullName, email, password }),
        });
      }
      const result = await request("/auth/login", {
        method: "POST",
        body: JSON.stringify({ email, password }),
      });
      setToken(result.token);
      setUser(result.user);
      localStorage.setItem("tripsphere_token", result.token);
      localStorage.setItem("tripsphere_user", JSON.stringify(result.user));
      setAuthOpen(false);
      setNotice(`Welcome, ${result.user.name}! You are signed in.`);
      setError("");
    } catch (e: any) {
      setError(e.message);
    } finally {
      setBusy(false);
    }
  }

  function logout() {
    localStorage.removeItem("tripsphere_token");
    localStorage.removeItem("tripsphere_user");
    setToken("");
    setUser(null);
    setBookings([]);
    setMyBookingsOpen(false);
    setNotice("You have been signed out.");
  }

  function openBooking(property: Property) {
    setSelected(property);
    setRoomId(property.rooms?.[0]?.id || "");
    setBookingOpen(true);
    setError("");
  }

  async function createBooking() {
    if (!token || !user) {
      setBookingOpen(false);
      setAuthOpen(true);
      setError("Please sign in before making a reservation.");
      return;
    }
    if (!selected || !roomId) {
      setError("This property has no available room type.");
      return;
    }
    if (!checkIn || !checkOut || new Date(checkOut) <= new Date(checkIn)) {
      setError("Please choose a valid check-in and check-out date.");
      return;
    }
    setBusy(true);
    setError("");
    try {
      const hold = await request("/holds", {
        method: "POST",
        body: JSON.stringify({
          roomTypeId: roomId,
          checkIn,
          checkOut,
          guests,
          rooms: 1,
        }),
      });
      const reservation = hold.data;
      const confirmation = await request(`/reservations/${reservation.id}/confirm`, {
        method: "POST",
        headers: { "Idempotency-Key": `trip-${reservation.id}-${Date.now()}` },
        body: JSON.stringify({}),
      });
      setBookingOpen(false);
      setNotice(`Booking confirmed! Reference: ${reservation.reference}`);
      await loadBookings();
      setMyBookingsOpen(true);
    } catch (e: any) {
      setError(`${e.message}. If an inventory hold was created, it will expire automatically.`);
    } finally {
      setBusy(false);
    }
  }

  async function cancelBooking(id: string) {
    if (!confirm("Are you sure you want to cancel this reservation?")) return;
    setBusy(true);
    setError("");
    try {
      await request(`/reservations/${id}/cancel`, {
        method: "POST",
        body: JSON.stringify({ reason: "Customer request" }),
      });
      setNotice("Reservation cancelled. Sandbox refund status updated where applicable.");
      await loadBookings();
    } catch (e: any) {
      setError(e.message);
    } finally {
      setBusy(false);
    }
  }

  const money = (value: any) =>
    `₹${Number(value || 0).toLocaleString("en-IN")}`;

  return (
    <main className="min-h-screen overflow-hidden bg-white text-[#203d34]">
      <header className="mx-auto flex max-w-7xl items-center justify-between px-6 py-6">
        <a className="flex items-center gap-2 text-2xl font-black tracking-tight" href="#">
          <span className="grid h-9 w-9 place-items-center rounded-xl bg-[#1c4d40] text-white">t.</span>
          tripsphere<span className="text-[#b3a58a]">.</span>
        </a>
        <nav className="hidden items-center gap-9 text-sm font-medium text-[#58635e] md:flex">
          <a href="#stays">Stays</a><a href="#destinations">Destinations</a><a href="#why">Our approach</a>
        </nav>
        <div className="flex items-center gap-2">
          {user ? (
            <>
              <button onClick={async () => { await loadBookings(); setMyBookingsOpen(true); }}
                className="rounded-full border border-[#d9ded8] px-4 py-2.5 text-sm">
                My bookings
              </button>
              <button onClick={logout} className="rounded-full bg-[#1c4d40] px-4 py-2.5 text-sm font-semibold text-white">
                <LogOut size={15} className="inline mr-1" /> Sign out
              </button>
            </>
          ) : (
            <button onClick={() => { setError(""); setAuthOpen(true); }}
              className="rounded-full bg-[#1c4d40] px-5 py-2.5 text-sm font-semibold text-white">
              Sign in / Register
            </button>
          )}
          <Menu className="md:hidden" />
        </div>
      </header>

      <section className="mx-auto max-w-7xl px-6 pt-8">
        <div className="relative min-h-[500px] overflow-hidden rounded-[2rem] bg-[#d7e4dc]">
          <img src="https://images.unsplash.com/photo-1518837695005-2083093ee35b?w=2200"
            className="absolute inset-0 h-full w-full object-cover" alt="Ocean coastline" />
          <div className="absolute inset-0 bg-gradient-to-r from-[#0e2925]/80 via-[#163d35]/35 to-transparent" />
          <div className="relative flex min-h-[500px] max-w-2xl flex-col justify-center px-8 py-16 text-white md:px-16">
            <div className="mb-6 flex items-center gap-2 text-xs font-bold uppercase tracking-[.25em] text-[#e4d9bd]">
              <Compass size={15} /> Find your somewhere
            </div>
            <h1 className="max-w-xl text-5xl font-semibold leading-[1.05] tracking-[-.045em] md:text-7xl">
              A little further.<br /><em className="font-normal">A lot more</em> you.
            </h1>
            <p className="mt-6 max-w-md text-base leading-7 text-white/85">
              Thoughtful stays for the places you have been dreaming about. Your next story starts here.
            </p>
            <a href="#stays" className="mt-9 flex w-fit items-center gap-3 rounded-full bg-[#e6d9bd] px-6 py-3.5 text-sm font-bold text-[#203d34]">
              Explore stays <ArrowUpRight size={17} />
            </a>
          </div>
        </div>

        <div className="relative z-10 mx-auto -mt-8 grid max-w-5xl gap-2 rounded-2xl border border-[#e5e6df] bg-white p-3 shadow-xl md:grid-cols-[1.3fr_1fr_1fr_.8fr_auto] md:items-center">
          <label className="flex items-center gap-3 rounded-xl px-4 py-3">
            <MapPin className="text-[#477b69]" />
            <span className="min-w-0 flex-1">
              <small className="block text-[10px] font-bold uppercase tracking-wider text-[#7d8982]">Where to?</small>
              <input value={query} onChange={e => setQuery(e.target.value)} className="w-full bg-transparent text-sm font-semibold outline-none" />
            </span>
          </label>
          <label className="flex items-center gap-3 border-t border-[#edf0eb] px-4 py-3 md:border-l md:border-t-0">
            <CalendarDays className="text-[#477b69]" />
            <span><small className="block text-[10px] font-bold uppercase tracking-wider text-[#7d8982]">Check in</small>
              <input type="date" value={checkIn} onChange={e => setCheckIn(e.target.value)} className="w-full text-sm font-semibold outline-none" />
            </span>
          </label>
          <label className="flex items-center gap-3 border-t border-[#edf0eb] px-4 py-3 md:border-l md:border-t-0">
            <CalendarDays className="text-[#477b69]" />
            <span><small className="block text-[10px] font-bold uppercase tracking-wider text-[#7d8982]">Check out</small>
              <input type="date" value={checkOut} onChange={e => setCheckOut(e.target.value)} className="w-full text-sm font-semibold outline-none" />
            </span>
          </label>
          <label className="flex items-center gap-3 border-t border-[#edf0eb] px-4 py-3 md:border-l md:border-t-0">
            <Users className="text-[#477b69]" />
            <span><small className="block text-[10px] font-bold uppercase tracking-wider text-[#7d8982]">Travelers</small>
              <select value={guests} onChange={e => setGuests(Number(e.target.value))} className="w-full bg-transparent text-sm font-semibold outline-none">
                {[1,2,3,4,5,6,7,8].map(n => <option key={n} value={n}>{n} guests</option>)}
              </select>
            </span>
          </label>
          <button disabled={busy} onClick={() => loadProperties(query)}
            className="flex items-center justify-center gap-2 rounded-xl bg-[#1c4d40] px-6 py-4 text-sm font-bold text-white disabled:opacity-50">
            <Search size={17} /> Search
          </button>
        </div>
      </section>

      {(notice || error) && (
        <div className="mx-auto mt-6 max-w-7xl px-6">
          {notice && <p className="rounded-xl bg-[#e8eee8] p-3 text-sm text-[#1c4d40]">{notice}</p>}
          {error && <p className="mt-2 rounded-xl bg-red-50 p-3 text-sm text-red-700">{error}</p>}
        </div>
      )}

      <section id="destinations" className="mx-auto max-w-7xl px-6 py-20">
        <div className="mb-9">
          <p className="mb-3 text-xs font-bold uppercase tracking-[.22em] text-[#9a8764]">A world of possibility</p>
          <h2 className="text-4xl font-semibold tracking-tight md:text-5xl">Somewhere calling?</h2>
        </div>
        <div className="grid grid-cols-2 gap-4 md:grid-cols-4">
          {[
            ["Bali","Indonesia","photo-1537996194471-e657df975ab4"],
            ["Amalfi Coast","Italy","photo-1533587851505-d119e13fa0d7"],
            ["Kyoto","Japan","photo-1493976040374-85c8e12f0c0e"],
            ["Swiss Alps","Switzerland","photo-1531366936337-7c912a4589a7"],
          ].map(([name, country, image], i) => (
            <button key={name} onClick={() => { setQuery(name); loadProperties(name); }}
              className={`group relative h-64 overflow-hidden rounded-2xl text-left md:h-80 ${i % 2 ? "md:mt-10" : ""}`}>
              <img src={`https://images.unsplash.com/${image}?w=900`} alt={name}
                className="h-full w-full object-cover transition duration-700 group-hover:scale-110" />
              <div className="absolute inset-0 bg-gradient-to-t from-black/65 to-transparent" />
              <div className="absolute bottom-5 left-5 text-white"><div className="text-xl font-semibold">{name}</div><div className="text-xs text-white/80">{country}</div></div>
            </button>
          ))}
        </div>
      </section>

      <section id="stays" className="bg-[#f0f1eb] py-20">
        <div className="mx-auto max-w-7xl px-6">
          <div className="mb-10 flex flex-wrap items-end justify-between gap-4">
            <div><p className="mb-3 text-xs font-bold uppercase tracking-[.22em] text-[#9a8764]">Stay somewhere special</p>
              <h2 className="text-4xl font-semibold tracking-tight md:text-5xl">Worth the journey.</h2>
              <p className="mt-3 text-sm text-[#707c75]">Live properties from the TripSphere inventory.</p>
            </div>
            <button onClick={() => loadProperties(query)} className="flex items-center gap-2 text-sm font-semibold">
              <RefreshCw size={15} /> Refresh stays
            </button>
          </div>
          {busy && <p className="mb-4 text-sm text-[#477b69]">Loading...</p>}
          {!properties.length && !busy && <p className="rounded-xl bg-white p-6 text-sm">No properties found. Try another destination.</p>}
          <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
            {properties.map(p => (
              <article key={p.id} className="group overflow-hidden rounded-2xl bg-white shadow-sm">
                <div className="relative h-60 overflow-hidden">
                  <img src={p.imageUrl} alt={p.name} className="h-full w-full object-cover transition duration-700 group-hover:scale-105" />
                  <span className="absolute left-4 top-4 rounded-full bg-white/90 px-3 py-1.5 text-[10px] font-bold uppercase tracking-wider">Live inventory</span>
                  <button aria-label="Save stay" className="absolute right-4 top-4 grid h-9 w-9 place-items-center rounded-full bg-white/90"><Heart size={16} /></button>
                </div>
                <div className="p-5">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs text-[#7b877f]">{p.destination} · {p.country}</span>
                    <span className="flex items-center gap-1 text-xs font-bold"><Star size={13} fill="#c19b5b" className="text-[#c19b5b}" />{p.rating}</span>
                  </div>
                  <h3 className="mt-2 text-lg font-semibold">{p.name}</h3>
                  <div className="mt-2 text-xs text-[#7b877f]">{p.rooms?.length || 0} room types</div>
                  <div className="mt-4 flex items-end justify-between">
                    <div><strong className="text-lg">{money(p.rooms?.[0]?.baseRate)}</strong><span className="text-xs text-[#7b877f]"> / night</span></div>
                    <button onClick={() => openBooking(p)} className="rounded-full bg-[#1c4d40] px-4 py-2.5 text-xs font-bold text-white">
                      Reserve <ArrowUpRight size={14} className="inline" />
                    </button>
                  </div>
                </div>
              </article>
            ))}
          </div>
        </div>
      </section>

      <section id="why" className="mx-auto grid max-w-7xl gap-12 px-6 py-24 md:grid-cols-2 md:items-center">
        <div className="relative">
          <img src="https://images.unsplash.com/photo-1470770841072-f978cf4d019e?w=1200" alt="Mountain lake" className="h-[420px] w-full rounded-[2rem] object-cover" />
          <div className="absolute -bottom-6 -right-3 rounded-2xl bg-[#e5d8bd] p-6 md:right-[-25px]"><Globe2 size={25} /><p className="mt-3 max-w-[150px] text-sm font-semibold">Travel more thoughtfully. Stay more meaningfully.</p></div>
        </div>
        <div className="md:pl-10">
          <p className="mb-4 text-xs font-bold uppercase tracking-[.22em] text-[#9a8764]">The TripSphere feeling</p>
          <h2 className="text-4xl font-semibold leading-tight tracking-tight md:text-5xl">Not just a place to sleep. A reason to go.</h2>
          <p className="mt-6 leading-8 text-[#68756d]">Find considered spaces, compare what matters and keep every detail of your journey in one place.</p>
          <div className="mt-8 grid grid-cols-2 gap-6">
            <div><ShieldCheck className="text-[#477b69]" /><h3 className="mt-3 font-semibold">Secure booking</h3><p className="mt-1 text-sm text-[#7b877f]">JWT-protected reservations.</p></div>
            <div><Heart className="text-[#477b69]" /><h3 className="mt-3 font-semibold">Memorable stays</h3><p className="mt-1 text-sm text-[#7b877f]">Live property inventory.</p></div>
          </div>
        </div>
      </section>

      <footer className="bg-[#173d34] px-6 py-12 text-white">
        <div className="mx-auto flex max-w-7xl flex-col justify-between gap-8 md:flex-row">
          <div><div className="text-2xl font-black">tripsphere<span className="text-[#c9b58e]">.</span></div><p className="mt-3 text-sm text-white/65">Go where you feel most like yourself.</p></div>
          <div className="grid grid-cols-2 gap-12 text-sm text-white/75"><div><p className="font-bold text-white">Explore</p><p className="mt-3">Destinations</p><p className="mt-2">Unique stays</p></div><div><p className="font-bold text-white">Support</p><p className="mt-3">Manage booking</p><p className="mt-2">Secure reservations</p></div></div>
        </div>
        <div className="mx-auto mt-10 max-w-7xl border-t border-white/15 pt-6 text-xs text-white/50">© 2026 TripSphere. Made for journeys worth taking.</div>
      </footer>

      {authOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/55 p-4">
          <div className="w-full max-w-md rounded-3xl bg-white p-7 shadow-2xl">
            <div className="mb-6 flex items-center justify-between">
              <div><p className="text-xs font-bold uppercase tracking-widest text-[#9a8764]">Your TripSphere account</p><h2 className="mt-2 text-2xl font-semibold">{registerMode ? "Create account" : "Welcome back"}</h2></div>
              <button onClick={() => setAuthOpen(false)} aria-label="Close"><X /></button>
            </div>
            <form onSubmit={authenticate} className="space-y-4">
              {registerMode && <input required minLength={2} value={fullName} onChange={e => setFullName(e.target.value)} placeholder="Full name" className="w-full rounded-xl border p-3 text-sm" />}
              <input required type="email" value={email} onChange={e => setEmail(e.target.value)} placeholder="Email address" className="w-full rounded-xl border p-3 text-sm" />
              <input required minLength={registerMode ? 10 : 1} type="password" value={password} onChange={e => setPassword(e.target.value)} placeholder="Password" className="w-full rounded-xl border p-3 text-sm" />
              {error && <p className="text-sm text-red-600">{error}</p>}
              <button disabled={busy} className="w-full rounded-xl bg-[#1c4d40] p-3 font-semibold text-white disabled:opacity-50">
                {busy ? "Please wait..." : registerMode ? "Create account" : "Sign in"}
              </button>
            </form>
            <button onClick={() => { setRegisterMode(!registerMode); setError(""); }} className="mt-5 w-full text-sm text-[#477b69]">
              {registerMode ? "Already registered? Sign in" : "New here? Create an account"}
            </button>
          </div>
        </div>
      )}

      {bookingOpen && selected && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/55 p-4">
          <div className="w-full max-w-lg rounded-3xl bg-white p-7 shadow-2xl">
            <div className="mb-5 flex items-start justify-between">
              <div><p className="text-xs font-bold uppercase tracking-widest text-[#9a8764]">Reservation</p><h2 className="mt-2 text-2xl font-semibold">{selected.name}</h2><p className="mt-1 text-sm text-gray-500">{selected.destination}, {selected.country}</p></div>
              <button onClick={() => setBookingOpen(false)} aria-label="Close"><X /></button>
            </div>
            <label className="mb-2 block text-sm font-semibold">Choose room</label>
            <select value={roomId} onChange={e => setRoomId(e.target.value)} className="mb-4 w-full rounded-xl border p-3 text-sm">
              {selected.rooms.map(r => <option key={r.id} value={r.id}>{r.name} · {money(r.baseRate)} / night · capacity {r.capacity}</option>)}
            </select>
            <div className="grid grid-cols-2 gap-3">
              <label className="text-sm">Check-in<input type="date" value={checkIn} onChange={e => setCheckIn(e.target.value)} className="mt-2 w-full rounded-xl border p-3" /></label>
              <label className="text-sm">Check-out<input type="date" value={checkOut} onChange={e => setCheckOut(e.target.value)} className="mt-2 w-full rounded-xl border p-3" /></label>
            </div>
            <label className="mt-4 block text-sm">Guests</label>
            <input type="number" min={1} max={12} value={guests} onChange={e => setGuests(Number(e.target.value))} className="mt-2 w-full rounded-xl border p-3" />
            <p className="mt-4 rounded-xl bg-[#e8eee8] p-3 text-xs leading-5 text-[#1c4d40]">Your room inventory will be held before confirmation. Payment uses the educational sandbox adapter; no real payment is processed.</p>
            {error && <p className="mt-3 text-sm text-red-600">{error}</p>}
            <button disabled={busy || !roomId} onClick={createBooking} className="mt-5 w-full rounded-xl bg-[#1c4d40] p-4 font-semibold text-white disabled:opacity-50">
              {busy ? "Processing reservation..." : "Hold room & confirm booking"}
            </button>
          </div>
        </div>
      )}

      {myBookingsOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/55 p-4">
          <div className="max-h-[85vh] w-full max-w-2xl overflow-y-auto rounded-3xl bg-white p-7 shadow-2xl">
            <div className="mb-6 flex items-center justify-between">
              <div><p className="text-xs font-bold uppercase tracking-widest text-[#9a8764]">Your journey</p><h2 className="mt-2 text-2xl font-semibold">My reservations</h2></div>
              <button onClick={() => setMyBookingsOpen(false)} aria-label="Close"><X /></button>
            </div>
            {!bookings.length && <p className="rounded-xl bg-[#f0f1eb] p-5 text-sm">No reservations found yet.</p>}
            <div className="space-y-3">
              {bookings.map(b => (
                <div key={b.id} className="rounded-2xl border border-[#e5e6df] p-5">
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div><h3 className="font-semibold">{b.roomType?.property?.name || "TripSphere stay"}</h3>
                      <p className="mt-1 text-xs text-gray-500">{b.roomType?.name} · {b.reference}</p></div>
                    <span className="rounded-full bg-[#e8eee8] px-3 py-1 text-xs font-bold">{b.status}</span>
                  </div>
                  <div className="mt-3 flex flex-wrap justify-between gap-2 text-sm">
                    <span>{String(b.checkIn).slice(0,10)} → {String(b.checkOut).slice(0,10)}</span>
                    <strong>{money(b.total)}</strong>
                  </div>
                  {(b.status === "CONFIRMED" || b.status === "HELD") && (
                    <button disabled={busy} onClick={() => cancelBooking(b.id)} className="mt-4 rounded-full border border-red-200 px-4 py-2 text-xs font-semibold text-red-700 disabled:opacity-50">
                      Cancel reservation
                    </button>
                  )}
                </div>
              ))}
            </div>
            <button onClick={loadBookings} className="mt-5 rounded-xl border px-4 py-3 text-sm"><RefreshCw size={14} className="mr-2 inline" /> Refresh bookings</button>
          </div>
        </div>
      )}
    </main>
  );
}
