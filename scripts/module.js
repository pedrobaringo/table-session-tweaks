const MODULE_ID = "table-session-tweaks";
const SOCKET_NAME = `module.${MODULE_ID}`;
let defaultNotifyDuration = 20000;
const recentControlActions = new Map();

// Foundry core canvas-dependent control categories that should remain locked without a canvas
const CORE_CANVAS_CONTROLS = new Set([
  "tokens",
  "token",
  "measure",
  "templates",
  "tiles",
  "drawings",
  "walls",
  "lighting",
  "sounds",
  "regions",
  "notes"
]);

function runControlActionOnce(actionKey, fn) {
  const now = Date.now();
  const lastRun = recentControlActions.get(actionKey) || 0;
  if (now - lastRun < 150) return;
  recentControlActions.set(actionKey, now);
  return fn();
}

function isCanvasInactive() {
  try {
    return !canvas?.scene || Boolean(game.settings.get("core", "noCanvas"));
  } catch (e) {
    return !canvas?.scene;
  }
}

function isNoCanvasUnlockEnabled() {
  try {
    return Boolean(game.settings.get(MODULE_ID, "enableNoCanvasModuleControls"));
  } catch (e) {
    return true;
  }
}

function isThirdPartyControl(controlName) {
  if (!controlName) return false;
  return !CORE_CANVAS_CONTROLS.has(controlName);
}

function getAllControlConfigs() {
  const controls = ui.controls?.controls;
  if (!controls) return {};
  if (Array.isArray(controls)) {
    const map = {};
    for (const c of controls) {
      if (c?.name) map[c.name] = c;
    }
    return map;
  }
  return controls;
}

function executeToolCallback(controlName, toolName) {
  const controlsMap = getAllControlConfigs();
  const control = controlsMap[controlName];
  if (!control?.tools) return;

  const tool = Array.isArray(control.tools)
    ? control.tools.find((t) => t?.name === toolName)
    : control.tools[toolName];

  if (!tool) return;

  return runControlActionOnce(`${controlName}:${toolName}`, () => {
    if (tool.toggle) {
      tool.active = !tool.active;
    }
    if (typeof tool.onChange === "function") {
      return tool.onChange(new Event("click"), tool.active);
    }
    if (typeof tool.onClick === "function") {
      return tool.onClick(new Event("click"));
    }
  });
}

function applyStyleToggles() {
  const horizontalScenes = game.settings.get(MODULE_ID, "enableHorizontalScenes");
  const bottomNotifications = game.settings.get(MODULE_ID, "enableBottomNotifications");
  const notifySeconds = Number(game.settings.get(MODULE_ID, "chatNotifyDuration")) || 20;

  document.body.classList.toggle("tst-horizontal-scenes", Boolean(horizontalScenes));
  document.body.classList.toggle("tst-bottom-notifications", Boolean(bottomNotifications));

  const chatLogClass = foundry?.applications?.sidebar?.tabs?.ChatLog;
  if (chatLogClass) {
    chatLogClass.NOTIFY_DURATION = bottomNotifications ? notifySeconds * 1000 : defaultNotifyDuration;
  }
}

async function applyAlwaysMicrophone() {
  if (!game.settings.get(MODULE_ID, "enableAlwaysMicrophone")) return;

  let rtcconfiguration = Object.assign({}, game.settings.get("core", "rtcClientSettings"));
  rtcconfiguration.voice = Object.assign({}, rtcconfiguration.voice);

  if (rtcconfiguration.voice.mode !== "always") {
    rtcconfiguration.voice.mode = "always";
    await game.settings.set("core", "rtcClientSettings", rtcconfiguration);
  }
}

function popoutAllCameraViews() {
  const root = document.getElementById("camera-views") || ui.webrtc?.element;
  if (!root) {
    console.warn(`${MODULE_ID} | Could not find #camera-views container`);
    return;
  }

  // 1. Match any element with a popout-related data-action
  let targets = Array.from(root.querySelectorAll('[data-action*="popout" i], [data-action*="detach" i]'));

  // 2. Fallback: find the pop-out icon element regardless of wrapper tag (<a>, <button>, or <i>)
  if (!targets.length) {
    const icons = root.querySelectorAll(
      ".fa-up-right-from-square, .fa-external-link, .fa-external-link-alt, .fa-external-link-square, .fa-external-link-square-alt"
    );
    targets = Array.from(icons).map((icon) => icon.closest("button, a, [data-action]") || icon);
  }

  if (!targets.length) {
    console.warn(`${MODULE_ID} | No pop-out controls matched inside #camera-views:`, root.innerHTML);
    return;
  }

  for (const el of targets) {
    el.click();
  }
}

