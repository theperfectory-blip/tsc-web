# FV20/FV20F: analiza docs/reportes/FV20/rapida-raw.json (Config. rapida de las variantes) y comprueba
# las hipotesis de regla por sigla / casilla / lateral / variante. SOLO LECTURA de las medidas.
#   python -I tools/pes5/analizar-rapida.py
# Salidas:
#   docs/reportes/FV20/rapida-analisis.json   (todas las comprobaciones y excepciones)
#   docs/reportes/FV20/rapida-propuesta.json  (tabla propuesta + verificacion, para el reporte)
#   tsc-src/js/pes5/pes5-rapida.json          (regla compacta que carga la web)
# Offsets relativos al registro de 628 B (ver pes5-map.json):
#   prof 112+c, lat 123+(c-1), pos 133+c,
#   flechas: bloque de 9 B por casilla, empieza en 145+9*c; los 8 primeros bytes son
#            direcciones (0 atras, 2 lado bajo, 4 adelante, 6 lado alto) y el 9.º NO se lee
#            ni se escribe (FV20F).
#   actitud 243+c (verificada con las 700 medidas: Balance todo 1, Solo defensa todo 0,
#            Todo ataque sube por linea; +244+c queda corrida una casilla y no cuadra),
#   ajustes 278..282 (nivel, linea, presion, fuera de juego, contraataque).
import json, os

