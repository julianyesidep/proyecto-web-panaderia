const BASE_BACKEND_URL = "https://proyecto-web-panaderia.onrender.com";
const ENDPOINT_CATALOGO_PRINCIPAL = `${BASE_BACKEND_URL}/pedidos_pasteleria`;
const ENDPOINT_CATALOGO_RESPALDO = `${BASE_BACKEND_URL}/pedidos`;
const ENDPOINT_ENTREGAS = `${BASE_BACKEND_URL}/entregas_domicilio`;
const ENDPOINT_ESTADISTICAS = `${BASE_BACKEND_URL}/estadisticas`;

// API Externa del Equipo Aliado: Gimnasio "Iron Fitness" (Grupo 5)
const API_ALIADO_URL = "https://ironfitness-michell-edwin-p0xm.onrender.com/membresias";

// Clave de acceso administrativo (Modo Gestión)
const CLAVE_ADMIN = "admin2026";

let endpointCatalogoActivo = ENDPOINT_CATALOGO_PRINCIPAL;
let pedidosCache = [];
let entregasCache = [];
let filtroActual = "todos";
let modoAdminActivo = false;

// Referencias DOM
const cardsGrid = document.getElementById("cards-grid");
const contadorPedidos = document.getElementById("contador-pedidos");
const navButtons = document.querySelectorAll(".nav-btn[data-filter]");

const btnModoAdmin = document.getElementById("btn-modo-admin");
const btnCerrarAdmin = document.getElementById("btn-cerrar-admin");
const panelEstadisticas = document.getElementById("panel-estadisticas");
const zonaAdminFormularios = document.getElementById("zona-admin-formularios");

const pedidoForm = document.getElementById("pedido-form");
const entregaForm = document.getElementById("entrega-form");
const selectPedidoEntrega = document.getElementById("entrega-pedido-id");
const listaEntregas = document.getElementById("lista-entregas");

// Modales
const modalAuth = document.getElementById("modal-auth");
const authForm = document.getElementById("auth-form");
const inputAdminPassword = document.getElementById("admin-password");
const authErrorMsg = document.getElementById("auth-error-msg");

const modalEditar = document.getElementById("modal-editar");
const editForm = document.getElementById("edit-form");

document.addEventListener("DOMContentLoaded", () => {
  aplicarEstadoModoAdmin(false);
  inicializarDatos();
  cargarServiciosAliados();
  configurarEventos();
});

async function inicializarDatos() {
  await obtenerPedidos();
  await obtenerEntregas();
  await obtenerEstadisticas();
}

function configurarEventos() {
  // Filtros dinámicos en Navbar
  navButtons.forEach((btn) => {
    btn.addEventListener("click", () => {
      navButtons.forEach((b) => b.classList.remove("active"));
      btn.classList.add("active");
      filtroActual = btn.getAttribute("data-filter");
      renderizarTarjetas();
    });
  });

  // Control Modo Gestión / Admin
  btnModoAdmin.addEventListener("click", () => {
    authErrorMsg.classList.add("oculto");
    authForm.reset();
    modalAuth.classList.remove("oculto");
    inputAdminPassword.focus();
  });

  document.getElementById("btn-cerrar-modal-auth").addEventListener("click", () => {
    modalAuth.classList.add("oculto");
  });

  document.getElementById("btn-cancelar-auth").addEventListener("click", () => {
    modalAuth.classList.add("oculto");
  });

  authForm.addEventListener("submit", (e) => {
    e.preventDefault();
    if (inputAdminPassword.value.trim() === CLAVE_ADMIN) {
      modalAuth.classList.add("oculto");
      aplicarEstadoModoAdmin(true);
      obtenerEstadisticas();
      obtenerEntregas();
    } else {
      authErrorMsg.classList.remove("oculto");
      inputAdminPassword.select();
    }
  });

  btnCerrarAdmin.addEventListener("click", () => {
    aplicarEstadoModoAdmin(false);
  });

  // Formularios CRUD
  pedidoForm.addEventListener("submit", crearPedido);
  entregaForm.addEventListener("submit", crearEntregaDomicilio);

  // Modal de Edición (PUT)
  document.getElementById("btn-cerrar-modal-edit").addEventListener("click", () => {
    modalEditar.classList.add("oculto");
  });
  document.getElementById("btn-cancelar-edit").addEventListener("click", () => {
    modalEditar.classList.add("oculto");
  });
  editForm.addEventListener("submit", guardarEdicionPedido);

  // Refrescos manuales
  document.getElementById("btn-refrescar-stats").addEventListener("click", () => {
    obtenerEstadisticas();
    obtenerEntregas();
  });

  document.getElementById("btn-recargar-aliados").addEventListener("click", cargarServiciosAliados);
}

