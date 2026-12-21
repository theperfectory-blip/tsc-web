#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""Pruebas del puente HTTP local de PES5 (sin juego).

El servidor se levanta en un hilo con ``MemoriaFalsa``: no abre el proceso ni
toca ningún save. Se prueba el contrato de ``tareas/API_PUENTE.md``.

Ejecutar:

    python -I tools/pes5/test_live_bridge.py -v
    python -m unittest tools/pes5/test_live_bridge.py -v
"""

import importlib.util
import json
import os
import struct
import sys
import threading
import unittest
from urllib import error, request

_DIR = os.path.dirname(os.path.abspath(__file__))
if _DIR not in sys.path:
    sys.path.insert(0, _DIR)

import pes5_vivo as vivo  # noqa: E402
import test_pes5_vivo as base  # noqa: E402


def _cargar_puente():
    ruta = os.path.join(_DIR, "live-bridge.py")
    spec = importlib.util.spec_from_file_location("live_bridge", ruta)
    modulo = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(modulo)
    return modulo


puente_mod = _cargar_puente()

ORIGEN = "http://localhost:3001"
ORIGEN_MALO = "http://malo.example"
ORIGENES_PRODUCCION = (
    "https://teamsubscup.web.app",
    "https://tsc-web-yuna.web.app",
    "https://tsc-web-yuna.firebaseapp.com",
)


class TestPuente(base.Base):
    def arrancar(self, mem, origenes=None):
        self.mem = mem
        self.puente = puente_mod.Puente(origenes=origenes or [ORIGEN], memoria=mem)
        self.servidor = puente_mod.ServidorPuente(("127.0.0.1", 0), self.puente)
        self.hilo = threading.Thread(target=self.servidor.serve_forever,
                                     kwargs={"poll_interval": 0.05}, daemon=True)
        self.hilo.start()
        self.url = "http://127.0.0.1:%d" % self.servidor.server_address[1]

    def setUp(self):
        mem = self.memoria(alineacion=1, partido=0)
        # El partido cargado tiene los dos lados con plantel: el registro del
        # visitante también se siembra (si no, parecería que no hay partido).
        self.sembrar_equipo(mem, "visitante")
        self.arrancar(mem)

    def tearDown(self):
        self.servidor.shutdown()
        self.servidor.server_close()
        self.hilo.join(2)

    def reiniciar(self, mem, origenes=None):
        """Cambia la memoria del puente (levanta el servidor de nuevo)."""
        self.servidor.shutdown()
        self.servidor.server_close()
        self.hilo.join(2)
        self.arrancar(mem, origenes=origenes)

    # -- utilidades HTTP

    def pedir(self, ruta, *, metodo="GET", cuerpo=None, crudo=None, origen=ORIGEN,
              cabeceras_extra=None):
        cabeceras = {}
        if cabeceras_extra:
            cabeceras.update(cabeceras_extra)
        if origen is not None:
            cabeceras["Origin"] = origen
        datos = None
        if crudo is not None:
            datos = crudo
            cabeceras["Content-Type"] = "application/json"
        elif cuerpo is not None:
            datos = json.dumps(cuerpo).encode("utf-8")
            cabeceras["Content-Type"] = "application/json"
        peticion = request.Request(self.url + ruta, data=datos, headers=cabeceras,
                                   method=metodo)
        try:
            with request.urlopen(peticion, timeout=5) as respuesta:
                leido = respuesta.read()
                return respuesta.status, dict(respuesta.headers), self._json(leido)
        except error.HTTPError as e:
            try:
                leido = e.read()
            finally:
                e.close()
            return e.code, dict(e.headers), self._json(leido)

    @staticmethod
    def _json(datos):
        if not datos:
            return None
        return json.loads(datos.decode("utf-8"))

    def sembrar_resistencia(self, mem, valores):
        mem.sembrar(vivo.TABLA_RESISTENCIA,
                    bytes(vivo.PASO_RESISTENCIA * vivo.ENTRADAS_RESISTENCIA))
        for k, (ident, actual) in enumerate(valores):
            base_dir = vivo.TABLA_RESISTENCIA + k * vivo.PASO_RESISTENCIA
            mem.sembrar(base_dir + vivo.OFF_RESISTENCIA_ID, struct.pack("<H", ident))
            mem.sembrar(base_dir + vivo.OFF_RESISTENCIA_ACTUAL, bytes([actual]))

    # -- GET /estado

    def test_estado_y_leer_traen_la_huella(self):
        _estado, _c, datos = self.pedir("/estado")
        self.assertRegex(datos["huella"]["local"], r"^[0-9a-f]{8}$")
        _estado, _c, leido = self.pedir("/leer?lado=ambos")
        self.assertEqual(leido["huella"], datos["huella"])

    def test_sin_partido_la_huella_es_null(self):
        self.reiniciar(vivo.MemoriaFalsa())
        _estado, _c, datos = self.pedir("/estado")
        self.assertIsNone(datos["huella"])

    def test_estado(self):
        estado, _cabeceras, datos = self.pedir("/estado")
        self.assertEqual(estado, 200)
        self.assertTrue(datos["ok"])
        self.assertTrue(datos["juego"])
        self.assertEqual(datos["estado"]["momento"], "previa")
        self.assertTrue(datos["estado"]["puedeEscribir"])
        self.assertTrue(datos["estado"]["partidoCargado"])

    def test_registro_en_ceros_no_es_partido_cargado(self):
        mem = vivo.MemoriaFalsa()
        self.assertFalse(vivo.registro_cargado(mem, "local"))
        self.assertFalse(vivo.registro_cargado(mem, "visitante"))
        self.assertFalse(vivo.partido_cargado(mem))
        self.assertFalse(vivo.estado(mem)["partidoCargado"])

    def test_registro_valido_es_partido_cargado(self):
        mem = self.memoria(alineacion=1)
        self.assertTrue(vivo.registro_cargado(mem, "local"))
        self.assertTrue(vivo.estado(mem)["partidoCargado"])

    def test_orden_incompleto_no_es_partido_cargado(self):
        # Orden con un índice repetido: no es una permutación de 0..31.
        orden = list(range(32))
        orden[5] = 4
        mem = self.memoria(orden=orden)
        self.assertFalse(vivo.registro_cargado(mem, "local"))

    def test_sin_partido_estado_y_leer(self):
        self.reiniciar(vivo.MemoriaFalsa())
        estado, _cabeceras, datos = self.pedir("/estado")
        self.assertEqual(estado, 200)
        self.assertTrue(datos["juego"])
        self.assertFalse(datos["estado"]["partidoCargado"])
        self.assertFalse(datos["estado"]["puedeEscribir"])
        estado, _cabeceras, datos = self.pedir("/leer?lado=ambos")
        self.assertEqual(estado, 200)
        self.assertTrue(datos["juego"])
        self.assertFalse(datos["estado"]["partidoCargado"])
        self.assertEqual(datos["equipos"], [])

    def test_sin_partido_aplicar_no_escribe(self):
        mem = vivo.MemoriaFalsa()
        self.reiniciar(mem)
        cuerpo = {"lado": "local",
                  "ops": [{"op": "mover", "casilla": 3, "prof": 15,
                           "lat": 40, "pos": "MP"}]}
        estado, _cabeceras, datos = self.pedir("/aplicar", metodo="POST", cuerpo=cuerpo)
        self.assertEqual(estado, 200)
        self.assertFalse(datos["ok"])
        self.assertIn("No hay un partido cargado en el juego", datos["errores"])
        self.assertEqual(datos["escrito"], [])
        self.assertEqual(mem.escrituras, [])

    def test_estado_sin_juego(self):
        self.servidor.shutdown()
        self.servidor.server_close()
        self.hilo.join(2)
        self.arrancar(self.memoria(), origenes=[ORIGEN])
        self.puente._memoria = None
        self.puente.proceso = "NO_EXISTE_PES5.exe"
        estado, _cabeceras, datos = self.pedir("/estado")
        self.assertEqual(estado, 200)
        self.assertEqual(datos, {"ok": True, "juego": False})

    # -- GET /leer

    def test_leer_local_contrato_completo(self):
        mem = self.mem
        mem.sembrar(vivo.REC["local"] + vivo.REL_ESTADO_JUGADOR, bytes([2] * 32))
        mem.sembrar(vivo.REC["local"] + vivo.REL_SEMANAS_LESION, bytes([0, 0, 0, 2] + [0] * 28))
        mem.sembrar(vivo.REC["local"] + vivo.REL_FATIGA, bytes([100, 81] + [100] * 30))
        self.sembrar_resistencia(mem, [(1000, 80), (1005, 0)])
        estado, _cabeceras, datos = self.pedir("/leer?lado=local")
        self.assertEqual(estado, 200)
        self.assertTrue(datos["ok"])
        self.assertTrue(datos["juego"])
        self.assertIn("estado", datos)
        self.assertEqual(len(datos["equipos"]), 1)
        equipo = datos["equipos"][0]
        self.assertEqual(equipo["lado"], "local")
        self.assertEqual(len(equipo["ids"]), 32)
        self.assertEqual(len(equipo["orden"]), 32)
        self.assertEqual(len(equipo["slots"]), 11)
        slot = equipo["slots"][0]
        for clave in ("casilla", "indice", "id", "prof", "lat", "pos", "codigo",
                      "flechas", "act", "mark", "rival"):
            self.assertIn(clave, slot)
        self.assertEqual(slot["casilla"], 0)
        self.assertEqual(slot["pos"], "PT")
        self.assertEqual(slot["lat"], None)
        self.assertEqual(slot["flechas"], [])
        self.assertEqual(len(equipo["estadoJugador"]), 32)
        self.assertEqual(equipo["estadoJugador"], [2] * 32)
        # FV29: las semanas de baja viajan en el mismo /leer, por índice de plantel.
        self.assertEqual(len(equipo["semanasLesion"]), 32)
        self.assertEqual(equipo["semanasLesion"][3], 2)
        self.assertEqual(equipo["semanasLesion"][0], 0)
        # FV35: la frescura acumulada viaja en el mismo /leer.
        self.assertEqual(len(equipo["fatiga"]), 32)
        self.assertEqual(equipo["fatiga"][:2], [100, 81])
        self.assertEqual(equipo["fatiga"][2], 100)
        self.assertEqual(len(equipo["resistencia"]), 32)
        self.assertEqual(equipo["resistencia"][0], {"actual": 80, "maxSaque": None, "ini24": 0, "act24": 5242880, "attr327": 0})
        self.assertIsNone(equipo["resistencia"][5])
        cabecera = equipo["cabecera"]
        self.assertEqual(len(cabecera["botones"]), 4)
        self.assertIn("modo", cabecera)
        self.assertEqual(set(cabecera["lanzadores"]), {"ckl", "ckr", "tll", "tlc", "pk"})
        self.assertIn("capitan", cabecera)
        self.assertEqual(set(equipo["ajustes"]),
                         {"nivel", "sistema", "libero", "linea", "presion",
                          "offside", "contra"})
        self.assertEqual(equipo["cola"], [])
        self.assertIsNone(equipo["cambiosRestantes"])

    def test_leer_usa_las_flechas_de_pantalla_c2(self):
        # FV7: el minimapa del juego dibuja c2 (rec+979). El puente devuelve
        # esas flechas aunque el bloque principal tenga otras.
        mem = self.mem
        rec = vivo.REC["local"]
        principal = bytearray(99)
        pantalla = bytearray(99)
        pantalla[9 * 3 + 4] = 1     # casilla 3, flecha arriba (índice 4)
        mem.escribir(rec + 145, bytes(principal))
        mem.escribir(rec + vivo.REL_FLECHAS_PANTALLA, bytes(pantalla))
        _estado, _cabeceras, datos = self.pedir("/leer?lado=local")
        slot = datos["equipos"][0]["slots"][3]
        self.assertEqual(slot["flechas"], ["arriba"])

    def test_leer_informa_la_fatiga(self):
        # FV35: la frescura viaja en /leer por índice de plantel, leída de
        # rec-1742 (32 valores; 100 = fresco).
        valores = [88, 65, 100, 81, 81, 64, 82, 81, 62, 61, 64, 100] + [100] * 20
        self.mem.sembrar(vivo.REC["local"] + vivo.REL_FATIGA, bytes(valores))
        _estado, _cabeceras, datos = self.pedir("/leer?lado=local")
        equipo = datos["equipos"][0]
        self.assertEqual(len(equipo["fatiga"]), 32)
        self.assertEqual(equipo["fatiga"], valores)
        self.assertEqual(equipo["fatiga"][0], 88)
        self.assertEqual(equipo["fatiga"][11], 100)

    def test_leer_informa_la_familia_de_medio_por_banda(self):
        # FV8: la familia (dl/ci) sale de los códigos de posición del bloque.
        rec = vivo.REC["local"]
        base = rec + 133
        self.mem.escribir(base, bytes([0, 7, 7, 7, 12, 15, 16, 26, 30, 29, 38]))
        _estado, _cabeceras, datos = self.pedir("/leer?lado=local")
        self.assertEqual(datos["equipos"][0]["bandas"], {"izq": "dl", "der": "dl"})
        self.mem.escribir(base, bytes([0, 7, 7, 7, 12, 22, 23, 26, 30, 29, 38]))
        _estado, _cabeceras, datos = self.pedir("/leer?lado=local")
        self.assertEqual(datos["equipos"][0]["bandas"], {"izq": "ci", "der": "ci"})
        # Banda sin medio de banda declarado (o con las dos): vale CIZ/CDR.
        self.mem.escribir(base, bytes([0, 7, 7, 7, 12, 21, 17, 26, 30, 29, 38]))
        _estado, _cabeceras, datos = self.pedir("/leer?lado=local")
        self.assertEqual(datos["equipos"][0]["bandas"], {"izq": "ci", "der": "ci"})
        self.mem.escribir(base, bytes([0, 7, 7, 7, 12, 15, 22, 26, 30, 29, 38]))
        _estado, _cabeceras, datos = self.pedir("/leer?lado=local")
        self.assertEqual(datos["equipos"][0]["bandas"], {"izq": "ci", "der": "ci"})

    def test_leer_ambos_y_lado_invalido(self):
        _estado, _cabeceras, datos = self.pedir("/leer")
        self.assertEqual(len(datos["equipos"]), 2)
        self.assertEqual([equipo["lado"] for equipo in datos["equipos"]],
                         ["local", "visitante"])
        estado, _cabeceras, datos = self.pedir("/leer?lado=jugador")
        self.assertEqual(estado, 400)
        self.assertFalse(datos["ok"])

    def test_leer_resistencia_con_partido_actualiza_maximos(self):
        self.servidor.shutdown()
        self.servidor.server_close()
        self.hilo.join(2)
        mem = self.memoria(alineacion=1, partido=1, pausa=1)
        self.sembrar_resistencia(mem, [(1000, 90)])
        self.arrancar(mem)
        _estado, _cabeceras, datos = self.pedir("/leer?lado=local")
        self.assertEqual(datos["equipos"][0]["resistencia"][0],
                         {"actual": 90, "maxSaque": 90, "ini24": 0, "act24": 5898240, "attr327": 0})
        self.assertEqual(self.puente._maximos, {1000: 90})

    # -- POST /aplicar

    def test_aplicar_ok(self):
        cuerpo = {"lado": "local",
                  "ops": [{"op": "mover", "casilla": 3, "prof": 15,
                           "lat": 40, "pos": "MP"}]}
        estado, _cabeceras, datos = self.pedir("/aplicar", metodo="POST", cuerpo=cuerpo)
        self.assertEqual(estado, 200)
        self.assertTrue(datos["ok"], datos.get("errores"))
        self.assertFalse(datos["cerrada"])
        self.assertTrue(datos["escrito"])
        rec = vivo.REC["local"]
        self.assertEqual(self.mem.leer(rec + 112 + 3, 1)[0], 15)
        self.assertEqual(self.mem.leer(rec + 123 + 2, 1)[0], 40)
        self.assertEqual(self.mem.leer(rec + 133 + 3, 1)[0], 24)

    def test_aplicar_con_error_de_validacion(self):
        cuerpo = {"lado": "local",
                  "ops": [{"op": "mover", "casilla": 0, "prof": 15,
                           "lat": 40, "pos": "PT"}]}
        estado, _cabeceras, datos = self.pedir("/aplicar", metodo="POST", cuerpo=cuerpo)
        self.assertEqual(estado, 200)
        self.assertFalse(datos["ok"])
        self.assertTrue(datos["errores"])
        self.assertEqual(self.mem.escrituras, [])

    def test_aplicar_con_alineacion_cerrada(self):
        self.servidor.shutdown()
        self.servidor.server_close()
        self.hilo.join(2)
        self.arrancar(self.memoria(alineacion=0))
        cuerpo = {"lado": "local",
                  "ops": [{"op": "mover", "casilla": 3, "prof": 15,
                           "lat": 40, "pos": "MP"}]}
        estado, _cabeceras, datos = self.pedir("/aplicar", metodo="POST", cuerpo=cuerpo)
        self.assertEqual(estado, 200)
        self.assertFalse(datos["ok"])
        self.assertTrue(datos["cerrada"])

    def test_aplicar_json_invalido_o_lado_invalido(self):
        estado, _cabeceras, datos = self.pedir("/aplicar", metodo="POST", crudo=b"{no}")
        self.assertEqual(estado, 400)
        self.assertFalse(datos["ok"])
        cuerpo = {"lado": "tercero", "ops": []}
        estado, _cabeceras, datos = self.pedir("/aplicar", metodo="POST", cuerpo=cuerpo)
        self.assertEqual(estado, 400)
        self.assertFalse(datos["ok"])

    # -- CORS

    def test_origen_no_permitido_da_403(self):
        for ruta, metodo in (("/estado", "GET"), ("/leer", "GET"), ("/aplicar", "POST")):
            estado, cabeceras, datos = self.pedir(ruta, metodo=metodo, origen=ORIGEN_MALO,
                                                  cuerpo={} if metodo == "POST" else None)
            self.assertEqual(estado, 403, ruta)
            self.assertFalse(datos["ok"])
            self.assertNotIn("Access-Control-Allow-Origin", cabeceras)

    def test_host_no_permitido_da_403_antes_de_cors_y_rutas(self):
        host_malo = "evil.example:%d" % self.servidor.server_address[1]
        for ruta, metodo in (("/estado", "GET"), ("/aplicar", "POST"),
                             ("/aplicar", "OPTIONS")):
            estado, cabeceras, datos = self.pedir(
                ruta, metodo=metodo, origen=ORIGEN,
                cuerpo={"lado": "local", "ops": []} if metodo == "POST" else None,
                cabeceras_extra={"Host": host_malo})
            self.assertEqual(estado, 403, ruta)
            self.assertEqual(datos, {"error": "host no permitido"})
            self.assertNotIn("Access-Control-Allow-Origin", cabeceras)

    def test_host_localhost_con_puerto_del_servidor_es_permitido(self):
        puerto = self.servidor.server_address[1]
        estado, _cabeceras, datos = self.pedir(
            "/estado", origen=None,
            cabeceras_extra={"Host": "localhost:%d" % puerto})
        self.assertEqual(estado, 200)
        self.assertTrue(datos["ok"])

    def test_post_mayor_a_64_kb_da_413(self):
        cuerpo = (b'{"lado":"local","ops":[]}' +
                  b" " * (64 * 1024 + 1))
        for ruta in ("/aplicar", "/otra"):
            estado, _cabeceras, datos = self.pedir(
                ruta, metodo="POST", crudo=cuerpo)
            self.assertEqual(estado, 413, ruta)
            self.assertIn("demasiado grande", datos["error"])

    def test_preflight_options(self):
        estado, cabeceras, _datos = self.pedir("/aplicar", metodo="OPTIONS")
        self.assertEqual(estado, 204)
        self.assertEqual(cabeceras.get("Access-Control-Allow-Origin"), ORIGEN)
        self.assertIn("POST", cabeceras.get("Access-Control-Allow-Methods", ""))
        estado, _cabeceras, datos = self.pedir("/aplicar", metodo="OPTIONS",
                                               origen=ORIGEN_MALO)
        self.assertEqual(estado, 403)
        self.assertFalse(datos["ok"])

    def test_origenes_publicados_permitidos_y_malo_rechazado(self):
        self.reiniciar(self.mem, origenes=list(ORIGENES_PRODUCCION))
        for origen in ORIGENES_PRODUCCION:
            estado, cabeceras, _datos = self.pedir("/estado", origen=origen)
            self.assertEqual(estado, 200, origen)
            self.assertEqual(cabeceras.get("Access-Control-Allow-Origin"), origen)
        estado, cabeceras, datos = self.pedir("/estado", origen=ORIGEN_MALO)
        self.assertEqual(estado, 403)
        self.assertFalse(datos["ok"])
        self.assertNotIn("Access-Control-Allow-Origin", cabeceras)

    def test_red_privada_solo_se_autoriza_si_se_solicita_en_preflight(self):
        estado, cabeceras, _datos = self.pedir("/aplicar", metodo="OPTIONS")
        self.assertEqual(estado, 204)
        self.assertNotIn("Access-Control-Allow-Private-Network", cabeceras)

        estado, cabeceras, _datos = self.pedir(
            "/aplicar", metodo="OPTIONS",
            cabeceras_extra={"Access-Control-Request-Private-Network": "true"})
        self.assertEqual(estado, 204)
        self.assertEqual(cabeceras.get("Access-Control-Allow-Private-Network"), "true")

        estado, cabeceras, datos = self.pedir(
            "/aplicar", metodo="OPTIONS", origen=ORIGEN_MALO,
            cabeceras_extra={"Access-Control-Request-Private-Network": "true"})
        self.assertEqual(estado, 403)
        self.assertFalse(datos["ok"])
        self.assertNotIn("Access-Control-Allow-Private-Network", cabeceras)

    def test_sin_origen_no_se_bloquea(self):
        estado, cabeceras, datos = self.pedir("/estado", origen=None)
        self.assertEqual(estado, 200)
        self.assertTrue(datos["ok"])
        self.assertNotIn("Access-Control-Allow-Origin", cabeceras)
        estado, _cabeceras, datos = self.pedir("/leer", origen=None)
        self.assertEqual(estado, 200)
        self.assertTrue(datos["ok"])
        estado, _cabeceras, datos = self.pedir(
            "/aplicar", metodo="POST", cuerpo={"lado": "local", "ops": []},
            origen=None)
        self.assertEqual(estado, 200)
        self.assertIn("ok", datos)

    def test_ruta_desconocida(self):
        estado, _cabeceras, datos = self.pedir("/otra")
        self.assertEqual(estado, 404)
        self.assertFalse(datos["ok"])


if __name__ == "__main__":
    unittest.main()
