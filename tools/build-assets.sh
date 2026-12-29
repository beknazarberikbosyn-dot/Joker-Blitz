#!/usr/bin/env bash
# Полная пересборка ассетов из исходников. Готовые файлы уже лежат в public/, для обычной разработки это не нужно.
# Нужны: node (с playwright), python 3.13 с пакетами bpy==5.*, numpy, opencv-python-headless, pillow, scikit-image, и @gltf-transform/cli.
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

# ---- Christmas Edition: свои текстуры в textures/xmas, свои модели xmas_*.glb
XT=$PWD/public/textures/xmas; mkdir -p "$JB_TMP/xart" "$XT"
node tools/art/xmas.mjs "$JB_TMP/xart"                              # карты, ковёр, барабаны, обёртка
(cd tools/blender && "$PY" xmas_textures.py "$JB_TMP/xart" "$XT" && "$PY" xmas_skins_tex.py "$JB_TMP/xart" "$XT")
(cd tools/blender && "$PY" xmas_props.py && "$PY" xmas_hall.py build && "$PY" xmas_skins.py)
for light in cool warm; do for set in arch decor; do (cd tools/blender && SPP=40 "$PY" xmas_hall.py bake $light $set); done; done
LM_OUT="$XT" "$PY" tools/blender/lightmap.py "$JB_TMP"
for n in hall props skins; do npx -y @gltf-transform/cli meshopt "$JB_TMP/xmas_${n}_raw.glb" "public/models/xmas_$n.glb" --quantize-texcoord 15; done
node tools/art/xmas-logo.mjs "$JB_TMP/xlogo.png"
"$PY" -c "from PIL import Image; import sys; Image.open(sys.argv[1]).save('public/logo-xmas.webp',quality=92,method=5)" "$JB_TMP/xlogo.png"
echo "Остальные модели сожми: npx @gltf-transform/cli meshopt in.glb out.glb --quantize-texcoord 15"