function popoutCamerasForEveryone() {
  if (!game.user?.isGM) return;

  // Pop out on the GM's own screen first
  popoutAllCameraViews();

  // Broadcast to all other connected clients (Foundry sockets do not echo back to the sender)
  game.socket?.emit(SOCKET_NAME, {
    action: "popoutCameras",
    senderId: game.user.id
  });
}

function getCameraPopoutInstances() {
  const instances = [];

  if (foundry?.applications?.instances) {
    for (const app of foundry.applications.instances.values()) {
      const name = app.constructor?.name || "";
      if (name === "CameraPopout" || name.includes("CameraPopout") || app.id?.toLowerCase().includes("camera")) {
        if (app !== ui.webrtc) instances.push(app);
      }
    }
  }

  if (!instances.length && ui?.windows) {
    for (const app of Object.values(ui.windows)) {
      const name = app.constructor?.name || "";
      if (name === "CameraPopout" || name.includes("CameraPopout") || app.id?.toLowerCase().includes("camera")) {
        if (app !== ui.webrtc) instances.push(app);
      }
    }
  }

  return instances;
}

async function dockAllCameraViews() {
  const popouts = getCameraPopoutInstances();
  if (!popouts.length) {
    console.warn(`${MODULE_ID} | No active CameraPopout windows found.`);
    return;
  }

  for (const app of popouts) {
    // 1. Call Foundry's native dock method if exposed on the CameraPopout instance
    if (typeof app.dock === "function") {
      await app.dock();
      continue;
    }

    const el = app.element instanceof HTMLElement ? app.element : app.element?.[0];
    if (!el) continue;

    // 2. Find the dock / popout toggle button inside the floating window (never click close)
    let dockBtn = el.querySelector(
      '[data-action*="dock" i], [data-action*="popout" i], [data-action*="restore" i]'
    );

    if (!dockBtn) {
      const icon = el.querySelector(
        ".fa-down-left-and-up-right-to-center, .fa-up-right-from-square, .fa-compress, .fa-window-restore, .fa-arrow-down-left-and-arrow-up-right-to-center"
      );
      dockBtn = icon?.closest("button, a, [data-action]") || icon;
    }

    if (dockBtn) {
      dockBtn.click();
    } else {
      console.warn(
        `${MODULE_ID} | Could not find dock button on CameraPopout. Available actions:`,
        Array.from(el.querySelectorAll("[data-action]")).map((b) => b.dataset.action),
        el.innerHTML
      );
    }
  }
}

async function dockCamerasForEveryone() {
  if (!game.user?.isGM) return;

  // Dock on the GM's own screen first
  await dockAllCameraViews();

  // Broadcast to all other connected clients (Foundry sockets do not echo back to the sender)
  game.socket?.emit(SOCKET_NAME, {
    action: "dockCameras",
    senderId: game.user.id
  });
}

function resizeAllCameraPopouts(width) {
  const parsedWidth = Number(width);
  if (!Number.isFinite(parsedWidth) || parsedWidth <= 0) return;

  const popouts = getCameraPopoutInstances();
  if (!popouts.length) return;

  for (const app of popouts) {
    if (typeof app.setPosition === "function") {
      app.setPosition({ width: parsedWidth, height: "auto" });
    }

    const el = app.element instanceof HTMLElement ? app.element : app.element?.[0];
    if (el) {
      el.style.width = `${parsedWidth}px`;
      el.style.height = "auto";
    }
  }
}

async function promptResizeCameraPopouts() {
  const popouts = getCameraPopoutInstances();
  if (!popouts.length) {
    ui.notifications?.warn("No popped-out camera boxes found. Pop out the cameras first.");
    return;
  }

  const firstEl = popouts[0].element instanceof HTMLElement ? popouts[0].element : popouts[0].element?.[0];
  const currentWidth = Math.round(
    popouts[0].position?.width || firstEl?.getBoundingClientRect().width || 300
  );

  const content = `
    <div class="form-group">
      <label for="tst-camera-width">Camera Width (px)</label>
      <div class="form-fields">
        <input id="tst-camera-width" name="camWidth" type="number" min="80" max="2000" step="10" value="${currentWidth}" autofocus />
      </div>
    </div>
  `;

  const DialogV2 = foundry?.applications?.api?.DialogV2;
  if (DialogV2) {
    await DialogV2.prompt({
      window: { title: "Set Pop-Out Camera Width" },
      content,
      ok: {
        label: "Apply",
        icon: "fa-solid fa-check",
        callback: (event, button, dialog) => {
          const root = dialog?.element || dialog;
          const input = button?.form?.elements?.camWidth || root?.querySelector?.('input[name="camWidth"]');
          resizeAllCameraPopouts(input?.value);
        }
      },
      rejectClose: false
    });
    return;
  }

  // Fallback for v1 Dialog if needed
  new Dialog({
    title: "Set Pop-Out Camera Width",
    content,
    buttons: {
      apply: {
        icon: '<i class="fas fa-check"></i>',
        label: "Apply",
        callback: (html) => {
          const root = html instanceof HTMLElement ? html : html?.[0];
          const input = root?.querySelector('input[name="camWidth"]');
          resizeAllCameraPopouts(input?.value);
        }
      }
    },
    default: "apply"
  }).render(true);
}

