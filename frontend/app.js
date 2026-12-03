const API_URL = "https://proyecto-web-panaderia.onrender.com/pedidos";

// 2. URL pública del servidor Backend del Equipo Aliado (Iron Fitness - G5)
const API_ALIADO_URL = "https://ironfitness-michell-edwin-p0xm.onrender.com/membresias";

let pedidosCache = [];
let filtroActual = "todos";

const cardsGrid = document.getElementById("cards-grid");
const pedidoForm = document.getElementById("pedido-form");
const contadorPedidos = document.getElementById("contador-pedidos");
const navButtons = document.querySelectorAll(".nav-btn[data-filter]");
const btnFocoForm = document.getElementById("btn-foco-form");
const seccionFormulario = document.getElementById("seccion-formulario");
const seccionCatalogo = document.getElementById("seccion-catalogo");
const btnCancelarPedido = document.getElementById("btn-cancelar-pedido");
const inputImagenUrl = document.getElementById("imagen_url");
const inputImagen = document.getElementById("imagen_archivo");
const fileNameText = document.getElementById("file-name-text");
const previewContainer = document.getElementById("preview-container");
const imagenPreview = document.getElementById("imagen-preview");
const btnQuitarImg = document.getElementById("btn-quitar-img");

function setFormularioHabilitado(habilitado) {
  const controles = pedidoForm.querySelectorAll(
    "input, select, textarea, button",
  );
  controles.forEach((control) => {
    control.disabled = !habilitado;
  });
}

function mostrarFormulario() {
  setFormularioHabilitado(true);
  if (seccionCatalogo) seccionCatalogo.classList.add("oculto");
  if (seccionFormulario) seccionFormulario.classList.remove("oculto");
  document.getElementById("producto").focus();
}

function ocultarFormularioYVolver() {
  pedidoForm.reset();
  limpiarImagenSeleccionada();
  setFormularioHabilitado(false);
  if (seccionFormulario) seccionFormulario.classList.add("oculto");
  if (seccionCatalogo) seccionCatalogo.classList.remove("oculto");
}

document.addEventListener("DOMContentLoaded", () => {
  ocultarFormularioYVolver();
  obtenerPedidos();
  cargarServiciosAliados();
  configurarEventos();
});

function configurarEventos() {
  pedidoForm.addEventListener("submit", crearPedido);

  navButtons.forEach((btn) => {
    btn.addEventListener("click", () => {
      ocultarFormularioYVolver();
      navButtons.forEach((b) => b.classList.remove("active"));
      btn.classList.add("active");
      filtroActual = btn.getAttribute("data-filter");
      renderizarTarjetas();
    });
  });

  btnFocoForm.addEventListener("click", mostrarFormulario);

  if (btnCancelarPedido) {
    btnCancelarPedido.addEventListener("click", ocultarFormularioYVolver);
  }

  const btnRecargarAliados = document.getElementById("btn-recargar-aliados");
  if (btnRecargarAliados) {
    btnRecargarAliados.addEventListener("click", cargarServiciosAliados);
  }

  if (inputImagen) inputImagen.addEventListener("change", manejarSeleccionImagen);
  if (btnQuitarImg) btnQuitarImg.addEventListener("click", limpiarImagenSeleccionada);
}

function manejarSeleccionImagen(e) {
  const archivo = e.target.files[0];
  if (!archivo) return;

  if (imagenPreview.src && imagenPreview.src.startsWith("blob:")) {
    URL.revokeObjectURL(imagenPreview.src);
  }
  fileNameText.textContent = archivo.name;
  imagenPreview.src = URL.createObjectURL(archivo);
  previewContainer.classList.remove("hidden");
}

function limpiarImagenSeleccionada() {
  if (imagenPreview.src && imagenPreview.src.startsWith("blob:")) {
    URL.revokeObjectURL(imagenPreview.src);
  }
  inputImagen.value = "";
  imagenPreview.src = "";
  fileNameText.textContent = "Seleccionar imagen...";
  previewContainer.classList.add("hidden");
}

