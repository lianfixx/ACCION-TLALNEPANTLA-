// La ruta · portal de trabajo de Acción Política Juvenil Tlalnepantla.
// Este archivo se recuperó el 24/12/2026 de la versión publicada, porque el original no se había guardado.
// Es equivalente a lo publicado (ver README.md). Las variables cortas dentro de cada función vienen de esa recuperación.
import { createClient } from "@supabase/supabase-js";
import JSZip from "jszip";

// Fechas. Cambian dentro del Word sin tocar su formato.
var DIAS = ["domingo", "lunes", "martes", "miércoles", "jueves", "viernes", "sábado"];
var MESES = ["enero", "febrero", "marzo", "abril", "mayo", "junio", "julio", "agosto", "septiembre", "octubre", "noviembre", "diciembre"];
function parteFecha(s) {
  if (!s) {
    return null;
  }
  let [e, t, r] = s.split("-").map(Number);
  return {
    y: e,
    m: t,
    d: r,
    w: new Date(Date.UTC(e, t - 1, r)).getUTCDay(),
  };
}
function fechaLarga(s, e = true) {
  let t = parteFecha(s);
  return t ? `${DIAS[t.w]} ${t.d} de ${MESES[t.m - 1]}${e ? " de " + t.y : ""}` : "Sin fecha";
}
function mayusculaInicial(s) {
  return s && s[0].toUpperCase() + s.slice(1);
}
function escapaRegex(s) {
  return s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}
function diaSinImportarMayuscula(s) {
  return `[${s[0].toUpperCase()}${s[0]}]${escapaRegex(s.slice(1))}`;
}
function patronesDeFecha(s, e) {
  let t = parteFecha(s);
  let r = parteFecha(e);
  let i = DIAS[t.w];
  let n = t.d;
  let a = MESES[t.m - 1];
  let o = t.y;
  let c = DIAS[r.w];
  let d = r.d;
  let l = MESES[r.m - 1];
  let h = r.y;
  let g = (v, m) => (v[0] === v[0].toUpperCase() ? mayusculaInicial(m) : m);
  let p = "(?<![0-9])";
  return [
    {
      re: new RegExp(`${p}(${diaSinImportarMayuscula(i)}) ${n} de ${escapaRegex(a)} de ${o}(?![0-9])`, "g"),
      to: (v, m) => `${g(m, c)} ${d} de ${l} de ${h}`,
    },
    {
      re: new RegExp(`${p}(${diaSinImportarMayuscula(i)}) ${n} de ${escapaRegex(a)}(?! de [0-9])`, "g"),
      to: (v, m) => `${g(m, c)} ${d} de ${l}`,
    },
    {
      re: new RegExp(`${p}${n} de ${escapaRegex(a)} de ${o}(?![0-9])`, "g"),
      to: () => `${d} de ${l} de ${h}`,
    },
    {
      re: new RegExp(`${p}${n} de ${escapaRegex(a)}(?! de [0-9])`, "g"),
      to: () => `${d} de ${l}`,
    },
  ];
}
function recorreHora(s, e, t) {
  let r = s * 60 + e + t;
  r = ((r % 1440) + 1440) % 1440;
  return [Math.floor(r / 60), r % 60];
}
function aMinutos(s) {
  if (!s) {
    return null;
  }
  let [e, t] = s.split(":").map(Number);
  return e * 60 + t;
}
function actualizaTexto(s, e) {
  let t = 0;
  let r = [];
  let i = s;
  for (let a of e.dates || [])
    if (!(!a.orig || !a.cur || a.orig === a.cur)) {
      for (let o of patronesDeFecha(a.orig, a.cur))
        i = i.replace(o.re, (...c) => {
          t++;
          r.push(o.to(...c));
          return `\0${r.length - 1}\0`;
        });
    }
  let n = (aMinutos(e.time_cur) ?? 0) - (aMinutos(e.time_orig) ?? 0);
  if (e.time_orig && e.time_cur && n !== 0) {
    i = i.replace(/(?<![0-9:])([0-2]?[0-9]):([0-5][0-9])(?![0-9])/g, (a, o, c) => {
      let [d, l] = recorreHora(Number(o), Number(c), n);
      t++;
      return `${o.length === 2 && o[0] === "0" ? String(d).padStart(2, "0") : String(d)}:${String(l).padStart(2, "0")}`;
    });
  }
  i = i.replace(/\u0000(\d+)\u0000/g, (a, o) => r[Number(o)]);
  return [i, t];
}
function actualizaXmlDeWord(s, e) {
  let t = 0;
  return [
    s.replace(/(<w:t(?:\s[^>]*)?>)([^<]*)(<\/w:t>)/g, (i, n, a, o) => {
      let [c, d] = actualizaTexto(a, e);
      t += d;
      if (d && !/xml:space=/.test(n)) {
        n = n.replace("<w:t", '<w:t xml:space="preserve"');
      }
      return n + c + o;
    }),
    t,
  ];
}
function cambioAlgunaFecha(s) {
  let e = (s.dates || []).some((r) => r.orig && r.cur && r.orig !== r.cur);
  let t = s.time_orig && s.time_cur && s.time_orig !== s.time_cur;
  return e || t;
}

