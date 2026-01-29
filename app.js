/* 
  TaskFlow - app.js

  Decisiones técnicas:
  - POO: Tarea representa el modelo; GestorTareas centraliza el estado y operaciones (patrón "manager").
  - Render único: toda modificación termina en render(), evitando DOM inconsistente.
  - Persistencia local: localStorage permite guardar sin backend real (requisito + útil en demo).
  - API externa: JSONPlaceholder para simular GET/POST (no persiste realmente, pero valida fetch/async/errores).
  - Asincronía: setTimeout se usa en el flujo real (agregar + notificación); setInterval actualiza contadores.
*/

// ---------- Utilidades ----------
const $ = (sel) => document.querySelector(sel);
const formatDateTime = (isoOrDate) => {
  const d = isoOrDate instanceof Date ? isoOrDate : new Date(isoOrDate);
  return d.toLocaleString();
};
const safeTrim = (s) => String(s ?? "").trim();

// ---------- Modelo ----------
class Tarea {
  constructor({ id, descripcion, estado = "pendiente", fechaCreacion, fechaLimite = null, eliminada = false }) {
    this.id = id;
    this.descripcion = descripcion;
    this.estado = estado; // "pendiente" | "completada"
    this.fechaCreacion = fechaCreacion ?? new Date().toISOString();
    this.fechaLimite = fechaLimite; // ISO string o null
    this.eliminada = eliminada; // Para cumplir “método eliminar” en la entidad (marcado lógico)
  }

  cambiarEstado = () => {
    this.estado = this.estado === "pendiente" ? "completada" : "pendiente";
  };

  actualizarDescripcion = (nuevaDescripcion) => {
    const desc = safeTrim(nuevaDescripcion);
    if (desc.length < 3) throw new Error("La descripción debe tener al menos 3 caracteres.");
    this.descripcion = desc;
  };

  eliminar = () => {
    // Eliminación lógica (la eliminación física la gestiona el GestorTareas)
    this.eliminada = true;
  };

  toJSON = () => ({
    id: this.id,
    descripcion: this.descripcion,
    estado: this.estado,
    fechaCreacion: this.fechaCreacion,
    fechaLimite: this.fechaLimite,
    eliminada: this.eliminada,
  });
}

// ---------- Gestor ----------
class GestorTareas {
  constructor(storageKey = "taskflow_tareas") {
    this.storageKey = storageKey;
    this.tareas = [];
  }

  agregarTarea = ({ descripcion, fechaLimite = null }) => {
    const desc = safeTrim(descripcion);
    if (desc.length < 3) throw new Error("La descripción debe tener al menos 3 caracteres.");

    const id = Date.now(); // suficiente para demo
    const nueva = new Tarea({ id, descripcion: desc, fechaLimite });
    this.tareas = [...this.tareas, nueva]; // spread (ES6+)
    this.guardarEnLocalStorage();
    return nueva;
  };

  editarTarea = (id, nuevaDescripcion) => {
    const tarea = this.obtenerPorId(id);
    if (!tarea) throw new Error("No se encontró la tarea a editar.");
    tarea.actualizarDescripcion(nuevaDescripcion);
    this.guardarEnLocalStorage();
  };

  eliminarTarea = (id) => {
    const tarea = this.obtenerPorId(id);
    if (!tarea) return;

    // Cumple consigna (método en Tarea) y mantiene consistencia (remover del array)
    tarea.eliminar();
    this.tareas = this.tareas.filter((t) => t.id !== id);
    this.guardarEnLocalStorage();
  };

  cambiarEstadoTarea = (id) => {
    const tarea = this.obtenerPorId(id);
    if (!tarea) return;
    tarea.cambiarEstado();
    this.guardarEnLocalStorage();
  };

  establecerFechaLimite = (id, fechaLimite) => {
    const tarea = this.obtenerPorId(id);
    if (!tarea) return;
    tarea.fechaLimite = fechaLimite || null;
    this.guardarEnLocalStorage();
  };

  obtenerPorId = (id) => this.tareas.find((t) => t.id === id);

