// =============================
// graficasTablero2.js (Optimizado - Nivel Medio)
// =============================

// Función principal exportada
export function generarGraficasDetalle(items, filtroSeleccionado) {
    console.log("=== GENERAR GRÁFICAS DETALLE INICIADO ===");

    if (!window.Highcharts) {
        mostrarError("Error: Highcharts no se cargó correctamente.");
        return;
    }

    if (!items?.length) {
        mostrarMensajeSinDatos(filtroSeleccionado);
        return;
    }

    try {
        const datos = procesarDatos(items);
        renderizarContenedores(items.length, datos.dias, filtroSeleccionado);

        generarDonut3DGenerico(datos.donutConceptos, "graficaDonutConceptos", "Distribución por Concepto");
        generarDonut3DGenerico(datos.donutTags, "graficaDonutTags", "Distribución por Tipo de Fuga");
        generarParetoCalles(datos.paretoCalles, "graficaParetoCalles");
        generarRangeSelector(datos.datosTemporales, "graficaRangeSelector");

    } catch (err) {
        console.error(err);
        mostrarError("Error al generar gráficas: " + err.message);
    }
}

// =============================
// PROCESAMIENTO DE DATOS
// =============================
function procesarDatos(items) {
    const conceptos = {};
    const tags = {};
    const calles = {};
    const fechas = {};

    for (const item of items) {
        const c = item.concepto_descripcion || "Sin concepto";
        const t = item.tag_desc || "Sin tipo";
        const cl = item.calle || "Sin calle";

        const fecha = normalizarFecha(item.fecha_ejecucion);
        const fechaKey = fecha.toISOString().slice(0, 10);

        conceptos[c] = (conceptos[c] || 0) + 1;
        tags[t] = (tags[t] || 0) + 1;
        calles[cl] = (calles[cl] || 0) + 1;

        fechas[fechaKey] = (fechas[fechaKey] || 0) + 1;
    }

    const donutConceptos = top10(conceptos);
    const donutTags = top10(tags);
    const callesOrdenadas = ordenar(construirArray(calles));
    const paretoCalles = calcularPareto(callesOrdenadas);

    const fechasOrdenadas = Object.keys(fechas).sort();
    const datosTemporales = fechasOrdenadas.map(f => [new Date(f).getTime(), fechas[f]]);

    return {
        donutConceptos,
        donutTags,
        paretoCalles,
        datosTemporales,
        dias: fechasOrdenadas
    };
}

// =============================
// UTILIDADES DE PROCESAMIENTO
// =============================

const construirArray = obj => Object.entries(obj).map(([name, y]) => ({ name, y }));
const ordenar = arr => arr.sort((a, b) => b.y - a.y);

const top10 = obj =>
    ordenar(construirArray(obj)).slice(0, 10);

function normalizarFecha(str) {
    if (!str) return new Date();

    if (typeof str === "string" && str.includes("/")) {
        const [d, m, a] = str.split("/").map(Number);
        return new Date(a, m - 1, d);
    }

    const f = new Date(str);
    return isNaN(f) ? new Date() : f;
}

function calcularPareto(datos) {
    let total = datos.reduce((a, b) => a + b.y, 0);
    let acumulado = 0;

    return datos.map(item => {
        acumulado += item.y;
        return {
            name: item.name,
            y: item.y,
            porcentajeAcumulado: (acumulado / total) * 100
        };
    });
}

// =============================
// VISTA - CONTENEDORES
// =============================
function renderizarContenedores(total, dias, filtro) {
    const tituloFiltro = filtro ? ` - ${filtro}` : " - Todas las colonias";
    document.getElementById("resultados").innerHTML = `
        <div class="row">
            <div class="col-12 mb-4">
                <div class="card border-primary">
                    <div class="card-header bg-primary text-white">
                        <h4 class="mb-0"><i class="bi bi-bar-chart-line me-2"></i>
                            Análisis Detallado${tituloFiltro}
                        </h4>
                    </div>
                </div>
            </div>

            ${crearCard("info", "Distribución 3D por Concepto", "graficaDonutConceptos")}
            ${crearCard("success", "Distribución 3D por Tipo de Fuga", "graficaDonutTags")}
            ${crearCard("warning", "Pareto de Calles", "graficaParetoCalles")}
            ${crearCard("danger", "Evolución Temporal", "graficaRangeSelector")}

            <div class="col-12 mt-2">
                <div class="alert alert-secondary">
                    <small><i class="bi bi-info-circle me-1"></i>
                        Total de registros: <strong>${total}</strong> |
                        Período analizado: <strong>${dias.length} días</strong>
                    </small>
                </div>
            </div>
        </div>
    `;
}

const crearCard = (color, titulo, id) => `
    <div class="col-md-6 mb-4">
        <div class="card">
            <div class="card-header bg-${color} text-white">
                <h5 class="mb-0"><i class="bi bi-pie-chart-fill me-2"></i>${titulo}</h5>
            </div>
            <div class="card-body">
                <div id="${id}" style="height: 400px;"></div>
            </div>
        </div>
    </div>
`;

