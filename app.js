(function () {
  'use strict';

  const STORAGE_KEY = 'diligencias.registros';

  const PROVINCIAS = [
    'Álava', 'Albacete', 'Alicante', 'Almería', 'Asturias', 'Ávila', 'Badajoz', 'Barcelona', 'Burgos', 'Cáceres',
    'Cádiz', 'Cantabria', 'Castellón', 'Ciudad Real', 'Córdoba', 'A Coruña', 'Cuenca', 'Girona', 'Granada',
    'Guadalajara', 'Gipuzkoa', 'Huelva', 'Huesca', 'Illes Balears', 'Jaén', 'León', 'Lleida', 'Lugo', 'Madrid',
    'Málaga', 'Murcia', 'Navarra', 'Ourense', 'Palencia', 'Las Palmas', 'Pontevedra', 'La Rioja', 'Salamanca',
    'Santa Cruz de Tenerife', 'Segovia', 'Sevilla', 'Soria', 'Tarragona', 'Teruel', 'Toledo', 'Valencia',
    'Valladolid', 'Bizkaia', 'Zamora', 'Zaragoza', 'Ceuta', 'Melilla'
  ];

  const DERECHOS = [
    'PRESTAR DECLARACIÓN',
    'RENUNCIA A LA ASISTENCIA LETRADA',
    'SER ASISTIDO POR EL LETRADO/A',
    'SER ASISTIDO POR EL LETRADO DE OFICIO',
    'ACCEDER A LOS ELEMENTOS ESENCIALES PARA IMPUGNAR LA LEGALIDAD DE LA INVESTIGACIÓN',
    'SER ASISTIDO POR UN INTÉRPRETE'
  ];

  // Columnas del CSV, en este orden. Cada registro es una fila.
  const FIELDS = [
    'id', 'guardado', 'atestado', 'instructor', 'secretario', 'lugar', 'municipio', 'juzgado', 'juzgadoN',
    'provInstr', 'fechaHechos', 'horaHechos', 'horaLectura', 'horaEnterado', 'diaJRSD', 'horaJRSD',
    'nombre', 'sexo', 'tipoDoc', 'nif', 'fnac', 'lnac', 'padres', 'domicilio', 'telefono', 'correo',
    'calidad', 'letrado', 'letradoNombre', 'colegiado', 'delitos',
    'spJpt', 'spExp', 'spDesde', 'spHasta', 'provPenal', 'rjPlaza', 'rjEjecutoria', 'rjDesde', 'rjHasta',
    'matricula', 'vehTipo', 'vehMarca', 'vehModelo', 'vehColor', 'relacionVeh', 'titNombre', 'titNif', 'titDomicilio', 'titTelefono',
    'horaInmov', 'inmoGrua', 'inmoPers', 'medidasPersonas', 'atInv', 'atVeh',
    'permClase', 'permJpt', 'permFecha', 'permValidez', 'permRestr', 'fechaPermisoCirc',
    'itvLugar', 'itvFecha', 'itvValidez', 'soaCompania', 'soaPoliza', 'soaDesde', 'soaHasta',
    'der1', 'der2', 'der3', 'der4', 'der5', 'der6', 'ant1', 'ant2', 'ant3', 'ant4', 'ant5', 'ant6'
  ];

  // Identificador de cada campo en el formulario cuando no coincide con el nombre de la columna.
  const FORM_ID = {
    spJpt: 'spjpt', spExp: 'spexp', spDesde: 'spd', spHasta: 'sph',
    rjPlaza: 'rjplaza', rjEjecutoria: 'rjeje', rjDesde: 'rjd', rjHasta: 'rjh'
  };
  const formId = function (k) { return FORM_ID[k] || k; };
  const TEXT_KEYS = FIELDS.filter(function (k) {
    return ['id', 'guardado', 'tipoDoc', 'sexo', 'delitos', 'atInv', 'atVeh'].indexOf(k) < 0 && !/^der\d$/.test(k);
  });

  const $ = function (id) { return document.getElementById(id); };
  const bridge = window.AndroidBridge || null;
  let currentId = null;
  let volverA = 'registros';

  function status(msg, isError) {
    const el = $('status');
    el.textContent = msg;
    el.className = isError ? 'error' : '';
    el.style.display = msg ? 'block' : 'none';
    if (msg && !isError) setTimeout(function () { el.style.display = 'none'; }, 4000);
  }

  function fillProvincias() {
    const sel = $('provInstr');
    sel.innerHTML = '';
    const vacia = document.createElement('option');
    vacia.value = ''; vacia.textContent = '— Selecciona —';
    sel.appendChild(vacia);
    const lista = $('listaProvincias');
    lista.innerHTML = '';
    PROVINCIAS.forEach(function (nombre) {
      const o = document.createElement('option');
      o.value = nombre; o.textContent = nombre;
      sel.appendChild(o);
      // Sección Penal: campo de texto con sugerencias de provincias (también admite texto libre)
      lista.appendChild(o.cloneNode(true));
    });
    sel.value = '';
    $('provPenal').value = '';
  }

  // ---- Navegación entre pantallas ----

  function mostrar(id) {
    ['pantallaInicio', 'pantallaMenu', 'pantallaRegistros', 'pantallaDatos', 'pantallaForm', 'salidaFin'].forEach(function (p) {
      $(p).classList.toggle('hidden', p !== id);
    });
    if (id === 'salidaFin') $('salidaFin').style.display = 'flex';
    else $('salidaFin').style.display = 'none';
    window.scrollTo(0, 0);
  }

  function salir() {
    if (bridge && bridge.exit) { bridge.exit(); return; }
    window.close();
    // Si el navegador no permite cerrar la pestaña, se muestra un aviso.
    setTimeout(function () { mostrar('salidaFin'); }, 300);
  }

  function renderDerechos() {
    const box = $('derechos');
    box.innerHTML = '';
    DERECHOS.forEach(function (label, i) {
      const wrap = document.createElement('label');
      wrap.textContent = label;
      const sel = document.createElement('select');
      sel.id = 'der' + (i + 1);
      sel.innerHTML = '<option value="NO">NO</option><option value="SI">SI</option>';
      // Predeterminado: renuncia a la asistencia letrada en SI; el resto en NO.
      sel.value = i === 1 ? 'SI' : 'NO';
      wrap.appendChild(sel);
      box.appendChild(wrap);
    });
  }

  function val(id) { return $(id).value.trim(); }

  // ---- Formulario <-> registro plano ----

  function readRecord() {
    const rec = {};
    TEXT_KEYS.forEach(function (k) { rec[k] = val(formId(k)); });
    const tipo = document.querySelector('input[name=tipoDoc]:checked');
    rec.tipoDoc = tipo ? tipo.value : 'DNI';
    const sexo = document.querySelector('input[name=sexo]:checked');
    rec.sexo = sexo ? sexo.value : 'H';
    const at = leerAtBoxes();
    rec.atInv = at.inv.join('|');
    rec.atVeh = at.veh.join('|');
    rec.delitos = Array.prototype.slice.call(document.querySelectorAll('input[name=delito]:checked'))
      .map(function (c) { return c.value; }).join('|');
    for (let i = 1; i <= 6; i++) rec['der' + i] = $('der' + i).value;
    rec.calidad = 'denunciado';
    rec.titularMismo = $('titularMismo').checked ? 'SI' : '';
    rec.id = currentId || '';
    rec.guardado = '';
    return rec;
  }

  function writeRecord(rec) {
    TEXT_KEYS.forEach(function (k) { $(formId(k)).value = rec[k] || ''; });
    $('provInstr').value = rec.provInstr || '';
    $('provPenal').value = rec.provPenal || '';
    $('titularMismo').checked = rec.titularMismo !== undefined ? rec.titularMismo === 'SI' : true;
    $('spjpt').value = rec.spJpt || '';
    document.querySelectorAll('input[name=tipoDoc]').forEach(function (r) { r.checked = r.value === (rec.tipoDoc || 'DNI'); });
    document.querySelectorAll('input[name=sexo]').forEach(function (r) { r.checked = r.value === (rec.sexo || 'H'); });
    renderAtBoxes({ inv: (rec.atInv || '').split('|').filter(Boolean), veh: (rec.atVeh || '').split('|').filter(Boolean) });
    const delitos = (rec.delitos || '').split('|');
    document.querySelectorAll('input[name=delito]').forEach(function (c) { c.checked = delitos.indexOf(c.value) >= 0; });
    for (let i = 1; i <= 6; i++) $('der' + i).value = rec['der' + i] === 'SI' ? 'SI' : 'NO';
    refreshVisibility();
  }

  // Convierte el registro plano en los datos que usa el motor del Word.
  function toDocData(rec) {
    return Object.assign({}, rec, {
      vehiculo: etiquetaVeh(rec),
      delitos: rec.delitos ? rec.delitos.split('|').filter(Boolean) : [],
      sp: { jpt: rec.spJpt, exp: rec.spExp, desde: rec.spDesde, hasta: rec.spHasta },
      rj: { plaza: rec.rjPlaza, ejecutoria: rec.rjEjecutoria, desde: rec.rjDesde, hasta: rec.rjHasta },
      derechos: [rec.der1, rec.der2, rec.der3, rec.der4, rec.der5, rec.der6]
    });
  }

  function refreshVisibility() {
    const delitos = Array.prototype.slice.call(document.querySelectorAll('input[name=delito]:checked')).map(function (c) { return c.value; });
    $('titBox').classList.toggle('hidden', $('titularMismo').checked);
    $('spBox').classList.toggle('hidden', delitos.indexOf('P') < 0);
    $('rjBox').classList.toggle('hidden', delitos.indexOf('J') < 0);
  }

  // ---- Registros guardados (localStorage del WebView, solo en este teléfono) ----

  function loadRecords() {
    try { return JSON.parse(localStorage.getItem(STORAGE_KEY) || '[]'); } catch (e) { return []; }
  }

  function saveRecords(list) {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(list));
    } catch (e) {
      status('No se pueden guardar registros en este navegador: ' + e.message, true);
      return;
    }
    renderRecords();
  }

  function newId() {
    return Date.now().toString(36) + '-' + Math.random().toString(36).slice(2, 8);
  }

  function nowIso() {
    const d = new Date();
    const pad = function (n) { return String(n).padStart(2, '0'); };
    return d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate()) + 'T' +
      pad(d.getHours()) + ':' + pad(d.getMinutes()) + ':' + pad(d.getSeconds());
  }

  function saveCurrent() {
    const rec = readRecord();
    if (!rec.atestado && !rec.nombre) { status('Escribe al menos el atestado o el nombre', true); return; }
    const list = loadRecords();
    if (!currentId) { currentId = newId(); rec.id = currentId; }
    rec.guardado = nowIso();
    const i = list.findIndex(function (r) { return r.id === currentId; });
    if (i >= 0) list[i] = rec; else list.push(rec);
    saveRecords(list);
    status('Registro guardado');
  }

  function renderRecords() {
    const list = loadRecords();
    if (!$('nRegistros')) return;
    $('nRegistros').textContent = String(list.length);
    const box = $('listaRegistros');
    box.innerHTML = '';
    list.slice().reverse().forEach(function (r) {
      const item = document.createElement('div');
      item.style.cssText = 'border-top:1px solid #ccc;padding:8px 0;';
      const text = document.createElement('div');
      text.textContent = (r.atestado || 'sin atestado') + ' · ' + (r.nombre || 'sin nombre') +
        ' · ' + (r.fechaHechos || '') + ' · guardado ' + (r.guardado || '').replace('T', ' ');
      text.style.fontSize = '14px';
      const row = document.createElement('div');
      row.className = 'row';
      row.style.marginTop = '6px';
      const load = document.createElement('button');
      load.type = 'button'; load.className = 'secondary'; load.textContent = 'Cargar';
      load.addEventListener('click', function () {
        currentId = r.id;
        writeRecord(r);
        setVolver('registros');
        mostrar('pantallaForm');
        status('Registro cargado');
      });
      const del = document.createElement('button');
      del.type = 'button'; del.className = 'secondary'; del.textContent = 'Borrar';
      del.addEventListener('click', function () {
        if (!confirm('¿Borrar este registro del teléfono? Hazlo solo si ya lo exportaste.')) return;
        saveRecords(loadRecords().filter(function (x) { return x.id !== r.id; }));
        if (currentId === r.id) currentId = null;
        status('Registro borrado');
      });
      row.appendChild(load);
      row.appendChild(del);
      item.appendChild(text);
      item.appendChild(row);
      box.appendChild(item);
    });
  }

  // ---- CSV ----

  function csvCell(v) {
    const s = v == null ? '' : String(v);
    return /[;"\r\n]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s;
  }

  function toCsv(list) {
    const lines = [FIELDS.join(';')];
    list.forEach(function (r) {
      lines.push(FIELDS.map(function (k) { return csvCell(r[k]); }).join(';'));
    });
    return '﻿' + lines.join('\r\n') + '\r\n';
  }

  function parseCsv(text) {
    text = text.replace(/^﻿/, '');
    const firstLine = text.split(/\r?\n/)[0] || '';
    const delim = firstLine.split(';').length >= firstLine.split(',').length ? ';' : ',';
    const rows = [];
    let row = [], field = '', quoted = false;
    for (let i = 0; i < text.length; i++) {
      const c = text.charAt(i);
      if (quoted) {
        if (c === '"') {
          if (text.charAt(i + 1) === '"') { field += '"'; i++; } else quoted = false;
        } else field += c;
      } else if (c === '"') {
        quoted = true;
      } else if (c === delim) {
        row.push(field); field = '';
      } else if (c === '\n' || c === '\r') {
        if (c === '\r' && text.charAt(i + 1) === '\n') i++;
        row.push(field); rows.push(row); row = []; field = '';
      } else {
        field += c;
      }
    }
    if (field !== '' || row.length) { row.push(field); rows.push(row); }
    return rows.filter(function (r) { return r.some(function (x) { return x.trim() !== ''; }); });
  }

  function importCsvText(text) {
    const rows = parseCsv(text);
    if (rows.length < 2) { status('El CSV no tiene registros', true); return; }
    const header = rows[0].map(function (h) { return h.trim(); });
    if (header.indexOf('atestado') < 0 || header.indexOf('nombre') < 0) {
      status('El CSV no tiene las columnas de diligencias', true);
      return;
    }
    const list = loadRecords();
    let added = 0, updated = 0;
    rows.slice(1).forEach(function (cells) {
      const rec = {};
      FIELDS.forEach(function (k) {
        const idx = header.indexOf(k);
        rec[k] = idx >= 0 && cells[idx] != null ? cells[idx] : '';
      });
      if (!rec.id) rec.id = newId();
      const i = list.findIndex(function (r) { return r.id === rec.id; });
      if (i >= 0) { list[i] = rec; updated++; } else { list.push(rec); added++; }
    });
    saveRecords(list);
    status('Importados: ' + added + ' nuevos, ' + updated + ' actualizados');
  }

  function toBase64(bytes) {
    let s = '';
    const chunk = 0x8000;
    for (let i = 0; i < bytes.length; i += chunk) s += String.fromCharCode.apply(null, bytes.subarray(i, i + chunk));
    return btoa(s);
  }

  function saveFile(bytes, filename, mime) {
    if (bridge && bridge.saveFile) { bridge.saveFile(toBase64(bytes), filename, mime); return; }
    const blob = new Blob([bytes], { type: mime });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url; a.download = filename;
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(function () { URL.revokeObjectURL(url); }, 2000);
  }

  function exportCsv() {
    const list = loadRecords();
    if (!list.length) { status('No hay registros guardados', true); return; }
    const now = new Date();
    const pad = function (n) { return String(n).padStart(2, '0'); };
    const name = 'registros_diligencias_' + now.getFullYear() + pad(now.getMonth() + 1) + pad(now.getDate()) +
      '_' + pad(now.getHours()) + pad(now.getMinutes()) + '.csv';
    saveFile(new TextEncoder().encode(toCsv(list)), name, 'text/csv');
    status('CSV exportado: ' + list.length + ' registros');
  }

  function importCsv() {
    csvDestino = 'registros';
    if (bridge && bridge.pickCsv) { bridge.pickCsv(); return; }
    $('csvFile').click();
  }

  // ---- Word ----

  function safeName(s) {
    return (s || 'sin_numero').replace(/[\\/:*?"<>|\s]+/g, '_');
  }

  function base64ToBytes(b64) {
    const bin = atob(b64);
    const out = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
    return out;
  }

  // Modo de la diligencia elegida en el menú: 'dilig384' o 'completo'.
  let modoDoc = 'dilig384';

  async function generate() {
    const rec = readRecord();
    try {
      const env = { JSZip: window.JSZip, DOMParser: window.DOMParser, XMLSerializer: window.XMLSerializer };
      if (modoDoc === 'completo') {
        const data = Object.assign({}, leerLib(KEY_UNI, {}), toDocData(rec));
        const result = await window.DiligenciasFill.buildCompleto(env, base64ToBytes(window.TEMPLATE_COMPLETO_B64),
          base64ToBytes(window.TEMPLATE_B64), data);
        saveFile(result.bytes, 'Dilig384_COMPLETO_' + safeName(rec.atestado) + '_' + safeName(rec.nif) + '.docx',
          'application/vnd.openxmlformats-officedocument.wordprocessingml.document');
        status('Documento COMPLETO generado');
        return;
      }
      const template = base64ToBytes(window.TEMPLATE_B64);
      const result = await window.DiligenciasFill.buildDocx(env, template, toDocData(rec));
      $('imboxTxt').value = result.imbox;
      $('sigoTxt').value = result.sigo;
      $('out').classList.remove('hidden');
      saveFile(result.bytes, 'Diligencias_' + safeName(rec.atestado) + '.docx',
        'application/vnd.openxmlformats-officedocument.wordprocessingml.document');
      status('Documento generado');
    } catch (e) {
      status(String(e.message || e), true);
    }
  }

  function copyText(text) {
    if (bridge && bridge.copyText) { bridge.copyText(text); status('Copiado'); return; }
    const ta = document.createElement('textarea');
    ta.value = text; document.body.appendChild(ta); ta.select();
    try { document.execCommand('copy'); status('Copiado'); } catch (e) { status('No se pudo copiar', true); }
    ta.remove();
  }

  function blankRecord() {
    return {
      tipoDoc: 'DNI', sexo: 'H', calidad: 'denunciado', letrado: 'no', juzgado: '', spJpt: '',
      provInstr: '', provPenal: '', titularMismo: 'SI', der1: 'NO', der2: 'SI', der3: 'NO', der4: 'NO', der5: 'NO', der6: 'NO',
      ant1: 'No comprobado.', ant2: 'No constan.', ant3: 'No constan.', ant4: 'No constan.', ant5: 'No constan.', ant6: 'No constan datos en vigor en las bases de datos de Policía Nacional, Mossos d’escuadra, Ertzaintza y Policía Foral de Navarra.'
    };
  }

  // Abre el formulario en blanco (registro nuevo).
  function nuevoRegistro() {
    currentId = null;
    setVolver('registros');
    writeRecord(blankRecord());
    $('out').classList.add('hidden');
    mostrar('pantallaForm');
  }

  function clearForm() {
    if (!confirm('¿Limpiar el formulario? Los registros guardados no se borran.')) return;
    currentId = null;
    writeRecord(blankRecord());
    document.querySelectorAll('#f input, #f select, #f textarea').forEach(function (el) {
      if (el.type === 'radio' || el.type === 'checkbox' || el.type === 'hidden') return;
      if (el.tagName === 'SELECT') return;
      el.value = '';
    });
    $('juzgado').value = '';
    $('spjpt').value = '';
    $('provInstr').value = '';
    $('provPenal').value = '';
    $('out').classList.add('hidden');
    refreshVisibility();
  }

  // Muestra solo los campos de cada documento: carretera o COMPLETO.
  function aplicarModo() {
    document.body.classList.toggle('modo-carretera', modoDoc !== 'completo');
  }

  function mostrarRegistros() {
    aplicarModo();
    renderRecords();
    mostrar('pantallaRegistros');
  }


  // ---- Biblioteca de investigados y vehículos (independientes y enlazables) ----
  // Investigado: identificado por su NIF. Vehículo: identificado por su matrícula.
  // Vínculo: relación varios a varios entre ambos.
  const KEY_INV = 'diligencias.investigados';
  const KEY_VEH = 'diligencias.vehiculos';
  const KEY_VIN = 'diligencias.vinculos';
  const KEY_UNI = 'diligencias.unidad';
  const UNI_FIELDS = ['unidadDenominacion', 'unidadGrupo', 'unidadPostal', 'unidadPostal2', 'unidadTel', 'unidadTel2', 'unidadFax', 'unidadCorreo'];
  const INV_FIELDS = ['nombre', 'sexo', 'tipoDoc', 'nif', 'fnac', 'lnac', 'padres', 'domicilio', 'telefono', 'correo'];

  function leerLib(key, defecto) {
    try {
      const v = JSON.parse(localStorage.getItem(key) || 'null');
      return v === null ? defecto : v;
    } catch (e) { return defecto; }
  }
  function guardarLib(key, valor) {
    try { localStorage.setItem(key, JSON.stringify(valor)); return true; }
    catch (e) { status('No se pudo guardar en este dispositivo: ' + e.message, true); return false; }
  }
  function claveNif(s) { return String(s || '').trim().toUpperCase(); }
  function claveMatricula(s) { return String(s || '').trim().toUpperCase().replace(/\s+/g, ''); }
  function texto(t, cls) {
    const el = document.createElement('div');
    el.textContent = t;
    if (cls) el.className = cls;
    return el;
  }
  function opcion(valor, etiqueta) {
    const o = document.createElement('option');
    o.value = valor; o.textContent = etiqueta;
    return o;
  }

  function guardarInvestigado() {
    const rec = readRecord();
    const nif = claveNif(rec.nif);
    if (!nif) return status('Escribe el NIF o NIE del investigado para guardarlo', true);
    const inv = leerLib(KEY_INV, {});
    const esNuevo = !inv[nif];
    if (esNuevo && !rec.atestado) return status('Escribe el número de atestado: el investigado nuevo se guarda dentro de ese atestado', true);
    const dato = {};
    INV_FIELDS.forEach(function (k) { dato[k] = rec[k] || ''; });
    dato.nif = nif;
    inv[nif] = dato;
    if (!guardarLib(KEY_INV, inv)) return;
    if (rec.atestado) {
      const at = leerAtBoxes();
      if (at.inv.indexOf(nif) < 0) at.inv.push(nif);
      renderAtBoxes(at);
    }
    refrescarSelectores();
    status('Investigado guardado: ' + (dato.nombre || nif) + (rec.atestado ? ' (atestado ' + rec.atestado + ')' : ''));
  }

  function cargarInvestigado(nif) {
    const dato = leerLib(KEY_INV, {})[nif];
    if (!dato) return status('No encuentro ese investigado', true);
    const rec = readRecord();
    INV_FIELDS.forEach(function (k) { rec[k] = dato[k] || ''; });
    writeRecord(rec);
    status('Investigado cargado');
  }

  // Marca y modelo juntos solo para mostrarlos en listas.
  function etiquetaVeh(v) {
    return [v.vehMarca, v.vehModelo].filter(Boolean).join(' ');
  }
  // Datos del vehículo guardado (las versiones antiguas solo tenían "vehiculo" junto).
  function aplicarVehiculo(rec, dato) {
    rec.vehTipo = dato.vehTipo || '';
    rec.vehColor = dato.vehColor || '';
    rec.vehMarca = dato.vehMarca || dato.vehiculo || '';
    rec.vehModelo = dato.vehModelo || '';
  }

  function guardarVehiculo() {
    const rec = readRecord();
    const mat = claveMatricula(rec.matricula);
    if (!mat) return status('Escribe la matrícula para guardar el vehículo', true);
    const veh = leerLib(KEY_VEH, {});
    veh[mat] = { matricula: mat, vehiculo: etiquetaVeh(rec), vehTipo: rec.vehTipo || '', vehMarca: rec.vehMarca || '', vehModelo: rec.vehModelo || '', vehColor: rec.vehColor || '' };
    if (!guardarLib(KEY_VEH, veh)) return;
    if (rec.atestado) {
      const at = leerAtBoxes();
      if (at.veh.indexOf(mat) < 0) at.veh.push(mat);
      renderAtBoxes(at);
    }
    refrescarSelectores();
    status('Vehículo guardado: ' + mat);
  }

  function cargarVehiculo(mat) {
    const dato = leerLib(KEY_VEH, {})[mat];
    if (!dato) return status('No encuentro ese vehículo', true);
    const rec = readRecord();
    rec.matricula = dato.matricula;
    aplicarVehiculo(rec, dato);
    writeRecord(rec);
    status('Vehículo cargado');
  }

  // Investigados y vehículos que forman parte del atestado (casillas en el formulario).
  function leerMarcados(name) {
    return Array.prototype.slice.call(document.querySelectorAll('input[name=' + name + ']:checked'))
      .map(function (c) { return c.value; });
  }
  function leerAtBoxes() { return { inv: leerMarcados('atInv'), veh: leerMarcados('atVeh') }; }

  function renderAtBoxes(sel) {
    const box = $('atBox');
    if (!box) return;
    box.innerHTML = '';
    const inv = leerLib(KEY_INV, {});
    const veh = leerLib(KEY_VEH, {});
    const grupo = function (titulo, datos, name, marcados, etiqueta) {
      box.appendChild(texto(titulo, 'subtit'));
      const claves = Object.keys(datos).sort();
      if (!claves.length) box.appendChild(texto('No hay ninguno guardado en Datos guardados.', 'hint'));
      claves.forEach(function (k) {
        const lab = document.createElement('label');
        lab.className = 'check';
        const cb = document.createElement('input');
        cb.type = 'checkbox'; cb.name = name; cb.value = k;
        cb.checked = marcados.indexOf(k) >= 0;
        lab.appendChild(cb);
        lab.appendChild(document.createTextNode(' ' + etiqueta(k, datos[k])));
        box.appendChild(lab);
      });
    };
    grupo('Investigados del atestado', inv, 'atInv', sel.inv || [], function (k, d) {
      return (d.nombre || '(sin nombre)') + ' · ' + k;
    });
    grupo('Vehículos del atestado', veh, 'atVeh', sel.veh || [], function (k, d) {
      return k + (d.vehiculo ? ' · ' + d.vehiculo : '');
    });
  }

  // Desplegable de investigados: si el atestado tiene investigados marcados, solo muestra esos.
  // Desplegable de investigados: solo los que están marcados en este atestado.
  function refrescarSelectorInvestigados() {
    const inv = leerLib(KEY_INV, {});
    const marcados = leerAtBoxes().inv;
    const selI = $('selInvestigado');
    selI.innerHTML = '';
    selI.appendChild(opcion('', marcados.length ? '— Selecciona —' : '— Ninguno en este atestado —'));
    Object.keys(inv).filter(function (nif) {
      return marcados.indexOf(nif) >= 0;
    }).sort().forEach(function (nif) {
      selI.appendChild(opcion(nif, (inv[nif].nombre || '(sin nombre)') + ' · ' + nif));
    });
  }

  function refrescarSelectores() {
    renderAtBoxes(leerAtBoxes());
    refrescarSelectorInvestigados();
    const inv = leerLib(KEY_INV, {});
    const veh = leerLib(KEY_VEH, {});
    const selV = $('selVehiculo');
    selV.innerHTML = '';
    selV.appendChild(opcion('', '— Selecciona —'));
    Object.keys(veh).sort().forEach(function (m) {
      selV.appendChild(opcion(m, m + (veh[m].vehiculo ? ' · ' + veh[m].vehiculo : '')));
    });
  }

  function vinculos() { return leerLib(KEY_VIN, []); }
  function estaVinculado(nif, mat) {
    return vinculos().some(function (v) { return v.nif === nif && v.matricula === mat; });
  }
  function alternarVinculo(nif, mat, activo) {
    const lista = vinculos().filter(function (v) { return !(v.nif === nif && v.matricula === mat); });
    if (activo) lista.push({ nif: nif, matricula: mat });
    guardarLib(KEY_VIN, lista);
    renderDatos();
  }

  function boton(etiqueta, fn, cls) {
    const b = document.createElement('button');
    b.type = 'button';
    b.textContent = etiqueta;
    if (cls) b.className = cls;
    b.addEventListener('click', fn);
    return b;
  }

  function atestadosDeInvestigado(nif) {
    return loadRecords().filter(function (r) {
      return (r.atInv || '').split('|').indexOf(nif) >= 0;
    }).map(function (r) { return r.atestado || '(sin número)'; });
  }

  function renderDatos() {
    const inv = leerLib(KEY_INV, {});
    const veh = leerLib(KEY_VEH, {});
    const niv = Object.keys(inv).sort();
    const nvh = Object.keys(veh).sort();
    $('nInvestigados').textContent = niv.length;
    $('nVehiculos').textContent = nvh.length;

    const lI = $('listaInvestigados');
    lI.innerHTML = '';
    if (!niv.length) lI.appendChild(texto('No hay investigados guardados.', 'hint'));
    niv.forEach(function (nif) {
      const box = document.createElement('div');
      box.className = 'item';
      box.appendChild(texto((inv[nif].nombre || '(sin nombre)') + ' · ' + nif, 'titulo'));
      const ates = atestadosDeInvestigado(nif);
      box.appendChild(texto('Atestados: ' + (ates.length ? ates.join(', ') : 'ninguno'), 'hint'));
      box.appendChild(texto('Vehículos vinculados:', 'hint'));
      if (!nvh.length) box.appendChild(texto('Guarda primero algún vehículo.', 'hint'));
      nvh.forEach(function (m) {
        const lab = document.createElement('label');
        lab.className = 'check';
        const cb = document.createElement('input');
        cb.type = 'checkbox';
        cb.checked = estaVinculado(nif, m);
        cb.addEventListener('change', function () { alternarVinculo(nif, m, cb.checked); });
        lab.appendChild(cb);
        lab.appendChild(document.createTextNode(' ' + m + (veh[m].vehiculo ? ' · ' + veh[m].vehiculo : '')));
        box.appendChild(lab);
      });
      box.appendChild(boton('Editar investigado', function () { abrirEnFormulario('investigado', nif); }));
      box.appendChild(boton('Borrar investigado', function () {
        if (!confirm('¿Borrar este investigado y sus vínculos?')) return;
        const i2 = leerLib(KEY_INV, {});
        delete i2[nif];
        guardarLib(KEY_INV, i2);
        guardarLib(KEY_VIN, vinculos().filter(function (v) { return v.nif !== nif; }));
        refrescarSelectores();
        renderDatos();
      }, 'secondary'));
      lI.appendChild(box);
    });

    const lV = $('listaVehiculos');
    lV.innerHTML = '';
    if (!nvh.length) lV.appendChild(texto('No hay vehículos guardados.', 'hint'));
    nvh.forEach(function (m) {
      const box = document.createElement('div');
      box.className = 'item';
      box.appendChild(texto(m + (veh[m].vehiculo ? ' · ' + veh[m].vehiculo : ''), 'titulo'));
      const personas = vinculos().filter(function (v) { return v.matricula === m; })
        .map(function (v) { return (inv[v.nif] && inv[v.nif].nombre) || v.nif; });
      box.appendChild(texto(personas.length ? 'Investigados vinculados: ' + personas.join(', ') : 'Sin investigados vinculados (márcalo en la lista de investigados).', 'hint'));
      box.appendChild(boton('Editar vehículo', function () { abrirEnFormulario('vehiculo', m); }));
      box.appendChild(boton('Borrar vehículo', function () {
        if (!confirm('¿Borrar este vehículo y sus vínculos?')) return;
        const v2 = leerLib(KEY_VEH, {});
        delete v2[m];
        guardarLib(KEY_VEH, v2);
        guardarLib(KEY_VIN, vinculos().filter(function (v) { return v.matricula !== m; }));
        refrescarSelectores();
        renderDatos();
      }, 'secondary'));
      lV.appendChild(box);
    });
  }

  // Abre el formulario con los datos de un investigado o vehículo guardado (para editarlos).
  function abrirEnFormulario(tipo, clave) {
    currentId = null;
    const rec = blankRecord();
    if (tipo === 'investigado') {
      const dato = leerLib(KEY_INV, {})[clave];
      if (!dato) return status('No encuentro ese investigado', true);
      INV_FIELDS.forEach(function (k) { rec[k] = dato[k] || ''; });
    } else {
      const dato = leerLib(KEY_VEH, {})[clave];
      if (!dato) return status('No encuentro ese vehículo', true);
      rec.matricula = dato.matricula;
      aplicarVehiculo(rec, dato);
    }
    writeRecord(rec);
    setVolver('datos');
    mostrar('pantallaForm');
  }

  // Abre el formulario en blanco desde Datos guardados.
  function formularioEnBlancoDesdeDatos() {
    currentId = null;
    writeRecord(blankRecord());
    $('out').classList.add('hidden');
    setVolver('datos');
    mostrar('pantallaForm');
  }

  // Botón "← ..." del formulario: vuelve a donde se abrió.
  function setVolver(destino) {
    volverA = destino;
    $('btnVolverMenu').textContent = destino === 'datos' ? '← Datos guardados' : '← Registros';
  }
  function volverDesdeFormulario() {
    if (volverA === 'datos') mostrarDatos();
    else mostrarRegistros();
  }

  // Datos de la unidad: se escriben una vez y se reutilizan en todos los documentos.
  function cargarUnidad() {
    const uni = leerLib(KEY_UNI, {});
    UNI_FIELDS.forEach(function (k) { $(k).value = uni[k] || ''; });
  }
  function guardarUnidad() {
    const uni = {};
    UNI_FIELDS.forEach(function (k) { uni[k] = $(k).value.trim(); });
    if (!guardarLib(KEY_UNI, uni)) return;
    status('Datos de la unidad guardados');
  }

  function mostrarDatos() {
    cargarUnidad();
    refrescarSelectores();
    renderDatos();
    mostrar('pantallaDatos');
  }


  // ---- Exportar e importar la biblioteca (investigados, vehículos y vínculos) en un CSV ----
  const LIB_FIELDS = ['tipo', 'nif', 'matricula', 'nombre', 'sexo', 'tipoDoc', 'fnac', 'lnac', 'padres', 'domicilio', 'telefono', 'correo', 'unidadDenominacion', 'unidadGrupo', 'unidadPostal', 'unidadPostal2', 'unidadTel', 'unidadTel2', 'unidadFax', 'unidadCorreo'];

  function exportLibrary() {
    const inv = leerLib(KEY_INV, {});
    const veh = leerLib(KEY_VEH, {});
    const filas = [];
    Object.keys(inv).sort().forEach(function (nif) {
      const f = { tipo: 'INVESTIGADO' };
      INV_FIELDS.forEach(function (k) { f[k] = inv[nif][k] || ''; });
      f.nif = nif;
      filas.push(f);
    });
    Object.keys(veh).sort().forEach(function (m) {
      filas.push({ tipo: 'VEHICULO', matricula: m, vehiculo: veh[m].vehiculo || '' });
    });
    vinculos().forEach(function (v) { filas.push({ tipo: 'VINCULO', nif: v.nif, matricula: v.matricula }); });
    const uni = leerLib(KEY_UNI, null);
    if (uni) filas.push(Object.assign({ tipo: 'UNIDAD' }, uni));
    if (!filas.length) return status('No hay datos guardados', true);
    const lines = [LIB_FIELDS.join(';')];
    filas.forEach(function (f) { lines.push(LIB_FIELDS.map(function (k) { return csvCell(f[k]); }).join(';')); });
    const now = new Date();
    const pad = function (n) { return String(n).padStart(2, '0'); };
    const name = 'biblioteca_diligencias_' + now.getFullYear() + pad(now.getMonth() + 1) + pad(now.getDate()) +
      '_' + pad(now.getHours()) + pad(now.getMinutes()) + '.csv';
    saveFile(new TextEncoder().encode('﻿' + lines.join('\r\n') + '\r\n'), name, 'text/csv');
    status('Biblioteca exportada: ' + filas.length + ' filas');
  }

  function importLibText(text) {
    const rows = parseCsv(text);
    if (rows.length < 2) return status('El CSV no tiene datos', true);
    const header = rows[0].map(function (h) { return h.trim(); });
    if (header.indexOf('tipo') < 0) return status('Ese CSV no es de la biblioteca (falta la columna tipo)', true);
    const inv = leerLib(KEY_INV, {});
    const veh = leerLib(KEY_VEH, {});
    const vin = vinculos();
    let ni = 0, nv = 0, nl = 0;
    rows.slice(1).forEach(function (cells) {
      const f = {};
      LIB_FIELDS.forEach(function (k) {
        const i = header.indexOf(k);
        f[k] = i >= 0 && cells[i] != null ? cells[i].trim() : '';
      });
      if (f.tipo === 'INVESTIGADO' && f.nif) {
        const nif = claveNif(f.nif);
        const d = {};
        INV_FIELDS.forEach(function (k) { d[k] = f[k] || ''; });
        d.nif = nif;
        inv[nif] = d; ni++;
      } else if (f.tipo === 'VEHICULO' && f.matricula) {
        const m = claveMatricula(f.matricula);
        veh[m] = { matricula: m, vehiculo: f.vehiculo || '' }; nv++;
      } else if (f.tipo === 'VINCULO' && f.nif && f.matricula) {
        const nif = claveNif(f.nif), m = claveMatricula(f.matricula);
        if (!vin.some(function (v) { return v.nif === nif && v.matricula === m; })) { vin.push({ nif: nif, matricula: m }); nl++; }
      }
    });
    let uniImp = false;
    rows.slice(1).forEach(function (cells) {
      const i = header.indexOf('tipo');
      if (cells[i] && cells[i].trim() === 'UNIDAD') {
        const uni = {};
        UNI_FIELDS.forEach(function (k) {
          const j = header.indexOf(k);
          uni[k] = j >= 0 && cells[j] != null ? cells[j].trim() : '';
        });
        guardarLib(KEY_UNI, uni); uniImp = true;
      }
    });
    if (guardarLib(KEY_INV, inv) && guardarLib(KEY_VEH, veh) && guardarLib(KEY_VIN, vin)) {
      refrescarSelectores();
      renderDatos();
      cargarUnidad();
      if (uniImp) status('Datos de la unidad importados');
      status('Importados: ' + ni + ' investigados, ' + nv + ' vehículos, ' + nl + ' vínculos');
    }
  }

  let csvDestino = 'registros';
  function importarBiblioteca() {
    csvDestino = 'biblioteca';
    if (bridge && bridge.pickCsv) { bridge.pickCsv(); return; }
    $('libFile').click();
  }

  // Llamado desde la app Android cuando el usuario elige un CSV.
  window.onCsvLoaded = function (text) { if (csvDestino === 'biblioteca') importLibText(text); else importCsvText(text); };

  function mostrarError(e) {
    const box = $('errorBox');
    box.textContent = 'Error: ' + (e && e.message ? e.message : e);
    box.style.display = 'block';
  }

  function init() {
    // Primero la navegación: así los botones responden aunque falle algo más.
    $('btnIniciar').addEventListener('click', function () { mostrar('pantallaMenu'); });
    $('btnSalir').addEventListener('click', salir);
    $('btnVolverInicio').addEventListener('click', function () { mostrar('pantallaInicio'); });
    $('btnDilig384').addEventListener('click', function () { modoDoc = 'dilig384'; mostrarRegistros(); });
    $('btnDilig384C').addEventListener('click', function () { modoDoc = 'completo'; mostrarRegistros(); });
    aplicarModo();
    $('btnVolverMenuR').addEventListener('click', function () { mostrar('pantallaMenu'); });
    $('btnVolverMenu').addEventListener('click', volverDesdeFormulario);
    $('btnExportLib').addEventListener('click', exportLibrary);
    $('btnImportLib').addEventListener('click', importarBiblioteca);
    $('btnNuevoForm').addEventListener('click', formularioEnBlancoDesdeDatos);
    $('btnGuardarUnidad').addEventListener('click', guardarUnidad);
    $('titularMismo').addEventListener('change', refreshVisibility);
    $('btnDatos').addEventListener('click', mostrarDatos);
    $('btnVolverMenuD').addEventListener('click', function () { mostrar('pantallaMenu'); });
    mostrar('pantallaInicio');

    try {
      fillProvincias();
      renderDerechos();
      renderRecords();
      refreshVisibility();
      $('f').addEventListener('change', refreshVisibility);
      $('btnNuevo').addEventListener('click', nuevoRegistro);
      $('btnGuardarInv').addEventListener('click', guardarInvestigado);
      $('btnGuardarVeh').addEventListener('click', guardarVehiculo);
      $('selInvestigado').addEventListener('change', function (ev) { if (ev.target.value) cargarInvestigado(ev.target.value); ev.target.value = ''; });
      $('selVehiculo').addEventListener('change', function (ev) { if (ev.target.value) cargarVehiculo(ev.target.value); ev.target.value = ''; });
      refrescarSelectores();
      $('generate').addEventListener('click', generate);
      $('save').addEventListener('click', saveCurrent);
      $('clear').addEventListener('click', clearForm);
      $('exportCsv').addEventListener('click', exportCsv);
      $('importCsv').addEventListener('click', importCsv);
      $('csvFile').addEventListener('change', function (ev) {
        const file = ev.target.files && ev.target.files[0];
        if (!file) return;
        const reader = new FileReader();
        reader.onload = function () { importCsvText(String(reader.result)); };
        reader.readAsText(file, 'UTF-8');
        ev.target.value = '';
      });
      $('copyImbox').addEventListener('click', function () { copyText($('imboxTxt').value); });
      $('copySigo').addEventListener('click', function () { copyText($('sigoTxt').value); });
      $('atBox').addEventListener('change', refrescarSelectorInvestigados);
      $('libFile').addEventListener('change', function (ev) {
        const file = ev.target.files && ev.target.files[0];
        if (!file) return;
        const reader = new FileReader();
        reader.onload = function () { importLibText(String(reader.result)); };
        reader.readAsText(file, 'UTF-8');
        ev.target.value = '';
      });
    } catch (e) {
      mostrarError(e);
    }
  }

  window.addEventListener('error', function (ev) { mostrarError(ev.error || ev.message); });

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
})();