ROOT = os.path.normpath(os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..'))
ENT = os.path.join(ROOT, 'docs', 'reportes', 'FV20', 'rapida-raw.json')
CAT = os.path.join(ROOT, 'tools', 'pes5', 'pes5-variantes.json')
LIVEMAP = os.path.join(ROOT, 'tools', 'pes5', 'pes5-live-map.json')
MAPA = os.path.join(ROOT, 'tsc-src', 'js', 'pes5', 'pes5-map.json')
SAL = os.path.join(ROOT, 'docs', 'reportes', 'FV20', 'rapida-analisis.json')
SAL_PROP = os.path.join(ROOT, 'docs', 'reportes', 'FV20', 'rapida-propuesta.json')
SAL_REGLA = os.path.join(ROOT, 'tsc-src', 'js', 'pes5', 'pes5-rapida.json')

# Orden de los 8 bytes de flechas, ya traducido a la nomenclatura de la cancha de
# la web (lateral bajo = izquierda en vertical / arriba en horizontal; lateral alto
# = derecha / abajo). El juego dibuja el lado bajo a la «dcha» y el alto a la «izq».
FLECHAS = ['abajo', 'abajo-izq', 'izq', 'arriba-izq', 'arriba', 'arriba-dcha', 'dcha', 'abajo-dcha']
ID_OPCIONES = ['balance', 'solo-defensa', 'todo-ataque', 'contraataque',
               'ataque-lados', 'ataque-centro', 'presion']
OPCIONES = ['Balance', 'Solo defensa', 'Todo ataque', 'Contraataque', 'Ataque lados', 'Ataque centro', 'Presion']
FIRMA_AJUSTES = {'Balance': (2, 1, 0, 1, 1), 'Solo defensa': (1, 1, 0, 1, 2), 'Todo ataque': (3, 0, 0, 1, 0),
                 'Contraataque': (2, 1, 0, 1, 0), 'Ataque lados': (2, 1, 0, 1, 1),
                 'Ataque centro': (2, 1, 0, 1, 1), 'Presion': (2, 0, 0, 1, 1)}
CLAVES_AJUSTES = ('nivel', 'linea', 'presion', 'fueraDeJuego', 'contraataque')
# Offset del bloque de flechas (9 B por casilla) y de la actitud defensiva.
OFF_FLECHAS = 145
PASO_FLECHAS = 9
OFF_ACTITUD = 243


def cargar_catalogo():
    d = json.load(open(CAT, encoding='utf-8'))
    return {e['nombre'] + ' ' + v['nombre']: v['puestos'] for e in d['esquemas'] for v in e['variantes']}


def flechas(b, c):
    s = OFF_FLECHAS + PASO_FLECHAS * c
    return tuple(FLECHAS[d] for d in range(8) if b[s + d])


def ajustes(b):
    return tuple(b[278 + i] for i in range(5))


def clase(v):
    return 'def' if v <= 15 else ('medio' if v <= 34 else 'ataque')


def clave_posicion(puesto):
    lat = puesto['lat']
    return puesto['sigla'] + ('' if lat is None else '|' + str(lat))


def leer_registros():
    """[(variante, esquema, opcion, base, registro, puesto)] saltando medidas contaminadas.
    Contaminada = el registro de la opcion es identico a la base, a Balance o a otra opcion de la misma variante
    (tecla perdida: se aplico otra opcion)."""
    datos = json.load(open(ENT, encoding='utf-8'))
    cat = cargar_catalogo()
    filas, malas = [], []
    for k, v in datos['variantes'].items():
        p = cat.get(k)
        if not p:
            continue
        b = bytes.fromhex(v['base'])
        recs = {'Balance': v['balance'], **v['opciones']}
        for op in OPCIONES:
            h = recs.get(op)
            if h is None:
                continue
            iguales = [o for o in recs if o != op and recs[o] == h]
            if h == v['base'] or iguales:
                malas.append({'variante': k, 'opcion': op, 'motivo':
                              ('igual a base' if h == v['base'] else 'igual a ' + ', '.join(iguales))})
                continue
            filas.append((k, k.rsplit(' ', 1)[0], op, b, bytes.fromhex(h), p))
    return datos, cat, filas, malas


def agrupa(filas, clave_fn, valor_fn):
    g = {}
    for k, esq, op, b, x, p in filas:
        for c in range(11):
            clave = clave_fn(esq, p, c)
            g.setdefault(clave, {}).setdefault(op, set()).add(valor_fn(b, x, c))
    return g


def consistencia(g):
    out = {}
    for clave, ops in g.items():
        for op, vals in ops.items():
            o = out.setdefault(op, {'grupos': 0, 'constantes': 0, 'excepciones': []})
            o['grupos'] += 1
            if len(vals) == 1:
                o['constantes'] += 1
            else:
                o['excepciones'].append({'grupo': list(clave) if isinstance(clave, tuple) else clave,
                                         'valores': sorted(vals)})
    return out


def resumen(g):
    return {str(clave): {op: sorted(vals) for op, vals in ops.items()} for clave, ops in g.items()}


def analizar():
    datos, cat, filas, malas = leer_registros()
    variantes = datos['variantes']

    integ = {'variantes_medidas': len(variantes), 'pares_analizados': len(filas),
             'medidas_descartadas': malas,
             'base_no_coincide_catalogo': [],
             'balance_igual_base': sum(1 for v in variantes.values() if v['balance'] == v['base'])}
    for k, v in variantes.items():
        b = bytes.fromhex(v['base'])
        p = cat.get(k)
        if not p:
            integ['base_no_coincide_catalogo'].append({'variante': k, 'motivo': 'no esta en el catalogo'})
            continue
        dif = [{'casilla': c, 'campo': f, 'medido': val, 'catalogo': p[c][f]}
               for c in range(11) for f, val in (('prof', b[112 + c]), ('actitud', b[OFF_ACTITUD + c])) if val != p[c][f]]
        if dif:
            integ['base_no_coincide_catalogo'].append({'variante': k, 'diferencias': dif})

    prof = lambda b, x, c: x[112 + c]
    dprof = lambda b, x, c: x[112 + c] - b[112 + c]
    act = lambda b, x, c: x[OFF_ACTITUD + c]
    arr = lambda b, x, c: flechas(x, c)

    # Balance vs variante base: por campo (profundidad, actitud, flechas, ajustes)
    bal = {'variantes': len(variantes), 'identicas': 0, 'misma_profundidad': 0, 'misma_actitud': 0,
           'mismas_flechas': 0, 'mismos_ajustes': 0, 'deltas_profundidad': []}
    for k, v in variantes.items():
        b = bytes.fromhex(v['base'])
        x = bytes.fromhex(v['balance'])
        if v['balance'] == v['base']:
            bal['identicas'] += 1
        if [b[112 + c] for c in range(11)] == [x[112 + c] for c in range(11)]:
            bal['misma_profundidad'] += 1
        if [b[OFF_ACTITUD + c] for c in range(11)] == [x[OFF_ACTITUD + c] for c in range(11)]:
            bal['misma_actitud'] += 1
        if [flechas(b, c) for c in range(11)] == [flechas(x, c) for c in range(11)]:
            bal['mismas_flechas'] += 1
        if ajustes(b) == ajustes(x):
            bal['mismos_ajustes'] += 1
        bal['deltas_profundidad'] += [x[112 + c] - b[112 + c] for c in range(11)]
    bal['delta_profundidad_min'] = min(bal['deltas_profundidad']) if bal['deltas_profundidad'] else None
    bal['delta_profundidad_max'] = max(bal['deltas_profundidad']) if bal['deltas_profundidad'] else None
    del bal['deltas_profundidad']

    deltas_op = {}
    for op in OPCIONES:
        ds = [x[112 + c] - b[112 + c] for k, e, o, b, x, p in filas if o == op for c in range(11)]
        deltas_op[op] = {'min': min(ds), 'max': max(ds), 'valores': sorted(set(ds))} if ds else None

    claves_prof = {
        'delta_por_sigla': (lambda e, p, c: p[c]['sigla'], dprof),
        'absoluto_por_sigla': (lambda e, p, c: p[c]['sigla'], prof),
        'delta_por_esquema_sigla': (lambda e, p, c: (e, p[c]['sigla']), dprof),
        'absoluto_por_esquema_sigla': (lambda e, p, c: (e, p[c]['sigla']), prof),
        'delta_por_casilla': (lambda e, p, c: c, dprof),
        'absoluto_por_casilla': (lambda e, p, c: c, prof),
        'delta_por_esquema_casilla': (lambda e, p, c: (e, c), dprof),
        'absoluto_por_esquema_casilla': (lambda e, p, c: (e, c), prof),
        'absoluto_por_lateral': (lambda e, p, c: p[c]['lat'], prof),
        'absoluto_por_esquema_lateral': (lambda e, p, c: (e, p[c]['lat']), prof),
        'absoluto_por_esquema_sigla_lateral': (lambda e, p, c: (e, p[c]['sigla'], p[c]['lat']), prof),
    }
    prof_out = {n: consistencia(agrupa(filas, f, v)) for n, (f, v) in claves_prof.items()}
    # tabla propuesta: absolutos por esquema, sigla y lateral
    tabla_prof = resumen(agrupa(filas, claves_prof['absoluto_por_esquema_sigla_lateral'][0], prof))

    banda = {'violaciones': [], 'fuera_de_1_47': []}
    for k, esq, op, b, x, p in filas:
        for c in range(11):
            if clase(b[112 + c]) != clase(x[112 + c]):
                banda['violaciones'].append({'variante': k, 'opcion': op, 'casilla': c, 'sigla': p[c]['sigla'],
                                             'base': b[112 + c], 'valor': x[112 + c]})
            if not 1 <= x[112 + c] <= 47:
                banda['fuera_de_1_47'].append({'variante': k, 'opcion': op, 'casilla': c, 'valor': x[112 + c]})

    claves_act = {
        'por_sigla': lambda e, p, c: p[c]['sigla'],
        'por_esquema_sigla': lambda e, p, c: (e, p[c]['sigla']),
        'por_casilla': lambda e, p, c: c,
        'por_esquema_casilla': lambda e, p, c: (e, c),
        'por_esquema_sigla_lateral': lambda e, p, c: (e, p[c]['sigla'], p[c]['lat']),
    }
    act_out = {n: consistencia(agrupa(filas, f, act)) for n, f in claves_act.items()}
    tabla_act = resumen(agrupa(filas, claves_act['por_esquema_sigla'], act))

    claves_arr = {
        'por_sigla': lambda e, p, c: p[c]['sigla'],
        'por_esquema_sigla': lambda e, p, c: (e, p[c]['sigla']),
        'por_casilla': lambda e, p, c: c,
        'por_esquema_casilla': lambda e, p, c: (e, c),
        'por_esquema_casilla_sigla': lambda e, p, c: (e, c, p[c]['sigla']),
        'por_esquema_casilla_sigla_lateral': lambda e, p, c: (e, c, p[c]['sigla'], p[c]['lat']),
        'por_lateral': lambda e, p, c: p[c]['lat'],
        'por_esquema_lateral': lambda e, p, c: (e, p[c]['lat']),
        'por_esquema_sigla_lateral': lambda e, p, c: (e, p[c]['sigla'], p[c]['lat']),
    }
    arr_out = {n: consistencia(agrupa(filas, f, arr)) for n, f in claves_arr.items()}
    tabla_arr = resumen(agrupa(filas, claves_arr['por_esquema_casilla'], arr))

    arr_cambios = {}
    for op in OPCIONES:
        tot = sum(1 for f in filas if f[2] == op)
        cam = sum(1 for k, esq, o, b, x, p in filas if o == op and
                  [flechas(b, c) for c in range(11)] != [flechas(x, c) for c in range(11)])
        arr_cambios[op] = {'variantes': tot, 'flechas_distintas_a_la_base': cam}
    base_con_flechas = sum(1 for v in variantes.values()
                           if any(flechas(bytes.fromhex(v['base']), c) for c in range(11)))

    aj_variantes = {}
    for k, esq, op, b, x, p in filas:
        aj_variantes.setdefault(esq, {}).setdefault(op, set()).add(ajustes(x))
    aj_tabla = {e: {o: [list(t) for t in sorted(v)] for o, v in ops.items()} for e, ops in aj_variantes.items()}
    aj_const = {}
    for op in OPCIONES:
        vals = set()
        for e, ops in aj_variantes.items():
            vals |= ops.get(op, set())
        aj_const[op] = {'valores': [list(t) for t in sorted(vals)], 'constante_global': len(vals) == 1}
    aj_sospechosas = [{'variante': k, 'opcion': op, 'ajustes': list(ajustes(x)), 'esperado': list(FIRMA_AJUSTES[op])}
                      for k, esq, op, b, x, p in filas if ajustes(x) != FIRMA_AJUSTES[op]]

    # ---- comparacion con lo ya mapeado (pes5-map.json, formacionPredeterminada.configuracionRapida) ----
    mapa_comparacion = {'ajustes_coinciden': {}, 'ajustes_mapa': {},
                        'nota': 'El mapa viejo solo tenia la firma 4-3-1-2; la medicion general la sustituye (FV20F).'}
    try:
        mapa = json.load(open(MAPA, encoding='utf-8'))['formacionPredeterminada']['configuracionRapida']
        mapa_ops = {o['nombre'].replace('Presi\u00f3n', 'Presion'): o for o in mapa['opciones']}
        for nombre, o in mapa_ops.items():
            a = o.get('ajustes', {})
            mapa_comparacion['ajustes_mapa'][nombre] = (a.get('nivel'), a.get('linea'), a.get('presion'),
                                                        a.get('fueraDeJuego'), a.get('contraataque'))
        mapa_comparacion['ajustes_coinciden'] = {op: mapa_comparacion['ajustes_mapa'].get(op) == FIRMA_AJUSTES[op]
                                                 for op in OPCIONES}
    except (KeyError, TypeError):
        mapa_comparacion['nota'] = 'El mapa ya no trae configuracionRapida (FV20F la movio a pes5-rapida.json).'

    # ---- propuesta compacta: profundidad/actitud por (esquema, sigla|lateral) y
    #      flechas con la agrupacion MINIMA que reproduce las 700 medidas ----
    PROF_POR_POSICION, ACT_POR_POSICION = {}, {}
    for k, esq, op, b, x, p in filas:
        oi = OPCIONES.index(op)
        for c in range(11):
            clave = clave_posicion(p[c])
            PROF_POR_POSICION.setdefault(esq, {}).setdefault(clave, [None] * len(OPCIONES))[oi] = x[112 + c]
            ACT_POR_POSICION.setdefault(esq, {}).setdefault(clave, [None] * len(OPCIONES))[oi] = x[OFF_ACTITUD + c]

    # Niveles de agrupacion de flechas, de mas general a mas concreto.
    niveles = [
        ('porCasilla', lambda k, esq, p, c: str(c)),
        ('porCasillaSigla', lambda k, esq, p, c: '%d|%s' % (c, p[c]['sigla'])),
        ('porCasillaSiglaLat', lambda k, esq, p, c: '%d|%s|%s' % (c, p[c]['sigla'], p[c]['lat'])),
    ]
    planes = {n: {} for n, _ in niveles}
    por_variante = {}
    for op in OPCIONES:
        for esq in sorted({f[1] for f in filas}):
            sub = [f for f in filas if f[2] == op and f[1] == esq]
            for c in range(11):
                hecho = False
                for nombre, fn in niveles:
                    grupos = {}
                    for k, e, o, b, x, p in sub:
                        grupos.setdefault(fn(k, e, p, c), []).append((k, b, x, p))
                    if all(len({flechas(x, c) for _, _b, x, _p in g}) == 1 for g in grupos.values()):
                        for clave, g in grupos.items():
                            f = flechas(g[0][2], c)
                            if f:
                                planes[nombre].setdefault(esq, {}).setdefault(clave, {})[str(OPCIONES.index(op))] = list(f)
                        hecho = True
                        break
                if not hecho:
                    for k, e, o, b, x, p in sub:
                        f = flechas(x, c)
                        if f:
                            por_variante.setdefault(k, {}).setdefault(str(c), {})[str(OPCIONES.index(op))] = list(f)

    # Verificacion de la regla contra las 700 medidas x 11 casillas x 3 campos.
    def buscar_flechas(esq, variante, p, c, oi):
        for nombre, fn in niveles:
            got = planes[nombre].get(esq, {}).get(fn(variante, esq, p, c), {}).get(str(oi))
            if got is not None:
                return got
        return por_variante.get(variante, {}).get(str(c), {}).get(str(oi), [])

    err = 0
    errores = []
    for k, esq, op, b, x, p in filas:
        oi = OPCIONES.index(op)
        for c in range(11):
            if PROF_POR_POSICION[esq][clave_posicion(p[c])][oi] != x[112 + c]:
                err += 1; errores.append({'variante': k, 'opcion': op, 'casilla': c, 'campo': 'prof'})
            if ACT_POR_POSICION[esq][clave_posicion(p[c])][oi] != x[OFF_ACTITUD + c]:
                err += 1; errores.append({'variante': k, 'opcion': op, 'casilla': c, 'campo': 'actitud'})
            if buscar_flechas(esq, k, p, c, oi) != list(flechas(x, c)):
                err += 1; errores.append({'variante': k, 'opcion': op, 'casilla': c, 'campo': 'flechas'})

    catalogo = json.load(open(CAT, encoding='utf-8'))
    variantes_regla = {}
    # Tabla completa codigo -> sigla (0..40) desde el mapa vivo; el catalogo solo
    # usa un subconjunto de codigos por variante.
    codigo_sigla = {str(k): v for k, v in
                    json.load(open(LIVEMAP, encoding='utf-8'))['codificaciones']['posicion'].items()}
    for entrada in catalogo['esquemas']:
        for v in entrada['variantes']:
            k = entrada['nombre'] + ' ' + v['nombre']
            for puesto in v['puestos']:
                codigo_sigla[str(puesto['codigo'])] = puesto['sigla']
            variantes_regla[k] = {
                'esquema': entrada['nombre'],
                'firma': [puesto['codigo'] for puesto in v['puestos']],
                'laterales': [puesto['lat'] for puesto in v['puestos']],
            }
    for k, ops in por_variante.items():
        variantes_regla[k]['flechas'] = ops

    opciones = []
    for i, op in enumerate(OPCIONES):
        opciones.append({
            'id': ID_OPCIONES[i],
            'nombre': 'Presión' if op == 'Presion' else op,
            'ajustes': dict(zip(CLAVES_AJUSTES, FIRMA_AJUSTES[op])),
        })

    regla = {
        'formato': 'pes5-rapida/1',
        'fuente': 'docs/reportes/FV20/rapida-raw.json (100 variantes x 7 opciones, FV20M)',
        'nota': ('Regla por (esquema, sigla|lateral, opcion) para profundidad y actitud, ajustes por opcion y '
                 'flechas con la agrupacion minima por casilla que reproduce las 700 medidas. '
                 'Variante = firma de siglas de posicion + laterales; el resto de alineaciones no esta medido.'),
        'opciones': opciones,
        'codigoSigla': dict(sorted(codigo_sigla.items())),
        'esquemas': {esq: {'profundidad': PROF_POR_POSICION[esq], 'actitud': ACT_POR_POSICION[esq],
                           'flechas': {n: planes[n].get(esq, {}) for n, _ in niveles}}
                     for esq in sorted(PROF_POR_POSICION)},
        'variantes': variantes_regla,
        'verificacion': {'valores': len(filas) * 11 * 3, 'mal_reproducidos': err,
                         'flechas_entradas': sum(len(v) for plan in planes.values()
                                                 for v in plan.values()) +
                                             sum(len(v) for v in por_variante.values()),
                         'bytes': 0},
    }
    regla['verificacion']['bytes'] = len(json.dumps(regla, ensure_ascii=False, separators=(',', ':')))
    json.dump(regla, open(SAL_REGLA, 'w', encoding='utf-8'), ensure_ascii=False, separators=(',', ':'))

    propuesta = dict(regla)
    propuesta['verificacion'] = dict(regla['verificacion'], errores=errores[:50],
                                     bytes=len(json.dumps(regla, ensure_ascii=False)))
    json.dump(propuesta, open(SAL_PROP, 'w', encoding='utf-8'), ensure_ascii=False, indent=1)

    return {
        'fecha_datos': datos.get('fecha'),
        'offsets': {'flechas': 'rec+145+9*casilla (8 bytes; el 9.º no se lee ni se escribe)',
                    'actitud': 'rec+243+casilla'},
        'integridad': integ,
        'mapa': mapa_comparacion,
        'propuesta': {'verificacion': regla['verificacion'],
                      'grupos_profundidad': sum(len(x) for x in PROF_POR_POSICION.values()),
                      'grupos_actitud': sum(len(x) for x in ACT_POR_POSICION.values()),
                      'flechas_casilla': sum(len(x) for x in planes['porCasilla'].values()),
                      'flechas_casilla_sigla': sum(len(x) for x in planes['porCasillaSigla'].values()),
                      'flechas_casilla_sigla_lat': sum(len(x) for x in planes['porCasillaSiglaLat'].values()),
                      'flechas_variante_casilla': sum(len(x) for x in por_variante.values()),
                      'bytes': regla['verificacion']['bytes']},
        'profundidad': dict(prof_out, bandas=banda, balance_vs_base=bal, deltas_por_opcion=deltas_op,
                            tabla_absoluta_esquema_sigla_lateral=tabla_prof),
        'actitud': dict(act_out, tabla_esquema_sigla=tabla_act),
        'flechas': dict(arr_out, base_con_flechas_variantes=base_con_flechas, cambios_vs_base=arr_cambios,
                        tabla_esquema_casilla=tabla_arr),
        'ajustes': {'constantes_globales': aj_const, 'por_esquema': aj_tabla, 'sospechosas': aj_sospechosas},
    }


def main():
    out = analizar()
    json.dump(out, open(SAL, 'w', encoding='utf-8'), ensure_ascii=False, indent=1)
    i = out['integridad']
    print('variantes medidas', i['variantes_medidas'], '| pares analizados', i['pares_analizados'],
          '| descartados', len(i['medidas_descartadas']), '| base != catalogo', len(i['base_no_coincide_catalogo']))
    for m in i['medidas_descartadas']:
        print('  descartado:', m)
    for bloque in ('profundidad', 'actitud', 'flechas'):
        print('\n==', bloque)
        for nombre, v in out[bloque].items():
            if not isinstance(v, dict) or not isinstance(v.get('Balance'), dict) or 'grupos' not in v.get('Balance', {}):
                continue
            for op in OPCIONES:
                d = v.get(op)
                if d and isinstance(d, dict):
                    print(f'  {nombre} / {op}: {d["constantes"]}/{d["grupos"]} constantes')
    b = out['profundidad']['bandas']
    print('\nbandas: violaciones', len(b['violaciones']), '| fuera de 1..47', len(b['fuera_de_1_47']))
    print('ajustes sospechosos:', len(out['ajustes']['sospechosas']))
    p = out['propuesta']
    print('propuesta: valores', p['verificacion']['valores'], '| mal reproducidos',
          p['verificacion']['mal_reproducidos'], '| bytes', p['verificacion']['bytes'])
    print('->', SAL)
    print('->', SAL_PROP)
    print('->', SAL_REGLA)


if __name__ == '__main__':
    main()
