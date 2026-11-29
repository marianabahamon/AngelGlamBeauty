/* Angel Glam Beauty - frontend.
   Todo lo que se guarda (usuarios, productos, mensajes) vive en la API de Render + MongoDB. */
const API = "https://angelglambeauty.onrender.com/api";
const ENVIO = 9000;
const $ = s => document.querySelector(s);
const $$ = s => document.querySelectorAll(s);
const cop = n => "$" + Number(n).toLocaleString("es-CO");
// esc(): evita que un texto escrito por un usuario se ejecute como HTML (seguridad XSS).
const esc = t => String(t).replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const leer = (k, d) => { try { return JSON.parse(localStorage.getItem(k)) ?? d } catch { return d } };

let PRODUCTOS = [];
let carrito = leer("agb_carrito", []);   // el carrito sí se queda en el navegador
let token = localStorage.getItem("agb_token");
let sesion = leer("agb_sesion", null);
let filtro = "Todos";

/* ---------- Utilidades ---------- */
// api(): una sola función para hablar con el backend, con token y errores claros.
async function api(ruta, { method = "GET", body } = {}) {
  const headers = { "Content-Type": "application/json" };
  if (token) headers.Authorization = "Bearer " + token;
  let r;
  try { r = await fetch(API + ruta, { method, headers, body: body ? JSON.stringify(body) : undefined }); }
  catch { throw new Error("No hay conexión con el servidor. Intenta de nuevo en un momento."); }
  const data = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(data.error || "Algo salió mal. Intenta de nuevo.");
  return data;
}
function aviso(t) { const a = $("#aviso"); a.textContent = t; a.classList.add("on"); setTimeout(() => a.classList.remove("on"), 2400) }
// Estado de carga: bloquea el botón mientras espera la respuesta.
async function conCarga(btn, fn) {
  const txt = btn.textContent; btn.disabled = true; btn.textContent = "Un momento…";
  try { return await fn() } finally { btn.disabled = false; btn.textContent = txt }
}

/* ---------- Catálogo ---------- */
async function cargarProductos() {
  $("#grilla").innerHTML = '<p class="vacio">Cargando productos… la primera vez puede tardar hasta un minuto mientras el servidor despierta.</p>';
  try {
    const datos = await api("/products");
    PRODUCTOS = datos.map(p => ({ id: p._id, n: p.nombre, c: p.categoria, p: p.precio, d: p.descripcion, k: p.color, img: p.img }));
    refrescar();
  } catch (e) {
    $("#grilla").innerHTML = `<p class="vacio">${esc(e.message)} <button class="link" id="reintentar">Reintentar</button></p>`;
    $("#reintentar").onclick = cargarProductos;
  }
}
function refrescar() {
  carrito = carrito.filter(i => PRODUCTOS.some(p => p.id === i.id)); // quita productos que ya no existen
  pintarFiltros(); pintarProductos(); guardarCarrito(); pintarAdmin();
}
function pintarFiltros() {
  const cats = ["Todos", ...new Set(PRODUCTOS.map(p => p.c))];
  if (!cats.includes(filtro)) filtro = "Todos";
  $("#filtros").innerHTML = cats.map(c => `<button class="${c === filtro ? "on" : ""}" data-f="${esc(c)}">${esc(c)}</button>`).join("");
  $("#cats").innerHTML = cats.slice(1).map(c => `<option value="${esc(c)}">`).join("");
}
function pintarProductos() {
  const q = $("#buscar").value.trim().toLowerCase();
  const lista = PRODUCTOS.filter(p => (filtro === "Todos" || p.c === filtro) && (p.n + " " + p.d).toLowerCase().includes(q));
  $("#grilla").innerHTML = lista.length ? lista.map(p => `<article class="prod">
    <div class="foto">${p.img ? `<img src="${esc(p.img)}" alt="${esc(p.n)}">` : `<i style="--c:${esc(p.k)}"></i>`}</div>
    <h3>${esc(p.n)}</h3><p>${esc(p.d)}</p>
    <div class="fila"><b>${cop(p.p)}</b><button data-add="${esc(p.id)}">Agregar al carrito</button></div></article>`).join("")
    : '<p class="vacio">No encontramos productos con ese filtro. Prueba otra categoría o búsqueda.</p>';
}
$("#buscar").addEventListener("input", pintarProductos);
$("#filtros").addEventListener("click", e => { if (e.target.dataset.f) { filtro = e.target.dataset.f; pintarFiltros(); pintarProductos() } });
$("#grilla").addEventListener("click", e => { if (e.target.dataset.add) agregar(e.target.dataset.add) });