const CAMERA_TOOL_HANDLERS = {
  popoutCameras: () => runControlActionOnce("cameras:popoutCameras", popoutAllCameraViews),
  dockCameras: () => runControlActionOnce("cameras:dockCameras", dockAllCameraViews),
  resizeCameras: () => runControlActionOnce("cameras:resizeCameras", promptResizeCameraPopouts),
  popoutAllUsersCameras: () => runControlActionOnce("cameras:popoutAllUsersCameras", popoutCamerasForEveryone),
  dockAllUsersCameras: () => runControlActionOnce("cameras:dockAllUsersCameras", dockCamerasForEveryone)
};

function isTheatreCustomFontsEnabled() {
  try {
    return Boolean(game.settings.get(MODULE_ID, "enableTheatreCustomFonts"));
  } catch (e) {
    return true;
  }
}

/**
 * Retrieve all custom font family names registered in Foundry VTT.
 */
function getFoundryCustomFonts() {
  const customFonts = new Set();

  if (CONFIG?.fontDefinitions) {
    for (const fontName of Object.keys(CONFIG.fontDefinitions)) {
      customFonts.add(fontName);
    }
  }

  try {
    const coreFonts = game.settings.get("core", "fonts");
    if (coreFonts && typeof coreFonts === "object") {
      for (const fontName of Object.keys(coreFonts)) {
        customFonts.add(fontName);
      }
    }
  } catch (e) {
    // Ignore if setting schema differs
  }

  return Array.from(customFonts);
}

/**
 * Inject custom fonts into Theatre's internal font list and its config window dropdown.
 */
function injectFontsIntoTheatreUI(app, html) {
  if (!isTheatreCustomFontsEnabled()) return;

  const fonts = getFoundryCustomFonts();
  if (!fonts.length) return;

  const root = html instanceof HTMLElement ? html : html?.[0];
  if (!root) return;

  // Find all <select> elements in the rendered window
  const selects = root.querySelectorAll("select");

  for (const select of selects) {
    const options = Array.from(select.options);

    // Identify Theatre's font dropdown by checking if it contains Theatre's built-in fonts
    const isTheatreFontSelect = options.some(
      (opt) => opt.value === "SignikaBold" || opt.value === "Times New Roman" || opt.textContent.includes("SignikaBold")
    );

    // Avoid injecting twice or touching unrelated dropdowns (like emoji/emote selectors)
    if (!isTheatreFontSelect || select.dataset.customFontsInjected === "true") continue;
    select.dataset.customFontsInjected = "true";

    const optGroup = document.createElement("optgroup");
    optGroup.label = "World / Additional Fonts";

    for (const font of fonts) {
      if (options.some((opt) => opt.value === font)) continue;

      const option = document.createElement("option");
      option.value = font;
      option.textContent = font;
      option.style.fontFamily = `"${font}", sans-serif`;
      optGroup.appendChild(option);
    }

    if (optGroup.children.length > 0) {
      select.appendChild(optGroup);
    }

    // Re-select the saved font if the actor already had a custom font assigned
    const savedFont = app?.object?.getFlag?.("theatre", "font") || app?.actor?.getFlag?.("theatre", "font");
    if (savedFont && fonts.includes(savedFont)) {
      select.value = savedFont;
    }
  }
}

