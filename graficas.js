// graficas.js - OPTIMIZACIÓN ALTA (single-file)
// Mantiene estilos y estructura HTML original (IDs, clases, tamaños)
// Exporta la misma función pública: generarGraficas(items)

export function generarGraficas(items) {
    console.log('=== GENERAR GRÁFICAS INICIADO ===');

    if (typeof Highcharts === 'undefined') {
        return mostrarError('Error: Highcharts no se cargó correctamente.');
    }
    if (!Array.isArray(items) || items.length === 0) {
        return mostrarError('No hay datos para mostrar');
    }

    // Procesar datos (una sola pasada)
    const { conteos, datosPorFecha } = procesarConteos(items);

    // Preparar estructuras ordenadas para gráficas
    const conceptosArr = ordenarYMap(conteos.concepto);
    const tagsArr = ordenarYMap(conteos.tag);
    const coloniasArr = ordenarYMap(conteos.colonia);
    const callesArr = ordenarYMap(conteos.calle);

    const paretoConceptos = calcularPareto(conceptosArr);
    const paretoTags = calcularPareto(tagsArr);
    const paretoColonias = calcularPareto(coloniasArr);
    const paretoCalles = calcularPareto(callesArr);

    const fechas = Object.keys(datosPorFecha).sort();
    const datosTemporales = fechas.map(f => [new Date(f).getTime(), datosPorFecha[f]]);

    // Render HTML (sin cambiar diseño)
    renderContenedores(items.length, fechas.length);

    // Generar gráficas con funciones genéricas reutilizables
    generarParetoGenerico('paretoConceptos', 'Pareto de Conceptos', paretoConceptos);
    generarParetoGenerico('paretoTags', 'Pareto de Tipos de Fuga', paretoTags);
    generarParetoGenerico('paretoColonias', 'Pareto de Colonias', paretoColonias);
    generarParetoGenerico('paretoCalles', 'Pareto de Calles', paretoCalles);

    generarRangeSelector(datosTemporales, 'rangeSelector');
}

/* ============================
   PROCESAMIENTO (UNA PASADA)
   ============================ */
function procesarConteos(items) {
    const conteos = {
        concepto: Object.create(null),
        tag: Object.create(null),
        colonia: Object.create(null),
        calle: Object.create(null)
    };
    const datosPorFecha = Object.create(null);

    for (const it of items) {
        const concepto = safeString(it.concepto_descripcion, 'Sin concepto');
        const tag = safeString(it.tag_desc, 'Sin tipo');
        const colonia = safeString(it.colonia, 'Sin colonia');
        const calle = safeString(it.calle, 'Sin calle');

        const fechaKey = fechaKeyFrom(it.fecha_ejecucion);

        inc(conteos.concepto, concepto);
        inc(conteos.tag, tag);
        inc(conteos.colonia, colonia);
        inc(conteos.calle, calle);

        inc(datosPorFecha, fechaKey);
    }

    return { conteos, datosPorFecha };
}

const safeString = (v, fallback) => (v == null || v === '') ? fallback : String(v);
const inc = (obj, key) => (obj[key] = (obj[key] || 0) + 1);

/* ============================
   UTIL: convertir a array y ordenar
   ============================ */
function ordenarYMap(obj) {
    return Object.entries(obj)
        .map(([name, y]) => ({ name, y }))
        .sort((a, b) => b.y - a.y);
}

/* ============================
   NORMALIZAR FECHAS (robusto)
   ============================ */
function fechaKeyFrom(fechaString) {
    if (!fechaString) {
        return isoDate(new Date());
    }

    // DD/MM/YYYY -> detecta "/" formato local
    if (typeof fechaString === 'string' && fechaString.includes('/')) {
        const parts = fechaString.split('/');
        if (parts.length === 3) {
            const d = parseInt(parts[0], 10);
            const m = parseInt(parts[1], 10) - 1;
            const y = parseInt(parts[2], 10);
            const dt = new Date(y, m, d);
            if (!isNaN(dt)) return isoDate(dt);
        }
    }

    // Fallback: intentar Date constructor (ISO u otros)
    const parsed = new Date(fechaString);
    return isNaN(parsed.getTime()) ? isoDate(new Date()) : isoDate(parsed);
}

const isoDate = d => d.toISOString().slice(0, 10);

