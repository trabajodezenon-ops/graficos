// graficasTablero3.js - Mapa interactivo para mapa.php
// =====================================================
// OPTIMIZADO + TOP 5 COLONIAS CON TOOLTIP GÓTICO (NO Bootstrap)
// + Heatmap Leaflet + Fix Tooltip encima del mapa
// =====================================================


// ========================
// 🔥 AGREGAR CSS GLOBAL (Z-index + Safe Tooltip)
// ========================
(function agregarZIndexFix() {
    const style = document.createElement("style");
    style.textContent = `
        #map, .leaflet-container {
            position: relative !important;
            z-index: 1 !important;
        }

        /* Tooltip encima SIEMPRE */
        .gothic-tooltip {
            z-index: 999999 !important;
            position: relative;
            cursor: pointer;
            color: #d2c3ff;
            font-weight: 600;
        }

        /* Bloque para evitar que se escondan debajo del mapa */
        .gothic-tooltip::after {
            content: attr(data-tooltip);
            visibility: hidden;
            opacity: 0;
            white-space: pre-line;
            position: absolute;
            z-index: 999999;

            background: #111;
            color: #fff;
            padding: 10px 14px;
            border-radius: 8px;
            border: 1px solid #555;
            box-shadow: 0 0 12px rgba(0,0,0,.7);
            font-family: "Cinzel", serif;
            letter-spacing: .5px;

            width: max-content;
            max-width: 260px;

            bottom: calc(100% + 10px);
            left: 50%;
            transform: translateX(-50%);

            transition: opacity .25s ease;
            pointer-events: none;

            /* Evita salir del viewport */
            max-width: 90vw;
        }

        .gothic-tooltip:hover::after {
            visibility: visible;
            opacity: 1;
        }

        .gothic-tooltip::before {
            content: "";
            position: absolute;
            visibility: hidden;
            opacity: 0;

            top: -6px;
            left: 50%;
            transform: translateX(-50%);

            border-width: 7px;
            border-style: solid;
            border-color: transparent transparent #111 transparent;
        }

        .gothic-tooltip:hover::before {
            visibility: visible;
            opacity: 1;
        }
    `;
    document.head.appendChild(style);
})();


// ========================
// VARIABLES GLOBALES
// ========================
let map;
let markersCluster;
let heatLayer;
let currentIncidentes = []; // Lista REAL de incidentes
let heatmapActivo = false;

// Coordenadas por defecto (León, Guanajuato)
const DEFAULT_CENTER = [21.125, -101.686];
const DEFAULT_ZOOM = 12;


// ========================================================================================
// FUNCIÓN PRINCIPAL
// ========================================================================================
export function generarMapaInteractivo(items, filtroSeleccionado) {
    console.log('=== GENERAR MAPA INTERACTIVO INICIADO ===');

    if (typeof L === 'undefined') {
        console.error('Leaflet no cargó');
        mostrarError('Leaflet no se cargó correctamente.');
        return;
    }

    const itemsValidos = items.filter(i => {
        const lat = parseFloat(i.latitud_r);
        const lng = parseFloat(i.longitud_r);
        return !isNaN(lat) && !isNaN(lng) && lat !== 0 && lng !== 0;
    });

    if (itemsValidos.length === 0) {
        mostrarMensajeSinDatos(filtroSeleccionado);
        return;
    }

    try {
        const datos = procesarDatos(items, itemsValidos);

        generarEstructuraHTML(datos);

        if (!map) inicializarMapa();
        else limpiarMapa();

        // GUARDAMOS incidentes para heatmap
        currentIncidentes = datos.incidentesConCoordenadas;

        agregarMarcadores(currentIncidentes);
        configurarControlesMapa();

    } catch (error) {
        console.error(error);
        mostrarError('Error generando el mapa: ' + error.message);
    }
}



