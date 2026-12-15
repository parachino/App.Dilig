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
    'vehiculo', 'horaInmov', 'inmoGrua', 'inmoPers', 'medidasPersonas',
    'der1', 'der2', 'der3', 'der4', 'der5', 'der6'
  ];

  // Identificador de cada campo en el formulario cuando no coincide con el nombre de la columna.
  const FORM_ID = {
    spJpt: 'spjpt', spExp: 'spexp', spDesde: 'spd', spHasta: 'sph',
    rjPlaza: 'rjplaza', rjEjecutoria: 'rjeje', rjDesde: 'rjd', rjHasta: 'rjh'
  };
  const formId = function (k) { return FORM_ID[k] || k; };
  const TEXT_KEYS = FIELDS.filter(function (k) {
    return ['id', 'guardado', 'tipoDoc', 'sexo', 'delitos'].indexOf(k) < 0 && !/^der\d$/.test(k);
  });

  const $ = function (id) { return document.getElementById(id); };
  const bridge = window.AndroidBridge || null;
  let currentId = null;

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
    ['pantallaInicio', 'pantallaMenu', 'pantallaRegistros', 'pantallaForm', 'salidaFin'].forEach(function (p) {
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
    rec.delitos = Array.prototype.slice.call(document.querySelectorAll('input[name=delito]:checked'))
      .map(function (c) { return c.value; }).join('|');
    for (let i = 1; i <= 6; i++) rec['der' + i] = $('der' + i).value;
    rec.calidad = 'denunciado';
    rec.id = currentId || '';
    rec.guardado = '';
    return rec;
  }

  function writeRecord(rec) {
    TEXT_KEYS.forEach(function (k) { $(formId(k)).value = rec[k] || ''; });
    $('provInstr').value = rec.provInstr || '';
    $('provPenal').value = rec.provPenal || '';
    $('spjpt').value = rec.spJpt || '';
    document.querySelectorAll('input[name=tipoDoc]').forEach(function (r) { r.checked = r.value === (rec.tipoDoc || 'DNI'); });
    document.querySelectorAll('input[name=sexo]').forEach(function (r) { r.checked = r.value === (rec.sexo || 'H'); });
    const delitos = (rec.delitos || '').split('|');
    document.querySelectorAll('input[name=delito]').forEach(function (c) { c.checked = delitos.indexOf(c.value) >= 0; });
    for (let i = 1; i <= 6; i++) $('der' + i).value = rec['der' + i] === 'SI' ? 'SI' : 'NO';
    refreshVisibility();
  }

  // Convierte el registro plano en los datos que usa el motor del Word.
  function toDocData(rec) {
    return Object.assign({}, rec, {
      delitos: rec.delitos ? rec.delitos.split('|').filter(Boolean) : [],
      sp: { jpt: rec.spJpt, exp: rec.spExp, desde: rec.spDesde, hasta: rec.spHasta },
      rj: { plaza: rec.rjPlaza, ejecutoria: rec.rjEjecutoria, desde: rec.rjDesde, hasta: rec.rjHasta },
      derechos: [rec.der1, rec.der2, rec.der3, rec.der4, rec.der5, rec.der6]
    });
  }

  function refreshVisibility() {
    const delitos = Array.prototype.slice.call(document.querySelectorAll('input[name=delito]:checked')).map(function (c) { return c.value; });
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

  async function generate() {
    const rec = readRecord();
    try {
      const template = base64ToBytes(window.TEMPLATE_B64);
      const env = { JSZip: window.JSZip, DOMParser: window.DOMParser, XMLSerializer: window.XMLSerializer };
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
      tipoDoc: 'DNI', sexo: 'H', calidad: 'denunciado', letrado: 'no', juzgado: 'Lugo', spJpt: '',
      provInstr: '', provPenal: '', der1: 'NO', der2: 'SI', der3: 'NO', der4: 'NO', der5: 'NO', der6: 'NO'
    };
  }

  // Abre el formulario en blanco (registro nuevo).
  function nuevoRegistro() {
    currentId = null;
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
    $('juzgado').value = 'Lugo';
    $('spjpt').value = '';
    $('provInstr').value = '';
    $('provPenal').value = '';
    $('out').classList.add('hidden');
    refreshVisibility();
  }

  function mostrarRegistros() {
    renderRecords();
    mostrar('pantallaRegistros');
  }

  // Llamado desde la app Android cuando el usuario elige un CSV.
  window.onCsvLoaded = function (text) { importCsvText(text); };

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
    $('btnDilig384').addEventListener('click', mostrarRegistros);
    $('btnVolverMenuR').addEventListener('click', function () { mostrar('pantallaMenu'); });
    $('btnVolverMenu').addEventListener('click', mostrarRegistros);
    mostrar('pantallaInicio');

    try {
      fillProvincias();
      renderDerechos();
      renderRecords();
      refreshVisibility();
      $('f').addEventListener('change', refreshVisibility);
      $('btnNuevo').addEventListener('click', nuevoRegistro);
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
    } catch (e) {
      mostrarError(e);
    }
  }

  window.addEventListener('error', function (ev) { mostrarError(ev.error || ev.message); });

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
})();
