# Розгортання на Hetzner (quizzfighter.space)

Сервер: Ubuntu 24.04, 1 vCPU / 1 ГБ (вистачає; скрипт додає swap для збірки).
Схема: Caddy (HTTPS, 80/443) → Node `server/prod.ts` на 127.0.0.1:5199 → гра + кімнати телефонів.

## 0. SSH-ключ на вашому ноутбуці (один раз)

У PowerShell:

```powershell
ssh-keygen -t ed25519 -C "quizz-fighter"      # Enter на всі питання
Get-Content $env:USERPROFILE\.ssh\id_ed25519.pub   # скопіюйте рядок
```

Цей рядок вставте в Hetzner при створенні сервера (SSH keys → Add SSH key).

## 1. Сервер і DNS

1. Hetzner Cloud → Add Server: Ubuntu 24.04, Helsinki або Nuremberg, з IPv4, з вашим SSH-ключем.
2. У реєстратора домену, DNS-записи:
   - `A` `@` → IPv4 сервера
   - `A` `www` → IPv4 сервера
3. Перевірка (через 5–30 хв): `nslookup quizzfighter.space` показує IP сервера.

## 2. Доступ сервера до приватного репозиторію (deploy key)

```bash
ssh root@<IP>
ssh-keygen -t ed25519 -f ~/.ssh/id_ed25519 -N "" -C "quizz-fighter-server"
cat ~/.ssh/id_ed25519.pub
ssh -o StrictHostKeyChecking=accept-new -T git@github.com   # «Permission denied» тут нормально
```

Скопійований ключ: GitHub → репозиторій `quizz-fighter` → Settings → Deploy keys → Add deploy key
(назва `hetzner`, **без** галочки «Allow write access»).

## 3. Встановлення (один раз)

```bash
git clone git@github.com:brewersasha/quizz-fighter.git /opt/quizz-fighter
bash /opt/quizz-fighter/deploy/setup.sh
```

Скрипт запитає пароль для сайту і сам: додасть swap, поставить Node 24 і Caddy,
закриє фаєрвол (лише SSH, 80, 443), збере гру і запустить її як сервіс.
Відкрийте https://quizzfighter.space — сертифікат з’явиться автоматично.

## Оновлення після змін у GitHub

```bash
ssh root@<IP> bash /opt/quizz-fighter/deploy/update.sh
```

## Корисне

| Що | Команда |
|---|---|
| Стан гри | `systemctl status quizz-fighter` |
| Логи гри | `journalctl -u quizz-fighter -f` |
| Логи HTTPS/Caddy | `journalctl -u caddy -f` |
| Змінити пароль | `nano /opt/quizz-fighter/.env.local` → `systemctl restart quizz-fighter` |
| Збережена гра | `/var/lib/quizz-fighter/project.json` |
| Бекапи гри | `ls /var/lib/quizz-fighter/backups/` |
| Відновити бекап | `cp /var/lib/quizz-fighter/backups/<файл>.json /var/lib/quizz-fighter/project.json` → `systemctl restart quizz-fighter` |

Гра (сценарії, питання, команди) зберігається на сервері. Після першого деплою відкрийте сайт у браузері,
де вже є ваша гра, — вона сама вивантажиться на сервер (значок хмари в шапці стане зеленим).
Якщо на тому браузері гри вже немає — «Імпорт» JSON-файлу, і вона так само збережеться на сервері.
