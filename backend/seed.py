from datetime import datetime, timedelta
from pathlib import Path
import secrets
from werkzeug.security import generate_password_hash

ADMIN = "admin@qatar.local"
FILMS = [
    ("Orbit of Dust", "Тозаң орбитасы", "Орбита пыли", "Sci-fi", 122, 12, 0,
     "Stranded on a desert moon, a pilot follows a radio signal that carries her own voice.",
     "Шөлді серікте жалғыз қалған ұшқыш радиодан өз дауысын естіп, сигналдың көзін іздейді.",
     "На пустынном спутнике пилот слышит по радио свой голос и отправляется на поиски источника сигнала."),
    ("Last Turn", "Соңғы бұрылыс", "Последний поворот", "Action", 108, 16, 1,
     "An Almaty courier has one night to return a stolen race car before the city wakes up.",
     "Алматылық курьер таң атқанша ұрланған жарыс көлігін қайтарып үлгеруі керек.",
     "У курьера из Алматы есть одна ночь, чтобы вернуть угнанный гоночный автомобиль."),
    ("Wind of the Steppe", "Дала желі", "Ветер степи", "Adventure", 115, 6, 2,
     "A young rider crosses the mountains to bring her family's horses home before the first snow.",
     "Жас шабандоз алғашқы қар түскенше үйірді ауылға жеткізу үшін тау асады.",
     "Юная наездница пересекает горы, чтобы вернуть табун домой до первого снега."),
    ("One More Summer", "Тағы бір жаз", "Ещё одно лето", "Romance", 96, 12, 3,
     "Two old friends meet on the last evening of summer and revisit the places they once loved.",
     "Екі дос жаздың соңғы кешінде кездесіп, бала күнгі сүйікті жерлерін аралайды.",
     "Старые друзья встречаются в последний вечер лета и гуляют по любимым местам детства."),
    ("Blue Silence", "Көк мұз", "Синяя тишина", "Thriller", 104, 16, 4,
     "A climber finds fresh footprints on a glacier closed to visitors for twenty years.",
     "Альпинист жиырма жыл бойы жабық тұрған мұздықтан жаңа іздерді байқайды.",
     "Альпинист находит свежие следы на леднике, закрытом для туристов уже двадцать лет."),
    ("Piko Takes Flight", "Пиконың алғашқы ұшуы", "Первый полёт Пико", "Animation", 88, 0, 5,
     "A tiny repair robot builds wings and sets off to find the forest's missing birds.",
     "Кішкентай робот өзіне қанат жасап, орманнан жоғалған құстарды іздеуге аттанады.",
     "Маленький робот мастерит крылья и летит на поиски пропавших лесных птиц.")
]


def reset_admin(db):
    password = secrets.token_urlsafe(12)
    db.execute("""INSERT INTO users(name,email,password_hash,role) VALUES(?,?,?,'admin')
        ON CONFLICT(email) DO UPDATE SET password_hash=excluded.password_hash, role='admin',epoch=epoch+1""",
               ('Admin', ADMIN, generate_password_hash(password)))
    print(f"\nADMIN   {ADMIN}\nPASSWORD   {password}\nSave this password. Change it in Profile.\n", flush=True)


def initialize(db):
    db.executescript(Path(__file__).with_name("schema.sql").read_text(encoding="utf-8"))
    with db:
        db.execute('BEGIN IMMEDIATE')
        if not db.execute('PRAGMA user_version').fetchone()[0]:
            reset_admin(db)
            db.executemany("INSERT INTO movies VALUES(NULL,?,?,?,?,?,?,?,?,?,?)", FILMS)
            db.executemany("INSERT INTO cinemas VALUES(NULL,?,?)",
                           [('Arman Park','Almaty, Abai 18'), ('Saryarka','Almaty, Dostyk 74')])
            db.execute('PRAGMA user_version=1')
        # Extend only the original demo programme when its time horizon expires.
        now = datetime.now()
        if db.execute("SELECT 1 FROM screenings WHERE starts>? LIMIT 1", (now.isoformat(timespec='minutes'),)).fetchone():
            return
        for day in range(14):
            date = (now + timedelta(days=day)).date()
            for m in db.execute('SELECT id FROM movies WHERE id<=6'):
                for c in db.execute('SELECT id FROM cinemas WHERE id<=2'):
                    for slot in range(2):
                        hour = (11 if slot == 0 else 18) + (m[0]+c[0]) % 4
                        start = f"{date}T{hour:02d}:30"
                        if start > now.isoformat(timespec='minutes'):
                            db.execute("INSERT OR IGNORE INTO screenings VALUES(NULL,?,?,?,?,?,?)",
                                (m[0], c[0], m[0], start, 1600+slot*800+c[0]*200,
                                 ['kk','en','ru'][(m[0]+c[0]+slot+day)%3]))
