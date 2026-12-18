from datetime import datetime, timedelta
from pathlib import Path
import secrets
from werkzeug.security import generate_password_hash

ADMIN = "admin@qatar.local"
from .media import FILMS as CATALOG
FILMS = [(m['en'],m['kk'],m['ru'],m['genre'],m['minutes'],m['age'],i+6,
          m['plot_en'],m['plot_kk'],m['plot_ru']) for i,m in enumerate(CATALOG)]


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
            for m in db.execute('SELECT id FROM movies WHERE id<=26'):
                for c in db.execute('SELECT id FROM cinemas WHERE id<=2'):
                    for slot in range(2):
                        hour = (11 if slot == 0 else 18) + (m[0]+c[0]) % 4
                        start = f"{date}T{hour:02d}:30"
                        if start > now.isoformat(timespec='minutes'):
                            db.execute("INSERT OR IGNORE INTO screenings VALUES(NULL,?,?,?,?,?,?)",
                                (m[0], c[0], m[0], start, 2000,
                                 ['kk','en','ru'][(m[0]+c[0]+slot+day)%3]))
