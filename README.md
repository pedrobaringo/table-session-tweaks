# Table & Session Tweaks

A modular, GM-controlled collection of UI ergonomics and session quality-of-life tweaks for **Foundry VTT (v13–v14)**. Every feature can be individually toggled or adjusted by the GM in **Configure Settings → Module Settings**.

---

## Features

- **Cameras Sidebar Category:** Adds a dedicated **Cameras** button (1) to the left scene controls bar for all users with quick actions to:
  - **2. Pop-Out Camera Boxes:** Detaches all docked camera feeds into freely movable floating windows.
  - **3. Return Cameras to Bar:** Docks all floating camera windows back into the camera bar.
  - **4. Set Pop-Out Camera Width:** Opens a prompt to enter a custom pixel width and resizes all popped-out camera windows to match.
  - **5. Pop-Out Cameras for All Users (GM Only):** Broadcasts a socket event to detach active camera boxes across every connected player's screen simultaneously.
  - **6. Return Cameras to Bar for All Users (GM Only):** Broadcasts a socket event to dock all floating camera windows back into the camera bar across every connected player's screen simultaneously.

   <img width="179" height="551" alt="image" src="https://github.com/user-attachments/assets/d6134182-656d-468b-9703-8187afb3ab4e" />

- **Unlock Module Sidebar Controls Without Canvas:** Keeps the **Cameras** category and all third-party module sidebar icons interactive even when no scene is active or Foundry's canvas is disabled.
- **Horizontal Scene Controls:** Displays the top scene navigation bar horizontally instead of stacking vertically.
- **Bottom Notifications:** Moves toast notifications to the bottom of the screen.
- **Custom Chat Notification Duration:** Lets the GM configure how many seconds chat notification popups stay visible on screen (`1`–`120` seconds, defaulting to `20` seconds).
- **AudioAlwaysOn:** Automatically sets WebRTC voice transmission mode to **Always On** when players join.
- **Theatre Custom Fonts:** Injects custom fonts registered in Foundry VTT into the **Theatre** module's font list and configuration dropdowns *(recommended: [Theatre](https://foundryvtt.com/packages/theatre))*.

---

## Installation

1. Open Foundry VTT and navigate to the **Add-on Modules** tab.
2. Click **Install Module**.
3. Paste the following URL into the **Manifest URL** field at the bottom:
   ```text
   [https://github.com/pedrobaringo/table-session-tweaks/releases/latest/download/module.json](https://github.com/pedrobaringo/table-session-tweaks/releases/latest/download/module.json)
   ```
4. Click **Install**, then enable **Table & Session Tweaks** inside your world under **Manage Modules**.

---

## Configuration

All settings are **world-scoped** (controlled by the GM) under **Configure Settings → Module Settings → Table & Session Tweaks**:

| Setting | Default | Description |
| :--- | :---: | :--- |
| **AudioAlwaysOn** | Enabled | Sets audio transmission mode to Always On. |
| **Horizontal Scene Controls** | Enabled | Displays scene navigation horizontally instead of vertically. |
| **Bottom Notifications** | Enabled | Moves notifications to the bottom of the screen and enables custom chat notification duration. |
| **Chat Notification Duration (Seconds)** | `20` | How long chat notifications stay visible when **Bottom Notifications** is enabled (`1`–`120` seconds). |
| **Theatre Custom Fonts** | Enabled | Injects Foundry custom fonts into Theatre. |
| **Pop-Out Camera Buttons** | Enabled | Adds the **Cameras** category to the left toolbar to detach, resize, or re-dock camera boxes. |
| **Unlock Module Sidebar Controls Without Canvas** | Enabled | Allows **Cameras** and third-party module sidebar icons to be used even when no scene is active or the canvas is disabled. |

---

## Compatibility & Author

- **Foundry VTT:** Minimum `v13` | Verified `v14`
- **Recommended Modules:** `theatre`
- **Author:** Pedro Baringo ([@pedrobaringo](https://github.com/pedrobaringo))