function aplicarEstadoModoAdmin(activo) {
  modoAdminActivo = activo;

  const controlesPedido = pedidoForm.querySelectorAll("input, select, button");
  const controlesEntrega = entregaForm.querySelectorAll("input, select, button");

  controlesPedido.forEach((el) => { el.disabled = !activo; });
  controlesEntrega.forEach((el) => { el.disabled = !activo; });

  if (activo) {
    btnModoAdmin.classList.add("oculto");
    btnCerrarAdmin.classList.remove("oculto");
    panelEstadisticas.classList.remove("oculto");
    zonaAdminFormularios.classList.remove("oculto");
  } else {
    btnModoAdmin.classList.remove("oculto");
    btnCerrarAdmin.classList.add("oculto");
    panelEstadisticas.classList.add("oculto");
    zonaAdminFormularios.classList.add("oculto");
    modalEditar.classList.add("oculto");
  }

  renderizarTarjetas();
}

function obtenerImagenPorDefecto(nombreProducto) {
  const texto = (nombreProducto || "").toLowerCase();

  if (texto.includes("chocolate") || texto.includes("selva") || texto.includes("brownie")) {
    return "https://images.unsplash.com/photo-1578985545062-69928b1d9587?auto=format&fit=crop&w=600&q=80";
  }
  if (texto.includes("pan") || texto.includes("baguette") || texto.includes("masa madre") || texto.includes("integral")) {
    return "https://images.unsplash.com/photo-1509440159596-0249088772ff?auto=format&fit=crop&w=600&q=80";
  }
  if (texto.includes("croissant") || texto.includes("hojaldre") || texto.includes("pastel") || texto.includes("empanada")) {
    return "https://images.unsplash.com/photo-1555507036-ab1f4038808a?auto=format&fit=crop&w=600&q=80";
  }
  if (texto.includes("fresa") || texto.includes("frutos") || texto.includes("red velvet") || texto.includes("cheesecake")) {
    return "https://images.unsplash.com/photo-1565958011703-44f9829ba187?auto=format&fit=crop&w=600&q=80";
  }
  return "https://images.unsplash.com/photo-1535141192574-5d4897c12636?auto=format&fit=crop&w=600&q=80";
}

// ======================================================
// COLECCIÓN 1: pedidos_pasteleria (CRUD COMPLETO)
// ======================================================
async function obtenerPedidos() {
  try {
    let response = await fetch(ENDPOINT_CATALOGO_PRINCIPAL);
    if (response.status === 404) {
      response = await fetch(ENDPOINT_CATALOGO_RESPALDO);
      if (response.ok) {
        endpointCatalogoActivo = ENDPOINT_CATALOGO_RESPALDO;
      }
    } else if (response.ok) {
      endpointCatalogoActivo = ENDPOINT_CATALOGO_PRINCIPAL;
    }

    if (!response.ok) throw new Error("Error al obtener el catálogo de pastelería");

    pedidosCache = await response.json();
    actualizarContador();
    actualizarSelectPedidos();
    renderizarTarjetas();
  } catch (error) {
    console.error("Error en GET catálogo:", error);
    cardsGrid.innerHTML = `
      <div class="empty-state">
        <i class="fa-solid fa-plug-circle-xmark"></i>
        <h3>Sin conexión con el servidor</h3>
        <p>Verifica que el backend FastAPI en Render esté activo.</p>
      </div>
    `;
  }
}

async function crearPedido(e) {
  e.preventDefault();
  if (!modoAdminActivo) return;

  const producto = document.getElementById("producto").value.trim();
  const cliente = document.getElementById("cliente").value.trim();
  const precio = Number(document.getElementById("valor_total").value);
  let imagenUrl = document.getElementById("imagen_url").value.trim();

  if (imagenUrl && !/^https?:\/\//i.test(imagenUrl)) {
    imagenUrl = `https://${imagenUrl}`;
  }

  const payload = {
    producto,
    cliente,
    precio,
    entregado: false,
    imagen_url: imagenUrl || obtenerImagenPorDefecto(producto)
  };

  try {
    const response = await fetch(endpointCatalogoActivo, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload)
    });

    if (!response.ok) {
      const errData = await response.json().catch(() => ({}));
      throw new Error(errData.detail ? JSON.stringify(errData.detail) : `HTTP ${response.status}`);
    }

    pedidoForm.reset();
    await inicializarDatos();
  } catch (error) {
    console.error("Error en POST catálogo:", error);
    alert(`No se pudo registrar el pedido: ${error.message}`);
  }
}

