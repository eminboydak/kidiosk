#!/usr/bin/env bash
# kidiosk — network migration: netctl + global dhcpcd  →  iwd + systemd-networkd
#
# Why: netctl only restores ONE profile from its state file, its dhcpcd fights
# the global dhcpcd service (multi-minute DHCP), and it failed on a previous
# boot. iwd remembers ALL known networks and autoconnects to the best one —
# "always online, prefer what it last used" without state files.
#
# Architecture after migration (Arch wiki standard):
#   iwd ............. Wi-Fi association + autoconnect (all known networks)
#   systemd-networkd  DHCP on wlp2s0 (one .network file)
#   systemd-resolved  DNS (already running)
#   tailscale ....... MagicDNS + remote access (unchanged)
#
# Run as emin:  sudo ./deploy/migrate-iwd.sh
#
# The actual cutover runs as a DETACHED systemd unit (kidiosk-net-cutover):
# SSH WILL DROP for ~30s while the interface switches. The unit survives the
# disconnect. If connectivity does not return within 60s it ROLLS BACK to the
# old netctl/dhcpcd stack automatically — worst case you end up where you
# started, never with a bricked network.

set -euo pipefail

IFACE="wlp2s0"

step() { printf '\n\033[1m==> %s\033[0m\n' "$*"; }
ok() { printf '    ✓ %s\n' "$*"; }
die() { printf '    ✗ %s\n' "$*" >&2; exit 1; }

[[ $EUID -eq 0 ]] || die "run with sudo: sudo $0"

# ── preflight ────────────────────────────────────────────────────────────────
step "0/6 preflight"
[[ -f /var/lib/pacman/db.lck ]] && die "pacman lock exists — a package manager is running; wait and retry"
ip link show "$IFACE" >/dev/null 2>&1 || die "interface $IFACE not found"
[[ -f /var/lib/kidiosk-net-migrated ]] && die "already migrated (delete /var/lib/kidiosk-net-migrated to force re-run)"

# ── 1. install iwd ───────────────────────────────────────────────────────────
step "1/6 install iwd"
pacman -S --needed --noconfirm iwd
# Make sure iwd does NOT start yet — the old stack still owns the interface.
systemctl disable --now iwd.service 2>/dev/null || true
ok "iwd installed, not running"

# ── 2. backup netctl profiles ────────────────────────────────────────────────
step "2/6 backup netctl profiles"
BK="/root/netctl-backup-$(date +%Y%m%d-%H%M%S)"
mkdir -p "$BK"
cp -a /etc/netctl/. "$BK/"
ok "copied to $BK (rollback safety net — profiles stay in place anyway)"

# ── 3. iwd config ────────────────────────────────────────────────────────────
step "3/6 iwd config"
mkdir -p /etc/iwd
cat > /etc/iwd/main.conf <<'EOF'
# kidiosk: iwd associates only; systemd-networkd does DHCP (DNS chain via
# systemd-resolved stays exactly as it was with dhcpcd).
[General]
EnableNetworkConfiguration=false
EOF
ok "/etc/iwd/main.conf written"