function obtenerImagenPorDefecto(nombreProducto) {
  const texto = nombreProducto.toLowerCase();

  if (
    texto.includes("chocolate") ||
    texto.includes("selva") ||
    texto.includes("brownie")
  ) {
    return "https://images.unsplash.com/photo-1578985545062-69928b1d9587?auto=format&fit=crop&w=600&q=80";
  }
  if (
    texto.includes("pan") ||
    texto.includes("baguette") ||
    texto.includes("masa madre") ||
    texto.includes("integral")
  ) {
    return "https://images.unsplash.com/photo-1509440159596-0249088772ff?auto=format&fit=crop&w=600&q=80";
  }
  if (
    texto.includes("croissant") ||
    texto.includes("hojaldre") ||
    texto.includes("pastel") ||
    texto.includes("empanada")
  ) {
    return "https://images.unsplash.com/photo-1555507036-ab1f4038808a?auto=format&fit=crop&w=600&q=80";
  }
  if (
    texto.includes("fresa") ||
    texto.includes("frutos") ||
    texto.includes("red velvet") ||
    texto.includes("cheesecake")
  ) {
    return "https://images.unsplash.com/photo-1565958011703-44f9829ba187?auto=format&fit=crop&w=600&q=80";
  }
  return "https://images.unsplash.com/photo-1535141192574-5d4897c12636?auto=format&fit=crop&w=600&q=80";
}

async function obtenerPedidos() {
  try {
    const response = await fetch(API_URL);
    if (!response.ok) throw new Error("Error al obtener los pedidos");

    pedidosCache = await response.json();
    actualizarContador();
    renderizarTarjetas();
  } catch (error) {
    console.error("Error en GET:", error);
    cardsGrid.innerHTML = `
      <div class="empty-state">
        <i class="fa-solid fa-plug-circle-xmark"></i>
        <p>No se pudo conectar con el servidor. Verifica que FastAPI esté activo.</p>
      </div>
    `;
  }
}

async function crearPedido(e) {
  e.preventDefault();

  const nombreProducto = document.getElementById("producto").value.trim();
  let imagenUrl = inputImagenUrl.value.trim();

  if (imagenUrl && !/^https?:\/\//i.test(imagenUrl)) {
    imagenUrl = `https://${imagenUrl}`;
  }

  const formData = new FormData();
  formData.append("producto", nombreProducto);
  formData.append("cliente", document.getElementById("cliente").value.trim());
  formData.append("precio", document.getElementById("valor_total").value);
  formData.append("entregado", "false");

  if (imagenUrl) {
    formData.append("imagen_url", imagenUrl);
  }

  const archivo = inputImagen && inputImagen.files[0];
  if (archivo) {
    formData.append("imagenes", archivo);
  }

  try {
    const response = await fetch(API_URL, {
      method: "POST",
      body: formData,
    });

    if (!response.ok) {
      const error = await response.json();
      console.error("Detalle del error:", error.detail);
      throw new Error("Error al registrar el pedido");
    }

    ocultarFormularioYVolver();
    await obtenerPedidos();
  } catch (error) {
    console.error("Error en POST:", error);
    alert("Hubo un problema al guardar el pedido.");
  }
}

async function cambiarEstado(id, estadoActual) {
  try {
    const response = await fetch(`${API_URL}/${id}`, {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ entregado: !estadoActual }),
    });

    if (!response.ok) throw new Error("Error al actualizar el estado");

    await obtenerPedidos();
  } catch (error) {
    console.error("Error en PUT:", error);
    alert("No se pudo actualizar el estado del pedido.");
  }
}

async function eliminarPedido(id) {
  if (!confirm("¿Seguro que deseas eliminar este pedido de la bandeja?"))
    return;

  try {
    const response = await fetch(`${API_URL}/${id}`, {
      method: "DELETE",
    });

    if (!response.ok) throw new Error("Error al eliminar el pedido");

    await obtenerPedidos();
  } catch (error) {
    console.error("Error en DELETE:", error);
    alert("No se pudo eliminar el pedido.");
  }
}