/* ---------- Carrito ---------- */
const subtotal = () => carrito.reduce((s, i) => { const p = PRODUCTOS.find(x => x.id === i.id); return p ? s + p.p * i.q : s }, 0);
function guardarCarrito() { localStorage.setItem("agb_carrito", JSON.stringify(carrito)); pintarCarrito() }
function agregar(id) {
  const it = carrito.find(i => i.id === id);
  it ? it.q++ : carrito.push({ id, q: 1 });
  guardarCarrito(); aviso("Producto agregado al carrito");
}
function pintarCarrito() {
  $("#cuenta").textContent = carrito.reduce((s, i) => s + i.q, 0);
  $("#total").textContent = cop(subtotal());
  $("#items").innerHTML = carrito.length ? carrito.map(i => {
    const p = PRODUCTOS.find(x => x.id === i.id);
         if (!p) return "";
    return `<div class="item"><div><b>${esc(p.n)}</b><br>${cop(p.p)}</div><b>${cop(p.p * i.q)}</b>
    <div class="cant"><button data-m="${esc(i.id)}">−</button>${i.q}<button data-s="${esc(i.id)}">+</button></div>
    <button class="quitar" data-q="${esc(i.id)}">Quitar</button></div>`;
  }).join("") : '<p class="vacio">Tu carrito está vacío. Agrega algo del catálogo.</p>';
}
$("#items").addEventListener("click", e => {
  const d = e.target.dataset, id = d.m || d.s || d.q; if (!id) return;
  const it = carrito.find(i => i.id === id);
  if (d.s) it.q++;
  if (d.m) it.q--;
  if (d.q || it.q < 1) carrito = carrito.filter(i => i.id !== id);
  guardarCarrito();
});
function abrirCajon(on) { $("#cajon").classList.toggle("on", on); $("#velo").classList.toggle("on", on) }
$("#btnCarrito").onclick = () => abrirCajon(true);
$("#velo").onclick = () => abrirCajon(false);
$$("[data-cerrar]").forEach(b => b.onclick = () => { abrirCajon(false); b.closest("dialog")?.close() });

/* ---------- Cuenta (registro e inicio de sesión reales) ---------- */
function guardarSesion(d) {
  token = d.token; sesion = d.user;
  localStorage.setItem("agb_token", token); localStorage.setItem("agb_sesion", JSON.stringify(sesion));
  pintarCuenta();
}
function pintarCuenta() {
  const dentro = !!sesion;
  $("#btnLogin").hidden = dentro; $("#btnRegistro").hidden = dentro; $("#btnSalir").hidden = !dentro;
  $("#saludo").textContent = dentro ? "Hola, " + sesion.nombre.split(" ")[0] : "";
  $("#btnAdmin").hidden = !(dentro && sesion.role === "admin"); // el servidor vuelve a verificar el rol en cada petición
}
function abrirAuth(tab) { $(`.tabs [data-tab="${tab}"]`).click(); $("#modalAuth").showModal() }
$("#btnLogin").onclick = () => abrirAuth("login");
$("#btnRegistro").onclick = () => abrirAuth("registro");
$("#btnSalir").onclick = () => {
  token = null; sesion = null; localStorage.removeItem("agb_token"); localStorage.removeItem("agb_sesion");
  pintarCuenta(); aviso("Cerraste sesión");
};
$$(".tabs button").forEach(b => b.onclick = () => {
  $$(".tabs button").forEach(x => x.classList.toggle("on", x === b));
  $("#formLogin").hidden = b.dataset.tab !== "login";
  $("#formRegistro").hidden = b.dataset.tab !== "registro";
});
$("#formRegistro").onsubmit = async e => {
  e.preventDefault(); const f = e.target; $("#errRegistro").textContent = "";
  try {
    const d = await conCarga(f.querySelector(".btn"), () => api("/auth/register", { method: "POST", body: { nombre: f.nombre.value, email: f.email.value, tel: f.tel.value, password: f.pass.value } }));
    guardarSesion(d); f.reset(); $("#modalAuth").close(); aviso("Cuenta creada. ¡Bienvenida!");
  } catch (err) { $("#errRegistro").textContent = err.message }
};
$("#formLogin").onsubmit = async e => {
  e.preventDefault(); const f = e.target; $("#errLogin").textContent = "";
  try {
    const d = await conCarga(f.querySelector(".btn"), () => api("/auth/login", { method: "POST", body: { email: f.email.value, password: f.pass.value } }));
    guardarSesion(d); f.reset(); $("#modalAuth").close(); aviso("Sesión iniciada");
  } catch (err) { $("#errLogin").textContent = err.message }
};