# ── 4. convert netctl profiles → iwd network files ───────────────────────────
step "4/6 convert $(ls -1 /etc/netctl/wlp2s0-* 2>/dev/null | wc -l) netctl profiles → /var/lib/iwd"
mkdir -p /var/lib/iwd
converted=0
skipped=0
for f in /etc/netctl/wlp2s0-*; do
  [[ -f "$f" ]] || continue
  [[ "$f" == *".bak"* ]] && { skipped=$((skipped + 1)); continue; }

  raw_essid=$(grep -E '^ESSID=' "$f" | head -1 | cut -d= -f2- || true)
  [[ -n "$raw_essid" ]] || { skipped=$((skipped + 1)); continue; }
  essid=$(printf '%s' "$raw_essid" | sed -e "s/^['\"]//" -e "s/['\"]\$//")
  # iwd names files after the SSID — skip anything that would break paths.
  [[ -n "$essid" && "$essid" != */* ]] || { skipped=$((skipped + 1)); continue; }

  security=$(grep -E '^Security=' "$f" | head -1 | cut -d= -f2- || true)
  raw_key=$(grep -E '^Key=' "$f" | head -1 | cut -d= -f2- || true)
  key=$(printf '%s' "$raw_key" | sed -e "s/^['\"]//" -e "s/['\"]\$//")

  case "$security" in
    wpa|wpa-sha256)
      [[ -n "$key" ]] || { skipped=$((skipped + 1)); continue; }
      dest="/var/lib/iwd/${essid}.psk"
      printf '[Security]\nPassphrase=%s\n[WiFi]\nSSID=%s\n' "$key" "$essid" > "$dest"
      ;;
    ""|none)
      dest="/var/lib/iwd/${essid}.open"
      printf '[WiFi]\nSSID=%s\n' "$essid" > "$dest"
      ;;
    *)
      # WEP etc — iwd does not support these; netctl backup keeps them usable.
      skipped=$((skipped + 1)); continue
      ;;
  esac
  chown root:root "$dest"
  chmod 600 "$dest"
  converted=$((converted + 1))
done
ok "$converted converted, $skipped skipped (bak/dup/unsupported)"
[[ $converted -gt 0 ]] || die "no profiles converted — aborting before touching anything"

# ── 5. cutover script (runs detached, survives SSH drop, self-rolls-back) ────
step "5/6 install cutover unit"
cat > /usr/local/bin/kidiosk-net-cutover.sh <<'CUTOVER'
#!/bin/sh
# Detached by kidiosk-net-cutover.service. Logs to journal (unit name below).
set -x
log() { logger -t kidiosk-cutover "$*"; echo "$*"; }

# netctl rewrites its state file on stop (active profiles are removed), so
# snapshot it first — rollback restores this, otherwise restore-all is empty.
cp /var/lib/netctl/state /run/kidiosk-netctl-state 2>/dev/null || true

log "cutover: stopping old stack"
netctl stop-all || true
systemctl stop 'netctl@*' 2>/dev/null || true
systemctl disable --now netctl.service || true
systemctl disable --now dhcpcd.service || true

log "cutover: starting iwd + networkd"
mkdir -p /etc/systemd/network
cat > /etc/systemd/network/25-wifi.network <<'EOF'
# kidiosk: DHCP on the Wi-Fi interface (replaces global dhcpcd)
[Match]
Name=wlp2s0

[Network]
DHCP=yes
EOF
systemctl enable systemd-networkd.service || true
systemctl restart systemd-networkd.service || true
systemctl enable --now iwd.service || true

log "cutover: waiting up to 60s for connectivity"
i=0
while [ "$i" -lt 30 ]; do
  if curl -sI -m 3 https://github.com >/dev/null 2>&1; then
    log "cutover: SUCCESS"
    iwctl station wlp2s0 status 2>&1 | logger -t kidiosk-cutover
    touch /var/lib/kidiosk-net-migrated
    exit 0
  fi
  i=$((i + 1))
  sleep 2
done

log "cutover: FAILED — rolling back to netctl + dhcpcd"
systemctl disable --now iwd.service || true
rm -f /etc/systemd/network/25-wifi.network
systemctl restart systemd-networkd.service || true
systemctl enable --now dhcpcd.service || true
# Restore the state snapshot BEFORE starting netctl.service, else its
# start-all finds an empty state and brings nothing up.
cp /run/kidiosk-netctl-state /var/lib/netctl/state 2>/dev/null || true
systemctl enable --now netctl.service || true
log "cutover: rollback complete — old stack restored"
exit 1
CUTOVER
chmod 755 /usr/local/bin/kidiosk-net-cutover.sh
ok "cutover script written"

# ── 6. launch cutover, detached from this SSH session ────────────────────────
step "6/6 launching cutover (detached)"
systemctl stop kidiosk-net-cutover.service 2>/dev/null || true
systemctl reset-failed kidiosk-net-cutover.service 2>/dev/null || true
systemd-run --collect --unit=kidiosk-net-cutover \
  /usr/local/bin/kidiosk-net-cutover.sh >/dev/null
ok "kidiosk-net-cutover.service started"

cat <<'DONE'

──────────────────────────────────────────────────────────────
 Migration cutover is RUNNING DETACHED. Your SSH session will
 drop in a few seconds — that is expected (interface switches
 from netctl/dhcpcd to iwd/networkd).

   1. Wait ~60 seconds.
   2. Reconnect:
        ssh emin@emin-abaddon        (Tailscale — stable IP)
        ssh emin@192.168.10.106      (LAN — may change)
   3. Check the result:
        journalctl -u kidiosk-net-cutover --no-pager | tail -20
        iwctl station wlp2s0 status

 SUCCESS → /var/lib/kidiosk-net-migrated exists, iwd manages Wi-Fi.
 FAILURE → it auto-rolled back to netctl/dhcpcd; you are where you
           started. Paste the journal output and we debug.

 Test boot behavior afterwards: sudo reboot → should rejoin the
 last/best known network within seconds, Tailscale included.
──────────────────────────────────────────────────────────────
DONE