/* ============================
   RENDER HTML (sin cambios visuales)
   ============================ */
function renderContenedores(totalRegistros, totalDias) {
    const resultadoDiv = document.getElementById('resultados');
    resultadoDiv.innerHTML = `
        <div class="row">
            <div class="col-12 mb-4">
                <div class="card border-primary">
                    <div class="card-header bg-primary text-white">
                        <h4 class="card-title mb-0">
                            <i class="bi bi-bar-chart-steps me-2"></i>Análisis Pareto
                        </h4>
                    </div>
                </div>
            </div>

            ${renderTarjeta('paretoConceptos', 'PARETO DE CONCEPTOS', 'info')}
            ${renderTarjeta('paretoTags', 'PARETO DE TIPOS DE FUGA', 'success')}
            ${renderTarjeta('paretoColonias', 'PARETO DE COLONIAS', 'warning')}
            ${renderTarjeta('paretoCalles', 'PARETO DE CALLES', 'danger')}

            <div class="col-12 mb-4">
                <div class="card border-secondary">
                    <div class="card-header bg-secondary text-white">
                        <h4 class="card-title mb-0">
                            <i class="bi bi-calendar-range me-2"></i>Evolución Temporal
                        </h4>
                    </div>
                </div>
            </div>

            <div class="col-12 mb-4">
                <div class="card">
                    <div class="card-header bg-dark text-white">
                        <h5 class="card-title mb-0">
                            <i class="bi bi-graph-up me-2"></i>Evolución por Fecha de Ejecución
                        </h5>
                    </div>
                    <div class="card-body">
                        <div id="rangeSelector" style="height: 500px;"></div>
                    </div>
                </div>
            </div>
        </div>

        <div class="row mt-3">
            <div class="col-12">
                <div class="alert alert-secondary">
                    <small>
                        <i class="bi bi-info-circle me-1"></i>
                        Total de registros: <strong>${totalRegistros}</strong> | 
                        Período analizado: <strong>${totalDias} días</strong>
                    </small>
                </div>
            </div>
        </div>
    `;
}

function renderTarjeta(id, titulo, color) {
    return `
        <div class="col-md-6 mb-4">
            <div class="card">
                <div class="card-header bg-${color} text-white">
                    <h5 class="card-title mb-0">
                        <i class="bi bi-bar-chart-steps me-2"></i>${titulo}
                    </h5>
                </div>
                <div class="card-body p-0">
                    <div class="chart-container" style="width: 100%; height: 400px; overflow-x: auto;">
                        <div id="${id}" style="min-width: 800px; height: 100%;"></div>
                    </div>
                </div>
            </div>
        </div>`;
}

/* ============================
   PARETO GENERICO (reutilizable)
   ============================ */
function generarParetoGenerico(contenedorId, titulo, datosPareto) {
    // datosPareto: [{name,y,porcentaje,porcentajeAcumulado}, ...]
    try {
        const cont = document.getElementById(contenedorId);
        if (!cont) return;
        const minWidth = Math.max(datosPareto.length * 60, 800);
        cont.style.minWidth = minWidth + 'px';

        Highcharts.chart(contenedorId, {
            chart: { type: 'column', backgroundColor: '#FFFFFF', width: minWidth, height: 380 },
            title: { text: titulo, style: { fontSize: '16px', fontWeight: 'bold', color: '#000' } },
            xAxis: {
                categories: datosPareto.map(d => d.name),
                labels: { rotation: -45, style: { color: '#000', fontSize: '10px' } },
                crosshair: true
            },
            yAxis: [
                { title: { text: 'Cantidad', style: { color: '#000' } }, labels: { style: { color: '#000' } } },
                { title: { text: 'Porcentaje Acumulado', style: { color: '#000' } }, labels: { format: '{value}%', style: { color: '#000' } }, opposite: true, max: 100 }
            ],
            tooltip: {
                shared: true,
                useHTML: true,
                backgroundColor: 'rgba(255,255,255,0.95)',
                formatter: function() {
                    let s = `<b>${this.x}</b><br/>`;
                    this.points.forEach(p => {
                        if (p.series.type === 'column') {
                            s += `<span style="color:${p.color}">●</span> ${p.series.name}: <b>${p.y}</b><br/>`;
                        } else {
                            s += `<span style="color:${p.color}">●</span> ${p.series.name}: <b>${p.y.toFixed(1)}%</b><br/>`;
                        }
                    });
                    return s;
                }
            },
            plotOptions: {
                column: {
                    pointPadding: 0.1,
                    groupPadding: 0.05,
                    borderWidth: 0,
                    dataLabels: {
                        enabled: true,
                        format: '{y}',
                        style: { fontSize: '10px', fontWeight: 'bold', color: '#000' },
                        y: -20
                    }
                },
                spline: {
                    marker: { enabled: true, radius: 4 }
                }
            },
            series: [
                {
                    name: 'Porcentaje Acumulado',
                    type: 'spline',
                    yAxis: 1,
                    data: datosPareto.map(d => d.porcentajeAcumulado),
                    color: '#E74C3C',
                    lineWidth: 3
                },
                {
                    name: 'Cantidad',
                    type: 'column',
                    data: datosPareto.map(d => d.y),
                    color: '#3498DB'
                }
            ],
            credits: { enabled: false }
        });
    } catch (err) {
        console.error('Error Pareto:', err);
        mostrarErrorGrafica(contenedorId, titulo);
    }
}

