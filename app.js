(function () {
  'use strict';

  // Claves de almacenamiento (en el teléfono).
  const STORAGE_KEY = 'diligencias.registros';   // formato anterior: solo se lee para migrarlo una vez
  const KEY_MIG = 'diligencias.migrado';
  const KEY_ATE = 'diligencias.atestados';       // atestados: datos generales + personas y vehículos ligados
  const KEY_INV = 'diligencias.investigados';    // personas, por NIF/NIE
  const KEY_VEH = 'diligencias.vehiculos';       // vehículos, por matrícula
  const KEY_UNI = 'diligencias.unidad';

  const MIME_DOCX = 'application/vnd.openxmlformats-officedocument.wordprocessingml.document';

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

  // Campos del formulario de diligencias (el registro que genera el Word).
  const FIELDS = [
    'id', 'guardado', 'atestado', 'instructor', 'secretario', 'lugar', 'municipio', 'juzgado', 'juzgadoN',
    'provInstr', 'fechaHechos', 'horaHechos', 'horaLectura', 'horaEnterado', 'diaJRSD', 'horaJRSD',
    'nombre', 'sexo', 'tipoDoc', 'nif', 'fnac', 'lnac', 'padres', 'domicilio', 'telefono', 'correo',
    'calidad', 'letrado', 'letradoNombre', 'colegiado', 'delitos',
    'spJpt', 'spExp', 'spDesde', 'spHasta', 'provPenal', 'rjPlaza', 'rjEjecutoria', 'rjDesde', 'rjHasta',
    'matricula', 'vehTipo', 'vehMarca', 'vehModelo', 'vehColor', 'relacionVeh', 'titNombre', 'titNif', 'titDomicilio', 'titTelefono',
    'horaInmov', 'inmoGrua', 'inmoPers', 'medidasPersonas',
    'permClase', 'permJpt', 'permFecha', 'permValidez', 'permRestr', 'fechaPermisoCirc',
    'itvLugar', 'itvFecha', 'itvValidez', 'soaCompania', 'soaPoliza', 'soaDesde', 'soaHasta',
    'der1', 'der2', 'der3', 'der4', 'der5', 'der6', 'ant1', 'ant2', 'ant3', 'ant4', 'ant5', 'ant6'
  ];

  // Datos que pertenecen a cada entidad guardada.
  const ATE_FIELDS = ['atestado', 'instructor', 'secretario', 'fechaHechos', 'horaHechos', 'lugar', 'municipio', 'juzgado', 'juzgadoN', 'provInstr', 'diaJRSD', 'horaJRSD',
    'delitos', 'spJpt', 'spExp', 'spDesde', 'spHasta', 'provPenal', 'rjPlaza', 'rjEjecutoria', 'rjDesde', 'rjHasta'];
  const INV_FIELDS = ['nombre', 'sexo', 'tipoDoc', 'nif', 'fnac', 'lnac', 'padres', 'domicilio', 'telefono', 'correo',
    'permClase', 'permJpt', 'permFecha', 'permValidez', 'permRestr',
    'horaLectura', 'horaEnterado',
    'der1', 'der2', 'der3', 'der4', 'der5', 'der6', 'ant1', 'ant2', 'ant3', 'ant4', 'ant5', 'ant6'];
  const VEH_FIELDS = ['matricula', 'vehTipo', 'vehMarca', 'vehModelo', 'vehColor', 'fechaPermisoCirc',
    'itvLugar', 'itvFecha', 'itvValidez', 'soaCompania', 'soaPoliza', 'soaDesde', 'soaHasta',
    'horaInmov', 'inmoGrua', 'inmoPers', 'medidasPersonas'];
  const UNI_FIELDS = ['unidadDenominacion', 'unidadGrupo', 'unidadPostal', 'unidadPostal2', 'unidadTel', 'unidadTel2', 'unidadFax', 'unidadCorreo'];
  // Columnas del CSV de la biblioteca (atestados, personas, vehículos y unidad).
  const LIB_FIELDS = ['tipo'].concat(ATE_FIELDS, ['personas', 'vehiculos'], INV_FIELDS, VEH_FIELDS, UNI_FIELDS);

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
  let modoDoc = 'dilig384';

  let statusTimer = null;
  function status(msg, isError) {
    const el = $('status');
    el.textContent = msg;
    el.className = isError ? 'error' : '';
    el.style.display = msg ? 'block' : 'none';
    clearTimeout(statusTimer);
    if (msg) statusTimer = setTimeout(function () { el.style.display = 'none'; }, 5000);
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
    setTimeout(function () { mostrar('salidaFin'); }, 300);
  }

  // Muestra solo los campos de cada documento (carretera o atestado completo).
  function aplicarModo() {
    document.body.classList.toggle('modo-carretera', modoDoc !== 'completo');
    $('tituloForm').textContent = modoDoc === 'completo' ? 'Atestado 384 completo' : 'Dilig. 384 carretera';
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
    rec.titularMismo = $('titularMismo').value === 'NO' ? 'NO' : 'SI';
    return rec;
  }

  function writeRecord(rec) {
    TEXT_KEYS.forEach(function (k) { $(formId(k)).value = rec[k] || ''; });
    $('provInstr').value = rec.provInstr || '';
    $('provPenal').value = rec.provPenal || '';
    $('titularMismo').value = rec.titularMismo === 'NO' ? 'NO' : 'SI';
    $('spjpt').value = rec.spJpt || '';
    document.querySelectorAll('input[name=tipoDoc]').forEach(function (r) { r.checked = r.value === (rec.tipoDoc || 'DNI'); });
    document.querySelectorAll('input[name=sexo]').forEach(function (r) { r.checked = r.value === (rec.sexo || 'H'); });
    const delitos = (rec.delitos || '').split('|');
    document.querySelectorAll('input[name=delito]').forEach(function (c) { c.checked = delitos.indexOf(c.value) >= 0; });
    for (let i = 1; i <= 6; i++) $('der' + i).value = rec['der' + i] === 'SI' ? 'SI' : 'NO';
    refreshVisibility();
  }

  // Marca y modelo juntos: solo para el texto del Word de carretera.
  function etiquetaVeh(v) {
    return [v.vehMarca, v.vehModelo].filter(Boolean).join(' ');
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
    $('titBox').classList.toggle('hidden', $('titularMismo').value !== 'NO');
    $('spBox').classList.toggle('hidden', delitos.indexOf('P') < 0);
    $('rjBox').classList.toggle('hidden', delitos.indexOf('J') < 0);
  }

  // ---- Utilidades ----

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
  function boton(etiqueta, fn, cls) {
    const b = document.createElement('button');
    b.type = 'button';
    b.textContent = etiqueta;
    if (cls) b.className = cls;
    b.addEventListener('click', fn);
    return b;
  }
  function fechaDMA(iso) {
    const p = String(iso).split('-');
    return p.length === 3 ? p[2] + '/' + p[1] + '/' + p[0] : String(iso);
  }
  function nombreInv(inv, nif) {
    return (inv[nif] && inv[nif].nombre) ? inv[nif].nombre + ' · ' + nif : nif;
  }

  // ---- Atestados, personas y vehículos ----

  function ordenAtestados(ate) {
    return Object.keys(ate).map(function (k) { return ate[k]; }).sort(function (x, y) {
      const fx = x.fechaHechos || '', fy = y.fechaHechos || '';
      if (fx !== fy) return fx < fy ? 1 : -1;
      return x.atestado < y.atestado ? -1 : x.atestado > y.atestado ? 1 : 0;
    });
  }

  function etiquetaAtestado(a) {
    return a.atestado + ' · ' + (a.fechaHechos ? fechaDMA(a.fechaHechos) : 'sin fecha') + (a.horaHechos ? ' ' + a.horaHechos : '');
  }

  // Guarda el atestado, la persona y el vehículo del formulario (si los hay) y los liga al atestado.
  function guardarDatos(rec) {
    const num = String(rec.atestado || '').trim();
    if (!num) return false;
    const ate = leerLib(KEY_ATE, {});
    const a = ate[num] || { personas: [], vehiculos: [] };
    ATE_FIELDS.forEach(function (k) { a[k] = rec[k] || ''; });
    a.atestado = num;
    const nif = claveNif(rec.nif);
    if (nif) {
      const inv = leerLib(KEY_INV, {});
      const p = {};
      INV_FIELDS.forEach(function (k) { p[k] = rec[k] || ''; });
      p.nif = nif;
      inv[nif] = p;
      guardarLib(KEY_INV, inv);
      if (a.personas.indexOf(nif) < 0) a.personas.push(nif);
    }
    const mat = claveMatricula(rec.matricula);
    if (mat) {
      const veh = leerLib(KEY_VEH, {});
      const v = {};
      VEH_FIELDS.forEach(function (k) { v[k] = rec[k] || ''; });
      v.matricula = mat;
      veh[mat] = v;
      guardarLib(KEY_VEH, veh);
      if (a.vehiculos.indexOf(mat) < 0) a.vehiculos.push(mat);
    }
    ate[num] = a;
    return guardarLib(KEY_ATE, ate);
  }

  // Migra una sola vez los registros del formato anterior (no los borra).
  function migrarRegistros() {
    if (leerLib(KEY_MIG, false)) return;
    let list = [];
    try { list = JSON.parse(localStorage.getItem(STORAGE_KEY) || '[]'); } catch (e) { list = []; }
    list.forEach(function (r) {
      const rec = {};
      FIELDS.forEach(function (k) { rec[k] = r[k] || ''; });
      if (rec.atestado) guardarDatos(rec);
    });
    guardarLib(KEY_MIG, true);
  }

  // Desplegables del formulario: solo las personas y vehículos ligados al atestado escrito.
  function refrescarSelectoresForm() {
    const a = leerLib(KEY_ATE, {})[val('atestado')] || { personas: [], vehiculos: [] };
    const inv = leerLib(KEY_INV, {});
    const veh = leerLib(KEY_VEH, {});
    const selI = $('selInvestigado');
    selI.innerHTML = '';
    selI.appendChild(opcion('', a.personas.length ? '— Selecciona —' : '— Sin personas en este atestado —'));
    a.personas.slice().sort().forEach(function (nif) {
      if (inv[nif]) selI.appendChild(opcion(nif, (inv[nif].nombre || '(sin nombre)') + ' · ' + nif));
    });
    const selV = $('selVehiculo');
    selV.innerHTML = '';
    selV.appendChild(opcion('', a.vehiculos.length ? '— Selecciona —' : '— Sin vehículos en este atestado —'));
    a.vehiculos.slice().sort().forEach(function (mat) {
      if (veh[mat]) selV.appendChild(opcion(mat, mat + ' · ' + etiquetaVeh(veh[mat])));
    });
  }

  // Carga los datos de una persona o vehículo en el formulario (el resto de la diligencia no cambia).
  function cargarPersona(nif) {
    const dato = leerLib(KEY_INV, {})[nif];
    if (!dato) return status('No encuentro esa persona', true);
    const rec = readRecord();
    const defecto = blankRecord();
    INV_FIELDS.forEach(function (k) { rec[k] = dato[k] || defecto[k] || ''; });
    writeRecord(rec);
    status('Persona cargada');
  }

  function cargarVehiculo(mat) {
    const dato = leerLib(KEY_VEH, {})[mat];
    if (!dato) return status('No encuentro ese vehículo', true);
    const rec = readRecord();
    VEH_FIELDS.forEach(function (k) { rec[k] = dato[k] || ''; });
    writeRecord(rec);
    status('Vehículo cargado');
  }

  // Abre el formulario con los datos generales de un atestado guardado.
  function abrirAtestado(num) {
    const a = leerLib(KEY_ATE, {})[num];
    if (!a) return status('No encuentro ese atestado', true);
    const rec = blankRecord();
    ATE_FIELDS.forEach(function (k) { rec[k] = a[k] || ''; });
    writeRecord(rec);
    $('out').classList.add('hidden');
    refrescarSelectoresForm();
    mostrar('pantallaForm');
  }

  // Crea un atestado nuevo (vacío) y lo abre.
  function crearAtestado() {
    const num = val('nuevoAtestado');
    if (!num) return status('Escribe el número de atestado', true);
    const ate = leerLib(KEY_ATE, {});
    if (ate[num]) return status('Ese atestado ya existe: ábrelo de la lista', true);
    ate[num] = { atestado: num, personas: [], vehiculos: [] };
    if (!guardarLib(KEY_ATE, ate)) return;
    $('nuevoAtestado').value = '';
    refrescarRegistros();
    abrirAtestado(num);
  }

  function refrescarRegistros() {
    const ate = leerLib(KEY_ATE, {});
    const lista = ordenAtestados(ate);
    $('nAtestadosR').textContent = String(lista.length);
    const sel = $('selAtestado');
    sel.innerHTML = '';
    sel.appendChild(opcion('', lista.length ? '— Selecciona —' : '— No hay atestados —'));
    lista.forEach(function (a) { sel.appendChild(opcion(a.atestado, etiquetaAtestado(a))); });
  }

  // ---- Generación del Word ----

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
      const env = { JSZip: window.JSZip, DOMParser: window.DOMParser, XMLSerializer: window.XMLSerializer };
      if (modoDoc === 'completo') {
        const data = Object.assign({}, leerLib(KEY_UNI, {}), toDocData(rec));
        const result = await window.DiligenciasFill.buildCompleto(env, base64ToBytes(window.TEMPLATE_COMPLETO_B64),
          base64ToBytes(window.TEMPLATE_B64), data);
        saveFile(result.bytes, 'Dilig384_COMPLETO_' + safeName(rec.atestado) + '_' + safeName(rec.nif) + '.docx', MIME_DOCX);
      } else {
        const result = await window.DiligenciasFill.buildDocx(env, base64ToBytes(window.TEMPLATE_B64), toDocData(rec));
        $('imboxTxt').value = result.imbox;
        $('sigoTxt').value = result.sigo;
        $('out').classList.remove('hidden');
        saveFile(result.bytes, 'Diligencias_' + safeName(rec.atestado) + '.docx', MIME_DOCX);
      }
      // Al generar el Word se guardan también el atestado, la persona y el vehículo.
      if (!guardarDatos(rec)) return status('Word generado, pero no se pudieron guardar los datos del atestado', true);
      refrescarRegistros();
      refrescarSelectoresForm();
      status('Word generado. Atestado, persona y vehículo guardados');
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

  function clearForm() {
    if (!confirm('¿Limpiar el formulario? Los datos guardados no se borran.')) return;
    writeRecord(blankRecord());
    document.querySelectorAll('#f input, #f textarea').forEach(function (el) {
      if (el.type === 'radio' || el.type === 'checkbox' || el.type === 'hidden') return;
      el.value = '';
    });
    $('out').classList.add('hidden');
    refrescarSelectoresForm();
    refreshVisibility();
  }

  // ---- Pantallas de atestados y de datos guardados ----

  function mostrarRegistros() {
    aplicarModo();
    refrescarRegistros();
    mostrar('pantallaRegistros');
  }

  function volverDesdeFormulario() {
    mostrarRegistros();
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

  function renderDatos() {
    const ate = leerLib(KEY_ATE, {});
    const inv = leerLib(KEY_INV, {});
    const veh = leerLib(KEY_VEH, {});
    const lista = ordenAtestados(ate);
    const niv = Object.keys(inv).sort();
    const nvh = Object.keys(veh).sort();
    $('nAtestados').textContent = String(lista.length);
    $('nInvestigados').textContent = String(niv.length);
    $('nVehiculos').textContent = String(nvh.length);

    const lA = $('listaAtestados');
    lA.innerHTML = '';
    if (!lista.length) lA.appendChild(texto('No hay atestados guardados.', 'hint'));
    lista.forEach(function (a) {
      const box = document.createElement('div');
      box.className = 'item';
      box.appendChild(texto(etiquetaAtestado(a), 'titulo'));
      box.appendChild(texto([a.lugar, a.municipio].filter(Boolean).join(', ') || 'Sin lugar', 'hint'));
      box.appendChild(texto('Partido judicial: ' + (a.juzgado || '—') + ' · Provincia: ' + (a.provInstr || '—'), 'hint'));
      box.appendChild(texto('Personas: ' + (a.personas.length ? a.personas.map(function (n) { return nombreInv(inv, n); }).join(', ') : 'ninguna'), 'hint'));
      box.appendChild(texto('Vehículos: ' + (a.vehiculos.length ? a.vehiculos.join(', ') : 'ninguno'), 'hint'));
      box.appendChild(boton('Borrar atestado', function () {
        if (!confirm('¿Borrar este atestado? Las personas y vehículos se conservan.')) return;
        const a2 = leerLib(KEY_ATE, {});
        delete a2[a.atestado];
        guardarLib(KEY_ATE, a2);
        refrescarRegistros();
        renderDatos();
      }, 'secondary'));
      lA.appendChild(box);
    });

    const lI = $('listaInvestigados');
    lI.innerHTML = '';
    if (!niv.length) lI.appendChild(texto('No hay personas guardadas.', 'hint'));
    niv.forEach(function (nif) {
      const box = document.createElement('div');
      box.className = 'item';
      box.appendChild(texto((inv[nif].nombre || '(sin nombre)') + ' · ' + nif, 'titulo'));
      const ates = lista.filter(function (a) { return a.personas.indexOf(nif) >= 0; }).map(function (a) { return a.atestado; });
      box.appendChild(texto('Atestados: ' + (ates.length ? ates.join(', ') : 'ninguno'), 'hint'));
      box.appendChild(boton('Borrar persona', function () {
        if (!confirm('¿Borrar esta persona de la biblioteca y de sus atestados?')) return;
        const i2 = leerLib(KEY_INV, {});
        delete i2[nif];
        guardarLib(KEY_INV, i2);
        const a2 = leerLib(KEY_ATE, {});
        Object.keys(a2).forEach(function (k) { a2[k].personas = a2[k].personas.filter(function (n) { return n !== nif; }); });
        guardarLib(KEY_ATE, a2);
        renderDatos();
      }, 'secondary'));
      lI.appendChild(box);
    });

    const lV = $('listaVehiculos');
    lV.innerHTML = '';
    if (!nvh.length) lV.appendChild(texto('No hay vehículos guardados.', 'hint'));
    nvh.forEach(function (mat) {
      const box = document.createElement('div');
      box.className = 'item';
      box.appendChild(texto(mat + (etiquetaVeh(veh[mat]) ? ' · ' + etiquetaVeh(veh[mat]) : ''), 'titulo'));
      const ates = lista.filter(function (a) { return a.vehiculos.indexOf(mat) >= 0; }).map(function (a) { return a.atestado; });
      box.appendChild(texto('Atestados: ' + (ates.length ? ates.join(', ') : 'ninguno'), 'hint'));
      box.appendChild(boton('Borrar vehículo', function () {
        if (!confirm('¿Borrar este vehículo de la biblioteca y de sus atestados?')) return;
        const v2 = leerLib(KEY_VEH, {});
        delete v2[mat];
        guardarLib(KEY_VEH, v2);
        const a2 = leerLib(KEY_ATE, {});
        Object.keys(a2).forEach(function (k) { a2[k].vehiculos = a2[k].vehiculos.filter(function (m) { return m !== mat; }); });
        guardarLib(KEY_ATE, a2);
        renderDatos();
      }, 'secondary'));
      lV.appendChild(box);
    });
  }

  function mostrarDatos() {
    cargarUnidad();
    renderDatos();
    mostrar('pantallaDatos');
  }

  // ---- CSV de la biblioteca: atestados, personas, vehículos y unidad ----

  function csvCell(v) {
    const s = v == null ? '' : String(v);
    return /[;"\r\n]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s;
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

  function exportLibrary() {
    const ate = leerLib(KEY_ATE, {});
    const inv = leerLib(KEY_INV, {});
    const veh = leerLib(KEY_VEH, {});
    const uni = leerLib(KEY_UNI, null);
    const filas = [];
    ordenAtestados(ate).forEach(function (a) {
      const f = { tipo: 'ATESTADO', personas: a.personas.join('|'), vehiculos: a.vehiculos.join('|') };
      ATE_FIELDS.forEach(function (k) { f[k] = a[k] || ''; });
      filas.push(f);
    });
    Object.keys(inv).sort().forEach(function (nif) {
      const f = { tipo: 'PERSONA' };
      INV_FIELDS.forEach(function (k) { f[k] = inv[nif][k] || ''; });
      filas.push(f);
    });
    Object.keys(veh).sort().forEach(function (mat) {
      const f = { tipo: 'VEHICULO' };
      VEH_FIELDS.forEach(function (k) { f[k] = veh[mat][k] || ''; });
      filas.push(f);
    });
    if (uni) filas.push(Object.assign({ tipo: 'UNIDAD' }, uni));
    if (!filas.length) return status('No hay datos guardados', true);
    const lines = [LIB_FIELDS.join(';')];
    filas.forEach(function (f) { lines.push(LIB_FIELDS.map(function (k) { return csvCell(f[k]); }).join(';')); });
    const now = new Date();
    const pad = function (n) { return String(n).padStart(2, '0'); };
    const name = 'biblioteca_diligencias_' + now.getFullYear() + pad(now.getMonth() + 1) + pad(now.getDate()) +
      '_' + pad(now.getHours()) + pad(now.getMinutes()) + '.csv';
    saveFile(new TextEncoder().encode('﻿' + lines.join('\r\n') + '\r\n'), name, 'text/csv');
    status('Exportado: ' + filas.length + ' filas');
  }

  function importLibText(text) {
    const rows = parseCsv(text);
    if (rows.length < 2) return status('El CSV no tiene datos', true);
    const header = rows[0].map(function (h) { return h.trim(); });
    if (header.indexOf('tipo') < 0) return status('Ese CSV no es de la biblioteca (falta la columna tipo)', true);
    const ate = leerLib(KEY_ATE, {});
    const inv = leerLib(KEY_INV, {});
    const veh = leerLib(KEY_VEH, {});
    let na = 0, ni = 0, nv = 0, uniImp = false;
    rows.slice(1).forEach(function (cells) {
      const f = {};
      LIB_FIELDS.forEach(function (k) {
        const i = header.indexOf(k);
        f[k] = i >= 0 && cells[i] != null ? cells[i].trim() : '';
      });
      if (f.tipo === 'ATESTADO' && f.atestado) {
        const a = {};
        ATE_FIELDS.forEach(function (k) { a[k] = f[k]; });
        a.personas = f.personas ? f.personas.split('|').filter(Boolean).map(claveNif) : [];
        a.vehiculos = f.vehiculos ? f.vehiculos.split('|').filter(Boolean).map(claveMatricula) : [];
        ate[f.atestado] = a; na++;
      } else if ((f.tipo === 'PERSONA' || f.tipo === 'INVESTIGADO') && f.nif) {
        const nif = claveNif(f.nif);
        const d = {};
        INV_FIELDS.forEach(function (k) { d[k] = f[k] || ''; });
        d.nif = nif;
        inv[nif] = d; ni++;
      } else if (f.tipo === 'VEHICULO' && f.matricula) {
        const mat = claveMatricula(f.matricula);
        const d = {};
        VEH_FIELDS.forEach(function (k) { d[k] = f[k] || ''; });
        d.matricula = mat;
        veh[mat] = d; nv++;
      } else if (f.tipo === 'UNIDAD') {
        const uni = {};
        UNI_FIELDS.forEach(function (k) { uni[k] = f[k] || ''; });
        guardarLib(KEY_UNI, uni); uniImp = true;
      }
    });
    if (guardarLib(KEY_ATE, ate) && guardarLib(KEY_INV, inv) && guardarLib(KEY_VEH, veh)) {
      refrescarRegistros();
      refrescarSelectoresForm();
      renderDatos();
      cargarUnidad();
      if (uniImp) status('Datos de la unidad importados');
      status('Importados: ' + na + ' atestados, ' + ni + ' personas, ' + nv + ' vehículos');
    }
  }

  function elegirCsv() {
    if (bridge && bridge.pickCsv) { bridge.pickCsv(); return; }
    $('libFile').click();
  }

  // Llamado desde la app Android cuando el usuario elige un CSV.
  window.onCsvLoaded = function (text) { importLibText(text); };

  function mostrarError(e) {
    const box = $('errorBox');
    box.textContent = 'Error: ' + (e && e.message ? e.message : e);
    box.style.display = 'block';
    setTimeout(function () { box.style.display = 'none'; }, 5000);
  }

  function init() {
    // Primero la navegación: así los botones responden aunque falle algo más.
    $('btnIniciar').addEventListener('click', function () { mostrar('pantallaMenu'); });
    $('btnSalir').addEventListener('click', salir);
    $('btnVolverInicio').addEventListener('click', function () { mostrar('pantallaInicio'); });
    $('btnDilig384').addEventListener('click', function () { modoDoc = 'dilig384'; mostrarRegistros(); });
    $('btnDilig384C').addEventListener('click', function () { modoDoc = 'completo'; mostrarRegistros(); });
    $('btnVolverMenuR').addEventListener('click', function () { mostrar('pantallaMenu'); });
    $('btnAbrirAtestado').addEventListener('click', function () { if (val('selAtestado')) abrirAtestado(val('selAtestado')); });
    $('btnNuevoAtestado').addEventListener('click', crearAtestado);
    $('exportCsv').addEventListener('click', exportLibrary);
    $('importCsv').addEventListener('click', elegirCsv);
    $('btnVolverMenu').addEventListener('click', volverDesdeFormulario);
    $('btnDatos').addEventListener('click', mostrarDatos);
    $('btnVolverMenuD').addEventListener('click', function () { mostrar('pantallaMenu'); });
    $('btnExportLib').addEventListener('click', exportLibrary);
    $('btnImportLib').addEventListener('click', elegirCsv);
    $('btnGuardarUnidad').addEventListener('click', guardarUnidad);
    aplicarModo();
    mostrar('pantallaInicio');

    try {
      fillProvincias();
      renderDerechos();
      migrarRegistros();
      refreshVisibility();
      $('f').addEventListener('change', refreshVisibility);
      $('atestado').addEventListener('change', refrescarSelectoresForm);
      $('selInvestigado').addEventListener('change', function (ev) { if (ev.target.value) cargarPersona(ev.target.value); ev.target.value = ''; });
      $('selVehiculo').addEventListener('change', function (ev) { if (ev.target.value) cargarVehiculo(ev.target.value); ev.target.value = ''; });
      $('generate').addEventListener('click', generate);
      $('clear').addEventListener('click', clearForm);
      $('copyImbox').addEventListener('click', function () { copyText($('imboxTxt').value); });
      $('copySigo').addEventListener('click', function () { copyText($('sigoTxt').value); });
      $('csvFile').addEventListener('change', function (ev) {
        const file = ev.target.files && ev.target.files[0];
        if (!file) return;
        const reader = new FileReader();
        reader.onload = function () { importLibText(String(reader.result)); };
        reader.readAsText(file, 'UTF-8');
        ev.target.value = '';
      });
      $('libFile').addEventListener('change', function (ev) {
        const file = ev.target.files && ev.target.files[0];
        if (!file) return;
        const reader = new FileReader();
        reader.onload = function () { importLibText(String(reader.result)); };
        reader.readAsText(file, 'UTF-8');
        ev.target.value = '';
      });
      refrescarRegistros();
    } catch (e) {
      mostrarError(e);
    }
  }

  window.addEventListener('error', function (ev) { mostrarError(ev.error || ev.message); });

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
})();
