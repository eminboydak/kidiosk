#!/usr/bin/env bash
# kidiosk — ThinkPad (Abaddon) kiosk installer.
#
# Idempotent: safe to re-run. Run as emin (sudo prompts as needed):
#
#   git clone https://github.com/eminboydak/kidiosk.git ~/kidiosk
#   cd ~/kidiosk && ./deploy/thinkpad-install.sh
#
# What it does (in order):
#   1. installs greetd + tuigreet + sway + swayidle
#   2. creates the locked-down child user (alparslan)
#   3. builds kidiosk on-device and installs it to /opt/kidiosk
#   4. installs the crash-proof launcher loop
#   5. writes the no-exit sway session config
#   6. writes greetd config: boot → alparslan autologin → sway → kidiosk;
#      greeter (tuigreet) → emin → startx → i3 (unchanged habit)
#   7. disables Ctrl+Alt+Del poweroff
#   8. enables greetd (starts at next boot — nothing is restarted now)
#
# Optional: HARDEN_SSH=1 ./deploy/thinkpad-install.sh
#   adds "AllowUsers emin" for sshd (validated with sshd -t before reload).
#
# This script never reboots and never stops your current session.
# Reboot when you are ready:  sudo reboot

set -euo pipefail

KID_USER="alparslan"
KID_BIN="/opt/kidiosk/kidiosk"
REPO_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"

if [[ $EUID -eq 0 ]]; then
  echo "Run as your normal user (emin), not root — sudo is used internally." >&2
  exit 1
fi

step() { printf '\n\033[1m==> %s\033[0m\n' "$*"; }
ok() { printf '    ✓ %s\n' "$*"; }

sudo -v # prime credentials once, fail early if not sudoable

# ── 1. packages ──────────────────────────────────────────────────────────────
step "1/8 packages (greetd, tuigreet, sway, swayidle, xwayland)"
sudo pacman -S --needed --noconfirm greetd greetd-tuigreet sway swayidle xorg-xwayland
ok "packages present"

# ── 2. child user ────────────────────────────────────────────────────────────
step "2/8 child user ${KID_USER}"
if id -u "$KID_USER" >/dev/null 2>&1; then
  ok "user exists, skipping"
else
  # No password on purpose: greetd initial_session does not authenticate,
  # and a passwordless account cannot log in at the greeter or over SSH.
  sudo useradd --create-home --shell /bin/bash --groups video,input "$KID_USER"
  sudo passwd --lock "$KID_USER"
  ok "created ${KID_USER} (locked password, no sudo, no ssh)"
fi

# ── 3. build kidiosk ─────────────────────────────────────────────────────────
step "3/8 build kidiosk (rust release build takes a few minutes)"
cd "$REPO_DIR"
if [[ ! -d node_modules ]]; then
  npm ci
fi
npx tauri build --no-bundle
[[ -x src-tauri/target/release/kidiosk ]] || { echo "build produced no binary" >&2; exit 1; }
ok "binary built"

# ── 4. install binary + launcher ─────────────────────────────────────────────
step "4/8 install ${KID_BIN} + launcher"
sudo install -Dm755 src-tauri/target/release/kidiosk "$KID_BIN"
sudo tee /usr/local/bin/kidiosk-launch >/dev/null <<'LAUNCH'
#!/bin/sh
# kidiosk kiosk loop: restart on crash, never exit. Shutdown is SSH-only:
#   ssh emin@emin-abaddon 'systemctl poweroff'
while true; do
  /opt/kidiosk/kidiosk
  logger -t kidiosk "exited unexpectedly, restarting in 1s"
  sleep 1
done
LAUNCH
sudo chmod 755 /usr/local/bin/kidiosk-launch
ok "installed"

# ── 5. sway session for the child ────────────────────────────────────────────
step "5/8 sway config for ${KID_USER} (no keybindings — nothing can exit)"
sudo -u "$KID_USER" mkdir -p "/home/${KID_USER}/.config/sway"
sudo tee "/home/${KID_USER}/.config/sway/config" >/dev/null <<'SWAY'
# kidiosk kiosk session. Deliberately NO bindsym lines: the child cannot
# close sway, switch workspaces or reach a shell. Rescue = SSH only.
exec /usr/local/bin/kidiosk-launch
exec swayidle -w timeout 300 'swaymsg output "*" power off' resume 'swaymsg output "*" power on'