// ========================================================================================
// PROCESAR DATOS
// ========================================================================================
function procesarDatos(items, itemsValidos) {
    const incidentesConCoordenadas = itemsValidos;

    return {
        ...calcularEstadisticas(items, incidentesConCoordenadas),
        incidentesConCoordenadas,
        topColoniasHTML: generarTopColoniasHTML(items),
        distribucionTiposHTML: generarDistribucionTiposHTML(items)
    };
}



// ========================================================================================
// HTML PRINCIPAL + BOTONES INCLUIDOS
// ========================================================================================
function generarEstructuraHTML(datos) {

    document.getElementById('resultados').innerHTML = `
        <div class="row">
            <div class="col-12 mb-3">
                <div class="map-stats">
                    <div class="row">
                        <div class="col-md-3">
                            <div class="stat-card"><div class="stat-number">${datos.totalIncidentes}</div><div class="stat-label">Total Reportes</div></div>
                        </div>
                        <div class="col-md-3">
                            <div class="stat-card"><div class="stat-number">${datos.incidentesMapeados}</div><div class="stat-label">Con Coordenadas</div></div>
                        </div>
                        <div class="col-md-3">
                            <div class="stat-card"><div class="stat-number">${datos.zonasCriticas}</div><div class="stat-label">Zonas Críticas</div></div>
                        </div>
                        <div class="col-md-3">
                            <div class="stat-card"><div class="stat-number">${datos.avgDensidad}</div><div class="stat-label">Densidad</div></div>
                        </div>
                    </div>
                </div>
            </div>
        </div>

        <!-- MAPA -->
        <div class="row">
            <div class="col-12">
                <div class="map-container">
                    <div id="map"></div>

                    <div class="map-controls">

                        <button class="btn btn-sm btn-danger mb-2" id="btnHeatmap">
                            <i class="bi bi-fire me-1"></i>Heatmap
                        </button>

                        <button class="btn btn-sm btn-dark mb-2" id="btnResetView">
                            <i class="bi bi-compass me-1"></i>Centrar
                        </button>

                        <button class="btn btn-sm btn-dark" id="btnLocateMe">
                            <i class="bi bi-geo me-1"></i>Mi Ubicación
                        </button>

                    </div>
                </div>
            </div>
        </div>

        <!-- TARJETAS -->
        <div class="row mt-4">

            <div class="col-md-6">
                <div class="card">
                    <div class="card-header bg-info text-white">
                        <h6 class="card-title m-0"><i class="bi bi-list-ul me-2"></i>Top 5 Colonias</h6>
                    </div>
                    <div class="card-body">
                        <div id="topColonias">${datos.topColoniasHTML}</div>
                    </div>
                </div>
            </div>

            <div class="col-md-6">
                <div class="card">
                    <div class="card-header bg-warning text-white">
                        <h6 class="card-title m-0"><i class="bi bi-clock me-2"></i>Distribución Tipos</h6>
                    </div>
                    <div class="card-body">
                        <div id="distribucionTipos">${datos.distribucionTiposHTML}</div>
                    </div>
                </div>
            </div>

        </div>
    `;
}



// ========================================================================================
// MAPA
// ========================================================================================
function inicializarMapa() {
    map = L.map('map').setView(DEFAULT_CENTER, DEFAULT_ZOOM);

    L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
        attribution: '© OpenStreetMap',
        maxZoom: 18
    }).addTo(map);

    markersCluster = L.markerClusterGroup({
        chunkedLoading: true,
        maxClusterRadius: 45
    });
}

function agregarMarcadores(lista) {
    lista.forEach(i => {
        const lat = parseFloat(i.latitud_r);
        const lng = parseFloat(i.longitud_r);
        const dens = calcularDensidad(lista, lat, lng);

        const marker = L.circleMarker([lat, lng], {
            radius: 8,
            fillColor: getColorByDensidad(dens),
            color: '#FFF',
            weight: 2,
            fillOpacity: 0.85
        });

        marker.bindPopup(crearPopup(i, dens));
        markersCluster.addLayer(marker);
    });

    map.addLayer(markersCluster);

    if (lista.length > 0) {
        map.fitBounds(
            new L.featureGroup(
                lista.map(i => L.marker([i.latitud_r, i.longitud_r]))
            ).getBounds().pad(0.15)
        );
    }
}

