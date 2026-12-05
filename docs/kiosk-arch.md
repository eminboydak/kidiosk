# kidiosk — Arch Linux kiosk kurulumu

ThinkPad'de çocuk oturumu: açılışta şifresiz giriş → sadece kidiosk tam ekran →
kapatma sadece SSH'dan. Bu rehber Arch'a özeldir.

## 1. Çocuk kullanıcısı

```bash
sudo useradd -m -G video,input,seat -s /bin/bash kidiosk
# Şifre koyma — autologin zaten giriş yapacak, SSH'ı da kapat (aşağıya bak).
```

## 2. Autologin (greetd)

```bash
sudo pacman -S greetd greetd-tuigreet
```

`/etc/greetd/config.toml`:

```toml
[terminal]
vt = 1

[default_session]
command = "tuigreet --time --cmd sway"
user = "greetd"

[initial_session]
command = "sway"
user = "kidiosk"
```

- `default_session` → senin için şifreli giriş (SSH yerine fiziksel erişim).
- `initial_session` → kidiosk otomatik başlar (makine açılınca).

## 3. Sway oturumu — sadece kidiosk

`/home/kidiosk/.config/sway/config`:

```
exec /usr/local/bin/kidiosk-launch
for_window [app_id="kidiosk"] fullscreen enable, border none
input type:keyboard {
    xkb_options caps:none
}
# Çocuğun tuşlarıyla sistem komutu yok:
unbindsym XF86AudioRaiseVolume
unbindsym XF86AudioLowerVolume
```

`/usr/local/bin/kidiosk-launch` (root ile yazılır):

```bash
#!/bin/sh
# Uygulama çökse/kapanırsa yeniden başlat — kiosk asla boş ekran görmemeli.
while true; do
  /opt/kidiosk/kidiosk
  sleep 1
done
```

```bash
sudo chmod +x /usr/local/bin/kidiosk-launch
```

## 4. Sistemi kilitle

- **VT geçişleri kapalı:** `/etc/systemd/logind.conf` → `HandleCtrlAltDel=ignore`,
  ayrıca `NAutoVTs=0` (fiziksel VT'ye geçişi azaltır).
- **SSH sadece senin için:** `/etc/ssh/sshd_config` → `AllowUsers emin`
  (kidiosk kullanıcısının SSH'ı yok).
- **Kapatma yalnızca SSH'dan:**

```bash
ssh emin@thinkpad 'systemctl poweroff'
```

## 5. Ekran zaman aşımı (sonra açılsın)

Sway'de idle davranışı — örn. 60 sn'de ekran kapansın, herhangi bir girişle
açılsın (zaten ekran kapalıyken giriş açar):

```
exec swayidle -w timeout 60 'swaymsg output "*" power off' resume 'swaymsg output "*" power on'
```

`swayidle` paketten gelir: `sudo pacman -S swayidle`.

## 6. Xbox kolu

Linux'ta Xbox kolları çekirdek `xpad`/`xone` ile tak-çalıştır. Sway'de Gamepad
API'ye erişim için ek yapılandırma gerekmez; kidiosk oturumunda `gamepadconnected`
olayını uygulama zaten yakalar. Kol takılı değilse fare/klavye, klavye yoksa
kol — otomatik geçiş var.

## 7. Güncelleme

```bash
cd ~/projects/eminboydak/git/kidiosk
npm run build          # → src-tauri/target/release/kidiosk
sudo cp src-tauri/target/release/kidiosk /opt/kidiosk/kidiosk
# uygulama zaten döngüde çalıştığı için bir sonraki açılışta/devirde yeni sürüm başlar
```

## Kurtarma yolu

- SSH hep açık: uygulama gariplese `ssh emin@thinkpad` → düzelt → `pkill kidiosk`
  (sway döngüsü yeniden başlatır).
- Fiziksel erişimde greetd ekranı → `default_session` → kendi hesabınla giriş.