input type:keyboard {
    xkb_options caps:none
}

for_window [app_id=".*kidiosk.*"] border none, fullscreen enable
default_border none
gaps none
SWAY
sudo chown -R "$KID_USER:$KID_USER" "/home/${KID_USER}/.config"
ok "written"

# greetd needs a wrapper to set the Wayland session env before PAM opens
sudo tee /usr/local/bin/start-kiosk >/dev/null <<'WRAP'
#!/bin/sh
export XDG_SESSION_TYPE=wayland
export XDG_SESSION_DESKTOP=sway
export XDG_CURRENT_DESKTOP=sway
export QT_QPA_PLATFORM=wayland
exec sway
WRAP
sudo chmod 755 /usr/local/bin/start-kiosk
ok "start-kiosk wrapper written"

# ── 6. greetd ────────────────────────────────────────────────────────────────
step "6/8 greetd config (boot → ${KID_USER} autologin; greeter → emin → i3)"
if [[ -f /etc/greetd/config.toml && ! -f /etc/greetd/config.toml.bak-kidiosk ]]; then
  sudo cp /etc/greetd/config.toml /etc/greetd/config.toml.bak-kidiosk
fi
sudo tee /etc/greetd/config.toml >/dev/null <<EOF
[terminal]
vt = 1

[default_session]
command = "tuigreet --time --remember --cmd startx"
user = "greetd"

[initial_session]
command = "/usr/local/bin/start-kiosk"
user = "${KID_USER}"
EOF
ok "written (original backed up as config.toml.bak-kidiosk if it existed)"

# ── 7. Ctrl+Alt+Del must not power off ───────────────────────────────────────
step "7/8 logind: ignore Ctrl+Alt+Del"
if grep -q '^#\?HandleCtrlAltDel=' /etc/systemd/logind.conf; then
  sudo sed -i 's/^#\?HandleCtrlAltDel=.*/HandleCtrlAltDel=ignore/' /etc/systemd/logind.conf
else
  echo 'HandleCtrlAltDel=ignore' | sudo tee -a /etc/systemd/logind.conf >/dev/null
fi
ok "HandleCtrlAltDel=ignore"

# ── 8. enable greetd (starts ONLY at next boot) ──────────────────────────────
step "8/8 enable greetd.service"
sudo systemctl enable greetd.service
ok "enabled — will take over tty1 at next boot"

# ── optional sshd hardening ──────────────────────────────────────────────────
if [[ "${HARDEN_SSH:-0}" == "1" ]]; then
  step "optional: restrict sshd to emin"
  echo "AllowUsers emin" | sudo tee /etc/ssh/sshd_config.d/10-kidiosk.conf >/dev/null
  if sudo sshd -t; then
    sudo systemctl reload sshd
    ok "sshd reloaded — only emin may log in"
  else
    sudo rm -f /etc/ssh/sshd_config.d/10-kidiosk.conf
    echo "    ! sshd config test failed, hardening rolled back" >&2
  fi
fi

cat <<DONE

──────────────────────────────────────────────────────────────
 Done. Nothing was restarted — your current session is intact.

 Next:
   1. Optional SSH hardening:  HARDEN_SSH=1 $0
   2. When ready:              sudo reboot

 After reboot:
   • machine boots into ${KID_USER} → sway → kidiosk (fullscreen)
   • your login: greetd screen → tuigreet → password → startx → i3
   • power off:  ssh emin@emin-abaddon 'systemctl poweroff'
   • rescue:     ssh emin@emin-abaddon

 Not covered (do manually if wanted):
   • VT switching (Ctrl+Alt+F*) is still kernel-level. To disable:
     add vt.global_unbind=1 to GRUB_CMDLINE_LINUX_DEFAULT, update grub.
   • screen powers off after 5 min idle, wakes on any input.
──────────────────────────────────────────────────────────────
DONE