Hooks.once("init", function () {
  const chatLogClass = foundry?.applications?.sidebar?.tabs?.ChatLog;
  if (chatLogClass?.NOTIFY_DURATION !== undefined) {
    defaultNotifyDuration = chatLogClass.NOTIFY_DURATION;
  }

  game.settings.register(MODULE_ID, "enableAlwaysMicrophone", {
    config: true,
    scope: "world",
    name: "AudioAlwaysOn",
    hint: "Sets Audio transmission to Always on",
    type: Boolean,
    default: true,
    onChange: async function () {
      await applyAlwaysMicrophone();
    }
  });

  game.settings.register(MODULE_ID, "enableHorizontalScenes", {
    config: true,
    scope: "world",
    name: "Horizontal Scene Controls",
    hint: "Displays scene navigation horizontally instead of vertically",
    type: Boolean,
    default: true,
    onChange: function () {
      applyStyleToggles();
    }
  });

  game.settings.register(MODULE_ID, "enableBottomNotifications", {
    config: true,
    scope: "world",
    name: "Bottom Notifications",
    hint: "Moves notifications to the bottom of the screen and extends chat notify duration",
    type: Boolean,
    default: true,
    onChange: function () {
      applyStyleToggles();
    }
  });

  game.settings.register(MODULE_ID, "chatNotifyDuration", {
    config: true,
    scope: "world",
    name: "Chat Notification Duration (Seconds)",
    hint: "How long chat notifications stay visible when Bottom Notifications is enabled (default: 20s)",
    type: Number,
    range: {
      min: 1,
      max: 120,
      step: 1
    },
    default: 20,
    onChange: function () {
      applyStyleToggles();
    }
  });

  game.settings.register(MODULE_ID, "enableTheatreCustomFonts", {
    config: true,
    scope: "world",
    name: "Theatre Custom Fonts",
    hint: "Injects Foundry custom fonts into Theatre",
    type: Boolean,
    default: true
  });

  game.settings.register(MODULE_ID, "enablePopoutCameras", {
    config: true,
    scope: "world",
    name: "Pop-Out Camera Buttons",
    hint: "Adds a Cameras category to the left toolbar to detach, resize, or re-dock camera boxes",
    type: Boolean,
    default: true,
    onChange: function () {
      ui.controls?.render({ force: true });
    }
  });

  game.settings.register(MODULE_ID, "enableNoCanvasModuleControls", {
    config: true,
    scope: "world",
    name: "Unlock Module Sidebar Controls Without Canvas",
    hint: "Allows Cameras and third-party module sidebar icons to be used even when no scene is active or the canvas is disabled",
    type: Boolean,
    default: true,
    onChange: function () {
      ui.controls?.render({ force: true });
    }
  });
});

Hooks.once("ready", async function () {
  applyStyleToggles();
  await applyAlwaysMicrophone();

  // Listen for GM-triggered camera pop-out and dock broadcasts
  game.socket?.on(SOCKET_NAME, (payload) => {
    if (!game.settings.get(MODULE_ID, "enablePopoutCameras")) return;
    if (payload?.action === "popoutCameras") {
      popoutAllCameraViews();
    } else if (payload?.action === "dockCameras") {
      dockAllCameraViews();
    }
  });

  // Ensure SceneControls renders even when no scene is active or canvas is disabled
  if (isCanvasInactive() && isNoCanvasUnlockEnabled()) {
    ui.controls?.render({ force: true });
  }

  if (!isTheatreCustomFontsEnabled()) return;

  const fonts = getFoundryCustomFonts();
  const theatreObj = globalThis.Theatre || game.modules.get("theatre")?.api;

  if (theatreObj && fonts.length) {
    const listCandidates = [
      theatreObj.FONTS,
      theatreObj.fonts,
      theatreObj.FONT_LIST,
      theatreObj.instance?.fonts
    ];
    for (const list of listCandidates) {
      if (Array.isArray(list)) {
        for (const font of fonts) {
          if (!list.includes(font)) list.push(font);
        }
      }
    }
  }
});

Hooks.on("getSceneControlButtons", (controls) => {
  if (!game.settings.get(MODULE_ID, "enablePopoutCameras")) return;

  controls.cameras = {
    name: "cameras",
    title: "Cameras",
    icon: "fa-solid fa-video",
    visible: true,
    order: Object.keys(controls).length,
    activeTool: "select",
    tools: {
      select: {
        name: "select",
        title: "Camera Controls",
        icon: "fa-solid fa-arrow-pointer",
        order: 0,
        visible: true
      },
      popoutCameras: {
        name: "popoutCameras",
        title: "Pop-Out Camera Boxes",
        icon: "fa-solid fa-up-right-from-square",
        order: 1,
        button: true,
        visible: true,
        onChange: CAMERA_TOOL_HANDLERS.popoutCameras
      },
      dockCameras: {
        name: "dockCameras",
        title: "Return Cameras to Bar",
        icon: "fa-solid fa-down-left-and-up-right-to-center",
        order: 2,
        button: true,
        visible: true,
        onChange: CAMERA_TOOL_HANDLERS.dockCameras
      },
      resizeCameras: {
        name: "resizeCameras",
        title: "Set Pop-Out Camera Width",
        icon: "fa-solid fa-arrows-left-right",
        order: 3,
        button: true,
        visible: true,
        onChange: CAMERA_TOOL_HANDLERS.resizeCameras
      },
      popoutAllUsersCameras: {
        name: "popoutAllUsersCameras",
        title: "Pop-Out Cameras for All Users (GM)",
        icon: "fa-solid fa-users-viewfinder",
        order: 4,
        button: true,
        visible: Boolean(game.user?.isGM),
        onChange: CAMERA_TOOL_HANDLERS.popoutAllUsersCameras
      },
      dockAllUsersCameras: {
        name: "dockAllUsersCameras",
        title: "Return Cameras to Bar for All Users (GM)",
        icon: "fa-solid fa-users-rectangle",
        order: 5,
        button: true,
        visible: Boolean(game.user?.isGM),
        onChange: CAMERA_TOOL_HANDLERS.dockAllUsersCameras
      }
    }
  };
});

