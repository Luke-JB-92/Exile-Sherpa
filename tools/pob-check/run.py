"""Run a Lua script inside the user's installed Path of Building (PoE2), with no window.

Python loads PoB's own lua51.dll (LuaJIT) through ctypes, so nothing is downloaded. Dev tool only, never shipped.
Usage: python tools/pob-check/run.py <script.lua> [VAR=value ...]   (each VAR becomes a Lua global string)
"""
import ctypes, os, sys

here = os.path.dirname(os.path.abspath(__file__))
pob = os.environ.get("POB_DIR") or os.path.join(os.environ["APPDATA"], "Path of Building Community (PoE2)")
if not os.path.exists(os.path.join(pob, "lua51.dll")):
    sys.exit(f"Path of Building (PoE2) not found at {pob}; set POB_DIR")
user = os.path.join(here, ".user")
os.makedirs(user, exist_ok=True)

os.add_dll_directory(pob)
os.chdir(pob)  # PoB opens manifest.xml and its data with relative paths
lua = ctypes.CDLL(os.path.join(pob, "lua51.dll"))
lua.luaL_newstate.restype = ctypes.c_void_p
lua.luaL_openlibs.argtypes = [ctypes.c_void_p]
lua.luaL_loadstring.argtypes = [ctypes.c_void_p, ctypes.c_char_p]
lua.lua_pcall.argtypes = [ctypes.c_void_p, ctypes.c_int, ctypes.c_int, ctypes.c_int]
lua.lua_tolstring.argtypes = [ctypes.c_void_p, ctypes.c_int, ctypes.c_void_p]
lua.lua_tolstring.restype = ctypes.c_char_p

L = lua.luaL_newstate()
lua.luaL_openlibs(L)
fwd = lambda p: p.replace("\\", "/")
globals_ = {"POB_DIR": fwd(pob), "USER_DIR": fwd(user)}
for a in sys.argv[2:]:
    k, v = a.split("=", 1)
    globals_[k] = fwd(os.path.abspath(v)) if os.path.exists(v) or k.endswith(("_FILE", "_OUT")) else v
boot = "".join(f"{k} = [==[{v}]==]\n" for k, v in globals_.items())
boot += f"dofile([==[{fwd(os.path.join(here, 'headless.lua'))}]==])\ndofile([==[{fwd(os.path.abspath(sys.argv[1]))}]==])\n"
if lua.luaL_loadstring(L, boot.encode()) or lua.lua_pcall(L, 0, 0, 0):
    sys.exit("Lua error: " + (lua.lua_tolstring(L, -1, None) or b"?").decode(errors="replace"))
