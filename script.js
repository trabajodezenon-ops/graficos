// script.js - Funcionalidad común optimizada
import { generarGraficas } from './graficas.js';
import { verificarSesion } from './verificarSesion.js';
import { mostrarAlertaGotica } from './alertasGoticas.js';

const API_BASE_URL = 'http://localhost:3000';

// -----------------------------
// Utilidades
// -----------------------------
const formatearFechaAPI = (fecha) => {
    const [y, m, d] = fecha.split('-');
    return `${d}/${m}/${y}`;
};

const fetchJSON = async (url, data) => {
    const response = await fetch(url, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(data)
    });

    if (!response.ok) throw new Error(`Error HTTP: ${response.status}`);
    return response.json();
};

// -----------------------------
// Lógica de obtención de datos
// -----------------------------
const obtenerDatosAPI = async (fechaInicio, fechaTermino) => {
    try {
        const payload = {
            fechaInicio: formatearFechaAPI(fechaInicio),
            fechaTermino: formatearFechaAPI(fechaTermino)
        };

        console.log('Enviando datos al servidor:', payload);
        const resultado = await fetchJSON(`${API_BASE_URL}/api/data`, payload);
        return resultado;

    } catch (error) {
        console.error('Error al obtener datos:', error);
        throw error;
    }
};

// -----------------------------
// Eventos iniciales
// -----------------------------
document.addEventListener('DOMContentLoaded', () => {

    if (!verificarSesion()) return;

    const btnGenerar = document.getElementById('btnGenerar');
    if (!btnGenerar || !window.location.pathname.includes('tablero.php')) return;

    btnGenerar.addEventListener('click', async () => {
        const fechaInicio = document.getElementById('fechaInicio').value;
        const fechaTermino = document.getElementById('fechaTermino').value;

        // Validaciones
        if (!fechaInicio || !fechaTermino) {
            return mostrarAlertaGotica('Por favor, complete todos los campos', 'error');
        }

        if (new Date(fechaInicio) > new Date(fechaTermino)) {
            return mostrarAlertaGotica('La fecha de inicio debe ser anterior a la fecha de término', 'error');
        }

        // Procesar
        await procesarDatos(fechaInicio, fechaTermino);
    });
});

// -----------------------------
// Procesamiento completo
// -----------------------------
const procesarDatos = async (fechaInicio, fechaTermino) => {
    const btnGenerar = document.getElementById('btnGenerar');
    const btnTextoOriginal = btnGenerar.innerHTML;

    try {
        // Estado de carga
        btnGenerar.innerHTML = '<i class="bi bi-hourglass-split me-2"></i>Cargando...';
        btnGenerar.disabled = true;
        mostrarCargando();

        const resultado = await obtenerDatosAPI(fechaInicio, fechaTermino);

        // Restaurar botón
        btnGenerar.innerHTML = btnTextoOriginal;
        btnGenerar.disabled = false;

        if (!resultado.success || !resultado.data.Success) {
            const mensaje = resultado.message || 'Error al obtener datos';
            mostrarError(mensaje);
            return mostrarAlertaGotica(mensaje, 'error');
        }

        console.log('Datos obtenidos:', resultado.data);

        // Generar gráficas
        generarGraficas(resultado.data.Items);
        mostrarAlertaGotica('Datos cargados y gráficas generadas correctamente', 'success');

    } catch (error) {
        // Restaurar botón
        btnGenerar.innerHTML = btnTextoOriginal;
        btnGenerar.disabled = false;

        console.error('Error:', error);
        mostrarError(error.message);
        mostrarAlertaGotica(`Error al procesar los datos: ${error.message}`, 'error');
    }
};

// -----------------------------
// UI Helpers
// -----------------------------
function mostrarCargando() {
    document.getElementById('resultados').innerHTML = `
        <div class="alert alert-info text-center"
            style="background: linear-gradient(135deg, #1E3A5F 0%, #0A1F3F 100%);
                   border: 2px solid #C1121F; color: #E0E0E0;">
            <div class="spinner-border spinner-border-sm me-2" role="status" style="color:#C1121F;"></div>
            Cargando datos y generando gráficas...
        </div>
    `;
}

function mostrarError(mensaje) {
    document.getElementById('resultados').innerHTML = `
        <div class="alert alert-danger text-center"
            style="background: linear-gradient(135deg, #2a0000 0%, #1a0000 100%);
                   border: 2px solid #8b0000; color:#e0d3c1;">
            <h5 class="alert-heading"><i class="bi bi-exclamation-triangle me-2"></i>Error</h5>
            <p class="mb-0">${mensaje}</p>
        </div>
    `;
}