function limpiarMapa() {
    if (markersCluster) {
        map.removeLayer(markersCluster);
        markersCluster.clearLayers();
    }
    if (heatLayer) {
        map.removeLayer(heatLayer);
        heatLayer = null;
    }
}



// ========================================================================================
// 🔥 HEATMAP (Leaflet.heat)
// ========================================================================================
function activarHeatmap(lista) {
    const puntos = lista.map(i => [
        parseFloat(i.latitud_r),
        parseFloat(i.longitud_r),
        0.6
    ]);

    heatLayer = L.heatLayer(puntos, {
        radius: 35,
        blur: 25,
        maxZoom: 17,
        minOpacity: 0.3
    });

    heatLayer.addTo(map);
}

function apagarHeatmap() {
    if (heatLayer) {
        map.removeLayer(heatLayer);
        heatLayer = null;
    }
}



// ========================================================================================
// BOTONES
// ========================================================================================
function configurarControlesMapa() {

    document.getElementById("btnHeatmap").onclick = () => {
        heatmapActivo = !heatmapActivo;

        if (heatmapActivo) {
            apagarHeatmap();
            map.removeLayer(markersCluster);
            activarHeatmap(currentIncidentes);
            document.getElementById("btnHeatmap").textContent = "Desactivar Heatmap";
        } else {
            apagarHeatmap();
            map.addLayer(markersCluster);
            document.getElementById("btnHeatmap").textContent = "Heatmap";
        }
    };

    document.getElementById("btnResetView").onclick = () =>
        map.setView(DEFAULT_CENTER, DEFAULT_ZOOM);

    document.getElementById("btnLocateMe").onclick = () => {
        if (!navigator.geolocation)
            return mostrarAlerta("Tu navegador no soporta geolocalización");

        navigator.geolocation.getCurrentPosition(
            pos => {
                map.setView([pos.coords.latitude, pos.coords.longitude], 15);
                L.marker([pos.coords.latitude, pos.coords.longitude])
                    .addTo(map).bindPopup("Tu ubicación").openPopup();
            },
            () => mostrarAlerta("No se pudo obtener la ubicación", "error")
        );
    };
}



// ========================================================================================
// POPUPS
// ========================================================================================
function crearPopup(i, densidad) {
    return `
        <div class="custom-popup">
            <div class="popup-title">${i.tag_desc || "Incidente"}</div>
            <div><strong>Colonia:</strong> ${i.colonia || "-"}</div>
            <div><strong>Calle:</strong> ${i.calle || "-"}</div>
            <div><strong>Concepto:</strong> ${i.concepto_descripcion || "-"}</div>
            <div><strong>Fecha:</strong> ${i.fecha_ejecucion || "-"}</div>
            <div><strong>Densidad:</strong> ${densidad}</div>
        </div>
    `;
}



// ========================================================================================
// ESTADÍSTICAS
// ========================================================================================
function calcularEstadisticas(datosTotales, datosMapeados) {

    const totalIncidentes = datosTotales.length;
    const incidentesMapeados = datosMapeados.length;

    const zonas = new Set();

    datosMapeados.forEach(i => {
        const d = calcularDensidad(datosMapeados, parseFloat(i.latitud_r), parseFloat(i.longitud_r));
        if (d >= 5) zonas.add(i.colonia || "Sin colonia");
    });

    const densProm = datosMapeados.length === 0 ? 0 :
        datosMapeados.reduce(
            (a, i) => a + calcularDensidad(datosMapeados, parseFloat(i.latitud_r), parseFloat(i.longitud_r)),
            0
        ) / datosMapeados.length;

    return {
        totalIncidentes,
        incidentesMapeados,
        zonasCriticas: zonas.size,
        avgDensidad: densProm.toFixed(1)
    };
}