function actualizarContador() {
  const total = pedidosCache.length;
  contadorPedidos.textContent = `${total} ${total === 1 ? "Pedido" : "Pedidos"}`;
}

function formatearMoneda(valor) {
  return new Intl.NumberFormat("es-CO", {
    style: "currency",
    currency: "COP",
    minimumFractionDigits: 0,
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
        <p>No hay pedidos registrados en esta vista actualmente.</p>
      </div>
    `;
    return;
  }

  cardsGrid.innerHTML = pedidosFiltrados
    .map((pedido) => {
      const pedidoId = pedido._id || pedido.id;
      const esEntregado = Boolean(pedido.entregado);
      const imagenGuardada =
        pedido.imagen_url ||
        (pedido.imagenes && pedido.imagenes.length > 0 && pedido.imagenes[0]);
      const rutaImagen = imagenGuardada
        ? new URL(imagenGuardada, API_URL).toString()
        : obtenerImagenPorDefecto(pedido.producto);

      return `
        <article class="pedido-card">
          <div class="card-image-header">
            <img src="${rutaImagen}" alt="${pedido.producto}" loading="lazy">
            <div class="card-image-overlay"></div>
            <span class="status-badge ${esEntregado ? "status-entregado" : "status-pendiente"}">
              <i class="fa-solid ${esEntregado ? "fa-circle-check" : "fa-clock"}"></i>
              ${esEntregado ? "Entregado" : "En Producción"}
            </span>
          </div>

          <div class="card-body">
            <h3 class="card-title">${pedido.producto}</h3>

            <p class="card-client">
              <i class="fa-solid fa-user-tag"></i>
              <span>Cliente: <strong>${pedido.cliente}</strong></span>
            </p>

            <div class="card-price-box">
              <span class="price-label">Total Pedido</span>
              <span class="card-price">${formatearMoneda(pedido.precio)}</span>
            </div>

            <div class="card-actions">
              <button class="btn-action btn-toggle ${esEntregado ? "is-done" : ""}" onclick="cambiarEstado('${pedidoId}', ${esEntregado})">
                <i class="fa-solid ${esEntregado ? "fa-rotate-left" : "fa-check"}"></i>
                ${esEntregado ? "Reabrir" : "Entregar"}
              </button>
              <button class="btn-action btn-delete" onclick="eliminarPedido('${pedidoId}')">
                <i class="fa-solid fa-trash-can"></i> Eliminar
              </button>
            </div>
          </div>
        </article>
      `;
    })
    .join("");
}

// ======================================================
// CONSUMO DE API EXTERNA (INTEROPERABILIDAD ENTRE SERVICIOS)
// ======================================================
async function cargarServiciosAliados() {
  const contenedorAliados = document.getElementById("contenedor-aliados");
  const estadoAliados = document.getElementById("estado-aliados");
  if (!contenedorAliados || !estadoAliados) return;

  estadoAliados.style.display = "block";
  estadoAliados.textContent = "Consultando catálogo en vivo del servidor aliado...";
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
      // Llaves esperadas de Iron Fitness (G5): cliente, plan, valor_mensual, imagen_url
      const titulo = item.plan || item.nombre || item.producto || item.titulo || "Membresía Aliada";
      const detalle = item.cliente ? `Cliente: ${item.cliente}` : (item.descripcion || "Disponible en red");
      const valor = item.valor_mensual || item.precio || "";
      const imagen = item.imagen_url || "https://via.placeholder.com/300x180?text=Servicio+Aliado";

      const tarjeta = document.createElement("article");
      tarjeta.className = "card tarjeta-aliada";
      tarjeta.innerHTML = `
        <span class="etiqueta-origen">Aliado Externo</span>
        <img src="${imagen}" alt="${titulo}" class="card-img"
             onerror="this.src='https://via.placeholder.com/300x180?text=Sin+Imagen'">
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