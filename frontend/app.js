const API_URL = "http://127.0.0.1:8000/pedidos";

let pedidosCache = [];
let filtroActual = "todos";
let imagenBase64Actual = null;

// Referencias al DOM
const cardsGrid = document.getElementById("cards-grid");
const pedidoForm = document.getElementById("pedido-form");
const contadorPedidos = document.getElementById("contador-pedidos");
const navButtons = document.querySelectorAll(".nav-btn[data-filter]");
const btnFocoForm = document.getElementById("btn-foco-form");

// Referencias de subida de imagen
const inputImagen = document.getElementById("imagen_archivo");
const fileNameText = document.getElementById("file-name-text");
const previewContainer = document.getElementById("preview-container");
const imagenPreview = document.getElementById("imagen-preview");
const btnQuitarImg = document.getElementById("btn-quitar-img");

// Inicializar aplicación
document.addEventListener("DOMContentLoaded", () => {
  obtenerPedidos();
  configurarEventos();
});

function configurarEventos() {
  pedidoForm.addEventListener("submit", crearPedido);

  navButtons.forEach((btn) => {
    btn.addEventListener("click", () => {
      navButtons.forEach((b) => b.classList.remove("active"));
      btn.classList.add("active");
      filtroActual = btn.getAttribute("data-filter");
      renderizarTarjetas();
    });
  });

  btnFocoForm.addEventListener("click", () => {
    document.getElementById("producto").focus();
  });

  // Evento al seleccionar una imagen desde el PC
  inputImagen.addEventListener("change", manejarSeleccionImagen);

  // Botón para quitar la imagen seleccionada
  btnQuitarImg.addEventListener("click", limpiarImagenSeleccionada);
}

function manejarSeleccionImagen(e) {
  const archivo = e.target.files[0];
  if (!archivo) return;

  fileNameText.textContent = archivo.name;
  imagenPreview.src = URL.createObjectURL(archivo);
  previewContainer.classList.remove("hidden");
}

function limpiarImagenSeleccionada() {
  if (imagenPreview.src.startsWith("blob:")) {
    URL.revokeObjectURL(imagenPreview.src);
  }
  inputImagen.value = "";
  imagenPreview.src = "";
  fileNameText.textContent = "Seleccionar imagen...";
  previewContainer.classList.add("hidden");
}

// Imagen automática si el usuario no sube una foto propia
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

// 1. GET: Obtener pedidos desde FastAPI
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

// 2. POST: Registrar nuevo pedido (incluyendo la imagen si fue subida)
async function crearPedido(e) {
  e.preventDefault();

  const nombreProducto = document.getElementById("producto").value.trim();

  const formData = new FormData();
  formData.append("producto", nombreProducto);
  formData.append("cliente", document.getElementById("cliente").value.trim());
  formData.append("precio", document.getElementById("valor_total").value);
  formData.append("entregado", "false");
  const archivo = inputImagen.files[0];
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
    pedidoForm.reset();
    limpiarImagenSeleccionada();
    await obtenerPedidos();
  } catch (error) {
    console.error("Error en POST:", error);
    alert("Hubo un problema al guardar el pedido.");
  }
}

// 3. PUT: Cambiar estado entre Pendiente y Entregado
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

// 4. DELETE: Eliminar pedido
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

// Renderizar tarjetas en cuadrícula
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
      const rutaImagen =
        pedido.imagenes && pedido.imagenes.length > 0
          ? `http://127.0.0.1:8000${pedido.imagenes[0]}`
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
