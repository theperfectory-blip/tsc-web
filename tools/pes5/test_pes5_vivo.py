#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""Pruebas del núcleo del agente en vivo de PES5 (sin juego).

Todo se prueba con ``MemoriaFalsa``: se arma un registro válido en memoria
(orden identidad, ids, campos, cola) y se mueven los cuatro indicadores de
estado para recorrer los momentos. No se abre el proceso ni se toca ningún
save.

Ejecutar:

    python -I tools/pes5/test_pes5_vivo.py -v
    python -m unittest tools/pes5/test_pes5_vivo.py -v

(Con ``python -I -m unittest <ruta>`` CPython quita el directorio actual de
`sys.path` en modo aislado y no encuentra el módulo; no es un fallo de estas
pruebas.)
"""

import json
import os
import shutil
import struct
import sys
import tempfile
import unittest

_DIR = os.path.dirname(os.path.abspath(__file__))
if _DIR not in sys.path:
    sys.path.insert(0, _DIR)

import pes5_vivo as vivo  # noqa: E402

# Los registros viven en 0x3940000..0x3970000; se siembra desde rec-128 para
# cubrir la cola de cambios y hasta rec+4136 para cubrir la tercera copia del orden.
BASE_REL = -128
LARGO_FALSA = 4600

COPIA_1 = vivo.COPIAS_ORDEN[0]
COPIA_2 = vivo.COPIAS_ORDEN[1]
COPIA_3 = vivo.COPIAS_ORDEN[2]


# ------------------------------------------------------------------ utilidades

def escribir_json(ruta, datos):
    with open(ruta, "w", encoding="utf-8") as f:
        json.dump(datos, f, ensure_ascii=False)
    return ruta


def leer_json(ruta):
    with open(ruta, "r", encoding="utf-8") as f:
        return json.load(f)


def orden_de(mem, rel=COPIA_1, lado="local"):
    rec = vivo.REC[lado]
    return list(mem.leer(rec + rel, 32))


# ------------------------------------------------------------------ base

class Base(unittest.TestCase):
    """Arma la memoria de prueba."""

    def memoria(self, *, alineacion=1, partido=0, pausa=0, balon=0,
                orden=None, cola=(), restantes=255, campos=None, lado="local"):
        mem = vivo.MemoriaFalsa()
        for direccion, valor in ((vivo.IND_ALINEACION, alineacion),
                                 (vivo.IND_PARTIDO, partido),
                                 (vivo.IND_PAUSA, pausa),
                                 (vivo.IND_BALON, balon)):
            mem.sembrar(direccion, bytes([valor]))
        self.sembrar_equipo(mem, lado, orden=orden, cola=cola,
                            restantes=restantes, campos=campos)
        return mem

    def sembrar_equipo(self, mem, lado="local", *, orden=None, cola=(),
                       restantes=255, campos=None, ids=None):
        rec = vivo.REC[lado]
        base = rec + BASE_REL
        datos = bytearray(LARGO_FALSA)

        def indice(rel):
            return rel - BASE_REL

        def poner(rel, valores):
            datos[indice(rel):indice(rel) + len(valores)] = bytes(valores)

        orden = list(range(32)) if orden is None else list(orden)
        ids = [1000 + i for i in range(32)] if ids is None else list(ids)
        for rel in (COPIA_1, COPIA_2, COPIA_3):
            poner(rel, orden)
        for k, ident in enumerate(ids):
            struct.pack_into("<H", datos, indice(vivo.REL_IDS) + 2 * k, ident)

        valores = {
            "profundidad": list(range(1, 12)),
            "lateral": list(range(6, 16)),
            "posicion": [0] + [10] * 10,
            "flechasAtaque": None,
            "actitudDefensiva": [1] * 11,
            "marcaje": [1] * 11,
            "rivalMarcado": [255] * 11,
            "sistemaDefensivo": 0,
            "libero": 0,
            "nivelAtaqueDefensa": 2,
            "lineaDefensiva": 1,
            "zonaPresion": 0,
            "fueraDeJuego": 2,
            "contraataque": 1,
        }
        if campos:
            valores.update(campos)
        for nombre, valor in valores.items():
            if valor is None:
                continue
            if nombre == "flechasAtaquePantalla":
                for c, grupo in enumerate(valor):
                    poner(vivo.REL_FLECHAS_PANTALLA + vivo.PASO_FLECHAS_COPIA * c, grupo)
                continue
            campo = vivo.campo_de(nombre, "principal")
            self.assertIsNotNone(campo, "campo de prueba desconocido: %s" % nombre)
            if campo.get("porCasilla"):
                stride = campo.get("stride", 1)
                if stride == 1:
                    poner(campo["offset"], valor)
                else:
                    ancho = campo.get("bytes", stride)
                    for c, grupo in enumerate(valor):
                        poner(campo["offset"] + c * stride, grupo[:ancho])
            else:
                poner(campo["offset"], [valor])

        # FV7: si el test no fija la copia de pantalla, el juego la mantiene
        # igual que el bloque principal; se siembra el espejo para que el
        # puente lea las mismas flechas.
        if "flechasAtaquePantalla" not in valores and valores.get("flechasAtaque"):
            for c, grupo in enumerate(valores["flechasAtaque"]):
                poner(vivo.REL_FLECHAS_PANTALLA + vivo.PASO_FLECHAS_COPIA * c, grupo)
                poner(vivo.REL_FLECHAS_SELECCION + vivo.PASO_FLECHAS_COPIA * c, grupo)

        for k, (entra, sale) in enumerate(cola):
            poner(vivo.COLA_ENTRA + 2 * k, [entra])
            poner(vivo.COLA_SALE + 2 * k, [sale])
            poner(vivo.COLA_ESPEJO_ENTRA + 2 * k, [entra])
            poner(vivo.COLA_ESPEJO_SALE + 2 * k, [sale])
        poner(vivo.COLA_CONTADOR, [len(cola)])
        poner(vivo.COLA_ESPEJO_CONTADOR, [len(cola)])
        poner(vivo.COLA_RESTANTES, [restantes])

        mem.sembrar(base, bytes(datos))

    # -- atajos

    def aplicar(self, mem, ops, lado="local", **kwargs):
        return vivo.aplicar(mem, lado, ops, **kwargs)

    def byte(self, mem, rel, lado="local"):
        rec = vivo.REC[lado]
        return mem.leer(rec + rel, 1)[0]

    def carpeta(self):
        directorio = tempfile.mkdtemp(prefix="pes5-vivo-")
        self.addCleanup(shutil.rmtree, directorio, ignore_errors=True)
        return directorio


# ------------------------------------------------------------------ estado

class TestEstado(Base):
    def test_previa(self):
        datos = vivo.estado(self.memoria(alineacion=1, partido=0))
        self.assertEqual(datos["momento"], "previa")
        self.assertTrue(datos["puedeEscribir"])
        self.assertEqual(datos["alineacionAbierta"], 1)
        self.assertEqual(datos["partidoEmpezado"], 0)
        self.assertEqual(datos["pausa"], 0)
        self.assertEqual(datos["balonEnJuego"], 0)

    def test_pausa(self):
        datos = vivo.estado(self.memoria(alineacion=1, partido=1, pausa=1))
        self.assertEqual(datos["momento"], "pausa")
        self.assertTrue(datos["puedeEscribir"])

    def test_entretiempo(self):
        datos = vivo.estado(self.memoria(alineacion=1, partido=1, pausa=0))
        self.assertEqual(datos["momento"], "entretiempo")
        self.assertTrue(datos["puedeEscribir"])

    def test_jugando(self):
        datos = vivo.estado(self.memoria(alineacion=0, partido=1, pausa=0, balon=1))
        self.assertEqual(datos["momento"], "jugando")
        self.assertFalse(datos["puedeEscribir"])

    def test_menu(self):
        datos = vivo.estado(self.memoria(alineacion=0, partido=0))
        self.assertEqual(datos["momento"], "menu")
        self.assertFalse(datos["puedeEscribir"])

    def test_menu_pausa_sin_alineacion(self):
        datos = vivo.estado(self.memoria(alineacion=0, partido=1, pausa=1))
        self.assertEqual(datos["momento"], "menu")
        self.assertFalse(datos["puedeEscribir"])

    def test_entretiempo_cerrado_es_menu(self):
        datos = vivo.estado(self.memoria(alineacion=0, partido=1, pausa=0, balon=0))
        self.assertEqual(datos["momento"], "menu")


# ------------------------------------------------------------------ lectura

class TestLectura(Base):
    def test_orden_ids_y_grupos(self):
        mem = self.memoria()
        equipo = vivo.leer_equipo(mem, "local")
        self.assertEqual(equipo["rec"], hex(vivo.REC["local"]))
        self.assertEqual(equipo["orden"], list(range(32)))
        self.assertEqual(equipo["ids"], [1000 + i for i in range(32)])
        self.assertEqual(equipo["titulares"][3], {"casilla": 3, "indice": 3, "id": 1003})
        self.assertEqual(len(equipo["titulares"]), 11)
        self.assertEqual(len(equipo["banca"]), 12)
        self.assertEqual(len(equipo["reservas"]), 9)
        self.assertEqual(equipo["banca"][0]["casilla"], 11)
        self.assertEqual(equipo["reservas"][0]["casilla"], 23)

    def test_campos_del_bloque_principal(self):
        flechas = [[0] * 8 for _ in range(11)]
        flechas[2] = [1, 0, 1, 0, 0, 0, 0, 0]
        mem = self.memoria(campos={"flechasAtaque": flechas})
        campos = vivo.leer_equipo(mem, "local")["campos"]
        self.assertEqual(campos["profundidad"][5], 6)
        self.assertEqual(campos["lateral"][1], 6)
        self.assertEqual(campos["lateral"][10], 15)
        self.assertEqual(campos["posicion"][0], 0)
        self.assertEqual(campos["posicion"][7], 10)
        self.assertEqual(campos["flechasAtaque"][2], [1, 0, 1, 0, 0, 0, 0, 0])
        self.assertEqual(campos["flechasAtaquePantalla"][2], [1, 0, 1, 0, 0, 0, 0, 0])
        self.assertEqual(campos["actitudDefensiva"][0], 1)
        self.assertEqual(campos["marcaje"][0], 1)
        self.assertEqual(campos["rivalMarcado"][0], 255)
        self.assertEqual(campos["sistemaDefensivo"], 0)
        self.assertEqual(campos["libero"], 0)
        self.assertEqual(campos["nivelAtaqueDefensa"], 2)
        self.assertEqual(campos["lineaDefensiva"], 1)
        self.assertEqual(campos["zonaPresion"], 0)
        self.assertEqual(campos["fueraDeJuego"], 2)
        self.assertEqual(campos["contraataque"], 1)

    def test_flechas_de_pantalla_se_leen_de_c2(self):
        # FV7: el minimapa usa c2 (rec+979), que puede diferir del bloque
        # principal (rec+145).
        principal = [[0] * 8 for _ in range(11)]
        principal[3] = [0, 1, 0, 0, 0, 1, 0, 0]        # ↖ + ↘
        pantalla = [[0] * 8 for _ in range(11)]
        pantalla[3] = [0, 0, 1, 0, 0, 0, 1, 0]         # ↑ + ↓
        mem = self.memoria(campos={"flechasAtaque": principal,
                                   "flechasAtaquePantalla": pantalla})
        campos = vivo.leer_equipo(mem, "local")["campos"]
        self.assertEqual(campos["flechasAtaque"][3], [0, 1, 0, 0, 0, 1, 0, 0])
        self.assertEqual(campos["flechasAtaquePantalla"][3], [0, 0, 1, 0, 0, 0, 1, 0])

    def test_cola_y_cambios_restantes(self):
        mem = self.memoria(partido=1, pausa=1, restantes=3,
                           cola=[(13, 11), (14, 12)])
        equipo = vivo.leer_equipo(mem, "local")
        self.assertEqual(equipo["cola"], [{"entra": 13, "sale": 11},
                                          {"entra": 14, "sale": 12}])
        self.assertEqual(equipo["colaDeclarada"], 2)
        self.assertEqual(equipo["cambiosRestantes"], 3)

    def test_cambios_restantes_sin_inicializar(self):
        mem = self.memoria(restantes=255)
        equipo = vivo.leer_equipo(mem, "local")
        self.assertIsNone(equipo["cambiosRestantes"])
        self.assertEqual(equipo["cambiosRestantesByte"], 255)

    def test_orden_no_identidad(self):
        mem = self.memoria(orden=list(reversed(range(32))))
        equipo = vivo.leer_equipo(mem, "local")
        self.assertEqual(equipo["titulares"][0]["indice"], 31)
        self.assertEqual(equipo["titulares"][0]["id"], 1031)

    def test_cabecera_es_indice_con_id_y_casilla(self):
        # El índice 11 (id 1011) está en la casilla 9: capitán y penal lo
        # guardan como índice, no como casilla.
        orden = list(range(32))
        orden[9], orden[11] = 11, 9
        mem = self.memoria(orden=orden)
        rec = vivo.REC["local"]
        mem.sembrar(rec + 111, bytes([11]))
        mem.sembrar(rec + 110, bytes([11]))
        cabecera = vivo.leer_equipo(mem, "local")["cabecera"]
        self.assertEqual(cabecera["capitan"], {"indice": 11, "id": 1011, "casilla": 9})
        self.assertEqual(cabecera["penal"], {"indice": 11, "id": 1011, "casilla": 9})
        self.assertEqual(cabecera["cornerIzquierdo"], {"indice": 0, "id": 1000, "casilla": 0})


# ------------------------------------------------------------------ intercambiar

class TestIntercambiar(Base):
    def test_previa_escribe_las_tres_copias(self):
        mem = self.memoria(alineacion=1, partido=0)
        resultado = self.aplicar(mem, [{"op": "intercambiar", "casillaA": 2, "casillaB": 9}])
        self.assertTrue(resultado["ok"], resultado["errores"])
        esperado = list(range(32))
        esperado[2], esperado[9] = esperado[9], esperado[2]
        for rel in (COPIA_1, COPIA_2, COPIA_3):
            self.assertEqual(orden_de(mem, rel), esperado)
        self.assertEqual(len(resultado["escrito"]), 3)
        self.assertTrue(all(item["coincide"] for item in resultado["escrito"]))
        self.assertTrue(all("antes" in item and "despues" in item for item in resultado["escrito"]))

    def test_titular_con_banca_con_partido_empezado(self):
        mem = self.memoria(alineacion=1, partido=1, pausa=1)
        resultado = self.aplicar(mem, [{"op": "intercambiar", "casillaA": 3, "casillaB": 13}])
        self.assertFalse(resultado["ok"])
        self.assertIn("con el partido empezado los cambios van por la cola",
                      " ".join(resultado["errores"]))
        self.assertEqual(mem.escrituras, [])

    def test_titular_con_titular_permitido(self):
        mem = self.memoria(alineacion=1, partido=1, pausa=1)
        resultado = self.aplicar(mem, [{"op": "intercambiar", "casillaA": 3, "casillaB": 9}])
        self.assertTrue(resultado["ok"], resultado["errores"])
        orden = orden_de(mem)
        self.assertEqual((orden[3], orden[9]), (9, 3))

    def test_banca_con_banca_permitido(self):
        mem = self.memoria(alineacion=1, partido=1, pausa=1)
        resultado = self.aplicar(mem, [{"op": "intercambiar", "casillaA": 13, "casillaB": 20}])
        self.assertTrue(resultado["ok"], resultado["errores"])
        orden = orden_de(mem)
        self.assertEqual((orden[13], orden[20]), (20, 13))

    def test_copias_distintas(self):
        mem = self.memoria()
        rec = vivo.REC["local"]
        mem.sembrar(rec + COPIA_3, bytes([31]))
        resultado = self.aplicar(mem, [{"op": "intercambiar", "casillaA": 1, "casillaB": 2}])
        self.assertFalse(resultado["ok"])
        self.assertIn("copias del orden", " ".join(resultado["errores"]))
        self.assertEqual(mem.escrituras, [])

    def test_casilla_repetida(self):
        mem = self.memoria()
        resultado = self.aplicar(mem, [{"op": "intercambiar", "casillaA": 4, "casillaB": 4}])
        self.assertFalse(resultado["ok"])
        self.assertIn("la misma", " ".join(resultado["errores"]))

    def test_casilla_fuera_de_rango(self):
        mem = self.memoria()
        resultado = self.aplicar(mem, [{"op": "intercambiar", "casillaA": 4, "casillaB": 32}])
        self.assertFalse(resultado["ok"])
        self.assertIn("fuera de rango", " ".join(resultado["errores"]))


# ------------------------------------------------------------------ cambio

class TestCambioPrevia(Base):
    def test_cambio_antes_del_partido_es_intercambio(self):
        mem = self.memoria(alineacion=1, partido=0)
        resultado = self.aplicar(mem, [{"op": "cambio", "entra": 13, "sale": 3}])
        self.assertTrue(resultado["ok"], resultado["errores"])
        esperado = list(range(32))
        esperado[3], esperado[13] = 13, 3
        for rel in (COPIA_1, COPIA_2, COPIA_3):
            self.assertEqual(orden_de(mem, rel), esperado)
        # Antes del partido no se toca la cola.
        self.assertEqual(self.byte(mem, vivo.COLA_CONTADOR), 0)

    def test_cambio_antes_del_partido_con_reserva(self):
        mem = self.memoria(alineacion=1, partido=0)
        resultado = self.aplicar(mem, [{"op": "cambio", "entra": 25, "sale": 3}])
        self.assertTrue(resultado["ok"], resultado["errores"])
        orden = orden_de(mem)
        self.assertEqual((orden[3], orden[25]), (25, 3))


class TestCambioEnPartido(Base):
    def test_primera_pareja(self):
        mem = self.memoria(alineacion=1, partido=1, pausa=1, restantes=3)
        resultado = self.aplicar(mem, [{"op": "cambio", "entra": 13, "sale": 5}])
        self.assertTrue(resultado["ok"], resultado["errores"])
        rec = vivo.REC["local"]
        self.assertEqual(mem.leer(rec + vivo.COLA_ENTRA, 1), bytes([13]))
        self.assertEqual(mem.leer(rec + vivo.COLA_SALE, 1), bytes([5]))
        self.assertEqual(self.byte(mem, vivo.COLA_CONTADOR), 1)
        self.assertEqual(self.byte(mem, vivo.COLA_ESPEJO_ENTRA), 13)
        self.assertEqual(self.byte(mem, vivo.COLA_ESPEJO_SALE), 5)
        self.assertEqual(self.byte(mem, vivo.COLA_ESPEJO_CONTADOR), 1)
        # La cola no toca el orden.
        self.assertEqual(orden_de(mem), list(range(32)))
        self.assertEqual(resultado["salieron"], [5])

    def test_segunda_pareja(self):
        mem = self.memoria(alineacion=1, partido=1, pausa=1, restantes=3)
        resultado = self.aplicar(mem, [{"op": "cambio", "entra": 13, "sale": 5},
                                       {"op": "cambio", "entra": 14, "sale": 6}])
        self.assertTrue(resultado["ok"], resultado["errores"])
        rec = vivo.REC["local"]
        self.assertEqual(mem.leer(rec + vivo.COLA_ENTRA, 1), bytes([13]))
        self.assertEqual(mem.leer(rec + vivo.COLA_SALE, 1), bytes([5]))
        self.assertEqual(mem.leer(rec + vivo.COLA_ENTRA + 2, 1), bytes([14]))
        self.assertEqual(mem.leer(rec + vivo.COLA_SALE + 2, 1), bytes([6]))
        self.assertEqual(self.byte(mem, vivo.COLA_CONTADOR), 2)
        self.assertEqual(self.byte(mem, vivo.COLA_ESPEJO_ENTRA + 2), 14)
        self.assertEqual(self.byte(mem, vivo.COLA_ESPEJO_SALE + 2), 6)
        self.assertEqual(self.byte(mem, vivo.COLA_ESPEJO_CONTADOR), 2)
        self.assertEqual(resultado["salieron"], [5, 6])

    def test_reserva_no_entra(self):
        mem = self.memoria(alineacion=1, partido=1, pausa=1, restantes=3)
        resultado = self.aplicar(mem, [{"op": "cambio", "entra": 25, "sale": 5}])
        self.assertFalse(resultado["ok"])
        self.assertIn("banca", " ".join(resultado["errores"]))
        self.assertEqual(mem.escrituras, [])

    def test_el_que_sale_tiene_que_ser_titular(self):
        mem = self.memoria(alineacion=1, partido=1, pausa=1, restantes=3)
        resultado = self.aplicar(mem, [{"op": "cambio", "entra": 13, "sale": 14}])
        self.assertFalse(resultado["ok"])
        self.assertIn("titulares", " ".join(resultado["errores"]))

    def test_ya_en_cola(self):
        mem = self.memoria(alineacion=1, partido=1, pausa=1, restantes=3)
        primero = self.aplicar(mem, [{"op": "cambio", "entra": 13, "sale": 5}])
        self.assertTrue(primero["ok"], primero["errores"])
        segundo = self.aplicar(mem, [{"op": "cambio", "entra": 13, "sale": 6}])
        self.assertFalse(segundo["ok"])
        self.assertIn("ya está en la cola", " ".join(segundo["errores"]))

    def test_salio_antes(self):
        mem = self.memoria(alineacion=1, partido=1, pausa=1, restantes=3)
        resultado = self.aplicar(mem, [{"op": "cambio", "entra": 14, "sale": 6}],
                                 salieron=[6])
        self.assertFalse(resultado["ok"])
        self.assertIn("ya salió antes", " ".join(resultado["errores"]))
        self.assertEqual(mem.escrituras, [])

    def test_salieron_invalido(self):
        mem = self.memoria(alineacion=1, partido=1, pausa=1, restantes=3)
        resultado = self.aplicar(mem, [{"op": "cambio", "entra": 13, "sale": 5}],
                                 salieron=["x"])
        self.assertFalse(resultado["ok"])
        self.assertIn("salieron", " ".join(resultado["errores"]))
        self.assertEqual(mem.escrituras, [])

    def test_sin_cambios_restantes(self):
        mem = self.memoria(alineacion=1, partido=1, pausa=1, restantes=0)
        resultado = self.aplicar(mem, [{"op": "cambio", "entra": 13, "sale": 5}])
        self.assertFalse(resultado["ok"])
        self.assertIn("no quedan cambios", " ".join(resultado["errores"]))

    def test_restantes_sin_inicializar(self):
        mem = self.memoria(alineacion=1, partido=1, pausa=1, restantes=255)
        resultado = self.aplicar(mem, [{"op": "cambio", "entra": 13, "sale": 5}])
        self.assertFalse(resultado["ok"])
        mensaje = " ".join(resultado["errores"])
        self.assertIn("rec-42", mensaje)
        self.assertIn("255", mensaje)
        self.assertIn("Cambios", mensaje)

    def test_cola_llena(self):
        parejas = [(11 + k, 3 + k) for k in range(vivo.COLA_MAX)]
        mem = self.memoria(alineacion=1, partido=1, pausa=1, restantes=7, cola=parejas)
        resultado = self.aplicar(mem, [{"op": "cambio", "entra": 20, "sale": 0}])
        self.assertFalse(resultado["ok"])
        self.assertIn("cola ya tiene", " ".join(resultado["errores"]))

    def test_indice_fuera_del_orden(self):
        mem = self.memoria(alineacion=1, partido=1, pausa=1, restantes=3,
                           orden=list(range(1, 32)) + [0])
        resultado = self.aplicar(mem, [{"op": "cambio", "entra": 13, "sale": 5}])
        self.assertTrue(resultado["ok"], resultado["errores"])
        self.assertEqual(resultado["salieron"], [5])


# ------------------------------------------------------------------ campo

class TestCampo(Base):
    def test_campo_escalar(self):
        mem = self.memoria()
        resultado = self.aplicar(mem, [{"op": "campo", "nombre": "nivelAtaqueDefensa", "valor": 3}])
        self.assertTrue(resultado["ok"], resultado["errores"])
        self.assertEqual(self.byte(mem, 278), 3)

    def test_campo_por_casilla(self):
        mem = self.memoria()
        resultado = self.aplicar(mem, [{"op": "campo", "nombre": "lateral",
                                        "casilla": 4, "valor": 42}])
        self.assertTrue(resultado["ok"], resultado["errores"])
        self.assertEqual(self.byte(mem, 123 + 3), 42)

    def test_campo_flechas(self):
        mem = self.memoria()
        resultado = self.aplicar(mem, [{"op": "campo", "nombre": "flechasAtaque",
                                        "casilla": 2, "indice": 3, "valor": 1}])
        self.assertTrue(resultado["ok"], resultado["errores"])
        self.assertEqual(self.byte(mem, 145 + 2 * 9 + 3), 1)
        # FV7: se escriben también la copia de pantalla (c2) y la seleccionada (c3).
        self.assertEqual(self.byte(mem, vivo.REL_FLECHAS_PANTALLA + 2 * 9 + 3), 1)
        self.assertEqual(self.byte(mem, vivo.REL_FLECHAS_SELECCION + 2 * 9 + 3), 1)

    def test_flechas_no_tocan_el_byte_8_del_bloque(self):
        # FV20F: el 9.º byte de cada bloque no es una flecha; ni al escribir una
        # dirección ni al limpiar las copias se debe tocar.
        mem = self.memoria()
        rec = vivo.REC["local"]
        mem.escribir(rec + 145 + 2 * 9 + 8, b"\x7f")
        mem.escribir(rec + vivo.REL_FLECHAS_PANTALLA + 2 * 9 + 8, b"\x7f")
        resultado = self.aplicar(mem, [{"op": "campo", "nombre": "flechasAtaque",
                                        "casilla": 2, "indice": 3, "valor": 1}])
        self.assertTrue(resultado["ok"], resultado["errores"])
        self.assertEqual(self.byte(mem, 145 + 2 * 9 + 8), 0x7f)
        self.assertEqual(self.byte(mem, vivo.REL_FLECHAS_PANTALLA + 2 * 9 + 8), 0x7f)

    def test_campo_bloque_a(self):
        mem = self.memoria()
        resultado = self.aplicar(mem, [{"op": "campo", "nombre": "nivelAtaqueDefensa",
                                        "bloque": "A", "valor": 1}])
        self.assertTrue(resultado["ok"], resultado["errores"])
        self.assertEqual(self.byte(mem, 449), 1)
        self.assertEqual(self.byte(mem, 278), 2)

    def test_campo_cabecera(self):
        mem = self.memoria()
        resultado = self.aplicar(mem, [{"op": "campo", "nombre": "capitan",
                                        "bloque": "cabecera", "valor": 6}])
        self.assertTrue(resultado["ok"], resultado["errores"])
        self.assertEqual(self.byte(mem, 111), 6)
        self.assertEqual(len(resultado["escrito"]), 1)

    def test_campo_cabecera_rechaza_campos_de_otros_bloques(self):
        mem = self.memoria()
        resultado = self.aplicar(mem, [{"op": "campo", "nombre": "nivelAtaqueDefensa",
                                        "bloque": "cabecera", "valor": 1}])
        self.assertFalse(resultado["ok"])
        self.assertIn("cabecera", " ".join(resultado["errores"]))
        self.assertEqual(mem.escrituras, [])

    def test_campo_cabecera_sin_bloque_resuelve_a_cabecera(self):
        # «capitan» solo existe en la cabecera: sin bloque se resuelve ahí y se
        # valida como índice de plantel de un titular (VIVO3/VIVO4).
        orden = list(range(32))
        orden[9], orden[11] = 11, 9
        mem = self.memoria(orden=orden)
        resultado = self.aplicar(mem, [{"op": "campo", "nombre": "capitan", "valor": 11}])
        self.assertTrue(resultado["ok"], resultado["errores"])
        self.assertEqual(self.byte(mem, 111), 11)
        self.assertEqual(resultado["escrito"][0]["dir"], hex(vivo.REC["local"] + 111))

    def test_campo_del_bloque_principal_sin_bloque_no_va_a_la_cabecera(self):
        mem = self.memoria()
        resultado = self.aplicar(mem, [{"op": "campo", "nombre": "nivelAtaqueDefensa", "valor": 1}])
        self.assertTrue(resultado["ok"], resultado["errores"])
        self.assertEqual(self.byte(mem, 278), 1)
        self.assertEqual(self.byte(mem, 105), 0)  # modoEstrategia intacto

    def test_campo_estrategia_boton(self):
        mem = self.memoria()
        resultado = self.aplicar(mem, [
            {"op": "campo", "nombre": "estrategiaBoton", "bloque": "cabecera",
             "indice": 2, "valor": 9}])
        self.assertTrue(resultado["ok"], resultado["errores"])
        self.assertEqual(self.byte(mem, 102), 9)
        self.assertEqual(resultado["escrito"][0]["dir"], hex(vivo.REC["local"] + 102))

    def test_campo_estrategia_boton_valor_13_es_error(self):
        mem = self.memoria()
        resultado = self.aplicar(mem, [
            {"op": "campo", "nombre": "estrategiaBoton", "bloque": "cabecera",
             "indice": 0, "valor": 13}])
        self.assertFalse(resultado["ok"])
        self.assertIn("no válido", " ".join(resultado["errores"]))
        self.assertEqual(mem.escrituras, [])
        self.assertEqual(self.byte(mem, 100), 0)

    def test_campo_estrategia_boton_indice_fuera_de_rango(self):
        mem = self.memoria()
        resultado = self.aplicar(mem, [
            {"op": "campo", "nombre": "estrategiaBoton", "bloque": "cabecera",
             "indice": 4, "valor": 9}])
        self.assertFalse(resultado["ok"])
        self.assertIn("indice", " ".join(resultado["errores"]))
        self.assertEqual(mem.escrituras, [])

    def test_campo_modo_estrategia(self):
        mem = self.memoria()
        for valor in (0, 1):
            with self.subTest(valor=valor):
                resultado = self.aplicar(mem, [
                    {"op": "campo", "nombre": "modoEstrategia", "bloque": "cabecera",
                     "valor": valor}])
                self.assertTrue(resultado["ok"], resultado["errores"])
                self.assertEqual(self.byte(mem, 105), valor)
        resultado = self.aplicar(mem, [
            {"op": "campo", "nombre": "modoEstrategia", "bloque": "cabecera", "valor": 2}])
        self.assertFalse(resultado["ok"])
        self.assertIn("no válido", " ".join(resultado["errores"]))
        self.assertEqual(self.byte(mem, 105), 1)

    def test_campo_cabecera_desconocido104_es_error(self):
        mem = self.memoria()
        casos = (
            {"op": "campo", "nombre": "desconocido104", "bloque": "cabecera", "valor": 1},
            {"op": "campo", "nombre": "desconocido104", "valor": 1},
        )
        for caso in casos:
            with self.subTest(caso=caso):
                resultado = self.aplicar(mem, [caso])
                self.assertFalse(resultado["ok"])
                self.assertIn("desconocido104", " ".join(resultado["errores"]))
        self.assertEqual(mem.escrituras, [])

    def test_campo_invalido(self):
        mem = self.memoria()
        casos = [
            {"op": "campo", "nombre": "nivelAtaqueDefensa", "valor": 9},
            {"op": "campo", "nombre": "profundidad", "casilla": 5, "valor": 0},
            {"op": "campo", "nombre": "profundidad", "casilla": 11, "valor": 5},
            {"op": "campo", "nombre": "orden", "valor": 0},
            {"op": "campo", "nombre": "idsPlantel", "valor": 0},
            {"op": "campo", "nombre": "noExiste", "valor": 0},
            {"op": "campo", "nombre": "lateral", "casilla": 0, "valor": 7},
            {"op": "campo", "nombre": "lateral", "casilla": 1, "valor": 5},
            {"op": "campo", "nombre": "nivelAtaqueDefensa", "valor": 1, "casilla": 2},
            {"op": "campo", "nombre": "flechasAtaque", "casilla": 2, "valor": 1},
            {"op": "campo", "nombre": "flechasAtaque", "casilla": 11, "indice": 0, "valor": 1},
            {"op": "campo", "nombre": "flechasAtaque", "casilla": 2, "indice": 8, "valor": 1},
            {"op": "campo", "nombre": "nivelAtaqueDefensa", "bloque": "C", "valor": 1},
            {"op": "campo", "nombre": "capitan", "bloque": "cabecera", "valor": 32},
            {"op": "campo", "nombre": "nivelAtaqueDefensa"},
            {"op": "campo", "nombre": ""},
        ]
        for caso in casos:
            with self.subTest(caso=caso):
                resultado = self.aplicar(mem, [caso])
                self.assertFalse(resultado["ok"], caso)
        self.assertEqual(mem.escrituras, [])

    def test_operacion_desconocida(self):
        mem = self.memoria()
        for ops in ([{"op": "borrar", "casilla": 1}], ["hola"], [{"casilla": 1}], []):
            with self.subTest(ops=ops):
                resultado = self.aplicar(mem, ops)
                self.assertFalse(resultado["ok"])
        self.assertEqual(mem.escrituras, [])

    def test_validar_no_escribe(self):
        mem = self.memoria()
        revision = vivo.validar(mem, "local", [
            {"op": "campo", "nombre": "nivelAtaqueDefensa", "valor": 1},
            {"op": "intercambiar", "casillaA": 1, "casillaB": 2},
        ])
        self.assertTrue(revision["ok"], revision["errores"])
        self.assertEqual(mem.escrituras, [])
        self.assertEqual(len(revision["escrituras"]), 4)


# ------------------------------------------------------------------ coherencia

# PT en la 0, CT en las 1..7 y CCD (código 10) en las 8..10.
CT = [0] + [1] * 7 + [10] * 3


class TestCoherencia(Base):
    def poner_campo(self, mem, nombre, bloque, valor, casilla=None, lado="local"):
        campo = vivo.campo_de(nombre, bloque)
        self.assertIsNotNone(campo, "%s/%s" % (nombre, bloque))
        direccion = vivo.REC[lado] + campo["offset"] + (casilla or 0)
        mem.sembrar(direccion, bytes([valor]))

    def poner_cabecera(self, mem, nombre, valor, lado="local"):
        self.poner_campo(mem, nombre, "cabecera", valor, lado=lado)

    # -- sistema Líbero y líbero

    def test_sistema_libero_con_libero_cero(self):
        # El fallo del juego: escribir solo el sistema deja al arquero (casilla 0)
        # como líbero.
        mem = self.memoria()
        self.assertEqual(self.byte(mem, 277), 0)
        resultado = self.aplicar(mem, [{"op": "campo", "nombre": "sistemaDefensivo", "valor": 1}])
        self.assertFalse(resultado["ok"])
        mensaje = " ".join(resultado["errores"])
        self.assertIn("con sistema Líbero el líbero tiene que ser un CT titular (casillas 1–10)",
                      mensaje)
        self.assertIn("casilla 0", mensaje)
        self.assertEqual(mem.escrituras, [])
        self.assertEqual(self.byte(mem, 276), 0)

    def test_sistema_libero_con_libero_valido_en_el_mismo_lote(self):
        mem = self.memoria(campos={"posicion": CT})
        resultado = self.aplicar(mem, [
            {"op": "campo", "nombre": "sistemaDefensivo", "valor": 1},
            {"op": "campo", "nombre": "libero", "valor": 3},
        ])
        self.assertTrue(resultado["ok"], resultado["errores"])
        self.assertEqual(self.byte(mem, 276), 1)
        self.assertEqual(self.byte(mem, 277), 3)

    def test_libero_en_casilla_no_ct(self):
        mem = self.memoria(campos={"posicion": CT})
        resultado = self.aplicar(mem, [
            {"op": "campo", "nombre": "sistemaDefensivo", "valor": 1},
            {"op": "campo", "nombre": "libero", "valor": 8},
        ])
        self.assertFalse(resultado["ok"])
        mensaje = " ".join(resultado["errores"])
        self.assertIn("con sistema Líbero", mensaje)
        self.assertIn("casilla 8 con código de posición 10", mensaje)
        self.assertEqual(mem.escrituras, [])
        self.assertEqual(self.byte(mem, 276), 0)

    def test_libero_en_la_banca(self):
        mem = self.memoria(campos={"posicion": CT})
        resultado = self.aplicar(mem, [
            {"op": "campo", "nombre": "sistemaDefensivo", "valor": 1},
            {"op": "campo", "nombre": "libero", "valor": 11},
        ])
        self.assertFalse(resultado["ok"])
        self.assertIn("casilla 11", " ".join(resultado["errores"]))
        self.assertEqual(mem.escrituras, [])

    def test_libero_con_codigo_lib_valido(self):
        posiciones = list(CT)
        posiciones[5] = 4  # la casilla 5 ya tiene LIB en el bloque principal
        mem = self.memoria(campos={"posicion": posiciones})
        resultado = self.aplicar(mem, [
            {"op": "campo", "nombre": "sistemaDefensivo", "valor": 1},
            {"op": "campo", "nombre": "libero", "valor": 5},
        ])
        self.assertTrue(resultado["ok"], resultado["errores"])
        self.assertEqual(self.byte(mem, 277), 5)

    def test_libero_escrito_con_otro_sistema_casilla_no_ct(self):
        mem = self.memoria(campos={"posicion": CT})
        resultado = self.aplicar(mem, [{"op": "campo", "nombre": "libero", "valor": 8}])
        self.assertFalse(resultado["ok"])
        mensaje = " ".join(resultado["errores"])
        self.assertIn("el líbero tiene que ser un CT titular (casillas 1–10)", mensaje)
        self.assertNotIn("con sistema Líbero", mensaje)
        self.assertEqual(mem.escrituras, [])

    def test_libero_escrito_con_otro_sistema_valido(self):
        mem = self.memoria(campos={"posicion": CT})
        resultado = self.aplicar(mem, [{"op": "campo", "nombre": "libero", "valor": 1}])
        self.assertTrue(resultado["ok"], resultado["errores"])
        self.assertEqual(self.byte(mem, 276), 0)
        self.assertEqual(self.byte(mem, 277), 1)

    def test_libero_invalido_preexistente_no_bloquea_marcaje(self):
        # Sistema Líbero con el líbero preexistente en una casilla no CT: un
        # lote que solo cambia el marcaje no se bloquea (VIVO3). El marcaje al
        # hombre incluye su rival en el mismo lote (MARCAJE_B).
        posiciones = list(CT)
        posiciones[8] = 9  # DI: no es CT ni LIB
        mem = self.memoria(campos={"posicion": posiciones, "sistemaDefensivo": 1, "libero": 8})
        resultado = self.aplicar(mem, [
            {"op": "campo", "nombre": "marcaje", "casilla": 4, "valor": 2},
            {"op": "campo", "nombre": "rivalMarcado", "casilla": 4, "valor": 7},
        ])
        self.assertTrue(resultado["ok"], resultado["errores"])
        self.assertEqual(self.byte(mem, 254 + 4), 2)
        self.assertEqual(self.byte(mem, 265 + 4), 7)
        self.assertEqual(self.byte(mem, 277), 8)
        self.assertEqual(self.byte(mem, 276), 1)

    def test_sistema_libero_tocado_con_libero_invalido_preexistente(self):
        # El mismo estado, pero el lote toca sistemaDefensivo: el líbero final
        # (preexistente) se revalida y el lote se rechaza.
        posiciones = list(CT)
        posiciones[8] = 9
        mem = self.memoria(campos={"posicion": posiciones, "sistemaDefensivo": 0, "libero": 8})
        resultado = self.aplicar(mem, [{"op": "campo", "nombre": "sistemaDefensivo", "valor": 1}])
        self.assertFalse(resultado["ok"])
        mensaje = " ".join(resultado["errores"])
        self.assertIn("con sistema Líbero", mensaje)
        self.assertIn("casilla 8", mensaje)
        self.assertEqual(mem.escrituras, [])
        self.assertEqual(self.byte(mem, 276), 0)

    def test_libero_invalido_preexistente_con_cambio_en_partido(self):
        # Un cambio en partido no toca el orden: el líbero preexistente no se
        # vuelve a validar.
        posiciones = list(CT)
        posiciones[8] = 9
        mem = self.memoria(partido=1, pausa=1, restantes=3,
                           campos={"posicion": posiciones, "sistemaDefensivo": 1, "libero": 8})
        resultado = self.aplicar(mem, [{"op": "cambio", "entra": 13, "sale": 5}])
        self.assertTrue(resultado["ok"], resultado["errores"])
        self.assertEqual(self.byte(mem, vivo.COLA_ENTRA), 13)

    def test_sistema_libero_en_la_alineacion_a(self):
        mem = self.memoria()
        resultado = self.aplicar(mem, [{"op": "campo", "nombre": "sistemaDefensivo",
                                        "bloque": "A", "valor": 1}])
        self.assertFalse(resultado["ok"])
        mensaje = " ".join(resultado["errores"])
        self.assertIn("Alineación A", mensaje)
        self.assertIn("con sistema Líbero", mensaje)
        self.assertEqual(mem.escrituras, [])
        self.assertEqual(self.byte(mem, 447), 0)

    def test_sistema_libero_valido_en_la_alineacion_a(self):
        mem = self.memoria()
        for casilla in range(1, 11):
            self.poner_campo(mem, "posicion", "A", 1, casilla=casilla)
        self.poner_campo(mem, "posicion", "A", 0, casilla=0)
        resultado = self.aplicar(mem, [
            {"op": "campo", "nombre": "sistemaDefensivo", "bloque": "A", "valor": 1},
            {"op": "campo", "nombre": "libero", "bloque": "A", "valor": 2},
        ])
        self.assertTrue(resultado["ok"], resultado["errores"])
        self.assertEqual(self.byte(mem, 447), 1)
        self.assertEqual(self.byte(mem, 448), 2)
        self.assertEqual(self.byte(mem, 276), 0)

    # -- capitán y lanzadores (índice de plantel, no casilla)

    def test_capitan_indice_titular_en_casilla_distinta(self):
        # El índice 11 está en la casilla 9 (titular): es válido aunque 11 > 10.
        orden = list(range(32))
        orden[9], orden[11] = 11, 9
        mem = self.memoria(orden=orden)
        resultado = self.aplicar(mem, [{"op": "campo", "nombre": "capitan",
                                        "bloque": "cabecera", "valor": 11}])
        self.assertTrue(resultado["ok"], resultado["errores"])
        self.assertEqual(self.byte(mem, 111), 11)

    def test_capitan_indice_de_banca_es_error(self):
        mem = self.memoria()  # orden identidad: el índice 13 está en la casilla 13
        resultado = self.aplicar(mem, [{"op": "campo", "nombre": "capitan",
                                        "bloque": "cabecera", "valor": 13}])
        self.assertFalse(resultado["ok"])
        mensaje = " ".join(resultado["errores"])
        self.assertIn("capitán", mensaje)
        self.assertIn("titular", mensaje)
        self.assertIn("casilla 13", mensaje)
        self.assertEqual(mem.escrituras, [])
        self.assertEqual(self.byte(mem, 111), 0)

    def test_capitan_preexistente_en_banca_no_bloquea_el_lote(self):
        # El caso real: el juego dejó el capitán (11, Bade) en una casilla de
        # titular tras el cambio; un lote que no lo toca no se rechaza.
        mem = self.memoria(partido=1, pausa=1)
        self.poner_cabecera(mem, "capitan", 11)  # identidad: 11 está en la banca
        self.poner_cabecera(mem, "penal", 11)
        resultado = self.aplicar(mem, [
            {"op": "intercambiar", "casillaA": 3, "casillaB": 9},
        ])
        self.assertTrue(resultado["ok"], resultado["errores"])
        self.assertEqual(self.byte(mem, 111), 11)
        self.assertEqual(self.byte(mem, 110), 11)

    def test_capitan_preexistente_en_banca_no_bloquea_un_campo(self):
        mem = self.memoria()
        self.poner_cabecera(mem, "capitan", 12)
        self.poner_cabecera(mem, "penal", 13)
        resultado = self.aplicar(mem, [{"op": "campo",
                                        "nombre": "nivelAtaqueDefensa", "valor": 1}])
        self.assertTrue(resultado["ok"], resultado["errores"])
        self.assertEqual(self.byte(mem, 278), 1)
        self.assertEqual(self.byte(mem, 111), 12)

    def test_lanzador_indice_de_banca_es_error(self):
        mem = self.memoria()
        resultado = self.aplicar(mem, [{"op": "campo", "nombre": "penal",
                                        "bloque": "cabecera", "valor": 11}])
        self.assertFalse(resultado["ok"])
        mensaje = " ".join(resultado["errores"])
        self.assertIn("penales", mensaje)
        self.assertIn("titular", mensaje)
        self.assertEqual(mem.escrituras, [])

    def test_lanzador_indice_fuera_del_orden(self):
        # Datos corruptos: un orden de 32 bytes al que le falta el índice 5.
        orden = list(range(32))
        orden[5] = 31
        mem = self.memoria(orden=orden)
        resultado = self.aplicar(mem, [{"op": "campo", "nombre": "cornerDerecho",
                                        "bloque": "cabecera", "valor": 5}])
        self.assertFalse(resultado["ok"])
        self.assertIn("no está en el orden", " ".join(resultado["errores"]))
        self.assertEqual(mem.escrituras, [])

    def test_capitan_y_lanzadores_en_rango(self):
        mem = self.memoria()
        resultado = self.aplicar(mem, [
            {"op": "campo", "nombre": "capitan", "bloque": "cabecera", "valor": 0},
            {"op": "campo", "nombre": "cornerIzquierdo", "bloque": "cabecera", "valor": 10},
            {"op": "campo", "nombre": "penal", "bloque": "cabecera", "valor": 5},
        ])
        self.assertTrue(resultado["ok"], resultado["errores"])
        self.assertEqual(self.byte(mem, 111), 0)
        self.assertEqual(self.byte(mem, 106), 10)
        self.assertEqual(self.byte(mem, 110), 5)

    # -- rival marcado

    def test_rival_marcado_255_es_ninguno(self):
        mem = self.memoria()
        resultado = self.aplicar(mem, [{"op": "campo", "nombre": "rivalMarcado",
                                        "casilla": 4, "valor": 255}])
        self.assertTrue(resultado["ok"], resultado["errores"])
        self.assertEqual(self.byte(mem, 265 + 4), 255)

    def test_rival_marcado_once_es_error(self):
        mem = self.memoria()
        resultado = self.aplicar(mem, [{"op": "campo", "nombre": "rivalMarcado",
                                        "casilla": 4, "valor": 11}])
        self.assertFalse(resultado["ok"])
        mensaje = " ".join(resultado["errores"])
        self.assertIn("rival marcado de la casilla 4", mensaje)
        self.assertIn("255", mensaje)
        self.assertEqual(mem.escrituras, [])
        self.assertEqual(self.byte(mem, 265 + 4), 255)

    def test_rival_marcado_sembrado_fuera_de_rango(self):
        mem = self.memoria()
        self.poner_campo(mem, "rivalMarcado", "principal", 200, casilla=7)
        revision = vivo.validar(mem, "local", [
            {"op": "intercambiar", "casillaA": 1, "casillaB": 2}])
        self.assertFalse(revision["ok"])
        self.assertIn("casilla 7", " ".join(revision["errores"]))
        self.assertEqual(revision["escrituras"], [])

    # -- intercambiar

    def test_intercambio_no_se_bloquea_con_libero_valido(self):
        mem = self.memoria(partido=1, pausa=1,
                           campos={"posicion": CT, "sistemaDefensivo": 1, "libero": 3})
        resultado = self.aplicar(mem, [{"op": "intercambiar", "casillaA": 3, "casillaB": 9}])
        self.assertTrue(resultado["ok"], resultado["errores"])
        orden = orden_de(mem)
        self.assertEqual((orden[3], orden[9]), (9, 3))
        self.assertEqual(self.byte(mem, 277), 3)

    def test_intercambio_con_libero_fuera_de_ct(self):
        posiciones = list(CT)
        posiciones[8] = 9  # DI: no es CT ni LIB
        mem = self.memoria(campos={"posicion": posiciones, "sistemaDefensivo": 1, "libero": 8})
        resultado = self.aplicar(mem, [{"op": "intercambiar", "casillaA": 8, "casillaB": 9}])
        self.assertFalse(resultado["ok"])
        self.assertIn("con sistema Líbero", " ".join(resultado["errores"]))
        self.assertEqual(mem.escrituras, [])
        self.assertEqual(orden_de(mem), list(range(32)))

    def test_intercambio_y_libero_no_ct_en_el_mismo_lote(self):
        # El intercambio por sí solo no mueve la casilla del líbero (el juego
        # sigue la casilla): el lote se rechaza porque el líbero final queda en
        # una casilla que no es CT, y no se escribe nada, ni el intercambio.
        mem = self.memoria(campos={"posicion": CT})
        resultado = self.aplicar(mem, [
            {"op": "intercambiar", "casillaA": 3, "casillaB": 9},
            {"op": "campo", "nombre": "sistemaDefensivo", "valor": 1},
            {"op": "campo", "nombre": "libero", "valor": 9},
        ])
        self.assertFalse(resultado["ok"])
        self.assertIn("con sistema Líbero", " ".join(resultado["errores"]))
        self.assertEqual(mem.escrituras, [])
        self.assertEqual(orden_de(mem), list(range(32)))


# ------------------------------------------------------------------ todo o nada

class TestTodoONada(Base):
    def test_una_invalida_no_escribe_ninguna(self):
        mem = self.memoria()
        resultado = self.aplicar(mem, [
            {"op": "campo", "nombre": "nivelAtaqueDefensa", "valor": 1},
            {"op": "campo", "nombre": "nivelAtaqueDefensa", "valor": 99},
        ])
        self.assertFalse(resultado["ok"])
        self.assertEqual(mem.escrituras, [])
        self.assertEqual(self.byte(mem, 278), 2)

    def test_intercambio_y_campo_con_error(self):
        mem = self.memoria()
        resultado = self.aplicar(mem, [
            {"op": "intercambiar", "casillaA": 1, "casillaB": 2},
            {"op": "campo", "nombre": "nivelAtaqueDefensa", "valor": 99},
        ])
        self.assertFalse(resultado["ok"])
        self.assertEqual(mem.escrituras, [])
        self.assertEqual(orden_de(mem), list(range(32)))


# ------------------------------------------------------------------ cerrada

class TestAlineacionCerrada(Base):
    def test_no_escribe_sin_alineacion(self):
        mem = self.memoria(alineacion=0, partido=1, pausa=1, balon=0)
        resultado = self.aplicar(mem, [{"op": "campo", "nombre": "nivelAtaqueDefensa", "valor": 1}])
        self.assertFalse(resultado["ok"])
        self.assertTrue(resultado["cerrada"])
        self.assertIn("abre la pantalla de alineación", " ".join(resultado["errores"]))
        self.assertEqual(mem.escrituras, [])
        self.assertEqual(self.byte(mem, 278), 2)

    def test_forzar_escribe(self):
        mem = self.memoria(alineacion=0, partido=1, pausa=1)
        resultado = self.aplicar(mem, [{"op": "campo", "nombre": "nivelAtaqueDefensa", "valor": 1}],
                                 forzar=True)
        self.assertTrue(resultado["ok"], resultado["errores"])
        self.assertEqual(self.byte(mem, 278), 1)


# ------------------------------------------------------------------ vigilancia

class TestVigilar(Base):
    def test_una_vuelta(self):
        mem = self.memoria(alineacion=1, partido=0)
        carpeta = self.carpeta()
        pendientes = os.path.join(carpeta, "pendientes")
        os.makedirs(pendientes)
        escribir_json(os.path.join(pendientes, "a1.json"), {
            "id": "a1", "lado": "local",
            "ops": [{"op": "cambio", "entra": 13, "sale": 3}],
        })
        escribir_json(os.path.join(pendientes, "b2.json"), {
            "id": "b2", "lado": "local",
            "ops": [{"op": "campo", "nombre": "nivelAtaqueDefensa", "valor": 9}],
        })

        resumen = vivo.vigilar(mem, carpeta, vueltas=1, intervalo=0)

        self.assertEqual(len(resumen), 1)
        self.assertTrue(resumen[0]["alineacionAbierta"])
        self.assertEqual(len(resumen[0]["procesados"]), 2)
        self.assertEqual(os.listdir(pendientes), [])
        hechos = os.path.join(carpeta, "hechos")
        rechazados = os.path.join(carpeta, "rechazados")
        self.assertTrue(os.path.exists(os.path.join(hechos, "a1.pendiente.json")))
        resultado = leer_json(os.path.join(hechos, "a1.resultado.json"))
        self.assertTrue(resultado["ok"])
        self.assertEqual(len(resultado["escrito"]), 3)
        self.assertTrue(os.path.exists(os.path.join(rechazados, "b2.pendiente.json")))
        rechazo = leer_json(os.path.join(rechazados, "b2.resultado.json"))
        self.assertFalse(rechazo["ok"])
        self.assertTrue(rechazo["errores"])
        self.assertTrue(os.path.exists(os.path.join(carpeta, "estado.json")))
        with open(os.path.join(carpeta, "agente.log"), "r", encoding="utf-8") as f:
            log = f.read()
        self.assertIn("a1: aplicado", log)
        self.assertIn("b2: rechazado", log)

    def test_json_invalido(self):
        mem = self.memoria(alineacion=1, partido=0)
        carpeta = self.carpeta()
        pendientes = os.path.join(carpeta, "pendientes")
        os.makedirs(pendientes)
        with open(os.path.join(pendientes, "roto.json"), "w", encoding="utf-8") as f:
            f.write("{no es json")
        vivo.vigilar(mem, carpeta, vueltas=1, intervalo=0)
        self.assertTrue(os.path.exists(os.path.join(carpeta, "rechazados", "roto.resultado.json")))

    def test_cerrada_no_toca_pendientes(self):
        mem = self.memoria(alineacion=0, partido=1, balon=1)
        carpeta = self.carpeta()
        pendientes = os.path.join(carpeta, "pendientes")
        os.makedirs(pendientes)
        escribir_json(os.path.join(pendientes, "a1.json"), {
            "id": "a1", "lado": "local",
            "ops": [{"op": "cambio", "entra": 13, "sale": 3}],
        })
        resumen = vivo.vigilar(mem, carpeta, vueltas=1, intervalo=0)
        self.assertFalse(resumen[0]["alineacionAbierta"])
        self.assertEqual(os.listdir(pendientes), ["a1.json"])
        self.assertEqual(mem.escrituras, [])

    def test_guarda_y_reinicia_salidos(self):
        mem = self.memoria(alineacion=1, partido=1, pausa=1, restantes=3)
        carpeta = self.carpeta()
        pendientes = os.path.join(carpeta, "pendientes")
        os.makedirs(pendientes)
        escribir_json(os.path.join(pendientes, "c1.json"), {
            "id": "c1", "lado": "local",
            "ops": [{"op": "cambio", "entra": 13, "sale": 5}],
        })
        vivo.vigilar(mem, carpeta, vueltas=1, intervalo=0)
        ruta_estado = os.path.join(carpeta, "estado.json")
        datos = leer_json(ruta_estado)
        self.assertTrue(datos["partidoEmpezado"])
        self.assertEqual(datos["salieron"]["local"], [5])

        # El partido termina: al volver partidoEmpezado a 0 se reinicia la lista.
        mem.sembrar(vivo.IND_ALINEACION, b"\x00")
        mem.sembrar(vivo.IND_PARTIDO, b"\x00")
        mem.sembrar(vivo.IND_PAUSA, b"\x00")
        vivo.vigilar(mem, carpeta, vueltas=1, intervalo=0)
        datos = leer_json(ruta_estado)
        self.assertFalse(datos["partidoEmpezado"])
        self.assertEqual(datos["salieron"]["local"], [])


# ------------------------------------------------ condición y resistencia

class TestCondicionYResistencia(Base):
    def sembrar_tabla(self, mem, valores):
        """Siembra entradas de la tabla de resistencia (id, actual)."""
        mem.sembrar(vivo.TABLA_RESISTENCIA,
                    bytes(vivo.PASO_RESISTENCIA * vivo.ENTRADAS_RESISTENCIA))
        for k, (ident, actual) in enumerate(valores):
            base = vivo.TABLA_RESISTENCIA + k * vivo.PASO_RESISTENCIA
            mem.sembrar(base + vivo.OFF_RESISTENCIA_ID, struct.pack("<H", ident))
            mem.sembrar(base + vivo.OFF_RESISTENCIA_ACTUAL, bytes([actual]))

    def test_estado_jugador_por_indice_de_plantel(self):
        mem = self.memoria()
        rec = vivo.REC["local"]
        principal = bytes([0, 1, 2, 3, 4] * 6 + [0, 1])
        copia = bytes([4] * 32)
        mem.sembrar(rec + vivo.REL_ESTADO_JUGADOR, principal)
        mem.sembrar(rec + vivo.REL_ESTADO_COPIA, copia)
        equipo = vivo.leer_equipo(mem, "local")
        self.assertEqual(equipo["estadoJugador"], list(principal))
        self.assertEqual(vivo.leer_estado_jugador(mem, "local"), list(principal))

    def test_estado_jugador_es_por_lado(self):
        mem = self.memoria()
        mem.sembrar(vivo.REC["local"] + vivo.REL_ESTADO_JUGADOR, bytes([2] * 32))
        mem.sembrar(vivo.REC["visitante"] + vivo.REL_ESTADO_JUGADOR, bytes([3] * 32))
        self.assertEqual(vivo.leer_estado_jugador(mem, "local"), [2] * 32)
        self.assertEqual(vivo.leer_estado_jugador(mem, "visitante"), [3] * 32)

    def test_resistencia_por_id_y_maximo_guardado(self):
        mem = self.memoria()
        ids = [1000 + i for i in range(32)]
        self.sembrar_tabla(mem, [(1000, 80), (1001, 0), (1005, 55)])
        maximos = {}
        resistencia = vivo.leer_resistencia(mem, ids, maximos, True)
        self.assertEqual(resistencia[0], {"actual": 80, "maxSaque": 80, "ini24": 0, "act24": 5242880, "attr327": 0})
        self.assertIsNone(resistencia[1])          # actual 0: antes del saque
        self.assertIsNone(resistencia[2])          # no está en la tabla
        self.assertEqual(resistencia[5], {"actual": 55, "maxSaque": 55, "ini24": 0, "act24": 3604480, "attr327": 0})
        self.assertEqual(maximos, {1000: 80, 1005: 55})

        # Un valor menor no baja el máximo; uno mayor lo sube.
        self.sembrar_tabla(mem, [(1000, 70), (1005, 60)])
        resistencia = vivo.leer_resistencia(mem, ids, maximos, True)
        self.assertEqual(resistencia[0], {"actual": 70, "maxSaque": 80, "ini24": 0, "act24": 4587520, "attr327": 0})
        self.assertEqual(resistencia[5], {"actual": 60, "maxSaque": 60, "ini24": 0, "act24": 3932160, "attr327": 0})
        self.assertEqual(maximos, {1000: 80, 1005: 60})

    def test_resistencia_sin_partido_no_actualiza_maximos(self):
        mem = self.memoria()
        ids = [1000 + i for i in range(32)]
        self.sembrar_tabla(mem, [(1000, 90)])
        maximos = {}
        resistencia = vivo.leer_resistencia(mem, ids, maximos, False)
        self.assertEqual(resistencia[0], {"actual": 90, "maxSaque": None, "ini24": 0, "act24": 5898240, "attr327": 0})
        self.assertEqual(maximos, {})

    def test_resistencia_sin_estado_guardado(self):
        mem = self.memoria()
        ids = [1000 + i for i in range(32)]
        self.sembrar_tabla(mem, [(1000, 90)])
        resistencia = vivo.leer_resistencia(mem, ids)
        self.assertEqual(resistencia[0], {"actual": 90, "maxSaque": None, "ini24": 0, "act24": 5898240, "attr327": 0})

    def test_leer_equipo_incluye_condicion_y_resistencia(self):
        mem = self.memoria(alineacion=1, partido=1, pausa=1)
        mem.sembrar(vivo.REC["local"] + vivo.REL_ESTADO_JUGADOR, bytes([2] * 32))
        self.sembrar_tabla(mem, [(1000, 90)])
        maximos = {}
        equipo = vivo.leer_equipo(mem, "local", maximos)
        self.assertEqual(equipo["estadoJugador"], [2] * 32)
        self.assertEqual(len(equipo["resistencia"]), 32)
        self.assertEqual(equipo["resistencia"][0], {"actual": 90, "maxSaque": 90, "ini24": 0, "act24": 5898240, "attr327": 0})
        self.assertIsNone(equipo["resistencia"][1])
        self.assertEqual(maximos, {1000: 90})

    def test_lesionado_con_semanas_de_baja(self):
        """FV29: flecha 10 = lesionado; semanas 2 en el índice 3 (memoria falsa)."""
        mem = self.memoria()
        rec = vivo.REC["local"]
        estado = bytearray([2] * 32)
        estado[3] = vivo.ESTADO_LESIONADO
        semanas = bytearray(32)
        semanas[3] = 2
        mem.sembrar(rec + vivo.REL_ESTADO_JUGADOR, bytes(estado))
        mem.sembrar(rec + vivo.REL_SEMANAS_LESION, bytes(semanas))
        equipo = vivo.leer_equipo(mem, "local")
        self.assertEqual(equipo["estadoJugador"][3], 10)
        self.assertEqual(equipo["semanasLesion"][3], 2)
        self.assertEqual(equipo["semanasLesion"][0], 0)
        self.assertEqual(len(equipo["semanasLesion"]), 32)
        self.assertEqual(vivo.leer_semanas_lesion(mem, "local"), list(semanas))

    def test_curado_vuelve_a_flecha_y_cero_semanas(self):
        """FV29: al curarse, la flecha vuelve a 0..4 y las semanas a 0."""
        mem = self.memoria()
        rec = vivo.REC["local"]
        mem.sembrar(rec + vivo.REL_ESTADO_JUGADOR, bytes([2] * 32))
        mem.sembrar(rec + vivo.REL_SEMANAS_LESION, bytes(32))
        equipo = vivo.leer_equipo(mem, "local")
        self.assertEqual(equipo["estadoJugador"], [2] * 32)
        self.assertEqual(equipo["semanasLesion"], [0] * 32)

    def test_semanas_lesion_es_por_lado(self):
        mem = self.memoria()
        mem.sembrar(vivo.REC["local"] + vivo.REL_SEMANAS_LESION, bytes([1] + [0] * 31))
        mem.sembrar(vivo.REC["visitante"] + vivo.REL_SEMANAS_LESION, bytes([0, 5] + [0] * 30))
        self.assertEqual(vivo.leer_semanas_lesion(mem, "local")[0], 1)
        self.assertEqual(vivo.leer_semanas_lesion(mem, "visitante")[1], 5)

    def test_fatiga_se_lee_de_rec_menos_1742(self):
        """FV35: 32 valores de frescura por índice de plantel en rec-1742."""
        self.assertEqual(vivo.REL_FATIGA, -1742)
        mem = self.memoria()
        rec = vivo.REC["local"]
        valores = [88, 65, 100, 81, 81, 64, 82, 81, 62, 61, 64, 100] + [100] * 20
        mem.sembrar(rec + vivo.REL_FATIGA, bytes(valores))
        equipo = vivo.leer_equipo(mem, "local")
        self.assertEqual(equipo["fatiga"], valores)
        self.assertEqual(len(equipo["fatiga"]), 32)
        self.assertEqual(vivo.leer_fatiga(mem, "local"), valores)

    def test_fatiga_es_por_lado_y_relativa_a_rec(self):
        mem = self.memoria()
        mem.sembrar(vivo.REC["local"] + vivo.REL_FATIGA, bytes([81] + [100] * 31))
        mem.sembrar(vivo.REC["visitante"] + vivo.REL_FATIGA, bytes([100, 61] + [100] * 30))
        self.assertEqual(vivo.leer_fatiga(mem, "local")[0], 81)
        self.assertEqual(vivo.leer_fatiga(mem, "local")[1], 100)
        self.assertEqual(vivo.leer_fatiga(mem, "visitante")[1], 61)
        # Se escribe un byte en rec-1741 (el índice 1) y otro en rec-1740.
        self.assertEqual(vivo.leer_fatiga(mem, "local")[2], 100)
        self.assertEqual(vivo.leer_fatiga(mem, "visitante")[2], 100)


# ------------------------------------------------------------------ mover

class TestMover(Base):
    def test_mover_escribe_profundidad_lateral_y_codigo(self):
        mem = self.memoria()
        resultado = self.aplicar(mem, [
            {"op": "mover", "casilla": 5, "prof": 12, "lat": 50, "pos": "DC"}])
        self.assertTrue(resultado["ok"], resultado["errores"])
        self.assertEqual(self.byte(mem, 112 + 5), 12)
        self.assertEqual(self.byte(mem, 123 + (5 - 1)), 50)
        self.assertEqual(self.byte(mem, 133 + 5), 36)   # primer código de DC
        self.assertTrue(all(item["coincide"] for item in resultado["escrito"]))

    def test_mover_conserva_el_codigo_si_ya_es_de_la_misma_sigla(self):
        mem = self.memoria()
        rec = vivo.REC["local"]
        mem.sembrar(rec + 133 + 4, bytes([38]))         # DC alternativo
        resultado = self.aplicar(mem, [
            {"op": "mover", "casilla": 4, "prof": 20, "lat": 70, "pos": "dc"}])
        self.assertTrue(resultado["ok"], resultado["errores"])
        self.assertEqual(self.byte(mem, 133 + 4), 38)

    def test_mover_arquero_rechazado(self):
        mem = self.memoria()
        resultado = self.aplicar(mem, [
            {"op": "mover", "casilla": 0, "prof": 12, "lat": 50, "pos": "CT"}])
        self.assertFalse(resultado["ok"])
        self.assertIn("casilla", " ".join(resultado["errores"]))
        self.assertEqual(mem.escrituras, [])

    def test_mover_sigla_invalida(self):
        mem = self.memoria()
        resultado = self.aplicar(mem, [
            {"op": "mover", "casilla": 4, "prof": 12, "lat": 50, "pos": "XX"}])
        self.assertFalse(resultado["ok"])
        self.assertIn("sigla de posición desconocida", " ".join(resultado["errores"]))
        self.assertEqual(mem.escrituras, [])

    def test_mover_rangos(self):
        for op in ({"op": "mover", "casilla": 4, "prof": 1, "lat": 50, "pos": "CT"},
                   {"op": "mover", "casilla": 4, "prof": 12, "lat": 5, "pos": "CT"}):
            mem = self.memoria()
            resultado = self.aplicar(mem, [op])
            self.assertFalse(resultado["ok"], op)
            self.assertEqual(mem.escrituras, [])

    def test_mover_es_todo_o_nada(self):
        mem = self.memoria()
        resultado = self.aplicar(mem, [
            {"op": "mover", "casilla": 4, "prof": 12, "lat": 50, "pos": "CT"},
            {"op": "mover", "casilla": 0, "prof": 12, "lat": 50, "pos": "PT"},
        ])
        self.assertFalse(resultado["ok"])
        self.assertEqual(mem.escrituras, [])


class TestMedioPorBanda(Base):
    """FV8: DLI/DLD son mediocampo por banda; la familia la decide la formación.

    El juego deja escrito en los códigos de posición qué familia usa cada banda
    y `mover` no la cambia: solo se puede escribir la que la formación ya usa.
    """

    DL = [0, 7, 7, 7, 12, 15, 16, 26, 30, 29, 38]
    CI = [0, 7, 7, 7, 12, 22, 23, 26, 30, 29, 38]

    def test_bandas_se_leen_de_los_codigos(self):
        mem = self.memoria(campos={"posicion": self.DL})
        self.assertEqual(vivo.leer_equipo(mem, "local")["bandas"],
                         {"izq": "dl", "der": "dl"})
        mem = self.memoria(campos={"posicion": self.CI})
        self.assertEqual(vivo.leer_equipo(mem, "local")["bandas"],
                         {"izq": "ci", "der": "ci"})

    def test_banda_sin_medio_declarado_vale_ci(self):
        # Regla de Jimbo (FV8): si la formación de partida no traía DLI/DLD,
        # esa banda vale CIZ/CDR; DLI/DLD no se pueden seleccionar.
        mem = self.memoria()
        self.assertEqual(vivo.leer_equipo(mem, "local")["bandas"],
                         {"izq": "ci", "der": "ci"})

    def test_banda_con_las_dos_familias_vale_ci(self):
        # Una alineación tocada a mano en el juego puede tener DLI y CIZ en la
        # misma banda: no hay una familia clara, así que vale CIZ/CDR.
        ambas = [0, 7, 7, 7, 12, 15, 22, 26, 30, 29, 38]
        mem = self.memoria(campos={"posicion": ambas})
        self.assertEqual(vivo.leer_equipo(mem, "local")["bandas"],
                         {"izq": "ci", "der": "ci"})
        resultado = self.aplicar(mem, [
            {"op": "mover", "casilla": 6, "prof": 24, "lat": 24, "pos": "CIZ"}])
        self.assertTrue(resultado["ok"], resultado["errores"])
        self.assertEqual(self.byte(mem, 133 + 6), 22)

    def test_mover_conserva_dli_al_cruzar_la_mitad(self):
        # El código no cambia al mover: un DLI sigue siendo DLI aunque el
        # lateral quede en el centro y la profundidad pase de la mitad.
        mem = self.memoria(campos={"posicion": self.DL})
        resultado = self.aplicar(mem, [
            {"op": "mover", "casilla": 5, "prof": 30, "lat": 42, "pos": "DLI"}])
        self.assertTrue(resultado["ok"], resultado["errores"])
        self.assertEqual(self.byte(mem, 133 + 5), 15)
        self.assertEqual(self.byte(mem, 112 + 5), 30)
        self.assertEqual(self.byte(mem, 123 + 4), 42)

    def test_mover_dli_rechazado_si_la_formacion_usa_ciz(self):
        mem = self.memoria(campos={"posicion": self.CI})
        resultado = self.aplicar(mem, [
            {"op": "mover", "casilla": 7, "prof": 24, "lat": 24, "pos": "DLI"}])
        self.assertFalse(resultado["ok"])
        self.assertIn("solo lo pone la variante", " ".join(resultado["errores"]))
        self.assertEqual(mem.escrituras, [])

    def test_mover_ciz_rechazado_si_la_formacion_usa_dli(self):
        mem = self.memoria(campos={"posicion": self.DL})
        resultado = self.aplicar(mem, [
            {"op": "mover", "casilla": 7, "prof": 29, "lat": 24, "pos": "CIZ"}])
        self.assertFalse(resultado["ok"])
        self.assertIn("solo lo pone la variante", " ".join(resultado["errores"]))
        self.assertEqual(mem.escrituras, [])

    def test_mover_dli_rechazado_si_la_banda_no_tiene_medio(self):
        # Sin familia declarada vale CIZ/CDR: DLI solo lo pone la variante.
        mem = self.memoria()
        resultado = self.aplicar(mem, [
            {"op": "mover", "casilla": 6, "prof": 24, "lat": 26, "pos": "DLI"}])
        self.assertFalse(resultado["ok"])
        self.assertIn("solo lo pone la variante", " ".join(resultado["errores"]))
        self.assertEqual(mem.escrituras, [])

    def test_mover_ciz_permitido_si_la_banda_no_tiene_medio(self):
        mem = self.memoria()
        resultado = self.aplicar(mem, [
            {"op": "mover", "casilla": 6, "prof": 24, "lat": 24, "pos": "CIZ"}])
        self.assertTrue(resultado["ok"], resultado["errores"])
        self.assertEqual(self.byte(mem, 133 + 6), 22)

    def test_campo_posicion_dli_rechazado_si_la_banda_no_tiene_medio(self):
        mem = self.memoria()
        resultado = self.aplicar(mem, [
            {"op": "campo", "nombre": "posicion", "casilla": 5, "valor": 15}])
        self.assertFalse(resultado["ok"])
        self.assertIn("solo lo pone la variante", " ".join(resultado["errores"]))
        self.assertEqual(mem.escrituras, [])

    def test_campo_posicion_dli_rechazado_si_la_formacion_usa_ciz(self):
        mem = self.memoria(campos={"posicion": self.CI})
        resultado = self.aplicar(mem, [
            {"op": "campo", "nombre": "posicion", "casilla": 5, "valor": 15}])
        self.assertFalse(resultado["ok"])
        self.assertIn("solo lo pone la variante", " ".join(resultado["errores"]))
        self.assertEqual(mem.escrituras, [])

    def test_mover_acepta_la_familia_declarada_por_el_cliente(self):
        # FV10: la web pasó el DLI a CC y el juego ya no declara DLI en esa
        # banda. La op declara la familia de partida y el puente deja volver.
        mem = self.memoria()
        resultado = self.aplicar(mem, [
            {"op": "mover", "casilla": 6, "prof": 24, "lat": 24, "pos": "DLI",
             "familia": "dl"}])
        self.assertTrue(resultado["ok"], resultado["errores"])
        self.assertEqual(self.byte(mem, 133 + 6), 15)
        self.assertEqual(vivo.leer_equipo(mem, "local")["bandas"]["izq"], "dl")

    def test_campo_posicion_acepta_la_familia_declarada(self):
        mem = self.memoria()
        resultado = self.aplicar(mem, [
            {"op": "campo", "nombre": "posicion", "casilla": 6, "valor": 15,
             "familia": "dl"}])
        self.assertTrue(resultado["ok"], resultado["errores"])
        self.assertEqual(self.byte(mem, 133 + 6), 15)

    def test_mover_familia_declarada_no_cambia_la_banda_que_ya_tiene_familia(self):
        # La familia declarada solo devuelve DLI/DLD a una banda sin familia:
        # no puede meter CIZ en una banda que declara DLI/DLD.
        mem = self.memoria(campos={"posicion": self.DL})
        resultado = self.aplicar(mem, [
            {"op": "mover", "casilla": 7, "prof": 29, "lat": 24, "pos": "CIZ",
             "familia": "ci"}])
        self.assertFalse(resultado["ok"])
        self.assertIn("solo lo pone la variante", " ".join(resultado["errores"]))
        self.assertEqual(mem.escrituras, [])

    def test_mover_rechaza_la_familia_declarada_de_la_otra_familia(self):
        mem = self.memoria()
        resultado = self.aplicar(mem, [
            {"op": "mover", "casilla": 6, "prof": 24, "lat": 24, "pos": "DLI",
             "familia": "ci"}])
        self.assertFalse(resultado["ok"])
        self.assertIn("solo lo pone la variante", " ".join(resultado["errores"]))
        self.assertEqual(mem.escrituras, [])

    def test_mover_rechaza_una_familia_invalida(self):
        mem = self.memoria()
        resultado = self.aplicar(mem, [
            {"op": "mover", "casilla": 6, "prof": 24, "lat": 24, "pos": "CIZ",
             "familia": "xx"}])
        self.assertFalse(resultado["ok"])
        self.assertIn("«familia»", " ".join(resultado["errores"]))
        self.assertEqual(mem.escrituras, [])

    def test_variante_recalcula_las_bandas(self):
        mem = self.memoria()
        resultado = self.aplicar(mem, [
            {"op": "variante", "esquema": "3-4-3", "variante": "A-1"}])
        self.assertTrue(resultado["ok"], resultado["errores"])
        self.assertEqual(vivo.leer_equipo(mem, "local")["bandas"],
                         {"izq": "dl", "der": "dl"})
        resultado = self.aplicar(mem, [
            {"op": "variante", "esquema": "4-4-2", "variante": "A-1"}])
        self.assertTrue(resultado["ok"], resultado["errores"])
        self.assertEqual(vivo.leer_equipo(mem, "local")["bandas"],
                         {"izq": "ci", "der": "ci"})


class TestEspejoPantalla(Base):
    """FV10: el espejo de posiciones que dibuja la pantalla.

    La lista de titulares y el minimapa se dibujan desde ``rec+945..955``, no
    desde el bloque principal: al escribir la posición hay que actualizar el
    espejo (y la copia c3 si el bloque seleccionado es el principal), como hace
    el juego al confirmar «Selec. posición» o al aplicar una variante.
    """

    def test_mover_escribe_el_espejo_de_la_pantalla(self):
        mem = self.memoria(campos={"posicion": TestMedioPorBanda.DL})
        resultado = self.aplicar(mem, [
            {"op": "mover", "casilla": 6, "prof": 24, "lat": 24, "pos": "DLI"}])
        self.assertTrue(resultado["ok"], resultado["errores"])
        self.assertEqual(self.byte(mem, 945 + 6), 15)
        self.assertEqual(self.byte(mem, 4139 + 6), 15)

    def test_variante_escribe_el_espejo_de_la_pantalla(self):
        mem = self.memoria()
        resultado = self.aplicar(mem, [
            {"op": "variante", "esquema": "3-4-3", "variante": "A-1"}])
        self.assertTrue(resultado["ok"], resultado["errores"])
        for casilla in range(11):
            self.assertEqual(self.byte(mem, 945 + casilla), self.byte(mem, 133 + casilla))

    def test_campo_posicion_escribe_el_espejo(self):
        mem = self.memoria()
        resultado = self.aplicar(mem, [
            {"op": "campo", "nombre": "posicion", "casilla": 5, "valor": 22}])
        self.assertTrue(resultado["ok"], resultado["errores"])
        self.assertEqual(self.byte(mem, 945 + 5), 22)
        self.assertEqual(self.byte(mem, 4139 + 5), 22)

    def test_espejo_conserva_la_marca_de_libero(self):
        # El juego marca LIB (4/5) en el espejo de la casilla del líbero aunque
        # el bloque principal deje CT: escribir la posición no pisa la marca.
        # FV37: la protección de la marca solo vale con sistema Líbero.
        mem = self.memoria(campos={"sistemaDefensivo": 1, "libero": 3})
        rec = vivo.REC["local"]
        mem.sembrar(rec + vivo.REL_POSICION_PANTALLA + 3, bytes([4]))
        mem.sembrar(rec + vivo.REL_POSICION_SELECCION + 3, bytes([4]))
        resultado = self.aplicar(mem, [
            {"op": "mover", "casilla": 3, "prof": 20, "lat": 20, "pos": "CT"}])
        self.assertTrue(resultado["ok"], resultado["errores"])
        self.assertEqual(self.byte(mem, 133 + 3), 1)
        self.assertEqual(self.byte(mem, 945 + 3), 4)
        self.assertEqual(self.byte(mem, 4139 + 3), 4)

    def test_campo_posicion_conserva_la_marca_de_libero(self):
        mem = self.memoria(campos={"sistemaDefensivo": 1, "libero": 5})
        rec = vivo.REC["local"]
        mem.sembrar(rec + vivo.REL_POSICION_PANTALLA + 5, bytes([4]))
        resultado = self.aplicar(mem, [
            {"op": "campo", "nombre": "posicion", "casilla": 5, "valor": 1}])
        self.assertTrue(resultado["ok"], resultado["errores"])
        self.assertEqual(self.byte(mem, 133 + 5), 1)
        self.assertEqual(self.byte(mem, 945 + 5), 4)

    def test_variante_conserva_la_marca_de_libero(self):
        mem = self.memoria(campos={"sistemaDefensivo": 1, "libero": 4})
        rec = vivo.REC["local"]
        mem.sembrar(rec + vivo.REL_POSICION_PANTALLA + 4, bytes([4]))
        resultado = self.aplicar(mem, [
            {"op": "variante", "esquema": "3-4-3", "variante": "A-1"}])
        self.assertTrue(resultado["ok"], resultado["errores"])
        self.assertEqual(self.byte(mem, 945 + 4), 4)
        for casilla in (0, 1, 2, 3, 5, 6, 7, 8, 9, 10):
            self.assertEqual(self.byte(mem, 945 + casilla), self.byte(mem, 133 + casilla))

    def test_escribir_lib_no_se_considera_marca_que_conservar(self):
        # Si la formación no tiene líbero y se pide LIB, el espejo se escribe
        # igual que el bloque principal (la marca es el propio código pedido).
        mem = self.memoria()
        resultado = self.aplicar(mem, [
            {"op": "campo", "nombre": "posicion", "casilla": 2, "valor": 4}])
        self.assertTrue(resultado["ok"], resultado["errores"])
        self.assertEqual(self.byte(mem, 133 + 2), 4)
        self.assertEqual(self.byte(mem, 945 + 2), 4)

    def test_espejo_no_toca_c3_con_otra_alineacion_mostrada(self):
        # Con la Alineación B mostrada (rec+4138 = 2) solo se escribe la copia
        # de pantalla: c3 es la previsualización de B y no se pisa.
        mem = self.memoria(campos={"posicion": TestMedioPorBanda.DL})
        rec = vivo.REC["local"]
        mem.sembrar(rec + vivo.REL_BLOQUE_SELECCION, bytes([2]))
        antes_c3 = self.byte(mem, 4139 + 6)
        resultado = self.aplicar(mem, [
            {"op": "mover", "casilla": 6, "prof": 24, "lat": 24, "pos": "DLI"}])
        self.assertTrue(resultado["ok"], resultado["errores"])
        self.assertEqual(self.byte(mem, 945 + 6), 15)
        self.assertEqual(self.byte(mem, 4139 + 6), antes_c3)


class TestEspejoLibero(Base):
    """FV37: el espejo de la pantalla con sistema Líbero, medido en el juego.

    Casos medidos (Malvinas local, rec = 0x3956F5E): normal→líbero, cambio de
    líbero y líbero→normal. El bloque principal (rec+133..143) y c3 no cambian.
    """

    CT = [0] + [1] * 10   # todas CT en el bloque principal

    def preparar(self, campos, espejo):
        mem = self.memoria(campos=dict(campos, posicion=campos.get("posicion", self.CT)))
        rec = vivo.REC["local"]
        for casilla, valor in enumerate(campos.get("posicion", self.CT)):
            mem.sembrar(rec + vivo.REL_POSICION_PANTALLA + casilla, bytes([valor]))
        for casilla, valor in espejo.items():
            mem.sembrar(rec + vivo.REL_POSICION_PANTALLA + casilla, bytes([valor]))
        return mem

    def test_normal_a_libero_marca_lib_en_el_espejo_de_la_casilla(self):
        # Medido: sistema 0→1 (rec+276); espejo[2] 1→4; el bloque y c3 no cambian.
        mem = self.preparar({"sistemaDefensivo": 0, "libero": 2}, {})
        antes_c3 = self.byte(mem, 4139 + 2)
        resultado = self.aplicar(mem, [
            {"op": "campo", "nombre": "sistemaDefensivo", "valor": 1}])
        self.assertTrue(resultado["ok"], resultado["errores"])
        self.assertEqual(self.byte(mem, 945 + 2), 4)
        self.assertEqual(self.byte(mem, 133 + 2), 1)
        for casilla in range(1, 11):
            if casilla != 2:
                self.assertEqual(self.byte(mem, 945 + casilla), self.byte(mem, 133 + casilla))
        self.assertEqual(self.byte(mem, 4139 + 2), antes_c3)

    def test_cambio_de_libero_mueve_la_marca(self):
        # Medido: libero 2→1; espejo[1] 7→4 y espejo[2] 4→1 (vuelve al bloque).
        mem = self.preparar({"posicion": [0, 7] + [1] * 9, "sistemaDefensivo": 1, "libero": 2},
                            {2: 4})
        resultado = self.aplicar(mem, [{"op": "campo", "nombre": "libero", "valor": 1}])
        self.assertTrue(resultado["ok"], resultado["errores"])
        self.assertEqual(self.byte(mem, 945 + 1), 4)
        self.assertEqual(self.byte(mem, 945 + 2), 1)
        self.assertEqual(self.byte(mem, 133 + 1), 7)

    def test_libero_a_normal_quita_la_marca(self):
        # Medido: sistema 1→0 (rec+276); espejo[2] 4→1 (vuelve al bloque).
        mem = self.preparar({"sistemaDefensivo": 1, "libero": 2}, {2: 4})
        resultado = self.aplicar(mem, [
            {"op": "campo", "nombre": "sistemaDefensivo", "valor": 0}])
        self.assertTrue(resultado["ok"], resultado["errores"])
        self.assertEqual(self.byte(mem, 945 + 2), 1)
        self.assertEqual(self.byte(mem, 133 + 2), 1)

    def test_intercambiar_al_libero_con_sistema_libero(self):
        # El líbero (casilla 2) se intercambia con la 5: la marca se queda en la
        # casilla del líbero y la marca vieja de la 5 vuelve al bloque.
        mem = self.preparar({"sistemaDefensivo": 1, "libero": 2}, {2: 4, 5: 4})
        resultado = self.aplicar(mem, [{"op": "intercambiar", "casillaA": 2, "casillaB": 5}])
        self.assertTrue(resultado["ok"], resultado["errores"])
        self.assertEqual(self.byte(mem, 945 + 2), 4)
        self.assertEqual(self.byte(mem, 945 + 5), self.byte(mem, 133 + 5))
        self.assertEqual(self.byte(mem, 945 + 5), 1)

    def test_sin_sistema_libero_no_queda_ninguna_marca(self):
        mem = self.preparar({"sistemaDefensivo": 0, "libero": 0}, {3: 5})
        resultado = self.aplicar(mem, [{"op": "intercambiar", "casillaA": 1, "casillaB": 6}])
        self.assertTrue(resultado["ok"], resultado["errores"])
        self.assertEqual(self.byte(mem, 945 + 3), self.byte(mem, 133 + 3))
        self.assertEqual(self.byte(mem, 945 + 3), 1)


# ------------------------------------------------------------------ variante

class TestVariante(Base):
    def variante(self, esquema, nombre):
        for entrada in vivo.variantes()["esquemas"]:
            if entrada["nombre"] == esquema:
                for variante in entrada["variantes"]:
                    if variante["nombre"] == nombre:
                        return variante
        self.fail("no está la variante %s %s" % (esquema, nombre))

    def test_variante_escribe_formacion_flechas_y_actitud(self):
        mem = self.memoria(campos={"flechasAtaque": [[1] * 8 for _ in range(11)]})
        rec = vivo.REC["local"]
        variante = self.variante("4-5-1", "A-1")
        resultado = self.aplicar(mem, [
            {"op": "variante", "esquema": "4-5-1", "variante": "A-1"}])
        self.assertTrue(resultado["ok"], resultado["errores"])
        regla = vivo.variantes()["reglaActitud"]
        for casilla, puesto in enumerate(variante["puestos"]):
            self.assertEqual(self.byte(mem, 112 + casilla), puesto["prof"])
            self.assertEqual(self.byte(mem, 133 + casilla), puesto["codigo"])
            if casilla >= 1:
                self.assertEqual(self.byte(mem, 123 + (casilla - 1)), puesto["lat"])
            self.assertEqual(self.byte(mem, 243 + casilla), regla[puesto["sigla"]])
        # Flechas: se borran las de los 10 de campo y se deja el arquero.
        self.assertEqual(mem.leer(rec + 145, 8), b"\x01" * 8)
        for casilla in range(1, 11):
            self.assertEqual(mem.leer(rec + 145 + casilla * 9, 8), b"\x00" * 8)
            self.assertEqual(mem.leer(rec + vivo.REL_FLECHAS_PANTALLA + casilla * 9, 8),
                             b"\x00" * 8)
            self.assertEqual(mem.leer(rec + vivo.REL_FLECHAS_SELECCION + casilla * 9, 8),
                             b"\x00" * 8)

    def test_variante_no_borra_el_byte_8(self):
        # FV20F: la variante limpia los 8 bytes útiles de las flechas de los 10
        # jugadores de campo, no el 9.º del bloque (ni su copia).
        mem = self.memoria()
        rec = vivo.REC["local"]
        mem.escribir(rec + 145 + 5 * 9 + 8, b"\x7f")
        mem.escribir(rec + vivo.REL_FLECHAS_PANTALLA + 5 * 9 + 8, b"\x7f")
        mem.escribir(rec + vivo.REL_FLECHAS_SELECCION + 5 * 9 + 8, b"\x7f")
        resultado = self.aplicar(mem, [
            {"op": "variante", "esquema": "4-5-1", "variante": "A-1"}])
        self.assertTrue(resultado["ok"], resultado["errores"])
        self.assertEqual(self.byte(mem, 145 + 5 * 9 + 8), 0x7f)
        self.assertEqual(self.byte(mem, vivo.REL_FLECHAS_PANTALLA + 5 * 9 + 8), 0x7f)
        self.assertEqual(self.byte(mem, vivo.REL_FLECHAS_SELECCION + 5 * 9 + 8), 0x7f)

    def test_variante_desconocida(self):
        mem = self.memoria()
        for op in ({"op": "variante", "esquema": "9-9-9", "variante": "A-1"},
                   {"op": "variante", "esquema": "4-5-1", "variante": "Z-9"}):
            resultado = self.aplicar(mem, [op])
            self.assertFalse(resultado["ok"], op)
            self.assertTrue(resultado["errores"])
        self.assertEqual(mem.escrituras, [])

    def test_variante_es_todo_o_nada(self):
        mem = self.memoria()
        resultado = self.aplicar(mem, [
            {"op": "mover", "casilla": 3, "prof": 12, "lat": 50, "pos": "CT"},
            {"op": "variante", "esquema": "4-5-1", "variante": "Z-9"},
        ])
        self.assertFalse(resultado["ok"])
        self.assertEqual(mem.escrituras, [])


if __name__ == "__main__":
    unittest.main()


class TestHuella(Base):
    """FV38: huella de lo que muestra la web (solo lectura, sin escribir)."""

    def test_misma_memoria_misma_huella(self):
        a = vivo.huella(self.memoria(alineacion=1))
        b = vivo.huella(self.memoria(alineacion=1))
        self.assertEqual(a, b)
        self.assertRegex(a["local"], r"^[0-9a-f]{8}$")

    def test_sin_partido_es_none(self):
        self.assertIsNone(vivo.huella(vivo.MemoriaFalsa()))

    def test_lado_sin_registro_queda_en_none(self):
        self.assertIsNone(vivo.huella(self.memoria())["visitante"])

    def test_cambia_con_un_ajuste(self):
        mem = self.memoria()
        antes = vivo.huella(mem)
        rec = vivo.REC["local"]
        campo = vivo.campo_de("nivelAtaqueDefensa", "principal")
        valor = mem.leer(rec + campo["offset"], 1)[0]
        mem.sembrar(rec + campo["offset"], bytes([(valor + 1) & 0xFF]))
        self.assertNotEqual(vivo.huella(mem)["local"], antes["local"])

    def test_cambia_con_el_espejo_de_posiciones(self):
        mem = self.memoria()
        antes = vivo.huella(mem)["local"]
        rec = vivo.REC["local"]
        valor = mem.leer(rec + vivo.REL_POSICION_PANTALLA + 3, 1)[0]
        mem.sembrar(rec + vivo.REL_POSICION_PANTALLA + 3, bytes([(valor + 1) & 0xFF]))
        self.assertNotEqual(vivo.huella(mem)["local"], antes)

    def test_cambio_del_visitante_no_mueve_la_del_local(self):
        mem = self.memoria()
        self.sembrar_equipo(mem, "visitante")
        antes = vivo.huella(mem)
        rec = vivo.REC["visitante"]
        campo = vivo.campo_de("nivelAtaqueDefensa", "principal")
        valor = mem.leer(rec + campo["offset"], 1)[0]
        mem.sembrar(rec + campo["offset"], bytes([(valor + 1) & 0xFF]))
        despues = vivo.huella(mem)
        self.assertEqual(despues["local"], antes["local"])
        self.assertNotEqual(despues["visitante"], antes["visitante"])