function abrirModalEditar(id) {
  if (!modoAdminActivo) return;
  const pedido = pedidosCache.find((p) => (p._id || p.id) === id);
  if (!pedido) return;

  document.getElementById("edit-id").value = id;
  document.getElementById("edit-producto").value = pedido.producto || "";
  document.getElementById("edit-cliente").value = pedido.cliente || "";
  document.getElementById("edit-precio").value = pedido.precio || 0;
  document.getElementById("edit-imagen-url").value = pedido.imagen_url || obtenerImagenPorDefecto(pedido.producto);
  document.getElementById("edit-estado").value = String(Boolean(pedido.entregado));

  modalEditar.classList.remove("oculto");
}

async function guardarEdicionPedido(e) {
  e.preventDefault();
  if (!modoAdminActivo) return;

  const id = document.getElementById("edit-id").value;
  const payload = {
    producto: document.getElementById("edit-producto").value.trim(),
    cliente: document.getElementById("edit-cliente").value.trim(),
    precio: Number(document.getElementById("edit-precio").value),
    imagen_url: document.getElementById("edit-imagen-url").value.trim(),
    entregado: document.getElementById("edit-estado").value === "true"
  };

  try {
    const response = await fetch(`${endpointCatalogoActivo}/${id}`, {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload)
    });

    if (!response.ok) throw new Error(`HTTP ${response.status}`);

    modalEditar.classList.add("oculto");
    await inicializarDatos();
  } catch (error) {
    console.error("Error en PUT catálogo:", error);
    alert("No se pudo actualizar el registro.");
  }
}

async function cambiarEstado(id, estadoActual) {
  if (!modoAdminActivo) return;

  try {
    const response = await fetch(`${endpointCatalogoActivo}/${id}`, {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ entregado: !estadoActual })
    });

    if (!response.ok) throw new Error("Error al actualizar el estado");

    await inicializarDatos();
  } catch (error) {
    console.error("Error en PUT estado:", error);
    alert("No se pudo cambiar el estado del producto.");
  }
}

async function eliminarPedido(id) {
  if (!modoAdminActivo) return;
  if (!confirm("¿Seguro que deseas eliminar este registro del catálogo?")) return;

  try {
    const response = await fetch(`${endpointCatalogoActivo}/${id}`, {
      method: "DELETE"
    });

    if (!response.ok) throw new Error("Error al eliminar el registro");

    await inicializarDatos();
  } catch (error) {
    console.error("Error en DELETE catálogo:", error);
    alert("No se pudo eliminar el registro.");
  }
}

// ======================================================
// COLECCIÓN 2: entregas_domicilio (OPERACIONES)
// ======================================================
function actualizarSelectPedidos() {
  if (!selectPedidoEntrega) return;
  const opciones = pedidosCache.map((p) => {
    const id = p._id || p.id;
    return `<option value="${id}">${p.producto} — Cliente: ${p.cliente}</option>`;
  }).join("");

  selectPedidoEntrega.innerHTML = `
    <option value="">Selecciona un pedido del catálogo...</option>
    ${opciones}
  `;
}

async function obtenerEntregas() {
  try {
    const response = await fetch(ENDPOINT_ENTREGAS);
    if (!response.ok) return;

    entregasCache = await response.json();
    renderizarListaEntregas();
  } catch (error) {
    console.error("Error en GET entregas_domicilio:", error);
  }
}

function renderizarListaEntregas() {
  if (!listaEntregas) return;

  if (!Array.isArray(entregasCache) || entregasCache.length === 0) {
    listaEntregas.innerHTML = `<li class="entrega-vacia">Aún no hay entregas a domicilio registradas.</li>`;
    return;
  }

  listaEntregas.innerHTML = entregasCache
    .slice()
    .reverse()
    .slice(0, 5)
    .map((ent) => {
      const pedidoRelacionado = pedidosCache.find((p) => (p._id || p.id) === ent.pedido_id);
      const nombrePedido = pedidoRelacionado ? pedidoRelacionado.producto : `Pedido #${String(ent.pedido_id).slice(-6)}`;
      return `
        <li>
          <strong>${nombrePedido}</strong> • ${ent.direccion}<br>
          <small>Repartidor: ${ent.repartidor}</small>
        </li>
      `;
    })
    .join("");
}

