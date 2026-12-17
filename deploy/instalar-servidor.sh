#!/usr/bin/env bash
# Instala y arranca ARAFIT en un servidor Ubuntu (p. ej. la máquina gratuita de Oracle Cloud).
# Uso, desde la carpeta del repositorio clonado:
#   bash deploy/instalar-servidor.sh arafit.duckdns.org
# Para actualizar a la última versión: git pull && bash deploy/instalar-servidor.sh (no toca .env ni los datos).
set -euo pipefail

DOMAIN="${1:-}"
REPO_DIR="$(cd "$(dirname "$0")/.." && pwd)"
cd "$REPO_DIR"

say() { printf '\n\033[1;34m==> %s\033[0m\n' "$*"; }

if [ ! -f .env ] && [ -z "$DOMAIN" ]; then
  echo "Indica el dominio: bash deploy/instalar-servidor.sh arafit.duckdns.org" >&2
  exit 1
fi

say "Paquetes del sistema"
sudo apt-get update -y
sudo DEBIAN_FRONTEND=noninteractive apt-get install -y ca-certificates curl git openssl iptables-persistent

if ! command -v docker >/dev/null 2>&1; then
  say "Instalando Docker"
  curl -fsSL https://get.docker.com | sudo sh
  sudo usermod -aG docker "$USER"
fi

# Las imágenes Ubuntu de Oracle traen un cortafuegos (iptables) que solo deja pasar SSH.
say "Abriendo los puertos 80 y 443 en el cortafuegos del sistema"
for port in 80 443; do
  if ! sudo iptables -C INPUT -p tcp --dport "$port" -m state --state NEW -j ACCEPT 2>/dev/null; then
    sudo iptables -I INPUT -p tcp --dport "$port" -m state --state NEW -j ACCEPT
  fi
done
sudo netfilter-persistent save

# Las máquinas pequeñas (1 GB) se quedan sin memoria al compilar: 2 GB de swap lo evitan.
if [ ! -f /swapfile ] && [ "$(free -m | awk '/Mem:/ {print $2}')" -lt 4000 ]; then
  say "Creando 2 GB de swap"
  sudo fallocate -l 2G /swapfile
  sudo chmod 600 /swapfile
  sudo mkswap /swapfile
  sudo swapon /swapfile
  echo '/swapfile none swap sw 0 0' | sudo tee -a /etc/fstab >/dev/null
fi

if [ ! -f .env ]; then
  say "Creando .env con secretos nuevos"
  cat > .env <<EOF
ARAFIT_DOMAIN=$DOMAIN
ARAFIT_TOKEN_SECRET=$(openssl rand -base64 32)
ARAFIT_ID_KEY=$(openssl rand -base64 32)
ARAFIT_DEMO_MODE=true
ARAFIT_DEMO_PASSWORD=arafit-demo
# Correo (opcional): ver .env.example
SMTP_HOST=smtp.gmail.com
SMTP_PORT=465
SMTP_USER=
SMTP_PASS=
MAIL_FROM=
EOF
  chmod 600 .env
  echo "Guarda una copia de .env en un lugar seguro: sin ARAFIT_ID_KEY no se pueden descifrar los datos personales."
elif [ -n "$DOMAIN" ]; then
  sed -i "s|^ARAFIT_DOMAIN=.*|ARAFIT_DOMAIN=$DOMAIN|" .env
fi

say "Construyendo y arrancando (la primera vez tarda varios minutos)"
sudo docker compose up -d --build

say "Estado"
sudo docker compose ps
DOMAIN_NOW="$(grep '^ARAFIT_DOMAIN=' .env | cut -d= -f2)"
echo
echo "Listo. Abre https://$DOMAIN_NOW (el certificado HTTPS puede tardar un minuto la primera vez)."
echo "Logs: sudo docker compose logs -f"