  limpiarTodo = () => {
    this.tareas = [];
    this.guardarEnLocalStorage();
  };

  guardarEnLocalStorage = () => {
    localStorage.setItem(this.storageKey, JSON.stringify(this.tareas.map((t) => t.toJSON())));
  };

  cargarDesdeLocalStorage = () => {
    const raw = JSON.parse(localStorage.getItem(this.storageKey)) || [];
    // destructuring + default values (ES6+)
    this.tareas = raw
      .filter((x) => x && !x.eliminada)
      .map(({ id, descripcion, estado, fechaCreacion, fechaLimite, eliminada }) => {
        return new Tarea({ id, descripcion, estado, fechaCreacion, fechaLimite, eliminada });
      });
  };
}

// ---------- API (JSONPlaceholder) ----------
const API_URL = "https://jsonplaceholder.typicode.com/todos";

const recuperarTareasAPI = async (limit = 5) => {
  try {
    const res = await fetch(`${API_URL}?_limit=${limit}`);
    if (!res.ok) throw new Error(`GET falló: ${res.status}`);
    const data = await res.json();
    return data; // [{id,title,completed,...}]
  } catch (err) {
    console.error(err);
    throw err;
  }
};

const guardarTareaAPI = async (tarea) => {
  try {
    const payload = {
      title: tarea.descripcion,
      completed: tarea.estado === "completada",
      userId: 1,
    };

    const res = await fetch(API_URL, {
      method: "POST",
      headers: { "Content-Type": "application/json; charset=UTF-8" },
      body: JSON.stringify(payload),
    });

    if (!res.ok) throw new Error(`POST falló: ${res.status}`);
    const data = await res.json();
    return data; // JSONPlaceholder devuelve objeto creado (simulado)
  } catch (err) {
    console.error(err);
    throw err;
  }
};

// ---------- UI State ----------
const gestor = new GestorTareas();
gestor.cargarDesdeLocalStorage();

const els = {
  form: $("#taskForm"),
  taskDesc: $("#taskDesc"),
  taskDeadline: $("#taskDeadline"),
  addBtn: $("#addBtn"),
  syncBtn: $("#syncBtn"),
  clearBtn: $("#clearBtn"),
  taskList: $("#taskList"),
  emptyState: $("#emptyState"),
  helperText: $("#helperText"),
  searchInput: $("#searchInput"),
  filterSelect: $("#filterSelect"),
  toast: $("#toast"),
};

let ui = {
  search: "",
  filter: "todas",
  // Para edición inline: id que está en modo edición (o null)
  editingId: null,
};

// ---------- Notificaciones ----------
const showHelper = (msg) => {
  els.helperText.textContent = msg ?? "";
};

const toast = (msg, ms = 2000) => {
  els.toast.textContent = msg;
  setTimeout(() => {
    // Notificación tras 2 segundos (requisito)
    if (els.toast.textContent === msg) els.toast.textContent = "";
  }, ms);
};

// ---------- Render ----------
const getCountdownBadge = (tarea) => {
  if (!tarea.fechaLimite) return { text: "Sin fecha límite", cls: "" };

  const now = Date.now();
  const end = new Date(tarea.fechaLimite).getTime();
  const diff = end - now;

  if (diff <= 0) return { text: "Vencida", cls: "badge--danger" };

  const totalSec = Math.floor(diff / 1000);
  const min = Math.floor(totalSec / 60);
  const sec = totalSec % 60;

  // Si queda poco, advertencia
  const cls = min < 60 ? "badge--warn" : "";
  const mm = String(min).padStart(2, "0");
  const ss = String(sec).padStart(2, "0");
  return { text: `Faltan ${mm}:${ss}`, cls };
};