async function crearEntregaDomicilio(e) {
  e.preventDefault();
  if (!modoAdminActivo) return;

  const payload = {
    pedido_id: selectPedidoEntrega.value,
    direccion: document.getElementById("entrega-direccion").value.trim(),
    repartidor: document.getElementById("entrega-repartidor").value.trim()
  };

  if (!payload.pedido_id) {
    alert("Debes seleccionar un pedido válido de la Colección 1.");
    return;
  }

  try {
    const response = await fetch(ENDPOINT_ENTREGAS, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload)
    });

    if (!response.ok) {
      const errData = await response.json().catch(() => ({}));
      throw new Error(errData.detail ? JSON.stringify(errData.detail) : `HTTP ${response.status}`);
    }

    entregaForm.reset();
    await obtenerEntregas();
    await obtenerEstadisticas();
  } catch (error) {
    console.error("Error en POST entregas_domicilio:", error);
    alert(`No se pudo registrar la entrega: ${error.message}`);
  }
}

// ======================================================
// INDICADORES EN TIEMPO REAL (GET /estadisticas)
// ======================================================
async function obtenerEstadisticas() {
  try {
    const response = await fetch(ENDPOINT_ESTADISTICAS);
    if (response.ok) {
      const stats = await response.json();
      document.getElementById("stat-total-catalogo").textContent = stats.total_catalogo ?? pedidosCache.length;
      document.getElementById("stat-activos").textContent = stats.activos_disponibles ?? pedidosCache.filter((p) => !p.entregado).length;
      document.getElementById("stat-inactivos").textContent = stats.inactivos_agotados ?? pedidosCache.filter((p) => p.entregado).length;
      document.getElementById("stat-operaciones").textContent = stats.total_operaciones ?? entregasCache.length;
      return;
    }
  } catch (error) {
    console.warn("Usando cálculo local de estadísticas:", error);
  }

  // Respaldo calculado si /estadisticas aún no responde
  document.getElementById("stat-total-catalogo").textContent = pedidosCache.length;
  document.getElementById("stat-activos").textContent = pedidosCache.filter((p) => !p.entregado).length;
  document.getElementById("stat-inactivos").textContent = pedidosCache.filter((p) => p.entregado).length;
  document.getElementById("stat-operaciones").textContent = entregasCache.length;
}

// ======================================================
// RENDERIZADO DEL CATÁLOGO
// ======================================================
function actualizarContador() {
  const total = pedidosCache.length;
  contadorPedidos.textContent = `${total} ${total === 1 ? "Pedido" : "Pedidos"}`;
}

function formatearMoneda(valor) {
  return new Intl.NumberFormat("es-CO", {
    style: "currency",
    currency: "COP",
    minimumFractionDigits: 0
  }).format(valor);
}

