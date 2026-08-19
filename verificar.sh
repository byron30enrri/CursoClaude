#!/usr/bin/env bash
# Puerta de calidad de Cancha Total F5. 0 = se puede cerrar. 2 = algo falló.
#
# Corre la suite completa. El proyecto no tiene linter ni chequeo de tipos, así
# que no hay nada más que correr; si algún día los tiene, se agregan acá arriba
# de las pruebas.
#
# Los hallazgos conocidos de HALLAZGOS.md están marcados como fallo esperado y no
# ponen la puerta en rojo. Lo que la pone en rojo es una regresión nueva.

set -u

cd "$(dirname "$0")" || exit 2

npm test || { echo "La suite falló." >&2; exit 2; }

echo "Verificación completa."
