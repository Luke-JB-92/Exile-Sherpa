-- Stand-ins for SimpleGraphic, Path of Building's C host, so PoB's own Lua (installed by the user, MIT) can load a
-- build and run its calculations without a window. Set POB_DIR and USER_DIR before loading this file.
local noop = function() end
local t0 = os.clock()
function GetTime() return math.floor((os.clock() - t0) * 1000) end
for _, n in ipairs({ "SetWindowTitle", "ConExecute", "ConClear", "ConPrintTable", "SetDrawLayer", "SetViewport", "SetDrawColor",
  "DrawImage", "DrawImageQuad", "DrawString", "SetClearColor", "RenderInit", "Restart", "Exit", "SetCursorPos", "ShowCursor",
  "Copy", "TakeScreenshot", "SetProfiling", "SetForeground", "AbortSubScript", "SetWorkDir" }) do _G[n] = noop end
POB_LOG = {}
function ConPrintf(fmt, ...) POB_LOG[#POB_LOG + 1] = string.format(fmt, ...) end
function GetScreenSize() return 1920, 1080 end
function GetScreenScale() return 1 end
function GetDPIScaleOverridePercent() return 100 end
function DrawStringWidth(height, _, text) return #tostring(text) * height / 2 end
function DrawStringCursorIndex() return 0 end
function StripEscapes(text) return (text:gsub("%^x%x%x%x%x%x%x", ""):gsub("%^%d", "")) end
function GetAsyncCount() return 0 end
function IsKeyDown() return false end
function GetCursorPos() return 0, 0 end
function Paste() return "" end
function GetScriptPath() return POB_DIR end
function GetRuntimePath() return POB_DIR end
function GetUserPath() return USER_DIR end
function GetWorkDir() return POB_DIR end
function MakeDir() return true end
function RemoveDir() return true end
function GetCloudProvider() return nil end
function LaunchSubScript() return nil end
function IsSubScriptRunning() return false end
-- Compressed PoB codes are not needed: builds are loaded as XML.
function Deflate() return "" end
function Inflate() return "" end

local Image = {}
Image.__index = Image
function NewImageHandle() return setmetatable({}, Image) end
function Image:Load() self.valid = true end
function Image:Unload() self.valid = false end
function Image:IsValid() return self.valid end
function Image:SetLoadingPriority() end
function Image:ImageSize() return 1, 1 end

function PCall(fn, ...)
  local r = { pcall(fn, ...) }
  if r[1] then return nil, unpack(r, 2, table.maxn(r)) end
  return r[2]
end
local function modulePath(name) return POB_DIR .. "/" .. (name:match("%.lua$") and name or name .. ".lua") end
function LoadModule(name, ...) return assert(loadfile(modulePath(name)))(...) end
function PLoadModule(name, ...)
  local fn, err = loadfile(modulePath(name))
  if not fn then return err end
  return PCall(fn, ...)
end
function SetMainObject(o) MAIN_OBJECT = o end
arg = {}

package.path = POB_DIR .. "/lua/?.lua;" .. POB_DIR .. "/lua/?/init.lua;" .. package.path
package.cpath = POB_DIR .. "/?.dll;" .. package.cpath

dofile(POB_DIR .. "/Launch.lua")
MAIN_OBJECT:OnInit()
for _ = 1, 5 do MAIN_OBJECT:OnFrame() end
if MAIN_OBJECT.promptMsg then error("PoB start failed: " .. tostring(MAIN_OBJECT.promptMsg)) end
