#!/usr/bin/env bash
# Полная пересборка ассетов из исходников. Готовые файлы уже лежат в public/, для обычной разработки это не нужно.
# Нужны: node (с playwright), python 3.13 с пакетами bpy==5.*, numpy, opencv-python-headless, pillow, и @gltf-transform/cli.
#   BLENDER_PYTHON=/путь/к/venv/bin/python tools/build-assets.sh
set -euo pipefail
cd "$(dirname "$0")/.."
PY=${BLENDER_PYTHON:-python3}
export JB_TMP=${JB_TMP:-$PWD/.assets-tmp}
mkdir -p "$JB_TMP/art" public/textures public/models
node tools/art/render.mjs "$JB_TMP/art"                              # лица карт, витражи, гобелены
(cd tools/blender && "$PY" textures.py "$JB_TMP/art" ../../public/textures)
(cd tools/blender && "$PY" props.py && "$PY" jester.py export && "$PY" hall.py build)
for set in arch decor; do for light in cool warm; do (cd tools/blender && "$PY" hall.py bake $light $set); done; done   # около часа на 4 ядрах
"$PY" tools/blender/lightmap.py "$JB_TMP"
(cd tools/blender && "$PY" logo.py "$JB_TMP/logo.png" 1600 28)
"$PY" -c "from PIL import Image; import sys; im=Image.open(sys.argv[1]); b=im.getbbox(); im=im.crop((b[0]-6,b[1]-6,b[2]+6,b[3]+6)); im.resize((1280,round(1280*im.height/im.width)),Image.LANCZOS).save('public/logo.webp',quality=92,method=5)" "$JB_TMP/logo.png"
(cd tools/blender && "$PY" skins_tex.py ../../public/textures && "$PY" skins.py "$JB_TMP/skins_raw.glb")   # шесть персонажей игроков
npx -y @gltf-transform/cli meshopt "$JB_TMP/skins_raw.glb" public/models/skins.glb --quantize-texcoord 15
echo "Остальные модели сожми: npx @gltf-transform/cli meshopt in.glb out.glb --quantize-texcoord 15"
