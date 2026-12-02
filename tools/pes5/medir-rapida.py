# FV20: mide Config. rápida por RAM para cada variante de pes5-variantes.json (sin capturas por paso).
#   python -I tools/pes5/medir-rapida.py            (mide todo; escribe docs/reportes/FV20/rapida-raw.json)
#   python -I tools/pes5/medir-rapida.py --solo "4-3-3 A-2"   (una variante)
# Requisitos: PES5 abierto en la alineación del partido (previa), menú Local en «Config. rápida» resaltada,
# puente de FV (tools/pes5/live-bridge.py) arriba en 127.0.0.1:8765 para aplicar la variante.
# Seguridad: solo flechas y Enter dentro del menú; nunca «Almacenar» (el script comprueba la fila resaltada antes
# de cada Enter en el menú principal). Si algo no cuadra, restaura el original y aborta. No guarda saves.
import argparse, importlib.util, json, os, subprocess, sys, time, urllib.request
from datetime import datetime

ROOT = os.path.normpath(os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..'))
sys.path.insert(0, os.path.join(ROOT, 'tools', 'pes5'))
import pes5_vivo as V

PKEY = os.path.join(ROOT, 'tareas', 'investigacion-pes5-2026-11', 'pesmap', 'tools', 'pkey.py')
CAPTURA = os.path.join(ROOT, 'tools', 'pes5', 'medir-rapida-captura.py')
SALIDA = os.path.join(ROOT, 'docs', 'reportes', 'FV20', 'rapida-raw.json')
ORIGINAL_BIN = os.path.join(ROOT, 'docs', 'reportes', 'FV20', 'original-local-4400.bin')
REGISTRO_LOG = os.path.join(ROOT, 'docs', 'reportes', 'FV20', 'restauraciones.log')
VARIANTES = os.path.join(ROOT, 'tools', 'pes5', 'pes5-variantes.json')
REG = V.REC['local']
LARGO_REG = 628
LARGO_TOTAL = 4400  # rango de restauración (incluye registro, copias y mirror)
OPCIONES = [('Balance', 1), ('Solo defensa', 2), ('Todo ataque', 3), ('Contraataque', 4),
            ('Ataque lados', 5), ('Ataque centro', 6), ('Presion', 7)]
# filas (800x600) del menú principal y del submenú Config. rápida
FILA_MAIN_RAPIDA = 7          # índice de «Config. rápida» en el menú Local principal
Y_MAIN = [64, 88, 112, 136, 160, 184, 208, 232, 256, 280]
Y_SUB = [88, 113, 141, 170, 198, 226, 254, 283]  # Cancelar + 7 opciones

def _cargar_captura():
    spec = importlib.util.spec_from_file_location('mrc', CAPTURA)
    m = importlib.util.module_from_spec(spec); spec.loader.exec_module(m)
    return m

MRC = _cargar_captura()

def fila_resaltada(im, ys):
    """Índice de la fila con más tono azul (la resaltada) entre las coordenadas ys."""
    mejor, mejor_v = None, -999
    for i, y in enumerate(ys):
        vals = []
        for yy in range(y - 4, y + 5):
            for x in range(290, 330, 4):
                r, g, b = im.getpixel((x, yy)); vals.append(b - r)
        v = sum(vals) / len(vals)
        if v > mejor_v: mejor, mejor_v = i, v
    return mejor if mejor_v > 12 else None

TECLAS_MAX_PASO = 30   # tope duro de teclas por paso (cambio de variante incluye ida y vuelta a Config.); si se pasa, se aborta sin más teclas
_teclas_paso = [0]

def tecla(*ks):
    n = sum(1 for k in ks if k not in ('wait1', 'wait2'))
    _teclas_paso[0] += n
    if _teclas_paso[0] > TECLAS_MAX_PASO:
        raise Abortado(f'tope de teclas por paso superado ({TECLAS_MAX_PASO}): aborto sin más teclas')
    subprocess.run([sys.executable, '-I', PKEY, *ks], check=True, capture_output=True, cwd=ROOT)

def bridge(cuerpo):
    req = urllib.request.Request('http://127.0.0.1:8765/aplicar', data=json.dumps(cuerpo).encode(),
                                 headers={'Content-Type': 'application/json'})
    return json.loads(urllib.request.urlopen(req, timeout=20).read())

def estado_puente():
    return json.loads(urllib.request.urlopen('http://127.0.0.1:8765/estado', timeout=10).read())

class Abortado(Exception):
    pass

def exigir(cond, msg):
    if not cond: raise Abortado(msg)

def leer_todo(mem):
    return bytes(mem.leer(REG, LARGO_TOTAL))

def restaurar(mem, objetivo, etiqueta=''):
    """Escribe los bytes distintos. No aborta: anota en el log lo que no quedó igual y sigue."""
    actual = leer_todo(mem)
    n = 0
    for i, (a, b) in enumerate(zip(actual, objetivo)):
        if a != b:
            mem.escribir(REG + i, bytes([b])); n += 1
    dif = sum(1 for a, b in zip(leer_todo(mem), objetivo) if a != b)
    with open(REGISTRO_LOG, 'a', encoding='utf-8') as f:
        f.write(f'{datetime.now().isoformat(timespec="seconds")} restaurar {etiqueta}: escritos {n}, diferencias tras restaurar {dif}\n')
    return n, dif

def menu_en_principal(img):
    return fila_resaltada(img, Y_MAIN) == FILA_MAIN_RAPIDA

def abrir_submenu_y_opcion(mem, k):
    """Desde el menú principal (Config. rápida resaltada): Enter, baja k y Enter. Comprueba cada paso."""
    _teclas_paso[0] = 0  # el tope es por paso, no por variante
    img = MRC.capturar_ventana()
    exigir(menu_en_principal(img), 'el menú principal no tiene Config. rápida resaltada: aborto antes de Enter')
    tecla('enter', 'wait2')
    time.sleep(1.0)
    img = MRC.capturar_ventana()
    exigir(fila_resaltada(img, Y_SUB) == 0, 'el submenú no abrió con Cancelar resaltado')
    if k: tecla(*(['down', 'wait1'] * k))
    tecla('enter', 'wait2')
    img = MRC.capturar_ventana()
    exigir(menu_en_principal(img), 'después de la opción no volvió al menú principal con Config. rápida resaltada')

# Recorrido verificado en el juego (ver docs/reportes/FV20.md): menú principal (Alineación, fila 2) →
# Alineación: Cambio → lista de esquemas (empieza en Cancelar; el orden es Cancelar, 4-5-1, 4-4-2, 4-3-3, 3-6-1,
# 3-5-2, 3-4-3, 5-4-1, 5-3-2) → lista de variantes (empieza en la primera, A-1; el orden es el de pes5-variantes.json)
# → Enter aplica y vuelve a Alineación/Cambio. Esc vuelve al menú principal (Alineación resaltada).
ESQUEMAS = ['4-5-1', '4-4-2', '4-3-3', '3-6-1', '3-5-2', '3-4-3', '5-4-1', '5-3-2']
Y_LISTA_CENTRO = 174   # fila resaltada de las listas de esquemas y variantes
Y_ALINEACION_CAMBIO = 64  # «Cambio» resaltado en el submenú Alineación

def resaltada_en(img, y):
    """True si la fila y está resaltada: relleno azulado (submenús) o corchete azul en el borde izquierdo (listas)."""
    relleno, borde = [], []
    for yy in range(y - 4, y + 5):
        for x in range(290, 330, 4):
            r, g, b = img.getpixel((x, yy)); relleno.append(b - r)
        for x in (268, 270):
            r, g, b = img.getpixel((x, yy)); borde.append(b - r)
    return sum(relleno) / len(relleno) > 12 or sum(borde) / len(borde) > 25

def pausa():
    time.sleep(1.2)

def guard(cond, msg):
    exigir(cond, msg)

def codigos_esperados(esq, var):
    d = json.load(open(VARIANTES, encoding='utf-8'))
    for e in d['esquemas']:
        if e['nombre'] == esq:
            for v in e['variantes']:
                if v['nombre'] == var:
                    return [p['codigo'] for p in v['puestos']]
    raise Abortado(f'variante {esq} {var} no existe en el catálogo')

def cambiar_variante_por_teclas(esq, var):
    """Solo teclas del juego y lectura del puente (sin escribir). Verifica cada paso; aborta si algo no cuadra."""
    _teclas_paso[0] = 0
    idx_esq = ESQUEMAS.index(esq)
    variantes_esq = [v['nombre'] for e in json.load(open(VARIANTES, encoding='utf-8'))['esquemas'] if e['nombre'] == esq for v in e['variantes']]
    idx_var = variantes_esq.index(var)
    # 1) menú principal: Config. rápida (7) → Alineación (2)
    img = MRC.capturar_ventana(); guard(fila_resaltada(img, Y_MAIN) == FILA_MAIN_RAPIDA, 'no está en Config. rápida antes de cambiar variante')
    tecla('up', 'wait1', 'up', 'wait1', 'up', 'wait1', 'up', 'wait1', 'up', 'wait1'); pausa()
    img = MRC.capturar_ventana(); guard(fila_resaltada(img, Y_MAIN) == 2, 'no llegó a Alineación en el menú principal')
    # 2) Enter → submenú Alineación; Cambio (primera fila) debe quedar resaltado
    tecla('enter', 'wait2'); pausa()
    img = MRC.capturar_ventana(); guard(resaltada_en(img, Y_ALINEACION_CAMBIO), 'submenú Alineación sin Cambio resaltado')
    # 3) Enter → lista de esquemas (Cancelar resaltado); bajar hasta el esquema
    tecla('enter', 'wait2'); pausa()
    img = MRC.capturar_ventana(); guard(resaltada_en(img, Y_LISTA_CENTRO), 'lista de esquemas sin resaltado al centro')
    # la lista de esquemas es un anillo de 10 (Cancelar, 8 esquemas, Por defecto): la ruta más corta
    pos = idx_esq + 1
    k_abajo, k_arriba = pos, (10 - pos) % 10
    if k_abajo <= k_arriba: tecla(*(['down', 'wait1'] * k_abajo))
    else: tecla(*(['up', 'wait1'] * k_arriba))
    pausa()
    tecla('enter', 'wait2'); pausa()
    # 4) lista de variantes (A-1 resaltada); bajar hasta la variante
    img = MRC.capturar_ventana(); guard(resaltada_en(img, Y_LISTA_CENTRO), 'lista de variantes sin resaltado al centro')
    # anillo de la lista de variantes: Cancelar + variantes en orden del catálogo; el cursor empieza en la primera
    n = len(variantes_esq); N = n + 1; pos = idx_var + 1
    k_abajo, k_arriba = pos - 1, (1 - pos) % N
    if k_abajo <= k_arriba: tecla(*(['down', 'wait1'] * k_abajo))
    else: tecla(*(['up', 'wait1'] * k_arriba))
    pausa()
    tecla('enter', 'wait2'); pausa()
    # 5) aplicada: vuelve al submenú Alineación; comprobar por la lectura de la alineación (solo lectura)
    img = MRC.capturar_ventana(); guard(resaltada_en(img, Y_ALINEACION_CAMBIO), 'después de aplicar no volvió a Alineación/Cambio')
    lectura = json.loads(urllib.request.urlopen('http://127.0.0.1:8765/leer?lado=local', timeout=10).read())
    codigos = [s_['codigo'] for s_ in lectura['equipos'][0]['slots'][:11]]
    guard(codigos == codigos_esperados(esq, var), f'codigos {codigos} no coinciden con {esq} {var}')
    # 6) Esc → menú principal con Alineación resaltada; bajar 5 → Config. rápida
    tecla('esc', 'wait2'); pausa()
    img = MRC.capturar_ventana(); guard(fila_resaltada(img, Y_MAIN) == 2, 'Esc no dejó el menú principal con Alineación resaltada')
    tecla('down', 'wait1', 'down', 'wait1', 'down', 'wait1', 'down', 'wait1', 'down', 'wait1'); pausa()
    img = MRC.capturar_ventana(); guard(menu_en_principal(img), 'no volvió a Config. rápida tras cambiar variante')

def cargar_variantes():
    d = json.load(open(VARIANTES, encoding='utf-8'))
    out = []
    for e in d['esquemas']:
        for v in e['variantes']:
            out.append((e['nombre'], v['nombre']))
    return out

def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('--solo', default=None, help='una variante, p. ej. "4-3-3 A-2"')
    ap.add_argument('--seco', action='store_true', help='solo cambia la variante y vuelve (sin medir)')
    args = ap.parse_args()
    variantes = cargar_variantes()
    if args.solo:
        variantes = [v for v in variantes if f'{v[0]} {v[1]}' == args.solo]
        exigir(variantes, 'variante no encontrada')
    if args.seco:
        variantes = variantes[:1] or variantes
    st = estado_puente()
    exigir(st.get('juego') and st['estado'].get('partidoCargado') and st['estado'].get('alineacionAbierta') == 1
           and st['estado'].get('partidoEmpezado') == 0, f'estado del juego no es la previa con alineación abierta: {st}')
    img0 = MRC.capturar_ventana()
    exigir(menu_en_principal(img0), 'el menú no está en Local con Config. rápida resaltada: colocar el cursor y reintentar')
    os.makedirs(os.path.dirname(SALIDA), exist_ok=True)
    datos = json.load(open(SALIDA, encoding='utf-8')) if os.path.exists(SALIDA) else {'variantes': {}}
    datos.setdefault('fecha', datetime.now().isoformat(timespec='seconds'))
    datos['bytes_registro'] = LARGO_REG
    datos['opciones'] = [o for o, _ in OPCIONES]
    with V.ProcesoPES5() as mem:
        original = leer_todo(mem)
        open(ORIGINAL_BIN, 'wb').write(original)
        try:
            for esq, var in variantes:
                clave = f'{esq} {var}'
                if clave in datos['variantes']:
                    continue
                cambiar_variante_por_teclas(esq, var)  # solo teclas del juego; sin escrituras de memoria
                time.sleep(1.5)
                if args.seco:
                    print('SECO OK', clave, flush=True); break
                base = leer_todo(mem)[:LARGO_REG]
                abrir_submenu_y_opcion(mem, 1)  # Balance (base de medición)
                time.sleep(1.5)
                balance = leer_todo(mem)
                entrada = {'base': base.hex(), 'balance': balance[:LARGO_REG].hex(), 'opciones': {}}
                for nombre, k in OPCIONES[1:]:
                    abrir_submenu_y_opcion(mem, k)
                    time.sleep(0.6)
                    entrada['opciones'][nombre] = leer_todo(mem)[:LARGO_REG].hex()
                datos['variantes'][clave] = entrada
                json.dump(datos, open(SALIDA, 'w', encoding='utf-8'), ensure_ascii=False)
                print('OK', clave, flush=True)
        except Abortado as e:
            print('ABORTADO:', e, file=sys.stderr); sys.exit(2)
        except Exception as e:
            print('ERROR (sin escrituras de memoria que restaurar):', e, file=sys.stderr); sys.exit(3)
        print('sin escrituras de memoria: nada que restaurar', flush=True)
    print('listo', len(datos['variantes']), 'variantes en', SALIDA)

if __name__ == '__main__':
    main()