Hooks.on("renderSceneControls", (app, html) => {
  const root = (html instanceof HTMLElement ? html : html?.[0]) || document.getElementById("scene-controls");
  if (!root) return;

  const noCanvasOrScene = isCanvasInactive() && isNoCanvasUnlockEnabled();
  const activeControl = app?.control?.name || ui.controls?.control?.name || ui.controls?.tabGroups?.controls;

  // 1. Unlock all non-core (third-party & Cameras) control categories when no scene/canvas is active
  if (noCanvasOrScene) {
    root.style.pointerEvents = "auto";

    const controlButtons = root.querySelectorAll("[data-control]");
    for (const controlBtn of controlButtons) {
      const controlName = controlBtn.dataset.control;
      if (!isThirdPartyControl(controlName)) continue;

      controlBtn.removeAttribute("disabled");
      controlBtn.classList.remove("disabled");
      controlBtn.style.pointerEvents = "auto";
      controlBtn.style.opacity = "1";

      // Fallback tab switcher if Foundry blocks layer changes without an active scene
      if (controlBtn.dataset.tstBound !== "true") {
        controlBtn.dataset.tstBound = "true";
        controlBtn.addEventListener("click", () => {
          setTimeout(() => {
            const current = ui.controls?.control?.name || ui.controls?.tabGroups?.controls;
            if (current !== controlName && ui.controls) {
              if (ui.controls.tabGroups) ui.controls.tabGroups.controls = controlName;
              if (typeof ui.controls.activate === "function") {
                ui.controls.activate({ control: controlName });
              }
              ui.controls.render({ force: true });
            }
          }, 0);
        });
      }
    }
  }

  // 2. Hide the dummy pointer tool inside our Cameras category
  if (activeControl === "cameras") {
    const dummyTool = root.querySelector('#scene-controls-tools [data-tool="select"], [data-tool="select"]');
    if (dummyTool) {
      const item = dummyTool.closest("li") || dummyTool;
      item.style.display = "none";
    }
  }

  // 3. Unlock and bind fallback click handlers on all sub-tools of any active third-party category
  if (noCanvasOrScene && isThirdPartyControl(activeControl)) {
    const toolsContainer = root.querySelector("#scene-controls-tools") || document.getElementById("scene-controls-tools");
    if (toolsContainer) {
      toolsContainer.style.pointerEvents = "auto";
    }

    const toolButtons = root.querySelectorAll("[data-tool]");
    for (const toolBtn of toolButtons) {
      const toolName = toolBtn.dataset.tool;
      if (!toolName || (activeControl === "cameras" && toolName === "select")) continue;

      toolBtn.removeAttribute("disabled");
      toolBtn.classList.remove("disabled");
      toolBtn.style.pointerEvents = "auto";
      toolBtn.style.opacity = "1";

      if (toolBtn.dataset.tstBound !== "true") {
        toolBtn.dataset.tstBound = "true";
        toolBtn.addEventListener("click", () => {
          if (activeControl === "cameras" && CAMERA_TOOL_HANDLERS[toolName]) {
            CAMERA_TOOL_HANDLERS[toolName]();
          } else {
            executeToolCallback(activeControl, toolName);
          }
          // Re-render to reflect toggle state changes if the tool is a toggle button
          ui.controls?.render({ force: true });
        });
      }
    }
  }
});

// Catch both Application v1 and ApplicationV2 windows (used by Theatre's config dialog)
Hooks.on("renderApplication", (app, html) => injectFontsIntoTheatreUI(app, html));
Hooks.on("renderApplicationV2", (app, html) => injectFontsIntoTheatreUI(app, html));