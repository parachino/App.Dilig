/*
 * Motor de relleno de diligencias (.docx).
 * Funciona en el navegador (window.DiligenciasFill) y en Node (module.exports).
 * Trabaja directamente sobre el XML de la plantilla, así que conserva el formato,
 * los sellos y las cabeceras/pies originales.
 */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.DiligenciasFill = factory();
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  const W_NS = 'http://schemas.openxmlformats.org/wordprocessingml/2006/main';
  const XML_NS = 'http://www.w3.org/XML/1998/namespace';
  const BOX_ON = '☒';   // ☒
  const BOX_OFF = '☐';  // ☐
  const DOTS = /^\s*…+/; // líneas de puntos "……" sobrantes

  // Delitos del art. 384 CP. Cada uno tiene su bloque de texto en la plantilla.
  const DELITOS = {
    P: {
      label: 'Sin puntos',
      phrase: 'con pérdida de vigencia del permiso o licencia por pérdida total de puntos',
      s3: 'Ha perdido vigencia', s4: 'Con pérdida de vigencia del permiso', s5: 'Consta pérdida de vigencia',
      sigo: 'H011829'
    },
    J: {
      label: 'Retirada Judicial',
      phrase: 'tras haber sido privado cautelar o definitivamente del permiso o licencia por decisión judicial',
      s3: 'Ha sido privado', s4: 'Tras haber sido privado', s5: 'Consta haber sido privado',
      sigo: 'H011830'
    },
    N: {
      label: 'Sin permiso/licencia',
      phrase: 'sin haber obtenido nunca permiso o licencia de conducción',
      s3: 'No consta que haya obtenido nunca permiso', s4: 'Sin haber obtenido nunca',
      s5: 'No consta que haya obtenido nunca autorización',
      sigo: 'H011832'
    }
  };

  // Las diligencias van en negro: se quita el verde de las etiquetas y se oscurecen los textos grises.
  function blackenXml(xml) {
    return xml
      .replace(/w:fill="a8d08d"/g, 'w:fill="FFFFFF"')
      .replace(/<w:color w:val="(333333|666666|a6a6a6)"/g, '<w:color w:val="000000"');
  }

  function tnodes(el, name) {
    return Array.prototype.slice.call(el.getElementsByTagNameNS(W_NS, name));
  }

  function paraText(p) {
    return tnodes(p, 't').map(function (t) { return t.textContent; }).join('');
  }

  // Aplica ediciones {start, end, text} sobre el texto concatenado del párrafo,
  // respetando los nodos w:t originales (formato de cada run).
  function editParagraph(p, edits) {
    if (!edits.length) return;
    const sorted = edits.slice().sort(function (a, b) { return a.start - b.start; });
    let offset = 0;
    tnodes(p, 't').forEach(function (t) {
      const old = t.textContent;
      let out = '';
      let changed = false;
      for (let k = 0; k < old.length; k++) {
        const g = offset + k;
        let hit = null;
        for (let i = 0; i < sorted.length; i++) {
          if (g >= sorted[i].start && g < sorted[i].end) { hit = sorted[i]; break; }
        }
        if (!hit) { out += old.charAt(k); continue; }
        changed = true;
        if (g === hit.start) out += hit.text;
      }
      if (changed) {
        t.textContent = out;
        t.setAttributeNS(XML_NS, 'xml:space', 'preserve');
      }
      offset += old.length;
    });
  }

  // Subraya todos los runs del párrafo (respetando el orden de los elementos de w:rPr).
  const RPR_AFTER_U = ['effect', 'bdr', 'shd', 'fitText', 'vertAlign', 'rtl', 'cs', 'em', 'lang', 'eastAsianLayout', 'specVanish', 'oMath'];
  function underlineParagraph(p) {
    tnodes(p, 'r').forEach(function (r) {
      let rPr = tnodes(r, 'rPr')[0];
      if (!rPr) {
        rPr = r.ownerDocument.createElementNS(W_NS, 'w:rPr');
        r.insertBefore(rPr, r.firstChild);
      }
      if (tnodes(rPr, 'u')[0]) return;
      const u = r.ownerDocument.createElementNS(W_NS, 'w:u');
      u.setAttributeNS(W_NS, 'w:val', 'single');
      const after = Array.prototype.slice.call(rPr.childNodes).filter(function (c) {
        return c.nodeType === 1 && RPR_AFTER_U.indexOf(c.localName || c.nodeName.replace(/^w:/, '')) >= 0;
      })[0];
      if (after) rPr.insertBefore(u, after); else rPr.appendChild(u);
    });
  }

  // Casilla al inicio de una línea de opción: quita la viñeta y la sangría, y pone ☒ o ☐
  // en su propio tramo (fuente con ese carácter), separado del texto.
  function marcaCasilla(p, activa) {
    tnodes(p, 'numPr').forEach(function (n) { if (n.parentNode) n.parentNode.removeChild(n); });
    tnodes(p, 'ind').forEach(function (n) { if (n.parentNode) n.parentNode.removeChild(n); });
    const r = tnodes(p, 'r')[0];
    if (!r) throw new Error('Plantilla: línea de opción sin texto');
    const casillaRun = r.cloneNode(true);
    tnodes(casillaRun, 't').forEach(function (t) { t.parentNode.removeChild(t); });
    let rPr = tnodes(casillaRun, 'rPr')[0];
    if (!rPr) { rPr = p.ownerDocument.createElementNS(W_NS, 'w:rPr'); casillaRun.insertBefore(rPr, casillaRun.firstChild); }
    let rf = tnodes(rPr, 'rFonts')[0];
    if (!rf) { rf = p.ownerDocument.createElementNS(W_NS, 'w:rFonts'); rPr.insertBefore(rf, rPr.firstChild); }
    ['w:ascii', 'w:hAnsi', 'w:cs', 'w:eastAsia'].forEach(function (a) { rf.setAttributeNS(W_NS, a, 'Segoe UI Symbol'); });
    const t = p.ownerDocument.createElementNS(W_NS, 'w:t');
    t.setAttributeNS(XML_NS, 'xml:space', 'preserve');
    t.textContent = activa ? '☒' : '☐';
    casillaRun.appendChild(t);
    p.insertBefore(casillaRun, r);
    prependText(r, ' ');
  }

  // Añade un texto al principio del párrafo (conserva el formato del primer run).
  function prependText(p, s) {
    const ts = tnodes(p, 't');
    if (!ts.length) throw new Error('Plantilla: párrafo sin texto para añadir ' + s);
    ts[0].textContent = s + ts[0].textContent;
    ts[0].setAttributeNS(XML_NS, 'xml:space', 'preserve');
  }

  // Sustituye el texto completo del párrafo (conserva el primer run).
  function setParagraphText(p, text, refP) {
    const ts = tnodes(p, 't');
    if (!ts.length) {
      const doc = p.ownerDocument;
      const r = doc.createElementNS(W_NS, 'w:r');
      // Hereda el formato (tamaño, fuente) de una celda de valor de referencia.
      const refRpr = refP && tnodes(refP, 'rPr')[0];
      if (refRpr) r.appendChild(refRpr.cloneNode(true));
      const t = doc.createElementNS(W_NS, 'w:t');
      t.setAttributeNS(XML_NS, 'xml:space', 'preserve');
      t.textContent = text;
      r.appendChild(t);
      p.appendChild(r);
      return;
    }
    ts.forEach(function (t, i) {
      t.textContent = i === 0 ? text : '';
      t.setAttributeNS(XML_NS, 'xml:space', 'preserve');
    });
  }

  function replaceLiteral(p, from, to) {
    const text = paraText(p);
    const i = text.indexOf(from);
    if (i < 0) throw new Error('Texto no encontrado en la plantilla: ' + from);
    editParagraph(p, [{ start: i, end: i + from.length, text: to }]);
  }

  // Marca las casillas ☐/☒ del párrafo en orden de aparición.
  function setGlyphs(p, flags) {
    const text = paraText(p);
    const edits = [];
    let k = 0;
    for (let i = 0; i < text.length; i++) {
      const c = text.charAt(i);
      if (c === BOX_ON || c === BOX_OFF) {
        if (k >= flags.length) throw new Error('Más casillas que valores en: ' + text.slice(0, 50));
        edits.push({ start: i, end: i + 1, text: flags[k] ? BOX_ON : BOX_OFF });
        k++;
      }
    }
    if (k !== flags.length) throw new Error('Casillas esperadas ' + flags.length + ', encontradas ' + k + ' en: ' + text.slice(0, 50));
    editParagraph(p, edits);
  }

  function replaceAllLiteral(list, from, to) {
    let n = 0;
    list.forEach(function (p) {
      let guard = 0;
      while (paraText(p).indexOf(from) >= 0 && guard++ < 10) { replaceLiteral(p, from, to); n++; }
    });
    return n;
  }

  function fillMarkers(p, values) {
    const text = paraText(p);
    const re = /\{\{(\w+)\}\}/g;
    const edits = [];
    let m;
    while ((m = re.exec(text))) {
      if (Object.prototype.hasOwnProperty.call(values, m[1])) {
        edits.push({ start: m.index, end: m.index + m[0].length, text: values[m[1]] == null ? '' : String(values[m[1]]) });
      }
    }
    editParagraph(p, edits);
  }

  function fmtDate(iso) {
    if (!iso) return '';
    const parts = String(iso).split('-');
    if (parts.length !== 3) return String(iso);
    return parts[2] + '/' + parts[1] + '/' + parts[0];
  }

  function ageAt(isoBirth, isoRef) {
    if (!isoBirth || !isoRef) return '';
    const b = isoBirth.split('-').map(Number);
    const r = isoRef.split('-').map(Number);
    let age = r[0] - b[0];
    if (r[1] < b[1] || (r[1] === b[1] && r[2] < b[2])) age--;
    return age >= 0 ? String(age) : '';
  }

  function joinList(items) {
    if (items.length <= 1) return items.join('');
    return items.slice(0, -1).join(', ') + ' y ' + items[items.length - 1];
  }

  function validate(d) {
    const errors = [];
    const req = {
      atestado: 'Nº de atestado (Diligencias)', instructor: 'Instructor (TIP)', secretario: 'Secretario (TIP)',
      nombre: 'Nombre y apellidos', nif: 'NIF/NIE/documento', fechaHechos: 'Fecha de los hechos',
      horaHechos: 'Hora de los hechos', lugar: 'Lugar de los hechos', municipio: 'Término municipal',
      juzgadoN: 'Nº de plaza (Sección de Instrucción)', vehiculo: 'Vehículo'
    };
    Object.keys(req).forEach(function (k) {
      if (!d[k] || !String(d[k]).trim()) errors.push('Falta: ' + req[k]);
    });
    if (!d.delitos || !d.delitos.length) errors.push('Selecciona al menos un delito');
    if (d.delitos && d.delitos.indexOf('P') >= 0 && (!d.sp || !d.sp.jpt)) errors.push('Faltan datos SP: provincia de la JPT');
    if (d.delitos && d.delitos.indexOf('J') >= 0 && (!d.rj || !d.rj.plaza)) errors.push('Falta el nº de plaza de la Sección Penal (RJ)');
    return errors;
  }

  // Construye el .docx. d = datos del formulario. Devuelve {bytes, imbox, sigo}.
  async function buildDocx(env, templateBytes, d) {
    const JSZip = env.JSZip;
    const DOMParser = env.DOMParser;
    const XMLSerializer = env.XMLSerializer;
    const errors = validate(d);
    if (errors.length) throw new Error(errors.join('\n'));

    const zip = await JSZip.loadAsync(templateBytes);
    const docXml = blackenXml(await zip.file('word/document.xml').async('string'));
    const doc = new DOMParser().parseFromString(docXml, 'application/xml');
    const P = tnodes(doc.documentElement, 'p');
    const delitos = d.delitos.slice();
    const toRemove = [];

    function find(pred, label) {
      const hit = P.find(function (p) { return pred(paraText(p)); });
      if (!hit) throw new Error('Plantilla: no encuentro ' + label);
      return hit;
    }
    function findAll(pred) { return P.filter(function (p) { return pred(paraText(p)); }); }
    const startsWith = function (s) { return function (t) { return t.indexOf(s) === 0; }; };
    const includes = function (s) { return function (t) { return t.indexOf(s) >= 0; }; };

    // 1) Bloques de delito: se conservan solo los seleccionados (3º, 4º, 5º y SIGO).
    ['P', 'J', 'N'].forEach(function (key) {
      if (delitos.indexOf(key) >= 0) return;
      const def = DELITOS[key];
      [def.s3, def.s4, def.s5].forEach(function (prefix) {
        toRemove.push(find(startsWith(prefix), 'bloque ' + prefix));
      });
      toRemove.push(find(startsWith(def.sigo), 'código SIGO ' + def.sigo));
    });
    // Líneas de puntos sobrantes.
    findAll(function (t) { return DOTS.test(t); }).forEach(function (p) { toRemove.push(p); });

    // Opciones del 3º, 4º y 5º: cada opción seleccionada lleva un guion delante.
    delitos.forEach(function (k) {
      [DELITOS[k].s3, DELITOS[k].s4, DELITOS[k].s5].forEach(function (prefix) {
        prependText(find(startsWith(prefix), 'opción ' + prefix), '- ');
      });
    });

    // Resumen SIGO con las etiquetas de los delitos seleccionados.
    const resumenP = find(includes('Sin puntos - Retirada Judicial - Sin permiso/licencia'), 'resumen SIGO');
    replaceLiteral(resumenP, 'Sin puntos - Retirada Judicial - Sin permiso/licencia',
      delitos.map(function (k) { return DELITOS[k].label; }).join(' - '));

    // Sellos GIAT: se retiran las imágenes de sello (descripción "SELLO - GIAT azul").
    const WP_NS = 'http://schemas.openxmlformats.org/drawingml/2006/wordprocessingDrawing';
    Array.from(doc.getElementsByTagNameNS(WP_NS, 'docPr'))
      .filter(function (el) { return /SELLO/i.test(el.getAttribute('descr') || ''); })
      .forEach(function (el) {
        let n = el;
        while (n && !(n.localName === 'drawing' && n.namespaceURI === W_NS)) n = n.parentNode;
        if (n && n.parentNode) n.parentNode.removeChild(n);
      });

    // Título de los derechos: debe empezar en la página 2.
    const tituloDerechos = find(startsWith('DILIGENCIA DE INFORMACIÓN DE DERECHOS'), 'título de derechos');
    let bloque = tituloDerechos;
    let ancestro = tituloDerechos.parentNode;
    while (ancestro && ancestro.localName !== 'tbl' && ancestro.localName !== 'body') ancestro = ancestro.parentNode;
    if (ancestro && ancestro.localName === 'tbl') bloque = ancestro;
    const saltoP = doc.createElementNS(W_NS, 'w:p');
    const saltoR = doc.createElementNS(W_NS, 'w:r');
    const saltoBr = doc.createElementNS(W_NS, 'w:br');
    saltoBr.setAttributeNS(W_NS, 'w:type', 'page');
    saltoR.appendChild(saltoBr);
    saltoP.appendChild(saltoR);
    bloque.parentNode.insertBefore(saltoP, bloque);

    // Encabezado de la diligencia de medidas del vehículo: siempre al inicio de página.
    const medidasP = find(startsWith('DILIGENCIA HACIENDO CONSTAR LAS MEDIDAS'), 'encabezado de medidas del vehículo');
    let pPr = medidasP.getElementsByTagName('w:pPr')[0];
    if (!pPr) { pPr = doc.createElementNS(W_NS, 'w:pPr'); medidasP.insertBefore(pPr, medidasP.firstChild); }
    const pbb = doc.createElementNS(W_NS, 'w:pageBreakBefore');
    let anchor = null;
    Array.prototype.forEach.call(pPr.childNodes, function (c) {
      if (c.nodeType === 1 && ['pStyle', 'keepNext', 'keepLines'].indexOf(c.localName) >= 0) anchor = c;
    });
    if (anchor) pPr.insertBefore(pbb, anchor.nextSibling); else pPr.insertBefore(pbb, pPr.firstChild);

    // Jefatura Provincial de Tráfico: sin número; Juzgados: denominaciones oficiales.
    replaceAllLiteral(P, 'Resolución de la JPT de {{Spjpt}}', 'Resolución de la Jefatura Provincial de Tráfico de {{Spjpt}}');
    replaceAllLiteral(P, 'del Juzgado o Tribunal Penal {{Rjpenal}}', 'de la {{Rjpenal}}');
    // Sin provincia en el formulario, la frase tampoco pone provincia.
    const provI = d.provInstr || '';
    const provP = d.provPenal || '';
    const sufI = provI ? ' de ' + provI : '';
    const parI = provI ? ' (' + provI + ')' : '';
    const sufP = provP ? ' de ' + provP : '';
    const parP = provP ? ' (' + provP + ')' : '';
    replaceAllLiteral(P, 'en el juzgado de Instrucción Nº{{JuzgadoN}} de {{Juzgado}}  sito en {{Juzgado}} (LUGO)',
      'en la Sección de Instrucción del Tribunal de Instancia' + sufI + ' plaza N° {{JuzgadoN}}' + parI);
    // Sin partido judicial en el formulario, el documento tampoco lo pone.
    if (!d.juzgado) {
      replaceAllLiteral(P, ' y partido judicial de {{Juzgado}}', '');
      replaceAllLiteral(P, ' y partido Judicial de {{Juzgado}}', '');
    }
    replaceAllLiteral(P, 'al Juzgado de Instrucción Nº{{JuzgadoN}} de {{Juzgado}}',
      'a la Sección de Instrucción del Tribunal de Instancia' + sufI + ' plaza N° {{JuzgadoN}}' + parI);

    // 2) Casillas de tipo de documento.
    setGlyphs(find(includes('D.N.I.'), 'casillas DNI'), [d.tipoDoc === 'DNI', d.tipoDoc === 'NIE', d.tipoDoc === 'EXT']);

    // 3) Calidad del investigado y letrado (cédula de citación).
    const cal = d.calidad || 'denunciado';
    setGlyphs(find(startsWith('En calidad de'), 'calidad'),
      [cal === 'denunciado', cal === 'perjudicado', cal === 'testigo', cal === 'perito']);
    setGlyphs(find(function (t) { return /^[☐☒]\s*Denunciado:\s*$/.test(t); }, 'Denunciado:'), [cal === 'denunciado']);
    const designa = findAll(function (t) { return /^[☐☒]\s*Designa al Abogado/.test(t); });
    const noDesigna = findAll(function (t) { return /^[☐☒]\s*No designa Letrado/.test(t); });
    const perjCas = find(function (t) { return /^[☐☒]\s*Perjudicado u ofendido:\s*$/.test(t); }, 'Perjudicado:');
    setGlyphs(perjCas, [cal === 'perjudicado']);
    const denLetrado = d.letrado === 'designa';
    setGlyphs(designa[0], [cal === 'denunciado' && denLetrado]);
    setGlyphs(designa[1], [false]);
    setGlyphs(noDesigna[0], [cal === 'denunciado' && !denLetrado]);
    setGlyphs(noDesigna[1], [cal === 'perjudicado']);
    if (cal === 'denunciado' && denLetrado) {
      replaceLiteral(designa[0], '__________________________', d.letradoNombre || '__________________________');
      replaceLiteral(designa[0], 'nº ________', 'nº ' + (d.colegiado || '________'));
    }
    setGlyphs(find(function (t) { return /^[☐☒] Denunciado\. Se le informa/.test(t); }, 'apercibimiento denunciado'), [cal === 'denunciado']);
    setGlyphs(find(function (t) { return /^[☐☒] Perjudicado u ofendido\. De no/.test(t); }, 'apercibimiento perjudicado'), [cal === 'perjudicado']);
    setGlyphs(find(function (t) { return /^[☐☒] Testigo, perito/.test(t); }, 'apercibimiento testigo'), [cal === 'testigo' || cal === 'perito']);

    // 4) Derechos: seis filas SI/NO, en el orden de la tabla.
    const derechos = findAll(function (t) { return t.trim() === 'NO' || t.trim() === 'SI'; });
    if (derechos.length !== 6) throw new Error('Plantilla: esperaba 6 filas SI/NO y hay ' + derechos.length);
    // Cada derecho queda como -SI- o -NO-, subrayado.
    derechos.forEach(function (p, i) {
      const si = !!(d.derechos && d.derechos[i] === 'SI');
      setParagraphText(p, si ? '-SI-' : '-NO-');
      underlineParagraph(p);
    });

    // 5) El cuadro de datos del investigado se sustituye por una frase en el párrafo de introducción.
    // El cuadro se localiza por su etiqueta "Edad" (la primera hoja también tiene {{Fnac}}).
    const mujer = d.sexo === 'M';
    const FRASE_INVESTIGADO = 'En la {{Lugar}}, dentro del término municipal de {{Municipio}}{{JuzgadoTexto}}, ' +
      'siendo las {{Hora_hechos}} horas del {{Fecha_hechos}}, por los Guardias Civiles con TIP Nº {{Instructor}} y {{Secretario}} ' +
      'se procede a informar de sus derechos como investigado a {{Tratamiento}} {{Nombre}} con N.I.F. Nº {{Nif}}, ' +
      '{{Nacido}} en {{Lnac}} el {{Fnac}}, {{Hijo}} de {{Padres}}, con domicilio en {{Domicilio}}, teléfono {{Telefono}}{{Correo}}.';
    const leadP = find(startsWith('En la {{Lugar}}'), 'frase de introducción del investigado');
    let tbl = find(function (t) { return t === 'Edad'; }, 'etiqueta Edad');
    while (tbl && tbl.nodeName !== 'w:tbl') tbl = tbl.parentNode;
    if (!tbl || !tbl.parentNode) throw new Error('Plantilla: no encuentro el cuadro del investigado');
    tbl.parentNode.removeChild(tbl);
    setParagraphText(leadP, FRASE_INVESTIGADO);

    // 5b) Información sobre la asistencia jurídica gratuita: texto del artículo 2 (redacción fija).
    // Se reescriben los párrafos del artículo en su orden original y se retiran los sobrantes.
    const ART2 = [
      'Artículo 2. Ámbito personal de aplicación (Ley 1/1996, de 10 de enero; texto refundido vigente según BOE-A-2025-76, en vigor desde el 03/10/2025).',
      'En los términos y con el alcance previsto en esta ley y en los tratados y convenios internacionales sobre la materia en los que España sea parte, tendrán derecho a la asistencia jurídica gratuita:',
      'a) Los ciudadanos españoles, los nacionales de los demás Estados miembros de la Unión Europea y los extranjeros que se encuentren en España, cuando acrediten insuficiencia de recursos para litigar.',
      'b) Las Entidades Gestoras y Servicios Comunes de la Seguridad Social, en todo caso.',
      'c) Las siguientes personas jurídicas cuando acrediten insuficiencia de recursos para litigar:',
      '1º Asociaciones de utilidad pública, previstas en el artículo 32 de la Ley Orgánica 1/2002, de 22 de marzo, reguladora del Derecho de Asociación',
      '2º Fundaciones inscritas en el Registro Público correspondiente.',
      'd) En el orden jurisdiccional social, además, los trabajadores y beneficiarios del sistema de Seguridad Social, tanto para la defensa en juicio como para el ejercicio de acciones para la efectividad de los derechos laborales en los procedimientos concursales. Asimismo, el derecho a la asistencia jurídica gratuita se reconoce a los trabajadores y beneficiarios de la Seguridad Social para los litigios que sobre esta materia se sustancien ante el orden contencioso-administrativo.',
      'i) Con independencia de la existencia de recursos para litigar, se reconoce el derecho de asistencia jurídica gratuita a quienes a causa de un accidente acrediten secuelas permanentes que les impidan totalmente la realización de las tareas de su ocupación laboral o profesional habitual y requieran la ayuda de otras personas para realizar las actividades más esenciales de la vida diaria, cuando el objeto del litigio sea la reclamación de indemnización por los daños personales y morales sufridos.'
    ];
    const artIni = find(startsWith('Artículo 2. Ámbito personal'), 'artículo 2');
    const artFin = find(startsWith('Artículo 12. Solicitud'), 'artículo 12');
    const artPs = P.slice(P.indexOf(artIni), P.indexOf(artFin)).filter(function (p) { return paraText(p).trim() !== ''; });
    if (artPs.length < ART2.length) throw new Error('Plantilla: el artículo 2 tiene menos párrafos de los esperados');
    ART2.forEach(function (s, i) { setParagraphText(artPs[i], s); });
    artPs.slice(ART2.length).forEach(function (p) { if (p.parentNode) p.parentNode.removeChild(p); });

    // 5c) Cuadro ENTERADO: que "Domicilio:" no parta el ":" a otra línea (se amplía la primera columna).
    let entTbl = find(function (t) { return t === 'Domicilio:'; }, 'etiqueta Domicilio (enterado)');
    while (entTbl && entTbl.nodeName !== 'w:tbl') entTbl = entTbl.parentNode;
    if (entTbl) {
      tnodes(entTbl, 'gridCol').forEach(function (g) {
        const w = g.getAttribute('w:w');
        if (w === '1080') g.setAttributeNS(W_NS, 'w:w', '1700');
        else if (w === '5370') g.setAttributeNS(W_NS, 'w:w', '4750');
      });
    }

    // 6) Medidas para personas transportadas.
    const medidasLineP = find(startsWith('Medidas adoptadas en orden'), 'medidas personas');
    replaceLiteral(medidasLineP, 'transportadas:', 'transportadas: ' + (d.medidasPersonas || ''));
    // 6b) Inmovilización y medidas: cada frase lleva "- " delante.
    // Las tres opciones de inmovilización llevan casilla: ☒ si están activas (tienen datos), ☐ si no.
    const tieneGrua = !!String(d.inmoGrua || '').trim();
    const tienePers = !!String(d.inmoPers || '').trim();
    marcaCasilla(find(startsWith('Inmovilizado en el lugar'), 'inmovilizado en el lugar'), !tieneGrua && !tienePers);
    marcaCasilla(find(startsWith('Retirado del lugar, por los servicios de Grúa'), 'retirado por grúa'), tieneGrua);
    marcaCasilla(find(startsWith('Se hizo cargo del mismo'), 'se hizo cargo'), tienePers);
    prependText(medidasLineP, '- ');

    // 6c) Se quita el resaltado amarillo de la plantilla (Imbox y hoja SIGO).
    P.forEach(function (p) {
      tnodes(p, 'highlight').forEach(function (h) { if (h.parentNode) h.parentNode.removeChild(h); });
    });

    // 7) Frase del delito en los textos (se usa en la diligencia, Imbox y SIGO).
    const delitoTexto = joinList(delitos.map(function (k) { return DELITOS[k].phrase; }));

    const values = {
      Diligencias: d.atestado, Instructor: d.instructor, Secretario: d.secretario,
      Municipio: d.municipio, Juzgado: d.juzgado, JuzgadoTexto: d.juzgado ? ' y partido Judicial de ' + d.juzgado : '', JuzgadoN: d.juzgadoN, Lugar: d.lugar,
      Fecha_hechos: fmtDate(d.fechaHechos), Hora_hechos: d.horaHechos,
      Hora_L_D: d.horaLectura, Hora_E_C: d.horaEnterado,
      Dia_JRSD: fmtDate(d.diaJRSD), Hora_JRSD: d.horaJRSD,
      Tratamiento: mujer ? 'Dña.' : 'D.', Hijo: mujer ? 'hija' : 'hijo', Nacido: mujer ? 'nacida' : 'nacido',
      Correo: d.correo ? ', correo electrónico ' + d.correo : '',
      Nombre: d.nombre, Nif: d.nif, Fnac: fmtDate(d.fnac), Lnac: d.lnac, Padres: d.padres,
      Domicilio: d.domicilio, Telefono: d.telefono, Vehiculo: d.vehiculo, Delito: delitoTexto,
      Spjpt: d.sp && d.sp.jpt, Spexp: d.sp && d.sp.exp, Spd: fmtDate(d.sp && d.sp.desde), Sph: fmtDate(d.sp && d.sp.hasta),
      Rjpenal: 'Sección Penal del Tribunal de Instancia' + sufP + ' plaza N° ' + (d.rj && d.rj.plaza) + parP, Rjeje: d.rj && d.rj.ejecutoria, Rjd: fmtDate(d.rj && d.rj.desde), Rjh: fmtDate(d.rj && d.rj.hasta),
      Hora_inmov: d.horaInmov, Inmo_grua: d.inmoGrua, Inmo_pers: d.inmoPers
    };

    // Quita los párrafos descartados antes de sustituir marcadores.
    toRemove.forEach(function (p) { if (p.parentNode) p.parentNode.removeChild(p); });
    tnodes(doc.documentElement, 'p').forEach(function (p) { fillMarkers(p, values); });
    zip.file('word/document.xml', new XMLSerializer().serializeToString(doc));

    // Cabeceras y pies (aquí está el número de atestado).
    const partNames = Object.keys(zip.files).filter(function (n) { return /^word\/(header|footer)\d*\.xml$/.test(n); });
    for (let i = 0; i < partNames.length; i++) {
      const part = new DOMParser().parseFromString(blackenXml(await zip.file(partNames[i]).async('string')), 'application/xml');
      tnodes(part.documentElement, 'p').forEach(function (p) { fillMarkers(p, values); });
      zip.file(partNames[i], new XMLSerializer().serializeToString(part));
    }

    // Comprobación: no deben quedar marcadores sin sustituir.
    const finalDoc = new DOMParser().parseFromString(await zip.file('word/document.xml').async('string'), 'application/xml');
    const leftovers = tnodes(finalDoc.documentElement, 'p').map(paraText).filter(function (t) { return t.indexOf('{{') >= 0; });
    if (leftovers.length) throw new Error('Quedan marcadores sin rellenar: ' + leftovers.join(' | '));

    // Textos para copiar (Imbox y SIGO).
    const texts = tnodes(finalDoc.documentElement, 'p').map(paraText).map(function (t) { return t.trim(); }).filter(Boolean);
    const iImbox = texts.indexOf('NOVEDAD PARA IMBOX');
    const iSigo = texts.indexOf('SIGO', iImbox + 1);
    const imbox = texts.slice(iImbox + 1, iSigo).join('\n');
    const sigo = texts.slice(iSigo + 1).join('\n');

    const bytes = await zip.generateAsync({ type: 'uint8array', compression: 'DEFLATE' });
    return { bytes: bytes, imbox: imbox, sigo: sigo };
  }

  // ---- Dilig. 384 COMPLETO: paquete completo del atestado para un investigado ----
  // Plantilla propia (completo_v15) con marcadores {{...}}. Los bloques de cada delito van marcados
  // con [[P]], [[J]] y [[N]]: se conservan los de los delitos seleccionados y se quitan los demás.
  const MESES = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'];
  const DIAS = ['domingo', 'lunes', 'martes', 'miércoles', 'jueves', 'viernes', 'sábado'];
  // Textos de portada y de resumen según el delito (la referencia y la Dil. 384 de carretera).
  // Portada: "Habiendo ... y careciendo ..." (una sola forma "Habiendo" para los dos primeros).
  function portadaTexto(delitos) {
    const hab = [];
    if (delitos.indexOf('P') >= 0) hab.push('perdido la vigencia del permiso o licencia por pérdida total de los puntos asignados legalmente');
    if (delitos.indexOf('J') >= 0) hab.push('sido privado cautelar o definitivamente del permiso o licencia de conducción por decisión judicial');
    let txt = hab.length ? 'Habiendo ' + hab.join(' y habiendo ') : '';
    if (delitos.indexOf('N') >= 0) txt += (txt ? ' y ' : '') + 'careciendo de permiso o licencia de conducción';
    return txt;
  }
  // Resumen: "Conducir un vehículo a motor o ciclomotor " + condiciones unidas por "y".
  const CONDICION = {
    P: 'con pérdida de vigencia del permiso o licencia por pérdida total de los puntos asignados legalmente',
    J: 'tras haber sido privado cautelar o definitivamente del permiso o licencia por decisión judicial',
    N: 'sin haber obtenido nunca permiso o licencia de conducción'
  };
  function resumenTexto(delitos) {
    return 'Conducir un vehículo a motor o ciclomotor ' + delitos.map(function (k) { return CONDICION[k]; }).join(' y ');
  }

  function fechaLarga(iso) {
    if (!iso) return '';
    const p = String(iso).split('-').map(Number);
    if (p.length !== 3 || p.some(isNaN)) return String(iso);
    const dia = new Date(p[0], p[1] - 1, p[2]);
    return DIAS[dia.getDay()] + ', ' + p[2] + ' de ' + MESES[p[1] - 1] + ' de ' + p[0];
  }

  function validateCompleto(d) {
    const errors = [];
    const req = {
      atestado: 'Nº de atestado', instructor: 'Instructor (TIP)', secretario: 'Secretario (TIP)',
      nombre: 'Nombre y apellidos', nif: 'NIF/NIE/documento', fechaHechos: 'Fecha de los hechos',
      horaHechos: 'Hora de los hechos', lugar: 'Lugar de los hechos (carretera y km)', municipio: 'Término municipal',
      provInstr: 'Provincia', juzgadoN: 'Nº de plaza (Sección de Instrucción)', matricula: 'Matrícula'
    };
    Object.keys(req).forEach(function (k) {
      if (!d[k] || !String(d[k]).trim()) errors.push('Falta: ' + req[k]);
    });
    if (!d.delitos || !d.delitos.length) errors.push('Selecciona al menos un delito');
    if (d.delitos && d.delitos.indexOf('P') >= 0 && (!d.sp || !d.sp.jpt)) errors.push('Faltan datos SP: provincia de la JPT');
    if (d.delitos && d.delitos.indexOf('J') >= 0 && (!d.rj || !d.rj.plaza)) errors.push('Falta el nº de plaza de la Sección Penal (RJ)');
    return errors;
  }

  async function buildCompleto(env, tplCompleto, tplDil, d) {
    const JSZip = env.JSZip, DOMParser = env.DOMParser, XMLSerializer = env.XMLSerializer;
    const errors = validateCompleto(d);
    if (errors.length) throw new Error(errors.join('\n'));
    const delitos = d.delitos.slice();
    // La plantilla ya escribe "D. " antes de la línea del letrado: no se repite.
    if (d.letradoNombre) d = Object.assign({}, d, { letradoNombre: String(d.letradoNombre).replace(/^\s*(D\.?|Dña\.?)\s*/i, '') });

    const zip = await JSZip.loadAsync(tplCompleto);
    const docXml = blackenXml(await zip.file('word/document.xml').async('string'));
    const doc = new DOMParser().parseFromString(docXml, 'application/xml');

    // 1) Bloques de cada delito: se conservan los seleccionados y se quitan los demás.
    let P = tnodes(doc.documentElement, 'p');
    ['P', 'J', 'N'].forEach(function (key) {
      const tag = '[[' + key + ']]';
      P.forEach(function (p) {
        if (paraText(p).indexOf(tag) !== 0 || !p.parentNode) return;
        if (delitos.indexOf(key) >= 0) replaceLiteral(p, tag, '');
        else p.parentNode.removeChild(p);
      });
    });
    P = tnodes(doc.documentElement, 'p');
    function find(pred, label) {
      const hit = P.find(function (p) { return pred(paraText(p)); });
      if (!hit) throw new Error('Plantilla COMPLETO: no encuentro ' + label);
      return hit;
    }
    function findAll(pred) { return P.filter(function (p) { return pred(paraText(p)); }); }
    const startsWith = function (s) { return function (t) { return t.indexOf(s) === 0; }; };
    const includes = function (s) { return function (t) { return t.indexOf(s) >= 0; }; };

    // 2) Datos opcionales vacíos: el documento tampoco los pone.
    if (!d.juzgado) {
      replaceAllLiteral(P, ' y partido judicial de {{Juzgado}}', '');
      replaceAllLiteral(P, ' del T.I. de {{Juzgado}}', '');
    }
    if (!d.correo) replaceAllLiteral(P, ', correo electrónico {{EmailConductor}}', '');
    replaceAllLiteral(P, 'del Juzgado o Tribunal Penal {{Rjpenal}}', 'de la {{Rjpenal}}');

    // 3) Cédula de citación: calidad del investigado y letrado (como en la Dil. 384).
    const cal = d.calidad || 'denunciado';
    setGlyphs(find(startsWith('En calidad de'), 'calidad'),
      [cal === 'denunciado', cal === 'perjudicado', cal === 'testigo', cal === 'perito']);
    setGlyphs(find(function (t) { return /^[☐☒]\s*Denunciado:\s*$/.test(t); }, 'Denunciado:'), [cal === 'denunciado']);
    const designa = findAll(function (t) { return /^[☐☒]\s*Designa al Abogado/.test(t); });
    const noDesigna = findAll(function (t) { return /^[☐☒]\s*No designa Letrado/.test(t); });
    setGlyphs(find(function (t) { return /^[☐☒]\s*Perjudicado u ofendido:\s*$/.test(t); }, 'Perjudicado:'), [cal === 'perjudicado']);
    const denLetrado = d.letrado === 'designa';
    setGlyphs(designa[0], [cal === 'denunciado' && denLetrado]);
    setGlyphs(designa[1], [false]);
    setGlyphs(noDesigna[0], [cal === 'denunciado' && !denLetrado]);
    setGlyphs(noDesigna[1], [cal === 'perjudicado']);
    if (cal === 'denunciado' && denLetrado) {
      replaceLiteral(designa[0], '__________________________', d.letradoNombre || '__________________________');
      replaceLiteral(designa[0], 'nº ________', 'nº ' + (d.colegiado || '________'));
    }
    setGlyphs(find(function (t) { return /^[☐☒] Denunciado\. Se le informa/.test(t); }, 'apercibimiento denunciado'), [cal === 'denunciado']);
    setGlyphs(find(function (t) { return /^[☐☒] Perjudicado u ofendido\. De no/.test(t); }, 'apercibimiento perjudicado'), [cal === 'perjudicado']);
    setGlyphs(find(function (t) { return /^[☐☒] Testigo, perito/.test(t); }, 'apercibimiento testigo'), [cal === 'testigo' || cal === 'perito']);

    // 4) Medidas con el vehículo: casillas de inmovilización, grúa y persona que se hace cargo.
    const tieneGrua = !!String(d.inmoGrua || '').trim();
    const tienePers = !!String(d.inmoPers || '').trim();
    marcaCasilla(find(startsWith('Inmovilizado en el lugar'), 'inmovilizado en el lugar'), !tieneGrua && !tienePers);
    marcaCasilla(find(startsWith('Retirado del lugar, por los servicios de Grúa'), 'retirado por grúa'), tieneGrua);
    marcaCasilla(find(startsWith('Se hizo cargo del mismo'), 'se hizo cargo'), tienePers);
    const medidasP = find(startsWith('Medidas adoptadas en orden'), 'medidas personas');
    replaceLiteral(medidasP, 'transportadas:', 'transportadas: ' + (d.medidasPersonas || ''));
    prependText(medidasP, '- ');
    P.forEach(function (p) {
      tnodes(p, 'highlight').forEach(function (h) { if (h.parentNode) h.parentNode.removeChild(h); });
    });

    // 5) Valores de los marcadores.
    const titularMismo = d.titularMismo === 'SI';
    const titular = titularMismo
      ? { nombre: d.nombre, nif: d.nif, domicilio: d.domicilio, telefono: d.telefono }
      : { nombre: d.titNombre, nif: d.titNif, domicilio: d.titDomicilio, telefono: d.titTelefono };
    const der = d.derechos || [];
    const ant = [d.ant1, d.ant2, d.ant3, d.ant4, d.ant5, d.ant6].map(function (x) { return x || 'No constan.'; });
    const provPenal = d.provPenal || '';
    const rjPenal = 'Sección Penal del Tribunal de Instancia' + (provPenal ? ' de ' + provPenal : '') +
      ' plaza N° ' + (d.rj && d.rj.plaza) + (provPenal ? ' (' + provPenal + ')' : '');
    const values = {
      Atestado: d.atestado, Instructor: d.instructor, Secretario: d.secretario,
      Juzgado: d.juzgado || '', JuzgadoN: d.juzgadoN, Provincia: d.provInstr,
      Municipio: d.municipio, Lugar: d.lugar,
      Fecha_hechos: fmtDate(d.fechaHechos), FechaLarga: fechaLarga(d.fechaHechos),
      Hora_hechos: d.horaHechos, HoraAtribucion: d.horaLectura, HoraEnterado: d.horaEnterado,
      DiaJRSD: fmtDate(d.diaJRSD), HoraJRSD: d.horaJRSD, Hora_inmov: d.horaInmov,
      Inmo_grua: d.inmoGrua || '', Inmo_pers: d.inmoPers || '',
      TipoInfraccionPortada: portadaTexto(delitos),
      TipoInfraccionResumen: resumenTexto(delitos),
      SituacionEncartado: 'AUTOR - INVESTIGADO - LIBERTAD',
      Nombre: d.nombre, Nif: d.nif, Lnac: d.lnac, Fnac: fmtDate(d.fnac), Padres: d.padres,
      Domicilio: d.domicilio, Telefono: d.telefono, EmailConductor: d.correo || '',
      Matricula: d.matricula, VehiculoTipo: d.vehTipo || '', VehiculoMarca: d.vehMarca || '',
      VehiculoModelo: d.vehModelo || '', VehiculoColor: d.vehColor || '',
      RelacionVeh: titularMismo ? 'Es la misma persona' : (d.relacionVeh || ''),
      TitularNombre: titular.nombre, TitularNif: titular.nif, TitularDomicilio: titular.domicilio, TitularTelefono: titular.telefono,
      PermisoClase: d.permClase || '', PermisoFecha: fmtDate(d.permFecha), PermisoJPT: d.permJpt || '',
      PermisoValidez: fmtDate(d.permValidez), PermisoRestricciones: d.permRestr || '',
      FechaPermisoCirc: fmtDate(d.fechaPermisoCirc),
      ItvLugar: d.itvLugar || '', ItvFecha: fmtDate(d.itvFecha), ItvValidez: fmtDate(d.itvValidez),
      SoaPoliza: d.soaPoliza || 'se desconoce', SoaDesde: fmtDate(d.soaDesde), SoaHasta: fmtDate(d.soaHasta),
      SoaCompania: d.soaCompania || '',
      JefaturaProvincial: 'Jefatura Provincial de Tráfico de ' + ((d.sp && d.sp.jpt) || ''),
      ExpedienteJPT: (d.sp && d.sp.exp) || '', FechaPerdida: fmtDate(d.sp && d.sp.desde), FechaRecuperacion: fmtDate(d.sp && d.sp.hasta),
      Rjeje: (d.rj && d.rj.ejecutoria) || '', Rjpenal: rjPenal, Rjd: fmtDate(d.rj && d.rj.desde), Rjh: fmtDate(d.rj && d.rj.hasta),
      UnidadDenominacion: d.unidadDenominacion || 'SUBSECTOR DE LUGO', UnidadGrupo: d.unidadGrupo || 'GRUPO GIAT',
      UnidadPostal1: d.unidadPostal || '', UnidadPostal2: d.unidadPostal2 || '',
      UnidadTel: d.unidadTel || '', UnidadTelReq: d.unidadTel2 || '', UnidadFax: d.unidadFax || '', UnidadCorreo: d.unidadCorreo || '',
      der1: '-' + (der[0] || 'NO') + '-', der2: '-' + (der[1] || 'NO') + '-', der3: '-' + (der[2] || 'NO') + '-',
      der4: '-' + (der[3] || 'NO') + '-', der5: '-' + (der[4] || 'NO') + '-', der6: '-' + (der[5] || 'NO') + '-',
      Ant1: ant[0], Ant2: ant[1], Ant3: ant[2], Ant4: ant[3], Ant5: ant[4], Ant6: ant[5]
    };

    // 6) Sustitución y comprobación de que no quede ningún marcador.
    P = tnodes(doc.documentElement, 'p');
    P.forEach(function (p) { fillMarkers(p, values); });
    const quedan = P.map(paraText).filter(function (t) { return t.indexOf('{{') >= 0; });
    if (quedan.length) throw new Error('Quedan marcadores sin rellenar: ' + quedan.join(' | '));
    zip.file('word/document.xml', new XMLSerializer().serializeToString(doc));

    // Cabeceras (número de diligencias y TIP).
    const partNames = Object.keys(zip.files).filter(function (n) { return /^word\/(header|footer)\d*\.xml$/.test(n); });
    for (let i = 0; i < partNames.length; i++) {
      const part = new DOMParser().parseFromString(blackenXml(await zip.file(partNames[i]).async('string')), 'application/xml');
      tnodes(part.documentElement, 'p').forEach(function (p) { fillMarkers(p, values); });
      zip.file(partNames[i], new XMLSerializer().serializeToString(part));
    }

    const bytes = await zip.generateAsync({ type: 'uint8array', compression: 'DEFLATE' });
    return { bytes: bytes, imbox: '', sigo: '' };
  }

  return { buildDocx: buildDocx, buildCompleto: buildCompleto, validate: validate, DELITOS: DELITOS, ageAt: ageAt, fmtDate: fmtDate };
});