/* ---------- Pago (demostración: no se cobra dinero real) ---------- */
const NOTAS = { tarjeta: "", pse: "Al confirmar te redirigiremos a tu banco para completar el pago.", nequi: "Te enviaremos una solicitud de pago a tu celular registrado en Nequi.", contra: "Pagas en efectivo al recibir. Se suma un recargo de $5.000." };
const totalPago = () => subtotal() + ENVIO + ($("#metodo").value === "contra" ? 5000 : 0);
function actualizarMetodo() {
  const m = $("#metodo").value;
  $("#camposTarjeta").hidden = m !== "tarjeta";
  $("#notaMetodo").textContent = NOTAS[m];
  $("#totalPago").textContent = cop(totalPago());
}
$("#metodo").onchange = actualizarMetodo;
$("#btnPagar").onclick = () => {
  if (!carrito.length) { aviso("Agrega productos antes de pagar"); return }
  abrirCajon(false);
  if (!sesion) { abrirAuth("login"); aviso("Inicia sesión o crea tu cuenta para pagar"); return }
  const f = $("#formPago"); f.nombre.value = f.nombre.value || sesion.nombre; f.email.value = f.email.value || sesion.email; f.tel.value = f.tel.value || sesion.tel;
  actualizarMetodo(); $("#modalPago").showModal();
};
$("#formPago").onsubmit = e => {
  e.preventDefault(); const f = e.target, err = $("#errPago"); err.textContent = "";
  if (f.metodo.value === "tarjeta") {
    if (!/^\d{13,19}$/.test(f.num.value.replace(/\s/g, ""))) { err.textContent = "Revisa el número de tarjeta."; return }
    if (!f.titular.value.trim()) { err.textContent = "Escribe el nombre que aparece en la tarjeta."; return }
    const m = f.vence.value.match(/^(\d{2})\/(\d{2})$/);
    if (!m || +m[1] < 1 || +m[1] > 12) { err.textContent = "La fecha debe tener el formato MM/AA."; return }
    if (!/^\d{3,4}$/.test(f.cvv.value)) { err.textContent = "El CVV debe tener 3 o 4 números."; return }
  }
  const pedido = "AGB-" + Date.now().toString().slice(-6);
  $("#textoOk").textContent = `Tu pedido ${pedido} por ${cop(totalPago())} quedó registrado. Enviaremos la confirmación a ${f.email.value} y lo despacharemos a ${f.dir.value}, ${f.ciudad.value}.`;
  carrito = []; guardarCarrito(); f.reset();
  $("#modalPago").close(); $("#modalOk").showModal();
};

/* ---------- Contacto real ---------- */
$("#formContacto").onsubmit = async e => {
  e.preventDefault(); const f = e.target, est = $("#estadoContacto");
  est.className = "err"; est.textContent = "";
  try {
    await conCarga(f.querySelector(".btn"), () => api("/contact", { method: "POST", body: { nombre: f.nombre.value, email: f.email.value, mensaje: f.mensaje.value } }));
    f.reset(); est.className = "bien"; est.textContent = "¡Gracias! Recibimos tu mensaje y te responderemos pronto.";
  } catch (err) { est.textContent = err.message }
};