function renderizarTarjetas() {
  let pedidosFiltrados = pedidosCache;

  if (filtroActual === "pendientes") {
    pedidosFiltrados = pedidosCache.filter((p) => !p.entregado);
  } else if (filtroActual === "entregados") {
    pedidosFiltrados = pedidosCache.filter((p) => p.entregado);
  }

  if (pedidosFiltrados.length === 0) {
    cardsGrid.innerHTML = `
      <div class="empty-state">
        <i class="fa-solid fa-wheat-awn"></i>
        <h3>Horno despejado</h3>
        <p>No hay registros disponibles en esta categoría.</p>
      </div>
    `;
    return;
  }

  cardsGrid.innerHTML = pedidosFiltrados
    .map((pedido) => {
      const pedidoId = pedido._id || pedido.id;
      const esInactivo = Boolean(pedido.entregado);
      const rutaImagen = pedido.imagen_url && /^https?:\/\//i.test(pedido.imagen_url)
        ? pedido.imagen_url
        : obtenerImagenPorDefecto(pedido.producto);

      const accionesAdminHTML = modoAdminActivo
        ? `
          <div class="card-actions">
            <button class="btn-action btn-edit" onclick="abrirModalEditar('${pedidoId}')">
              <i class="fa-solid fa-pen"></i> Editar
            </button>
            <button class="btn-action btn-toggle ${esInactivo ? "is-done" : ""}" onclick="cambiarEstado('${pedidoId}', ${esInactivo})">
              <i class="fa-solid ${esInactivo ? "fa-rotate-left" : "fa-check"}"></i>
              ${esInactivo ? "Activar" : "Agotar"}
            </button>
            <button class="btn-action btn-delete" onclick="eliminarPedido('${pedidoId}')">
              <i class="fa-solid fa-trash-can"></i> Eliminar
            </button>
          </div>
        `
        : "";

      return `
        <article class="pedido-card">
          <div class="card-image-header">
            <img src="${rutaImagen}" alt="${pedido.producto}" loading="lazy"
                 onerror="this.src='${obtenerImagenPorDefecto(pedido.producto)}'">
            <div class="card-image-overlay"></div>
            <span class="status-badge ${esInactivo ? "status-entregado" : "status-pendiente"}">
              <i class="fa-solid ${esInactivo ? "fa-circle-xmark" : "fa-circle-check"}"></i>
              ${esInactivo ? "Inactivo / Agotado" : "Activo / Disponible"}
            </span>
          </div>

          <div class="card-body">
            <h3 class="card-title">${pedido.producto}</h3>

            <p class="card-client">
              <i class="fa-solid fa-user-tag"></i>
              <span>Cliente: <strong>${pedido.cliente}</strong></span>
            </p>

            <div class="card-price-box">
              <span class="price-label">Valor Pedido</span>
              <span class="card-price">${formatearMoneda(pedido.precio)}</span>
            </div>

            ${accionesAdminHTML}
          </div>
        </article>
      `;
    })
    .join("");
}

// ======================================================
// INTEROPERABILIDAD CRUZADA: API ALIADA (GRUPO 5)
// ======================================================
async function cargarServiciosAliados() {
  const contenedorAliados = document.getElementById("contenedor-aliados");
  const estadoAliados = document.getElementById("estado-aliados");
  if (!contenedorAliados || !estadoAliados) return;

  estadoAliados.style.display = "block";
  estadoAliados.textContent = "Consultando catálogo en vivo del servidor aliado (Iron Fitness)...";
  contenedorAliados.innerHTML = "";

  try {
    const respuesta = await fetch(API_ALIADO_URL);
    if (!respuesta.ok) {
      throw new Error(`El servidor aliado respondió con estado HTTP ${respuesta.status}`);
    }

    const datosExternos = await respuesta.json();

    if (!Array.isArray(datosExternos) || datosExternos.length === 0) {
      estadoAliados.textContent = "El servicio aliado está en línea, pero aún no tiene registros publicados.";
      return;
    }

    estadoAliados.style.display = "none";
    const muestraAliados = datosExternos.slice(0, 4);

    muestraAliados.forEach((item) => {
      const titulo = item.plan || item.nombre || item.producto || item.titulo || "Membresía Iron Fitness";
      const detalle = item.cliente ? `Afiliado: ${item.cliente}` : (item.descripcion || "Servicio activo en red");
      const valor = item.valor_mensual || item.precio || "";
      const imagen = item.imagen_url || "https://images.unsplash.com/photo-1534438327276-14e5300c3a48?auto=format&fit=crop&w=600&q=80";

      const tarjeta = document.createElement("article");
      tarjeta.className = "card tarjeta-aliada";
      tarjeta.innerHTML = `
        <span class="etiqueta-origen">Aliado Externo</span>
        <img src="${imagen}" alt="${titulo}" class="card-img"
             onerror="this.src='https://images.unsplash.com/photo-1534438327276-14e5300c3a48?auto=format&fit=crop&w=600&q=80'">
        <div class="card-body">
          <h3>${titulo}</h3>
          <p>${detalle}</p>
          ${valor ? `<p class="precio"><strong>Valor mensual:</strong> ${formatearMoneda(valor)}</p>` : ""}
        </div>
      `;
      contenedorAliados.appendChild(tarjeta);
    });
  } catch (error) {
    console.error("Error de interoperabilidad con API aliada:", error);
    estadoAliados.style.display = "block";
    estadoAliados.innerHTML = `
      No fue posible cargar los servicios aliados en este momento
      (el servidor externo puede estar iniciando).
      <br><small>Detalle técnico: ${error.message}</small>
    `;
  }
}