/* Backwards-compatible wrapper name used previously */
const generarPareto = generarParetoGenerico;

/* ============================
   RANGE SELECTOR (genérico)
   ============================ */
function generarRangeSelector(datos, contenedorId) {
    try {
        Highcharts.stockChart(contenedorId, {
            rangeSelector: {
                selected: 1,
                buttons: [
                    { type: 'day', count: 7, text: '7d' },
                    { type: 'month', count: 1, text: '1m' },
                    { type: 'month', count: 3, text: '3m' },
                    { type: 'ytd', text: 'YTD' },
                    { type: 'year', count: 1, text: '1y' },
                    { type: 'all', text: 'Todo' }
                ]
            },
            title: { text: 'Evolución de Reportes por Fecha de Ejecución', style: { color: '#000', fontWeight: 'bold' } },
            xAxis: { type: 'datetime' },
            yAxis: { title: { text: 'Número de Reportes', style: { color: '#000', fontWeight: 'bold' } }, labels: { style: { color: '#000' } } },
            tooltip: { valueDecimals: 0, backgroundColor: 'rgba(255,255,255,0.95)', style: { color: '#000' } },
            plotOptions: {
                series: {
                    dataLabels: {
                        enabled: true,
                        format: '{y}',
                        style: { fontSize: '10px', fontWeight: 'bold', color: '#000' },
                        y: -10
                    }
                }
            },
            series: [{
                name: 'Reportes',
                data: datos,
                type: 'areaspline',
                color: '#C1121F',
                dataGrouping: { enabled: true, groupPixelWidth: 20 }
            }],
            chart: { backgroundColor: '#FFFFFF' },
            credits: { enabled: false }
        });
    } catch (err) {
        console.error('Error RangeSelector:', err);
        mostrarErrorGrafica(contenedorId, 'Range Selector');
    }
}

/* ============================
   FUNCIONES AUXILIARES
   ============================ */
function calcularPareto(lista) {
    // lista: [{name,y},...]
    const total = lista.reduce((acc, cur) => acc + cur.y, 0) || 1; // evitar div0
    let acumulado = 0;
    return lista.map(item => {
        acumulado += item.y;
        return {
            name: item.name,
            y: item.y,
            porcentaje: (item.y / total) * 100,
            porcentajeAcumulado: (acumulado / total) * 100
        };
    });
}

/* ============================
   ERRORES / UI
   ============================ */
function mostrarErrorGrafica(id, titulo) {
    const cont = document.getElementById(id);
    if (!cont) return;
    cont.innerHTML = `
        <div class="alert alert-danger text-center m-3">
            <h6><i class="bi bi-exclamation-triangle me-2"></i>Error en ${titulo}</h6>
            <p>No se pudo generar la gráfica.</p>
        </div>`;
}
function mostrarError(msg) {
    const r = document.getElementById('resultados');
    if (!r) return;
    r.innerHTML = `
        <div class="alert alert-danger text-center">
            <h5><i class="bi bi-exclamation-triangle me-2"></i>Error</h5>
            <p>${msg}</p>
        </div>`;
}
