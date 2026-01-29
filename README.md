# TaskFlow – Gestor de Tareas (JavaScript)

TaskFlow es una aplicación web para gestionar tareas utilizando JavaScript moderno (ES6+), Programación Orientada a Objetos, manipulación del DOM, eventos, asincronía y consumo de APIs.

## 🚀 Funcionalidades
- Crear, **editar** y eliminar tareas.
- Cambiar estado: pendiente ↔ completada.
- Persistencia local con **localStorage**.
- Importación de tareas desde API externa (JSONPlaceholder) con **fetch (GET)**.
- Envío de tareas a API externa con **fetch (POST)** (simulación).
- Interactividad:
  - `submit` para agregar tareas.
  - `click` para acciones (editar/estado/eliminar/POST).
  - `keyup` para búsqueda en vivo.
  - `mouseover` para resaltar tareas.
- Asincronía:
  - `setTimeout` para simular retardo real al agregar.
  - `setInterval` para contador regresivo de fecha límite.

## 🧩 Tecnologías / Conceptos aplicados
- JavaScript ES6+: `const/let`, arrow functions, template literals, destructuring, spread/rest.
- POO: clases `Tarea` y `GestorTareas`.
- DOM: render dinámico con `createElement`.
- Async/Await + manejo de errores con `try/catch`.
- API: JSONPlaceholder (GET/POST).
- Persistencia local: `localStorage`.
- CSS responsivo (mobile-first simple).

## 📦 Estructura del proyecto
taskflow/
├─ index.html
├─ style.css
└─ app.js


## ▶️ Cómo ejecutar
1. Descarga o clona el repositorio.
2. Abre `index.html` en el navegador.
   - Recomendado: usar un servidor local (ej: Live Server en VSCode).

## 🧪 Cómo probar rápidamente
1. Agrega una tarea con descripción y opcionalmente una fecha límite.
2. Cambia estado, edita y elimina.
3. Usa el buscador para filtrar (`keyup`).
4. Pasa el mouse sobre una tarea (`mouseover`).
5. Presiona **Importar (API)** para traer tareas desde JSONPlaceholder.
6. Presiona **Guardar en API (POST)** en una tarea para simular guardado.

## 🧠 Decisiones técnicas (fundamentos)
- **Separación de responsabilidades:** `Tarea` maneja comportamiento de una tarea (estado, edición, eliminación lógica), mientras que `GestorTareas` administra el arreglo y la persistencia.
- **Render centralizado:** toda acción termina llamando a `render()` para evitar inconsistencias en el DOM.
- **localStorage:** permite persistencia sin backend real y facilita la demostración funcional.
- **JSONPlaceholder:** permite validar consumo de API y manejo de errores (aunque el POST sea simulado).

## 📌 Autor
Cristián Hernández
