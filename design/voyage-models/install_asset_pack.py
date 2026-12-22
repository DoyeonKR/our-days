"""MPFB 자산 팩(zip)을 MPFB 사용자 데이터 폴더에 푼다 — MPFB 의 "Install asset pack" 버튼(loadpack.py)과 같은 일.
쓰기: blender -b --python design/voyage-models/install_asset_pack.py -- <팩.zip> [<팩2.zip> ...]
"""
import sys, zipfile
from bl_ext.user_default.mpfb.services.assetservice import AssetService
from bl_ext.user_default.mpfb.services.locationservice import LocationService

data_dir = LocationService.get_user_data()
for path in sys.argv[sys.argv.index("--") + 1:]:
    problem = AssetService.check_asset_pack_zip(path)
    if problem is not None:
        raise SystemExit(f"asset pack check failed: {path}: {problem}")
    with zipfile.ZipFile(path, "r") as z:
        z.extractall(data_dir)
    print("INSTALLED", path, "->", data_dir)
AssetService.update_all_asset_lists()
print("system assets installed:", AssetService.system_assets_pack_is_installed())