// =============================
// GRAFICAS: DONUT 3D (GENÉRICO)
// =============================
function generarDonut3DGenerico(data, id, titulo) {
    try {
        Highcharts.chart(id, {
            chart: { type: "pie", options3d: { enabled: true, alpha: 45 }, backgroundColor: "#FFF" },
            title: estiloTitulo(titulo),
            plotOptions: plotDonut(),
            tooltip: estiloTooltip("{series.name}: <b>{point.percentage:.1f}%</b> ({point.y})"),
            series: [{
                name: "Reportes",
                data,
                colors: coloresDonut()
            }],
            credits: { enabled: false }
        });
    } catch (e) {
        mostrarErrorGrafica(id, titulo);
    }
}

// =============================
// GRAFICA: PARETO
// =============================
function generarParetoCalles(data, id) {
    try {
        Highcharts.chart(id, {
            chart: { type: "column", backgroundColor: "#FFF" },
            title: estiloTitulo("Pareto de Calles"),
            xAxis: {
                categories: data.map(d => d.name),
                labels: { rotation: -45, style: { color: "#000", fontSize: "10px" } }
            },
            yAxis: [
                { title: estiloEje("Cantidad") },
                { title: estiloEje("Porcentaje Acumulado"), opposite: true, max: 100 }
            ],
            tooltip: estiloTooltip(null, true),
            series: [
                {
                    name: "Porcentaje Acumulado",
                    type: "spline",
                    yAxis: 1,
                    data: data.map(d => d.porcentajeAcumulado),
                    color: "#E74C3C",
                    lineWidth: 3,
                    marker: { enabled: true, radius: 4 }
                },
                {
                    name: "Cantidad",
                    type: "column",
                    data: data.map(d => d.y),
                    color: "#3498DB"
                }
            ],
            credits: { enabled: false }
        });
    } catch {
        mostrarErrorGrafica(id, "Pareto");
    }
}

// =============================
// GRAFICA: RANGE SELECTOR
// =============================
function generarRangeSelector(datos, id) {
    try {
        Highcharts.stockChart(id, {
            rangeSelector: {
                selected: 1,
                buttons: [
                    { type: "day", count: 7, text: "7d" },
                    { type: "month", count: 1, text: "1m" },
                    { type: "month", count: 3, text: "3m" },
                    { type: "all", text: "Todo" }
                ]
            },
            title: estiloTitulo("Evolución Temporal de Reportes"),
            series: [{
                name: "Reportes",
                data: datos,
                type: "line",
                color: "#C1121F"
            }],
            credits: { enabled: false }
        });
    } catch {
        mostrarErrorGrafica(id, "Range Selector");
    }
}

// =============================
// ESTILOS (COMPACTADOS)
// =============================
const estiloTitulo = text => ({
    text,
    style: { color: "#000", fontWeight: "bold", fontSize: "16px" }
});

const estiloEje = text => ({
    text,
    style: { color: "#000", fontWeight: "bold" }
});

const estiloTooltip = (format, shared = false) => ({
    shared,
    pointFormat: format || undefined,
    backgroundColor: "rgba(255,255,255,0.95)",
    style: { color: "#000" }
});

const plotDonut = () => ({
    pie: {
        innerSize: 100,
        depth: 45,
        dataLabels: {
            enabled: true,
            format: "<b>{point.name}</b><br>{point.percentage:.1f}%<br>({point.y})",
            style: { color: "#000", fontWeight: "bold", fontSize: "11px" }
        }
    }
});

const coloresDonut = () => [
    "#FF6B6B", "#4ECDC4", "#45B7D1", "#96CEB4", "#FFEAA7",
    "#DDA0DD", "#98D8C8", "#F7DC6F", "#BB8FCE", "#85C1E9"
];

// =============================
// MENSAJES
// =============================
function mostrarMensajeSinDatos(filtro) {
    document.getElementById("resultados").innerHTML = `
        <div class="alert alert-warning text-center">
            <h5><i class="bi bi-exclamation-triangle me-2"></i>Sin datos</h5>
            <p>No se encontraron registros ${filtro ? "para " + filtro : ""}.</p>
        </div>`;
}

function mostrarErrorGrafica(id, tipo) {
    document.getElementById(id).innerHTML = `
        <div class="alert alert-danger text-center mt-3">
            <h6><i class="bi bi-exclamation-triangle me-2"></i>Error en ${tipo}</h6>
            <p>No se pudo generar la gráfica.</p>
        </div>`;
}

function mostrarError(msg) {
    document.getElementById("resultados").innerHTML = `
        <div class="alert alert-danger text-center">
            <h5><i class="bi bi-exclamation-triangle me-2"></i>Error</h5>
            <p>${msg}</p>
        </div>`;
}