const render = () => {
  const search = safeTrim(ui.search).toLowerCase();
  const filter = ui.filter;

  // Filtrado (keyup) + filtro por estado
  const tareasVisibles = gestor.tareas.filter((t) => {
    const matchSearch = t.descripcion.toLowerCase().includes(search);
    const matchFilter = filter === "todas" ? true : t.estado === filter;
    return matchSearch && matchFilter;
  });

  els.taskList.innerHTML = "";

  if (tareasVisibles.length === 0) {
    els.emptyState.style.display = "block";
  } else {
    els.emptyState.style.display = "none";
  }

  tareasVisibles.forEach((tarea) => {
    const li = document.createElement("li");
    li.className = "task";
    li.dataset.id = String(tarea.id);

    // mouseover (requisito)
    li.addEventListener("mouseover", () => li.classList.add("task--hover"));
    li.addEventListener("mouseout", () => li.classList.remove("task--hover"));

    const left = document.createElement("div");
    left.className = "task__left";

    const title = document.createElement("p");
    title.className = "task__title";

    // Estado visible
    const statusBadge = document.createElement("span");
    statusBadge.className = `badge ${tarea.estado === "completada" ? "badge--ok" : ""}`;
    statusBadge.textContent = tarea.estado === "completada" ? "Completada" : "Pendiente";

    // Cuenta regresiva (requisito setInterval: se recalcula globalmente)
    const cd = getCountdownBadge(tarea);
    const deadlineBadge = document.createElement("span");
    deadlineBadge.className = `badge ${cd.cls}`;
    deadlineBadge.textContent = cd.text;

    const meta = document.createElement("p");
    meta.className = "task__meta";
    meta.textContent = `Creada: ${formatDateTime(tarea.fechaCreacion)}${
      tarea.fechaLimite ? ` · Límite: ${formatDateTime(tarea.fechaLimite)}` : ""
    }`;

    // Edición inline
    if (ui.editingId === tarea.id) {
      const editInput = document.createElement("input");
      editInput.className = "form__input";
      editInput.value = tarea.descripcion;

      // keyup también aquí para UX: Enter guarda, Esc cancela
      editInput.addEventListener("keyup", (e) => {
        if (e.key === "Enter") {
          onSaveEdit(tarea.id, editInput.value);
        }
        if (e.key === "Escape") {
          ui.editingId = null;
          render();
        }
      });

      title.appendChild(editInput);
    } else {
      title.textContent = tarea.descripcion;
    }

    left.appendChild(title);
    left.appendChild(meta);

    const badges = document.createElement("div");
    badges.style.display = "flex";
    badges.style.gap = "8px";
    badges.style.flexWrap = "wrap";
    badges.appendChild(statusBadge);
    badges.appendChild(deadlineBadge);
    left.appendChild(badges);

    const actions = document.createElement("div");
    actions.className = "task__actions";

    const btnToggle = document.createElement("button");
    btnToggle.className = "btn";
    btnToggle.textContent = "Cambiar estado";
    btnToggle.addEventListener("click", () => {
      gestor.cambiarEstadoTarea(tarea.id);
      render();
    });

    const btnEdit = document.createElement("button");
    btnEdit.className = "btn";
    btnEdit.textContent = ui.editingId === tarea.id ? "Editando…" : "Editar";
    btnEdit.disabled = ui.editingId !== null && ui.editingId !== tarea.id;
    btnEdit.addEventListener("click", () => {
      ui.editingId = tarea.id;
      render();
    });

    const btnDelete = document.createElement("button");
    btnDelete.className = "btn btn--danger";
    btnDelete.textContent = "Eliminar";
    btnDelete.addEventListener("click", () => {
      gestor.eliminarTarea(tarea.id);
      toast("Tarea eliminada ✅");
      render();
    });

    const btnSaveAPI = document.createElement("button");
    btnSaveAPI.className = "btn btn--primary";
    btnSaveAPI.textContent = "Guardar en API (POST)";
    btnSaveAPI.addEventListener("click", async () => {
      try {
        btnSaveAPI.disabled = true;
        const res = await guardarTareaAPI(tarea);
        toast(`POST OK (id simulado: ${res.id}) ✅`);
      } catch {
        toast("Error al guardar en API ❌");
      } finally {
        btnSaveAPI.disabled = false;
      }
    });

    // Si está editando, mostramos botones Guardar/Cancelar
    if (ui.editingId === tarea.id) {
      const btnSave = document.createElement("button");
      btnSave.className = "btn btn--primary";
      btnSave.textContent = "Guardar edición";
      btnSave.addEventListener("click", () => {
        const input = li.querySelector("input.form__input");
        onSaveEdit(tarea.id, input?.value);
      });

      const btnCancel = document.createElement("button");
      btnCancel.className = "btn";
      btnCancel.textContent = "Cancelar";
      btnCancel.addEventListener("click", () => {
        ui.editingId = null;
        render();
      });

      actions.appendChild(btnSave);
      actions.appendChild(btnCancel);
    } else {
      actions.appendChild(btnToggle);
      actions.appendChild(btnEdit);
      actions.appendChild(btnDelete);
      actions.appendChild(btnSaveAPI);
    }

    li.appendChild(left);
    li.appendChild(actions);
    els.taskList.appendChild(li);
  });
};