// ========================================================================================
// DENSIDAD / DISTANCIA
// ========================================================================================
function calcularDensidad(incidentes, lat, lng, radioKm = 1) {
    return incidentes.filter(i => {
        const lat2 = parseFloat(i.latitud_r);
        const lng2 = parseFloat(i.longitud_r);
        if (isNaN(lat2) || isNaN(lng2)) return false;
        return calcularDistancia(lat, lng, lat2, lng2) <= radioKm;
    }).length;
}

function calcularDistancia(lat1, lon1, lat2, lon2) {
    const R = 6371;
    const dLat = (lat2-lat1)*Math.PI/180;
    const dLon = (lon2-lon1)*Math.PI/180;
    const a = Math.sin(dLat/2)**2 +
              Math.cos(lat1*Math.PI/180) * Math.cos(lat2*Math.PI/180) *
              Math.sin(dLon/2)**2;
    return R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1-a));
}

function getColorByDensidad(d) {
    if (d > 10) return '#FF6B6B';
    if (d > 5) return '#FFA726';
    return '#4ECDC4';
}



// ========================================================================================
// TOP 5 COLONIAS (CON TOOLTIP GÓTICO)
// ========================================================================================
function generarTopColoniasHTML(datos) {
    const colonias = {};

    datos.forEach(item => {
        const colonia = item.colonia || 'Sin colonia';
        const tipo = item.tag_desc || 'Sin tipo';

        if (!colonias[colonia]) {
            colonias[colonia] = { total: 0, tipos: {} };
        }

        colonias[colonia].total++;
        colonias[colonia].tipos[tipo] = (colonias[colonia].tipos[tipo] || 0) + 1;
    });

    const top = Object.entries(colonias)
        .sort((a,b) => b[1].total - a[1].total)
        .slice(0,5);

    if (top.length === 0)
        return '<p class="text-muted text-center">No hay datos</p>';

    return top.map(([colonia, data]) => {
        const tooltip = Object.entries(data.tipos)
            .map(([tipo, n]) => `• ${tipo}: ${n}`)
            .join('\n');

        return `
            <div class="d-flex justify-content-between align-items-center mb-2 p-2 border-bottom">
                <span class="small gothic-tooltip" data-tooltip="${tooltip}">
                    ${colonia}
                </span>
                <span class="badge bg-danger">${data.total}</span>
            </div>
        `;
    }).join('');
}



// ========================================================================================
// DISTRIBUCIÓN TIPOS
// ========================================================================================
function generarDistribucionTiposHTML(datos) {
    const tipos = {};

    datos.forEach(i => {
        const t = i.tag_desc || 'Sin tipo';
        tipos[t] = (tipos[t] || 0) + 1;
    });

    const lista = Object.entries(tipos).sort((a,b) => b[1] - a[1]);

    return lista.map(([t,n]) => `
        <div class="d-flex justify-content-between align-items-center mb-2 p-2 border-bottom">
            <span class="small gothic-tooltip" data-tooltip="Reportes de este tipo: ${n}">
                ${t}
            </span>
            <span class="badge bg-warning">${n}</span>
        </div>
    `).join('');
}



// ========================================================================================
// ALERTAS
// ========================================================================================
function mostrarMensajeSinDatos(filtro) {
    document.getElementById('resultados').innerHTML = `
        <div class="alert alert-warning text-center">
            <h5><i class="bi bi-exclamation-triangle me-2"></i>Sin datos</h5>
            <p>No se encontraron registros válidos ${filtro ? 'para ' + filtro : ''}.</p>
        </div>
    `;
}

function mostrarError(msg) {
    document.getElementById('resultados').innerHTML = `
        <div class="alert alert-danger text-center">
            <h5><i class="bi bi-exclamation-triangle me-2"></i>Error</h5>
            <p>${msg}</p>
        </div>
    `;
}

function mostrarAlerta(msg, tipo="info") {
    if (window.mostrarAlerta) window.mostrarAlerta(msg, tipo);
    else console.log(tipo + ": " + msg);
}
