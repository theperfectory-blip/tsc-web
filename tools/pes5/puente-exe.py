#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""Inicio sencillo para el ejecutable de Luis."""

import importlib.util
import os
import argparse
import sys
import webbrowser

import pes5_vivo as vivo

VERSION = "2.8.0"


def _cargar_puente():
    ruta = os.path.join(os.path.dirname(os.path.abspath(__file__)), "live-bridge.py")
    spec = importlib.util.spec_from_file_location("live_bridge", ruta)
    modulo = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(modulo)
    return modulo


def _estado_juego():
    try:
        mem = vivo.ProcesoPES5()
    except (LookupError, OSError, RuntimeError) as error:
        return False, str(error)
    else:
        mem.cerrar()
        return True, ""


URL_POR_DEFECTO = "https://teamsubscup.web.app/?ir=formacion-vivo"


def construir_parser():
    parser = argparse.ArgumentParser(description="Puente TSC de FormaciÃ³n en vivo")
    parser.add_argument("--sin-navegador", action="store_true",
                        help="no abrir la pÃ¡gina al iniciar el puente")
    parser.add_argument("--url", default=URL_POR_DEFECTO,
                        help="pÃ¡gina que se abre al iniciar (por defecto: %(default)s)")
    return parser


def main(argv=None):
    try:
        sys.stdout.reconfigure(encoding="utf-8")
        sys.stderr.reconfigure(encoding="utf-8")
    except (AttributeError, ValueError):
        pass

    args = construir_parser().parse_args(argv)
    print("TSC Puente Formaci\u00f3n en vivo v%s" % VERSION)
    print("Escuchando en http://127.0.0.1:8765")
    encontrado, detalle = _estado_juego()
    if encontrado:
        print("PES5.exe encontrado.")
    else:
        print("PES5.exe no encontrado o sin acceso. Abre el juego y entra a la Alineaci\u00f3n.")
        if detalle and "OpenProcess" in detalle:
            print("Si el juego se abri\u00f3 como administrador, abre tambi\u00e9n este puente como administrador.")
    print("Deja esta ventana abierta mientras uses la Formaci\u00f3n en vivo. "
          "Para cerrar, cierra la ventana o Ctrl+C.")
    sys.stdout.flush()

    def al_iniciar(_puerto):
        print("URL: %s" % args.url)
        if not args.sin_navegador:
            try:
                webbrowser.open(args.url)
            except Exception as error:
                print("No se pudo abrir el navegador: %s" % error, file=sys.stderr)
        sys.stdout.flush()

    try:
        resultado = _cargar_puente().main([], al_iniciar=al_iniciar)
        if resultado:
            input("Pulsa Enter para cerrar esta ventana...")
        return resultado
    except KeyboardInterrupt:
        return 0
    except Exception as error:  # Mantener visible cualquier fallo del ejecutable.
        print("Error inesperado al iniciar el puente: %s" % error, file=sys.stderr)
        input("Pulsa Enter para cerrar esta ventana...")
        return 1


if __name__ == "__main__":
    sys.exit(main())