// ---------- Handlers ----------
const setFormLoading = (isLoading, message = "") => {
  els.addBtn.disabled = isLoading;
  els.syncBtn.disabled = isLoading;
  els.clearBtn.disabled = isLoading;
  els.taskDesc.disabled = isLoading;
  els.taskDeadline.disabled = isLoading;

  showHelper(message);
};

const onSaveEdit = (id, value) => {
  try {
    gestor.editarTarea(id, value);
    ui.editingId = null;
    toast("Tarea editada ✅");
    render();
  } catch (e) {
    showHelper(e.message);
  }
};

// submit: agrega con retardo real (setTimeout) — requisito
els.form.addEventListener("submit", (e) => {
  e.preventDefault();

  const descripcion = safeTrim(els.taskDesc.value);
  const fechaLimite = els.taskDeadline.value ? new Date(els.taskDeadline.value).toISOString() : null;

  if (descripcion.length < 3) {
    showHelper("Escribe una descripción de al menos 3 caracteres.");
    return;
  }

  // Simula retardo al agregar (requisito)
  setFormLoading(true, "Agregando tarea… (simulación async)");
  setTimeout(() => {
    try {
      const tarea = gestor.agregarTarea({ descripcion, fechaLimite });
      els.taskDesc.value = "";
      els.taskDeadline.value = "";
      showHelper("");

      // Notificación tras 2 segundos (requisito)
      toast("Tarea agregada ✅", 2000);

      // Demo adicional: guardado API opcional (no bloqueante)
      // (Se deja manual en botón por claridad en evaluación)

      render();
    } catch (err) {
      showHelper(err.message);
    } finally {
      setFormLoading(false, "");
    }
  }, 1200);
});

// keyup: búsqueda (requisito)
els.searchInput.addEventListener("keyup", (e) => {
  ui.search = e.target.value;
  render();
});

els.filterSelect.addEventListener("change", (e) => {
  ui.filter = e.target.value;
  render();
});

els.clearBtn.addEventListener("click", () => {
  const ok = confirm("¿Seguro que deseas borrar todas las tareas guardadas?");
  if (!ok) return;
  gestor.limpiarTodo();
  ui.editingId = null;
  toast("Lista limpiada ✅");
  render();
});

els.syncBtn.addEventListener("click", async () => {
  try {
    setFormLoading(true, "Importando tareas desde API…");
    const data = await recuperarTareasAPI(5);

    // destructuring (ES6+) y normalización
    data.forEach(({ title, completed }) => {
      const t = gestor.agregarTarea({ descripcion: `[API] ${title}`, fechaLimite: null });
      if (completed) gestor.cambiarEstadoTarea(t.id);
    });

    toast("Importación desde API OK ✅");
    render();
  } catch {
    toast("Error al importar desde API ❌");
  } finally {
    setFormLoading(false, "");
  }
});

// ---------- Contador regresivo global (setInterval) ----------
setInterval(() => {
  // Solo re-renderizamos si hay tareas con fecha límite, para no gastar de más.
  const hasDeadline = gestor.tareas.some((t) => t.fechaLimite);
  if (hasDeadline) render();
}, 1000);

// Inicial
render();
