# Publicar ARAFIT gratis: Oracle Cloud + DuckDNS

Resultado: `https://arafit.duckdns.org` (o el nombre que elijas), con HTTPS, funcionando aunque tu ordenador esté apagado. Coste: 0 €.

Tiempo: unos 30–45 minutos la primera vez.

## 1. Cuenta de Oracle Cloud (Always Free)

1. Entra en https://www.oracle.com/es/cloud/free/ y pulsa **Empieza gratis**.
2. Rellena los datos. Te pedirá una **tarjeta solo para verificar** tu identidad. Con el plan *Always Free* no cobra nada; no actives el paso a la cuenta de pago (*Upgrade*).
3. **Región principal (Home Region):** elige **Spain Central (Madrid)**. No se puede cambiar después.
4. Espera el correo de confirmación de que la cuenta está lista (a veces tarda unos minutos).

## 2. Crear la máquina virtual

1. En la consola de Oracle: menú ☰ → **Compute → Instances → Create instance**.
2. **Name:** `arafit`.
3. **Image and shape → Edit**:
   - **Image:** *Canonical Ubuntu 24.04* (o 22.04).
   - **Shape:** *Ampere → VM.Standard.A1.Flex* con **1 OCPU y 6 GB de memoria** (gratis).
     - Si dice *Out of capacity*, prueba otra vez más tarde o usa *VM.Standard.E2.1.Micro* (también gratis, más lenta; el script ya lo tiene en cuenta).
4. **Networking:** deja que cree una red nueva y marca **Assign a public IPv4 address**.
5. **Add SSH keys:** elige **Generate a key pair for me** y pulsa **Save private key**. Guarda el fichero `.key` en un sitio seguro: sin él no podrás entrar en la máquina.
6. Pulsa **Create**. Cuando el estado pase a *Running*, apunta la **Public IP address** (algo como `152.70.x.x`).

### Abrir los puertos 80 y 443 en Oracle

1. En la página de la instancia: **Subnet** (enlace) → **Security Lists** → *Default Security List*.
2. **Add Ingress Rules**, y añade dos reglas:
   - Source CIDR `0.0.0.0/0`, IP Protocol `TCP`, Destination Port Range `80`
   - Source CIDR `0.0.0.0/0`, IP Protocol `TCP`, Destination Port Range `443`

(El cortafuegos interno de Ubuntu lo abre el script del paso 4.)

## 3. Nombre gratuito con DuckDNS

1. Entra en https://www.duckdns.org e inicia sesión (con Google o GitHub).
2. En **sub domain** escribe `arafit` (o el que esté libre) y pulsa **add domain**.
3. En la fila creada, en **current ip**, pon la **IP pública de Oracle** y pulsa **update ip**.

Comprueba en tu ordenador (PowerShell): `nslookup arafit.duckdns.org` tiene que devolver esa IP.

## 4. Instalar la aplicación en el servidor

### Entrar por SSH (desde PowerShell en Windows)

```powershell
# Solo la primera vez: proteger la clave (si no, ssh la rechaza)
icacls "C:\ruta\a\ssh-key.key" /inheritance:r /grant:r "$($env:USERNAME):R"

ssh -i "C:\ruta\a\ssh-key.key" ubuntu@IP_PUBLICA
```

### Descargar el código y ejecutar el script

Ya dentro del servidor:

```bash
git clone https://github.com/teresaesteban/TFG-Proyecto-actividad-f-sica-.git arafit
cd arafit
bash deploy/instalar-servidor.sh arafit.duckdns.org
```

- Si el repositorio es **privado**, `git clone` pedirá usuario y contraseña. En contraseña hay que pegar un *token* de GitHub (Settings → Developer settings → Personal access tokens → *Fine-grained*, con permiso de solo lectura sobre este repositorio).
- La primera vez tarda entre 5 y 15 minutos (descarga e instala Docker y compila la aplicación).
- Al acabar, abre `https://arafit.duckdns.org`. El certificado HTTPS puede tardar un minuto en emitirse la primera vez.

El script crea un fichero `.env` con secretos nuevos. **Haz una copia** de él en un lugar seguro:

```bash
cat ~/arafit/.env
```

`ARAFIT_ID_KEY` cifra los datos personales: si se pierde, no se pueden descifrar.

## 5. Mantenimiento

| Qué | Cómo (dentro del servidor, en `~/arafit`) |
|---|---|
| Publicar una versión nueva (después de hacer `git push` desde tu PC) | `git pull && bash deploy/instalar-servidor.sh` |
| Ver si está en marcha | `sudo docker compose ps` |
| Ver errores | `sudo docker compose logs -f api` |
| Reiniciar | `sudo docker compose restart` |
| Copia de seguridad de los datos | `sudo docker compose cp api:/app/data ./backup-$(date +%F)` |

La aplicación arranca sola si la máquina se reinicia.

## Problemas habituales

- **La web no abre:** comprueba las reglas del paso 2 (Security List) y que `nslookup arafit.duckdns.org` devuelve la IP de Oracle.
- **Error de certificado HTTPS:** casi siempre es lo mismo (puertos 80/443 cerrados o DNS mal). Mira `sudo docker compose logs caddy`.
- **La máquina aparece detenida:** en cuentas gratuitas, Oracle puede detener máquinas con uso muy bajo durante 7 días. Vuelve a arrancarla con **Start** en la página de la instancia; los datos se conservan.