// Conexión y utilidades
// La dirección y la llave pública entran al compilar (construye.mjs las lee de .env).
var SUPABASE_URL = __SUPABASE_URL__;
var SUPABASE_ANON = __SUPABASE_ANON__;
var db = createClient(SUPABASE_URL, SUPABASE_ANON, {
  auth: {
    persistSession: true,
    autoRefreshToken: true,
    detectSessionInUrl: false,
  },
  realtime: {
    params: {
      eventsPerSecond: 5,
    },
  },
});
var busca = (s, e = document) => e.querySelector(s);
var raiz = () => document.getElementById("root");
var esc = (s) =>
  String(s ?? "").replace(
    /[&<>"']/g,
    (e) =>
      ({
        "&": "&amp;",
        "<": "&lt;",
        ">": "&gt;",
        '"': "&quot;",
        "'": "&#39;",
      })[e],
  );
var dosDigitos = (s) => String(s).padStart(2, "0");
var iniciales = (s) =>
  (s || "?")
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((e) => e[0])
    .join("")
    .toUpperCase();
var pesoLegible = (s) => (s > 1048576 ? (s / 1048576).toFixed(1) + " MB" : Math.max(1, Math.round(s / 1024)) + " KB");
var espera = (s) => new Promise((e) => setTimeout(e, s));
function haceCuanto(s) {
  if (!s) {
    return "nunca";
  }
  let e = (Date.now() - new Date(s).getTime()) / 1e3;
  if (e < 60) {
    return "hace un momento";
  }
  if (e < 3600) {
    return `hace ${Math.floor(e / 60)} min`;
  }
  if (e < 86400) {
    return `hace ${Math.floor(e / 3600)} h`;
  }
  let t = new Date(s);
  return `${t.getDate()} ${["ene", "feb", "mar", "abr", "may", "jun", "jul", "ago", "sep", "oct", "nov", "dic"][t.getMonth()]}, ${dosDigitos(t.getHours())}:${dosDigitos(t.getMinutes())}`;
}
function aviso(s, e = "") {
  let t = document.createElement("div");
  t.className = "toast " + e;
  t.textContent = s;
  document.getElementById("toasts").appendChild(t);
  setTimeout(() => {
    t.style.transition = "opacity .3s";
    t.style.opacity = "0";
    setTimeout(() => t.remove(), 300);
  }, 3600);
}

// Iconos y nombres
var ICONOS = {
  home: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M3 10.5 12 3l9 7.5"/><path d="M5 9.5V21h14V9.5"/></svg>',
  route:
    '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><circle cx="6" cy="19" r="2.5"/><circle cx="18" cy="5" r="2.5"/><path d="M8.5 19H16a3.5 3.5 0 0 0 0-7H8a3.5 3.5 0 0 1 0-7h7.5"/></svg>',
  docs: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M14 3H6.5A1.5 1.5 0 0 0 5 4.5v15A1.5 1.5 0 0 0 6.5 21h11a1.5 1.5 0 0 0 1.5-1.5V8z"/><path d="M14 3v5h5"/><path d="M9 13h6M9 17h6"/></svg>',
  notes:
    '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M4 5.5A1.5 1.5 0 0 1 5.5 4h13A1.5 1.5 0 0 1 20 5.5v9a1.5 1.5 0 0 1-1.5 1.5H10l-5 4v-4h0a1 1 0 0 1-1-1z"/></svg>',
  team: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><circle cx="9" cy="8" r="3.5"/><path d="M2.5 20a6.5 6.5 0 0 1 13 0"/><path d="M16 4.5a3.5 3.5 0 0 1 0 7"/><path d="M18.5 14.5A6.5 6.5 0 0 1 21.5 20"/></svg>',
  pulse:
    '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M3 12h4l2.5-6 5 12L17 12h4"/></svg>',
  help: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="9"/><path d="M9.5 9.5a2.5 2.5 0 1 1 3.5 2.3c-.6.3-1 .8-1 1.5v.7"/><circle cx="12" cy="17" r=".6" fill="currentColor"/></svg>',
  out: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M15 4h3.5A1.5 1.5 0 0 1 20 5.5v13a1.5 1.5 0 0 1-1.5 1.5H15"/><path d="M10 16l-4-4 4-4M6 12h10"/></svg>',
  cal: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><rect x="3.5" y="5" width="17" height="15.5" rx="2"/><path d="M3.5 10h17M8 3v4M16 3v4"/></svg>',
  pin: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M12 21s7-6.2 7-11.5a7 7 0 0 0-14 0C5 14.8 12 21 12 21z"/><circle cx="12" cy="9.5" r="2.5"/></svg>',
  down: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M12 4v11M7 10.5l5 5 5-5M5 20h14"/></svg>',
  up: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M12 20V9M7 13.5l5-5 5 5M5 4h14"/></svg>',
  check:
    '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M5 12.5l4.5 4.5L19 7.5"/></svg>',
  x: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M6 6l12 12M18 6 6 18"/></svg>',
  edit: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M4 20h4L19 9l-4-4L4 16z"/></svg>',
  key: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><circle cx="8" cy="15" r="4"/><path d="M11 12l9-9M16 7l3 3"/></svg>',
  eye: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12z"/><circle cx="12" cy="12" r="3"/></svg>',
  user: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="8" r="4"/><path d="M4 21a8 8 0 0 1 16 0"/></svg>',
};
var TIPOS_DE_DOCUMENTO = {
  formato: "Formato de Evento",
  oficio: "Oficio",
  invitacion: "Invitación",
  convocatoria: "Convocatoria",
  plan: "Plan de Trabajo",
  constancia: "Constancia",
  formulario: "Formulario",
  otro: "Otro",
};
var ROLES = {
  owner: "Coordinación general",
  coord: "Coordinación",
  member: "Equipo",
};
var ACCIONES = {
  entrada: ["entró al portal", ICONOS.key],
  regreso: ["volvió al portal", ICONOS.key],
  salida: ["cerró sesión", ICONOS.out],
  vista: ["abrió", ICONOS.eye],
  descarga: ["descargó", ICONOS.down],
  fecha_cambiada: ["cambió fechas de", ICONOS.cal],
  documento_subido: ["subió", ICONOS.up],
  documento_approved: ["aprobó", ICONOS.check],
  documento_rejected: ["rechazó", ICONOS.x],
  documento_archived: ["archivó", ICONOS.docs],
  documento_pending: ["envió a revisión", ICONOS.docs],
  nota_creada: ["dejó una nota", ICONOS.notes],
  nota_done: ["resolvió una nota", ICONOS.check],
  nota_open: ["reabrió una nota", ICONOS.notes],
  usuario_active: ["aprobó la cuenta de", ICONOS.user],
  usuario_blocked: ["bloqueó la cuenta de", ICONOS.x],
  usuario_pending: ["regresó a pendiente a", ICONOS.user],
  cuenta_creada: ["creó su cuenta", ICONOS.user],
  clave_cambiada: ["cambió su contraseña", ICONOS.key],
};
var estado = {
  session: null,
  me: null,
  events: [],
  docs: [],
  notes: [],
  people: {},
  activity: [],
  online: new Map(),
  ready: false,
  route: "",
  authEmail: "",
  filters: {
    docs: "todos",
    notes: "open",
    act: "todo",
    q: "",
  },
  editing: null,
  dirty: false,
};
var esDueno = () => estado.me?.role === "owner" && estado.me?.status === "active";
var puedeEditar = () => ["owner", "coord"].includes(estado.me?.role) && estado.me?.status === "active";
var persona = (s) =>
  (s ? estado.people[s] : null) || {
    name: s ? "Alguien" : "Coordinación general",
    email: "",
  };
var eventoPorId = (s) => estado.events.find((e) => e.id === s);

// Datos y tiempo real
async function registraActividad(s, e = "", t = {}) {
  if (estado.session) {
    try {
      await db.from("activity").insert({
        actor: estado.session.user.id,
        action: s,
        target: String(e).slice(0, 200),
        meta: t,
      });
    } catch {}
  }
}
async function cargaTodo() {
  let [s, e, t, r] = await Promise.all([
    db.from("events").select("*").order("position"),
    db.from("documents").select("*").order("created_at", {
      ascending: false,
    }),
    db.from("notes").select("*").order("created_at", {
      ascending: false,
    }),
    db.from("profiles").select("id,name,email,role,status,last_seen,created_at,approved_at,tutorial_done"),
  ]);
  estado.events = s.data || [];
  estado.docs = e.data || [];
  estado.notes = t.data || [];
  estado.people = Object.fromEntries((r.data || []).map((i) => [i.id, i]));
  if (esDueno()) {
    await cargaActividad();
  }
}
async function cargaActividad() {
  let { data: s } = await db
    .from("activity")
    .select("*")
    .order("created_at", {
      ascending: false,
    })
    .limit(400);
  estado.activity = s || [];
}
var relojRepintado = null;
function repintaPronto() {
  clearTimeout(relojRepintado);
  relojRepintado = setTimeout(() => {
    let s = document.activeElement;
    if (s && (s.tagName === "TEXTAREA" || (s.tagName === "INPUT" && s.type !== "checkbox")) && s.value) {
      repintaPronto();
      return;
    }
    if (estado.editing || document.querySelector(".scrim")) {
      repintaPronto();
      return;
    }
    pinta(false);
  }, 400);
}
var canalBase = null;
var canalPresencia = null;
function abreTiempoReal() {
  if (canalBase) {
    return;
  }
  canalBase = db.channel("ruta-db");
  let s = {
    events: async () => {
      let { data: e } = await db.from("events").select("*").order("position");
      estado.events = e || estado.events;
    },
    documents: async () => {
      let { data: e } = await db.from("documents").select("*").order("created_at", {
        ascending: false,
      });
      estado.docs = e || estado.docs;
    },
    notes: async () => {
      let { data: e } = await db.from("notes").select("*").order("created_at", {
        ascending: false,
      });
      estado.notes = e || estado.notes;
    },
    profiles: async () => {
      let { data: e } = await db.from("profiles").select("id,name,email,role,status,last_seen,created_at,approved_at,tutorial_done");
      if (e) {
        estado.people = Object.fromEntries(e.map((t) => [t.id, t]));
        estado.me = estado.people[estado.session.user.id] || estado.me;
      }
    },
    activity: async () => {
      if (esDueno()) {
        await cargaActividad();
      }
    },
  };
  for (let e of Object.keys(s))
    canalBase.on(
      "postgres_changes",
      {
        event: "*",
        schema: "public",
        table: e,
      },
      async () => {
        await s[e]();
        repintaPronto();
      },
    );
  canalBase.subscribe();
  canalPresencia = db.channel("ruta-online", {
    config: {
      presence: {
        key: estado.session.user.id,
      },
    },
  });
  canalPresencia.on(
    "presence",
    {
      event: "sync",
    },
    () => {
      let e = canalPresencia.presenceState();
      estado.online = new Map(Object.keys(e).map((r) => [r, e[r][0]]));
      let t = document.getElementById("online-count");
      if (t) {
        t.textContent = estado.online.size === 1 ? "1 en línea" : `${estado.online.size} en línea`;
      }
      if (["actividad", "equipo", ""].includes(estado.route.split("/")[0])) {
        repintaPronto();
      }
    },
  );
  canalPresencia.subscribe(async (e) => {
    if (e === "SUBSCRIBED") {
      await canalPresencia.track({
        id: estado.session.user.id,
        name: estado.me?.name || "",
        at: new Date().toISOString(),
      });
    }
  });
}
function cierraTiempoReal() {
  if (canalBase) {
    db.removeChannel(canalBase);
  }
  if (canalPresencia) {
    db.removeChannel(canalPresencia);
  }
  canalBase = null;
  canalPresencia = null;
}

// Sesión y rutas
async function arranca() {
  let { data: s } = await db.auth.getSession();
  estado.session = s.session;
  db.auth.onAuthStateChange((e, t) => {
    estado.session = t;
    if (e === "SIGNED_OUT") {
      sessionStorage.removeItem("ruta-visit");
      cierraTiempoReal();
      estado.me = null;
      estado.ready = false;
      irA("entrar");
    }
  });
  window.addEventListener("hashchange", alCambiarRuta);
  alCambiarRuta();
}
function irA(s) {
  if (location.hash !== "#/" + s) {
    location.hash = "#/" + s;
  } else {
    alCambiarRuta();
  }
}
var RUTAS_DE_ACCESO = ["entrar", "crear", "verificar", "recuperar", "codigo-recuperacion", "nueva-clave"];
async function alCambiarRuta() {
  let s = location.hash.replace(/^#\/?/, "");
  let e = s.split("/")[0];
  if (!estado.session) {
    return !RUTAS_DE_ACCESO.includes(e) || e === "nueva-clave" ? irA("entrar") : pintaAcceso(e);
  }
  if (e === "nueva-clave") {
    return pintaAcceso("nueva-clave");
  }
  if (!estado.me) {
    let { data: t, error: r } = await db.from("profiles").select("*").eq("id", estado.session.user.id).maybeSingle();
    if (r || !t) {
      await espera(800);
      let i = await db.from("profiles").select("*").eq("id", estado.session.user.id).maybeSingle();
      estado.me = i.data;
    } else {
      estado.me = t;
    }
    if (!estado.me) {
      return pintaEspera("error");
    }
  }
  if (estado.me.status !== "active") {
    return pintaEspera(estado.me.status);
  }
  if (RUTAS_DE_ACCESO.includes(e)) {
    return irA("");
  }
  if (!estado.ready) {
    raiz().innerHTML = '<div class="center-load"><img src="/img/cacomixtle.png" alt="Cargando"></div>';
    await cargaTodo();
    abreTiempoReal();
    estado.ready = true;
    if (!sessionStorage.getItem("ruta-visit")) {
      sessionStorage.setItem("ruta-visit", "1");
      registraActividad(sessionStorage.getItem("ruta-login") ? "entrada" : "regreso", navigator.userAgent.slice(0, 160));
      sessionStorage.removeItem("ruta-login");
    }
    marcaPresencia();
    setInterval(marcaPresencia, 5 * 60 * 1e3);
  }
  estado.route = s;
  pinta(true);
  registraVista(s);
  if (!estado.me.tutorial_done && !document.querySelector(".tour")) {
    setTimeout(() => abreGuia(), 700);
  }
}
function marcaPresencia() {
  if (estado.session) {
    db.from("profiles")
      .update({
        last_seen: new Date().toISOString(),
      })
      .eq("id", estado.session.user.id)
      .then(() => {});
  }
}
var vistasRecientes = {};
function registraVista(s) {
  let e = s || "inicio";
  if (vistasRecientes[e] && Date.now() - vistasRecientes[e] < 12e4) {
    return;
  }
  vistasRecientes[e] = Date.now();
  let [t, r] = e.split("/");
  let i =
    t === "ruta" && r
      ? eventoPorId(r)?.title || r
      : {
          inicio: "Inicio",
          ruta: "La ruta",
          documentos: "Documentos",
          notas: "Notas",
          equipo: "Equipo",
          actividad: "Actividad",
          cuenta: "Mi cuenta",
        }[t] || e;
  registraActividad("vista", i, {
    route: e,
  });
}

// Pantallas de acceso
function marcoDeAcceso(s) {
  return `<main class="auth"><section class="auth-card glass view">
    <div class="auth-brand"><img src="/img/aj-logo.png" alt=""><div><b>Acción Política Juvenil Tlalnepantla</b><span>La ruta · Plan de Trabajo</span></div></div>
    ${s}</section></main>`;
}
function pintaAcceso(s) {
  let e = esc(estado.authEmail);
  let t = {
    entrar: `<h1>Bienvenido de vuelta</h1><p class="lead">Entra con tu correo y tu contraseña.</p>
      <form id="f-login" novalidate>
        <div class="field"><label for="em">Correo</label><input class="input" id="em" type="email" autocomplete="email" required value="${e}"></div>
        <div class="field"><label for="pw">Contraseña</label><input class="input" id="pw" type="password" autocomplete="current-password" required></div>
        <div id="msg"></div>
        <button class="btn btn-primary btn-full" type="submit">Entrar</button>
      </form>
      <div class="links"><button data-go="crear">Crear mi cuenta</button><button data-go="recuperar">Olvidé mi contraseña</button></div>`,
    crear: `<h1>Crea tu cuenta</h1><p class="lead">Te mandamos un código a tu correo para confirmarla. Después la coordinación aprueba tu acceso.</p>
      <form id="f-signup" novalidate>
        <div class="field"><label for="nm">Nombre completo</label><input class="input" id="nm" autocomplete="name" required maxlength="80"></div>
        <div class="field"><label for="em">Correo</label><input class="input" id="em" type="email" autocomplete="email" required value="${e}"></div>
        <div class="field"><label for="pw">Contraseña</label><input class="input" id="pw" type="password" autocomplete="new-password" required minlength="10"><span class="hint">Al menos 10 caracteres, con letras y números.</span></div>
        <div id="msg"></div>
        <button class="btn btn-primary btn-full" type="submit">Crear cuenta</button>
      </form>
      <div class="links"><button data-go="entrar">Ya tengo cuenta</button></div>`,
    verificar: `<h1>Revisa tu correo</h1><p class="lead">Escribe el código de 6 dígitos que enviamos a <b>${e || "tu correo"}</b>.</p>
      <form id="f-verify" novalidate>${casillasDeCodigo()}<div id="msg"></div>
        <button class="btn btn-primary btn-full" type="submit">Confirmar cuenta</button></form>
      <div class="links"><button id="resend">Enviar otro código</button><button data-go="entrar">Volver</button></div>`,
    recuperar: `<h1>Recupera tu acceso</h1><p class="lead">Escribe tu correo y te enviamos un código para crear una contraseña nueva.</p>
      <form id="f-forgot" novalidate>
        <div class="field"><label for="em">Correo</label><input class="input" id="em" type="email" autocomplete="email" required value="${e}"></div>
        <div id="msg"></div>
        <button class="btn btn-primary btn-full" type="submit">Enviar código</button></form>
      <div class="links"><button data-go="entrar">Volver a entrar</button></div>`,
    "codigo-recuperacion": `<h1>Escribe el código</h1><p class="lead">Lo enviamos a <b>${e || "tu correo"}</b>. Vence en una hora.</p>
      <form id="f-recode" novalidate>${casillasDeCodigo()}<div id="msg"></div>
        <button class="btn btn-primary btn-full" type="submit">Continuar</button></form>
      <div class="links"><button id="resend-rec">Enviar otro código</button><button data-go="recuperar">Cambiar correo</button></div>`,
    "nueva-clave": `<h1>Tu contraseña nueva</h1><p class="lead">Elige una que no uses en otro lado.</p>
      <form id="f-newpw" novalidate>
        <div class="field"><label for="pw">Contraseña nueva</label><input class="input" id="pw" type="password" autocomplete="new-password" required minlength="10"></div>
        <div class="field"><label for="pw2">Repítela</label><input class="input" id="pw2" type="password" autocomplete="new-password" required minlength="10"></div>
        <div id="msg"></div>
        <button class="btn btn-primary btn-full" type="submit">Guardar y entrar</button></form>`,
  };
  raiz().innerHTML = marcoDeAcceso(t[s] || t.entrar);
  conectaCasillasDeCodigo();
  let r = busca("form");
  if (r) {
    setTimeout(() => (r.querySelector('input:not([value]), input[value=""]') || r.querySelector("input"))?.focus(), 50);
  }
}
function casillasDeCodigo() {
  return `<div class="code-row" role="group" aria-label="Código de 6 dígitos">${Array.from(
    {
      length: 6,
    },
    (s, e) =>
      `<input class="input" inputmode="numeric" autocomplete="${e === 0 ? "one-time-code" : "off"}" maxlength="1" aria-label="Dígito ${e + 1}" data-code="${e}">`,
  ).join("")}</div>`;
}
function conectaCasillasDeCodigo() {
  let s = [...document.querySelectorAll("[data-code]")];
  s.forEach((e, t) => {
    e.addEventListener("input", () => {
      let r = e.value.replace(/\D/g, "");
      if (r.length > 1) {
        r.split("")
          .slice(0, 6 - t)
          .forEach((i, n) => {
            s[t + n].value = i;
          });
        s[Math.min(5, t + r.length - 1)].focus();
      } else {
        e.value = r;
        if (r && s[t + 1]) {
          s[t + 1].focus();
        }
      }
      if (s.every((i) => i.value)) {
        e.form.requestSubmit();
      }
    });
    e.addEventListener("keydown", (r) => {
      if (r.key === "Backspace" && !e.value && s[t - 1]) {
        s[t - 1].focus();
      }
    });
    e.addEventListener("paste", (r) => {
      let i = (r.clipboardData.getData("text") || "").replace(/\D/g, "").slice(0, 6);
      if (i) {
        r.preventDefault();
        i.split("").forEach((n, a) => {
          if (s[a]) {
            s[a].value = n;
          }
        });
        s[Math.min(5, i.length - 1)].focus();
        if (i.length === 6) {
          e.form.requestSubmit();
        }
      }
    });
  });
}
var codigoEscrito = () => [...document.querySelectorAll("[data-code]")].map((s) => s.value).join("");
function mensajeDeFormulario(s, e = "bad") {
  let t = busca("#msg");
  if (t) {
    t.innerHTML = s ? `<div class="msg msg-${e}">${esc(s)}</div>` : "";
  }
}
function ocupado(s, e, t) {
  let r = s?.querySelector("button[type=submit]");
  if (r) {
    if (e) {
      r.dataset.l = r.textContent;
      r.textContent = t || "Un momento";
      r.disabled = true;
    } else {
      r.textContent = r.dataset.l || r.textContent;
      r.disabled = false;
    }
  }
}
function errorEnPalabras(s) {
  let e = (s?.message || "").toLowerCase();
  return e.includes("invalid login")
    ? "El correo o la contraseña no coinciden."
    : e.includes("email not confirmed")
      ? "Tu correo aún no está confirmado. Te enviamos un código nuevo."
      : e.includes("already registered") || e.includes("already been registered")
        ? "Ya existe una cuenta con ese correo. Entra o recupera tu contraseña."
        : e.includes("expired") || (e.includes("invalid") && e.includes("token"))
          ? "El código no es válido o ya venció. Pide uno nuevo."
          : e.includes("rate") || e.includes("security purposes")
            ? "Espera un minuto antes de pedir otro código."
            : e.includes("password")
              ? "La contraseña debe tener al menos 10 caracteres."
              : e.includes("network") || e.includes("fetch")
                ? "No hay conexión. Revisa tu internet."
                : "Algo no salió bien. Intenta de nuevo.";
}
document.addEventListener("submit", async (s) => {
  let e = s.target;
  if (!e.id?.startsWith("f-")) {
    return;
  }
  s.preventDefault();
  mensajeDeFormulario("");
  let t = (r) => (e.querySelector("#" + r)?.value || "").trim();
  try {
    if (e.id === "f-login") {
      if (((estado.authEmail = t("em").toLowerCase()), !estado.authEmail || !t("pw"))) {
        return mensajeDeFormulario("Escribe tu correo y tu contraseña.");
      }
      ocupado(e, true, "Entrando");
      let { error: r } = await db.auth.signInWithPassword({
        email: estado.authEmail,
        password: e.querySelector("#pw").value,
      });
      if ((ocupado(e, false), r)) {
        return (r.message || "").toLowerCase().includes("not confirmed")
          ? (await db.auth.resend({
              type: "signup",
              email: estado.authEmail,
            }),
            irA("verificar"))
          : mensajeDeFormulario(errorEnPalabras(r));
      }
      sessionStorage.setItem("ruta-login", "1");
      estado.me = null;
      estado.ready = false;
      let { data: i } = await db.auth.getSession();
      estado.session = i.session;
      irA("");
    }
    if (e.id === "f-signup") {
      let r = t("nm");
      let i = e.querySelector("#pw").value;
      if (((estado.authEmail = t("em").toLowerCase()), r.length < 3)) {
        return mensajeDeFormulario("Escribe tu nombre completo.");
      }
      if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(estado.authEmail)) {
        return mensajeDeFormulario("Revisa tu correo.");
      }
      if (i.length < 10 || !/[a-zA-Z]/.test(i) || !/[0-9]/.test(i)) {
        return mensajeDeFormulario("La contraseña necesita al menos 10 caracteres, con letras y números.");
      }
      ocupado(e, true, "Creando");
      let { data: n, error: a } = await db.auth.signUp({
        email: estado.authEmail,
        password: i,
        options: {
          data: {
            name: r,
          },
        },
      });
      if ((ocupado(e, false), a)) {
        return mensajeDeFormulario(errorEnPalabras(a));
      }
      if (n.user && Array.isArray(n.user.identities) && n.user.identities.length === 0) {
        return mensajeDeFormulario("Ya existe una cuenta con ese correo. Entra o recupera tu contraseña.");
      }
      if (n.session) {
        estado.session = n.session;
        sessionStorage.setItem("ruta-login", "1");
        return irA("");
      }
      irA("verificar");
    }
    if (e.id === "f-verify") {
      let r = codigoEscrito();
      if (r.length !== 6) {
        return mensajeDeFormulario("Escribe los 6 dígitos.");
      }
      ocupado(e, true, "Confirmando");
      let { data: i, error: n } = await db.auth.verifyOtp({
        email: estado.authEmail,
        token: r,
        type: "signup",
      });
      if ((ocupado(e, false), n)) {
        return mensajeDeFormulario(errorEnPalabras(n));
      }
      estado.session = i.session;
      estado.me = null;
      estado.ready = false;
      sessionStorage.setItem("ruta-login", "1");
      await registraActividad("cuenta_creada", estado.authEmail);
      irA("");
    }
    if (e.id === "f-forgot") {
      if (((estado.authEmail = t("em").toLowerCase()), !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(estado.authEmail))) {
        return mensajeDeFormulario("Revisa tu correo.");
      }
      ocupado(e, true, "Enviando");
      let { error: r } = await db.auth.resetPasswordForEmail(estado.authEmail);
      if ((ocupado(e, false), r)) {
        return mensajeDeFormulario(errorEnPalabras(r));
      }
      irA("codigo-recuperacion");
    }
    if (e.id === "f-recode") {
      let r = codigoEscrito();
      if (r.length !== 6) {
        return mensajeDeFormulario("Escribe los 6 dígitos.");
      }
      ocupado(e, true, "Revisando");
      let { data: i, error: n } = await db.auth.verifyOtp({
        email: estado.authEmail,
        token: r,
        type: "recovery",
      });
      if ((ocupado(e, false), n)) {
        return mensajeDeFormulario(errorEnPalabras(n));
      }
      estado.session = i.session;
      irA("nueva-clave");
    }
    if (e.id === "f-newpw") {
      let r = e.querySelector("#pw").value;
      let i = e.querySelector("#pw2").value;
      if (r.length < 10 || !/[a-zA-Z]/.test(r) || !/[0-9]/.test(r)) {
        return mensajeDeFormulario("Al menos 10 caracteres, con letras y números.");
      }
      if (r !== i) {
        return mensajeDeFormulario("Las contraseñas no coinciden.");
      }
      ocupado(e, true, "Guardando");
      let { error: n } = await db.auth.updateUser({
        password: r,
      });
      if ((ocupado(e, false), n)) {
        return mensajeDeFormulario(errorEnPalabras(n));
      }
      await registraActividad("clave_cambiada", "");
      aviso("Contraseña actualizada", "ok");
      estado.me = null;
      estado.ready = false;
      sessionStorage.setItem("ruta-login", "1");
      irA("");
    }
    if (e.id === "f-note") {
      await guardaNota(e);
    }
    if (e.id === "f-upload") {
      await subeDocumento(e);
    }
    if (e.id === "f-account") {
      await guardaCuenta(e);
    }
  } catch (r) {
    ocupado(e, false);
    mensajeDeFormulario(errorEnPalabras(r));
  }
});
var relojAprobacion = null;
function pintaEspera(s) {
  let e = s === "blocked";
  raiz().innerHTML = marcoDeAcceso(`
    <img src="/img/cacomixtle.png" alt="" style="width:110px;height:110px;object-fit:contain;display:block;margin:0 auto 10px">
    <h1 style="text-align:center">${e ? "Tu acceso está pausado" : "Tu cuenta está lista"}</h1>
    <p class="lead" style="text-align:center">${e ? "Habla con la coordinación general si crees que es un error." : "Falta que la coordinación general apruebe tu acceso. Esta pantalla se abre sola en cuanto lo haga."}</p>
    ${e ? "" : '<div class="msg msg-info" style="text-align:center">Puedes dejar esta pestaña abierta.</div>'}
    <div class="links" style="justify-content:center"><button id="logout-p">Cerrar sesión</button></div>`);
  clearInterval(relojAprobacion);
  if (!e) {
    relojAprobacion = setInterval(async () => {
      let { data: t } = await db.from("profiles").select("*").eq("id", estado.session.user.id).maybeSingle();
      if (t?.status === "active") {
        clearInterval(relojAprobacion);
        estado.me = t;
        sessionStorage.setItem("ruta-login", "1");
        alCambiarRuta();
      }
    }, 8e3);
  }
}

// Armazón de la aplicación
function menu() {
  let s = esDueno() ? estado.docs.filter((i) => i.status === "pending").length : 0;
  let e = esDueno() ? Object.values(estado.people).filter((i) => i.status === "pending").length : 0;
  let t = estado.notes.filter((i) => i.status === "open").length;
  let r = [
    ["", "Inicio", ICONOS.home, 0, "nav-inicio"],
    ["ruta", "La ruta", ICONOS.route, 0, "nav-ruta"],
    ["documentos", "Documentos", ICONOS.docs, s, "nav-docs"],
    ["notas", "Notas", ICONOS.notes, t, "nav-notas"],
    ["equipo", "Equipo", ICONOS.team, e, "nav-equipo"],
  ];
  if (esDueno()) {
    r.push(["actividad", "Actividad", ICONOS.pulse, 0, "nav-actividad"]);
  }
  return r;
}
function armazon(s, e) {
  let t = estado.route.split("/")[0];
  let r = menu()
    .map(
      ([n, a, o, c, d]) =>
        `<a href="#/${n}" class="${t === n ? "on" : ""}" data-tour="${d}">${o}<span>${a}</span>${c ? `<span class="count">${c}</span>` : ""}</a>`,
    )
    .join("");
  let i = menu()
    .map(([n, a, o, c, d]) => `<a href="#/${n}" class="${t === n ? "on" : ""}" data-tour="${d}">${o}<span>${a}</span></a>`)
    .join("");
  return `<div class="app">
    <aside class="side"><div class="side-inner glass">
      <div class="brand"><img src="/img/aj-logo.png" alt=""><div><b>La ruta</b><span>Plan de Trabajo</span></div></div>
      <nav class="nav">${r}</nav>
      <div class="side-foot">
        <a class="btn btn-ghost btn-s" href="#/cuenta" style="justify-content:flex-start">${ICONOS.user}<span>Mi cuenta</span></a>
        <button class="btn btn-ghost btn-s" data-act="tour" data-tour="help" style="justify-content:flex-start">${ICONOS.help}<span>Cómo usar</span></button>
        <div class="me"><span class="avatar">${esc(iniciales(estado.me.name))}<i class="dot"></i></span><div><b>${esc(estado.me.name || estado.me.email)}</b><span>${ROLES[estado.me.role]}</span></div></div>
      </div>
    </div></aside>
    <main class="main">
      <header class="top glass">
        <div class="crumbs">${e}</div>
        <div class="top-actions">
          <span class="live" title="Personas con el portal abierto"><i></i><span id="online-count">${estado.online.size || 1} en línea</span></span>
          <button class="btn btn-ghost btn-s" data-act="tour" aria-label="Cómo usar">${ICONOS.help}<span class="hide-s">Cómo usar</span></button>
          <button class="btn btn-ghost btn-s" data-act="logout" aria-label="Cerrar sesión">${ICONOS.out}</button>
        </div>
      </header>
      <div class="view" id="view">${s}</div>
    </main>
    <nav class="mobile-bar glass">${i}</nav>
  </div>`;
}
function pinta(s) {
  let [e, t] = estado.route.split("/");
  let r = "";
  let i = "";
  if (e === "" || e === "inicio") {
    r = vistaInicio();
    i = "<b>Inicio</b>";
  } else if (e === "ruta" && t) {
    let a = eventoPorId(t);
    r = a ? vistaEvento(a) : vistaNoEncontrada();
    i = `<a href="#/ruta">La ruta</a><span>/</span><b>${esc(a?.title || "")}</b>`;
  } else if (e === "ruta") {
    r = vistaRuta();
    i = "<b>La ruta</b>";
  } else if (e === "documentos") {
    r = vistaDocumentos();
    i = "<b>Documentos</b>";
  } else if (e === "notas") {
    r = vistaNotas();
    i = "<b>Notas</b>";
  } else if (e === "equipo") {
    r = vistaEquipo();
    i = "<b>Equipo</b>";
  } else if (e === "actividad" && esDueno()) {
    r = vistaActividad();
    i = "<b>Actividad</b>";
  } else if (e === "cuenta") {
    r = vistaCuenta();
    i = "<b>Mi cuenta</b>";
  } else {
    r = vistaNoEncontrada();
    i = "<b>Inicio</b>";
  }
  let n = window.scrollY;
  raiz().innerHTML = armazon(r, i);
  if (s) {
    window.scrollTo({
      top: 0,
    });
  } else {
    window.scrollTo({
      top: n,
    });
  }
}
function vistaNoEncontrada() {
  return '<section class="panel glass empty"><img src="/img/cacomixtle.png" alt=""><p>No encontramos esta página.</p><p class="mt"><a class="btn btn-ghost" href="#/">Volver al inicio</a></p></section>';
}
function fechaPrincipal(s) {
  return ((s.dates || []).find((t) => t.main) || (s.dates || [])[0])?.cur || null;
}
function datoFechaPrincipal(s) {
  return (s.dates || []).find((e) => e.main) || (s.dates || [])[0];
}
function etiquetaDeFecha(s) {
  let e = datoFechaPrincipal(s);
  return e?.cur
    ? `<span class="chip ${e.confirmed ? "ok" : "pc"}">${e.confirmed ? "Confirmada" : "Por confirmar"}</span>`
    : '<span class="chip pc">Fecha por definir</span>';
}
function fechaYHora(s) {
  let e = datoFechaPrincipal(s);
  return e?.cur ? mayusculaInicial(fechaLarga(e.cur)) + (s.time_cur ? ` · ${s.time_cur} h` : "") : "Fecha por definir";
}
function cuentaDocumentos(s) {
  return estado.docs.filter((e) => e.event_id === s.id && e.status === "approved").length;
}
function cuentaNotas(s) {
  return estado.notes.filter((e) => e.event_id === s.id && e.status === "open").length;
}

// Vistas
function vistaInicio() {
  let s = estado.events.filter((l) => l.kind !== "proyecto");
  let e = new Date().toISOString().slice(0, 10);
  let t = s
    .filter((l) => (fechaPrincipal(l) || "9999") >= e)
    .sort((l, h) => (fechaPrincipal(l) || "9999").localeCompare(fechaPrincipal(h) || "9999"))
    .slice(0, 4);
  let r = estado.docs.filter((l) => l.status === "approved").length;
  let i = estado.notes.filter((l) => l.status === "open");
  let n = Object.values(estado.people).filter((l) => l.status === "active").length;
  let a = estado.docs.filter((l) => l.status === "pending");
  let o = Object.values(estado.people).filter((l) => l.status === "pending");
  let c = new Date().getHours();
  return `<div class="stagger">
    <section class="hero glass">
      <div>
        <div class="eyebrow">${c < 12 ? "Buenos días" : c < 19 ? "Buenas tardes" : "Buenas noches"}, ${esc((estado.me.name || "").split(" ")[0])}</div>
        <h1>La ruta</h1>
        <p>El Plan de Trabajo de Acción Política Juvenil Tlalnepantla en un solo lugar. Cada evento con su Formato, sus oficios, sus invitaciones y sus fechas, listo para trabajar en equipo.</p>
        <div class="by">Por <b>Yohualli Emiliano García Milla</b></div>
      </div>
      <img class="mascot" src="/img/cacomixtle.png" alt="Cacomixtle de Acción Política Juvenil Tlalnepantla">
    </section>
    <section class="grid grid-4 mt">
      <a class="stat glass" href="#/ruta" style="text-decoration:none"><b>${s.length}</b><span>Eventos en la ruta</span></a>
      <a class="stat glass" href="#/documentos" style="text-decoration:none"><b>${r}</b><span>Documentos listos</span></a>
      <a class="stat glass ${i.length ? "accent" : ""}" href="#/notas" style="text-decoration:none"><b>${i.length}</b><span>Notas por atender</span></a>
      <a class="stat glass" href="#/equipo" style="text-decoration:none"><b>${n}</b><span>Personas en el equipo</span></a>
    </section>
    ${
      esDueno() && (a.length || o.length)
        ? `<section class="panel glass mt">
      <div class="panel-h"><h2>Esperan tu aprobación</h2><span class="sub">${a.length + o.length} pendientes</span></div>
      ${o.map((l) => `<div class="doc"><span class="avatar">${esc(iniciales(l.name))}</span><div><b>${esc(l.name || l.email)}</b><small>${esc(l.email)} · cuenta nueva ${haceCuanto(l.created_at)}</small></div><div class="doc-actions"><button class="btn btn-ok btn-s" data-act="user-approve" data-id="${l.id}">${ICONOS.check}Aprobar</button><button class="btn btn-bad btn-s" data-act="user-block" data-id="${l.id}">Rechazar</button></div></div>`).join("")}
      ${a.map((l) => filaDeDocumento(l, true)).join("")}
    </section>`
        : ""
    }
    <section class="grid grid-main mt">
      <div class="panel glass">
        <div class="panel-h"><h2>Lo que sigue</h2><a class="btn btn-ghost btn-s" href="#/ruta">Ver la ruta completa</a></div>
        <div class="route">${t.map((l) => tarjetaDeEvento(l)).join("") || '<p class="empty">Sin eventos próximos.</p>'}</div>
      </div>
      <div class="panel glass">
        <div class="panel-h"><h2>Notas recientes</h2><a class="btn btn-ghost btn-s" href="#/notas">Todas</a></div>
        ${
          i
            .slice(0, 5)
            .map((l) => tarjetaDeNota(l, true))
            .join("") || '<p class="empty">No hay notas abiertas.</p>'
        }
      </div>
    </section>
  </div>`;
}
function tarjetaDeEvento(s) {
  let e = estado.events.indexOf(s) + 1;
  let t = cuentaDocumentos(s);
  let r = cuentaNotas(s);
  return `<a class="stop glass" href="#/ruta/${s.id}">
    <span class="num">${dosDigitos(e)}</span>
    <div><h3>${esc(s.title)}</h3>
      <div class="meta"><span>${ICONOS.cal}${esc(fechaYHora(s))}</span>${s.place ? `<span>${ICONOS.pin}${esc(s.place.split(",")[0])}</span>` : ""}</div>
    </div>
    <div class="chips">${etiquetaDeFecha(s)}${t ? `<span class="chip kind">${t} doc.</span>` : ""}${r ? `<span class="chip warn">${r} nota${r > 1 ? "s" : ""}</span>` : ""}</div>
  </a>`;
}
function vistaRuta() {
  let s = estado.events.filter((t) => t.kind !== "proyecto");
  let e = estado.events.filter((t) => t.kind === "proyecto");
  return `<div class="stagger">
    <section class="panel glass">
      <div class="panel-h"><div><div class="eyebrow">Plan de Trabajo 2026 a 2027</div><h2 style="font-size:30px;margin-top:4px">La ruta</h2></div>
      <span class="sub">Todas las fechas están por confirmar hasta que la coordinación las marque como confirmadas.</span></div>
      <div class="route">${s.map((t) => tarjetaDeEvento(t)).join("")}</div>
    </section>
    ${e.length ? `<section class="panel glass mt"><div class="panel-h"><h2>Proyectos grandes</h2></div><div class="route">${e.map((t) => tarjetaDeEvento(t)).join("")}</div></section>` : ""}
  </div>`;
}
function vistaEvento(s) {
  let e = estado.docs.filter(
    (i) => i.event_id === s.id && (i.status === "approved" || (i.status === "pending" && (esDueno() || i.uploaded_by === estado.me.id))),
  );
  let t = estado.notes.filter((i) => i.event_id === s.id);
  let r = cambioAlgunaFecha(s);
  return `<div class="stagger">
    <section class="ev-head glass">
      <div class="eyebrow">${dosDigitos(estado.events.indexOf(s) + 1)} · ${s.kind === "proyecto" ? "Proyecto" : s.kind === "programa" ? "Programa" : "Evento"}</div>
      <h1 style="margin-top:6px">${esc(s.title)}</h1>
      ${s.subtitle ? `<div class="subtitle">${esc(s.subtitle)}</div>` : ""}
      ${s.summary ? `<p class="summary">${esc(s.summary)}</p>` : ""}
      <div class="chips mt" style="justify-content:flex-start">${etiquetaDeFecha(s)}<span class="chip kind">${esc(s.status || "Propuesta")}</span></div>
    </section>
    <section class="grid grid-main mt">
      <div class="grid">
        <div class="panel glass">
          <div class="panel-h"><h2>Documentos</h2><button class="btn btn-primary btn-s" data-act="upload" data-ev="${s.id}">${ICONOS.up}Subir documento</button></div>
          ${r ? '<div class="msg msg-info" style="margin-bottom:8px">Las fechas cambiaron. Los Word con el interruptor activo se descargan ya con las fechas y horarios nuevos, con el mismo formato.</div>' : ""}
          ${e.map((i) => filaDeDocumento(i)).join("") || '<p class="empty">Aún no hay documentos en este evento.</p>'}
        </div>
        <div class="panel glass">
          <div class="panel-h"><h2>Plan del evento</h2></div>
          <dl class="kv">
            ${s.objective ? `<dt>Objetivo</dt><dd>${esc(s.objective)}</dd>` : ""}
            ${s.audience ? `<dt>A quién va</dt><dd>${esc(s.audience)}</dd>` : ""}
            ${s.host ? `<dt>Anfitrión</dt><dd>${esc(s.host)}</dd>` : ""}
            ${s.place ? `<dt>Lugar</dt><dd>${esc(s.place)}</dd>` : ""}
          </dl>
          ${(s.agenda || []).length ? `<h3 class="mt-l" style="font-size:18px;margin-bottom:6px">Programa</h3><div class="agenda">${s.agenda.map((i) => `<div><b>${esc(i.t)}</b><span>${esc(i.d)}</span></div>`).join("")}</div>` : ""}
          ${(s.pending || []).length ? `<h3 class="mt-l" style="font-size:18px;margin-bottom:10px">Pendientes por confirmar</h3><ul class="list">${s.pending.map((i) => `<li>${esc(i)}</li>`).join("")}</ul>` : ""}
        </div>
      </div>
      <div class="grid">
        <div class="panel glass" data-tour="fechas">
          <div class="panel-h"><h2>Fechas</h2>${puedeEditar() ? '<span class="sub">Un clic para cambiar</span>' : ""}</div>
          ${panelDeFechas(s)}
        </div>
        <div class="panel glass">
          <div class="panel-h"><h2>Notas</h2><span class="sub">${t.filter((i) => i.status === "open").length} abiertas</span></div>
          ${t.map((i) => tarjetaDeNota(i)).join("") || '<p class="hint">Si algo debe cambiar, déjalo aquí.</p>'}
          <form id="f-note" class="composer" data-ev="${s.id}">
            <textarea class="input" name="body" placeholder="Escribe qué cambiarías y por qué" maxlength="4000" aria-label="Nota"></textarea>
            ${e.length ? `<select class="select input" name="doc" aria-label="Documento"><option value="">Sobre el evento en general</option>${e.map((i) => `<option value="${i.id}">${esc(i.title)}</option>`).join("")}</select>` : ""}
            <button class="btn btn-primary" type="submit">Dejar nota</button>
          </form>
        </div>
      </div>
    </section>
  </div>`;
}
function panelDeFechas(s) {
  let e = s.dates || [];
  if (!e.length) {
    return '<p class="hint">Este evento todavía no tiene fecha.</p>';
  }
  let t = e
    .map((i, n) => {
      let a = estado.editing && estado.editing.ev === s.id && estado.editing.i === n;
      return `<div class="date-row">
      <div><div class="lbl">${esc(i.label)}</div>
        <div class="val">${i.cur ? esc(mayusculaInicial(fechaLarga(i.cur))) : "Por definir"}${i.cur && i.orig && i.cur !== i.orig ? `<span class="was">${esc(fechaLarga(i.orig))}</span>` : ""}</div>
        <div style="margin-top:4px"><span class="chip ${i.confirmed ? "ok" : "pc"}">${i.confirmed ? "Confirmada" : "Por confirmar"}</span></div>
      </div>
      ${puedeEditar() && !a ? `<button class="btn btn-ghost btn-s" data-act="date-edit" data-ev="${s.id}" data-i="${n}">${ICONOS.edit}Cambiar</button>` : ""}
      ${
        a
          ? `<div class="date-edit">
        <input class="input" type="date" id="date-in" value="${esc(i.cur || i.orig || "")}" aria-label="Nueva fecha">
        <button class="btn btn-primary btn-s" data-act="date-save" data-ev="${s.id}" data-i="${n}">Guardar</button>
        <button class="btn btn-ghost btn-s" data-act="date-cancel">Cancelar</button>
        <label class="switch" style="grid-column:1/-1"><input type="checkbox" id="date-conf" ${i.confirmed ? "checked" : ""}>Marcar como confirmada</label>
        ${i.orig && i.cur !== i.orig ? `<button class="btn btn-ghost btn-s" style="grid-column:1/-1" data-act="date-reset" data-ev="${s.id}" data-i="${n}">Regresar a la fecha original</button>` : ""}
      </div>`
          : ""
      }
    </div>`;
    })
    .join("");
  let r = s.time_orig
    ? `<div class="date-row">
      <div><div class="lbl">Hora de inicio</div><div class="val">${esc(s.time_cur || s.time_orig)} h${s.time_cur && s.time_cur !== s.time_orig ? `<span class="was">${esc(s.time_orig)} h</span>` : ""}</div>
      <p class="hint" style="margin-top:4px">Al cambiarla, todo el programa del documento se recorre igual.</p></div>
      ${puedeEditar() ? (estado.editing && estado.editing.ev === s.id && estado.editing.i === "time" ? `<div class="date-edit"><input class="input" type="time" id="time-in" value="${esc(s.time_cur || s.time_orig)}" aria-label="Nueva hora"><button class="btn btn-primary btn-s" data-act="time-save" data-ev="${s.id}">Guardar</button><button class="btn btn-ghost btn-s" data-act="date-cancel">Cancelar</button></div>` : `<button class="btn btn-ghost btn-s" data-act="time-edit" data-ev="${s.id}">${ICONOS.edit}Cambiar</button>`) : ""}
    </div>`
    : "";
  return t + r;
}
function iconoDeArchivo(s) {
  let e = (s.file_name || "").toLowerCase();
  return e.endsWith(".pdf")
    ? ["PDF", "pdf"]
    : /\.(png|jpe?g|webp|gif)$/.test(e)
      ? ["IMG", "img"]
      : /\.(xlsx?|csv)$/.test(e)
        ? ["XLS", "xls"]
        : /\.pptx?$/.test(e)
          ? ["PPT", "pdf"]
          : ["DOC", ""];
}
function filaDeDocumento(s, e = false) {
  let [t, r] = iconoDeArchivo(s);
  let i = eventoPorId(s.event_id);
  let n = (s.file_name || "").toLowerCase().endsWith(".docx");
  let a = n && s.apply_dates && i && cambioAlgunaFecha(i);
  let o =
    s.status === "pending"
      ? '<span class="chip warn">En revisión</span>'
      : s.status === "rejected"
        ? '<span class="chip bad">Rechazado</span>'
        : "";
  let c = persona(s.uploaded_by);
  return `<div class="doc">
    <span class="doc-ic ${r}">${t}</span>
    <div><b>${esc(s.title)}</b>
      <small><span class="chip kind">${TIPOS_DE_DOCUMENTO[s.kind] || "Documento"}</span>${e && i ? `<span>${esc(i.title)}</span>` : ""}<span>v${s.version}</span><span>${pesoLegible(s.size)}</span><span>${esc(c.name || c.email)} · ${haceCuanto(s.created_at)}</span>${o}</small>
      ${s.note ? `<small style="margin-top:4px">${esc(s.note)}</small>` : ""}
      ${esDueno() && n && i && !e ? `<label class="switch" style="margin-top:8px"><input type="checkbox" data-act="apply-dates" data-id="${s.id}" ${s.apply_dates ? "checked" : ""}>Actualizar fechas al descargar</label>` : ""}
    </div>
    <div class="doc-actions">
      <button class="btn btn-ghost btn-s" data-act="download" data-id="${s.id}" title="${a ? "Con las fechas actuales" : ""}">${ICONOS.down}${a ? "Descargar al día" : "Descargar"}</button>
      ${a ? `<button class="btn btn-ghost btn-s" data-act="download-orig" data-id="${s.id}">Original</button>` : ""}
      ${s.status === "approved" && !e ? `<button class="btn btn-ghost btn-s" data-act="replace" data-id="${s.id}">${ICONOS.up}Reemplazar</button>` : ""}
      ${esDueno() && s.status === "pending" ? `<button class="btn btn-ok btn-s" data-act="doc-approve" data-id="${s.id}">${ICONOS.check}Aprobar</button><button class="btn btn-bad btn-s" data-act="doc-reject" data-id="${s.id}">Rechazar</button>` : ""}
      ${esDueno() && !e ? `<button class="btn btn-ghost btn-s" data-act="doc-delete" data-id="${s.id}" aria-label="Eliminar">${ICONOS.x}</button>` : ""}
    </div>
  </div>`;
}
function tarjetaDeNota(s, e = false) {
  let t = persona(s.author);
  let r = eventoPorId(s.event_id);
  let i = s.document_id ? estado.docs.find((a) => a.id === s.document_id) : null;
  let n = puedeEditar() || s.author === estado.me.id;
  return `<div class="note ${s.status === "done" ? "done" : ""}">
    <span class="avatar">${esc(iniciales(t.name))}</span>
    <div><div class="who"><b>${esc(t.name || t.email)}</b><span>${haceCuanto(s.created_at)}</span>${e && r ? `<a href="#/ruta/${r.id}">${esc(r.title)}</a>` : ""}${i ? `<span class="chip kind">${esc(i.title)}</span>` : ""}${s.status === "done" ? '<span class="chip ok">Resuelta</span>' : ""}</div>
      <p>${esc(s.body)}</p>
      ${n ? `<div class="acts">${s.status === "open" ? `<button class="btn btn-ok btn-s" data-act="note-done" data-id="${s.id}">${ICONOS.check}Resuelta</button>` : `<button class="btn btn-ghost btn-s" data-act="note-open" data-id="${s.id}">Reabrir</button>`}</div>` : ""}
    </div>
  </div>`;
}
function vistaDocumentos() {
  let s = estado.filters.q.toLowerCase();
  let e = estado.filters.docs;
  let r = estado.docs
    .filter(
      (a) =>
        a.status === "approved" ||
        (a.status === "pending" && (esDueno() || a.uploaded_by === estado.me.id)) ||
        (a.status === "rejected" && a.uploaded_by === estado.me.id),
    )
    .filter(
      (a) =>
        (e === "todos" || (e === "revision" ? a.status === "pending" : a.kind === e)) &&
        (!s || (a.title + " " + (eventoPorId(a.event_id)?.title || "")).toLowerCase().includes(s)),
    );
  let i = [
    ...estado.events,
    {
      id: null,
      title: "Generales",
    },
  ]
    .map((a) => [a, r.filter((o) => (o.event_id || null) === a.id)])
    .filter(([, a]) => a.length);
  let n = [
    ["todos", "Todos"],
    ["formato", "Formatos"],
    ["oficio", "Oficios"],
    ["invitacion", "Invitaciones"],
    ["revision", "En revisión"],
  ];
  return `<div class="stagger">
    <section class="panel glass">
      <div class="panel-h"><div><h2 style="font-size:28px">Documentos</h2><p class="sub" style="margin-top:4px">Lo que suba el equipo queda en revisión hasta que la coordinación general lo apruebe.</p></div>
        <button class="btn btn-primary" data-act="upload">${ICONOS.up}Subir documento</button></div>
      <div class="toolbar"><input class="input" id="doc-q" placeholder="Buscar por nombre o evento" value="${esc(estado.filters.q)}" aria-label="Buscar">
        <div class="seg">${n.map(([a, o]) => `<button data-act="doc-filter" data-k="${a}" class="${e === a ? "on" : ""}">${o}</button>`).join("")}</div></div>
    </section>
    ${i.map(([a, o]) => `<section class="panel glass mt"><div class="panel-h"><h2>${esc(a.title)}</h2>${a.id ? `<a class="btn btn-ghost btn-s" href="#/ruta/${a.id}">Abrir evento</a>` : ""}</div>${o.map((c) => filaDeDocumento(c, c.status === "pending")).join("")}</section>`).join("") || '<section class="panel glass mt empty"><p>No hay documentos con ese filtro.</p></section>'}
  </div>`;
}
function vistaNotas() {
  let s = estado.filters.notes;
  let e = estado.notes.filter((t) => s === "all" || t.status === s);
  return `<div class="stagger"><section class="panel glass">
    <div class="panel-h"><div><h2 style="font-size:28px">Notas</h2><p class="sub" style="margin-top:4px">Lo que el equipo pide cambiar, en un solo lugar.</p></div>
      <div class="seg">${[
        ["open", "Abiertas"],
        ["done", "Resueltas"],
        ["all", "Todas"],
      ]
        .map(([t, r]) => `<button data-act="note-filter" data-k="${t}" class="${s === t ? "on" : ""}">${r}</button>`)
        .join("")}</div></div>
    ${e.map((t) => tarjetaDeNota(t, true)).join("") || '<p class="empty">No hay notas aquí.</p>'}
  </section></div>`;
}
function vistaEquipo() {
  let s = Object.values(estado.people).sort(
    (t, r) => (t.status === "pending" ? -1 : 1) - (r.status === "pending" ? -1 : 1) || (t.name || "").localeCompare(r.name || ""),
  );
  let e = esDueno();
  return `<div class="stagger"><section class="panel glass">
    <div class="panel-h"><div><h2 style="font-size:28px">Equipo</h2><p class="sub" style="margin-top:4px">${e ? "Aprueba cuentas nuevas y decide quién puede cambiar fechas." : "Quién trabaja en la ruta."}</p></div></div>
    <div class="scroll-x"><table class="table"><thead><tr><th>Persona</th><th>Permiso</th>${e ? "<th>Estado</th><th>Última vez</th><th></th>" : ""}</tr></thead><tbody>
    ${s
      .filter((t) => e || t.status === "active")
      .map(
        (t) => `<tr>
      <td><div style="display:flex;gap:10px;align-items:center"><span class="avatar">${esc(iniciales(t.name))}${estado.online.has(t.id) ? '<i class="dot"></i>' : ""}</span><div><b>${esc(t.name || "Sin nombre")}</b>${e ? `<div class="hint">${esc(t.email)}</div>` : ""}</div></div></td>
      <td>${e && t.role !== "owner" ? `<select class="select input" style="padding:6px 10px;width:auto" data-act="user-role" data-id="${t.id}"><option value="member" ${t.role === "member" ? "selected" : ""}>Equipo</option><option value="coord" ${t.role === "coord" ? "selected" : ""}>Coordinación</option></select>` : ROLES[t.role]}</td>
      ${
        e
          ? `<td>${t.status === "active" ? '<span class="chip ok">Activa</span>' : t.status === "pending" ? '<span class="chip warn">Por aprobar</span>' : '<span class="chip bad">Bloqueada</span>'}</td>
      <td class="hint">${estado.online.has(t.id) ? '<b style="color:var(--ok)">En línea</b>' : haceCuanto(t.last_seen)}</td>
      <td style="text-align:right;white-space:nowrap">${t.role === "owner" ? "" : t.status !== "active" ? `<button class="btn btn-ok btn-s" data-act="user-approve" data-id="${t.id}">Aprobar</button>` : `<button class="btn btn-ghost btn-s" data-act="user-block" data-id="${t.id}">Pausar</button>`}</td>`
          : ""
      }
    </tr>`,
      )
      .join("")}
    </tbody></table></div>
    ${e ? '<p class="hint mt">Equipo puede ver, descargar, subir y dejar notas. Coordinación además cambia fechas y resuelve notas.</p>' : ""}
  </section></div>`;
}
function vistaActividad() {
  let s = estado.filters.act;
  let e = {
    todo: null,
    entradas: ["entrada", "regreso", "salida", "cuenta_creada", "clave_cambiada"],
    descargas: ["descarga"],
    cambios: [
      "fecha_cambiada",
      "documento_subido",
      "documento_approved",
      "documento_rejected",
      "documento_archived",
      "nota_creada",
      "nota_done",
      "nota_open",
      "usuario_active",
      "usuario_blocked",
    ],
    vistas: ["vista"],
  };
  let t = estado.activity.filter((l) => !e[s] || e[s].includes(l.action));
  let r = (l) => l.slice(0, 10);
  let i = new Date().toISOString().slice(0, 10);
  let n = Array.from(
    {
      length: 14,
    },
    (l, h) => {
      let g = new Date();
      g.setDate(g.getDate() - 13 + h);
      return g.toISOString().slice(0, 10);
    },
  );
  let a = n.map((l) => estado.activity.filter((h) => ["entrada", "regreso"].includes(h.action) && r(h.created_at) === l).length);
  let o = Math.max(1, ...a);
  let c = (l) => estado.activity.filter((h) => l.includes(h.action) && r(h.created_at) === i).length;
  let d = [...estado.online.keys()].map((l) => persona(l));
  return `<div class="stagger">
    <section class="grid grid-4">
      <div class="stat glass"><b>${d.length}</b><span>En línea ahora</span></div>
      <div class="stat glass"><b>${c(["entrada", "regreso"])}</b><span>Entradas hoy</span></div>
      <div class="stat glass"><b>${c(["descarga"])}</b><span>Descargas hoy</span></div>
      <div class="stat glass"><b>${c(e.cambios)}</b><span>Cambios hoy</span></div>
    </section>
    <section class="grid grid-main mt">
      <div class="panel glass">
        <div class="panel-h"><div><h2>Movimientos</h2><p class="sub" style="margin-top:2px">En tiempo real</p></div>
          <div class="seg">${[
            ["todo", "Todo"],
            ["entradas", "Entradas"],
            ["descargas", "Descargas"],
            ["cambios", "Cambios"],
            ["vistas", "Vistas"],
          ]
            .map(([l, h]) => `<button data-act="act-filter" data-k="${l}" class="${s === l ? "on" : ""}">${h}</button>`)
            .join("")}</div></div>
        <div class="feed">${
          t
            .slice(0, 120)
            .map((l) => filaDeActividad(l))
            .join("") || '<p class="empty">Sin movimientos todavía.</p>'
        }</div>
      </div>
      <div class="grid">
        <div class="panel glass"><div class="panel-h"><h2>Entradas</h2><span class="sub">Últimos 14 días</span></div>
          <div class="bars">${a.map((l) => `<div style="height:${Math.round((l / o) * 100)}%" title="${l}"><span>${l || ""}</span></div>`).join("")}</div>
          <div class="bars-x">${n.map((l) => `<span>${Number(l.slice(8))}</span>`).join("")}</div></div>
        <div class="panel glass"><div class="panel-h"><h2>En línea</h2></div>
          ${d.map((l) => `<div class="me"><span class="avatar">${esc(iniciales(l.name))}<i class="dot"></i></span><div><b>${esc(l.name || l.email)}</b><span>${ROLES[l.role] || ""}</span></div></div>`).join("") || '<p class="hint">Nadie más por ahora.</p>'}
        </div>
      </div>
    </section>
  </div>`;
}
function filaDeActividad(s) {
  let e = persona(s.actor);
  let [t, r] = ACCIONES[s.action] || [s.action, ICONOS.pulse];
  let i =
    s.action === "entrada" || s.action === "regreso"
      ? /(iPhone|Android|iPad)/.test(s.target)
        ? "desde el celular"
        : "desde computadora"
      : s.action === "fecha_cambiada"
        ? eventoPorId(s.target)?.title || s.target
        : s.action.startsWith("nota")
          ? `«${s.target}»`
          : s.target;
  return `<div class="feed-item"><span class="feed-ic">${r}</span><div class="t"><b>${esc(e.name || e.email || "Sistema")}</b> ${esc(t)} ${i ? `<span>${esc(i)}</span>` : ""}</div><time datetime="${s.created_at}">${haceCuanto(s.created_at)}</time></div>`;
}
function vistaCuenta() {
  return `<div class="stagger"><section class="panel glass" style="max-width:640px">
    <div class="panel-h"><h2 style="font-size:28px">Mi cuenta</h2></div>
    <form id="f-account" class="grid" novalidate>
      <div class="field"><label for="ac-name">Nombre</label><input class="input" id="ac-name" value="${esc(estado.me.name)}" maxlength="80"></div>
      <div class="field"><label>Correo</label><input class="input" value="${esc(estado.me.email)}" disabled></div>
      <div class="field"><label for="ac-pw">Contraseña nueva</label><input class="input" id="ac-pw" type="password" autocomplete="new-password" placeholder="Déjala vacía si no la cambias"></div>
      <div id="msg"></div>
      <div><button class="btn btn-primary" type="submit">Guardar cambios</button></div>
    </form>
  </section></div>`;
}

// Acciones
document.addEventListener("click", async (s) => {
  let e = s.target.closest("[data-go]");
  if (e) {
    s.preventDefault();
    irA(e.dataset.go);
    return;
  }
  if (s.target.closest("#resend")) {
    let { error: n } = await db.auth.resend({
      type: "signup",
      email: estado.authEmail,
    });
    mensajeDeFormulario(n ? errorEnPalabras(n) : "Te enviamos un código nuevo.", n ? "bad" : "ok");
    return;
  }
  if (s.target.closest("#resend-rec")) {
    let { error: n } = await db.auth.resetPasswordForEmail(estado.authEmail);
    mensajeDeFormulario(n ? errorEnPalabras(n) : "Te enviamos un código nuevo.", n ? "bad" : "ok");
    return;
  }
  if (s.target.closest("#logout-p")) {
    await db.auth.signOut();
    return;
  }
  let t = s.target.closest("[data-act]");
  if (!t || t.tagName === "SELECT" || (t.tagName === "INPUT" && t.type === "checkbox")) {
    return;
  }
  let r = t.dataset.act;
  let i = t.dataset.id;
  try {
    if (r === "logout") {
      await registraActividad("salida", "");
      await db.auth.signOut();
      return;
    }
    if (r === "tour") {
      return abreGuia(true);
    }
    if (r === "download" || r === "download-orig") {
      return descarga(i, r === "download");
    }
    if (r === "upload") {
      return abreSubida({
        event: t.dataset.ev || "",
      });
    }
    if (r === "replace") {
      let n = estado.docs.find((a) => a.id === i);
      return abreSubida({
        event: n.event_id || "",
        replace: n,
      });
    }
    if (r === "doc-approve") {
      return apruebaDocumento(i);
    }
    if (r === "doc-reject") {
      return rechazaDocumento(i);
    }
    if (r === "doc-delete") {
      return eliminaDocumento(i);
    }
    if (r === "doc-filter") {
      estado.filters.docs = t.dataset.k;
      return pinta(false);
    }
    if (r === "note-filter") {
      estado.filters.notes = t.dataset.k;
      return pinta(false);
    }
    if (r === "act-filter") {
      estado.filters.act = t.dataset.k;
      return pinta(false);
    }
    if (r === "note-done" || r === "note-open") {
      let n = r === "note-done" ? "done" : "open";
      let { error: a } = await db
        .from("notes")
        .update({
          status: n,
          resolved_by: n === "done" ? estado.me.id : null,
          resolved_at: n === "done" ? new Date().toISOString() : null,
        })
        .eq("id", i);
      if (a) {
        throw a;
      }
      estado.notes = estado.notes.map((o) =>
        o.id === i
          ? {
              ...o,
              status: n,
            }
          : o,
      );
      return pinta(false);
    }
    if (r === "date-edit") {
      estado.editing = {
        ev: t.dataset.ev,
        i: Number(t.dataset.i),
      };
      pinta(false);
      busca("#date-in")?.focus();
      return;
    }
    if (r === "time-edit") {
      estado.editing = {
        ev: t.dataset.ev,
        i: "time",
      };
      pinta(false);
      busca("#time-in")?.focus();
      return;
    }
    if (r === "date-cancel") {
      estado.editing = null;
      return pinta(false);
    }
    if (r === "date-save" || r === "date-reset") {
      let n = eventoPorId(t.dataset.ev);
      let a = Number(t.dataset.i);
      let o = structuredClone(n.dates);
      if (r === "date-reset") {
        o[a].cur = o[a].orig;
      } else {
        let c = busca("#date-in").value;
        if (!parteFecha(c)) {
          return aviso("Elige una fecha", "bad");
        }
        o[a].cur = c;
        o[a].confirmed = busca("#date-conf").checked;
      }
      await guardaEvento(n, {
        dates: o,
      });
      return;
    }
    if (r === "time-save") {
      let n = eventoPorId(t.dataset.ev);
      let a = busca("#time-in").value;
      if (!/^\d{2}:\d{2}$/.test(a)) {
        return aviso("Elige una hora", "bad");
      }
      await guardaEvento(n, {
        time_cur: a,
      });
      return;
    }
    if (r === "user-approve") {
      await guardaPersona(i, {
        status: "active",
        approved_at: new Date().toISOString(),
      });
      aviso("Cuenta aprobada", "ok");
      return;
    }
    if (r === "user-block") {
      if (!confirm("¿Pausar el acceso de esta persona?")) {
        return;
      }
      await guardaPersona(i, {
        status: "blocked",
      });
      aviso("Acceso pausado");
      return;
    }
    if (r === "close-modal") {
      cierraVentana();
      return;
    }
  } catch (n) {
    console.error(n);
    aviso(
      n?.message?.includes("permission") || n?.code === "42501" ? "No tienes permiso para esto" : "No se pudo completar. Intenta de nuevo.",
      "bad",
    );
  }
});
document.addEventListener("change", async (s) => {
  let e = s.target;
  try {
    if (e.dataset.act === "apply-dates") {
      let { error: t } = await db
        .from("documents")
        .update({
          apply_dates: e.checked,
        })
        .eq("id", e.dataset.id);
      if (t) {
        throw t;
      }
      estado.docs = estado.docs.map((r) =>
        r.id === e.dataset.id
          ? {
              ...r,
              apply_dates: e.checked,
            }
          : r,
      );
      aviso(e.checked ? "Este documento se descargará con las fechas nuevas" : "Este documento se descargará como está", "ok");
      pinta(false);
    }
    if (e.dataset.act === "user-role") {
      await guardaPersona(e.dataset.id, {
        role: e.value,
      });
      aviso("Permiso actualizado", "ok");
    }
  } catch {
    aviso("No se pudo guardar", "bad");
  }
});
document.addEventListener("input", (s) => {
  if (s.target.id === "doc-q") {
    estado.filters.q = s.target.value;
    clearTimeout(window.__q);
    window.__q = setTimeout(() => {
      let e = s.target.selectionStart;
      pinta(false);
      let t = busca("#doc-q");
      if (t) {
        t.focus();
        t.setSelectionRange(e, e);
      }
    }, 250);
  }
});
async function guardaEvento(s, e) {
  let { data: t, error: r } = await db
    .from("events")
    .update({
      ...e,
      updated_at: new Date().toISOString(),
      updated_by: estado.me.id,
    })
    .eq("id", s.id)
    .select()
    .single();
  if (r) {
    throw r;
  }
  estado.events = estado.events.map((i) => (i.id === s.id ? t : i));
  estado.editing = null;
  aviso("Fecha guardada. Los documentos ya salen actualizados.", "ok");
  pinta(false);
}
async function guardaPersona(s, e) {
  let { error: t } = await db.from("profiles").update(e).eq("id", s);
  if (t) {
    throw t;
  }
  estado.people[s] = {
    ...estado.people[s],
    ...e,
  };
  pinta(false);
}
async function descarga(s, e) {
  let t = estado.docs.find((d) => d.id === s);
  if (!t) {
    return;
  }
  aviso("Preparando descarga");
  let { data: r, error: i } = await db.storage.from("documentos").download(t.path);
  if (i) {
    aviso("No se pudo descargar", "bad");
    return;
  }
  let n = r;
  let a = 0;
  let o = eventoPorId(t.event_id);
  if (e && t.apply_dates && o && cambioAlgunaFecha(o) && t.file_name.toLowerCase().endsWith(".docx")) {
    let d = await JSZip.loadAsync(r);
    let l = await d.file("word/document.xml").async("string");
    let [h, g] = actualizaXmlDeWord(l, o);
    a = g;
    d.file("word/document.xml", h);
    n = await d.generateAsync({
      type: "blob",
      mimeType: "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
    });
  }
  let c = document.createElement("a");
  c.href = URL.createObjectURL(n);
  c.download = t.file_name;
  document.body.appendChild(c);
  c.click();
  c.remove();
  setTimeout(() => URL.revokeObjectURL(c.href), 4e3);
  if (a) {
    aviso(`Listo. ${a} fecha${a > 1 ? "s" : ""} y horario${a > 1 ? "s" : ""} al día`, "ok");
  }
  registraActividad("descarga", t.title, {
    doc: t.id,
    updated: a > 0,
  });
}
async function apruebaDocumento(s) {
  let e = estado.docs.find((n) => n.id === s);
  let t = new Date().toISOString();
  let r = estado.docs.filter((n) => n.slot === e.slot && n.status === "approved" && n.id !== s);
  for (let n of r)
    await db
      .from("documents")
      .update({
        status: "archived",
        reviewed_by: estado.me.id,
        reviewed_at: t,
      })
      .eq("id", n.id);
  let { error: i } = await db
    .from("documents")
    .update({
      status: "approved",
      reviewed_by: estado.me.id,
      reviewed_at: t,
    })
    .eq("id", s);
  if (i) {
    throw i;
  }
  estado.docs = estado.docs.map((n) =>
    n.id === s
      ? {
          ...n,
          status: "approved",
        }
      : r.some((a) => a.id === n.id)
        ? {
            ...n,
            status: "archived",
          }
        : n,
  );
  aviso(r.length ? "Aprobado. Reemplazó a la versión anterior." : "Documento aprobado", "ok");
  pinta(false);
}
async function rechazaDocumento(s) {
  let e = prompt("¿Por qué lo rechazas? La persona lo verá.") ?? null;
  if (e === null) {
    return;
  }
  let { error: t } = await db
    .from("documents")
    .update({
      status: "rejected",
      reviewed_by: estado.me.id,
      reviewed_at: new Date().toISOString(),
      note: e.slice(0, 500),
    })
    .eq("id", s);
  if (t) {
    throw t;
  }
  estado.docs = estado.docs.map((r) =>
    r.id === s
      ? {
          ...r,
          status: "rejected",
          note: e,
        }
      : r,
  );
  aviso("Documento rechazado");
  pinta(false);
}
async function eliminaDocumento(s) {
  let e = estado.docs.find((r) => r.id === s);
  if (!confirm(`¿Eliminar "${e.title}" para siempre? No se puede deshacer.`)) {
    return;
  }
  await db.storage.from("documentos").remove([e.path]);
  let { error: t } = await db.from("documents").delete().eq("id", s);
  if (t) {
    throw t;
  }
  estado.docs = estado.docs.filter((r) => r.id !== s);
  aviso("Documento eliminado");
  pinta(false);
}
async function guardaNota(s) {
  let e = s.body.value.trim();
  if (!e) {
    return aviso("Escribe la nota", "bad");
  }
  let t = s.querySelector("button[type=submit]");
  t.disabled = true;
  let { data: r, error: i } = await db
    .from("notes")
    .insert({
      event_id: s.dataset.ev,
      document_id: s.doc?.value || null,
      body: e,
      author: estado.me.id,
    })
    .select()
    .single();
  if (((t.disabled = false), i)) {
    return aviso("No se pudo guardar la nota", "bad");
  }
  estado.notes = [r, ...estado.notes.filter((n) => n.id !== r.id)];
  s.body.value = "";
  aviso("Nota guardada", "ok");
  pinta(false);
}
async function guardaCuenta(s) {
  let e = s.querySelector("#ac-name").value.trim();
  let t = s.querySelector("#ac-pw").value;
  if (e.length < 3) {
    return mensajeDeFormulario("Escribe tu nombre completo.");
  }
  if (t && (t.length < 10 || !/[a-zA-Z]/.test(t) || !/[0-9]/.test(t))) {
    return mensajeDeFormulario("La contraseña necesita al menos 10 caracteres, con letras y números.");
  }
  ocupado(s, true, "Guardando");
  let { error: r } = await db
    .from("profiles")
    .update({
      name: e,
    })
    .eq("id", estado.me.id);
  if (!r && t) {
    let i = await db.auth.updateUser({
      password: t,
    });
    if (i.error) {
      ocupado(s, false);
      return mensajeDeFormulario(errorEnPalabras(i.error));
    }
    await registraActividad("clave_cambiada", "");
  }
  if ((ocupado(s, false), r)) {
    return mensajeDeFormulario("No se pudo guardar.");
  }
  estado.me.name = e;
  estado.people[estado.me.id] = {
    ...estado.people[estado.me.id],
    name: e,
  };
  aviso("Cambios guardados", "ok");
  pinta(false);
}

// Subir documentos
function abreSubida({ event: s = "", replace: e = null }) {
  let t = estado.events.map((o) => `<option value="${o.id}" ${o.id === s ? "selected" : ""}>${esc(o.title)}</option>`).join("");
  let r = document.createElement("div");
  r.className = "scrim";
  r.innerHTML = `<div class="modal glass" role="dialog" aria-modal="true" aria-labelledby="up-t">
    <h2 id="up-t">${e ? "Reemplazar documento" : "Subir documento"}</h2>
    <p class="lead">${esDueno() ? "Queda publicado al instante." : "Queda en revisión hasta que la coordinación general lo apruebe."}${e ? ` Será la versión ${e.version + 1} de "${esc(e.title)}".` : ""}</p>
    <form id="f-upload" class="grid" novalidate data-replace="${e?.id || ""}">
      <label class="drop" id="drop">${ICONOS.up}<b>Elige o arrastra un archivo</b><span class="hint" id="file-name">Word, PDF, Excel, PowerPoint o imagen, hasta 25 MB</span>
        <input type="file" id="file" hidden accept=".doc,.docx,.pdf,.xls,.xlsx,.ppt,.pptx,.png,.jpg,.jpeg,.webp,.csv,.txt"></label>
      <div class="field"><label for="up-title">Nombre del documento</label><input class="input" id="up-title" maxlength="140" value="${esc(e?.title || "")}"></div>
      ${
        e
          ? ""
          : `<div class="grid grid-2">
        <div class="field"><label for="up-kind">Tipo</label><select class="select input" id="up-kind">${Object.entries(TIPOS_DE_DOCUMENTO)
          .map(([o, c]) => `<option value="${o}">${c}</option>`)
          .join("")}</select></div>
        <div class="field"><label for="up-ev">Evento</label><select class="select input" id="up-ev"><option value="">General</option>${t}</select></div></div>`
      }
      <div class="field"><label for="up-note">Nota para la revisión</label><input class="input" id="up-note" maxlength="300" placeholder="Opcional"></div>
      <div id="msg"></div>
      <div class="modal-acts"><button type="button" class="btn btn-ghost" data-act="close-modal">Cancelar</button><button class="btn btn-primary" type="submit">${e ? "Subir nueva versión" : "Subir"}</button></div>
    </form></div>`;
  document.body.appendChild(r);
  r.addEventListener("click", (o) => {
    if (o.target === r) {
      cierraVentana();
    }
  });
  let i = r.querySelector("#file");
  let n = r.querySelector("#drop");
  let a = (o) => {
    if (!o) {
      return;
    }
    r.__file = o;
    r.querySelector("#file-name").textContent = `${o.name} · ${pesoLegible(o.size)}`;
    let c = r.querySelector("#up-title");
    if (!c.value) {
      c.value = o.name.replace(/\.[^.]+$/, "").replace(/[_-]+/g, " ");
    }
  };
  i.addEventListener("change", () => a(i.files[0]));
  ["dragover", "dragenter"].forEach((o) =>
    n.addEventListener(o, (c) => {
      c.preventDefault();
      n.classList.add("over");
    }),
  );
  ["dragleave", "drop"].forEach((o) =>
    n.addEventListener(o, (c) => {
      c.preventDefault();
      n.classList.remove("over");
    }),
  );
  n.addEventListener("drop", (o) => a(o.dataTransfer.files[0]));
  document.addEventListener("keydown", cierraConEscape);
}
function cierraConEscape(s) {
  if (s.key === "Escape") {
    cierraVentana();
  }
}
function cierraVentana() {
  document.querySelector(".scrim")?.remove();
  document.removeEventListener("keydown", cierraConEscape);
}
async function subeDocumento(s) {
  let t = s.closest(".scrim").__file;
  if (!t) {
    return mensajeDeFormulario("Elige un archivo.");
  }
  if (t.size > 25 * 1024 * 1024) {
    return mensajeDeFormulario("El archivo pasa de 25 MB.");
  }
  let r = s.querySelector("#up-title").value.trim();
  if (r.length < 3) {
    return mensajeDeFormulario("Ponle nombre al documento.");
  }
  let i = s.dataset.replace ? estado.docs.find((m) => m.id === s.dataset.replace) : null;
  let n = i ? i.kind : s.querySelector("#up-kind").value;
  let a = i ? i.event_id : s.querySelector("#up-ev").value || null;
  let o = i ? i.slot : crypto.randomUUID();
  let c = i ? Math.max(...estado.docs.filter((m) => m.slot === i.slot).map((m) => m.version)) + 1 : 1;
  let d = t.name
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .replace(/[^\w.-]+/g, "_")
    .slice(-90);
  let l = esDueno() ? `oficial/${o}/v${c}-${d}` : `usuarios/${estado.me.id}/${crypto.randomUUID()}-${d}`;
  if (
    (ocupado(s, true, "Subiendo"),
    (
      await db.storage.from("documentos").upload(l, t, {
        contentType: t.type || "application/octet-stream",
        upsert: false,
      })
    ).error)
  ) {
    ocupado(s, false);
    return mensajeDeFormulario("No se pudo subir el archivo.");
  }
  let g = {
    slot: o,
    event_id: a,
    title: r,
    kind: n,
    path: l,
    file_name: t.name,
    mime: t.type || "application/octet-stream",
    size: t.size,
    version: c,
    status: esDueno() ? "approved" : "pending",
    uploaded_by: estado.me.id,
    note: s.querySelector("#up-note").value.trim(),
    apply_dates: true,
  };
  let { data: p, error: v } = await db.from("documents").insert(g).select().single();
  if (v) {
    await db.storage.from("documentos").remove([l]);
    ocupado(s, false);
    return mensajeDeFormulario("No se pudo registrar el documento.");
  }
  if (esDueno() && i) {
    await db
      .from("documents")
      .update({
        status: "archived",
        reviewed_by: estado.me.id,
        reviewed_at: new Date().toISOString(),
      })
      .eq("slot", o)
      .eq("status", "approved")
      .neq("id", p.id);
    estado.docs = estado.docs.map((m) =>
      m.slot === o && m.status === "approved"
        ? {
            ...m,
            status: "archived",
          }
        : m,
    );
  }
  estado.docs = [p, ...estado.docs.filter((m) => m.id !== p.id)];
  cierraVentana();
  aviso(esDueno() ? "Documento publicado" : "Enviado a revisión", "ok");
  pinta(false);
}

// Guía de uso
function pasosDeLaGuia() {
  let s = [
    {
      t: null,
      h: "Bienvenido a La ruta",
      p: "Aquí está todo el Plan de Trabajo. Cada evento con sus documentos, sus fechas y las notas del equipo. Te lo explico en un minuto.",
    },
    {
      t: "nav-ruta",
      h: "La ruta",
      p: "Todos los eventos en orden. Entra a uno para ver su plan, descargar sus documentos y ver sus fechas.",
    },
    {
      t: "nav-docs",
      h: "Documentos",
      p: "Formatos, oficios e invitaciones listos para descargar. Si subes uno nuevo o reemplazas uno, queda en revisión hasta que se apruebe.",
    },
    {
      t: "nav-notas",
      h: "Notas",
      p: "Si algo debe cambiar en un evento o documento, deja una nota. Así no se pierde nada entre mensajes.",
    },
  ];
  if (puedeEditar()) {
    s.push({
      t: "nav-ruta",
      h: "Fechas con un clic",
      p: "Dentro de cada evento puedes cambiar fecha y hora. Los Word se descargan solos con la fecha nueva, sin mover nada del formato.",
    });
  }
  if (esDueno()) {
    s.push({
      t: "nav-equipo",
      h: "Tu equipo",
      p: "Aquí apruebas cuentas nuevas y das permiso de coordinación. En Actividad ves quién entra y qué hace, en tiempo real.",
    });
  }
  s.push({
    t: "help",
    h: "Si se te olvida",
    p: "Este botón vuelve a abrir esta guía cuando quieras.",
  });
  return s;
}
function blancoVisible(s) {
  return (s && [...document.querySelectorAll(`[data-tour="${s}"]`)].find((e) => e.offsetParent !== null)) || null;
}
function abreGuia(s = false) {
  document.querySelector(".tour")?.remove();
  let e = pasosDeLaGuia();
  let t = 0;
  let r = document.createElement("div");
  r.className = "tour";
  r.innerHTML = '<div class="tour-hole"></div><div class="tour-card glass" role="dialog" aria-modal="true"></div>';
  document.body.appendChild(r);
  let i = r.querySelector(".tour-hole");
  let n = r.querySelector(".tour-card");
  let a = async () => {
    r.remove();
    if (!estado.me.tutorial_done) {
      estado.me.tutorial_done = true;
      await db
        .from("profiles")
        .update({
          tutorial_done: true,
        })
        .eq("id", estado.me.id);
    }
  };
  let o = () => {
    let c = e[t];
    let d = blancoVisible(c.t);
    if (
      ((n.innerHTML = `<div class="step">Paso ${t + 1} de ${e.length}</div><h3>${c.h}</h3><p>${c.p}</p>
      <div class="tour-foot"><div class="dots">${e.map((l, h) => `<i class="${h === t ? "on" : ""}"></i>`).join("")}</div>
      <div style="display:flex;gap:6px">${t > 0 ? '<button class="btn btn-ghost btn-s" data-t="prev">Atrás</button>' : '<button class="btn btn-ghost btn-s" data-t="skip">Saltar</button>'}
      <button class="btn btn-primary btn-s" data-t="next">${t === e.length - 1 ? "Listo" : "Siguiente"}</button></div></div>`),
      d)
    ) {
      let l = d.getBoundingClientRect();
      Object.assign(i.style, {
        display: "block",
        top: l.top - 6 + "px",
        left: l.left - 6 + "px",
        width: l.width + 12 + "px",
        height: l.height + 12 + "px",
      });
      let h = Math.min(380, window.innerWidth - 32);
      let g = l.bottom + 14;
      let p = Math.min(Math.max(16, l.left), window.innerWidth - h - 16);
      if (l.left > 240 || window.innerWidth < 860) {
        if (g + 220 > window.innerHeight) {
          g = Math.max(16, l.top - 240);
        }
      } else {
        g = Math.max(16, Math.min(l.top - 20, window.innerHeight - 260));
        p = l.right + 18;
      }
      Object.assign(n.style, {
        top: g + "px",
        left: p + "px",
      });
    } else {
      Object.assign(i.style, {
        display: "block",
        top: "50%",
        left: "50%",
        width: "0px",
        height: "0px",
      });
      let l = Math.min(380, window.innerWidth - 32);
      Object.assign(n.style, {
        top: Math.max(16, window.innerHeight / 2 - 130) + "px",
        left: (window.innerWidth - l) / 2 + "px",
      });
    }
    n.querySelector('[data-t="next"]').focus();
  };
  n.addEventListener("click", (c) => {
    let d = c.target.closest("[data-t]")?.dataset.t;
    if (d === "next") {
      if (t === e.length - 1) {
        a();
      } else {
        t++;
        o();
      }
    }
    if (d === "prev") {
      t--;
      o();
    }
    if (d === "skip") {
      a();
    }
  });
  window.addEventListener("resize", o, {
    once: true,
  });
  o();
}
arranca();