/* ---------- Panel de administración (solo rol admin) ---------- */
function pintarAdmin() {
  $("#listaAdmin").innerHTML = PRODUCTOS.length ? PRODUCTOS.map(p => `<div class="item"><div><b>${esc(p.n)}</b><br>${esc(p.c)}, ${cop(p.p)}</div><button class="quitar" data-del="${esc(p.id)}">Eliminar</button></div>`).join("") : '<p class="vacio">No hay productos.</p>';
}
async function cargarMensajes() {
  const caja = $("#listaMensajes"); caja.innerHTML = '<p class="vacio">Cargando…</p>';
  try {
    const ms = await api("/contact");
    caja.innerHTML = ms.length ? ms.map(m => `<div class="item"><div><b>${esc(m.nombre)}</b> (${esc(m.email)})<br>${esc(m.mensaje)}</div><button class="quitar" data-msg="${esc(m._id)}">Borrar</button></div>`).join("") : '<p class="vacio">Aún no hay mensajes.</p>';
  } catch (err) { caja.innerHTML = `<p class="err">${esc(err.message)}</p>` }
}
function reducir(file) { // achica la foto en el navegador antes de enviarla
  return new Promise(ok => {
    const r = new FileReader();
    r.onload = () => { const im = new Image(); im.onload = () => {
      const s = Math.min(1, 600 / Math.max(im.width, im.height)), c = document.createElement("canvas");
      c.width = im.width * s; c.height = im.height * s; c.getContext("2d").drawImage(im, 0, 0, c.width, c.height);
      ok(c.toDataURL("image/jpeg", .8));
    }; im.src = r.result };
    r.readAsDataURL(file);
  });
}
$("#btnAdmin").onclick = () => { $("#modalAdmin").showModal(); cargarMensajes() };
$("#formAdmin").onsubmit = async e => {
  e.preventDefault(); const f = e.target; $("#errAdmin").textContent = "";
  try {
    await conCarga(f.querySelector(".btn"), async () => {
      const img = f.foto.files[0] ? await reducir(f.foto.files[0]) : "";
      await api("/products", { method: "POST", body: { nombre: f.nombre.value, categoria: f.cat.value, precio: f.precio.value, descripcion: f.desc.value, color: f.color.value, img } });
    });
    f.reset(); await cargarProductos(); aviso("Producto agregado al catálogo");
  } catch (err) { $("#errAdmin").textContent = err.message }
};
$("#listaAdmin").addEventListener("click", async e => {
  const id = e.target.dataset.del; if (!id) return;
  try { await api("/products/" + id, { method: "DELETE" }); await cargarProductos(); aviso("Producto eliminado") }
  catch (err) { $("#errAdmin").textContent = err.message }
});
$("#listaMensajes").addEventListener("click", async e => {
  const id = e.target.dataset.msg; if (!id) return;
  try { await api("/contact/" + id, { method: "DELETE" }); cargarMensajes() } catch (err) { aviso(err.message) }
});

/* ---------- Chatbot con IA (asesora Ángel) ---------- */
const chat = [{ role: "assistant", content: "¡Hola! Soy Ángel, tu asesora de belleza. Cuéntame qué tipo de piel tienes o qué buscas y te recomiendo algo de nuestro catálogo." }];
function pintarChat(escribiendo) {
  $("#chatLog").innerHTML = chat.map(m => `<div class="msg ${m.role === "user" ? "yo" : ""} ${m.err ? "err" : ""}">${esc(m.content)}</div>`).join("") + (escribiendo ? '<div class="msg">Escribiendo…</div>' : "");
  $("#chatLog").scrollTop = $("#chatLog").scrollHeight;
}
$("#chatBtn").onclick = () => { $("#chatPanel").classList.toggle("on"); pintarChat() };
$("#chatForm").onsubmit = async e => {
  e.preventDefault(); const txt = $("#chatInput").value.trim(); if (!txt) return;
  $("#chatInput").value = ""; chat.push({ role: "user", content: txt }); pintarChat(true);
  try {
    // Los mensajes de error no se envían a la IA (solo la conversación real).
    const d = await api("/chat", { method: "POST", body: { messages: chat.filter(m => !m.err).map(({ role, content }) => ({ role, content })) } });
    chat.push({ role: "assistant", content: d.reply });
  } catch (err) { chat.push({ role: "assistant", content: err.message, err: true }) }
  pintarChat();
};

/* ---------- Inicio ---------- */
pintarCuenta(); pintarCarrito(); cargarProductos();
